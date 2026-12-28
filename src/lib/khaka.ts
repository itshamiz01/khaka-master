/**
 * The complete khaka set is the product.
 *
 * A customer never buys "one pattern". They buy a finished design, and the
 * delivery is every original khaka needed to recreate it — the neckline, the
 * sleeves, the borders, the motifs — as one package at one price. Nothing in the
 * app charges per pattern, and nothing in the UI implies that it could.
 *
 * This module holds the rules that follow, in a form the tests can pin down:
 *
 *  1. What a set is allowed to look like on a customer's screen. Patterns are only
 *     shown once the atelier has confirmed they are the actual set for *this*
 *     design. Unverified means "we'll confirm the exact list with your quote" —
 *     never a guess, never a stand-in from another design.
 *  2. What the price means. The price on the card is the price of the set.
 */

import type { Complexity, Design } from "./types";

export const SET_MESSAGE =
  "Purchase this design and receive the complete set of original Khaka patterns required to recreate it.";

/**
 * Indicative price bands, keyed by how dense the handwork is. These describe the
 * *set*, not a sheet. They live here for copy and admin guidance; the actual
 * number on a design is `fixed_price_paise`, set by the atelier inside its band.
 */
export const SET_PRICE_BANDS: Record<string, { low: number; high: number }> = {
  simple: { low: 200, high: 300 },
  normal: { low: 250, high: 350 },
  medium: { low: 300, high: 400 },
  heavy: { low: 400, high: 450 },
  "very heavy": { low: 450, high: 500 },
};

/**
 * The catalogue's complexity enum predates the five-band model. Mapping instead of
 * migrating keeps existing rows (and their prices) untouched.
 */
export const BAND_FOR_COMPLEXITY: Record<Complexity, keyof typeof SET_PRICE_BANDS> = {
  simple: "simple",
  medium: "normal",
  intricate: "heavy",
  bridal: "very heavy",
};

export type SetState =
  /** Real, confirmed patterns are attached: safe to show the full set. */
  | "ready"
  /** Drawn from the design spec as concept artwork: shown, but labelled as such. */
  | "concept"
  /** Files are attached but an admin has not approved them, or none are attached. */
  | "awaiting-verification"
  /** Confirmed as complete by the atelier but a pattern file is missing. */
  | "incomplete";

export type KhakaSet = {
  state: SetState;
  /** Number of patterns actually attached. */
  count: number;
  /** True only when customers may see the pattern images and the count. */
  showPatterns: boolean;
  /** What the customer is told about delivery of the set. */
  customerNote: string;
};

const AWAITING =
  "The original khaka patterns for this design are with our atelier for verification. " +
  "We confirm the exact pattern list with you in writing before any payment.";

const CONCEPT =
  "These are concept khaka drawings prepared from this design's specification, not yet the " +
  "atelier's verified production sheets. We confirm the final pattern set with you in writing " +
  "before any payment, and replace any sheet that differs.";

const NO_FILES =
  "This design is confirmed, but the pattern files are not on the site yet. " +
  "We send the complete set with your written quote.";

/**
 * Decide what may be shown for a design, from the three things that matter:
 * how many patterns exist, whether an admin verified them, and how many files are
 * actually readable. Never returns a positive count for an unverified design.
 */
export function khakaSetOf(
  design: Pick<Design, "patterns_verified" | "patterns_concept" | "design_media"> | null | undefined,
): KhakaSet {
  const patterns = (design?.design_media ?? []).filter(
    (m) => m.kind === "pattern" && Boolean(m.storage_path) && m.storage_path !== "/",
  );
  const count = patterns.length;
  const verified = Boolean(design?.patterns_verified);

  if (verified && count > 0) {
    return {
      state: "ready",
      count,
      showPatterns: true,
      customerNote: SET_MESSAGE,
    };
  }

  // Concept sheets may be shown, but only wearing the concept label — the set is
  // never called verified, and the count is still a count of drawings, not of
  // confirmed production files.
  if (!verified && Boolean(design?.patterns_concept) && count > 0) {
    return { state: "concept", count, showPatterns: true, customerNote: CONCEPT };
  }

  if (verified && count === 0) {
    return { state: "incomplete", count: 0, showPatterns: false, customerNote: NO_FILES };
  }

  return { state: "awaiting-verification", count: 0, showPatterns: false, customerNote: AWAITING };
}

/** "Complete set of 5 patterns" — used in headings, order notes and the admin list. */
export function setSizeLabel(count: number): string {
  if (count <= 0) return "Complete khaka set";
  return `Complete set of ${count} ${count === 1 ? "pattern" : "patterns"}`;
}

/**
 * Is this design saleable as a set? Used by the admin list to separate designs
 * that can honestly be sold from those needing the atelier's confirmation.
 */
export function setReadiness(design: Pick<Design, "patterns_verified" | "patterns_concept" | "design_media">) {
  const set = khakaSetOf(design);
  return {
    ready: set.state === "ready",
    label:
      set.state === "ready"
        ? "Set verified"
        : set.state === "concept"
          ? "Concept sheets — awaiting verification"
          : set.state === "incomplete"
            ? "Verified, files missing"
            : "Manual verification required",
  };
}
