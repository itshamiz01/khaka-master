/**
 * A `fetch` that gives up, and tries again when that is the right thing to do.
 *
 * Item 29 in two halves:
 *
 *   • **Timeout.** A serverless function that waits forever is a page that never
 *     loads and a bill that keeps growing. Every outbound call gets a deadline
 *     (8 s) and is aborted at it.
 *   • **Retries with backoff and jitter.** A read that failed because a
 *     connection was recycled should be retried; a write must not be, because a
 *     duplicate insert is worse than an error. So only `GET`/`HEAD` and plain
 *     network failures / 502–504 are retried, twice, with 200 ms → 400 ms and
 *     ±30 % jitter so retries from many instances do not march in step.
 *
 * No circuit breaker: Supabase is the only dependency and there is nothing to
 * fail over to. Adding one would be ceremony, not resilience.
 */

export type FetchFn = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export type ResilientFetchOptions = {
  /** Per-attempt deadline in milliseconds. */
  timeoutMs?: number;
  /** Extra attempts after the first. `2` means three tries in total. */
  retries?: number;
  /** First backoff delay; doubles each attempt. */
  baseDelayMs?: number;
  /** Injected for tests. */
  fetchImpl?: FetchFn;
  sleep?: (ms: number) => Promise<void>;
};

export class TimeoutError extends Error {
  readonly timeoutMs: number;
  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs} ms`);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

const RETRYABLE_STATUS = new Set([502, 503, 504]);

function methodOf(input: RequestInfo | URL, init?: RequestInit): string {
  const raw = init?.method ?? (typeof input === "object" && "method" in input ? input.method : "GET");
  return String(raw || "GET").toUpperCase();
}

function urlOf(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

/** ±30 % jitter, so a thousand instances do not retry on the same millisecond. */
function jitter(ms: number, random: () => number = Math.random): number {
  return Math.round(ms * (0.7 + random() * 0.6));
}

const realSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function createResilientFetch(options: ResilientFetchOptions = {}): FetchFn {
  const timeoutMs = options.timeoutMs ?? 8000;
  const retries = Math.max(0, options.retries ?? 2);
  const baseDelayMs = options.baseDelayMs ?? 200;
  const sleep = options.sleep ?? realSleep;

  return async function resilientFetch(input, init) {
    const doFetch = options.fetchImpl ?? fetch;
    const method = methodOf(input, init);
    const idempotent = method === "GET" || method === "HEAD";
    const attempts = idempotent ? retries + 1 : 1;

    let lastError: unknown;
    // Kept so an exhausted retry budget can still hand back the upstream's own
    // answer: Supabase builds a better error from a 503 response than from a
    // synthetic throw, and the status is what the caller reasons about.
    let lastResponse: Response | undefined;

    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(new TimeoutError(timeoutMs)), timeoutMs);

      // Honour a caller's abort (e.g. the visitor navigated away) as well as ours.
      const outer = init?.signal;
      const onOuterAbort = () => controller.abort(outer?.reason);
      if (outer) {
        if (outer.aborted) controller.abort(outer.reason);
        else outer.addEventListener("abort", onOuterAbort, { once: true });
      }

      try {
        const response = await doFetch(input, {
          ...init,
          signal: controller.signal,
          // Supabase sets these itself; passing them through unchanged.
          headers: init?.headers,
        });

        if (!RETRYABLE_STATUS.has(response.status)) return response;
        lastResponse = response;
        lastError = new Error(`Upstream answered ${response.status} for ${urlOf(input)}`);
      } catch (error) {
        // A caller-initiated abort is not ours to retry.
        if (outer?.aborted) throw error;
        lastError = error;
      } finally {
        clearTimeout(timer);
        outer?.removeEventListener("abort", onOuterAbort);
      }

      if (attempt >= attempts) break;
      await sleep(jitter(baseDelayMs * 2 ** (attempt - 1)));
    }

    if (lastResponse) return lastResponse;
    throw lastError instanceof Error ? lastError : new Error(String(lastError));
  };
}

/**
 * What the Supabase clients use. Kept as one shared instance so a hoisted
 * connection pool is reused instead of rebuilt per call.
 */
export const supabaseFetch: FetchFn = createResilientFetch({ timeoutMs: 8000, retries: 2 });
