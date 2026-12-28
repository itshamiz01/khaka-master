# Phase D — Reliability (items 27–32)

Scope agreed: **27** structured logs with levels and request ids · **28** OpenTelemetry tracing ·
**29** timeouts, retries, backoff · **30** integration tests + a CI gate · **31** health check and a way
back · **32** latency, error rate, alerts.

Two honesty rules applied throughout: every number below was measured in this checkout or on a
running server, and anything that could not be measured says so.

---

## 27. Structured logs, levels, request ids

`src/lib/log.ts` (new, dependency-free, runs on both the Node and edge runtimes).

Every line is one JSON object with `ts`, `level`, `event`, and — inside a request — `rid`. The module
enforces three rules so nobody has to remember them at the call site:

- **Secrets are redacted by key name** (`password`, `token`, `cookie`, `apikey`, `authorization`,
  `service_role`, …) at any depth.
- **Emails are masked** (`hamid@example.com` → `h***@example.com`) and long strings truncated to 400
  characters, so one bad payload cannot become a page of log.
- **Levels have a threshold**: `LOG_LEVEL=debug|info|warn|error`, defaulting to `info` in production and
  `debug` locally.

Wired in: the middleware (request id + one line per request), every `safe()` database fallback, the
rate limiter's "failed open" warning, and the new client error boundary. The request id is forwarded on
the *request* as well as the response, so a server action's line carries the same `rid` as the page view
that caused it.

Real captured output from the local production server:

```json
{"ts":"…","level":"info","event":"request","rid":"9435dfa7-…","method":"GET","path":"/admin","decision":"redirect","ms":2}
{"ts":"…","level":"warn","event":"data.fallback","source":"listDesigns","err":{"message":"TypeError: fetch failed","code":""}}
{"ts":"…","level":"error","event":"client.error","rid":"63e0a9d9-…","message":"Stack newline check","stack":"Error: boom\n  at x.js:1","path":"/orders","ua":"curl/7.88.1"}
```

The last one arrived through `POST /api/client-log` and shares its `rid` with the request line above it —
that join is the whole point.

**A mistake caught and fixed during the work:** the first version logged `status: response.status` from
the middleware, which is always `200` because `NextResponse.next()` is not the page's response. A 404
page logged as 200. Anything computing an error rate from those lines would have been quietly wrong. The
field is now `decision: pass | redirect | throttled | error`, which is what the middleware actually
knows, and the real HTTP status stays with the platform's own request log.

## 28. OpenTelemetry tracing

`src/instrumentation.ts` registers `@vercel/otel` (service name `khaka-master`). Because both Supabase
clients now receive our own `fetch`, the database round trips appear as client spans under the page's
server span — a slow page reads as "render waited 340 ms on a PostgREST select" rather than "slow".

Registration is guarded on `NEXT_RUNTIME !== "edge"` and the SDK is imported *inside* that branch. This
matters, and the first attempt proved it: importing `@vercel/otel` at the top of the file pulled a
206 kB edge-instrumentation chunk into the middleware bundle that runs on every request.

| Measurement | Before | After |
|---|---|---|
| Middleware bundle | 96.7 kB | **155 kB** |
| `edge-instrumentation.js` | — | 206,194 B (59,091 B gzip) |

So the guard removed the *execution* but not the *shipping*: webpack still emits the module because the
dynamic import exists in the source. The chunk is dead code at runtime (a `register(){}` stub in the edge
build), it is **never sent to a browser** — middleware is server-side — and its cost is edge-isolate
cold-start parse, not per request. Called out plainly because it is a real regression against Phase B's
number, and the alternative (no tracing at all) is a worse trade for item 28. If you would rather have
the 59 kB back, deleting `src/instrumentation.ts` and the `@vercel/otel` dependency is the whole revert.

## 29. Timeouts, retries, backoff

`src/lib/fetch-timeout.ts` (new): a `fetch` wrapper used by both Supabase clients.

- **Deadline:** 8 s per attempt. A serverless function that waits forever is a page that never loads.
- **Retries:** two extra attempts, **only** for `GET`/`HEAD`, **only** on a network failure/timeout or
  502/503/504. A write is never retried — a duplicated order insert is worse than an error.
