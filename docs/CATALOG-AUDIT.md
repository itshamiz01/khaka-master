# Catalogue audit — images, khaka patterns and pricing

*Audited 2026-12-28 against the live database (18 published designs, 27 media rows) and the files in
`public/catalogue/`. Every number below was measured, not estimated.*

---

## The short version

Three things were wrong, and only one of them could be fixed by me.

| Problem | Verdict |
|---|---|
| **Display cropping** | **Fixed.** Patterns and product photos are now shown whole (`object-contain`) — this was a real code defect, and the 4:1 khaka border strips were being cut in half by square containers. |
| **Wrong or missing photographs** | **Cannot be fixed here.** 6 designs have no image; the 12 that do have a single AI-generated close-up, not a photograph of the real piece. I did not invent replacements — you asked for exactly that, and a fake photograph on a product page is worse than a flagged one. |
| **Prices ₹399–₹7,800** | **Fixed.** All 18 re-priced inside ₹200–₹500 by a documented rule, with the previous value recorded beside each line so any single price can be reverted. |

---

## 1. What the images actually are

Measured with `python` on the files themselves:

* **12 cover images**, all exactly **900×1125** (4:5) with a 1400×1750 `-lg` version. Same aspect ratio,
  consistent quality, no watermarks.
* **6 designs have no image at all** — they render the tinted "Photo coming soon" tile.
* **12 khaka pattern files** across 3 designs (`khk-1013` ×5, `khk-1014` ×4, `zar-1016` ×3), at
  **180–640 px wide**. Four of them are long strips (ratio 4.05, 3.87, 1.30) — a border khaka is
  wider than it is tall by design.
* `patterns/` filenames match the `design_media` rows exactly: no orphan files, no orphan rows.

**The cropping was ours, not yours.** Pattern cards were `aspect-square` + `object-fit: cover`, so a
640×158 border strip was cropped to a square — a quarter of the drawing, blown up. Product cards used
`cover` plus a 4 % hover zoom. Both are now `contain` on a neutral ground, and the lightbox shows the
original file edge to edge at any aspect ratio.

**What I could not do:** the 12 cover images are tight close-up compositions. In `KM-BLO-1005` the
blouse runs off the top, bottom and left of the frame — the neckline edge, the sleeve and the hem are
all outside the picture. No CSS makes the rest of a blouse appear. That needs your photographer, and
the admin form already accepts the replacement.

---

## 2. The khaka-pattern bug (the important one)

The product page used to treat **every non-cover image as a khaka pattern**:

```ts
// before — anything that is not the cover is a "pattern"
design.design_media.filter((media) => !media.is_cover)
```

That works only while nothing else has ever been attached. The moment the atelier uploads the second
photograph of a blouse — which is exactly requirement 5 of the brief — that photograph would have been
published to customers under the heading *"Actual Khaka Patterns Used in This Design"*. The catalogue
would have been lying about what the customer receives.

Fixed in three places, no new tables:

1. `media_kind` gained a **`pattern`** value (migration `0010`), and every existing pattern row was
   reclassified (migration `0011`) — the rows already had `label`, `reference`, `note` and `sort`, so
   the data model was right; only the `kind` was missing.
2. `patternsOf()` / `photosOf()` in `src/lib/media.ts` split the two by `kind`, with tests.
3. The admin form now writes `kind: 'pattern'` for pattern uploads, so the split stays true.

## 3. Pricing

Policy applied as bands, with a complexity score so no two different designs get the same number by
default:

```
score = patterns (0–3) + size (0–3) + lead time (0–3)          → 0…9
price = band_low + (band_high − band_low) × score/9, rounded to ₹5
```

| Complexity (`complexity_level`) | Band | Designs | Prices |
|---|---|---|---|
| `simple` — simple / light | ₹200–₹250 | 3 | ₹200, ₹205, ₹210 |
| `medium` — normal / medium detail | ₹250–₹400 | 3 | ₹265, ₹285, ₹315 |
| `intricate` — heavy | ₹400–₹450 | 9 | ₹410–₹430 |
| `bridal` — very heavy / complex | ₹450–₹500 | 3 | ₹465, ₹470, ₹485 |

**13 distinct prices, range ₹200–₹485, nothing at ₹500.** The five-tier policy maps onto the four
existing `complexity_level` values: your "Normal ₹250–350" is served by `medium`, whose band starts at
₹250. If you want a literal fifth tier in the database, that is one enum value and a re-run of the
same rule.

**A second, separate bug fixed:** four designs carried a fixed price **and** a different min/max range
at the same time — `KM-SUT-1009` showed ₹499 on the card and ₹750–₹1,300 further down the page. Every
design now has one price, and `pricing_mode` is `fixed`. Physical handwork is still quoted separately —
that is what the product page already told customers.

**Orders and quotations are untouched.** They store their own totals when raised, so no past agreement
changes. Migration `0012` records every previous value in a comment block for a one-copy revert.

---

## 4. Per-product audit

