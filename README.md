# Khaka Master

**Custom Khaka & Hand Embroidery Designs, Delivered Nationwide.**

A single-vendor ordering platform for a khaka/zari hand-embroidery artisan — design gallery, custom design requests, quotations, order tracking, and payments — built so it can open up to multiple artisans later without a rewrite.

## Status

**Database provisioned and verified.** Postgres (Supabase, Mumbai) is live with 27 tables, RLS on every
table, a seeded 42-category taxonomy, 12 demo designs and the order status machine — validated by
`scripts/validate-schema.py` (22 behavioural checks, green).

The Next.js application is **not built yet** — that is milestone M1.

## Documents

| File | What it covers |
|---|---|
| [`docs/PLAN.md`](docs/PLAN.md) | Product scope, architecture, data model, milestones M1–M6, frozen decisions |
| [`docs/WORKING-AGREEMENT.md`](docs/WORKING-AGREEMENT.md) | How feature prompts are reviewed, and the Definition of Done |

## Repository layout

```
supabase/migrations/   numbered SQL — schema, RLS, storage (applied to the live DB)
supabase/seed.sql      reference + demo data (idempotent)
scripts/               validate-schema.py (local Postgres harness), db-apply.py
docs/                  plan + working agreement
```

## Verify the schema yourself

```bash
python3 -m venv .venv && .venv/bin/pip install pgserver psycopg2-binary
.venv/bin/python scripts/validate-schema.py
```

Spins up a throwaway local Postgres, applies every migration and the seed, then asserts 22 behaviours —
illegal status jumps, the shipping balance gate, payment idempotency, quote acceptance. No cloud access needed.

## The one-line strategy

Build for one artisan, architect for many. Every order carries an `artisan_id`; only one artisan exists today, so every order lands on his desk.

## License

MIT — see [LICENSE](LICENSE).
