-- 0014 — the studio's services and its rate card
--
-- Two things were missing from the app: what the studio actually sells besides
-- ready-made designs, and a place for prices that the atelier controls without a
-- deploy.
--
-- Model A (ready-made designs, /designs) keeps its own pricing: one price per
-- design for the complete khaka set. Model B (custom services, /services and
-- /calculator) prices per piece from `rate_card`, then confirms in writing.
-- The two never share a price field.

create table if not exists public.services (
  id                   uuid primary key default gen_random_uuid(),
  slug                 text not null unique,
  name_en              text not null,
  name_hi              text,
  category_en          text not null,
  category_hi          text,
  tagline_en           text,
  description_en       text,
  description_hi       text,
  image_path           text,
  starting_price_paise bigint,
  sort                 int not null default 0,
  is_published         boolean not null default true,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create table if not exists public.service_features (
  id          uuid primary key default gen_random_uuid(),
  service_id  uuid not null references public.services(id) on delete cascade,
  label_en    text not null,
  label_hi    text,
  note        text,
  sort        int not null default 0,
  -- A measurable specification rather than a capability. Hidden from customers
  -- until `verified_at` is set: no inherited claims from another studio's site.
  is_claim    boolean not null default false,
  verified_at timestamptz,
  created_at  timestamptz not null default now()
);

create index if not exists ix_features_service on public.service_features(service_id, sort);

create table if not exists public.rate_card (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null check (kind in ('garment', 'paper', 'pinning', 'artwork')),
  code          text not null,
  label_en      text not null,
  label_hi      text,
  description_en text,
  price_paise   bigint not null default 0,
  min_paise     bigint,
  max_paise     bigint,
  sort          int not null default 0,
  is_active     boolean not null default true,
  -- Seeded from the reference list, not yet approved by the atelier.
  needs_review  boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (kind, code)
);

create index if not exists ix_rate_card_kind on public.rate_card(kind, sort);

-- Enquiries are the same pipeline as design requests: request → quotation → order.
-- These columns carry what the calculator asked, so an enquiry arrives complete.
alter table public.custom_requests
  add column if not exists paper_grade      text,
  add column if not exists pinning          text,
  add column if not exists custom_artwork   boolean not null default false,
  add column if not exists per_piece_paise  bigint,
  add column if not exists estimate_paise   bigint,
  add column if not exists service_slug     text,
  add column if not exists contact_name     text,
  add column if not exists contact_phone    text,
  add column if not exists contact_email    text;

-- ── access ──────────────────────────────────────────────────────────────────
alter table public.services         enable row level security;
alter table public.service_features enable row level security;
alter table public.rate_card        enable row level security;

drop policy if exists services_public_read on public.services;
create policy services_public_read on public.services for select
  using (is_published or public.is_admin());

drop policy if exists services_admin_write on public.services;
create policy services_admin_write on public.services for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists features_public_read on public.service_features;
create policy features_public_read on public.service_features for select
  using (
    exists (
      select 1 from public.services s
      where s.id = service_features.service_id
        and (s.is_published or public.is_admin())
    )
  );

drop policy if exists features_admin_write on public.service_features;
create policy features_admin_write on public.service_features for all
  using (public.is_admin()) with check (public.is_admin());

-- Prices are public reading (the calculator needs them) and admin writing.
drop policy if exists rate_card_public_read on public.rate_card;
create policy rate_card_public_read on public.rate_card for select
  using (is_active or public.is_admin());

drop policy if exists rate_card_admin_write on public.rate_card;
create policy rate_card_admin_write on public.rate_card for all
  using (public.is_admin()) with check (public.is_admin());

-- How the calculator announces itself until the atelier approves the numbers.
insert into public.site_settings (key, value)
values ('rates_reviewed', '{"reviewed": false}'::jsonb)
on conflict (key) do nothing;