- **Backoff with jitter:** 200 ms → 400 ms, ±30 %, so a thousand instances do not retry in lockstep.
- **Caller abort wins:** if the visitor navigated away, the retry loop stops immediately.
- An exhausted retry budget returns the upstream's own 503 response rather than a synthetic throw, so
  Supabase can build the error it knows how to build.

Proven by six unit tests (see 30), including one that asserts a `POST` makes exactly one attempt.

## 30. Tests + CI gate

`vitest` (new dev dependency), `vitest.config.ts`, and **41 tests in 5 files**:

| File | Covers |
|---|---|
| `paging.test.ts` | page/perPage clamping — a crafted `?perPage=100000` cannot ask for a whole table |
| `log.test.ts` | redaction depth, email masking, truncation, circular structures, array caps |
| `fetch-timeout.test.ts` | timeout, bounded retries, GET-only retry, 502/503/504 vs 500, caller abort |
| `format.test.ts` | money, ranges, lead time, invalid dates |
| `validate.test.ts` | text, email, password floor, Indian mobile, integers, rupee→paise, uuid |

`npm run test` → `Tests 41 passed (41)`. `npm run verify` runs typecheck + tests.

`.github/workflows/ci.yml` runs on every push and pull request: `npm ci`, typecheck, tests, a production
build with placeholder env vars, then prints the largest client chunks to the run summary. Nothing
reaches a deployment without passing.

**The tests earned their place on day one — two real bugs, both silent:**

1. **`formatDate("not a date")` threw a `RangeError`.** `Intl.format` raises on an invalid `Date`, and a
   throw inside a server component takes the whole page down. One malformed timestamp in one row could
   have 500'd a page. Now `formatDate`/`shortDate` return `—` for anything unparseable.
2. **`integer("4.5")` returned `45`.** The sanitiser stripped every non-digit, so a fractional quantity
   was silently multiplied by ten. It now fails loudly: "must be a whole number". Grouping commas
   (`1,200`) still work.

A third test documents deliberate behaviour rather than changing it: `errorMessage()` only ever returns
our own `ValidationError` sentences and replaces anything from the database with the caller's fallback —
so a Postgres error can never reach a customer's screen.

## 31. Health check, smoke test, and rolling back

**`GET /api/health`** → 200 `{status:"ok"}` or 503 `{status:"degraded"}`, with `checks.database`
(`ok`, `ms`) and the deployment's own id. Nothing else: no env values, no table counts, no database
error text. Deadlines are doubled up — a 3 s fetch deadline (no retries) *and* a 3.5 s hard race —
because an abort cannot always be honoured, and a monitor must never hang.

Both paths measured:

| Scenario | Result |
|---|---|
| Real PostgREST stub answering locally | **200**, `{"status":"ok","database":{"ok":true,"ms":5}}` |
| No route to the database (this sandbox) | **503** in **3.52 s**, `{"ok":false,"reason":"timeout"}` |

**`npm run smoke [url]`** (`scripts/smoke.mjs`) walks nine checks against a running deployment: health,
home, catalogue, catalogue-with-no-matches, request form, login, 404, the `/admin` gate, and that health
is uncached (`cache-control: no-store`) with an `x-request-id` present.

- Against the stubbed database: **9/9 passed**.
- Against the local production build with no database route: **7/9**, failing only the two health checks
  — which is the degraded path doing its job, not a broken test.

**Rolling back.** Vercel Instant Rollback on the Hobby plan is a manual action, so it is documented
rather than automated — no pretend "auto rollback" that does not exist:

1. Vercel → project `khaka-master` → Deployments.
2. Find the previous deployment marked **READY**, open ⋯ → **Promote to Production**.
3. `curl https://khaka-master.vercel.app/api/health` until it answers 200.
4. `npm run smoke -- https://khaka-master.vercel.app`.

(Pro/Enterprise can automate step 2 with rolling releases; that is a paid feature, so it is on the
"when traffic and budget justify it" list, not in the build.)

## 32. Latency, error rate, alerts

