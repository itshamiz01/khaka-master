# Khaka Master — Build Plan (v1)

**Tagline:** *Custom Khaka & Hand Embroidery Designs, Delivered Nationwide.*
**Status:** planning approved-for-review · written 2026-12-28
**Scope of this document:** what we build, in what order, on what stack, with what data — and what we deliberately do *not* build yet.

---

## 1. What we are actually building

A **single-vendor ordering platform** for one khaka/zari artisan, where the entire business runs on one loop:

```
  Customer finds a design  ──┐
                             ├──►  Request / Enquiry  ──►  Admin quotes  ──►  Customer accepts + pays advance
  Customer uploads own ref ──┘                                                        │
                                                                                      ▼
  Review ◄── Delivered ◄── Shipped ◄── Packed ◄── Work done ◄── Khaka ready ◄── Design started ◄── Order confirmed
                                                                                      │
                                                          balance paid before shipping ┘
```

Everything in the brief is judged by one question: **does it move a real customer through that loop, or does it just look good in a pitch deck?** If it doesn't touch the loop, it goes to the backlog.

### The strategy in one line
**Build for one artisan, architect for many.** Every order carries an `artisan_id`, every artefact is scoped by it — but exactly one artisan record exists and only his dashboard receives orders. Phase 2 (open registration to other artisans) becomes a *feature flag plus permissions work*, not a rewrite.

---

## 2. Reality check on the brief

The brief lists ~45 features. Shipping all of them at v1 would take months and would make the app worse, not better — more surface area, more empty states, more to explain to a customer who just wants to send a photo on WhatsApp and get a price.

Here is what I recommend cutting from v1, **and the cheap substitute that delivers 80% of the value**:

| Brief feature | v1 decision | Why / cheap substitute |
|---|---|---|
| **AI image preview** (draw region on cloth photo → AI render) | ❌ Defer to Phase 3 | Needs a trained model, GPU cost, and produces *wrong* previews — in a trust-based trade a bad preview costs the order. **Substitute:** customer uploads photo + admin replies with 2–3 photos of similar past work. That is literally what the customer wanted: confidence. |
| **Flutter (Android + iOS)** | ⚠️ Defer — see §3.2 | No Flutter SDK in this environment, and app-store distribution is the *slowest* path to first revenue. |
| **11 languages** | ❌ English only in v1, architecture ready for 11 | Machine-translated Urdu/Tamil embroidery terminology will read as broken to a native speaker, and this is a trust purchase. Hindi first is the real unlock. |
| **Push notifications (FCM)** | ⚠️ Web push + WhatsApp instead | Web push needs no store, no FCM keys, no Play Services. WhatsApp is where the customer already lives. |
| **Google Maps** | ❌ Defer | Only matters if customers physically visit. Add when there's a workshop address to show. |
| **Voice notes in chat** | ⏸ v1.5 | Record-and-send works cheaply with the same upload pipeline; ship after photos/PDF. |
| **Compare designs** | ❌ Defer | Nobody compares embroidery designs side-by-side; they shortlist. Wishlist does that job. |
| **Marketplace / artisan registration** | ❌ Phase 2 | Explicitly out. Schema and RLS are ready for it. |
| **Subscriptions for boutiques** | ❌ Phase 3 | Needs volume first. B2B bulk orders + GSTIN capture is enough at v1. |
| **Digital khaka templates (downloads)** | ❌ Phase 3 | Pirating a design is one screenshot away; selling files needs watermarking, licensing, and DRM decisions. Not v1. |
| **Video consultation / appointment booking** | ⏸ v1.5 | A simple "request a callback" form covers 90% of it. |
| **Featured listings / ads** | ❌ Phase 3 | Only exists in a marketplace. |

**Everything else in the brief is in scope** — it's in the milestones (§13), just sequenced.

---

## 3. Architecture

### 3.1 Stack (with rationale)

