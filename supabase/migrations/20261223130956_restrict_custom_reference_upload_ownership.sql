alter policy custom_order_images_customer_insert on public.custom_order_images with check (
 kind = 'reference' and exists (select 1 from public.custom_orders o where o.id=custom_order_id and o.user_id=(select auth.uid()) and o.production_status not in ('cancelled','refunded','delivered'))
 and split_part(storage_path,'/',1)=(select auth.uid())::text
 and split_part(storage_path,'/',2)=custom_order_id::text
 and exists (select 1 from storage.objects s where s.bucket_id='custom-references' and s.name=storage_path)
);
alter policy custom_references_customer_upload on storage.objects with check (
 bucket_id='custom-references' and (storage.foldername(name))[1]=(select auth.uid())::text
 and exists (select 1 from public.custom_orders o where o.id::text=(storage.foldername(name))[2] and o.user_id=(select auth.uid()) and o.production_status not in ('cancelled','refunded','delivered'))
);
