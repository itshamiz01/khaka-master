import { describe, expect, it } from "vitest";
import { coverOf, mediaAspect, mediaUrl, patternsOf, photosOf } from "@/lib/media";
import type { Design, DesignMedia } from "@/lib/types";

const media = (over: Partial<DesignMedia> & { id: string }): DesignMedia => ({
  kind: "photo",
  storage_path: `/catalogue/${over.id}.jpg`,
  dominant_color: null,
  alt_text: null,
  width: 900,
  height: 1125,
  is_cover: false,
  sort: 0,
  ...over,
});

const design = (design_media: DesignMedia[]): Design =>
  ({
    id: "d1",
    code: "KM-TST-1000",
    title: "Test design",
    slug: null,
    description: null,
    garment_type: "blouse",
    motif_style: null,
    placement: null,
    work_type: "zari",
    size_inches: 14,
    width_in: null,
    height_in: null,
    lead_time_days: 10,
    price_min_paise: 40000,
    price_max_paise: 40000,
    is_premium: false,
    is_trending: false,
    is_published: true,
    view_count: 0,
    like_count: 0,
    published_at: null,
    design_media,
  }) as Design;

describe("catalogue media", () => {
  const cover = media({ id: "cover", is_cover: true, sort: 0 });
  const photo2 = media({ id: "photo2", sort: 1 });
  const p2 = media({ id: "khaka-b", kind: "pattern", sort: 2, is_cover: false });
  const p1 = media({ id: "khaka-a", kind: "pattern", sort: 1, is_cover: false });
  const sketch = media({ id: "sketch", kind: "sketch", sort: 9 });

  it("separates khaka patterns from photographs", () => {
    const d = design([cover, photo2, p2, p1, sketch]);
    expect(patternsOf(d).map((m) => m.id)).toEqual(["khaka-a", "khaka-b"]);
    expect(photosOf(d).map((m) => m.id)).toEqual(["cover", "photo2", "sketch"]);
  });

  it("never returns a pattern as the cover", () => {
    const d = design([p1, photo2]);
    expect(coverOf(d)?.id).toBe("photo2");
  });

  it("returns null when there is no photograph at all", () => {
    expect(coverOf(design([p1]))).toBeNull();
    expect(photosOf(design([p1]))).toEqual([]);
    expect(patternsOf(design([cover]))).toEqual([]);
  });

  it("puts the flagged cover first, then sort order", () => {
    const lateCover = media({ id: "c", is_cover: true, sort: 7 });
    const early = media({ id: "a", sort: 1 });
    expect(photosOf(design([early, lateCover])).map((m) => m.id)).toEqual(["c", "a"]);
  });

  it("tells a 4:1 border strip from a portrait khaka", () => {
    expect(mediaAspect(media({ id: "x", width: 640, height: 158 }))).toBe("wide");
    expect(mediaAspect(media({ id: "x", width: 189, height: 450 }))).toBe("portrait");
    expect(mediaAspect(media({ id: "x", width: 306, height: 79 }))).toBe("wide");
    expect(mediaAspect(media({ id: "x", width: 288, height: 315 }))).toBe("square");
    expect(mediaAspect(media({ id: "x", width: 400, height: 300 }))).toBe("landscape");
  });

  it("assumes portrait when the file dimensions were never recorded", () => {
    expect(mediaAspect(media({ id: "x", width: null, height: null }))).toBe("portrait");
  });
});

describe("mediaUrl — large variant", () => {
  it("asks for the -lg sibling of a legacy flat catalogue file", () => {
    expect(mediaUrl("/catalogue/km-khk-1013.jpg", "large")).toBe("/catalogue/km-khk-1013-lg.jpg");
  });

  it("leaves a v2 hero alone — there is no -lg sibling to ask for", () => {
    const hero = "/catalogue/v2/royal-mughal-zari-mens-kurta/royal-mughal-zari-mens-kurta-hero.jpg";
    expect(mediaUrl(hero, "large")).toBe(hero);
    expect(mediaUrl(hero)).toBe(hero);
  });
});
