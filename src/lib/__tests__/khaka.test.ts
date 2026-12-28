import { describe, expect, it } from "vitest";
import {
  BAND_FOR_COMPLEXITY,
  SET_MESSAGE,
  SET_PRICE_BANDS,
  khakaSetOf,
  setReadiness,
  setSizeLabel,
} from "@/lib/khaka";
import type { Design, DesignMedia } from "@/lib/types";

const pattern = (id: string, storage_path = `/catalogue/patterns/${id}.jpg`): DesignMedia => ({
  id,
  kind: "pattern",
  storage_path,
  dominant_color: null,
  alt_text: null,
  width: 600,
  height: 800,
  is_cover: false,
  sort: 0,
});

const photo = (id: string): DesignMedia => ({
  id,
  kind: "photo",
  storage_path: `/catalogue/${id}.jpg`,
  dominant_color: null,
  alt_text: null,
  width: 900,
  height: 1125,
  is_cover: true,
  sort: 0,
});

const design = (over: Partial<Design>): Design =>
  ({
    id: "d1",
    code: "KM-KHK-1013",
    title: "Bridal Blouse Back Khaka",
    slug: null,
    description: null,
    garment_type: "blouse",
    motif_style: null,
    placement: null,
    work_type: "zari",
    size_inches: null,
    width_in: null,
    height_in: null,
    lead_time_days: 10,
    price_min_paise: 42000,
    price_max_paise: 42000,
    is_premium: false,
    is_trending: false,
    is_published: true,
    view_count: 0,
    like_count: 0,
    published_at: null,
    design_media: [],
    ...over,
  }) as Design;

describe("khakaSetOf — what may be shown to a customer", () => {
  it("shows the full set only when patterns exist and the atelier verified them", () => {
    const set = khakaSetOf(design({ patterns_verified: true, design_media: [photo("p"), pattern("a"), pattern("b")] }));
    expect(set.state).toBe("ready");
    expect(set.count).toBe(2);
    expect(set.showPatterns).toBe(true);
    expect(set.customerNote).toBe(SET_MESSAGE);
  });

  it("never shows a count or previews for unverified designs, even with files attached", () => {
    const set = khakaSetOf(design({ patterns_verified: false, design_media: [pattern("a"), pattern("b"), pattern("c")] }));
    expect(set.state).toBe("awaiting-verification");
    expect(set.count).toBe(0);
    expect(set.showPatterns).toBe(false);
  });

  it("shows concept sheets only under the concept label, never as verified", () => {
    const set = khakaSetOf(
      design({ patterns_verified: false, patterns_concept: true, design_media: [pattern("a"), pattern("b")] }),
    );
    expect(set.state).toBe("concept");
    expect(set.count).toBe(2);
    expect(set.showPatterns).toBe(true);
    expect(set.customerNote.toLowerCase()).toContain("concept");
    expect(setReadiness(design({ patterns_verified: false, patterns_concept: true, design_media: [pattern("a")] })).ready).toBe(
      false,
    );
  });

  it("does not dress a concept set up as verified when the atelier signs it off", () => {
    const set = khakaSetOf(
      design({ patterns_verified: true, patterns_concept: true, design_media: [pattern("a")] }),
    );
    expect(set.state).toBe("ready");
  });

  it("flags a verified design whose files are missing instead of claiming a set", () => {
    const set = khakaSetOf(design({ patterns_verified: true, design_media: [photo("only-photo")] }));
    expect(set.state).toBe("incomplete");
    expect(set.showPatterns).toBe(false);
  });

  it("ignores placeholder rows with no usable path", () => {
    const set = khakaSetOf(
      design({ patterns_verified: true, design_media: [pattern("a"), pattern("blank", ""), pattern("slash", "/")] }),
    );
    expect(set.count).toBe(1);
  });

  it("treats a missing design as awaiting verification rather than throwing", () => {
    expect(khakaSetOf(null).state).toBe("awaiting-verification");
    expect(khakaSetOf(undefined).count).toBe(0);
  });
});

describe("setSizeLabel", () => {
  it("counts patterns in plain language", () => {
    expect(setSizeLabel(5)).toBe("Complete set of 5 patterns");
    expect(setSizeLabel(1)).toBe("Complete set of 1 pattern");
    expect(setSizeLabel(0)).toBe("Complete khaka set");
  });
});

describe("setReadiness — the admin list", () => {
  it("marks a verified design ready and an unverified one for manual verification", () => {
    expect(setReadiness(design({ patterns_verified: true, design_media: [pattern("a")] })).ready).toBe(true);
    expect(setReadiness(design({ patterns_verified: false, design_media: [pattern("a")] })).label).toBe(
      "Manual verification required",
    );
    expect(setReadiness(design({ patterns_verified: true })).label).toBe("Verified, files missing");
  });
});

describe("price bands", () => {
  it("keeps every band inside ₹200–₹500 and none is a flat price", () => {
    const bands = Object.values(SET_PRICE_BANDS);
    expect(bands).toHaveLength(5);
    for (const band of bands) {
      expect(band.low).toBeGreaterThanOrEqual(200);
      expect(band.high).toBeLessThanOrEqual(500);
      expect(band.high).toBeGreaterThan(band.low);
    }
  });

  it("maps the four catalogue complexities onto the five bands", () => {
    expect(BAND_FOR_COMPLEXITY).toEqual({
      simple: "simple",
      medium: "normal",
      intricate: "heavy",
      bridal: "very heavy",
    });
  });
});
