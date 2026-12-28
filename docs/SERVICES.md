# Services, the rate card and the calculator — Model B

_28 Dec 2026 · migrations `0014_services_and_rates.sql`, `0015_seed_services_rates.sql` · applied to `fakgmktbixndpesokqdk`_

## The two models, kept apart

| | Model A — ready-made design | Model B — custom studio work |
|---|---|---|
| Where | `/designs`, `/designs/<code>` | `/services`, `/services/<slug>`, `/calculator` |
| What is sold | the finished design **and its complete khaka set** | fresh CAD, hand-drawn khaka, pinning, paper |
| Price | one price per design, ₹200–₹500 (`designs.fixed_price_paise`) | per piece, from `rate_card`, then a written quotation |
| Per-pattern charges | **never** | not applicable — patterns are not the unit |
| Code | `src/lib/khaka.ts` | `src/lib/rates.ts` |

Nothing in Model B touches `designs.fixed_price_paise`, and nothing in Model A touches
`rate_card`. A test asserts the calculator's line items can never contain a pattern or a
khaka-set line.

## What was added

**Tables** (RLS: public read of published/active rows, admin-only writes)

* `services` — slug, EN/HI name, EN/HI category, tagline, EN/HI description, image path,
  starting price, sort, published.
* `service_features` — per-service capabilities and specifications, EN/HI, `is_claim` +
  `verified_at`.
* `rate_card` — `kind` (`garment|paper|pinning|artwork`), code, EN/HI label, price, min, max,
  sort, active, `needs_review`. Unique on `(kind, code)`.

**Enquiries reuse the existing pipeline.** `custom_requests` gained `paper_grade`, `pinning`,
`custom_artwork`, `per_piece_paise`, `estimate_paise`, `service_slug`, `contact_*`. An enquiry
is a request, so the admin's existing Requests → Quotation → Order flow works unchanged
(and `create_order_from_quote()` still snapshots the khaka set when the request names a design).

**Four services seeded** — Computer Vector CAD Khaka, Artisan Hand-Drawn Khaka,
Micro-Perforated Master Pinning, Heavy Butter & Canvas Papers — with 26 capability rows
bilingual, and 12 rate lines.

## The verification rule for specifications

The competitor's numbers are not ours. Any row with `is_claim = true` is **hidden from
customers** until an admin sets `verified_at`:

| Claim | Default |
|---|---|
| 0.4 mm micro-needle aperture | hidden |
| 90–180 GSM paper range | hidden |
| Moisture and oil resistance | hidden |

