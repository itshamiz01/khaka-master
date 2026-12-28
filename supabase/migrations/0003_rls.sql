-- 0002_rls.sql
-- Deny by default (D9). Public = published catalogue only; everything else is owner-scoped.

create or replace function public.can_access_order(p_order uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.orders o
    where o.id = p_order
      and (o.customer_id = auth.uid()
           or o.artisan_id = public.current_artisan_id()
           or public.is_admin())
  );
$$;

create or replace function public.artisan_id_of_order(p_order uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select artisan_id from public.orders where id = p_order;
$$;

create or replace function public.can_access_request(p_request uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.custom_requests r
    where r.id = p_request
      and (r.customer_id = auth.uid()
           or r.artisan_id = public.current_artisan_id()
           or public.is_admin())
  );
$$;

create or replace function public.is_conversation_participant(p_conv uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.conversations c
    where c.id = p_conv
      and (c.customer_id = auth.uid()
           or c.artisan_id = public.current_artisan_id()
           or public.is_admin())
  );
$$;

-- ── profiles ──────────────────────────────────────────────────────────
alter table public.profiles enable row level security;
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select
  using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- ── artisans ──────────────────────────────────────────────────────────
alter table public.artisans enable row level security;
drop policy if exists artisans_public_read on public.artisans;
create policy artisans_public_read on public.artisans for select
  using (is_active or owner_user_id = auth.uid() or public.is_admin());
drop policy if exists artisans_owner_write on public.artisans;
create policy artisans_owner_write on public.artisans for update
  using (owner_user_id = auth.uid() or public.is_admin())
  with check (owner_user_id = auth.uid() or public.is_admin());

-- ── addresses / boutiques ─────────────────────────────────────────────
alter table public.addresses enable row level security;
drop policy if exists addresses_own on public.addresses;
create policy addresses_own on public.addresses for all
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

alter table public.boutiques enable row level security;
drop policy if exists boutiques_own on public.boutiques;
create policy boutiques_own on public.boutiques for all
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- ── catalogue ─────────────────────────────────────────────────────────
alter table public.categories enable row level security;
drop policy if exists categories_read on public.categories;
create policy categories_read on public.categories for select
  using (is_active or public.is_admin());
drop policy if exists categories_admin_write on public.categories;
create policy categories_admin_write on public.categories for all
  using (public.is_admin()) with check (public.is_admin());

alter table public.designs enable row level security;
drop policy if exists designs_read on public.designs;
create policy designs_read on public.designs for select
  using ((is_published and deleted_at is null)
         or artisan_id = public.current_artisan_id()
         or public.is_admin());
drop policy if exists designs_manage on public.designs;
create policy designs_manage on public.designs for all
  using (artisan_id = public.current_artisan_id() or public.is_admin())
  with check (artisan_id = public.current_artisan_id() or public.is_admin());

alter table public.design_media enable row level security;
drop policy if exists design_media_read on public.design_media;
create policy design_media_read on public.design_media for select
  using (exists (select 1 from public.designs d where d.id = design_id
                 and ((d.is_published and d.deleted_at is null)
                      or d.artisan_id = public.current_artisan_id()
                      or public.is_admin())));
drop policy if exists design_media_manage on public.design_media;
create policy design_media_manage on public.design_media for all
  using (exists (select 1 from public.designs d where d.id = design_id
                 and (d.artisan_id = public.current_artisan_id() or public.is_admin())))
  with check (exists (select 1 from public.designs d where d.id = design_id
                 and (d.artisan_id = public.current_artisan_id() or public.is_admin())));

alter table public.design_categories enable row level security;
drop policy if exists design_categories_read on public.design_categories;
create policy design_categories_read on public.design_categories for select
  using (true);
drop policy if exists design_categories_manage on public.design_categories;
create policy design_categories_manage on public.design_categories for all
  using (public.is_admin() or exists (select 1 from public.designs d
         where d.id = design_id and d.artisan_id = public.current_artisan_id()))
  with check (public.is_admin() or exists (select 1 from public.designs d
         where d.id = design_id and d.artisan_id = public.current_artisan_id()));

alter table public.favorites enable row level security;
drop policy if exists favorites_own on public.favorites;
create policy favorites_own on public.favorites for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ── requests & quotes ─────────────────────────────────────────────────
alter table public.custom_requests enable row level security;
drop policy if exists requests_read on public.custom_requests;
create policy requests_read on public.custom_requests for select
  using (customer_id = auth.uid()
         or artisan_id = public.current_artisan_id()
         or public.is_admin());
drop policy if exists requests_insert on public.custom_requests;
create policy requests_insert on public.custom_requests for insert
  with check (customer_id = auth.uid());
drop policy if exists requests_update on public.custom_requests;
create policy requests_update on public.custom_requests for update
  using (artisan_id = public.current_artisan_id() or public.is_admin()
         or (customer_id = auth.uid() and status in ('draft','submitted')))
  with check (customer_id = auth.uid()
              or artisan_id = public.current_artisan_id()
              or public.is_admin());

alter table public.request_media enable row level security;
drop policy if exists request_media_read on public.request_media;
create policy request_media_read on public.request_media for select
  using (public.can_access_request(request_id));
drop policy if exists request_media_own_write on public.request_media;
create policy request_media_own_write on public.request_media for all
  using (public.can_access_request(request_id))
  with check (public.can_access_request(request_id));

alter table public.quotes enable row level security;
drop policy if exists quotes_read on public.quotes;
create policy quotes_read on public.quotes for select
  using (artisan_id = public.current_artisan_id() or public.is_admin()
         or (request_id is not null and public.can_access_request(request_id))
         or (order_id is not null and public.can_access_order(order_id)));
drop policy if exists quotes_manage on public.quotes;
create policy quotes_manage on public.quotes for all
  using (artisan_id = public.current_artisan_id() or public.is_admin())
  with check (artisan_id = public.current_artisan_id() or public.is_admin());
-- Customers cannot UPDATE quotes directly: a WITH CHECK on status alone would still
-- let them rewrite amount_paise while accepting. Accept/reject goes through the
-- respond_to_quote() RPC at the bottom of this file.

-- ── orders ────────────────────────────────────────────────────────────
alter table public.orders enable row level security;
drop policy if exists orders_read on public.orders;
create policy orders_read on public.orders for select
  using (customer_id = auth.uid()
         or artisan_id = public.current_artisan_id()
         or public.is_admin());
drop policy if exists orders_manage on public.orders;
create policy orders_manage on public.orders for all
  using (artisan_id = public.current_artisan_id() or public.is_admin())
  with check (artisan_id = public.current_artisan_id() or public.is_admin());

alter table public.order_items enable row level security;
drop policy if exists order_items_read on public.order_items;
create policy order_items_read on public.order_items for select
  using (public.can_access_order(order_id));
drop policy if exists order_items_manage on public.order_items;
create policy order_items_manage on public.order_items for all
  using (public.is_admin() or public.current_artisan_id() is not null)
  with check (public.is_admin() or public.current_artisan_id() is not null);

-- append-only: SELECT + INSERT only. No UPDATE/DELETE policy exists (D3).
alter table public.order_events enable row level security;
drop policy if exists order_events_read on public.order_events;
create policy order_events_read on public.order_events for select
  using (public.can_access_order(order_id)
         and (visible_to_customer
              or artisan_id_of_order(order_id) = public.current_artisan_id()
              or public.is_admin()));
drop policy if exists order_events_insert on public.order_events;
create policy order_events_insert on public.order_events for insert
  with check (public.is_admin() or public.current_artisan_id() is not null);

-- ── reviews ───────────────────────────────────────────────────────────
alter table public.reviews enable row level security;
drop policy if exists reviews_read on public.reviews;
create policy reviews_read on public.reviews for select
  using (is_published or customer_id = auth.uid() or public.is_admin());
drop policy if exists reviews_insert on public.reviews;
create policy reviews_insert on public.reviews for insert
  with check (customer_id = auth.uid()
              and exists (select 1 from public.orders o
                          where o.id = order_id and o.customer_id = auth.uid()
                            and o.status = 'delivered'));
drop policy if exists reviews_update_own on public.reviews;
create policy reviews_update_own on public.reviews for update
  using (customer_id = auth.uid() or public.is_admin())
  with check (customer_id = auth.uid() or public.is_admin());

-- ── money: read-only for clients, mutations go through the server ─────
alter table public.payments enable row level security;
drop policy if exists payments_read on public.payments;
create policy payments_read on public.payments for select
  using (public.can_access_order(order_id));

alter table public.invoices enable row level security;
drop policy if exists invoices_read on public.invoices;
create policy invoices_read on public.invoices for select
  using (public.can_access_order(order_id));

alter table public.coupons enable row level security;
drop policy if exists coupons_read_active on public.coupons;
create policy coupons_read_active on public.coupons for select
  using ((is_active and (expires_at is null or expires_at > now())) or public.is_admin());
drop policy if exists coupons_admin_write on public.coupons;
create policy coupons_admin_write on public.coupons for all
  using (public.is_admin()) with check (public.is_admin());

alter table public.referrals enable row level security;
drop policy if exists referrals_own on public.referrals;
create policy referrals_own on public.referrals for select
  using (referrer_id = auth.uid() or invitee_id = auth.uid() or public.is_admin());

-- ── communication ─────────────────────────────────────────────────────
alter table public.conversations enable row level security;
drop policy if exists conversations_read on public.conversations;
create policy conversations_read on public.conversations for select
  using (customer_id = auth.uid() or artisan_id = public.current_artisan_id() or public.is_admin());
drop policy if exists conversations_insert on public.conversations;
create policy conversations_insert on public.conversations for insert
  with check (customer_id = auth.uid()
              or artisan_id = public.current_artisan_id()
              or public.is_admin());

alter table public.messages enable row level security;
drop policy if exists messages_read on public.messages;
create policy messages_read on public.messages for select
  using (public.is_conversation_participant(conversation_id));
drop policy if exists messages_insert on public.messages;
create policy messages_insert on public.messages for insert
  with check (sender_id = auth.uid() and public.is_conversation_participant(conversation_id));
drop policy if exists messages_mark_read on public.messages;
create policy messages_mark_read on public.messages for update
  using (public.is_conversation_participant(conversation_id))
  with check (public.is_conversation_participant(conversation_id));

alter table public.notifications enable row level security;
drop policy if exists notifications_own_read on public.notifications;
create policy notifications_own_read on public.notifications for select
  using (user_id = auth.uid());
drop policy if exists notifications_own_update on public.notifications;
create policy notifications_own_update on public.notifications for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table public.appointments enable row level security;
drop policy if exists appointments_own on public.appointments;
create policy appointments_own on public.appointments for all
  using (customer_id = auth.uid() or artisan_id = public.current_artisan_id() or public.is_admin())
  with check (customer_id = auth.uid() or public.is_admin());

-- ── platform ──────────────────────────────────────────────────────────
alter table public.site_settings enable row level security;
drop policy if exists site_settings_read on public.site_settings;
create policy site_settings_read on public.site_settings for select using (true);
drop policy if exists site_settings_admin_write on public.site_settings;
create policy site_settings_admin_write on public.site_settings for all
  using (public.is_admin()) with check (public.is_admin());

alter table public.audit_log enable row level security;
drop policy if exists audit_log_admin_read on public.audit_log;
create policy audit_log_admin_read on public.audit_log for select
  using (public.is_admin());

alter table public.order_status_transitions enable row level security;
drop policy if exists order_status_transitions_read on public.order_status_transitions;
create policy order_status_transitions_read on public.order_status_transitions for select
  using (true);

-- ── quote response RPC: the only way a customer can accept/reject ─────
-- SECURITY DEFINER so the status flip is permitted while column edits are not.
create or replace function public.respond_to_quote(
  p_quote uuid,
  p_accept boolean,
  p_reason text default null
) returns public.quote_status
language plpgsql security definer set search_path = public as $$
declare
  q        public.quotes;
  v_status public.quote_status;
begin
  select * into q from public.quotes where id = p_quote for update;
  if not found then
    raise exception 'quote not found';
  end if;
  if q.status <> 'sent' then
    raise exception 'quote is not awaiting a response (status %)', q.status;
  end if;
  if not exists (select 1 from public.custom_requests r
                 where r.id = q.request_id and r.customer_id = auth.uid()) then
    raise exception 'not your quote';
  end if;

  if q.valid_until is not null and q.valid_until < current_date then
    update public.quotes set status = 'expired' where id = p_quote;
    return 'expired';
  end if;

  update public.quotes
     set status = case when p_accept then 'accepted'::public.quote_status
                          else 'rejected'::public.quote_status end
   where id = p_quote
  returning status into v_status;

  update public.custom_requests
     set status = case when p_accept then 'accepted'::public.request_status
                          else 'rejected'::public.request_status end,
         notes = case when p_accept then notes
                      else coalesce(notes,'') || E'\n[rejected] ' || coalesce(p_reason,'') end
   where id = q.request_id;

  return v_status;
end $$;

revoke all on function public.respond_to_quote(uuid, boolean, text) from public;
grant execute on function public.respond_to_quote(uuid, boolean, text) to authenticated;
