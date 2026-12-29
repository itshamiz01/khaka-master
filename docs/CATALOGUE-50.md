# The 50-listing catalogue (v2)

The old eighteen listings are archived (unpublished, kept in the database so nothing is lost).
In their place sit **fifty new listings**, each generated from one specification in
`scripts/catalogue/specs.mjs`, each with its **own** hero image folder and its **own** complete
khaka sheet set. Nothing is shared between two products: no pattern sheet is reused, no gallery is
padded, and no sheet is borrowed from another design.

## What a listing carries

Every row in `designs` has its own title, slug, description, category, technique, complexity,
colour, tags, SEO title, pattern count, complete-set price and delivery mode. Its sheets live in
`design_media` as `kind = 'pattern'`, numbered `KM-…-P01 …` and ordered by `sort`, so the product →
pattern relationship is a real one-to-many, not a folder convention.

| Group | Family | Count |
|---|---|---|
| A | Men's designer kurta | 8 |
| B | Women's designer kurta | 7 |
| C | Bridal & designer blouse | 10 |
| D | Bridal lehenga | 8 |
| E | Sherwani | 7 |
| F | Dupatta / saree / zari border | 10 |

**425 khaka sheets** in total — 5 to 11 per design, depending on how many components that garment
actually needs. A minimal men's kurta is 5 sheets; a groom's sherwani is 11.

## Pricing

One price per complete set. ₹225 to ₹500, set by complexity and sheet count — never per pattern,
never a flat ₹500. Simple sets land near ₹225–₹340, intricate sets ₹340–₹470, and only the heaviest
bridal work reaches ₹475–₹500.

## Honesty rules baked into the data

- `patterns_concept = true` on every v2 listing: these sheets are clean vector khaka diagrams drawn
  from each design's own specification. They are **not** photographs of a stitched sample.
- `patterns_verified` stays false until a human at the atelier checks the set against the real
  embroidery. The design page therefore shows the sheets under a **Concept sheets** badge and the
  line *"Concept sheets — drawn from this design's specification, awaiting atelier verification"*.
- Flipping `patterns_verified` to true is the only thing that removes the badge.
- A listing is published **only once its hero file exists on disk** (the build script gates it), so
  a customer never opens a listing with a missing or cropped first image.

## Hero photography

Heroes live at `public/catalogue/v2/<slug>/<slug>-hero.jpg`, 1024 × 1280, full garment in frame —
neckline, sleeves and hem all inside the picture, neutral ivory ground, shown with `object-contain`
so nothing is ever stretched or cropped.

## Regenerating

```bash
node scripts/catalogue/build.mjs      # writes the PNGs and supabase/migrations/0016_catalogue_50.sql
```

The script reads `specs.mjs` (the single source of truth for titles, prices, components, drops and
extras), emits every sheet, then writes one SQL migration: column adds, component/extra tables,
archive-and-insert of the fifty designs, hero rows, then a CTE that numbers every sheet per design
and inserts it. Re-running it is safe — inserts are `on conflict do nothing` and the sheet insert
skips a `(design, sort)` it already has.

## Editing in admin

Everything is editable from `/admin/designs`: name, description, category, price, availability,
delivery mode, tags and SEO fields; replace or delete any media; upload additional photos; add,
remove and reorder pattern sheets; preview before publishing. Each listing keeps its own collection —
deleting a sheet from one product never touches another.

## Sheet drawings

Each sheet is drawn from its own listing's colour, metal, motif and garment part, and carries the
concept label until the atelier verifies it. The full audit — counts, duplicate check, and what
still needs a human — is in `docs/KHAKA-AUDIT.md`.

## Current status

All fifty listings are published, each with its own hero photograph and its own complete set of
khaka sheets. Every set is still marked `patterns_concept = true` and `patterns_verified = false`
— they are concept drawings until the atelier checks them, and the badge on each listing says so.

## Publishing a listing

A listing goes live the moment its hero file lands in its folder and the publish reconcile runs —
`is_published` is set from the hero list, nothing else. Until then the listing exists, has all its
sheets, and stays invisible to customers. That is deliberate: a half-finished listing with a missing
or cropped first image is worse than no listing.