| Layer | Choice | Why this, not the brief's default |
|---|---|---|
| **Customer + admin frontend** | **Next.js 15 (App Router) + TypeScript + Tailwind**, mobile-first PWA | One codebase serves the customer storefront *and* the admin dashboard. Installable to the home screen, shareable as a link inside WhatsApp — which is how this business actually acquires customers. Works on any ₹8k Android phone with Chrome, no Play Store review. |
| **Database** | **Supabase Postgres** (new project, `ap-south-1` Mumbai) | Real Postgres with RLS. Low latency to Indian users. The brief's "design for multiple artisans later" is enforced *in the database*, not in app code. |
| **Auth** | Supabase Auth, **phone-first identity** | Phone is the identity in this trade. OTP delivery is a pluggable provider (see §8). Email/Google as fallback. |
| **Storage** | Supabase Storage (S3-compatible), signed URLs | Same platform, no extra vendor. Migrating to Cloudflare R2 later is a bucket swap, not a code change. |
| **Payments** | Razorpay behind a `PaymentProvider` interface; `mock` adapter in dev | No live keys exist. The interface means swapping in real keys is config, not surgery. |
| **Deploy** | Vercel (connected) + Supabase | Preview URLs per branch = your friend can see every change on his phone before it's live. |
| **Notifications** | In-app notification table + web push + `wa.me` deep links | No vendor lock, no per-message cost at v1. |

Deliberately **not** using: FastAPI/NestJS as a separate backend (Next.js route handlers + Postgres RPC/functions are enough for this scale — a second service is pure operational cost), Cloudflare R2 (revisit at scale), Firebase (we get auth/push from Supabase + web push).

### 3.2 The Flutter question — read this before approving

The brief's stack says Flutter. I can't build or run Flutter here (no SDK), and more importantly **it's the wrong first move commercially**:

- Play Store approval, iOS developer account (₹7,900/yr), review cycles → weeks before one customer can order.
- A shared WhatsApp link is the single highest-converting distribution channel for this business. A web link opens instantly; an app install is a 30–60% drop-off.
- The admin dashboard must be web anyway.

**My recommendation:** ship the mobile-first PWA now; add a Flutter shell in Phase 2 *only if* repeat customers ask for it. Because the data model, auth, storage, and API contract are the same, a Flutter client later is an additive project — not a rewrite.

**If you insist on Flutter now:** the plan changes to "Supabase as backend + Flutter source code you compile locally", and I lose the ability to give you a live preview or test on-device. Tell me now, because it changes everything after M1.

### 3.3 Repository layout

```
khaka-master/
├─ docs/
│  ├─ PLAN.md                 ← this file
│  └─ WORKING-AGREEMENT.md    ← how prompts get reviewed & what "done" means
├─ supabase/
│  ├─ migrations/             ← numbered SQL, applied via Supabase connector
│  └─ seed.sql                ← taxonomy + demo designs (idempotent)
├─ src/
│  ├─ app/
│  │  ├─ (store)/             ← customer-facing routes
│  │  │  ├─ page.tsx          ← home: gallery, trending, latest, premium
│  │  │  ├─ designs/          ← grid, filters, [code] detail
│  │  │  ├─ request/          ← custom design request flow
│  │  │  ├─ orders/           ← list + [orderNo] tracking timeline
│  │  │  └─ account/          ← profile, addresses, invoices, wishlist
│  │  ├─ (admin)/admin/       ← dashboard, designs, requests, quotes, orders, customers, payments
│  │  └─ api/                 ← route handlers, webhooks (razorpay), uploads
│  ├─ components/             ← design-system + feature components
│  ├─ lib/                    ← supabase clients, money, i18n, status machine, payments
│  └─ messages/               ← en.json, hi.json
├─ public/                    ← icons, PWA manifest, sw.js
└─ tests/                     ← status-machine + pricing unit tests, RLS smoke tests
```

---

## 4. Frozen decisions (expensive to reverse)

