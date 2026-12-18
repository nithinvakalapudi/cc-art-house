alter table public.products add column gift_preparation_days integer
  check (gift_preparation_days between 0 and 90);

create table public.gift_fulfillment (
  order_item_id uuid primary key references public.order_items(id) on delete cascade,
  proof_path text,
  proof_state text not null default 'pending' check (proof_state in ('pending','review','approved','changes_requested')),
  customer_note text not null default '' check (length(customer_note) <= 500),
  photo_checked boolean not null default false,
  size_checked boolean not null default false,
  packed boolean not null default false,
  dispatch_due date,
  check (not packed or (photo_checked and size_checked and proof_state='approved'))
);
alter table public.gift_fulfillment enable row level security;
grant select,insert,update on public.gift_fulfillment to authenticated;
create policy gift_fulfillment_read on public.gift_fulfillment for select to authenticated using (
  (select private.is_store_portal_user()) or exists (
    select 1 from public.order_items i join public.orders o on o.id=i.order_id
    where i.id=order_item_id and o.user_id=(select auth.uid())
  )
);
create policy gift_fulfillment_admin_insert on public.gift_fulfillment for insert to authenticated
with check ((select public.is_store_admin()) and exists (
  select 1 from public.order_items i where i.id=order_item_id and i.personalization_photo is not null
));
create policy gift_fulfillment_admin_update on public.gift_fulfillment for update to authenticated
using ((select public.is_store_admin())) with check ((select public.is_store_admin()));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('gift-proofs','gift-proofs',false,5000000,array['image/jpeg','image/png','image/webp']);
create policy gift_proof_upload on storage.objects for insert to authenticated
with check (bucket_id='gift-proofs' and (select public.is_store_admin()));
create policy gift_proof_read on storage.objects for select to authenticated using (
  bucket_id='gift-proofs' and ((select private.is_store_portal_user()) or exists (
    select 1 from public.gift_fulfillment f where f.proof_path=name
  ))
);

create function private.respond_to_gift_proof(p_item uuid,p_path text,p_approve boolean,p_note text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  update public.gift_fulfillment f set
    proof_state=case when p_approve then 'approved' else 'changes_requested' end,
    customer_note=case when p_approve then '' else btrim(coalesce(p_note,'')) end
  from public.order_items i join public.orders o on o.id=i.order_id
  where f.order_item_id=p_item and i.id=p_item and f.proof_path=p_path and f.proof_state='review'
    and o.user_id=(select auth.uid()) and o.status not in ('cancelled','delivered','shipped')
    and (p_approve or length(btrim(coalesce(p_note,''))) between 1 and 500);
  return found;
end;
$$;
revoke all on function private.respond_to_gift_proof(uuid,text,boolean,text) from public,anon,authenticated;
grant execute on function private.respond_to_gift_proof(uuid,text,boolean,text) to authenticated;
create function public.respond_to_gift_proof(p_item uuid,p_path text,p_approve boolean,p_note text)
returns boolean language sql security invoker set search_path='' as $$
  select private.respond_to_gift_proof(p_item,p_path,p_approve,p_note);
$$;
revoke all on function public.respond_to_gift_proof(uuid,text,boolean,text) from public,anon,authenticated;
grant execute on function public.respond_to_gift_proof(uuid,text,boolean,text) to authenticated;

create or replace function public.save_catalogue_listing(p_id uuid, p_values jsonb, p_gallery jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  incoming public.products;
  listing_id uuid;
begin
  if not (select public.is_store_admin()) then raise exception 'Unauthorized' using errcode='42501'; end if;
  incoming := jsonb_populate_record(null::public.products, p_values);
  if p_id is null then
    insert into public.products (title, slug, price, original_price, medium, dimensions, description, image_url, category_id, available, published, featured, archived, inspiration, care_instructions, creation_hours, edition_number, edition_total, palette, room_tags, artist_video_url, reference_image_url, completed_image_url, reservation_enabled, personalization_original_prices, personalization_prices, personalization_sizes, gift_preparation_days, authenticity_code)
    values (incoming.title, incoming.slug, incoming.price, incoming.original_price, incoming.medium, incoming.dimensions, incoming.description, incoming.image_url, incoming.category_id, incoming.available, incoming.published, incoming.featured, incoming.archived, incoming.inspiration, incoming.care_instructions, incoming.creation_hours, incoming.edition_number, incoming.edition_total, incoming.palette, incoming.room_tags, incoming.artist_video_url, incoming.reference_image_url, incoming.completed_image_url, incoming.reservation_enabled, incoming.personalization_original_prices, incoming.personalization_prices, incoming.personalization_sizes, incoming.gift_preparation_days, 'CCA-' || upper(replace(gen_random_uuid()::text, '-', '')))
    returning id into listing_id;
  else
    update public.products set (title, slug, price, original_price, medium, dimensions, description, image_url, category_id, available, published, featured, archived, inspiration, care_instructions, creation_hours, edition_number, edition_total, palette, room_tags, artist_video_url, reference_image_url, completed_image_url, reservation_enabled, personalization_original_prices, personalization_prices, personalization_sizes, gift_preparation_days) = (incoming.title, incoming.slug, incoming.price, incoming.original_price, incoming.medium, incoming.dimensions, incoming.description, incoming.image_url, incoming.category_id, incoming.available, incoming.published, incoming.featured, incoming.archived, incoming.inspiration, incoming.care_instructions, incoming.creation_hours, incoming.edition_number, incoming.edition_total, incoming.palette, incoming.room_tags, incoming.artist_video_url, incoming.reference_image_url, incoming.completed_image_url, incoming.reservation_enabled, incoming.personalization_original_prices, incoming.personalization_prices, incoming.personalization_sizes, incoming.gift_preparation_days)
    where id=p_id returning id into listing_id;
    if not found then raise exception 'Painting not found'; end if;
  end if;

  delete from public.product_images i where i.product_id=listing_id and i.sort_order between 1 and 3;
  insert into public.product_images (product_id,url,alt_text,sort_order)
  select listing_id, image.url,image.alt_text,image.sort_order
  from jsonb_to_recordset(p_gallery) as image(url text,alt_text text,sort_order integer);

  return listing_id;
end;
$$;
revoke all on function public.save_catalogue_listing(uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.save_catalogue_listing(uuid,jsonb,jsonb) to authenticated;
