-- 0003_storage.sql
-- Buckets: design media is public (it's marketing), customer uploads are private.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('designs',  'designs',  true,  20971520, array['image/jpeg','image/png','image/webp','image/avif','video/mp4']),
  ('avatars',  'avatars',  true,  5242880,  array['image/jpeg','image/png','image/webp']),
  ('requests', 'requests', false, 20971520, array['image/jpeg','image/png','image/webp','application/pdf']),
  ('chat',     'chat',     false, 20971520, array['image/jpeg','image/png','image/webp','application/pdf','audio/webm','audio/mpeg','audio/mp4']),
  ('invoices', 'invoices', false, 5242880,  array['application/pdf'])
on conflict (id) do nothing;

-- public read for marketing buckets
drop policy if exists "designs public read" on storage.objects;
create policy "designs public read" on storage.objects for select
  using (bucket_id in ('designs','avatars'));

-- private buckets: a user reads only their own objects; the admin/staff can read all
drop policy if exists "private owner read" on storage.objects;
create policy "private owner read" on storage.objects for select
  using (bucket_id in ('requests','chat','invoices')
         and (owner = auth.uid() or public.is_admin()));

-- uploads must land inside a folder named after the uploading user
drop policy if exists "private owner write" on storage.objects;
create policy "private owner write" on storage.objects for insert
  with check (bucket_id in ('requests','chat','avatars','designs')
              and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "private owner delete" on storage.objects;
create policy "private owner delete" on storage.objects for delete
  using (bucket_id in ('requests','chat','avatars','designs')
         and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