These are locked unless you explicitly tell me to change them. Future prompts must respect them — this is exactly what prevents prompt #30 from breaking what prompt #5 built.

| # | Decision | Reason |
|---|---|---|
| **D1** | **All money is `integer` paise.** Never float, never rupees-as-decimal. | Float money bugs are unfixable retroactively; invoices won't reconcile. |
| **D2** | **Every order, design, request, quote, payment row carries `artisan_id`.** | The Phase-2 escape hatch. Can't be backfilled reliably. |
| **D3** | **`order_events` is append-only.** Status is derived from the latest event, never overwritten. | Gives you the tracking timeline, audit trail, and "Khaka ready" photo proof for free. Deleting history is unrecoverable. |
| **D4** | **Soft delete (`deleted_at`) on designs, orders, messages, users.** Never hard `DELETE`. | A design referenced by a past order must still render. |
| **D5** | **Order statuses are a closed enum** (8 happy-path + 4 exceptional, §6.3). New status = migration + explicit approval. | Free-text statuses destroy filtering, timelines, and notifications. |
| **D6** | **i18n keys from day one** — no hardcoded English in components. | Retrofitting 11 languages into hardcoded JSX is a rewrite. |
| **D7** | **Media lives in object storage; DB stores paths + dimensions, never base64.** | Base64 in Postgres kills performance and backups. |
| **D8** | **Payments are idempotent** — every initiation carries a unique `idempotency_key`; webhooks verified by signature before mutating. | Double-charging a customer ends the business relationship. |
| **D9** | **RLS on, "deny by default"** — public reads published designs only; every other read is owner-scoped; admin uses service role server-side only. | A leaked anon key must never expose a customer's phone number or order. |
| **D10** | **Design codes are permanent and human-readable** (`KM-BR-0142`), never reused. | Customers quote design numbers over WhatsApp for years. |

---

## 5. Data model

Names are final; columns can evolve. Full DDL lands in M1 as numbered migrations.

### 5.1 Identity & people
| Table | Key columns | Notes |
|---|---|---|
| `artisans` | `id, slug, display_name, owner_user_id, phone, city, about, logo_path, cover_path, rating_avg, is_active, accepting_orders, advance_percent (default 50)` | **One row today.** `accepting_orders` is the "we're booked / stop taking orders" kill-switch. |
| `profiles` | `id (= auth.users.id), phone, full_name, email, role, locale, referral_code, referred_by` | `role`: `customer · artisan · staff · admin` |
| `addresses` | `id, user_id, label, line1, line2, city, state, pincode, phone, is_default` | Pincode drives courier + delivery estimate. |
| `boutiques` | `id, user_id, business_name, gstin, city, verified_at` | B2B track, captured at v1, benefits at v1.5. |

### 5.2 Catalogue
| Table | Key columns | Notes |
|---|---|---|
| `categories` | `id, slug, kind, name_en, name_hi, sort` | `kind`: `garment · motif · placement · work · occasion`. **Filters are data, not code** — adding "Kutchi work" is a row, not a deploy. |
| `designs` | `id, artisan_id, code, title, slug, description, garment_type, motif_style, placement, work_type, size_inches, width_in, height_in, lead_time_days, price_min_paise, price_max_paise, is_premium, is_trending, is_published, view_count, like_count, published_at` | Price shown as a **range** ("from ₹1,800") — protects negotiation room while still answering "how much?". |
| `design_categories` | `design_id, category_id` | Many-to-many; a bridal neck design is bridal + neck + heavy work + floral. |
| `design_media` | `id, design_id, kind (photo·video·sketch), storage_path, poster_path, width, height, dominant_color, alt_text, sort, is_cover` | `dominant_color` gives blur-up placeholders on slow networks. |
| `favorites` | `user_id, design_id, created_at` | Wishlist + "saved". |

