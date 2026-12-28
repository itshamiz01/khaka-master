# M2 · Quotation builder — first increment

*Shipped 2026-12-28. Hardware: nothing added. Cost: ₹0.*

The enquiry form has been collecting requests since M1.5 and nothing downstream of it
existed: a request arrived, an admin opened WhatsApp, and the price was agreed in a
chat. This increment closes that loop **inside the product**, end to end, and proves
it at the database layer as well as in the UI.

---

## What a customer and the atelier can now do

```
customer submits a request
        │
        ▼
/admin/requests/[id]/quote  ──►  draft  (invisible to the customer)
        │                         │
        │                         ├─ press "Send to customer"
        │                         ▼
        │                       sent   ── retires any earlier live version
        ▼                         │
/orders  ◄── the customer sees the price, accepts or declines
                                  │
                                  ▼
                       accepted ──► "Create order" ──► order received
                                                        (KM-YYYY-NNNN)
```

| Step | Where | Who |
|---|---|---|
| Price the job | `/admin/requests/[id]/quote` | atelier |
| Send it | same page, or the row action in `/admin/quotes` | atelier |
| Answer it | `/orders`, section **Awaiting your answer** | customer |
| Turn it into an order | `/admin/quotes` (or the builder's history) | atelier |

---

## Decisions worth remembering

1. **Drafts are private.** `quotes.status = 'draft'` is never shown to a customer and
   `respond_to_quote` refuses anything that is not `sent`. A typo costs a press, not a
   phone call.
2. **One live price per request.** Sending v3 marks any still-`sent` version
   `superseded` with `superseded_by` pointing at v3. Nothing is deleted; the history is
   the audit trail.
3. **Version numbers are the database's job.** `unique (request_id, version)` already
   existed. The action allocates `max+1` and, on a `23505` from a simultaneous second
   admin, retries once with the next number rather than failing.
4. **The price is read from the row, never from the request.** `create_order_from_quote`
   takes a quote id and nothing else. A tampered form cannot set an order total.
5. **Order creation is atomic and idempotent.** One function (migration `0009`) locks the
   quote, checks `accepted`, refuses to run twice, writes the order + its first timeline
   event + the request's `converted` status in one transaction. A double click returns
   the same order id.
6. **Quotations live on the orders screen, not a sixth tab.** The five-tab customer shell
   was a deliberate choice; a price waiting on you is the first thing you see under
   "Everything we are making for you", which is where you would look for it anyway.
7. **Money arithmetic has one home.** `src/lib/quote.ts` — integer paise, no floats, with
   the atelier's timezone (Asia/Kolkata) deciding what "today" means for validity dates.

---

## Files

| File | Role |
|---|---|
| `src/lib/quote.ts` | pure totals, default advance, date suggestions, state mapping |
| `src/lib/__tests__/quote.test.ts` | 15 tests (money, clamping, leap year, IST midnight, expiry) |
| `supabase/migrations/0009_create_order_from_quote.sql` | the atomic, idempotent order transition |
| `src/app/actions.ts` | `saveQuote`, `sendQuote`, `respondToQuote`, `createOrderFromQuote` |
| `src/app/admin/requests/[id]/quote/page.tsx` | the brief, the form, the version history |
| `src/components/quote-builder.tsx` | live totals as the fee is typed |
| `src/components/quote-actions.tsx` | send / create-order row actions |
| `src/components/quote-response.tsx` | the customer's accept / decline card |
| `src/lib/queries.ts` | `listPendingQuotes`, `listQuotesForRequest` |

The database already had `respond_to_quote` (accept/decline, expiry, ownership) and
`next_order_no()`; this increment uses them rather than re-implementing them.

---

## Evidence

**Unit tests** — `npx vitest run` → **61 passed / 7 files** (15 new).

**Production build** — `rm -rf .next && npm run build`: compiled clean. Shared first-load
JS **103 kB** (unchanged), middleware **155 kB** (unchanged), new route
`/admin/requests/[id]/quote` **111 kB** first load.

**Guards, measured against a local `next start`:**
`/admin/requests/<uuid>/quote` → `307` → `/login?next=…` · `/admin/quotes` → `307`.

**Smoke** — `node scripts/smoke.mjs` → **8 of 10**; the two failures are `/api/health`
(503, this sandbox has no Supabase egress), as in every previous phase.

**Database probes** — run as real SQL against the live project, each inside a
transaction ending in `ROLLBACK`, so nothing was left behind.

*Probe 1 — the whole loop as the table owner:*

| Step | Result |
|---|---|
| `respond_to_quote(accept)` | `accepted` |
| `create_order_from_quote` | `KM-2026-0001 · total 128000 · advance 60000 · physical` (₹1,200 + ₹80 shipping) |
| request status | `converted` |
| second call | same order id returned, **1** order for that quote |
| timeline | 1 event |
| quote linked | `true` |

*Probe 2 — the same loop as `authenticated` under RLS and the real grants:*

| Step | Result |
|---|---|
| insert request + quotation as the signed-in user | 1 quote |
| customer read of pending quotations (`can_access_request`) | 1 row, ₹1,500 |
| `respond_to_quote(accept)` | `accepted` |
| `create_order_from_quote` | order created |
| customer's own `orders` read | 1 order · `KM-2026-0002` · total ₹1,550 |
| request status | `converted` |

That second probe is the important one: it means the policies, the `EXECUTE` grant and
the enum casts all work for a real signed-in customer, not just for the owner.

**Not measured:** the rendered screens (no browser here) — the builder, the accept card
and the history are verified by typecheck, build and the route guards, not by eye. Check
them on a phone at 360 px when convenient.

---

## Deliberately not in this increment

| Thing | Why not | Trigger to build |
|---|---|---|
| Line items on a quote | there is no `quote_items` table; the schema prices a quote as one amount + shipping + advance | when customers ask *why* the price is what it is, or when a quote mixes fabric, handwork and alterations |
| PDF / printable quotation | the customer answers in-app; a PDF is for people who forward prices on WhatsApp | first time a customer asks for a document |
| WhatsApp send | needs a template-approved WhatsApp Business account | when the atelier asks for it — the number is already on file |
| Payments / capture | mock payments by decision; Razorpay is M3 | M3 |
| Custom Design Studio | the next increment of M2 | now |
| CRM / customer profile | the increment after that | then |

## Next

**M2 continues with the Custom Design Studio** (customer-facing design composition on top
of the pattern catalogue), then the CRM customer profile. The money path this increment
built is what the studio's "save this design and get a price" action will call.
