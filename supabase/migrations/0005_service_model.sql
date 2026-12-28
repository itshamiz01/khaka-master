-- 0005_service_model.sql
-- Four order types: {digital, physical} × {fixed price, quotation}
-- plus secure, revocable digital delivery.
--
-- Why: a khaka is two products in one. The tracing is a file (delivered digitally,
-- often fixed price); the embroidery is labour (physical, almost always quoted).
-- The old schema assumed every order was physical and every price was a quote.

begin;

-- ── enums ──────────────────────────────────────────────────────────────────
do $$ begin create type public.service_kind as enum ('digital','physical');
exception when duplicate_object then null; end $$;

do $$ begin create type public.service_scope as enum ('digital','physical','both');
exception when duplicate_object then null; end $$;

do $$ begin create type public.pricing_mode as enum ('fixed','quote');
exception when duplicate_object then null; end $$;

do $$ begin create type public.complexity_level as enum ('simple','medium','intricate','bridal');
exception when duplicate_object then null; end $$;

do $$ begin create type public.delivery_method as enum ('digital','courier','pickup');
exception when duplicate_object then null; end $$;

-- ── designs: what can be sold from this page ───────────────────────────────
alter table public.designs
  add column if not exists service_scope    public.service_scope    not null default 'physical',
  add column if not exists pricing_mode     public.pricing_mode     not null default 'quote',
  add column if not exists fixed_price_paise bigint check (fixed_price_paise >= 0),
  add column if not exists complexity       public.complexity_level not null default 'medium',
  add column if not exists file_formats     text[]                  not null default '{}',
  add column if not exists is_available     boolean                 not null default true;

-- A fixed price must exist when pricing_mode = 'fixed', and must not linger when it doesn't.
alter table public.designs drop constraint if exists designs_price_mode_check;
alter table public.designs add constraint designs_price_mode_check check (
  (pricing_mode = 'fixed' and fixed_price_paise is not null)
  or (pricing_mode = 'quote' and fixed_price_paise is null)
);

create index if not exists designs_service_scope_idx on public.designs (service_scope) where deleted_at is null;
create index if not exists designs_pricing_mode_idx  on public.designs (pricing_mode)  where deleted_at is null;

-- ── requests: which path the customer took ─────────────────────────────────
alter table public.custom_requests
  add column if not exists service_kind  public.service_kind,
  add column if not exists complexity    public.complexity_level,
  add column if not exists delivery_pref public.delivery_method,
  add column if not exists file_format   text,
  add column if not exists is_draft      boolean not null default false;

create index if not exists custom_requests_draft_idx
  on public.custom_requests (customer_id) where is_draft and deleted_at is null;

-- ── orders: digital orders must not be forced through shipping ─────────────
alter table public.orders
  add column if not exists service_kind    public.service_kind    not null default 'physical',
  add column if not exists delivery_method public.delivery_method not null default 'courier';

-- ── digital deliveries ─────────────────────────────────────────────────────
-- A paid file is never a permanent public URL: each delivery gets an unguessable
-- token, an expiry and a download ceiling, and can be revoked.
create table if not exists public.digital_deliveries (
  id             uuid primary key default gen_random_uuid(),
  order_id       uuid not null references public.orders(id) on delete cascade,
  artisan_id     uuid not null references public.artisans(id) on delete restrict,
  file_path      text not null,
  file_name      text not null,
  file_format    text,
  version        int  not null default 1 check (version > 0),
  size_bytes     bigint check (size_bytes is null or size_bytes >= 0),
  token          uuid not null default gen_random_uuid() unique,
  expires_at     timestamptz,
  max_downloads  int  not null default 5 check (max_downloads > 0),
  download_count int  not null default 0 check (download_count >= 0),
  revoked_at     timestamptz,
  delivered_at   timestamptz not null default now(),
  created_by     uuid references public.profiles(id) on delete set null,
  created_at     timestamptz not null default now(),
  unique (order_id, version)
);

create index if not exists digital_deliveries_order_idx on public.digital_deliveries (order_id);

alter table public.digital_deliveries enable row level security;

drop policy if exists digital_deliveries_customer_read on public.digital_deliveries;
create policy digital_deliveries_customer_read on public.digital_deliveries
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = digital_deliveries.order_id and o.customer_id = auth.uid()
    )
  );

drop policy if exists digital_deliveries_admin_all on public.digital_deliveries;
create policy digital_deliveries_admin_all on public.digital_deliveries
  for all using (public.is_admin()) with check (public.is_admin());