- **Field latency:** `@vercel/speed-insights` and `@vercel/analytics` are now mounted in the root layout.
  These give real-visitor **p75** LCP / INP / CLS and page views — the numbers that actually describe the
  experience on a 4G phone in Delhi, not a synthetic run from a datacentre. First-party, cookieless,
  and excluded from `/admin`.
- **Server latency:** every request now emits a JSON line with `ms`, filterable by `path` and `event`.
  Vercel's Observability also reports function-duration percentiles per route.
- **Error rate:** two sources that share one shape — `level:"error"` server lines, and client errors
  posted by the error boundaries to `/api/client-log` (validated, size-capped at 8 kB, rate-limited to
  20/min per IP; answered 204/400/413 as appropriate — all four verified by hand).
- **Alerts:** `.github/workflows/health-monitor.yml` probes production every 15 minutes and **opens a
  GitHub issue** on failure — which emails the repo owner — then comments while it stays down and closes
  itself on recovery. A worse dashboard than Grafana, and infinitely better than silence.

What is deliberately **not** here: a p95 dashboard (needs a log drain — see the deferred list), Sentry
(needs an account and a DSN nobody has provisioned), and any uptime service with a monthly fee.

---

## Verification run

| Check | Result |
|---|---|
| `npx tsc --noEmit` | clean |
| `npm run test` | **41/41 passed** |
| `rm -rf .next && npm run build` | green, 23 routes |
| `npm run smoke` (stubbed DB) | **9/9 passed** |
| `npm run smoke` (no DB route) | 7/9 — both health checks correctly 503 |
| `/api/health` 200 path | `{"status":"ok",…,"ms":5}` |
| `/api/health` 503 path | 3.52 s, `reason:"timeout"` |
| `/api/client-log` | 204 valid · 400 garbage · 400 empty message · 413 oversized |
| `/this-page-does-not-exist` | 404, renders "This page is not here" |
| Structured log line format | JSON, `rid` correlated end-to-end |
| First Load JS (shared) | 103 kB — unchanged by Speed Insights/Analytics |

## Deferred, with reasons

- **Log drain / p95 dashboard** (Grafana Cloud free tier or Vercel Drains). Vercel's built-in log view
  is searchable for a short window but not aggregateable; a real p95 over weeks needs storage. Free tier
  exists, so the cost is setup time, not money — worth doing once real visitors exist.
- **Sentry or equivalent** — needs an account; the client error endpoint already captures the same
  information into our own logs.
- **Automated rollback** — a paid Vercel feature. Documented manual steps above.
- **Service worker / offline mode.** The install manifest is in (`src/app/manifest.ts`, `icon.svg`), so
  the app installs to a home screen properly. Offline caching is *not* in, deliberately: every screen is
  authenticated and personal, and a naive cache would show the next visitor someone else's orders. A
  correct version needs per-session cache keys and a stale-while-revalidate policy — a phase of its own.
- **`npm audit`: 2 advisories** (postcss ≤ 8.5.22, pulled in by Next's own toolchain). Both are
  build-time CSS-processing issues; the app processes no user-supplied CSS, and the fix requires Next 16
  (a major upgrade with breaking changes). Accepted for now, tracked for the upgrade.
- **Circuit breaker** — one dependency, nothing to fail over to. Ceremony, not resilience.

## Manual steps for you

1. **Enable both analytics products** (one click each, no cost):
   Vercel → `khaka-master` → **Speed Insights** → Enable, then **Web Analytics** → Enable. Without this
   the components render but send nothing.
2. **Let Actions open issues:** GitHub → repo → Settings → Actions → General → Workflow permissions →
   *Read and write permissions*. The monitor needs it to raise an alert.
3. **First alert test:** Actions → *Production health monitor* → **Run workflow**. Expect a green run
   and no issue (production can reach its database; this sandbox cannot).
4. **Confirm by hand:**
   `curl -s https://khaka-master.vercel.app/api/health | jq` → `"status": "ok"`,
   and `curl -sI https://khaka-master.vercel.app/ | grep x-request-id` → a UUID.
5. Optional: set `LOG_LEVEL=warn` in Vercel's production env if log volume ever matters; the default
   (`info`) is one line per request.
