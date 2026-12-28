#!/usr/bin/env python3
"""Apply a .sql file to the Khaka Master database as a single transaction.

Usage:
    DATABASE_URL='postgresql://...' python3 scripts/db-apply.py supabase/migrations/0001_foundation.sql

Why a single transaction: Supabase's transaction pooler hands each *transaction*
to one backend, so session settings such as `set check_function_bodies = false`
and DDL ordering behave predictably. On any error the whole file rolls back.
"""
import os
import pathlib
import sys

import psycopg2


def main() -> int:
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    path = pathlib.Path(sys.argv[1])
    dsn = os.environ.get("DATABASE_URL")
    if not dsn:
        print("DATABASE_URL is not set", file=sys.stderr)
        return 2
    sql = path.read_text()

    conn = psycopg2.connect(dsn, connect_timeout=15)
    conn.autocommit = False
    try:
        with conn.cursor() as cur:
            cur.execute(sql)
        conn.commit()
        print(f"OK  {path.name}")
        return 0
    except Exception as exc:  # noqa: BLE001 - surface the DB error verbatim
        conn.rollback()
        print(f"FAIL {path.name}: {exc}", file=sys.stderr)
        return 1
    finally:
        conn.close()


if __name__ == "__main__":
    raise SystemExit(main())
