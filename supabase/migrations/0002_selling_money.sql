-- 0002_selling_money.sql
-- Requests, quotes, orders, tracking, payments, messaging, notifications, platform.

set check_function_bodies = false;

-- ───────────────────────────── requests ──────────────────────────────
create table if not exists public.custom_requests (
  id              uuid primary key default gen_random_uuid(),
  customer_id     uuid not null references public.profiles(id) on delete cascade,
  artisan_id      uuid not null references public.artisans(id) on delete restrict,
  title           text,
  garment_type    text,
  fabric          text,
  colour          text,
  size_details    text,
  quantity        int not null default 1 check (quantity > 0),
  budget_min_paise bigint check (budget_min_paise >= 0),
  budget_max_paise bigint check (budget_max_paise is null or budget_max_paise >= budget_min_paise),
  deadline        date,
  notes           text,
  status          public.request_status not null default 'submitted',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  deleted_at      timestamptz
);
create index if not exists ix_requests_customer on public.custom_requests(customer_id, created_at desc);
create index if not exists ix_requests_artisan on public.custom_requests(artisan_id, status, created_at desc);
create trigger trg_requests_touch before update on public.custom_requests
  for each row execute function public.touch_updated_at();

create table if not exists public.request_media (
  id           uuid primary key default gen_random_uuid(),
  request_id   uuid not null references public.custom_requests(id) on delete cascade,
  kind         public.request_media_kind not null default 'reference',
  storage_path text not null,
  note         text,
  created_at   timestamptz not null default now()
);
create index if not exists ix_request_media_request on public.request_media(request_id);

-- ─────────────────────────── orders & quotes ─────────────────────────
create table if not exists public.orders (
  id              uuid primary key default gen_random_uuid(),
  order_no        text not null unique default public.next_order_no(),
  customer_id     uuid not null references public.profiles(id) on delete restrict,
  artisan_id      uuid not null references public.artisans(id) on delete restrict,
  request_id      uuid references public.custom_requests(id) on delete set null,
  design_id       uuid references public.designs(id) on delete set null,
  quote_id        uuid,                       -- FK added below, once quotes exists
  status          public.order_status not null default 'received',
  total_paise     bigint not null default 0 check (total_paise >= 0),
  advance_paise   bigint not null default 0 check (advance_paise >= 0),
  paid_paise      bigint not null default 0 check (paid_paise >= 0),
  shipping_paise  bigint not null default 0 check (shipping_paise >= 0),
  expected_delivery date,
  shipping_address jsonb,
  courier         text,
  tracking_no     text,
  override_note   text,
  delivered_at    timestamptz,
  cancel_reason   text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  deleted_at      timestamptz
);
create index if not exists ix_orders_customer on public.orders(customer_id, created_at desc);
create index if not exists ix_orders_artisan_status on public.orders(artisan_id, status, created_at desc);
create trigger trg_orders_touch before update on public.orders
  for each row execute function public.touch_updated_at();

