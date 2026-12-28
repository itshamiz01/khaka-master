-- 0013 — the complete khaka set is the product
--
-- A customer never buys "a pattern". They buy the finished design, and with it they
-- receive every original khaka required to recreate it, as one package at one price.
--
--  1. designs.patterns_verified — the atelier's confirmation that the attached
--     drawings are the real, complete set. Nothing is shown to customers before it.
--  2. custom_requests.design_id — lets a purchase carry the link to its set.
--  3. orders.khaka_manifest — the exact patterns delivered, frozen at purchase.

alter table public.designs
  add column if not exists patterns_verified     boolean not null default false,
  add column if not exists patterns_verified_at  timestamptz;

alter table public.custom_requests
  add column if not exists design_id uuid references public.designs(id) on delete set null;

alter table public.orders
  add column if not exists khaka_manifest jsonb;

create index if not exists ix_requests_design on public.custom_requests(design_id);

comment on column public.designs.patterns_verified is
  'The atelier has confirmed the attached patterns are the actual, complete set for this design. Nothing is shown to customers until this is true.';
comment on column public.orders.khaka_manifest is
  'Snapshot of the complete khaka set included with this order, frozen at purchase time.';

create or replace function public.khaka_manifest(p_design uuid)
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $$
  select jsonb_build_object(
    'design_code',  d.code,
    'design_title', d.title,
    'captured_at',  now(),
    'patterns', coalesce((
      select jsonb_agg(
               jsonb_build_object(
                 'id',           m.id,
                 'label',        m.label,
                 'reference',    m.reference,
                 'storage_path', m.storage_path,
                 'sort',         m.sort
               ) order by m.sort, m.created_at
             )
        from public.design_media m
       where m.design_id = d.id
         and m.kind = 'pattern'
    ), '[]'::jsonb)
  )
  from public.designs d
 where d.id = p_design;
$$;

revoke all on function public.khaka_manifest(uuid) from public, anon;
grant execute on function public.khaka_manifest(uuid) to authenticated;

create or replace function public.create_order_from_quote(p_quote uuid)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  q        public.quotes;
  r        public.custom_requests;
  v_order  uuid;
  v_number text;
  v_kind   public.service_kind;
  v_manifest jsonb;
begin
  if not public.is_admin() then
    raise exception 'only an admin can create an order from a quotation';
  end if;

  select * into q from public.quotes where id = p_quote for update;
  if not found then
    raise exception 'quotation not found';
  end if;

  if q.order_id is not null then
    return q.order_id;
  end if;

  if q.status <> 'accepted' then
    raise exception 'quotation is not accepted (status %)', q.status;
  end if;

  select * into r from public.custom_requests where id = q.request_id;
  if not found then
    raise exception 'the request behind this quotation no longer exists';
  end if;

  v_kind := coalesce(r.service_kind, 'physical');
  v_number := public.next_order_no();
  v_manifest := case when r.design_id is null then null
                     else public.khaka_manifest(r.design_id) end;

  insert into public.orders (
    order_no, customer_id, artisan_id, request_id, quote_id, design_id, status,
    total_paise, advance_paise, paid_paise, shipping_paise,
    expected_delivery, service_kind, delivery_method, khaka_manifest
  ) values (
    v_number, r.customer_id, r.artisan_id, r.id, q.id, r.design_id, 'received',
    q.amount_paise + q.shipping_paise, q.advance_paise, 0, q.shipping_paise,
    q.delivery_date, v_kind,
    case when v_kind = 'digital' then 'digital'::public.delivery_method
         else 'courier'::public.delivery_method end,
    v_manifest
  )
  returning id into v_order;

  insert into public.order_events (order_id, status, note, visible_to_customer, created_by)
  values (
    v_order, 'received',
    'Order created from quotation v' || q.version
      || case when v_manifest is null then ''
              else ' · complete khaka set: ' || jsonb_array_length(v_manifest -> 'patterns') || ' patterns' end,
    true, auth.uid()
  );

  update public.quotes set order_id = v_order, updated_at = now() where id = q.id;
  update public.custom_requests set status = 'converted', updated_at = now() where id = r.id;

  return v_order;
end $$;
