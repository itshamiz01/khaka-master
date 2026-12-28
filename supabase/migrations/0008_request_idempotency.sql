-- 0008 — request idempotency (item 25)
--
-- Why: on a slow connection a visitor can tap "Send request" twice before the
-- first call returns, and the atelier receives the same brief twice. A second
-- copy is not harmless — it costs a human the time to notice and merge it.
--
-- Shape of the fix: the browser mints one key per form session and reuses it for
-- retries of *that* submission. The unique index makes the database the arbiter,
-- so two concurrent inserts cannot both win, and the server can answer a replay
-- with the row that already exists.
--
-- Uniqueness is scoped to the customer: one person's key can never collide with
-- another's, and nobody can probe for someone else's key by guessing.
--
-- `payments.idempotency_key` (0002, decision D8) already carries the same idea
-- for money and is NOT NULL UNIQUE — untouched here.

alter table public.custom_requests
  add column if not exists idempotency_key text;

comment on column public.custom_requests.idempotency_key is
  'Client-supplied key for one submission attempt; makes a double-tap a single request. Nullable for rows created before this column existed.';

create unique index if not exists custom_requests_idempotency_key_idx
  on public.custom_requests (customer_id, idempotency_key)
  where idempotency_key is not null;
