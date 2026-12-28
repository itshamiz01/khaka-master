#!/usr/bin/env python3
"""Prove the restore procedure actually works — do not just claim it does.

Two modes:

  local   Build a throwaway Postgres from the repo's migrations + seed, dump it
          with pg_dump -Fc, restore into a second database, and compare every
          table's row count plus a content checksum. Proves the *procedure* and
          the dump format; runs with no credentials.

  url     Same dump/restore cycle against $DATABASE_URL (the live project, or a
          staging clone). Use this for the drill that matters — it restores real
          rows. Never point it at production for the "restore into" step: use
          khaka_restore_drill as the target database.

      .venv/bin/python scripts/restore-drill.py local
      DATABASE_URL=postgres://... .venv/bin/python scripts/restore-drill.py url

Exit code 0 means a dump was taken, restored, and verified row-for-row.
"""
from __future__ import annotations

import hashlib
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
BIN = ROOT / ".venv" / "lib" / "python3.11" / "site-packages" / "pgserver" / "pginstall" / "bin"
MIGRATIONS = sorted((ROOT / "supabase" / "migrations").glob("*.sql"))
SEED_FILES = [ROOT / "supabase" / "seed.sql", ROOT / "supabase" / "seed_patterns.sql"]

# Same shim as validate-schema.py: Supabase-only objects the migrations expect.
SHIM = """
create schema if not exists auth;
create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text, phone text, raw_user_meta_data jsonb default '{}'::jsonb
);
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
do $$ begin create role service_role; exception when duplicate_object then null; end $$;
create schema if not exists storage;
create table if not exists storage.buckets (
  id text primary key, name text not null, public boolean default false,
  file_size_limit bigint, allowed_mime_types text[]);
create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id),
  name text, owner uuid, created_at timestamptz default now());
create or replace function storage.foldername(p_name text) returns text[] language sql immutable as $$
  select (string_to_array(p_name, '/'))[1:greatest(array_length(string_to_array(p_name, '/'), 1) - 1, 0)] $$;
alter table storage.objects enable row level security;
"""


def tool(name: str) -> str:
    for candidate in (BIN / name, pathlib.Path(shutil.which(name) or "")):
        if candidate and pathlib.Path(candidate).exists():
            return str(candidate)
    raise SystemExit(f"{name} not found (install postgresql-client)")


def fingerprint(conn) -> dict[str, tuple[int, str]]:
    """Row count + content hash per public table, so a restore is proven equal."""
    cur = conn.cursor()
    cur.execute("""select table_name from information_schema.tables
                   where table_schema = 'public' and table_type = 'BASE TABLE'
                   order by table_name""")
    tables = [row[0] for row in cur.fetchall()]
    out: dict[str, tuple[int, str]] = {}
    for table in tables:
        cur.execute(f'select count(*) from public."{table}"')
        count = cur.fetchone()[0]
        # Untargeted aggregate over the whole row as json — stable and order-free.
        cur.execute(
            f"""select coalesce(md5(string_agg(h, '' order by h)), '') from (
                  select md5(t::text) as h from public."{table}" t) s"""
        )
        out[table] = (count, cur.fetchone()[0])
    return out


def main() -> int:
    mode = sys.argv[1] if len(sys.argv) > 1 else "local"
    if mode not in {"local", "url"}:
        raise SystemExit("usage: restore-drill.py [local|url]")

    import psycopg2  # noqa: PLC0415

    tmp = pathlib.Path(tempfile.mkdtemp(prefix="khaka-restore-"))
    dump_file = tmp / "khaka.dump"

    if mode == "local":
        import pgserver  # noqa: PLC0415

        datadir = str(ROOT / ".pgdata-drill")
        server = pgserver.get_server(datadir, cleanup_mode=None)
        for name in ("khaka_src", "khaka_restored"):
            try:
                server.psql(f"drop database if exists {name}")
            except Exception:  # noqa: BLE001
                pass
            server.psql(f"create database {name}")

        src_uri = server.get_uri("khaka_src")
        dst_uri = server.get_uri("khaka_restored")

        conn = psycopg2.connect(src_uri)
        conn.autocommit = True
        cur = conn.cursor()
        print(f"building source database from {len(MIGRATIONS)} migrations…")
        cur.execute(SHIM)
        for migration in MIGRATIONS:
            cur.execute(migration.read_text())
        for seed in SEED_FILES:
            if seed.exists():
                cur.execute(seed.read_text())
        cur.close()
        conn.close()
        src_label = "local source (migrations + seed)"
    else:
        src_uri = os.environ.get("DATABASE_URL")
        if not src_uri:
            raise SystemExit("DATABASE_URL is not set")
        dst_uri = os.environ.get("RESTORE_DATABASE_URL")
        if not dst_uri:
            raise SystemExit("RESTORE_DATABASE_URL is not set (an empty database to restore into)")
        src_label = "live project"

    print(f"pg_dump -Fc from {src_label}…")
    subprocess.run(
        [tool("pg_dump"), "--format=custom", "--no-owner", "--no-privileges",
         f"--file={dump_file}", src_uri],
        check=True,
    )
    size = dump_file.stat().st_size
    digest = hashlib.sha256(dump_file.read_bytes()).hexdigest()
    print(f"dump written: {dump_file.name} · {size:,} bytes · sha256 {digest[:16]}…")

    print("pg_restore into the target database…")
    subprocess.run(
        [tool("pg_restore"), "--clean", "--if-exists", "--no-owner", "--no-privileges",
         "--dbname", dst_uri, str(dump_file)],
        check=True,
    )

    src_conn = psycopg2.connect(src_uri)
    dst_conn = psycopg2.connect(dst_uri)
    before = fingerprint(src_conn)
    after = fingerprint(dst_conn)

    print(f"\ncomparing {len(before)} tables…")
    failures = 0
    for table, expected in before.items():
        actual = after.get(table)
        ok = actual == expected
        if not ok:
            failures += 1
            print(f"  ❌ {table}: expected {expected}, got {actual}")
    rows = sum(count for count, _ in before.values())
    print(f"  ✅ {len(before) - failures}/{len(before)} tables identical · {rows:,} rows verified")

    shutil.rmtree(tmp, ignore_errors=True)
    if failures:
        print("\nRESTORE DRILL FAILED")
        return 1
    print("\nRESTORE DRILL PASSED — dump taken, restored, and verified row-for-row")
    return 0


if __name__ == "__main__":
    sys.exit(main())