-- ── RPC: issue a delivery (admin only) ─────────────────────────────────────
create or replace function public.issue_digital_delivery(
  p_order_id      uuid,
  p_file_path     text,
  p_file_name     text,
  p_file_format   text default null,
  p_expires_days  int  default 30,
  p_max_downloads int  default 5
) returns public.digital_deliveries
language plpgsql security definer set search_path = public as $$
declare
  v_order  public.orders;
  v_next   int;
  v_row    public.digital_deliveries;
begin
  if not public.is_admin() then
    raise exception 'only an admin can issue a digital delivery' using errcode = '42501';
  end if;

  select * into v_order from public.orders where id = p_order_id;
  if not found then
    raise exception 'order % not found', p_order_id using errcode = 'P0002';
  end if;

  select coalesce(max(version), 0) + 1 into v_next
    from public.digital_deliveries where order_id = p_order_id;

  insert into public.digital_deliveries
    (order_id, artisan_id, file_path, file_name, file_format, version,
     token, expires_at, max_downloads, created_by)
  values
    (p_order_id, v_order.artisan_id, p_file_path, p_file_name, p_file_format, v_next,
     gen_random_uuid(),
     case when p_expires_days is null then null else now() + make_interval(days => p_expires_days) end,
     p_max_downloads, auth.uid())
  returning * into v_row;

  insert into public.order_events (order_id, status, note, created_by)
  values (p_order_id, v_order.status, 'Digital file issued (v' || v_next || ')', auth.uid());

  return v_row;
end $$;

-- ── RPC: redeem a download token ───────────────────────────────────────────
-- The token is the secret. Only the order's own customer (or an admin) can spend it.
create or replace function public.redeem_digital_download(p_token uuid)
returns table (file_path text, file_name text, file_format text, version int)
language plpgsql security definer set search_path = public as $$
declare
  v_row public.digital_deliveries;
begin
  select * into v_row from public.digital_deliveries where token = p_token for update;

  if not found then
    raise exception 'unknown download link' using errcode = 'P0002';
  end if;
  if v_row.revoked_at is not null then
    raise exception 'this download has been revoked' using errcode = 'P0001';
  end if;
  if v_row.expires_at is not null and v_row.expires_at < now() then
    raise exception 'this download link has expired' using errcode = 'P0001';
  end if;
  if v_row.download_count >= v_row.max_downloads then
    raise exception 'download limit reached' using errcode = 'P0001';
  end if;
  if not (public.is_admin() or exists (
      select 1 from public.orders o
      where o.id = v_row.order_id and o.customer_id = auth.uid())) then
    raise exception 'not your file' using errcode = '42501';
  end if;

  update public.digital_deliveries
     set download_count = download_count + 1
   where id = v_row.id;

  return query select v_row.file_path, v_row.file_name, v_row.file_format, v_row.version;
end $$;

revoke all on function public.issue_digital_delivery(uuid, text, text, text, int, int) from public;
revoke all on function public.redeem_digital_download(uuid) from public;
grant execute on function public.issue_digital_delivery(uuid, text, text, text, int, int) to authenticated;
grant execute on function public.redeem_digital_download(uuid) to authenticated;

-- ── backfill: classify the seeded catalogue ────────────────────────────────
-- Digital khaka = the file is the product, priced per design.
-- Physical embroidery = labour, priced after the fabric is seen.
update public.designs
   set service_scope = 'both',     pricing_mode = 'fixed', fixed_price_paise = 120000,
       complexity = 'medium',      file_formats = '{pdf,jpg}'
 where code = 'KM-SAR-1004';

update public.designs
   set service_scope = 'digital',  pricing_mode = 'fixed', fixed_price_paise = 49900,
       complexity = 'simple',      file_formats = '{pdf,png}'
 where code = 'KM-SUT-1009';

update public.designs
   set service_scope = 'both',     pricing_mode = 'fixed', fixed_price_paise = 90000,
       complexity = 'medium',      file_formats = '{pdf,jpg}'
 where code = 'KM-DUP-1008';

update public.designs
   set service_scope = 'both',     pricing_mode = 'fixed', fixed_price_paise = 60000,
       complexity = 'simple',      file_formats = '{pdf}'
 where code = 'KM-KUR-1010';

update public.designs
   set service_scope = 'both',     pricing_mode = 'quote',  complexity = 'bridal'
 where code in ('KM-BRD-1001', 'KM-BRD-1002');

update public.designs
   set service_scope = 'physical', pricing_mode = 'quote',  complexity = 'intricate'
 where code in ('KM-SAR-1003', 'KM-BLO-1005', 'KM-SHR-1007', 'KM-FAN-1011', 'KM-BOU-1012');

update public.designs
   set service_scope = 'both',     pricing_mode = 'quote',  complexity = 'medium'
 where code = 'KM-BLO-1006';

commit;
