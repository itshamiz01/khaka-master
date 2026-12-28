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
