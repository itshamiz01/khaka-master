import { describe, expect, it } from "vitest";
import {
  addDaysIso,
  advanceShare,
  defaultAdvancePaise,
  quoteState,
  quoteTotals,
  suggestDeliveryDate,
  suggestValidUntil,
  todayIso,
} from "@/lib/quote";

describe("quoteTotals", () => {
  it("adds shipping to the design fee", () => {
    expect(quoteTotals({ amountPaise: 120_000, shippingPaise: 8_000, advancePaise: 60_000 })).toEqual({
      totalPaise: 128_000,
      advancePaise: 60_000,
      balancePaise: 68_000,
    });
  });

  it("never lets the advance exceed the total", () => {
    const totals = quoteTotals({ amountPaise: 50_000, shippingPaise: 0, advancePaise: 90_000 });
    expect(totals.advancePaise).toBe(50_000);
    expect(totals.balancePaise).toBe(0);
  });

  it("refuses negative money", () => {
    const totals = quoteTotals({ amountPaise: -100, shippingPaise: -5_000, advancePaise: -1 });
    expect(totals.totalPaise).toBe(0);
    expect(totals.advancePaise).toBe(0);
  });

  it("rounds paise, never rupees-as-float", () => {
    expect(quoteTotals({ amountPaise: 100.4, shippingPaise: 0.4, advancePaise: 50 }).totalPaise).toBe(100);
  });
});

describe("defaultAdvancePaise", () => {
  it("takes half, rounded to a whole rupee", () => {
    expect(defaultAdvancePaise(120_000)).toBe(60_000);
    expect(defaultAdvancePaise(81_000)).toBe(40_500); // ₹810 → ₹405
    expect(defaultAdvancePaise(100_050)).toBe(50_000); // ₹1000.50 → ₹500.25 → ₹500
  });

  it("handles zero", () => {
    expect(defaultAdvancePaise(0)).toBe(0);
  });
});

describe("dates", () => {
  const fixed = new Date("2026-01-15T06:00:00Z");

  it("uses the atelier's date, not the server's UTC date", () => {
    // 18:30 UTC is already the next day in India.
    expect(todayIso(new Date("2026-01-15T18:30:00Z"))).toBe("2026-01-16");
  });

  it("adds days across month and year boundaries", () => {
    expect(addDaysIso("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDaysIso("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysIso("2028-02-28", 1)).toBe("2028-02-29"); // leap year
  });

  it("suggests delivery from production days", () => {
    expect(suggestDeliveryDate(21, fixed)).toBe("2026-02-05");
    expect(suggestDeliveryDate(0, fixed)).toBe("2026-01-16"); // at least tomorrow
  });

  it("suggests a week to decide", () => {
    expect(suggestValidUntil(fixed)).toBe("2026-01-22");
  });
});

describe("quoteState", () => {
  it("a sent quote is awaiting an answer", () => {
    expect(quoteState("sent", "2026-02-01", "2026-01-15")).toBe("awaiting");
  });

  it("a lapsed quote reads as expired before any job touches it", () => {
    expect(quoteState("sent", "2026-01-10", "2026-01-15")).toBe("expired");
  });

  it("maps the rest of the lifecycle", () => {
    expect(quoteState("draft", null)).toBe("draft");
    expect(quoteState("accepted", null)).toBe("accepted");
    expect(quoteState("rejected", null)).toBe("declined");
    expect(quoteState("superseded", null)).toBe("superseded");
    expect(quoteState("expired", null)).toBe("expired");
  });
});

describe("advanceShare", () => {
  it("reports the up-front percentage", () => {
    expect(advanceShare(60_000, 120_000)).toBe(50);
    expect(advanceShare(0, 120_000)).toBe(0);
    expect(advanceShare(120_000, 120_000)).toBe(100);
  });

  it("survives a zero total", () => {
    expect(advanceShare(0, 0)).toBe(0);
  });
});