### 5.3 Selling
| Table | Key columns | Notes |
|---|---|---|
| `custom_requests` | `id, customer_id, artisan_id, garment_type, fabric, colour, size_details, quantity, budget_min_paise, budget_max_paise, deadline, notes, status, created_at` | The "I have my own idea" entry point. |
| `request_media` | `id, request_id, kind (reference·sketch·screenshot·measurement), storage_path, note` | Photos, sketches, measurement sheets. |
| `quotes` | `id, request_id, order_id, artisan_id, version, amount_paise, advance_paise, shipping_paise, production_days, delivery_date, notes, valid_until, status, superseded_by` | **Versioned, never edited.** A revised price is a new quote; the old one is `superseded`. |
| `orders` | `id, order_no, customer_id, artisan_id, request_id, quote_id, design_id, status, total_paise, advance_paise, paid_paise, shipping_paise, expected_delivery, courier, tracking_no, delivered_at, cancel_reason` | One order = one accepted quote. `order_no` = `KM-2026-0042`. |
| `order_items` | `id, order_id, design_id, description, quantity, unit_price_paise, customization jsonb` | Lets a bulk order hold 6 designs; supports "same design × 12 pieces". |
| `order_events` | `id, order_id, status, note, media_path, visible_to_customer, created_by, created_at` | Append-only (D3). Powers the timeline; `media_path` is the "Khaka ready" proof photo. |
| `reviews` | `id, order_id (unique), design_id, customer_id, artisan_id, rating, body, photos jsonb, is_published, admin_reply, created_at` | Only after `delivered` — verified-buyer reviews only, which is the whole point. |

### 5.4 Money
| Table | Key columns | Notes |
|---|---|---|
| `payments` | `id, order_id, kind (advance·balance·extra), provider, provider_order_id, provider_payment_id, amount_paise, method, status, idempotency_key (unique), captured_at, raw jsonb` | `raw` keeps the gateway payload for disputes. |
| `invoices` | `id, order_id, invoice_no, issued_at, subtotal_paise, tax_paise, total_paise, gstin, hsn, pdf_path` | GST fields present from day one; tax_rate 0 until he registers. |
| `coupons` | `id, code, kind (percent·flat), value, min_order_paise, max_uses, used_count, expires_at, is_active` | |
| `referrals` | `id, referrer_id, invitee_id, code, status, reward_paise` | |

### 5.5 Communication
| Table | Key columns | Notes |
|---|---|---|
| `conversations` | `id, customer_id, artisan_id, order_id, request_id, last_message_at` | One thread per order/request. |
| `messages` | `id, conversation_id, sender_id, kind (text·image·voice·pdf), body, media_path, duration_ms, read_at, created_at` | Supabase Realtime on this table = live chat, no socket server. |
| `notifications` | `id, user_id, kind, title, body, deep_link, read_at, created_at` | The notification centre + web-push payload source. |
| `appointments` | `id, customer_id, kind (callback·call·video), slot_start, status, notes` | v1.5. |

### 5.6 Platform
| Table | Key columns |
|---|---|
| `site_settings` | `key, value jsonb` — WhatsApp number, UPI ID, shipping slabs, announcement banner |
| `audit_log` | `id, actor_id, action, entity, entity_id, diff jsonb, created_at` — every admin mutation |

### 5.7 Status machines

**Order** (closed enum, D5):
```
received → design_started → khaka_ready → work_in_progress → completed → packed → shipped → delivered
exceptionals: on_hold · cancelled · revision_requested · returned
```
Transitions are **one-way** except `on_hold` (resumable) and `revision_requested` (returns to `work_in_progress`). Enforced in `lib/status-machine.ts` with unit tests, and mirrored by a Postgres `CHECK`/trigger so the API can't skip a step.

**Request:** `draft → submitted → quoted → accepted → converted (to order) | rejected | expired`

**Quote:** `draft → sent → accepted | rejected | expired | superseded`

**Payment:** `created → authorized → captured → refunded | failed`

---

## 6. Money & payments rules

