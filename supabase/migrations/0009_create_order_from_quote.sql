-- 0009 — turn an accepted quotation into an order (M2)
--
-- Why a database function instead of three statements in a server action:
--
--   • It must be atomic. Order + timeline event + quote link + request status are
--     one business fact; a half-applied version is an order nobody can find.
--   • It must be race-proof. Two admin clicks, or two browser tabs, must produce
--     one order. `for update` on the quote row serialises them, and a second call
--     returns the order that already exists instead of making another.
--   • The price must come from the quote row, never from the caller. The admin UI
--     sends an id and nothing else.
--
-- Same shape as the functions already in the schema (`respond_to_quote`,
-- `issue_digital_delivery`): SECURITY DEFINER, fixed search_path, explicit grants.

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
begin
  if not public.is_admin() then
    raise exception 'only an admin can create an order from a quotation';
  end if;

  select * into q from public.quotes where id = p_quote for update;
  if not found then
    raise exception 'quotation not found';
  end if;

  -- Idempotent: a second press returns the order the first one made.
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

  insert into public.orders (
    order_no, customer_id, artisan_id, request_id, quote_id, status,
    total_paise, advance_paise, paid_paise, shipping_paise,
    expected_delivery, service_kind, delivery_method
  ) values (
    v_number, r.customer_id, r.artisan_id, r.id, q.id, 'received',
    q.amount_paise + q.shipping_paise, q.advance_paise, 0, q.shipping_paise,
    q.delivery_date, v_kind,
    case when v_kind = 'digital' then 'digital'::public.delivery_method
         else 'courier'::public.delivery_method end
  )
  returning id into v_order;

  insert into public.order_events (order_id, status, note, visible_to_customer, created_by)
  values (v_order, 'received', 'Order created from quotation v' || q.version, true, auth.uid());

  update public.quotes
     set order_id = v_order, updated_at = now()
   where id = q.id;

  update public.custom_requests
     set status = 'converted', updated_at = now()
   where id = r.id;

  return v_order;
end $$;

revoke all on function public.create_order_from_quote(uuid) from public;
revoke all on function public.create_order_from_quote(uuid) from anon;
grant execute on function public.create_order_from_quote(uuid) to authenticated;

comment on function public.create_order_from_quote(uuid) is
  'Creates the order for an accepted quotation exactly once: atomic, price taken from the quote row, returns the existing order on a repeat call.';
