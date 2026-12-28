-- 0001_foundation.sql
-- Khaka Master — extensions, enums, helpers, identity, catalogue.
-- Frozen decisions enforced: money in paise (D1), artisan_id everywhere (D2), soft deletes (D4).
--
-- Order matters: every function is defined AFTER the tables it reads, so this
-- file applies correctly whether or not the runner preserves session settings.

set check_function_bodies = false;

-- pg_trgm powers fuzzy/typo search. Supabase ships it; minimal local Postgres
-- builds may not, so its absence must not fail the whole migration.
do $$ begin
  begin
    create extension if not exists pg_trgm;
  exception when others then
    raise notice 'pg_trgm unavailable - fuzzy search index will be skipped';
  end;
end $$;

-- ─────────────────────────────── enums ───────────────────────────────
do $$ begin create type public.user_role as enum ('customer','artisan','staff','admin'); exception when duplicate_object then null; end $$;
do $$ begin create type public.category_kind as enum ('garment','motif','placement','work','occasion'); exception when duplicate_object then null; end $$;
do $$ begin create type public.media_kind as enum ('photo','video','sketch'); exception when duplicate_object then null; end $$;
do $$ begin create type public.request_media_kind as enum ('reference','sketch','screenshot','measurement'); exception when duplicate_object then null; end $$;
do $$ begin create type public.request_status as enum ('draft','submitted','quoted','accepted','rejected','expired','converted'); exception when duplicate_object then null; end $$;
do $$ begin create type public.quote_status as enum ('draft','sent','accepted','rejected','expired','superseded'); exception when duplicate_object then null; end $$;
do $$ begin create type public.order_status as enum ('received','design_started','khaka_ready','work_in_progress','completed','packed','shipped','delivered','on_hold','revision_requested','cancelled','returned'); exception when duplicate_object then null; end $$;
do $$ begin create type public.payment_kind as enum ('advance','balance','extra'); exception when duplicate_object then null; end $$;
do $$ begin create type public.payment_status as enum ('created','authorized','captured','failed','refunded'); exception when duplicate_object then null; end $$;
do $$ begin create type public.message_kind as enum ('text','image','voice','pdf'); exception when duplicate_object then null; end $$;
do $$ begin create type public.notification_kind as enum ('request_received','quote_ready','order_update','payment_due','payment_received','review_request','new_message','system'); exception when duplicate_object then null; end $$;
do $$ begin create type public.appointment_kind as enum ('callback','call','video'); exception when duplicate_object then null; end $$;
do $$ begin create type public.coupon_kind as enum ('percent','flat'); exception when duplicate_object then null; end $$;
do $$ begin create type public.referral_status as enum ('pending','qualified','rewarded'); exception when duplicate_object then null; end $$;

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

-- ──────────────────────────── identity ───────────────────────────────
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  phone         text,
  full_name     text,
  email         text,
  role          public.user_role not null default 'customer',
  locale        text not null default 'en',
  avatar_path   text,
  referral_code text unique default (upper(substr(md5(random()::text), 1, 6))),
  referred_by   uuid references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz
);

-- auto-create a profile for every new auth user
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email,''), '@', 1)),
    nullif(new.raw_user_meta_data->>'phone','')
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create table if not exists public.artisans (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique,
  display_name     text not null,
  owner_user_id    uuid references auth.users(id) on delete set null,
  phone            text,
  whatsapp         text,
  email            text,
  city             text,
  state            text,
  about            text,
  logo_path        text,
  cover_path       text,
  advance_percent  int  not null default 50 check (advance_percent between 0 and 100),
  rating_avg       numeric(3,2) not null default 0,
  rating_count     int not null default 0,
  is_active        boolean not null default true,
  accepting_orders boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create unique index if not exists uq_artisans_owner on public.artisans(owner_user_id)
  where owner_user_id is not null;
create trigger trg_artisans_touch before update on public.artisans
  for each row execute function public.touch_updated_at();

-- SECURITY DEFINER so policy checks don't recurse into RLS on profiles.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin','staff'));
$$;

create or replace function public.current_artisan_id() returns uuid
language sql stable security definer set search_path = public as $$
  select a.id from public.artisans a where a.owner_user_id = auth.uid() and a.is_active limit 1;
$$;

-- role can only be changed by an admin, never by the user themselves
create or replace function public.guard_profile_privileges() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.role is distinct from old.role) and not public.is_admin() then
    raise exception 'role changes require admin';
  end if;
  return new;
end $$;