- **Advance = 50% by default** (`artisans.advance_percent`), configurable per quote. Balance **must be captured before status can move to `shipped`** — enforced in the status machine, not by human discipline.
- Catalog prices are **indicative ranges**; the binding price is always the accepted quote. This is stated on the design page so there's no "but the app said ₹1,800".
- **No COD.** Advance-based only — standard in this trade and it kills 100% of no-show orders.
- **Refunds**: v1 is manual-approval-only (admin initiates in Razorpay, records the `refunded` payment row). Automated refund logic is Phase 3.
- Dev/tests use the `mock` provider: creates a `payments` row, marks captured, advances the order. Swapping to Razorpay = keys + webhook secret, no UI change.

---

## 7. Screens

### Customer (mobile-first)
`/` home · `/designs` grid+filters+search · `/designs/[code]` detail (photos, video, size, lead time, price range, like/save/share) · `/designs/[code]` → **"Order this design"** · `/request` custom request (upload → fabric/colour/size/quantity/budget/deadline/notes) · `/request/[id]` status + quote accept/reject · `/orders` · `/orders/[orderNo]` timeline + chat + payments + invoice · `/account` (profile, addresses, wishlist, invoices, reviews) · `/c/[token]` share-target · `/faq`, `/fabric-care`, `/track`

### Admin (`/admin`, role-gated)
`/admin` dashboard (new requests, pending quotes, revenue this month, top designs, unread chats) · `/admin/designs` (+ new/edit, drag-drop media, bulk publish) · `/admin/requests` inbox · `/admin/requests/[id]` → quote builder · `/admin/orders` board (kanban by status) · `/admin/orders/[id]` status advance + proof photo + payments + invoice · `/admin/customers` · `/admin/payments` · `/admin/reviews` · `/admin/settings` (WhatsApp, UPI, advance %, categories, coupons) · `/admin/export`

---

## 8. Identity, roles, permissions

**DECIDED (2026-12-28):** v1 ships **email + Google sign-in**; the phone number is captured in the profile and is the identity *the business uses* (orders, WhatsApp, courier), even though login is by email. Rationale: real SMS OTP in India needs DLT/TRAI registration with an approved template — weeks of paperwork that would block every signup. The `profiles.phone` column is unique-ready, so swapping to phone-first login later needs no data migration.

- Session persists 60 days (users *hate* re-verifying).
- **OTP stays a pluggable provider** (`MockProvider` → `MSG91`/`Twilio`). Flip it on when DLT clears; the auth screens already have the phone-first flow designed.
- **Admin** = allowlisted emails in `app_settings` + `profiles.role='admin'`, enforced server-side. `/admin` 404s for everyone else.
- **RLS model** (D9):
  - `anon`: `SELECT` on published designs, media, categories, reviews (published), site settings.
  - `authenticated customer`: own `profiles/addresses/orders/requests/quotes/payments/invoices/messages/reviews/favorites`, plus published catalogue.
  - `artisan/admin`: all rows with `artisan_id = current_artisan_id()`.
  - Service role: server-side only, never shipped to the client.

---

## 9. Non-functional requirements (India-specific)

| Concern | Target |
|---|---|
| **Device floor** | Chrome on Android 9 / 2GB RAM, 360×640 viewport. Every screen must be usable one-handed. |
| **Network** | Usable on 3G. Gallery LCP < 2.5s on Slow-4G. Blur-up placeholders via `dominant_color`; `next/image` AVIF/WebP, max 1600px, ≤120KB per gallery tile. |
| **Data cost** | No autoplaying video, no full-res preloads. Customer on a ₹200 data pack must not burn it on the homepage. |
| **Photos are the product** | Uploads must survive flaky networks: client-side downscale before upload, resumable/retry, explicit progress. |
| **Design theft** | Watermarked previews, no full-res download, right-click/drag disabled on design images, catalogue PDF at 900px with overlay. |
| **Backups** | Supabase daily backups; `audit_log` for every admin action. |
| **Accessibility** | 16px base, 44px tap targets, contrast AA, works with system font scaling. |

