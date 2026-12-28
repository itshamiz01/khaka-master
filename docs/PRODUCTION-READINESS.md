# Production readiness — the 32-item ledger

_Branch `arena/c02d14ca-khaka-master` · completed 2026-12-28 · phases A–E_

This is the closing document for the hardening engagement. Every row says what is true now and where to
look; nothing here is aspirational. The two gates you set — **tests pass** and **one backup restore
proven** — are both met (see the gate section at the end).

**Statuses:** ✅ done · 🟡 done with a caveat that cannot be closed from this sandbox · ⬜ later, with the
trigger written down · n/a — not applicable yet, with the reason.

---

## Phase B — Fast (1–7)

| # | Item | Status | What was done / measured |
|---|---|---|---|
| 1 | Cache hot paths | ✅ | Categories `unstable_cache`d for 1 h with tag `catalogue-categories`, invalidated on write. Redis deliberately not added: 18 rows, read-mostly. |
| 2 | Debounce search | ✅ | 300 ms debounce in `design-search.tsx`, so typing is live without a request per keystroke. |
| 3 | Lazy-load, reserve space | ✅ | `next/image` everywhere, hero `priority`, rest lazy, every image in a fixed aspect box. |
| 4 | WebP/AVIF + responsive sizes | ✅ | AVIF at 640 px: **7,769 B → 3,612 B (−53 %)**. `deviceSizes` 360–1200. |
| 5 | Paginate, cap page size | ✅ | All five list surfaces paginated with `count:"exact"`; `clampWindow` caps at 100 per page (tested). |
| 6 | Fix N+1 | ✅ | `cache()` on `getProfile`/`loadDesign`: design detail **5 → 3** round trips. |
| 7 | Brotli/gzip | ✅ | `/designs` HTML **132,714 B → 15,163 B gzip (−88.6 %) / 10,782 B brotli (−91.9 %)**. |

## Phase C — Looks good (8–13)

| # | Item | Status | What was done / measured |
|---|---|---|---|
| 8 | Skeletons, no blank screens | ✅ | 7 route `loading.tsx` + shared skeleton primitives; 7 loading chunks confirmed in the build. |
| 9 | Optimistic UI + rollback | ✅ | `useOptimistic` heart: instant flip, **automatic rollback** on failure, `aria-pressed`/`aria-busy`, reason shown in words. |
| 10 | Prevent CLS | 🟡 | Mechanisms closed (reserved skeleton heights, `scrollbar-gutter: stable`, image dimensions, `font-display: swap`, reserved live region) — **not browser-measured**; no browser here. |
| 11 | Responsive 360/768/1440 | 🟡 | Fixed the real breakage (admin tables clipped by `overflow-hidden`, one table with no wrapper at all); 0 `w-screen`/`100vw`. **Verified by inspection, needs a phone check.** |
| 12 | Empty states with next action | ✅ | One `EmptyState` component; all 7 list surfaces offer somewhere to go. |
| 13 | Motion respects the setting | ✅ | 260 ms `page-enter`; blanket `prefers-reduced-motion` override zeroes it and the shimmer. |

## Phase A — Secure + backups (14–19, 26)