Verified in served HTML: `/services/master-pinning` renders the material workflows ("Chalk
powder, kerosene and indigo transfer") and **zero** occurrences of "0.4 mm". The admin page
shows the three claims with Verify / Withdraw.

## Pricing

Reference rates seeded with `needs_review = true` and `site_settings.rates_reviewed = false`,
so the calculator says *"Introductory reference rates… confirmed in writing"* on screen and in
the WhatsApp text. Saving the rate card in admin clears the flag per line and, when the
"approved" box is ticked, removes the notice. No price is hardcoded in a component.

| Garment | ₹ | Paper | +₹ | Pinning | +₹ | Artwork | +₹ |
|---|---|---|---|---|---|---|---|
| Bridal Lehenga / Kali | 450 | Single butter | 0 | Master pinning | 50 | Fresh CAD concept | 120 |
| Saree Border & Pallu | 350 | Double layer | 50 | Only tracing | 0 | | |
| Suit / Kurti Gala & Daman | 220 | Three-layer canvas | 100 | | | | |
| Royal Sherwani Placket | 420 | | | | | | |
| Heavy Dupatta 4-Side Jaal | 380 | | | | | | |
| Designer Sleeves / Bazu Pair | 180 | | | | | | |

## Calculator

`estimate()` in `src/lib/rates.ts` is pure:

```
per piece = garment + paper + pinning + artwork
total     = per piece × quantity        (quantity 1…500, floored to an integer)
```

* Every line is itemised in the UI — nothing hides inside the total.
* `range` reports `below-min` / `above-max` against the garment's floor and ceiling **without
  changing the number**, so a minimum ticket is a note, not a silent surcharge.
* The same function runs on the server when the enquiry is submitted, against the live
  `rate_card`; a tampered form cannot set its own price.
* Updates are client-side only — no request when a radio changes.

## WhatsApp

The message lists garment, paper, pinning, artwork, quantity, per-piece and total, plus the
below-min/above-max note and the reference-rate notice. The number comes from
`src/lib/contact.ts` (`NEXT_PUBLIC_WHATSAPP_NUMBER`, currently +91 90683 97010); if it is
unset the button is replaced by "WhatsApp is not configured", never a dead link.

## Admin

* `/admin/rate-card` — every line's price, floor, ceiling and active flag in one form, plus the
  "these prices are approved" switch. Validation rejects min > price, max < price, max < min.
* `/admin/services` — copy (EN/HI), starting price, visibility, and the claim verify/withdraw
  toggles. Shows "N to verify" per service.
* Requests list now shows the calculator's choices and the estimate, next to the budget.

## Tests and checks

* `npx tsc --noEmit` — clean.
* `npx vitest run` — **99 passed / 11 files** (9 khaka-set, 17 calculator/estimate).
* `npm run build` — compiled; new routes `/services`, `/services/[slug]`, `/calculator`,
  `/admin/services`, `/admin/rate-card`; shared JS 103 kB.
* Served and read back: `/services` four cards + `From ₹50`; `/calculator` shows the itemised
  breakdown and ₹500 for its default selection (lehenga 450 + master pinning 50);
  `/designs/KM-KHK-1013` five pattern tiles + the set sentence; `/designs/KM-KHK-1015` zero
  tiles + the verification line; `/admin/*` 307 to login when signed out.

## Still open

1. Approve the 12 rate lines (or change them) — until then customers see "introductory rates".
2. Verify or drop the three specifications above; they cannot reach customers before that.
3. Service images are `null` — cards are typographic until real studio photographs are supplied.
4. Enquiry contact fields exist in the schema but the form fills them from the account; add
   explicit name/mobile/email inputs if enquiries should be accepted while signed out.
5. Payments/delivery UI (M3) still unwired — quotations are issued, not paid online.

## Installing it as an app

`/install` is the shareable installation page (the link to send a customer). It is a PWA,
not a store listing:

* `src/app/manifest.ts` — PNG icons at 192 and 512 (plus a maskable 512 padded into the
  launcher's safe zone), `start_url`/`scope` `/`, standalone display, three shortcuts
  (Designs, Calculator, Orders), `lang: en-IN`.
* `public/icons/*` — rendered from the brand mark (ivory field, gold hairline, serif K).
* `public/sw.js` — conservative worker: **navigations are never cached** (every screen is
  authenticated; a cached "My orders" page on a shared phone is a data leak), only
  `/_next/static`, `/icons` and `/catalogue` are cached, and a failure falls back to
  `public/offline.html`. Registered in production only.
* `src/app/layout.tsx` — `appleWebApp` + `apple-mobile-web-app-capable` for iOS, which
  ignores the manifest for the icon and the status bar.
* `src/components/install-app.tsx` — the real install button via `beforeinstallprompt` on
  Android/Chrome, share and copy-link for sending it on, and per-platform instructions
  because iOS has no install API at all (Share → Add to Home Screen).

Verified by serving the build: `/install` 200, manifest contains all three icons and the
shortcuts, `/sw.js` served as `application/javascript`, `/offline.html` and all four PNGs
200, and the head carries `mobile-web-app-capable`, `apple-mobile-web-app-*`,
`apple-touch-icon` and `rel="manifest"`.

What is **not** verified here: the actual install prompt and the home-screen launch, which
need a real browser on a phone (the sandbox has none). Everything the platform checks —
manifest fields, icon sizes, HTTPS, scope — is in place.