---

## 10. i18n

- `next-intl`, route-prefixed (`/hi/designs`), `localeDetection` on.
- **DECIDED (2026-12-28): v1 ships English only.** The i18n plumbing, `messages/` directory and `profiles.locale` exist from day one, so Hindi is a translation file — not a refactor. Hindi is the first language added after v1, because that is where most of the artisan's walk-in customers actually read.
- **Urdu switches the layout to RTL** — build with logical CSS properties (`margin-inline-start`) from day one so RTL is free later.
- Numbers, ₹ formatting and dates localized (`Intl.NumberFormat('en-IN')` → `1,80,000`).
- **Rule:** no user-facing string in components. Ever.

---

## 11. Notifications & WhatsApp

| Trigger | Channel at v1 | Later |
|---|---|---|
| Request received (admin) | In-app + web push | + email digest |
| Quote ready (customer) | In-app + **WhatsApp deep link** ("Your quote for KM-2026-0042 is ready: {link}") | WhatsApp Business API templates (paid, pre-approved) |
| Order status change | In-app + WhatsApp link | — |
| Payment received / balance due | In-app + push | — |
| Review request after delivery | WhatsApp link | — |

Every notification writes a `notifications` row **and** returns a pre-filled `wa.me/<number>?text=` URL the admin can tap to send — so the friend keeps using WhatsApp (where he already works) with zero friction, while the app keeps the record. WhatsApp Business API (automated, official) is a Phase 3 upgrade.

---

## 12. Catalogue taxonomy & seed data

Taxonomy ships as **rows, not code**:

- **Garment:** Saree · Lehenga · Suit · Sherwani · Blouse · Dupatta · Bridal Set · Kurta · Fancy Dress · Boutique Collection
- **Motif / style:** Floral · Arabic · Mughal · Geometric · Paisley · Peacock · Cutwork · Traditional · Modern · Calligraphy
- **Placement:** Neck · Sleeve · Border · Pallu · Back · Yoke · Full Dress · Dupatta Corner
- **Work type:** Zari · Aari · Thread · Sequins · Beads · Stone · Mirror · Mixed · Machine
- **Occasion:** Bridal · Festival · Party · Casual · Seasonal

Seed: **40 demo designs** across all categories (2 per combination at minimum) with realistic size/lead-time/price data, so filters, search, pagination, empty states and polish are all testable before real photos exist. Replace with the real catalogue at M1 handover.

> ⚠️ **Price bands in seed data are placeholders and must be confirmed by your friend.** For reference, typical Indian market bands: simple khaka tracing ₹150–500/piece; neck/sleeve set ₹600–2,000; bridal full-dress khaka ₹2,500–8,000; aari blouse hand work ₹1,500–6,000 by density. I'll seed with these so screens look real, and clearly mark them `PLACEHOLDER` in the admin UI until he sets his own.

---

## 13. Milestones

Each milestone is independently shippable and has an acceptance test you can perform on your phone.

### M1 — Foundation & catalogue
Next.js app + Supabase schema/RLS/seed · home gallery · design detail · category filters + search · admin login · design CRUD with media upload · English UI with i18n plumbing · deploy to Vercel.
**Acceptance:** Friend uploads 10 designs from his phone in <10 min; a stranger opens a shared WhatsApp link and sees the design with correct photos, price range and lead time on mobile.

### M1.6 — Pattern showcase (done)
Every product detail page now carries the individual khakas behind it. Patterns live in the existing `design_media` table as non-cover rows (`label`, `reference`, `note`, `sort`) — no parallel table. Detail page: hero with fullscreen viewer, then "Design patterns used in this product" as a responsive card grid with a shared lightbox (zoom, prev/next, swipe, Esc). Admin: a second upload area, multi-file add, per-pattern name/reference/description, reorder, remove. No emoji/placeholder art: a design with no pattern rows simply hides the section.
**Acceptance:** A design with patterns shows them named and numbered; a design without any shows no section and no invented images; admin can add, relabel, reorder and delete patterns, and the page reflects it after save.

