import { describe, expect, it } from "vitest";
import { clampWindow, MAX_PER_PAGE } from "@/lib/paging";

describe("clampWindow", () => {
  it("defaults to page 1, 50 per page", () => {
    expect(clampWindow()).toEqual({ page: 1, perPage: 50, from: 0, to: 49 });
  });

  it("refuses a page size above the ceiling", () => {
    expect(clampWindow(1, 100000).perPage).toBe(MAX_PER_PAGE);
    expect(clampWindow("3", "5000")).toEqual({ page: 3, perPage: 100, from: 200, to: 299 });
  });

  it("treats junk and negatives as page 1", () => {
    for (const bad of [0, -4, Number.NaN, "abc", undefined]) {
      expect(clampWindow(bad as number).page).toBe(1);
    }
  });

  it("never produces a negative offset", () => {
    expect(clampWindow(-99, -99).from).toBe(0);
  });

  it("truncates fractional input instead of trusting it", () => {
    expect(clampWindow(2.9, 10.7)).toEqual({ page: 2, perPage: 10, from: 10, to: 19 });
  });
});
