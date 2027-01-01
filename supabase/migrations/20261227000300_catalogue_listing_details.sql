alter table public.products
  add column framing_details text check (char_length(framing_details) <= 160),
  add column dispatch_details text check (char_length(dispatch_details) <= 160);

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

  if p_values ? 'framing_details' or p_values ? 'dispatch_details' then
    update public.products
    set framing_details = case when p_values ? 'framing_details' then incoming.framing_details else framing_details end,
        dispatch_details = case when p_values ? 'dispatch_details' then incoming.dispatch_details else dispatch_details end
    where id = listing_id;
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
