import type { Design, DesignMedia } from "./types";

/**
 * Media can live in two places:
 *  - Supabase Storage (storage_path, no leading slash) — real catalogue uploads
 *  - /public/catalogue (leading slash) — seeded demo photos
 * One helper so components never care which.
 */
export function mediaUrl(path: string, size: "card" | "large" = "card"): string {
  if (path.startsWith("/")) {
    // Only the old flat catalogue files (`/catalogue/km-khk-1013.jpg`) have a
    // `-lg` sibling. The v2 folders ship one hero per listing, already large
    // enough, so asking for `-lg` there would 404 the customer's first image.
    const legacyFlatFile = /^\/catalogue\/[^/]+\.jpg$/.test(path);
    return size === "large" && legacyFlatFile ? path.replace(/\.jpg$/, "-lg.jpg") : path;
  }
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return `${base}/storage/v1/object/public/designs/${path}`;
}

/**
 * The khaka patterns that belong to this design — the drawings the customer
 * actually receives, in the atelier's own order.
 *
 * This filters on `kind = 'pattern'`. It used to take "everything that is not the
 * cover", which meant a second photograph of the blouse would have been handed to
 * customers under the heading "Actual Khaka Patterns". A product photo is a photo;
 * a khaka is a khaka; the catalogue never blurs the two.
 */
export function patternsOf(design: Design): DesignMedia[] {
  return (design.design_media ?? [])
    .filter((media) => media.kind === "pattern")
    .slice()
    .sort((a, b) => a.sort - b.sort);
}

/** Product photographs — cover first, then the rest in their own order. */
export function photosOf(design: Design): DesignMedia[] {
  const photos = (design.design_media ?? []).filter(
    (media) => media.kind === "photo" || media.kind === "sketch",
  );
  const cover = photos.find((media) => media.is_cover);
  const rest = photos.filter((media) => media !== cover).sort((a, b) => a.sort - b.sort);
  return cover ? [cover, ...rest] : rest;
}

export function coverOf(design: Design): DesignMedia | null {
  const media = design.design_media ?? [];
  if (!media.length) return null;
  return media.find((m) => m.is_cover && m.kind !== "pattern") ?? photosOf(design)[0] ?? null;
}

/**
 * How a pattern is shaped, so the grid can give it the room it needs.
 * A 640×158 border strip is not a square: forcing it into one is what used to
 * cut the khaka in half.
 */
export function mediaAspect(media: {
  width?: number | null;
  height?: number | null;
}): "portrait" | "landscape" | "wide" | "square" {
  if (!media.width || !media.height) return "portrait";
  const ratio = media.width / media.height;
  if (ratio > 2.2) return "wide";
  if (ratio > 1.15) return "landscape";
  if (ratio < 0.85) return "portrait";
  return "square";
}

/** Deterministic warm palette so placeholder cards look designed, not broken. */
const PLACEHOLDER_TINTS = [
  "from-[#F4EBDD] to-[#E4D3B8]",
  "from-[#EDE7DF] to-[#DCD2C4]",
  "from-[#E7EFEA] to-[#CBDCD2]",
  "from-[#F2E6E2] to-[#E0CCC6]",
  "from-[#EFEAE0] to-[#DAD0BF]",
];

export function placeholderTint(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) % 9973;
  return PLACEHOLDER_TINTS[hash % PLACEHOLDER_TINTS.length];
}
