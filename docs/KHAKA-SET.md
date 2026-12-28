# The complete khaka set — pricing, verification and delivery

_28 Dec 2026 · migration `0013_khaka_set.sql` (applied to `fakgmktbixndpesokqdk`) · Model A_

## 1. What is being sold

One product purchase buys one finished design **and every original khaka pattern needed to
recreate it**, as a single package at a single price. Patterns are never sold individually, are
never priced individually, and are never separate line items anywhere in the app.

The sentence used verbatim on every design page and in the request form:

> Purchase this design and receive the complete set of original Khaka patterns required to recreate it.

## 2. Price of a set

| Band | Range |
|---|---|
| Simple | ₹200–300 |
| Normal | ₹250–350 |
| Medium | ₹300–400 |
| Heavy | ₹400–450 |
| Very heavy | ₹450–500 |

The catalogue's `complexity_level` enum has four values, so the five bands are reached by
mapping rather than a data migration: `simple → simple`, `medium → normal`,
`intricate → heavy`, `bridal → very heavy`. Checked against the live database: **18 designs,
18 in band, 13 distinct prices between ₹200 and ₹485** — no repricing was needed and no order
or transaction was touched.

## 3. Image accuracy — the verification gate

A pattern image may appear on a design page only if it is the actual original pattern of *that*
design. No stock art, no illustration, no "visually similar" borrowing.

* `designs.patterns_verified` + `patterns_verified_at` — the atelier's confirmation.
* `khakaSetOf()` in `src/lib/khaka.ts` returns one of three states:
  * **ready** — verified and at least one file attached → message, count, named list with
    reference numbers, preview tiles.
  * **awaiting-verification** — unconfirmed (even if files exist) → **count 0, no previews**, plus:
    _"The original khaka patterns for this design are with our atelier for verification…"_
  * **incomplete** — confirmed but files missing → _"…the pattern files are not on the site yet."_
* Admin: a **Khaka set verified** switch in the design editor; the designs list shows
  `Set verified` / `Manual verification required` / `Verified, files missing` and a count of
  designs needing verification.

### Current classification

| Design | Patterns | State |
|---|---|---|
| KM-KHK-1013 | 5 | verified |
| KM-KHK-1014 | 4 | verified |
| KM-ZAR-1016 | 3 | verified |
| The other 15 | 0 | **manual verification required** — no previews, no count |

The three verified designs were confirmed from their own asset records (every pattern reference
embeds the design code). Untick the box to revoke; tick it after uploading the real sheets for
the rest.

## 4. What the customer sees

Design page — **What you'll get**: the verbatim sentence, the set price, "previews here;
print-ready originals released once your order is confirmed", the pattern list when verified,
the honest verification line when not, and the CTA **Get the complete set — ₹420**.

Cards read `₹420 · complete set`, with `Complete set of N patterns` only where verified.

Request form (`/request?design=KM-KHK-1013`) identifies the design, the set size and the single
price, and carries a hidden `design_id`.

## 5. Orders record the exact set

`orders.khaka_manifest` (jsonb) is written by `create_order_from_quote()` via
`public.khaka_manifest(design)` at the instant the order is created. Rolled-back probe, all seven
checks true:

| # | Check | Result |
|---|---|---|
| 1 | patterns snapshotted | 5 |
| 2 | manifest code | KM-KHK-1013 |
| 3 | `orders.design_id` from the request | true |
| 4 | first reference | KM-KHK-1013-P01 |
| 5 | order total | ₹420 (42 000 paise) |
| 6 | timeline note | "…complete khaka set: 5 patterns" |
| 7 | manifest after renaming a catalogue pattern | still "Rose and buds" |

Customers see it on `/orders` — a collapsible "Complete set of 5 patterns included ·
KM-KHK-1013" with every label, reference and the capture date.

## 6. Downloads before purchase

Nothing print-ready is public: the pattern files in `public/catalogue/patterns/` are 180–640 px
reference previews, and the showcase renders with `allowDownload={false}`. Full-size originals
are not on the web; the atelier sends them on order confirmation. When M3 arrives they belong in
a private Storage bucket gated on order status.

## 7. Model separation

Model A is the complete set at one price (₹200–₹500). Model B — custom CAD, hand-drawn khaka,
paper grades, pinning — is priced per piece by the calculator and confirmed by quotation. They
share no price field; see `docs/SERVICES.md`.

## How the set is presented

Two rules, both enforced in code rather than in a style guide.

**Never crop a design.** A khaka is a drawing on a sheet, and a sheet has a shape.
Every catalogue surface — the card grid, the home tiles, saved designs, the admin
lists, the quote reference — renders with `object-contain` on a neutral ground, so
a 21:9 border strip and a 4:5 garment shot are both shown whole. The product hero
goes further: its frame takes the *image's* aspect (`mediaAspect`) instead of
imposing one, so a landscape drawing is not shrunk into a tall box. There is no
`object-cover` left anywhere under `src/`; `grep -rn "object-cover" src` is the
regression test.

**The first image is the finished piece.** `coverOf()` returns the media row marked
`is_cover`, and the cover of a design is the photograph of the finished garment —
never one of its patterns. `photosOf()` then orders the rest; `patternsOf()` holds
only `kind = 'pattern'` rows, so a photograph can never leak into the pattern set.

**The patterns are slides, not thumbnails.** Opening a design shows the product
gallery, then the whole set one sheet at a time (`components/pattern-slides.tsx`):
swipe or arrows, a `3 / 5` counter, the atelier's label and the pattern reference
under each sheet, a thumbnail rail for jumping, and the full-size viewer on tap.
Each sheet is fitted whole inside its slide — the pattern is the thing being
looked at, so the container yields, not the drawing.

**When the set is not published, say so.** A design with no verified patterns shows
`PatternsPending` in that same position: the honest note from `khakaSetOf()` plus an
*Ask for the pattern list* button. An empty space would read as a broken page, and a
borrowed drawing from another design would be a lie.