| Product | Hero image | Cropping | Khaka patterns | Price | Action |
|---|---|---|---|---|---|
| `KM-KHK-1015` Sleeve Buti Khaka Sheet | 1 photo · 900×1125 | Tight crop — garment not shown whole | **0** | ₹200 (was ₹399) | Needs Hero Image replacement · Needs actual Khaka patterns |
| `KM-KUR-1010` Kurta Yoke Geometric | None | — (no image) | **0** | ₹210 (was ₹600) | Needs Hero Image replacement · Needs actual Khaka patterns |
| `KM-SUT-1009` Suit Neck Arabic | 1 photo · 900×1125 | Tight crop — garment not shown whole | **0** | ₹205 (was ₹499) | Needs Hero Image replacement · Needs actual Khaka patterns |
| `KM-BLO-1006` Simple Sleeve Buti | None | — (no image) | **0** | ₹265 (was ₹450–750) | Needs Hero Image replacement · Needs actual Khaka patterns |
| `KM-DUP-1008` Dupatta Corner Paisley | None | — (no image) | **0** | ₹285 (was ₹900) | Needs Hero Image replacement · Needs actual Khaka patterns |
| `KM-SAR-1004` Saree Border Floral | 1 photo · 900×1125 | Tight crop — garment not shown whole | **0** | ₹315 (was ₹1200) | Needs Hero Image replacement · Needs actual Khaka patterns |
| `KM-BLO-1005` Aari Blouse Back | 1 photo · 900×1125 | Tight crop — garment not shown whole | **0** | ₹415 (was ₹1500–2600) | Needs Hero Image replacement · Needs actual Khaka patterns |
| `KM-BOU-1012` Boutique Collection Mix | None | — (no image) | **0** | ₹410 (was ₹2400–4000) | Needs Hero Image replacement · Needs actual Khaka patterns |
| `KM-FAN-1011` Fancy Dress Calligraphy | None | — (no image) | **0** | ₹420 (was ₹1650–2800) | Needs Hero Image replacement · Needs actual Khaka patterns |
| `KM-KHK-1013` Bridal Blouse Back Khaka | 1 photo · 900×1125 | Tight crop — garment not shown whole | 5 | ₹420 (was ₹599) | Needs Hero Image replacement · Patterns unverified — confirm mapping |
| `KM-KHK-1014` Saree Pallu Peacock Khaka | 1 photo · 900×1125 | Tight crop — garment not shown whole | 4 | ₹420 (was ₹899) | Needs Hero Image replacement · Patterns unverified — confirm mapping |
| `KM-SAR-1003` Saree Pallu Peacock | 1 photo · 900×1125 | Tight crop — garment not shown whole | **0** | ₹420 (was ₹2200–3800) | Needs Hero Image replacement · Needs actual Khaka patterns |
| `KM-SAR-1018` Wine Zari Jaal Saree Border | 1 photo · 900×1125 | Tight crop — garment not shown whole | **0** | ₹430 (was ₹2600–3800) | Needs Hero Image replacement · Needs actual Khaka patterns |
| `KM-SHR-1007` Sherwani Yoke Mughal | 1 photo · 900×1125 | Tight crop — garment not shown whole | **0** | ₹420 (was ₹2800–4500) | Needs Hero Image replacement · Needs actual Khaka patterns |
| `KM-ZAR-1016` Emerald Zari Blouse Back | 1 photo · 900×1125 | Tight crop — garment not shown whole | 3 | ₹430 (was ₹2800–4200) | Needs Hero Image replacement · Patterns unverified — confirm mapping |
| `KM-BRD-1001` Bridal Lehenga Full Set | 1 photo · 900×1125 | Tight crop — garment not shown whole | **0** | ₹485 (was ₹4500–7800) | Needs Hero Image replacement · Needs actual Khaka patterns |
| `KM-BRD-1002` Heavy Bridal Neckline | None | — (no image) | **0** | ₹465 (was ₹1800–3200) | Needs Hero Image replacement · Needs actual Khaka patterns |
| `KM-ZRD-1017` Zardozi Sherwani Yoke | 1 photo · 900×1125 | Tight crop — garment not shown whole | **0** | ₹470 (was ₹4500–7200) | Needs Hero Image replacement · Needs actual Khaka patterns |

**Nothing in the catalogue qualifies as "Correct — ready to publish"**, because no khaka has been
confirmed by the atelier as the actual pattern for its product. That is the honest state: the display,
the data model and the prices are now right; the photographs and the pattern association are yours.

---

## 5. What you need to do (in order of impact)

1. **Photograph the real pieces.** One full-garment shot per design, whole blouse or saree in frame,
   plain wall, no crop — then upload it as the cover in `/admin/designs`. 12 replacements, 6 first photos.
2. **Attach the actual khaka sheets** to each design in the admin form (patterns section): image, name,
   reference, one-line note. 15 designs still have none; 3 have patterns that need your confirmation.
3. **Confirm or adjust the prices.** Every one is editable per design; the complexity select shows the
   band it should sit in.

The admin form does all three — upload, reorder, label, delete, publish.

---

## 6. Acceptance status

| # | Criterion | Status |
|---|---|---|
| 1 | Hero images display the complete design | **No** — 12 covers are close-ups, 6 missing. Display is correct; sources are not. |
| 2 | No unnecessary cropping | **Yes** — `object-contain` everywhere a customer sees an image |
| 3 | Incorrect images replaced | **No** — flagged, not faked |
| 4 | Multiple images per product | **Yes** — gallery + thumbnails, ready for uploads |
| 5 | Multiple khaka patterns per product | **Yes** — `kind='pattern'`, ordered, unlimited (verified: 5, 4, 3) |
| 6 | Actual patterns visible on the product page | **Yes** — "Actual Khaka Patterns Used in This Design" |
| 7 | No unrelated patterns shown | **Yes** — patterns are per-design rows; a photo can no longer be shown as a khaka |
| 8 | Original aspect ratios maintained | **Yes** — `contain` + full-size lightbox, verified on 4:1 strips |
| 9 | Prices within ₹200–₹500 | **Yes** — 18/18, measured |
| 10 | Admins can manage images and patterns | **Yes** — existing editor, patterns now typed |
| 11 | Existing orders unaffected | **Yes** — no order/quote rows touched |
| 12 | Mobile and desktop | **Yes by layout** — 2-column pattern grid on phones; not verified on real hardware |
