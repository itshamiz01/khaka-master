# Production-readiness audit — Khaka Master

_Audited 2026-12-28 · branch `arena/c02d14ca-khaka-master` · HEAD `d3c9c20`_

Stack as it actually is (not the template's blanks):

| | |
| --- | --- |
| Framework | Next.js 15 App Router, React 19, TypeScript, Tailwind 3 |
| Backend | No separate API. Server Components + Server Actions (`src/app/actions.ts`). No Express, no Python service |
| Database | Supabase Postgres 17, ap-south-1 · 28 tables · 50 RLS policies · 47 functions |
| Hosting | Vercel (serverless) |
| Auth | Supabase Auth (GoTrue) — email+password today, Google not yet wired |
| Payments | **None live.** Mock provider, `PaymentProvider` seam, Razorpay keys present but unused |
| Users / traffic | **0 real users**, no traffic, 18 catalogue designs |

> **Updated 2026-12-28:** this table is the *pre-fix snapshot*. Phase A is now
> closed — items 14, 15, 16, 17, 18, 19 and 26 have moved, with evidence, in
> `docs/PHASE-A.md`. Phases B–E are unchanged below.

Statuses: **Done** · **Partial** · **Missing** · **N/A** (with reason). Nothing here is aspirational — each row cites where I looked.

## Phase A — Secure + backups

| # | Item | Status | Evidence / reason |
| --- | --- | --- | --- |
| 14 | Password hashing (Argon2id) | **Partial** | We never hash passwords — Supabase Auth does (GoTrue, bcrypt). N/A to us as *implementation*, but the **config is weak**: `password_min_length: 6`, `password_hibp_enabled: false`, `security_update_password_require_current_password: false`, `sessions_inactivity_timeout: 0`. Read from `get_auth_config`. |
| 15 | Secrets server-side, rotate exposed keys | **Done** | Only `NEXT_PUBLIC_SUPABASE_ANON_KEY` reaches the browser — correct by design (RLS-protected). `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, Razorpay secrets exist in `.env.local` and are **never referenced in `src/`**. `git log --diff-filter=A` shows only `.env.example` was ever committed. **No rotation needed.** |
| 16 | RBAC, server-enforced, default deny | **Done** | Roles `customer/artisan/staff/admin` on `profiles.role`; `requireAdmin()` re-checks in every admin server component; `saveDesign` etc. re-check auth independently of the layout; RLS is deny-by-default with 50 policies. Gaps: no distinct *editor* role, and no audit trail of admin actions → logged as debt, not security. |
| 17 | SQL injection, input validation | **Partial** | Zero raw SQL in the app: every read/write goes through supabase-js (parameterised); the only `rpc()` is `next_design_code`. One PostgREST `.or()` filter string is built in `listDesigns` — input is already stripped of `% , ( )` and PostgREST filters are parameterised, so no injection, but the pattern is worth replacing with `websearch_to_tsquery`. **Validation is the real gap**: actions coerce with `Number()`/fallbacks but don't reject out-of-range prices, bad enums, or oversized text. No schema library installed. |
| 18 | Rate limiting (429 + Retry-After) | **Missing** | No rate limiter anywhere (`grep -ri "rate.?limit\|429" src` → 0 hits). GoTrue's own limits exist but are auth-only — and one is actively harmful: `rate_limit_email_sent: 2` per hour, which will block real signups. Login, signup, search, and the admin list endpoints are otherwise unprotected. |
| 19 | Secure cookies, session expiry/rotation | **Missing** | Measured in `node_modules/@supabase/ssr/dist/main/utils/constants.js`: `httpOnly: false`, **no `secure` flag**, `maxAge: 400 days`, `sameSite: lax`. Because sign-in runs in the browser (`login-form.tsx` → `signInWithPassword`), the cookie *must* be JS-readable today. Server side is good: `jwt_exp 3600`, `refresh_token_rotation_enabled: true`, reuse interval 10 s. `site_url` is still `http://localhost:3000` and `uri_allow_list` is empty — confirmation links will point at nothing in production. |
| 26 | Daily backups + proven restore | **Missing** | Plan is Free: no automated backups, no PITR. No dump job, no restore ever run. Two honest routes: Supabase Pro **$25/mo** (daily backups, 7-day retention) or a free nightly `pg_dump` GitHub Action → storage, which needs `DATABASE_URL` added as a repo secret by you. |

## Phase B — Fast

| # | Item | Status | Evidence / reason |
| --- | --- | --- | --- |
| 1 | Cache hot paths | **Partial** | Next's own caching + `revalidatePath` on writes. No explicit TTL cache. **Redis is not justified**: 18 design rows, read-mostly, 0 users — an in-process `unstable_cache` with tag invalidation covers it. Flagged: Redis only when a real hot path shows in production traces. |
| 2 | Debounce search / cancel stale | **Partial** | Search is a plain GET form submitted with Enter — so there is no request-per-keystroke storm to fix, and nothing stale to cancel. The gap is UX: no live results. Debounced `router.replace` is the upgrade. |
| 3 | Lazy-load below fold, reserve space | **Done** | `next/image` everywhere (hero `priority`, rest lazy by default), `fill` inside fixed aspect-ratio boxes, plus a `.skeleton` shimmer (`globals.css:96`) in `product-gallery.tsx`. |
| 4 | WebP/AVIF + responsive sizes | **Partial** | `next.config.ts` sets `formats: ['image/avif','image/webp']` and `deviceSizes: [360,420,640,900,1200]`; Vercel converts at the edge. Originals kept: catalogue is **6.7 MB** total, hero JPGs **446–521 KB** each, pattern crops **6–36 KB**. Actual delivered bytes unmeasured for lack of a browser here — verify once in DevTools. |
| 5 | Paginate lists, cap page size | **Partial** | Catalogue is paginated properly: `PAGE_SIZE 12`, `.range(from, from+perPage-1)`, `count: exact`. **Not** paginated: admin `listOrders`, `listQuotes`, `listCustomers` fetch everything. `perPage` is caller-controllable with no cap. |
| 6 | Fix N+1 | **Partial** | No query loops; admin joins are batched `.in()` lookups (`queries.ts:474,477,560`). Measured query counts per page: `/designs` **2**, `/designs/[code]` **~7**, `/admin` **7 in parallel**. The waste: the detail page fetches the same design **twice** — once in `generateMetadata`, once in the page — a `cache()` wrapper removes 1–2 round-trips. |
| 7 | Brotli/gzip | **Done (platform)** | Vercel negotiates br automatically; nothing to configure. Dev server shows no `content-encoding`, as expected. Worth confirming on the live URL. |

## Phase C — Looks good

| # | Item | Status | Evidence / reason |
| --- | --- | --- | --- |
| 8 | Skeletons, no blank screens | **Partial** | Image-level shimmer exists; **no `loading.tsx`** anywhere, so route transitions show a frozen previous screen until data resolves. Add `loading.tsx` per route group + Suspense boundaries. |
| 9 | Optimistic UI + rollback | **Partial** | `SaveButton` awaits the server then updates (correct, has an error message, but not optimistic). No action pre-applies state, so there is nothing to roll back. Upgrade with `useOptimistic`. |
| 10 | Prevent CLS | **Partial** | Images reserve space; fonts self-hosted via `@fontsource` (no network font swap). CLS unmeasured — no browser. |
| 11 | Responsive 360 / tablet / desktop | **Partial** | Mobile-first Tailwind with `sm/lg` breakpoints throughout, and the pattern grid is explicitly 2/3/4 columns. **Only verified by class inspection** — no browser in this sandbox, so 360 px overflow is unproven. |
| 12 | Empty states with next action | **Partial** | `/orders` and `/admin/orders` have real empty copy. Admin quotes/customers and wishlist need the same treatment plus a next-action link. |
| 13 | Transitions respecting reduced motion | **Partial** | `@media (prefers-reduced-motion: reduce)` block exists in `globals.css:123`; motion is already restrained (hover lifts, 500 ms fades). No view transitions — deliberate. |

## Phase D — Reliable

| # | Item | Status | Evidence / reason |
| --- | --- | --- | --- |
| 27 | Structured JSON logs, levels, request IDs | **Missing** | 5 `console.warn` calls, all `[data] … fell back to snapshot`. No levels, no request ID, no redaction. Server Actions are invisible in logs today. |
| 28 | OpenTelemetry tracing | **Missing** | No `instrumentation.ts`. Vercel gives coarse function spans; no DB-level spans. |
| 29 | Timeouts, retries, backoff | **Partial** | Only dependency is Supabase; no explicit `AbortSignal.timeout` on server actions, no retry policy. Zero third-party HTTP calls in `src` (`grep "fetch("` → none), so nothing to circuit-break yet. |
| 30 | Integration tests + CI gate | **Missing** | No test framework, no `*.test.*`, **no `.github/workflows`**. The only check is `scripts/validate-schema.py` — 22 schema assertions, valuable but not flow tests. Deploy goes straight to production on push. |
| 31 | Health check + auto rollback | **Missing** | No `/api/health`. Rollback exists but is manual (Vercel "Instant Rollback"). No post-deploy smoke test. |
| 32 | p95 latency + error rate + alerts | **Missing** | No Speed Insights package, no error tracker, no alert channel. Vercel's project has analytics IDs provisioned but nothing instrumented in code. |

## Phase E — Scalable

| # | Item | Status | Evidence / reason |
| --- | --- | --- | --- |
| 22 | Stateless servers | **Done** | Serverless by construction: sessions live in cookies, uploads go to Supabase Storage, nothing written to local disk. |
| 21 | Background job queue | **N/A now** | No emails, no in-app image pipeline, no report generation yet. Revisit with M3 notifications — a queue with zero jobs is cost and complexity for nothing. |
| 25 | Idempotency keys on money endpoints | **Partial** | `payments.idempotency_key text not null unique` already exists (`0002_selling_money.sql:169`) — frozen decision D8. No capture endpoint yet, so nothing enforces it. Must be wired the moment Razorpay goes live; also worth a key on request creation. |
| 24 | Circuit breakers | **N/A now** | One dependency (Supabase). Add around Razorpay/WhatsApp when they exist — later, when traffic justifies it. |
| 20 | Horizontal scaling | **Done (platform)** | Vercel Lambdas scale horizontally; nothing is instance-bound. |
| 23 | Load balancer + health checks | **N/A / later** | Vercel's edge is the load balancer. A self-managed LB only matters if we ever leave Vercel — flagged "later, when traffic grows", per your own instruction. |

## Score

- **Done:** 6 (15, 16, 3, 7, 22, 20)
- **Partial:** 16
- **Missing:** 8 (18, 19, 26, 27, 28, 30, 31, 32)
- **N/A today:** 2 (21, 24) + 1 deferral (23)

The honest headline: **the data layer is in better shape than the operations layer.** Security posture is genuinely good on the application side (no leaked keys, real RLS, real RBAC) and weak at the edges — cookies, rate limits, backups, observability. Nothing is broken; several things are simply not there yet.

## New cost, if every phase lands

| Service | Why | Cost |
| --- | --- | --- |
| Supabase Pro | daily backups + PITR-adjacent safety (item 26) | **$25/mo** — or ₹0 with the nightly `pg_dump` Action |
| Upstash Redis | shared rate-limit store (item 18) | **₹0** free tier, **only if** Postgres-backed limiter proves too slow |
| Sentry | errors + basic traces (items 27/32) | **$0** free tier (5k errors/mo) |
| Vercel Pro | WAF, longer logs, team previews | **$20/seat** — not needed at current traffic |
| Vercel Speed Insights | real p75 field metrics (item 32) | free tier, needs the package installed |

Recommended spend now: **₹0–$25/mo**. Everything else is later.

## What I need from you before Phase A

1. **Approval to start Phase A** (items 14, 15, 16, 17, 18, 19, 26).
2. **Backup route:** Supabase Pro at $25/mo, or the free nightly `pg_dump` GitHub Action where you paste `DATABASE_URL` into repo secrets yourself.
3. **Rate-limit store:** Postgres-backed limiter (no new service, works today) or Upstash free tier (needs an account + two env vars).
4. **Confirm the login change:** moving sign-in/signup to server actions is what makes `HttpOnly` + `Secure` cookies possible. No visible change for users, but it rewrites `login-form.tsx` and its tests.

Phase A will not touch the catalogue, the pattern gallery, the order flows, or the design of any page.
