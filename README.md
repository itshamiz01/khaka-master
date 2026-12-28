# Khaka Master

**Custom Khaka & Hand Embroidery Designs, Delivered Nationwide.**

A single-vendor ordering platform for a khaka/zari hand-embroidery artisan — design gallery, custom design requests, quotations, order tracking, and payments — built so it can open up to multiple artisans later without a rewrite.

## Pattern showcase

Product pages list the individual patterns used in the design (stored as non-cover
`design_media` rows with `label` / `reference` / `note` / `sort`). The admin form has a
dedicated "Individual patterns" area: multi-upload, name, reference, description,
reorder, remove. Designs with no pattern rows hide the section rather than inventing
imagery — 15 of the 18 seeded designs are still waiting on real pattern crops.

Status

**Live URL:** <https://khaka-master.vercel.app> — this build reads the live database.
(The in-sandbox dev preview can't reach Supabase and shows a "Preview data" banner instead.)

**M1 shipped.** Postgres (Supabase, Mumbai) is live with 27 tables, RLS everywhere, a 43-category
taxonomy and **18 designs** — including a khaka work type (the tracing itself, sold as a digital file)
and finished zari/zardozi work; `scripts/validate-schema.py` runs 22 behavioural checks against it.
The Next.js storefront and admin console are running: gallery with search and filters, design detail
pages, email auth, custom request form with uploads, and admin design management.

The catalogue understands **four order types** (digital or physical × fixed price or quotation), and
the admin console is a real dashboard (sidebar, KPIs, revenue chart, customer insights, orders,
quotations, customers).

Catalogue photography is still placeholder: the six original photos plus a second batch of six
(three khaka tracing sheets, three finished handwork shots) were generated to match the Bareilly
khaka school — cream tracing paper, blue-ink floral outlines, dense gold zari. They must be replaced
with the artisan's own photographs before launch; the admin design editor uploads and replaces covers
without a deploy.

Next: **M2** — quote builder, measurements, annotation tool, CRM timeline.

## Run locally

```bash
cp .env.example .env.local   # fill in Supabase URL + anon key (+ service role for admin tasks)
npm install
npm run dev                  # http://localhost:3000
```

Admin console lives at `/admin`. On a fresh project, create the first admin user and claim the artisan
row (see `docs/PLAN.md` §8).

## Documents

| File | What it covers |
|---|---|
| [`docs/PLAN.md`](docs/PLAN.md) | Product scope, architecture, data model, milestones M1–M6, frozen decisions |
| [`docs/WORKING-AGREEMENT.md`](docs/WORKING-AGREEMENT.md) | How feature prompts are reviewed, and the Definition of Done |
| [`docs/PROMPT-REVIEW.md`](docs/PROMPT-REVIEW.md) | Verdict on the "master prompt": what was accepted, rebuilt or refused, and where each feature lands |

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
