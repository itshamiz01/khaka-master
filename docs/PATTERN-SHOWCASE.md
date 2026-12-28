# Pattern showcase — what changed and what is still open

_Closed 2026-12-28 · branch `arena/c02d14ca-khaka-master` · commit `b9fcbf1`_

## The idea

A khaka design page used to show one photograph. That is a lie about the product: the
customer is buying a set of drawn motifs — a neckline scallop, a vine, a border repeat —
and the friend builds each one separately. The detail page now shows the hero as before
and then, underneath, the individual patterns, named and numbered, each openable full
screen.

## Data model — extended, not duplicated

No new table. Patterns are the existing `design_media` rows with `is_cover = false`.
Migration `0006_pattern_metadata` adds:

| column      | purpose                                            |
| ----------- | -------------------------------------------------- |
| `label`     | "Neckline scallop" — the name shown on the card     |
| `reference` | `KM-ZAR-1016-P01` — the number the atelier quotes   |
| `note`      | one line of description                            |

plus a partial index `design_media_patterns_idx (design_id, sort) where not is_cover` and
`design_media_sort_check (sort >= 0)`. RLS was already correct — read for everyone,
write for artisan/admin — so policies are untouched.

Cover lookup stays `find(m => m.is_cover)`; patterns are `filter(!m.is_cover).sort(by sort)`.

## Customer side (`/designs/[code]`)

- **Hero** — unchanged image and framing, now wrapped by `ProductHero`, which adds a
  "View full" control opening a full-screen viewer with zoom.
- **Patterns** — `PatternShowcase` sits full width below the two-column block:
  2 columns on mobile, 3 at `sm`, 4 at `lg`. Each card carries the crop, the name, the
  reference number and the note.
- **Lightbox** — one shared viewer for all patterns: zoom in/out, previous/next,
  close, Esc / ← / →, and horizontal swipe on touch.
- **Honesty rules** — images are lazy-loaded with a shimmer skeleton; if a design has no
  pattern rows the whole section is not rendered. No placeholder art, no random crops.
- **Unchanged** — URLs, page metadata, JSON-LD, buying and enquiry buttons, the WhatsApp
  link, and `SaveButton` are exactly as they were.

## Admin side (`/admin/designs/new`, `/admin/designs/[id]`)

Two clearly separate areas in the form:

1. **Main image** — the existing single cover upload.
2. **Individual patterns** — multi-file add (JPG/PNG/WebP, ≤ 8 MB each, rejected with a
   message otherwise), a name / reference / description field per pattern, ↑ ↓ reorder,
   ✕ remove, and a live count.

New files are uploaded to the `designs` bucket under `<user id>/patterns/` at submit, so
a cancelled form leaves no rows behind. `saveDesign` then reconciles: rows the admin kept
are updated, new rows inserted, removed rows deleted, and `sort` rewritten to match the
order on screen. Writes stay admin-only through the existing RLS policies.

## Seeded patterns (real crops, 12 rows)

| Design        | Patterns                                                                         |
| ------------- | -------------------------------------------------------------------------------- |
| `KM-KHK-1013` | Rose and buds · Climbing vine · Centre rose cluster · Scalloped hem border · Side vine |
| `KM-KHK-1014` | Peacock pair · Jaal lattice · Paisley corner · Floral edge band                    |
| `KM-ZAR-1016` | Neckline scallop · Floral vine · Shoulder spray                                    |

Files: `public/catalogue/patterns/*.jpg`, 640 px, 6–49 KB, cropped from the hero sheets
and visually checked on a contact sheet before being committed. `supabase/seed_patterns.sql`
is the idempotent mirror of the live rows.

**Still open:** the other 15 designs have no pattern rows yet, so their pages correctly
show no pattern section. They need real crops from the friend, not generated ones.

## Verification

- `npx tsc --noEmit` clean · `npm run build` green · `scripts/validate-schema.py` 22/22
- `/designs/KM-KHK-1013` → 5 cards, 5 references; `/designs/KM-ZAR-1016` → 3 cards;
  `/designs/KM-BRD-1001` → no section, page still 200; `/designs` listing unaffected.
- Not verifiable from this sandbox: the admin upload flow itself (no network egress to
  Supabase from the sandbox, so no login). Confirm once on the live URL: add a pattern to
  a spare design, save, reload the page.

## Test cases to run by hand on the live site

1. Patterned design on desktop — grid of 3–4 per row, names and numbers legible.
2. Same page on a phone — 2 per row, nothing overflows.
3. Tap a pattern — lightbox opens, zoom works, arrows step through, swipe moves.
4. Esc / ✕ / backdrop all close the viewer.
5. Design without patterns — no heading, no empty grid, no broken image.
6. Hero — identical to before, "View full" opens the same image large.
7. Order / quote / WhatsApp buttons still work on a patterned design.
8. Admin — add three patterns, reorder, rename, remove one, save, reload; page matches.
9. Upload a PDF or a 12 MB file as a pattern — rejected with a readable message.
