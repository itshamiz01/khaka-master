import { describe, expect, it } from "vitest";
import { FALLBACK_RATE_CARD, estimate, type RateCard, type RateRow } from "@/lib/rates";

const card = (): RateCard => JSON.parse(JSON.stringify(FALLBACK_RATE_CARD)) as RateCard;

const row = (over: Partial<RateRow>): RateRow => ({
  id: over.code ?? "row",
  kind: "garment",
  code: "x",
  label_en: "X",
  label_hi: null,
  description_en: null,
  price_paise: 0,
  min_paise: null,
  max_paise: null,
  sort: 1,
  is_active: true,
  needs_review: false,
  ...over,
});

const base = { paperCode: "single", pinningCode: "tracing", artwork: false, quantity: 1 };

describe("estimate — the arithmetic the customer sees", () => {
  it("reproduces the worked example: sherwani 420 + master pinning 50 = 470", () => {
    const result = estimate(card(), { ...base, garmentCode: "sherwani", pinningCode: "master" });
    expect(result.ok).toBe(true);
    expect(result.garment?.price_paise).toBe(42000);
    expect(result.pinning?.price_paise).toBe(5000);
    expect(result.perPiecePaise).toBe(47000);
    expect(result.totalPaise).toBe(47000);
  });

  it("adds the paper grade charge", () => {
    const single = estimate(card(), { ...base, garmentCode: "lehenga", paperCode: "single" });
    const double = estimate(card(), { ...base, garmentCode: "lehenga", paperCode: "double" });
    const canvas = estimate(card(), { ...base, garmentCode: "lehenga", paperCode: "canvas" });
    expect(single.perPiecePaise).toBe(45000);
    expect(double.perPiecePaise).toBe(50000);
    expect(canvas.perPiecePaise).toBe(55000);
  });

  it("adds custom artwork only when it is ticked", () => {
    const without = estimate(card(), { ...base, garmentCode: "suit" });
    const withArt = estimate(card(), { ...base, garmentCode: "suit", artwork: true });
    expect(without.perPiecePaise).toBe(22000);
    expect(withArt.perPiecePaise).toBe(34000);
    expect(withArt.artworkRow?.code).toBe("fresh-cad");
  });

  it("multiplies the per-piece figure by quantity", () => {
    const result = estimate(card(), {
      garmentCode: "sherwani",
      paperCode: "double",
      pinningCode: "master",
      artwork: true,
      quantity: 4,
    });
    // 420 + 50 + 50 + 120 = 640 per piece
    expect(result.perPiecePaise).toBe(64000);
    expect(result.totalPaise).toBe(256000);
    expect(result.lines).toHaveLength(4);
  });

  it("itemises every line so nothing is hidden in the total", () => {
    const result = estimate(card(), { ...base, garmentCode: "dupatta", paperCode: "canvas", pinningCode: "master" });
    const sum = result.lines.reduce((total, line) => total + line.paise, 0);
    expect(sum).toBe(result.perPiecePaise);
    expect(result.lines.map((l) => l.kind)).toEqual(["garment", "paper", "pinning"]);
  });
});

describe("estimate — refusing to guess", () => {
  it("fails loudly on an unknown garment instead of pricing zero", () => {
    const result = estimate(card(), { ...base, garmentCode: "spacesuit" });
    expect(result.ok).toBe(false);
    expect(result.totalPaise).toBe(0);
    expect(result.error).toMatch(/garment/i);
  });

  it("rejects a quantity outside 1–500", () => {
    expect(estimate(card(), { ...base, garmentCode: "suit", quantity: 0 }).ok).toBe(false);
    expect(estimate(card(), { ...base, garmentCode: "suit", quantity: 501 }).ok).toBe(false);
    expect(estimate(card(), { ...base, garmentCode: "suit", quantity: 1.7 }).quantity).toBe(1);
  });

  it("ignores a rate line an admin has switched off", () => {
    const modified = card();
    modified.garments = modified.garments.map((g) =>
      g.code === "lehenga" ? { ...g, is_active: false } : g,
    );
    expect(estimate(modified, { ...base, garmentCode: "lehenga" }).ok).toBe(false);
  });

  it("flags an estimate below the garment floor without changing the number", () => {
    const modified = card();
    modified.garments = [row({ code: "lehenga", label_en: "Lehenga", price_paise: 20000, min_paise: 45000, max_paise: 180000 })];
    const result = estimate(modified, { ...base, garmentCode: "lehenga" });
    expect(result.range).toBe("below-min");
    expect(result.totalPaise).toBe(20000);
  });

  it("flags an estimate above the ceiling for individual quotation", () => {
    const modified = card();
    modified.garments = [row({ code: "suit", label_en: "Suit", price_paise: 30000, min_paise: 22000, max_paise: 40000 })];
    const result = estimate(modified, { ...base, garmentCode: "suit", artwork: true, quantity: 2 });
    expect(result.range).toBe("above-max");
    expect(result.perPiecePaise).toBe(42000);
  });
});

describe("estimate — honesty about the numbers", () => {
  it("carries the reference-rate flag while any line is unreviewed", () => {
    expect(estimate(card(), { ...base, garmentCode: "suit" }).needsReview).toBe(true);
  });

  it("drops the flag once the card is reviewed and no line needs review", () => {
    const reviewed = card();
    reviewed.reviewed = true;
    reviewed.garments = reviewed.garments.map((g) => ({ ...g, needs_review: false }));
    reviewed.papers = reviewed.papers.map((g) => ({ ...g, needs_review: false }));
    reviewed.pinning = reviewed.pinning.map((g) => ({ ...g, needs_review: false }));
    reviewed.artwork = reviewed.artwork.map((g) => ({ ...g, needs_review: false }));
    expect(estimate(reviewed, { ...base, garmentCode: "suit" }).needsReview).toBe(false);
  });
});

describe("WhatsApp message", () => {
  it("includes every choice and both totals", () => {
    const result = estimate(card(), {
      garmentCode: "sherwani",
      paperCode: "single",
      pinningCode: "master",
      artwork: false,
      quantity: 2,
    });
    const message = result.whatsappMessage;
    expect(message).toContain("Royal Sherwani Placket");
    expect(message).toContain("Single Butter Paper");
    expect(message).toContain("Master pinning");
    expect(message).toContain("Custom artwork: no");
    expect(message).toContain("Quantity: 2");
    expect(message).toContain("Per piece: ₹470");
    expect(message).toContain("Estimated total: ₹940");
  });

  it("says the rates are introductory while they are unreviewed", () => {
    const result = estimate(card(), { ...base, garmentCode: "suit" });
    expect(result.whatsappMessage).toMatch(/introductory reference rates/i);
  });

  it("is empty when there is nothing valid to quote", () => {
    expect(estimate(card(), { ...base, garmentCode: "spacesuit" }).whatsappMessage).toBe("");
  });
});

describe("Models A and B stay apart", () => {
  it("never prices a pattern or a khaka set inside the service calculator", () => {
    const result = estimate(card(), { ...base, garmentCode: "sleeves", quantity: 3 });
    const kinds = result.lines.map((line) => line.kind);
    expect(kinds).not.toContain("pattern");
    expect(kinds).toEqual(["garment", "paper", "pinning"]);
    // Ready-made sets live between ₹200 and ₹500; a service line is a different unit.
    expect(result.perPiecePaise).toBe(18000);
  });
});