create trigger trg_profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();
create trigger trg_profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_privileges();

-- ──────────────────────────── numbering ──────────────────────────────
create sequence if not exists public.design_code_seq start 1001;
create or replace function public.next_design_code(p_prefix text default 'GEN') returns text
language sql volatile as $$
  select 'KM-' || upper(coalesce(nullif(p_prefix,''),'GEN')) || '-' || lpad(nextval('public.design_code_seq')::text, 4, '0');
$$;

create sequence if not exists public.order_no_seq start 1;
create or replace function public.next_order_no() returns text
language sql volatile as $$
  select 'KM-' || to_char(now(),'YYYY') || '-' || lpad(nextval('public.order_no_seq')::text, 4, '0');
$$;

-- ────────────────────────── addresses / B2B ──────────────────────────
create table if not exists public.addresses (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  label      text,
  full_name  text not null,
  phone      text not null,
  line1      text not null,
  line2      text,
  city       text not null,
  state      text not null,
  pincode    text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists ix_addresses_user on public.addresses(user_id) where deleted_at is null;
create trigger trg_addresses_touch before update on public.addresses
  for each row execute function public.touch_updated_at();

create table if not exists public.boutiques (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  business_name text not null,
  gstin         text,
  city          text,
  verified_at   timestamptz,
  created_at    timestamptz not null default now()
);

-- ──────────────────────────── catalogue ──────────────────────────────
create table if not exists public.categories (
  id        uuid primary key default gen_random_uuid(),
  slug      text not null,
  kind      public.category_kind not null,
  name_en   text not null,
  name_hi   text,
  sort      int not null default 0,
  is_active boolean not null default true,
  unique (kind, slug)
);

create table if not exists public.designs (
  id             uuid primary key default gen_random_uuid(),
  artisan_id     uuid not null references public.artisans(id) on delete restrict,
  code           text not null unique,
  title          text not null,
  slug           text unique,
  description    text,
  garment_type   text,
  motif_style    text,
  placement      text,
  work_type      text,
  size_inches    numeric(5,2) check (size_inches > 0),
  width_in       numeric(5,2),
  height_in      numeric(5,2),
  lead_time_days int check (lead_time_days > 0),
  price_min_paise bigint not null default 0 check (price_min_paise >= 0),
  price_max_paise bigint check (price_max_paise is null or price_max_paise >= price_min_paise),
  is_premium     boolean not null default false,
  is_trending    boolean not null default false,
  is_published   boolean not null default false,
  view_count     int not null default 0,
  like_count     int not null default 0,
  published_at   timestamptz,
  search_tsv     tsvector generated always as (
                   to_tsvector('simple',
                     coalesce(title,'') || ' ' || coalesce(description,'') || ' ' ||
                     coalesce(code,'') || ' ' || coalesce(garment_type,'') || ' ' ||
                     coalesce(motif_style,'') || ' ' || coalesce(placement,'') || ' ' ||
                     coalesce(work_type,''))) stored,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz
);
create index if not exists ix_designs_published on public.designs(published_at desc)
  where is_published and deleted_at is null;
create index if not exists ix_designs_artisan on public.designs(artisan_id) where deleted_at is null;
create index if not exists ix_designs_facets on public.designs(garment_type, motif_style, placement, work_type);
create index if not exists ix_designs_tsv on public.designs using gin(search_tsv);
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_trgm') then
    execute 'create index if not exists ix_designs_title_trgm on public.designs using gin(title gin_trgm_ops)';
  end if;
end $$;
create trigger trg_designs_touch before update on public.designs
  for each row execute function public.touch_updated_at();

create table if not exists public.design_media (
  id             uuid primary key default gen_random_uuid(),
  design_id      uuid not null references public.designs(id) on delete cascade,
  kind           public.media_kind not null default 'photo',
  storage_path   text not null,
  poster_path    text,
  width          int,
  height         int,
  dominant_color text,
  alt_text       text,
  sort           int not null default 0,
  is_cover       boolean not null default false,
  created_at     timestamptz not null default now()
);
create index if not exists ix_design_media_design on public.design_media(design_id, sort);
create unique index if not exists uq_design_cover on public.design_media(design_id) where is_cover;

create table if not exists public.design_categories (
  design_id   uuid not null references public.designs(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  primary key (design_id, category_id)
);
create index if not exists ix_design_categories_cat on public.design_categories(category_id);

create table if not exists public.favorites (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  design_id  uuid not null references public.designs(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, design_id)
);
