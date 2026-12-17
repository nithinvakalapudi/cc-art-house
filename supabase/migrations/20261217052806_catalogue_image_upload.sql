insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('catalogue-images', 'catalogue-images', true, 5000000, array['image/jpeg','image/png','image/webp']);

create policy "Store writers upload catalogue images" on storage.objects
for insert to authenticated with check (
  bucket_id = 'catalogue-images' and (select public.is_store_admin())
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
