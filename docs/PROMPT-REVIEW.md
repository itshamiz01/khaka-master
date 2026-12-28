# Prompt review — “MASTER PROMPT: BUILD KHAKA MASTER”

**Reviewed:** 2026-12-28 · **Verdict:** ⛔ push back on the stack, ✅ accept ~20 of the features, 🔧 rebuild the rest differently.

---

## 1. The three things that make this prompt unshippable as written

### (a) It contradicts decisions you locked 20 minutes earlier
| Locked (your answers) | Master prompt asks for |
|---|---|
| Mobile-first **web PWA** | **Flutter** app, Play Store launch, Apple login |
| **Next.js + Supabase** | **FastAPI** backend, Riverpod, Docker, CI/CD |
| **Email/Google** auth | **Phone OTP** + Apple login |
| **Mock** payments until KYC | Razorpay integration as if keys exist |
| **English only** v1 | Localisation implied throughout |

Either the prompt wins and we throw away a working database plus everything built today — or the decisions win and the prompt is wrong. I've kept your decisions. If you genuinely want to switch to Flutter, say so explicitly and I'll stop; there's no half-way house.

### (b) It asks for a launch-grade system before the first customer
"Production-ready, enterprise-grade, not a prototype, Docker, CI/CD, Play Store, world-class everything" describes a company that already has demand. Your friend has **zero customers**. The failure mode for this business is not "the app wasn't enterprise-grade" — it's **no real photos, no real prices, and nobody answering enquiries**. Every hour spent on Riverpod folder structures and Docker Compose is an hour not spent getting his first ten designs online.

### (c) This environment cannot produce the deliverables it lists
No Flutter SDK, no Docker, no Play Store credentials, no Apple developer account, no SMS provider. I can produce the **web platform** that does the same job — and I can show it to you on your phone in a preview, which the Flutter deliverable cannot.

> **What the prompt gets right:** *"Do not rush into coding. First analyse… then implement feature by feature."* That is exactly how we're working. The prompt's list is a wishlist; milestones are how wishes become software.

---

## 2. Features I accepted, and where each one lands

| # | Feature from your list | Decision | Milestone |
|---|---|---|---|
| 1 | Customer measurements (sizes, custom, sheet upload, save) | ✅ Accepted — genuinely core | **M2** |
| 2 | Structured order requirement form | ✅ Shipped today | **M1 done** |
| 3 | Availability calendar / capacity | ✅ Accepted | M3 |
| 4 | AI recommendations (“similar designs”) | 🔧 Rebuilt as **deterministic similarity** (same garment or motif, shared facets). No AI needed, no cost, no wrong answers. “Matching blouse/border/sleeve” = same code family. | M2 |
| 5 | Before & after gallery | ✅ Accepted | M2 (schema: `design_media.kind = 'before'`) |
| 6 | Progress photos | ✅ Shipped in schema; UI in M3 | M3 |
| 7 | Video portfolio | ✅ Accepted — `design_media.kind = 'video'` already | M2 |
| 8 | Collections (Wedding/Eid/Diwali…) | 🔧 Derived from **occasion taxonomy** today; first-class `collections` table at M2 | M1 partial → M2 |
| 9 | Price estimator | ⚠️ Accepted as **range only**, clearly labelled “estimate”. A calculator that says ₹2,500 and then quotes ₹3,200 costs trust. | M2 |
| 10 | Delivery tracking (courier + number) | ✅ Shipped in schema (`orders.courier`, `tracking_no`) | M3 |
| 11 | Invoice generator (advance receipt + final + PDF) | ✅ Accepted | M3 |
| 12 | Loyalty points | ✅ Accepted | M5 |
| 13 | Coupons | ✅ Schema exists | M5 |
| 14 | Multi-image comparison | ⚠️ Still deferred — shortlisting is the real behaviour, and wishlist covers it. Revisit if you insist. | Backlog |
| 15 | Wishlist folders | ✅ Accepted (`favorite_folders`) | M4 |
| 16 | Business analytics (AOV, repeat rate, quote→order conversion) | ✅ Accepted — includes the metric that matters most here | M5 |
| 17 | Inventory (threads, beads, stones) | ✅ Accepted, simple version | M4 |
| 18 | Team management | ✅ Accepted (schema: `staff` role exists) | Phase 3 |
| 19 | Bulk orders (Excel upload, bulk quotes) | ✅ Accepted | M5 |
| 20 | Fabric pickup / self-delivery / courier | ✅ Accepted (`orders.fulfilment`) | M3 |
| 21 | Consultation booking | ✅ Schema exists (`appointments`) | M5 |
| 22 | Express / urgent orders | ✅ Accepted (`orders.priority`) | M3 |
| 23 | Referral system | ✅ Schema exists (`referrals`) | M5 |
| 24 | SEO-friendly web version | ✅ **Already true** — Next.js server-renders every design page with its own title, description and canonical URL. | M1 done |
| 25 | Future AI features | ✅ Architected for, not built (`vector` column reserved at M2 for image search later) | Phase 3 |