### M2 — Requests & quotes (the money path)
Custom request flow with uploads · admin request inbox · quote builder (amount, advance, days, delivery date) · accept/reject · quote → order conversion · in-app notifications + WhatsApp share links.
**Acceptance:** You complete a real enquiry end-to-end as a customer, and the admin sees it, quotes it, and the customer accepts — with the order appearing in both dashboards.

### M3 — Orders, tracking, payments
Order board (kanban) · status machine + timeline with proof photos · mock payments → Razorpay-ready · invoices · customer dashboard (orders, invoices, addresses) · balance-gate before shipping.
**Acceptance:** An order walks all 8 statuses; advance payment recorded; shipping blocked until balance captured; invoice PDF renders with correct amounts.

### M4 — Trust & conversation
Live chat (realtime, image/PDF attachments) · wishlist · verified-buyer reviews with photos · notification centre · web push.
**Acceptance:** Customer and admin hold a live chat with a photo each; a delivered order can be reviewed and the review shows on the design page.

### M5 — Growth & operations
Coupons · referral program · catalogue PDF download (watermarked) · bulk/boutique enquiry · callback requests · CSV export · admin analytics (revenue, popular designs, monthly sales) · festival/seasonal collections.
**Acceptance:** A coupon and a referral both apply at checkout; friend exports a month of orders to CSV and opens it in Excel.

### M6 — Scale & polish
PWA install + offline gallery cache · SEO (design pages indexed, WhatsApp/social preview cards) · performance hardening · remaining 9 languages · WhatsApp Business API · **multi-artisan feature flag** (registration, verification, per-artisan storefronts) scaffolded.

---

## 14. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| **India SMS/DLT registration delays OTP** | Blocks real signups | Pluggable OTP + email fallback now; start DLT paperwork immediately (business task, not code) |
| **Friend doesn't upload real designs** | Empty gallery = dead app | Seed data + M1 acceptance test is literally "upload 10 designs"; make upload a 60-second phone task |
| **Razorpay KYC not done** | Can't collect money | Mock provider until live keys; invoice + UPI-in-chat path works manually meanwhile |
| **Design theft** | Loses his differentiator | Watermarks, no full-res, preview-only |
| **AI preview expectations** | Disappointment | Deferred; substitute = "similar past work" photos, sold honestly |
| **Scope creep via prompts** | Never ships | §4 frozen decisions + WORKING-AGREEMENT review gate |
| **Photo quality** | Cheap-looking product | Guided capture (lighting/posture tips) in the admin uploader; example shots in seed |

---

## 15. Decisions — locked 2026-12-28

| # | Question | Decision |
|---|---|---|
| 1 | Web PWA or Flutter-first? | ✅ **Mobile-first web PWA.** Flutter deferred to Phase 2. |
| 2 | Real Razorpay now, or mock until KYC? | ✅ **Mock provider**, Razorpay adapter ready behind an interface. |
| 3 | Phone OTP now, or email/Google + phone on profile? | ✅ **Email/Google now**; phone captured on profile; OTP when DLT clears. |
| 4 | v1 languages? | ✅ **English only**; i18n plumbing in place, Hindi next. |
| 5 | Create the Supabase project? | ✅ **Created** — `khaka-master`, `ap-south-1` (Mumbai), free tier. The unrelated "Fit Life Bro" project was left untouched. |

### Still needed from your friend (placeholders in `site_settings` until then)

| # | Item | Current placeholder |
|---|---|---|
| 6 | Real city, WhatsApp number, support phone, brand spelling | `+910000000000`, Surat/Gujarat |
| 7 | Real price bands per design | Seed ₹450–₹7,800 bands, marked `PLACEHOLDER` |
| 8 | Shipping: courier pan-India, or pickup/local? | Courier + tracking-number field |
| 9 | GST registered? (affects invoice layout, not the schema) | `tax_rate = 0`, GSTIN blank |

