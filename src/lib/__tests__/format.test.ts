import { describe, expect, it } from "vitest";
import { formatDate, inr, inrRange, leadTime, shortDate, titleCase } from "@/lib/format";

describe("money", () => {
  it("formats paise as whole rupees without decimals", () => {
    expect(inr(120000)).toBe("₹1,200");
    expect(inr(0)).toBe("₹0");
  });

  it("says nothing rather than ₹NaN when the value is missing", () => {
    expect(inr(null)).not.toContain("NaN");
    expect(inr(undefined)).not.toContain("NaN");
  });

  it("collapses an equal range to one price", () => {
    expect(inrRange(50000, 50000)).toBe(inr(50000));
  });

  it("shows a range when the bounds differ", () => {
    expect(inrRange(50000, 90000)).toContain("–");
  });
});

describe("copy helpers", () => {
  it("turns a slug into a label", () => {
    expect(titleCase("hand-embroidery")).toBe("Hand Embroidery");
    expect(titleCase(null)).toBe("—");
  });

  it("describes lead time in words", () => {
    expect(leadTime(5)).toBe("5 days");
    expect(leadTime(21)).toBe("3 weeks");
    expect(leadTime(null)).toBe("On request");
  });

  it("returns a dash for an unparseable date instead of throwing", () => {
    // Before Phase D this threw a RangeError from Intl.format and took the page down.
    expect(formatDate("not a date")).toBe("—");
    expect(formatDate(null)).toBe("—");
    expect(shortDate(undefined)).toBe("—");
    expect(formatDate("2026-01-15")).toMatch(/2026/);
  });
});
