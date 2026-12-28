import { describe, expect, it } from "vitest";
import { isUniqueViolation, normaliseIdempotencyKey } from "@/lib/idempotency";

const KEY = "2f1c9f3e-6b4a-4f0e-9d3d-3c1f6a1b2c3d";

describe("normaliseIdempotencyKey", () => {
  it("accepts a client uuid and lowercases it", () => {
    expect(normaliseIdempotencyKey(KEY.toUpperCase())).toBe(KEY);
    expect(normaliseIdempotencyKey(`  ${KEY}  `)).toBe(KEY);
  });

  it("treats a missing key as 'no protection', not an error", () => {
    // Old clients and scripted posts must keep working.
    expect(normaliseIdempotencyKey(undefined)).toBeNull();
    expect(normaliseIdempotencyKey(null)).toBeNull();
    expect(normaliseIdempotencyKey("")).toBeNull();
  });

  it("refuses anything that is not a uuid, rather than storing it", () => {
    for (const bad of ["request-1", "12345", KEY.slice(0, -1), `${KEY}x`, 42, {}]) {
      expect(normaliseIdempotencyKey(bad as unknown)).toBeNull();
    }
  });
});

describe("isUniqueViolation", () => {
  it("recognises the Postgres unique-violation code", () => {
    expect(isUniqueViolation({ code: "23505", message: "duplicate key value" })).toBe(true);
  });

  it("does not mistake other failures for a replay", () => {
    expect(isUniqueViolation({ code: "23503" })).toBe(false); // foreign key
    expect(isUniqueViolation({ code: "42501" })).toBe(false); // permission denied
    expect(isUniqueViolation(new Error("network"))).toBe(false);
    expect(isUniqueViolation(null)).toBe(false);
    expect(isUniqueViolation("23505")).toBe(false);
  });
});
