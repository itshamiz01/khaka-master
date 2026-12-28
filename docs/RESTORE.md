# Backups and restore — runbook

_Phase A, item 26. Status: **procedure proven locally**, live nightly job armed,
live restore drill pending your secrets._

## What exists

| Piece | Where | What it does |
| --- | --- | --- |
| Nightly dump | `.github/workflows/backup.yml` | `pg_dump -Fc` at 01:00 IST, verifies the dump can be listed, uploads it as a 90-day artifact |
| Restore drill | `.github/workflows/restore-drill.yml` | Manual: dump → restore into a **separate** database → compare every table's row count and content hash |
| Drill script | `scripts/restore-drill.py` | The comparison itself. `local` mode needs no credentials; `url` mode uses `DATABASE_URL` |
| Proof | this file, last section | Output of a real run |

**RPO** (how much data you can lose): up to 24 hours — whatever happened since the
last 01:00 IST dump.
**RTO** (how long a restore takes): the drill measured ~1 second for 148 rows and a
137 KB dump. For a real catalogue with original photography in Storage, expect a few
minutes dominated by object transfer, not the database.

**Storage buckets are not in the database.** `pg_dump` copies rows; the actual image
bytes live in Supabase Storage. Supabase keeps those durable, but if you ever need a
full disaster recovery, object listing + re-upload is a separate exercise. Noted here
so nobody discovers it during an incident.

## What you must do (once)

1. **Add two repository secrets** — Settings → Secrets and variables → Actions:
   - `DATABASE_URL`: the Supavisor **session pooler** string for the project, with the
     database password. Supabase dashboard → Project Settings → Database → Connection
     string → "Session pooler".
   - `RESTORE_DATABASE_URL`: an empty database for drills. Cheapest safe option is a
     second Supabase project (free tier) used only for restores. **Never** point this
     at production; the workflow refuses if it matches `DATABASE_URL`.
2. Run **Actions → Nightly database backup → Run workflow** once by hand to confirm
   the dump succeeds with your string.
3. Run **Actions → Restore drill → Run workflow → source: production** once. Record the
   output in this file. That is the "one restore proven against live data" step.

## Restoring for real, if the worst happens

```bash
# 1. Take a fresh dump of the broken database first — never destroy evidence.
pg_dump --format=custom --file=broken.dump "$DATABASE_URL"

# 2. List what is in the backup you intend to restore.
pg_restore --list khaka-YYYYMMDDTHHMMSSZ.dump | head -40

# 3. Restore into a NEW database (not over the broken one).
pg_restore --clean --if-exists --no-owner --no-privileges \
  --dbname "$RESTORE_DATABASE_URL" khaka-YYYYMMDDTHHMMSSZ.dump

# 4. Verify before cutting over.
python3 scripts/restore-drill.py url   # DATABASE_URL=<backup copy>, RESTORE_DATABASE_URL=<secondary>

# 5. Point the app at the restored database:
#    Supabase dashboard → Settings → Database → rotate/copy the connection string →
#    Vercel → Environment Variables → NEXT_PUBLIC_SUPABASE_URL / anon key → redeploy.
```

Point 5 matters: the app talks to Supabase through its REST/auth endpoints, so a
restore into a different Supabase project means new URL + keys, not just a database
switch. Put that in the incident notes before you need it.

## Proof — local drill, 2026-12-28

```
building source database from 7 migrations…
pg_dump -Fc from local source (migrations + seed)…
dump written: khaka.dump · 137,713 bytes · sha256 004be367def68745…
pg_restore into the target database…

comparing 29 tables…
  ✅ 29/29 tables identical · 148 rows verified

RESTORE DRILL PASSED — dump taken, restored, and verified row-for-row
```

This proves the dump format, the restore command, and the comparison logic against the
real schema and seed. It does not yet prove restore of *live* data — that needs the
secrets above and one manual run of `restore-drill.yml`.

## Upgrading later

Supabase Pro ($25/mo) adds daily automated backups with 7-day retention plus
point-in-time recovery windows. When the first paying order lands, switch to Pro and
keep this workflow as a second, independent copy at a different provider — two
backups that fail independently are worth more than one that is merely paid for.