## 3. The CRM section — accepted as core

You're right that this is not optional; it's the thing that makes the second order cheaper than the first. Most of it already exists in the schema: lifetime orders, quotes, payments, invoices, messages, reviews, `audit_log`, soft deletes, and `order_events` (append-only, so **nothing is ever overwritten**).

Missing pieces, landing in migration `0005` at M2:

| CRM requirement | Plan |
|---|---|
| Saved measurements (multi-profile, history) | `customer_measurements` — profiles (Bride/Groom/Child), append-only history, `is_default` |
| Upload library (reuse past references) | `customer_uploads` — permanent, linked to requests and orders |
| Customer tags (VIP, Bridal, Boutique…) | `customer_tags`, admin-only writes |
| Admin notes | `customer_notes` (append-only) |
| Timeline | **Already possible** by unioning `order_events` + `quotes` + `payments` + `messages`; materialised view at M5 |
| CLV / AOV / repeat rate / favourite category | Computed views at M5, not stored columns (stored numbers go stale and disagree with reality) |
| Search by phone / customer ID | Phone unique index + trigram search at M2 |
| “Encrypt sensitive customer information” | ⚠️ **Partly rejected as stated.** Supabase encrypts at rest and in transit; RLS restricts who can read. Column-level encryption would break search by phone — the single most-used admin feature — for little gain. Documented instead of silently ignored. |

---

## 4. What I refused, and why

| Refused | Why |
|---|---|
| Flutter + Play Store now | Weeks before the first order; no preview; a WhatsApp link converts better than an install. Revisit once orders are flowing. |
| FastAPI as a second backend | Two services, two deploys, two auth paths, for one artisan. Next.js route handlers + Postgres do the same work. |
| Docker / Compose | No Docker in this environment; Vercel + Supabase already remove the need. |
| Apple login | Requires an Apple developer account (₹7,900/yr) and an iOS app. |
| Inventory **at v1** | Real, but it doesn't sell a single khaka. M4. |
| Team management at launch | One person. |
| “Every screen like Airbnb/Apple/Uber” | A luxury app with no photos of real work looks worse than a plain app with great photos. **The photos are the product.** |

---

## 5. What I actually shipped in response to this prompt

**M1 is live in preview:** home page with editorial hero, trending/latest/premium sections, occasion collections, the full gallery with search + 4 facet groups + sort + pagination, design detail pages with specs and WhatsApp/quote CTAs, sign-up/sign-in, the structured custom-request form with file upload, and an admin console with dashboard, design list, publish toggle and a design editor with photo upload.

Deviations are listed in `docs/PLAN.md` §16, not hidden.

---

# Round 2 — “Final Product Requirements v2.0” + “Master UI/UX Prompt” (28 Dec)

**Verdict:** ✅ the business model is right and is now built · 🔧 the screen inventory is a roadmap, not a sprint · ⛔ Flutter/FCM/Play Store still refused.

## 1. The genuinely important change — accepted and shipped

The four order types are the best idea in either document, because they resolve a contradiction the
first version had: a khaka is **two products**. The tracing is a file. The embroidery is labour. They
have different costs, different delivery and different risk.

| Order type | Pricing | Delivery | Status |
|---|---|---|---|
| Existing digital khaka | Fixed or quote | Digital | ✅ schema + UI |
| Custom digital khaka | Quotation | Digital | ✅ schema, quoting UI in M2 |
| Existing embroidery | Fixed or quote | Physical | ✅ schema + UI |
| Custom embroidery | Quotation | Physical | ✅ schema, quoting UI in M2 |

Shipped in **migration `0005_service_model.sql`** and the app:

- `designs.service_scope` (`digital` / `physical` / `both`), `pricing_mode` (`fixed` / `quote`),
  `fixed_price_paise`, `complexity`, `file_formats`, `is_available` — with a database constraint that a
  fixed price **must** exist when the mode is fixed and **must not** linger when it isn't.
- `orders.service_kind` + `delivery_method` (`digital` / `courier` / `pickup`) so a digital order can
  never be pushed through shipping stages.
- `custom_requests.service_kind`, `delivery_pref`, `complexity`, `file_format`, `is_draft`.
- **`digital_deliveries`** — the part of §9 that actually matters: every paid file gets an unguessable
  token, an expiry, a download ceiling, a version history and a revocation timestamp. Two
  security-definer RPCs (`issue_digital_delivery`, `redeem_digital_download`) enforce it, and the token
  only works for the order's own customer or an admin. No permanent public URLs, by construction.
- Storefront: service and pricing badges on every design, a real price for fixed items, “Quote for the
  file” / “Order physical work” buttons that only render when that design supports them, and gallery
  filters for digital/physical and fixed/quotation.

## 2. The admin dashboard — accepted, built

Built to the reference you sent: persistent sidebar, quick-action row, six KPI tiles, a 12-month
revenue chart, and a right rail with customer insights, top customers and retention — but rendered in
the Khaka palette (ivory, gold, ink) rather than a generic pastel template.

Real screens now: **Overview, Orders, Enquiries, Quotations, Customers, Design gallery.** Payments,
Shipping, Calendar and Settings are shown greyed with a "soon" tag rather than pretending to work.

Two deliberate choices:
1. **No fake numbers.** Every figure comes from the database. Where there is no data (no orders yet),
   the screen says so instead of showing a populated demo. The one exception is the sandbox preview,
   which is flagged by a banner.
2. **Read-only where the workflow doesn't exist yet.** You can't mark an order shipped, because the
   status machine, payment gate and audit trail that must accompany that click arrive in M3.

## 3. Accepted, but scheduled rather than built today

| From the spec | Where it lands | Note |
|---|---|---|
| Quotation builder, versions, accept/reject/amend | **M2** | Versioning, supersede chain and locked accepted prices are already enforced in Postgres |
| Design annotation tool (draw, circle, arrow, label, undo) | **M2** | Will be a real canvas with original + annotated versions stored separately — as you insisted, no fake buttons |
| Draft enquiries (“save and continue later”) | **M2** | `custom_requests.is_draft` exists now; the UI resumes in M2 |
| Measurements records, upload library, tags, notes, 360° timeline | **M2** | CRM tables, as agreed in round 1 |
| Digital file delivery UI, download history | **M3** | Backend already built and tested |
| Notifications | **M3** | Web push / email first; FCM only if a native app ever exists |
| Reports & exports (CSV/PDF) | **M5** | |
| Annotation of progress photos, package photos | **M3** | |

## 4. Refused, with reasons

| Refused | Why |
|---|---|
| **Flutter + Play Store + Firebase Cloud Messaging** | Third time asked. Repeating the same answer: not buildable here, not necessary to take an order, and it discards a working PWA. If you decide you want it, say so plainly and I'll stop web work — but it is a month, not a milestone. |
| **Razorpay integration now** | No merchant account or KYC yet. The `PaymentProvider` interface is mock-first so Razorpay is a swap, not a rewrite. Never treat a client-side success screen as proof of payment — that rule is already in the schema. |
| **“100% production-ready, enterprise-grade”** | There is no user yet. Polish follows first revenue, not the other way round. |
| **Their 24-table list as a spec** | Ours already has 27 + 4 new, with RLS, enums, invariants and a validated state machine. Their table names were used as a checklist, not a design. |
| **Bottom nav as the *only* navigation on desktop** | Kept as a mobile tab bar (five tabs, exactly as drawn); desktop keeps the editorial header. A five-icon bar on a 1440px screen wastes the medium. |

## 5. What I did **not** quietly change

- Catalogue photography is still AI-generated placeholder, not the artisan's real work.
- The quote builder still doesn't exist, so an enquiry still cannot become a price inside the app.
- Admin screens are verified by build and type-check, not by clicking through a live session: this
  sandbox cannot authenticate against Supabase (no network egress). The Vercel deployment can.