## The fifty

| # | Code | Listing | Group | Price | Complexity | Khaka sheets |
|---|---|---|---|---|---|---|
| 1 | `KM-MKR-2001` | Royal Mughal Zari Men's Kurta | Men's Designer Kurta | ₹410 | intricate | 7 |
| 2 | `KM-MKR-2002` | Premium Wedding Sherwani-Style Kurta | Men's Designer Kurta | ₹450 | intricate | 8 |
| 3 | `KM-MKR-2003` | Minimal Gold Zari Men's Kurta | Men's Designer Kurta | ₹225 | simple | 5 |
| 4 | `KM-MKR-2004` | Traditional Lucknowi Men's Kurta | Men's Designer Kurta | ₹320 | medium | 6 |
| 5 | `KM-MKR-2005` | Royal Peacock Zari Men's Kurta | Men's Designer Kurta | ₹430 | intricate | 7 |
| 6 | `KM-MKR-2006` | Heavy Bridal Function Men's Kurta | Men's Designer Kurta | ₹480 | bridal | 8 |
| 7 | `KM-MKR-2007` | Geometric Zardozi Men's Kurta | Men's Designer Kurta | ₹340 | medium | 7 |
| 8 | `KM-MKR-2008` | Contemporary Floral Designer Men's Kurta | Men's Designer Kurta | ₹310 | medium | 6 |
| 9 | `KM-WKR-2101` | Royal Floral Zari Women's Kurta | Women's Designer Kurta | ₹400 | intricate | 8 |
| 10 | `KM-WKR-2102` | Heavy Mughal Embroidered Kurta | Women's Designer Kurta | ₹470 | bridal | 9 |
| 11 | `KM-WKR-2103` | Designer Aari Work Kurta | Women's Designer Kurta | ₹390 | intricate | 7 |
| 12 | `KM-WKR-2104` | Traditional Lucknowi Embroidered Kurta | Women's Designer Kurta | ₹315 | medium | 7 |
| 13 | `KM-WKR-2105` | Peacock Motif Designer Kurta | Women's Designer Kurta | ₹420 | intricate | 8 |
| 14 | `KM-WKR-2106` | Heavy Dabka Work Kurta | Women's Designer Kurta | ₹495 | bridal | 9 |
| 15 | `KM-WKR-2107` | Modern Gold Zari Kurta with Floral Daman | Women's Designer Kurta | ₹245 | simple | 6 |
| 16 | `KM-BLS-2201` | Royal Bridal Zardozi Blouse | Bridal & Designer Blouse | ₹490 | bridal | 9 |
| 17 | `KM-BLS-2202` | Heavy Gold Zari Bridal Blouse | Bridal & Designer Blouse | ₹500 | bridal | 10 |
| 18 | `KM-BLS-2203` | Peacock Motif Designer Blouse | Bridal & Designer Blouse | ₹430 | intricate | 8 |
| 19 | `KM-BLS-2204` | Mughal Floral Embroidery Blouse | Bridal & Designer Blouse | ₹405 | intricate | 8 |
| 20 | `KM-BLS-2205` | Traditional Temple Zari Blouse | Bridal & Designer Blouse | ₹350 | medium | 8 |
| 21 | `KM-BLS-2206` | Heavy Dabka Work Blouse | Bridal & Designer Blouse | ₹475 | bridal | 9 |
| 22 | `KM-BLS-2207` | Designer Cutwork Blouse | Bridal & Designer Blouse | ₹330 | medium | 8 |
| 23 | `KM-BLS-2208` | Contemporary Aari Work Blouse | Bridal & Designer Blouse | ₹395 | intricate | 8 |
| 24 | `KM-BLS-2209` | Royal Back-Neck Embroidery Blouse | Bridal & Designer Blouse | ₹440 | intricate | 6 |
| 25 | `KM-BLS-2210` | Premium Mukaish Designer Blouse | Bridal & Designer Blouse | ₹345 | medium | 8 |
| 26 | `KM-LHG-2301` | Royal Mughal Bridal Lehenga | Bridal & Designer Lehenga | ₹500 | bridal | 10 |
| 27 | `KM-LHG-2302` | Heavy Zardozi Wedding Lehenga | Bridal & Designer Lehenga | ₹495 | bridal | 9 |
| 28 | `KM-LHG-2303` | Traditional Peacock Motif Lehenga | Bridal & Designer Lehenga | ₹460 | intricate | 10 |
| 29 | `KM-LHG-2304` | Premium Floral Zari Lehenga | Bridal & Designer Lehenga | ₹420 | intricate | 9 |
| 30 | `KM-LHG-2305` | Royal 24-Kali Bridal Lehenga | Bridal & Designer Lehenga | ₹490 | bridal | 10 |
| 31 | `KM-LHG-2306` | Heavy 32-Kali Embroidered Lehenga | Bridal & Designer Lehenga | ₹500 | bridal | 10 |
| 32 | `KM-LHG-2307` | Contemporary Designer Bridal Lehenga | Bridal & Designer Lehenga | ₹380 | medium | 9 |
| 33 | `KM-LHG-2308` | Traditional Rajasthani Zari Lehenga | Bridal & Designer Lehenga | ₹440 | intricate | 9 |
| 34 | `KM-SHW-2401` | Royal Heavy Zardozi Sherwani | Sherwani & Wedding | ₹500 | bridal | 11 |
| 35 | `KM-SHW-2402` | Mughal-Inspired Bridal Sherwani | Sherwani & Wedding | ₹485 | bridal | 11 |
| 36 | `KM-SHW-2403` | Gold Floral Embroidered Sherwani | Sherwani & Wedding | ₹445 | intricate | 11 |
| 37 | `KM-SHW-2404` | Peacock Motif Wedding Sherwani | Sherwani & Wedding | ₹455 | intricate | 11 |
| 38 | `KM-SHW-2405` | Traditional Maroon Royal Sherwani | Sherwani & Wedding | ₹470 | bridal | 11 |
| 39 | `KM-SHW-2406` | Premium Ivory Zari Sherwani | Sherwani & Wedding | ₹360 | medium | 10 |
| 40 | `KM-SHW-2407` | Contemporary Designer Sherwani | Sherwani & Wedding | ₹340 | medium | 10 |
| 41 | `KM-ZAR-2501` | Heavy Bridal Zari Dupatta | Dupatta, Saree & Zari Art | ₹480 | bridal | 9 |
| 42 | `KM-ZAR-2502` | Four-Side Zardozi Dupatta Jaal | Dupatta, Saree & Zari Art | ₹430 | intricate | 9 |
| 43 | `KM-ZAR-2503` | Royal Mughal Saree Border | Dupatta, Saree & Zari Art | ₹410 | intricate | 8 |
| 44 | `KM-ZAR-2504` | Heavy Bridal Saree Pallu | Dupatta, Saree & Zari Art | ₹495 | bridal | 9 |
| 45 | `KM-ZAR-2505` | Peacock Zari Saree Border | Dupatta, Saree & Zari Art | ₹340 | medium | 7 |
| 46 | `KM-ZAR-2506` | Floral Mukaish Dupatta | Dupatta, Saree & Zari Art | ₹315 | medium | 8 |
| 47 | `KM-ZAR-2507` | Traditional Banarasi-Inspired Zari Border | Dupatta, Saree & Zari Art | ₹400 | intricate | 8 |
| 48 | `KM-ZAR-2508` | Heavy Dabka Work Dupatta | Dupatta, Saree & Zari Art | ₹425 | intricate | 8 |
| 49 | `KM-ZAR-2509` | Royal Floral Four-Side Dupatta | Dupatta, Saree & Zari Art | ₹330 | medium | 9 |
| 50 | `KM-ZAR-2510` | Premium Bridal Saree Pallu with Zardozi Motifs | Dupatta, Saree & Zari Art | ₹500 | bridal | 9 |
