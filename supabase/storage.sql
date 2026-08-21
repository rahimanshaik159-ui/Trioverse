-- =====================================================================
-- TRIOVERSE — STORAGE BUCKETS & POLICIES
-- Run AFTER rls.sql. Creates buckets and locks them to the 3 brothers.
-- Every bucket is PRIVATE — files are served through signed URLs
-- generated client-side after auth, never made public.
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit)
values
  ('trioverse-media',   'trioverse-media',   false, 52428800),
  ('profile-images',    'profile-images',    false, 52428800),
  ('private-vault',     'private-vault',     false, 52428800),
  ('time-capsules',     'time-capsules',     false, 52428800),
  ('chat-attachments',  'chat-attachments',  false, 52428800)
on conflict (id) do nothing;

-- Reusable check: is the requester one of the 3 authorized profiles?
create or replace function storage_is_trio_member() returns boolean as $$
  select exists (select 1 from profiles where id = auth.uid());
$$ language sql stable security definer;

-- ---- trioverse-media (memory photos/videos, award photos, place photos) ----
create policy media_select on storage.objects for select
  using (bucket_id = 'trioverse-media' and storage_is_trio_member());
create policy media_insert on storage.objects for insert
  with check (bucket_id = 'trioverse-media' and storage_is_trio_member());
create policy media_delete on storage.objects for delete
  using (bucket_id = 'trioverse-media' and storage_is_trio_member() and owner = auth.uid());

-- ---- profile-images ----
create policy profile_img_select on storage.objects for select
  using (bucket_id = 'profile-images' and storage_is_trio_member());
create policy profile_img_write on storage.objects for insert
  with check (bucket_id = 'profile-images' and storage_is_trio_member());
create policy profile_img_update on storage.objects for update
  using (bucket_id = 'profile-images' and storage_is_trio_member() and owner = auth.uid());

-- ---- private-vault ----
create policy vault_files_select on storage.objects for select
  using (bucket_id = 'private-vault' and storage_is_trio_member());
create policy vault_files_insert on storage.objects for insert
  with check (bucket_id = 'private-vault' and storage_is_trio_member());
create policy vault_files_delete on storage.objects for delete
  using (bucket_id = 'private-vault' and storage_is_trio_member() and owner = auth.uid());

-- ---- time-capsules (media locked to unlock date via app-level signed URL
--      issuance; storage RLS still restricts access to the trio only) ----
create policy capsule_media_select on storage.objects for select
  using (bucket_id = 'time-capsules' and storage_is_trio_member());
create policy capsule_media_insert on storage.objects for insert
  with check (bucket_id = 'time-capsules' and storage_is_trio_member());

-- ---- chat-attachments ----
create policy chat_media_select on storage.objects for select
  using (bucket_id = 'chat-attachments' and storage_is_trio_member());
create policy chat_media_insert on storage.objects for insert
  with check (bucket_id = 'chat-attachments' and storage_is_trio_member());
create policy chat_media_delete on storage.objects for delete
  using (bucket_id = 'chat-attachments' and storage_is_trio_member() and owner = auth.uid());
