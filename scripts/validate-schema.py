#!/usr/bin/env python3
"""Validate the migrations + seed against a throwaway local Postgres.

Supabase-only objects (auth.users, auth.uid(), storage.*) are shimmed so the
real migration files run unmodified. Nothing here touches the live project.

    .venv/bin/python scripts/validate-schema.py
"""
import pathlib
import sys

import pgserver
import psycopg2

ROOT = pathlib.Path(__file__).resolve().parent.parent
MIGRATIONS = sorted((ROOT / "supabase" / "migrations").glob("*.sql"))
SEED = ROOT / "supabase" / "seed.sql"
DATADIR = str(ROOT / ".pgdata")

SHIM = """
create schema if not exists auth;
create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  phone text,
  raw_user_meta_data jsonb default '{}'::jsonb
);
create or replace function auth.uid() returns uuid
language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
do $$ begin create role service_role; exception when duplicate_object then null; end $$;

create schema if not exists storage;
create table if not exists storage.buckets (
  id text primary key, name text not null, public boolean default false,
  file_size_limit bigint, allowed_mime_types text[]
);
create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets(id),
  name text, owner uuid, created_at timestamptz default now()
);
create or replace function storage.foldername(p_name text) returns text[]
language sql immutable as $$
  select (string_to_array(p_name, '/'))[1:greatest(array_length(string_to_array(p_name, '/'), 1) - 1, 0)]
$$;
alter table storage.objects enable row level security;
"""

results: list[tuple[bool, str]] = []


def check(ok: bool, label: str) -> None:
    results.append((ok, label))
    print(f"  {'✅' if ok else '❌'} {label}")


def main() -> int:
    server = pgserver.get_server(DATADIR, cleanup_mode=None)
    try:
        server.psql("create database khaka")
    except Exception:
        pass  # already exists

    conn = psycopg2.connect(server.get_uri("khaka"))
    conn.autocommit = True
    cur = conn.cursor()

    def apply(label: str, sql: str) -> bool:
        try:
            cur.execute(sql)
            return True
        except Exception as exc:  # noqa: BLE001
            print(f"\n❌ {label}\n{str(exc)[:3000]}\n")
            return False

    def value(sql: str):
        cur.execute(sql)
        row = cur.fetchone()
        return row[0] if row else None

    if not apply("shim", SHIM):
        return 1

    for f in MIGRATIONS:
        if not apply(f.name, f.read_text()):
            return 1
    print(f"applied {len(MIGRATIONS)} migrations ✅")

    if not apply("seed.sql", SEED.read_text()):
        return 1
    print("applied seed ✅\n")

    # ── structural checks ──────────────────────────────────────────────
    check(value("select count(*) from public.categories") == 42, "taxonomy: 42 categories seeded")
    check(value("select count(*) from public.designs where is_published") == 12, "catalogue: 12 published designs")
    check(value("select count(*) from public.order_status_transitions") == 30, "status machine: 30 legal transitions")
    check(value("""select count(*) from (select design_id from public.design_categories
                             group by design_id having count(*) >= 3) t""") == 12,
          "every design linked to >= 3 facets")
    check(value("select count(*) from public.designs where search_tsv @@ to_tsquery('simple','peacock')") == 1,
          "full-text search finds 'peacock'")
    check(value("select count(*) from public.designs where garment_type='lehenga' and is_published") == 1,
          "gallery filter by garment works")
    check(value("select count(*) from pg_tables where schemaname='public' and not rowsecurity") == 0,
          "RLS enabled on every public table")
    check(value("select count(*) from pg_policies where schemaname='public'") >= 40, "policies installed")
    check(value("select count(*) from storage.buckets") == 5, "5 storage buckets created")
    check(value("select public.next_design_code('brd')") .startswith("KM-BRD-"), "design code generator")

    # ── behaviour: a real order through the triggers ───────────────────
    print()
    if not apply("setup order", """
        insert into auth.users (email) values ('test@example.com');
        insert into public.orders (customer_id, artisan_id, total_paise, shipping_paise)
        select p.id, a.id, 100000, 5000
        from public.profiles p, public.artisans a
        where p.email = 'test@example.com' and a.slug = 'khaka-master';
        insert into public.order_events (order_id, status) select id, 'received' from public.orders;
    """):
        return 1

    check(value("select count(*) from public.profiles where email='test@example.com'") == 1,
          "auth user auto-creates a profile (signup trigger)")
    order_no = value("select order_no from public.orders limit 1")
    check(order_no.startswith("KM-") and order_no.endswith("-0001"), f"order number generated: {order_no}")

    def transition(to_status: str) -> bool:
        return apply(f"transition -> {to_status}",
                     f"update public.orders set status='{to_status}' where order_no='{order_no}'")

    check(transition("design_started"), "legal: received -> design_started")
    check(not transition("delivered"), "blocked: received -> delivered (jump)")

    for step in ("khaka_ready", "work_in_progress", "completed", "packed"):
        if not transition(step):
            check(False, f"legal: -> {step}")
            return 1
    check(True, "legal: walked design_started -> khaka_ready -> work_in_progress -> completed -> packed")

    check(not transition("shipped"), "blocked: shipped with ₹1,050 balance outstanding")

    if apply("capture full payment", f"""
        insert into public.payments (order_id, kind, amount_paise, status, idempotency_key)
        select id, 'balance', 105000, 'captured', 'test-key-1' from public.orders where order_no='{order_no}';
    """):
        check(value(f"select paid_paise from public.orders where order_no='{order_no}'") == 105000,
              "paid_paise recalculated from captured payments")
    check(transition("shipped"), "legal: shipped once balance is zero")

    check(not apply("duplicate idempotency key",
                    f"""insert into public.payments (order_id, kind, amount_paise, status, idempotency_key)
                        select id, 'extra', 100, 'captured', 'test-key-1' from public.orders where order_no='{order_no}'"""),
          "blocked: duplicate payment idempotency key")

    # ── quote response RPC ─────────────────────────────────────────────
    print()
    customer_id = value("select id from public.profiles where email='test@example.com'")
    artisan_id = value("select id from public.artisans limit 1")
    if apply("quote setup", f"""
        insert into public.custom_requests (customer_id, artisan_id, garment_type, quantity)
        values ('{customer_id}', '{artisan_id}', 'lehenga', 2);
        insert into public.quotes (request_id, artisan_id, amount_paise, advance_paise, status, valid_until)
        select id, '{artisan_id}', 250000, 125000, 'sent', current_date + 5
        from public.custom_requests limit 1;
    """):
        quote_id = value("select id from public.quotes limit 1")
        cur.execute(f"select set_config('request.jwt.claim.sub', '{customer_id}', false)")
        got = value(f"select public.respond_to_quote('{quote_id}', true)")
        check(got == "accepted", "customer accepts quote via RPC")
        check(value(f"select status::text from public.custom_requests limit 1") == "accepted",
              "request marked accepted alongside the quote")
        check(not apply("double accept", f"select public.respond_to_quote('{quote_id}', false)"),
              "blocked: responding to an already-accepted quote")

    print()
    failures = [label for ok, label in results if not ok]
    print(f"{len(results) - len(failures)}/{len(results)} checks passed " + ("✅" if not failures else "❌"))
    for f in failures:
        print(f"   failed: {f}")
    return 0 if not failures else 1


if __name__ == "__main__":
    sys.exit(main())
