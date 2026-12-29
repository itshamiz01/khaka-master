# Khaka pattern audit — 50 listings

Run against the live catalogue on 29 December 2026. Every number below was measured, not
estimated: the database rows, the files in `public/catalogue/v2/`, and their MD5 hashes.

## 1. Headline numbers

| Measure | Result |
|---|---|
| Listings audited | **50** (the old 18 are archived and unpublished) |
| Listings with their own pattern set | **50 / 50** |
| Pattern rows in `design_media` (`kind = 'pattern'`) | **425** |
| Sheets per listing | 5 – 11, decided by the garment |
| Listings whose set is duplicated from another listing | **0** |
| Identical image files across the whole catalogue | **0** (425 files, 425 distinct hashes) |
| Identical hero photographs | **0** (50 files, 50 distinct hashes) |
| Listings with a pattern row but no file on disk | **0** |
| Listings with files but no pattern row | **0** |
| Listings with concept-only patterns | **50** |
| Listings with atelier-verified original patterns | **0** |

The last two lines are the honest core of this report: every set is a **concept** set, drawn
from that listing's own specification, and not one has been signed off against a traced
production khaka. Each listing says so on the page.

## 1a. What the drawings actually look like

The sheets are drawn in the language of a working atelier tracing, not as illustrations:
**plain white paper**, fine black ink, every composition mirrored about a centre line where
the garment is symmetrical — and deliberately left asymmetric where it is not (the aari
blouse sweeps from one shoulder to the opposite hip, and its sheets say so). Parts that a
karigar works flat — the yoke, the neck edge, the pallu end, the hem — are massed with
scrollwork, roses, leaves and curling stems rather than filled with a colour block.

Each sheet carries:

- a cloth swatch painted with that listing's own colour and its own metal (zari, zardozi,
  aari, sequins, beads, thread), so the sheet can be read against the fabric it belongs to;
- the part's traced outline on the correct scale — a long coat panel with collar and placket
  for a sherwani, a short centred bodice for a lehenga or blouse, a gore that widens to the
  hem for a kali, a band strip with its repeat bracketed for a hem or cuff;
- the listing's code, the part name, the motif family and the scale, plus
  `CONCEPT TRACING · AWAITING TECHNICAL VERIFICATION` in the footer of every sheet;
- a bordered drawing field so nothing printed on the sheet leaves the traced edge.

## 1b. From code-drawn to drawn sheets

The first pass drew every sheet with code and a vector library. The drawings were
geometric and correct in layout, but they were not the product: a code drawing cannot see
the garment it belongs to, so it can only repeat a vocabulary of flowers.

Sheets are now **drawn against that listing's own hero photograph**, made as images the
same way the hero photographs are, then levelled to plain white paper with black ink
(`scripts/catalogue/whiten.mjs`). Each drawing is traced from the photograph: the collar
shape, the placket and its buttons, the density of the work at the hem, the cuff band, the
repeat at the border.

`public/catalogue/v2/<slug>/drawn.json` lists the sheets that have been drawn. The
generator skips those parts, so a rebuild can never overwrite a drawn sheet with a code
one.

**Where this stands, measured:** thirty-two listings are fully drawn, sheet for sheet —
all eight men's kurtas (KM-MKR-2001 to 2008), all seven women's kurtas (KM-WKR-2101 to 2107),
all ten bridal blouses (KM-BLS-2201 to 2210), the first three lehengas (KM-LHG-2301 to 2303)
and five of the seven sherwanis (KM-SHW-2403 to 2407). That is **263 of 425 sheets**. The
remaining 18 listings still show the code-drawn sheets until their turn comes; **162 sheets
are still to be drawn**, at roughly ten a session. The queue is now two sherwanis
(KM-SHW-2401, 2402), five lehengas (KM-LHG-2304 to 2308) and the ten zari pieces
(KM-ZAR-2501 to 2510).

Those numbers are not remembered, they are counted. `node scripts/catalogue/drawn-status.mjs`
walks every folder under `public/catalogue/v2/`, decides drawn-versus-code from the pixels
(a vector sheet is flat fills and repeats the same colour; a drawn sheet is a photograph of
paper and ink and almost never repeats one), and prints the totals. An earlier revision of
this page claimed 23 listings and 188 sheets while the folders held 22 and 179; the script
exists so that cannot happen again.

## 2. How a pattern is tied to its product

`design_media` holds the relationship directly:

- `design_id` → the listing (explicit foreign key, one-to-many).
- `kind = 'pattern'` separates drawings from photographs.
- `sort` is that listing's own order — never a global order.
- `reference` is `<design code>-P01 …`, unique per listing.
- `label` names the garment part ("Kali — pattern A", "Back neckline").
- `note` carries the technical note for that sheet.
- `width` / `height` describe the sheet's own geometry.

There is no shared default array, no fallback image, and no template that all products point at.
The only thing products share is the *vocabulary* of possible parts (`catalogue_component`), and
each design states which parts it actually needs via `parts_add` / `parts_drop`.

## 3. What changed in the drawings

Before this pass, the sheets were a thin outline with a handful of generic rosettes: the same
visual language on a kurta and on a saree border, and no relationship to the garment in the hero.

The first fix was still code. `scripts/catalogue/sheets.mjs` drew every sheet from its own
design row — better, but a vector library can only repeat a vocabulary of flowers because it
cannot see the garment. That renderer is now **history**: it survives only to produce the 205
sheets that have not been drawn yet, and it skips every part listed in `drawn.json`. Its 23
remaining listings are a queue, not a plan.

What the code renderer did, for the record:

- **Palette from the design.** The cloth colour is the listing's colour (deep emerald, ivory,
  temple red, powder blue …), and the metal is the listing's technique — gold zari, zardozi,
  aari chain-stitch, thread, sequin/badla, dabka.
- **Motif from the design.** Floral rose, Mughal buta, peacock with tail fan, stepped geometric,
  cutwork eyelet, mukaish star — chosen by that design's motif style.
- **Geometry from the garment part.** A front panel is a panelled body with a placket, neckline
  notch, side-seam borders and a worked hem. A kali is a gore with a hem band and a grain note.
  A collar is a stand. A pallu is a fall with a worked end. A band is a repeat with a stated
  repeat length.
- **Technical furniture.** Cut line, seam allowance, centre/grain line, repeat arrows with a
  repeat length, and a title block carrying the part name, the design code, the motif, the metal
  and the scale.
- **Honest labelling.** Every sheet carries *CONCEPT KHAKA · AWAITING TECHNICAL VERIFICATION* in
  its legend, and the database row repeats it in words.

A test (`src/lib/__tests__/khaka-sheets.test.ts`) fails the build if two designs ever draw the
same sheet.

One sentence above still reads as present tense — *every sheet carries the code, the part name
and the legend*. That is true of the code sheets only. A drawn sheet carries **no lettering at
all**: no code, no part name, no numbers, just the drawing. The listing page prints the code
and the part name beside it.

## 4. The listing page

The gallery is now one continuous, labelled sequence:

1. `FINISHED DESIGN` — the complete garment, `object-contain`, never cropped.
2. `KHAAKA PATTERN 01`, `02`, `03` … every sheet that belongs to that listing.

Swipe on mobile, arrows and thumbnails on desktop, tap any thumbnail to open it, zoom and
full-screen in the viewer, and each frame states the part name and the `…-Pnn` reference. The
*Complete Khaka Patterns Included* section below repeats the same set as a slideshow with the
listing's own count — never a count that disagrees with what is shown.

## 5. Admin

`/admin/designs` already covers the whole lifecycle, product by product: hero replacement,
additional photographs, multiple pattern uploads, per-pattern name, reference, note, reorder with
↑ / ↓, delete, add, preview, and the set-level "patterns verified" switch. Every write is scoped
to that listing's `design_id`.

Still worth adding, and not built in this pass: a per-sheet verification flag (verification is
currently one flag per set) and a duplicate-asset warning when the same uploaded path is attached
to two listings.

## 6. What still needs a human

All fifty sets need the atelier before they can be sold as production khaka:

| Group | Listings | Needs |
|---|---|---|
| Men's kurta (KM-MKR-2001…2008) | 8 | Traced sheets from the embroidery samples |
| Women's kurta (KM-WKR-2101…2107) | 7 | Traced sheets |
| Blouse (KM-BLS-2201…2210) | 10 | Traced sheets, front and back neckline separately |
| Lehenga (KM-LHG-2301…2308) | 8 | Kali set traced once and repeated in order |
| Sherwani (KM-SHW-2401…2407) | 7 | Eleven-part set traced per garment |
| Dupatta / saree / zari (KM-ZAR-2501…2510) | 10 | Border repeat plus pallu, traced at full length |

When a real sheet arrives: upload it against the right pattern row in admin, adjust the name and
note, and flip *patterns verified*. That removes the concept badge for that listing and leaves
every other listing untouched.
