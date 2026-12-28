# Scaling — what is true today, and what to buy only when it stops being true

Phase E (items 20–25). The honest summary: **this app scales horizontally for free, and every piece of
infrastructure that people usually add early would be cost and complexity with nothing behind it yet.**
Below is the current state with numbers, then the exact trigger for each thing deliberately not bought.

Measured today against the production database:

| Fact | Value |
|---|---|
| Database size | **13 MB** |
| Tables | 29 |
| Designs / categories | 18 / 43 |
| Requests / orders | 0 / 0 |
| Rate-limit rows | 0 |

At this size, "scaling" is not a problem to solve; it is a set of tripwires to leave in place.

---

## 20. Horizontal scaling — true by construction

Vercel runs each request on a stateless Lambda; the app holds nothing between requests that another
instance needs. Nothing is pinned to one machine, so "scale out" is just traffic.

## 22. Stateless servers — verified, not assumed

| Test | Result |
|---|---|
| Writes to local disk (`fs.write*`, `writeFileSync`, `createWriteStream`, `mkdirSync`) anywhere in `src/` | **0** |
| Where uploads go | Supabase Storage, from a server action |
| Where sessions live | Supabase cookies (`httpOnly`, `secure`, `lax`) |
| Shared mutable state between requests | **none**, except one UI flag (below) |
| Caches | Next's data cache (`unstable_cache`, tag-invalidated), shared across instances |

The one exception found and fixed in this phase: `demoMode` in `lib/queries.ts` latched `true` for the
life of an instance after a single database failure, so a transient blip could leave the "preview data"
banner up until the function recycled. It now resets on the next successful read. (It never affected
*which* rows were served — every request still tries the database first — only the banner.)

## 23. Load balancer + health checks

Vercel's edge is the load balancer and it health-checks deployments itself. The application-side probe
is `/api/health` (item 31), which now exists and answers 200/503 in under 3.5 s. A self-managed LB only
becomes relevant if you leave Vercel — so: **not now, by definition.**

## 25. Idempotency on money endpoints — implemented, and proven at the database

This was the one item in Phase E with real work behind it.

**The problem, in one sentence:** on a slow connection, a visitor taps "Send request" twice and the
atelier receives the same brief twice.

**The shape of the fix:**
- `supabase/migrations/0008_request_idempotency.sql` adds `custom_requests.idempotency_key` and a
  **partial unique index on `(customer_id, idempotency_key)`** — the database is the arbiter, so two
  concurrent inserts cannot both win.
- The browser mints one UUID per submission attempt (`request-form.tsx`), keeps it across a failed
  attempt (so a retry cannot duplicate) and clears it on success (so the next brief is a new row).
- `submitRequest` treats a replay as a **success**: on Postgres `23505` it looks the existing row up by
  key and returns that request id, instead of showing the customer an error for something that worked.
- A client that sends no key behaves exactly as before — the index ignores nulls.

**Proof, run against the production database** (probe rows inserted and deleted inside the same
transaction):

| Step | Outcome |
|---|---|
| first insert with key `…0002` | **accepted** |
| second insert, same customer, same key | **rejected 23505** |
| rows left behind | **0** |

The money side is already covered by frozen decision D8: `payments.idempotency_key` is `NOT NULL UNIQUE`
(0002). There is no capture endpoint yet, so the rule is in place and enforced by the schema; it must be
*wired* to Razorpay's webhook the moment payments go live. That is recorded as the first task of the
payments milestone, not as an open risk today (the payment provider is still `mock`).

## 21 & 24 — queue and circuit breakers: correctly absent

| Item | Why not now | The exact trigger to add it |
|---|---|---|
| Background job queue (21) | There is no job. No email sending, no image pipeline, no report generation. A queue with zero jobs is a service to monitor and pay for, defending nothing. | **M3 (notifications).** The first time something must survive a failed request — "send the quote email" — it goes into a queue, not into the request. Candidate then: Supabase `pgmq` (already in the database, free) or QStash free tier. |
| Circuit breaker (24) | One dependency (Supabase). A breaker protects you from a dependency that fails *partially* while another path could serve. With one dependency, "breaker open" and "site down" are the same state. | **Razorpay or a WhatsApp/BSP API lands.** Two conditions: a third-party call on the critical path, and a sensible degraded answer. Then wrap it in the same `createResilientFetch` seam that already exists — it is the one place to add it. |

Also explicitly still not needed, with the tripwire that would change it:

| Service | Trigger | Cost when needed |
|---|---|---|
| Redis (rate-limit store) | The limiter's Postgres round trip shows up in p95 — currently it runs only on 4 route patterns, not on every request | Upstash free tier |
| Log drain / p95 dashboard | Enough traffic that log-window search stops answering "was yesterday slow?" | Grafana Cloud free tier, or Vercel Drains |
| Supabase Pro | Database past ~350 MB, or the client asks for point-in-time recovery | $25/mo |
| Vercel Pro | Need WAF, longer log retention, or team previews | $20/seat/mo |
| Read replica | Catalogue reads stop fitting in cache (they are cached for an hour and are read-mostly) | Pro + replica |

## The one thing likely to break first

Not load — **signup volume**. `rate_limit_email_sent` on the auth service is **2 per hour** (the
built-in email sender's cap) and `mailer_autoconfirm` is off, so the third person who tries to sign up
in an hour gets no confirmation email. That is a launch blocker, not a scaling one, and the fix is a
custom SMTP provider in Supabase → Auth → SMTP (free tiers exist). Listed in
`docs/PRODUCTION-READINESS.md` under manual steps.
