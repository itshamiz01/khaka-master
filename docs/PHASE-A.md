# Phase A — secure + backups

_Completed 2026-12-28 · commit `307aa71` · items 14, 15, 16, 17, 18, 19, 26_

| Item | Before | After |
| --- | --- | --- |
| 14 Password hashing | Supabase/Auth owns it (bcrypt), provider min length 6, HIBP off | App-side 10-character floor + weak-password list enforced before sign-up. Provider settings listed below — two of them need a dashboard click |
| 15 Secrets | Clean, but never proven | Proven: only the anon key is public, service role key appears nowhere in `src/`, git history contains only `.env.example`. **No rotation needed** |
| 16 RBAC | Roles + 50 RLS policies + `requireAdmin()` | Unchanged (already correct) + `togglePublish` now verifies the caller instead of trusting the UI |
| 17 SQL injection / validation | Parameterised queries, no schema validation | `src/lib/validate.ts` wired into every server action: email, password, Indian mobile, rupee→paise bounds, quantities, dates, enums, uuids, and ownership of uploaded paths |
| 18 Rate limiting | None | Postgres fixed-window limiter, 429 + `Retry-After`, five scoped rules |
| 19 Cookies | `httpOnly: false`, **no `secure`**, 400-day maxAge | `HttpOnly`, `Secure` in production, `SameSite=Lax`, 30-day sliding, 1-hour JWT, rotation on |
| 26 Backups | None, no restore ever run | Nightly verified dump workflow + restore drill; **restore proven locally** |

## 19 — the cookie change, and why it was the big one

`@supabase/ssr` defaults to `httpOnly: false` because the browser client needs to read
the token. Measured in `node_modules/@supabase/ssr/dist/main/utils/constants.js` before
the change: `{ sameSite: "lax", httpOnly: false, maxAge: 400 days }`, no `secure`.

Making the cookie `HttpOnly` meant the browser could no longer hold a usable session,
which meant everything that needed auth had to move server-side:

- **Sign in / sign up** → `src/app/login/actions.ts` (server actions with `useActionState`).
- **File uploads** → `uploadFile()` in `src/app/actions.ts`; the browser posts the file to
  the server, the server writes to Storage with the caller's own session, so Storage RLS
  still applies. `next.config.ts` raises the action body limit to 12 MB.
- **`src/lib/supabase/client.ts` deleted.** `supabase-js` no longer ships to the browser at all.

Measured effect on the client bundle (`npm run build`, first-load JS):

| Route | Before | After |
| --- | --- | --- |
| `/login` | 178 kB | **108 kB** |
| `/request` | 180 kB | **110 kB** |
| `/admin/designs/[id]` | 181 kB | **111 kB** |
| `/admin/designs/new` | 181 kB | **111 kB** |

`src/lib/auth-cookies.ts` is the single source of cookie policy, used by both the server
client and the middleware — so a token refresh can never silently downgrade what sign-in set.

Auth provider config changed (API): `site_url` → `https://khaka-master.vercel.app`,
`uri_allow_list` → production + localhost + preview wildcard, `jwt_exp` 3600,
refresh rotation on, reuse interval 10 s, email confirmation still required.

## 18 — rate limiting

Migration `0007_rate_limits.sql`: one table, one `SECURITY DEFINER` function
(`check_rate_limit`), RLS deny-all on the table so only the function can touch it, and a
`pg_cron` job to sweep stale windows hourly (scheduled and verified: `cron.job` →
`rate_limits_cleanup`).

Proof, run against the live database:

```
hit 1 → allowed: true    retry_after: 0
hit 2 → allowed: true    retry_after: 0
hit 3 → allowed: true    retry_after: 0
hit 4 → allowed: false   retry_after: 56
```

Rules (scoped deliberately — abuse costs, not ordinary clicks):

| Surface | Limit | Window |
| --- | --- | --- |
| `POST /login`, `POST /signup` | 10 per IP, 10 per email | 15 min |
| `POST /request` | 20 per IP (plus 10/hour per user in the action) | 1 hour |
| `POST /admin/designs*` (uploads) | 30 per IP (plus 60/hour per user in the action) | 1 min |
| `GET /designs?q=…` | 40 per IP | 1 min |
| Favourites | 120 per user (action level) | 1 min |