| # | Item | Status | What was done / measured |
|---|---|---|---|
| 14 | Password hashing | 🟡 | Supabase (GoTrue, bcrypt) does the hashing — we never touch passwords. App-side floor: **≥10 chars, ≥2 classes, weak-password list** (tested). Auth-side `password_min_length` is still **6** and HIBP **off** — dashboard step, not reachable from the API. |
| 15 | Secrets server-side | ✅ | Only the anon key reaches the browser (RLS-protected). Service-role key, `DATABASE_URL`, Razorpay secrets: never referenced in `src/`, never committed. No rotation was needed. |
| 16 | RBAC, default deny | ✅ | Roles on `profiles`, `requireAdmin()` re-checked in every admin component and action, RLS deny-by-default with 50 policies. Debt: no admin audit trail. |
| 17 | Injection, validation | ✅ | Zero raw SQL; every action validated through `lib/validate.ts`. Schema validator: **22/22 checks passed**. Debt: one `.or()` filter string (input sanitised, parameters bound). |
| 18 | Rate limiting | ✅ | Edge middleware (IP) + Postgres counter (user): auth 10/15 min, requests 20/h, uploads 30/min, search 40/min, favourites 120/min. Real 429 + `Retry-After` + `X-RateLimit-*`. Fails **open**, and now logs that it did. |
| 19 | Cookies, session, rotation | ✅ | Login moved server-side; `httpOnly` + `secure` (prod) + `lax`, 30 days; JWT 1 h; refresh rotation on, 10 s reuse window. Verified today: `site_url` and the redirect allow-list point at production. |
| 26 | Backups + proven restore | ✅ | Nightly `pg_dump` Action + restore-drill Action. **Restore proven: 29/29 tables, 148 rows, 137,713 B dump.** |

## Phase D — Reliable (27–32)

| # | Item | Status | What was done / measured |
|---|---|---|---|
| 27 | Structured logs | ✅ | One JSON line per event with `rid` correlated end-to-end; secret redaction, email masking, truncation, `LOG_LEVEL`. 7 redaction tests. |
| 28 | Tracing | ✅ | `@vercel/otel`, service `khaka-master`, Supabase calls as client spans. Caveat: adds 59 kB gzip of dead code to the middleware bundle (cold-start only); revert is one file + one dependency. |
| 29 | Timeouts, retries, backoff | ✅ | 8 s deadline; 2 retries, **reads only**, on network/502–504; 200 → 400 ms with ±30 % jitter; caller abort honoured. 6 tests. |
| 30 | Tests + CI gate | ✅ | **46 tests, 6 files**; `.github/workflows/ci.yml` green on a clean runner (**1 m 12 s**). The tests caught two real bugs: a `RangeError` on invalid dates, and `integer("4.5")` → `45`. |
| 31 | Health check + rollback | ✅ | `/api/health` 200/503, dual deadline. 200 proven against a PostgREST stub (`ok`, 5 ms), 503 proven with no route (**3.52 s**). `npm run smoke` = 9 checks. Rollback is **manual and documented** — Vercel's is a paid feature; no fake automation. |
| 32 | Latency, error rate, alerts | ✅ | Speed Insights + Web Analytics (p75 field metrics), structured `ms` per request, client errors via `/api/client-log`, and a GitHub-issue alert every 15 min. p95 dashboard deferred (needs a log drain). |

## Phase E — Scalable (20–25)

| # | Item | Status | What was done / measured |
|---|---|---|---|
| 20 | Horizontal scaling | ✅ | Stateless Lambdas; nothing pinned to an instance. |
| 21 | Job queue | n/a | There is no job. First one arrives with M3 notifications; candidate is `pgmq` (already in the database). |
| 22 | Stateless servers | ✅ | **Zero** disk writes in `src/`; storage in Supabase, sessions in cookies, caches in Next's shared data cache. Fixed one instance-local flag that could stick the "preview data" banner. |
| 23 | Load balancer + health checks | ✅ | Vercel's edge is the LB; the app-side probe is `/api/health`. A self-managed LB matters only if you leave Vercel. |
| 24 | Circuit breakers | n/a | One dependency — "breaker open" and "site down" are the same state. Add inside `createResilientFetch` when Razorpay lands. |
| 25 | Idempotency | ✅ | `0008` migration: partial unique index on `(customer_id, idempotency_key)`, applied to production. **Proven in the database:** first insert accepted, duplicate rejected `23505`, 0 probe rows left. Replays return the existing request id. `payments.idempotency_key` (`NOT NULL UNIQUE`) is already in place for the payment milestone. |

**Tally: 25 done · 2 done-with-caveat (10, 11 — both need a browser) · 2 not applicable yet (21, 24) + 2
with a dashboard step (14) — 0 missing.**