create table if not exists public.quotes (
  id              uuid primary key default gen_random_uuid(),
  request_id      uuid references public.custom_requests(id) on delete cascade,
  order_id        uuid references public.orders(id) on delete cascade,
  artisan_id      uuid not null references public.artisans(id) on delete restrict,
  version         int not null default 1,
  amount_paise    bigint not null check (amount_paise >= 0),
  advance_paise   bigint not null default 0 check (advance_paise >= 0),
  shipping_paise  bigint not null default 0 check (shipping_paise >= 0),
  production_days int check (production_days > 0),
  delivery_date   date,
  notes           text,
  valid_until     date,
  status          public.quote_status not null default 'draft',
  superseded_by   uuid references public.quotes(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (request_id, version)
);
create index if not exists ix_quotes_request on public.quotes(request_id, version desc);
create trigger trg_quotes_touch before update on public.quotes
  for each row execute function public.touch_updated_at();

alter table public.orders
  add constraint fk_orders_quote foreign key (quote_id)
  references public.quotes(id) on delete set null;

create table if not exists public.order_items (
  id               uuid primary key default gen_random_uuid(),
  order_id         uuid not null references public.orders(id) on delete cascade,
  design_id        uuid references public.designs(id) on delete set null,
  description      text not null,
  quantity         int not null default 1 check (quantity > 0),
  unit_price_paise bigint not null default 0 check (unit_price_paise >= 0),
  customization    jsonb,
  created_at       timestamptz not null default now()
);
create index if not exists ix_order_items_order on public.order_items(order_id);

-- Append-only (D3): only SELECT + INSERT policies exist; no role can rewrite history.
create table if not exists public.order_events (
  id                   uuid primary key default gen_random_uuid(),
  order_id             uuid not null references public.orders(id) on delete cascade,
  status               public.order_status not null,
  note                 text,
  media_path           text,
  visible_to_customer  boolean not null default true,
  created_by           uuid references public.profiles(id) on delete set null,
  created_at           timestamptz not null default now()
);
create index if not exists ix_order_events_order on public.order_events(order_id, created_at);

-- ─────────────────────── status machine as data (D5) ─────────────────
create table if not exists public.order_status_transitions (
  from_status public.order_status not null,
  to_status   public.order_status not null,
  primary key (from_status, to_status)
);

create or replace function public.assert_order_transition() returns trigger
language plpgsql as $$
begin
  if new.status is distinct from old.status then
    if not exists (
      select 1 from public.order_status_transitions t
      where t.from_status = old.status and t.to_status = new.status
    ) then
      raise exception 'illegal order transition % -> %', old.status, new.status
        using errcode = 'check_violation';
    end if;
  end if;

  -- balance must be cleared before shipping (money rule §6)
  if new.status = 'shipped'
     and (new.total_paise + new.shipping_paise - new.paid_paise) > 0
     and coalesce(new.override_note, '') = '' then
    raise exception 'balance % paise outstanding; capture payment or set override_note',
      (new.total_paise + new.shipping_paise - new.paid_paise)
      using errcode = 'check_violation';
  end if;
  return new;
end $$;

create trigger trg_orders_transition before update on public.orders
  for each row execute function public.assert_order_transition();

-- ────────────────────────────── money ────────────────────────────────
create table if not exists public.payments (
  id                  uuid primary key default gen_random_uuid(),
  order_id            uuid not null references public.orders(id) on delete restrict,
  kind                public.payment_kind not null default 'advance',
  provider            text not null default 'mock',
  provider_order_id   text,
  provider_payment_id text,
  amount_paise        bigint not null check (amount_paise > 0),
  currency            text not null default 'INR',
  method              text,
  status              public.payment_status not null default 'created',
  idempotency_key     text not null unique,
  captured_at         timestamptz,
  failure_reason      text,
  raw                 jsonb,
  created_at          timestamptz not null default now()
);
create index if not exists ix_payments_order on public.payments(order_id, created_at desc);

create or replace function public.refresh_order_paid() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_order uuid := coalesce(new.order_id, old.order_id);
begin
  update public.orders o
     set paid_paise = coalesce((select sum(p.amount_paise) from public.payments p
                                 where p.order_id = v_order and p.status = 'captured'), 0)
   where o.id = v_order;
  return null;
end $$;

create trigger trg_payments_refresh_paid after insert or update of status, amount_paise on public.payments
  for each row execute function public.refresh_order_paid();

create table if not exists public.invoices (
  id             uuid primary key default gen_random_uuid(),
  order_id       uuid not null unique references public.orders(id) on delete restrict,
  invoice_no     text not null unique,
  issued_at      timestamptz not null default now(),
  subtotal_paise bigint not null default 0,
  tax_paise      bigint not null default 0,
  total_paise    bigint not null default 0,
  tax_rate       numeric(4,2) not null default 0,
  gstin          text,
  hsn            text,
  pdf_path       text
);

create table if not exists public.coupons (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique,
  kind            public.coupon_kind not null,
  value           bigint not null check (value > 0),
  min_order_paise bigint not null default 0,
  max_uses        int,
  used_count      int not null default 0,
  expires_at      timestamptz,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now()
);

create table if not exists public.referrals (
  id           uuid primary key default gen_random_uuid(),
  referrer_id  uuid not null references public.profiles(id) on delete cascade,
  invitee_id   uuid references public.profiles(id) on delete set null,
  code         text not null,
  status       public.referral_status not null default 'pending',
  reward_paise bigint not null default 0,
  created_at   timestamptz not null default now()
);

-- ─────────────────────────── reviews ─────────────────────────────────
create table if not exists public.reviews (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null unique references public.orders(id) on delete cascade,
  design_id    uuid references public.designs(id) on delete set null,
  customer_id  uuid not null references public.profiles(id) on delete cascade,
  artisan_id   uuid not null references public.artisans(id) on delete restrict,
  rating       int not null check (rating between 1 and 5),
  body         text,
  photos       jsonb not null default '[]'::jsonb,
  is_published boolean not null default true,
  admin_reply  text,
  created_at   timestamptz not null default now()
);
create index if not exists ix_reviews_artisan on public.reviews(artisan_id, created_at desc);
create index if not exists ix_reviews_design on public.reviews(design_id) where is_published;

-- ───────────────────────── communication ─────────────────────────────
create table if not exists public.conversations (
  id              uuid primary key default gen_random_uuid(),
  customer_id     uuid not null references public.profiles(id) on delete cascade,
  artisan_id      uuid not null references public.artisans(id) on delete restrict,
  order_id        uuid references public.orders(id) on delete cascade,
  request_id      uuid references public.custom_requests(id) on delete cascade,
  last_message_at timestamptz,
  created_at      timestamptz not null default now()
);
create index if not exists ix_conversations_customer on public.conversations(customer_id, last_message_at desc);
create index if not exists ix_conversations_artisan on public.conversations(artisan_id, last_message_at desc);

create table if not exists public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id       uuid not null references public.profiles(id) on delete cascade,
  kind            public.message_kind not null default 'text',
  body            text,
  media_path      text,
  duration_ms     int,
  read_at         timestamptz,
  created_at      timestamptz not null default now()
);
create index if not exists ix_messages_conversation on public.messages(conversation_id, created_at);

create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  kind       public.notification_kind not null,
  title      text not null,
  body       text,
  deep_link  text,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists ix_notifications_user on public.notifications(user_id, read_at, created_at desc);

create table if not exists public.appointments (
  id          uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  artisan_id  uuid not null references public.artisans(id) on delete restrict,
  kind        public.appointment_kind not null default 'callback',
  slot_start  timestamptz,
  phone       text,
  status      text not null default 'requested',
  notes       text,
  created_at  timestamptz not null default now()
);

-- ──────────────────────────── platform ───────────────────────────────
create table if not exists public.site_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.audit_log (
  id         uuid primary key default gen_random_uuid(),
  actor_id   uuid references public.profiles(id) on delete set null,
  action     text not null,
  entity     text,
  entity_id  text,
  diff       jsonb,
  created_at timestamptz not null default now()
);
create index if not exists ix_audit_entity on public.audit_log(entity, entity_id, created_at desc);