Blocked requests get HTTP **429** with `Retry-After`, `X-RateLimit-Limit` and
`X-RateLimit-Window`, and a plain sentence: _"Too many requests. Please try again in 56 seconds."_

**Fails open by design.** If Postgres or PostgREST is unreachable the check is skipped
and logged — a throttle must never be the reason the site is down. Verified: with this
sandbox unable to reach Supabase, `POST /login` still returned 200 instead of locking out.

## 17 — validation

`src/lib/validate.ts` — pure functions that throw a `ValidationError` with a message
written for a human. Wired into `submitRequest`, `saveDesign`, `uploadFile`,
`togglePublish`, `toggleFavorite`, and both auth actions. Highlights:

- Budgets: rupees parsed to integer paise, 0 ≤ amount ≤ ₹10 crore, max ≥ min.
- Uploaded file paths must start with the caller's user id — you cannot attach someone
  else's object to your request.
- Uploads: JPG/PNG/WebP (PDF for request references), ≤ 8 MB (10 MB for requests),
  enforced on the server where the client cannot skip it.
- Password: 10 characters minimum, at least two character classes, rejects a list of
  common phrases including the ones people would try for this brand.

## 26 — backups

See `docs/RESTORE.md` for the runbook. Summary:

- `.github/workflows/backup.yml` — nightly 01:00 IST `pg_dump -Fc`, refuses to call a
  suspiciously small dump a backup, keeps it 90 days.
- `.github/workflows/restore-drill.yml` — manual drill that refuses to run if the restore
  target equals the source, so it can never wipe production.
- `scripts/restore-drill.py` — dump → restore → compare every table's row count **and
  content hash**.

Proven locally (`local` mode builds the database from migrations + seed):

```
dump written: khaka.dump · 137,713 bytes
comparing 29 tables…
  ✅ 29/29 tables identical · 148 rows verified
RESTORE DRILL PASSED
```

That run also **caught a real bug**: `supabase/seed_patterns.sql` referenced `alt_text`,
`width` and `height` columns that its own `values` list never provided. Fixed.

## What is verified, and what is not

Verified here:
`npx tsc --noEmit` clean · `npm run build` green · `scripts/validate-schema.py` **22/22** ·
all public routes 200 · `/admin` → 307 to `/login?next=/admin` · rate limiter blocking
measured on the live database · restore drill passed · no `supabase` reference in any
client chunk served to `/login`.

Not verifiable from this sandbox (no network egress to Supabase, no browser):

- A real sign-in round trip, and the cookie's `HttpOnly`/`Secure` flags in DevTools.
- File upload through `uploadFile()` against live Storage.
- Google sign-in — still not wired (unchanged, out of Phase A scope).

## Do these yourself

1. **Check the cookie** on the live site once: DevTools → Application → Cookies →
   `sb-fakgmktbixndpesokqdk-auth-token`. Expect `HttpOnly ✓`, `Secure ✓`, `SameSite=Lax`.
2. **Supabase dashboard → Authentication → Providers → Email** (the API does not expose these):
   - Minimum password length → **10**
   - "Prevent use of leaked passwords" (HIBP) → **on**
   - Require current password when changing → **on**
   - Session inactivity timeout → **7 days** if you want idle admin sessions to expire
3. **Add two GitHub secrets** and run both workflows once — details in `docs/RESTORE.md`.
4. **Sign in once as admin after this deploy.** Existing sessions remain valid, but the
   login form is now a server action, so a stale tab should be reloaded rather than resubmitted.
5. Note `rate_limit_email_sent` was `2 per hour` on this project. The connector's update
   wrote `null` (provider default). If sign-up confirmation emails stop after two, that
   setting is why — check Authentication → Rate Limits.

## Deferred, with reasons

| Thing | Why not now |
| --- | --- |
| Redis / Upstash | Postgres limiter costs one indexed upsert; at this traffic a new service is pure overhead |
| Supabase Pro | Your call: free dump now, Pro when the first paying order lands |
| Admin action audit log | Real gap, but it is a feature, not a fix; belongs with Phase D logging |
| `editor` role | `staff` already means editor; splitting it now creates policy churn with no user |
| Google OAuth | Not a security item; needs a Google Cloud project and your consent |
