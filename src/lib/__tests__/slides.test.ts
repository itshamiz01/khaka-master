import { describe, expect, it } from "vitest";
import { clampIndex, nearestIndex, wrapIndex } from "@/lib/slides";

describe("wrapIndex", () => {
  it("steps forward and back inside the range", () => {
    expect(wrapIndex(0, 1, 5)).toBe(1);
    expect(wrapIndex(3, -1, 5)).toBe(2);
  });

  it("wraps at both ends", () => {
    expect(wrapIndex(4, 1, 5)).toBe(0);
    expect(wrapIndex(0, -1, 5)).toBe(4);
  });

  it("never returns a negative index, even with a long step back", () => {
    expect(wrapIndex(1, -7, 5)).toBe(4);
  });

  it("is stable for a single pattern and for an empty set", () => {
    expect(wrapIndex(0, 1, 1)).toBe(0);
    expect(wrapIndex(0, -1, 1)).toBe(0);
    expect(wrapIndex(3, 2, 0)).toBe(0);
  });
});

describe("nearestIndex", () => {
  it("maps a scroll offset to the slide under the viewport", () => {
    expect(nearestIndex(0, 800, 5)).toBe(0);
    expect(nearestIndex(800, 800, 5)).toBe(1);
    expect(nearestIndex(2390, 800, 5)).toBe(3);
  });

  it("never exceeds the last slide or goes below zero", () => {
    expect(nearestIndex(99999, 800, 3)).toBe(2);
    expect(nearestIndex(-40, 800, 3)).toBe(0);
    expect(nearestIndex(0, 0, 3)).toBe(0);
    expect(nearestIndex(150, 0, 3)).toBe(0);
  });
});

describe("clampIndex", () => {
  it("clamps into range", () => {
    expect(clampIndex(2, 5)).toBe(2);
    expect(clampIndex(9, 5)).toBe(4);
    expect(clampIndex(-3, 5)).toBe(0);
    expect(clampIndex(0, 0)).toBe(0);
  });
});
