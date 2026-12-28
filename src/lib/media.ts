import type { Design, DesignMedia } from "./types";

/**
 * Media can live in two places during early development:
 *  - Supabase Storage (storage_path, no leading slash) — real catalogue uploads
 *  - /public/catalogue (leading slash) — seeded demo photos
 * One helper so components never care which.
 */
export function mediaUrl(path: string, size: "card" | "large" = "card"): string {
  if (path.startsWith("/")) {
    return size === "large" ? path.replace(/\.jpg$/, "-lg.jpg") : path;
  }
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return `${base}/storage/v1/object/public/designs/${path}`;
}

export function coverOf(design: Design): DesignMedia | null {
  const media = design.design_media ?? [];
  if (!media.length) return null;
  return media.find((m) => m.is_cover) ?? media[0];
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