---

## 16. Current state (2026-12-28)

### Database — done and verified
- ✅ 4 migrations applied to the live project (`fakgmktbixndpesokqdk`, Mumbai).
- ✅ **27 tables**, 14 enums, 48 RLS policies, 45 functions, 5 storage buckets — RLS on every public table.
- ✅ Seed: 42 categories, 12 designs (58 facet links), 30 transitions, settings, one artisan.
- ✅ `scripts/validate-schema.py` — throwaway local Postgres, **22 behavioural checks green**
  (illegal status jumps blocked, shipping blocked with a balance outstanding, payment idempotency,
  quote acceptance only via RPC, signup auto-creates a profile, full-text search).

### Application — M1 shipped
- ✅ Next.js 15 + TypeScript + Tailwind, mobile-first, deployed preview.
- ✅ Storefront: editorial home, occasion collections, trending/latest/premium, gallery with search +
  garment/placement/work/motif facets + sort + pagination, design detail with specs, related designs,
  WhatsApp and “request a quote” CTAs.
- ✅ Auth: email + password via Supabase (phone captured on the profile). Google is a config step.
- ✅ Custom request form with multi-file upload to Storage and rupee→paise conversion at the boundary.
- ✅ Admin console: overview KPIs, design list with publish toggle, create/edit design with photo upload,
  request inbox.
- ✅ 6 catalogue photos (generated placeholders, ~150 KB each — real photos replace them in M1 handover).
- ✅ Deployed to Vercel — <https://khaka-master.vercel.app> (project `khaka-master`, linked to
  `itshamiz01/khaka-master`, env vars for Supabase URL + anon key + site URL set).
- ⚠️ **Preview limitation:** this sandbox has no egress to Supabase, so server-side reads fall back to a
  snapshot of the same seed with a visible “Preview data” banner. On Vercel the live database is used.
  This is the one thing I could not verify end-to-end from here.

### M1.5 — service model + admin console (also shipped)
- ✅ **Migration 0005**: four order types (digital/physical × fixed/quote), `digital_deliveries` with
  tokenised, expiring, revocable downloads, and two security-definer RPCs.
- ✅ Admin console rebuilt as a real dashboard: sidebar, six KPIs, 12-month revenue chart, customer
  insights, top customers, retention; plus Orders, Quotations and Customers screens with real queries.
- ✅ Customer shell moved to five tabs (Home · Explore · Create · Orders · Profile) with a fixed
  mobile tab bar; `/orders` and `/profile` are new, `/account` redirects.
- ✅ Design pages and the gallery now understand service scope and pricing mode.

### Catalogue batch 2 (khaka sheets + finished work)
- ✅ New `khaka` work category — the tracing is a product in its own right.
- ✅ 6 designs: `KM-KHK-1013/1014/1015` (digital khaka, fixed ₹399–₹899) and `KM-ZAR-1016`,
  `KM-ZRD-1017`, `KM-SAR-1018` (physical handwork, quotation).
- ✅ Seed SQL in `supabase/seed_catalogue_batch2.sql` (idempotent) and mirrored in `src/lib/demo.ts`
  so the offline preview matches the database.
- ⚠️ Photography is generated, not the artisan's. Replacing it is the single highest-value task left.

### Not built
Quote builder, order pipeline/status changes, payments, digital-delivery UI, chat (M2–M4). Inventory,
loyalty, analytics (M4–M5).

## 17. Next step

1. Say **"build M1"** and I scaffold the app — gallery, design detail, filters, admin upload, English UI, deployed preview.
2. From then on: you send prompts → I grade them against `WORKING-AGREEMENT.md` → build → you test on your phone.

**One alternative worth considering:** instead of writing prompts feature-by-feature, just say **"build M2"** or **"fix this on the gallery"**. Pointing at a milestone gives you a coherent, tested increment instead of a pile of half-features.
