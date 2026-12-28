/**
 * Slide maths for the khaka pattern carousel.
 *
 * Kept separate from the component so the wrap-around behaviour can be tested
 * without a DOM: an arrow at the last pattern must land on the first, and the
 * scroll position must always map back to exactly one slide. Off-by-one here is
 * the classic carousel bug — a slide count that disagrees with the position, so
 * the counter reads "3 / 4" while the fourth drawing is on screen.
 */

/** Move `delta` slides, wrapping at both ends. Never returns a negative index. */
export function wrapIndex(index: number, delta: number, count: number): number {
  if (count <= 0) return 0;
  const size = Math.floor(count);
  const from = Number.isFinite(index) ? Math.trunc(index) : 0;
  const step = Number.isFinite(delta) ? Math.trunc(delta) : 0;
  return ((from + step) % size + size) % size;
}

/** Which slide is under the viewport, from its scroll offset. */
export function nearestIndex(scrollLeft: number, slideWidth: number, count: number): number {
  if (count <= 0) return 0;
  // Before layout there is no slide width: the only honest answer is the first
  // slide. Dividing by a stand-in would silently report the last one.
  if (!(slideWidth > 0)) return 0;
  const left = Number.isFinite(scrollLeft) ? scrollLeft : 0;
  return Math.max(0, Math.min(Math.floor(count) - 1, Math.round(left / slideWidth)));
}

/** Clamp an index into range — for taps on thumbnails and deep links. */
export function clampIndex(index: number, count: number): number {
  if (count <= 0) return 0;
  const value = Number.isFinite(index) ? Math.trunc(index) : 0;
  return Math.max(0, Math.min(Math.floor(count) - 1, value));
}