---

## Deferred, each with the trigger that changes it

| Item | Why not now | Trigger |
|---|---|---|
| Redis / Upstash for rate limits | One RPC on four route patterns; not on the hot path | limiter latency visible in p95 |
| Log drain, p95 dashboard | Vercel's log window answers "what happened just now"; it cannot answer "was last week slow" | traffic where that question gets asked |
| Sentry | Needs an account; browser errors already land in our own logs | when issue triage needs grouping |
| Automated rollback | Vercel Pro feature | when a deploy outage costs more than $20/mo |
| Circuit breaker | One dependency | first third-party on the critical path (Razorpay) |
| Job queue | Zero jobs | M3 notifications |
| Service worker / offline | Every screen is authenticated and personal; a naive cache would show one visitor another's orders | a designed cache strategy, per-session keys |
| Admin audit trail | Debt, not a hole | first second admin/staff user |
| Next 16 upgrade | `npm audit` reports 2 postcss advisories in Next's own toolchain — **build-time only**, no user-supplied CSS is processed | when Next 16 is stable and the team has a regression window |

## New services bought: none. Monthly cost added: ₹0

| Service | Status | Cost |
|---|---|---|
| Supabase Free (13 MB used) | current | $0 |
| Vercel Hobby | current | $0 |
| GitHub Actions (CI, backup, restore drill, health monitor) | current | $0 on a public repo |
| Vercel Speed Insights + Web Analytics | current, free tier | $0 |
| Supabase Pro | **optional**, when PITR or >350 MB matters | $25/mo |
| Anything else (Redis, LB, queue, Sentry) | not added | — |

---

## Manual steps only you can do

Ordered by how much they will hurt if skipped.

1. **Email sending is capped at 2 per hour** by Supabase's built-in mailer, and signups require a
   confirmation email. The third person to sign up in an hour gets nothing. Fix: Supabase → Auth →
   SMTP settings → a real provider (Resend/Postmark/SES free tiers), then raise `rate_limit_email_sent`.
   **Do this before announcing the site.**
2. **Auth password policy:** Supabase → Auth → Providers → Email → minimum length **10**; enable
   "leaked password protection" (HIBP). The app already enforces the stronger rule, so this only closes
   the direct-to-API path.
3. **Enable analytics:** Vercel → `khaka-master` → Speed Insights → Enable, then Web Analytics → Enable.
4. **Let Actions open issues:** GitHub → repo → Settings → Actions → General → Workflow permissions →
   *Read and write*. Needed by the 15-minute health monitor.
5. **Merge to `main`** for the scheduled workflows (health monitor, nightly backup, restore drill) to
   run — GitHub ignores `schedule` and `workflow_dispatch` on non-default branches.
6. **Change the dev admin password** (`admin@khakamaster.in`) and set `ADMIN_EMAILS` in Vercel.
7. **Confirm production by hand** (10 seconds each):
   `curl -s https://khaka-master.vercel.app/api/health | jq` → `"status":"ok"`;
   `curl -sI https://khaka-master.vercel.app/ | grep x-request-id` → a UUID;
   `npm run smoke -- https://khaka-master.vercel.app` → 9/9.
8. **Check 360 px on a real phone** — items 10 and 11 are the only two things in this document that a
   test could not prove, because there is no browser in this build environment.

## The gate you set

> "Cannot claim production-ready until tests pass and one backup restore is proven."

- **Tests pass:** 46/46 locally, and the same suite green on a clean GitHub runner (run `52221207488`,
  1 m 12 s), gating every push and PR.
- **Restore proven:** `docs/RESTORE.md` — 29/29 tables, 148 rows, 137,713 B dump restored into a scratch
  database and verified row-by-row.

Both are met. The residual risk is not code: it is items 1–2 above (auth-side settings) and the two
browser checks (10, 11). With those done, I would call this production-ready for a single-vendor launch.
