import { describe, expect, it } from "vitest";
import { maskEmail, scrub } from "@/lib/log";

describe("log redaction", () => {
  it("masks the local part of an email", () => {
    expect(maskEmail("hamid.ansari@example.com")).toBe("h***@example.com");
    expect(maskEmail("not-an-email")).toBe("not-an-email");
  });

  it("drops values whose key looks like a secret", () => {
    const out = scrub({
      password: "correct horse",
      access_token: "eyJhbGciOi",
      apikey: "sb_secret",
      cookie: "sb-auth=abc",
      safe: "kept",
    }) as Record<string, unknown>;

    expect(out).toEqual({
      password: "[redacted]",
      access_token: "[redacted]",
      apikey: "[redacted]",
      cookie: "[redacted]",
      safe: "kept",
    });
  });

  it("redacts secrets at any depth", () => {
    const out = scrub({ request: { headers: { authorization: "Bearer abc" } } }) as {
      request: { headers: { authorization: string } };
    };
    expect(out.request.headers.authorization).toBe("[redacted]");
  });

  it("keeps errors readable without their stack", () => {
    const error = Object.assign(new Error("fetch failed: timeout"), { code: "ETIMEDOUT" });
    expect(scrub(error)).toEqual({ name: "Error", message: "fetch failed: timeout", code: "ETIMEDOUT" });
  });

  it("truncates long strings rather than dumping a payload", () => {
    const out = scrub("x".repeat(5000)) as string;
    expect(out.length).toBeLessThan(500);
    expect(out.endsWith("…")).toBe(true);
  });

  it("survives circular structures", () => {
    const node: Record<string, unknown> = { name: "root" };
    node.self = node;
    expect(scrub(node)).toEqual({ name: "root", self: "[circular]" });
  });

  it("caps arrays so one log line cannot become a page of text", () => {
    const out = scrub(Array.from({ length: 50 }, (_, i) => i)) as unknown[];
    expect(out).toHaveLength(21);
    expect(out[20]).toBe("[+30 more]");
  });
});
