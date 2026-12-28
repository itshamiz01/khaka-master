import { describe, expect, it, vi } from "vitest";
import { createResilientFetch, TimeoutError, type FetchFn } from "@/lib/fetch-timeout";

/** A fetch that fails the first `failures` times, then answers 200. */
function flaky(failures: number, status = 503) {
  const calls: string[] = [];
  const impl: FetchFn = async (_input, init) => {
    calls.push(String(init?.method ?? "GET"));
    if (calls.length <= failures) return new Response("nope", { status });
    return new Response("ok", { status: 200 });
  };
  return { impl, calls };
}

function recorder() {
  const delays: number[] = [];
  return { delays, sleep: async (ms: number) => void delays.push(ms) };
}

describe("timeouts", () => {
  it("aborts a request that never answers and says so", async () => {
    const impl: FetchFn = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
      });

    const sleep = vi.fn(async () => {});
    const doFetch = createResilientFetch({ timeoutMs: 10, retries: 0, fetchImpl: impl, sleep });

    await expect(doFetch("https://example.test")).rejects.toBeInstanceOf(TimeoutError);
  });

  it("gives up rather than retrying forever", async () => {
    const impl: FetchFn = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
      });

    const sleep = vi.fn(async () => {});
    const doFetch = createResilientFetch({ timeoutMs: 10, retries: 2, fetchImpl: impl, sleep });

    await expect(doFetch("https://example.test")).rejects.toBeInstanceOf(TimeoutError);
    // 1 attempt + 2 retries, and the backoff ran twice.
    expect(sleep).toHaveBeenCalledTimes(2);
  });
});

describe("retry policy", () => {
  it("retries a GET that fails on the network, then returns the good answer", async () => {
    const { impl, calls } = flaky(2, 503);
    const { delays, sleep } = recorder();
    const doFetch = createResilientFetch({ fetchImpl: impl, sleep, baseDelayMs: 100 });

    const response = await doFetch("https://example.test/rest/v1/designs");

    expect(response.status).toBe(200);
    expect(calls).toHaveLength(3);
    expect(delays).toHaveLength(2);
  });

  it("backs off exponentially, with jitter", async () => {
    const { impl } = flaky(2, 503);
    const { delays, sleep } = recorder();
    const doFetch = createResilientFetch({ fetchImpl: impl, sleep, baseDelayMs: 100 });

    await doFetch("https://example.test/rest/v1/designs");

    // 100 ms then 200 ms, each ±30 %.
    expect(delays[0]).toBeGreaterThanOrEqual(70);
    expect(delays[0]).toBeLessThanOrEqual(130);
    expect(delays[1]).toBeGreaterThanOrEqual(140);
    expect(delays[1]).toBeLessThanOrEqual(260);
  });

  it("never retries a write — a duplicate insert is worse than an error", async () => {
    const { impl, calls } = flaky(2, 503);
    const { sleep } = recorder();
    const doFetch = createResilientFetch({ fetchImpl: impl, sleep });

    const response = await doFetch("https://example.test/rest/v1/orders", { method: "POST" });

    expect(response.status).toBe(503);
    expect(calls).toHaveLength(1);
  });

  it("retries 502/503/504 but passes 500 straight through", async () => {
    const { impl, calls } = flaky(1, 500);
    const { sleep } = recorder();
    const doFetch = createResilientFetch({ fetchImpl: impl, sleep });

    const response = await doFetch("https://example.test/rest/v1/designs");

    expect(response.status).toBe(500);
    expect(calls).toHaveLength(1);
  });

  it("stops immediately when the visitor navigates away", async () => {
    const controller = new AbortController();
    const calls: number[] = [];
    const impl: FetchFn = async (_input, init) => {
      calls.push(1);
      controller.abort("gone");
      throw new DOMException("aborted", "AbortError");
    };
    const { sleep } = recorder();
    const doFetch = createResilientFetch({ fetchImpl: impl, sleep });

    await expect(
      doFetch("https://example.test/rest/v1/designs", { signal: controller.signal }),
    ).rejects.toThrow();

    expect(calls).toHaveLength(1);
  });
});
