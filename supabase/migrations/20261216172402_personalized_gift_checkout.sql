alter table public.order_items
  add column personalization_size text,
  add column personalization_photo text,
  add constraint order_item_personalization_pair check (
    (personalization_size is null and personalization_photo is null) or
    (personalization_size is not null and personalization_photo is not null
      and char_length(btrim(personalization_size)) between 2 and 120)
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gift-order-photos','gift-order-photos',false,5000000,array['image/jpeg','image/png','image/webp']);

create policy gift_photo_upload on storage.objects for insert to authenticated
with check (bucket_id='gift-order-photos' and (storage.foldername(name))[1]=(select auth.uid())::text);

create policy gift_photo_read on storage.objects for select to authenticated
using (bucket_id='gift-order-photos' and (
  (storage.foldername(name))[1]=(select auth.uid())::text or
  ((select private.is_store_portal_user()) and exists (
    select 1 from public.order_items i where i.personalization_photo=name
  ))
));

create or replace function private.create_store_order(
  p_customer_name text, p_customer_email text, p_phone text,
  p_address_line1 text, p_address_line2 text, p_city text, p_state text,
  p_postal_code text, p_country text, p_delivery_method text, p_delivery_notes text,
  p_payment_method text, p_items jsonb
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user_id uuid := (select auth.uid()); v_email text := nullif(lower(trim(p_customer_email)), ''); v_order_id uuid;
  v_item record; v_product record; v_item_count integer; v_distinct_count integer; v_subtotal numeric(12,2) := 0; v_snapshots jsonb := '[]'::jsonb;
begin
  if v_user_id is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_customer_name is null or char_length(trim(p_customer_name)) not between 2 and 120 then raise exception 'INVALID_NAME'; end if;
  if p_phone is null or char_length(trim(p_phone)) not between 7 and 24 then raise exception 'INVALID_PHONE'; end if;
  if p_delivery_method not in ('shipping','pickup') then raise exception 'INVALID_DELIVERY_METHOD'; end if;
  if p_payment_method is null or p_payment_method not in ('to_be_arranged','cash_on_delivery','upi','bank_transfer','razorpay') then raise exception 'INVALID_PAYMENT_METHOD'; end if;
  if p_delivery_notes is not null and char_length(p_delivery_notes)>1000 then raise exception 'INVALID_DELIVERY_NOTES'; end if;
  if p_delivery_method='shipping' and (p_address_line1 is null or char_length(trim(p_address_line1)) not between 4 and 180 or p_city is null or char_length(trim(p_city)) not between 2 and 100 or p_state is null or char_length(trim(p_state)) not between 2 and 100 or p_postal_code is null or char_length(trim(p_postal_code)) not between 4 and 12 or p_country is null or char_length(trim(p_country)) not between 2 and 80) then raise exception 'INVALID_SHIPPING_ADDRESS'; end if;
  if p_items is null or jsonb_typeof(p_items)<>'array' then raise exception 'INVALID_ITEMS'; end if;
  select count(*),count(distinct (x.product_id,x.personalization_photo)) into v_item_count,v_distinct_count from jsonb_to_recordset(p_items) as x(product_id uuid,quantity integer,personalization_size text,personalization_photo text);
  if v_item_count<1 or v_item_count>20 or v_item_count<>v_distinct_count or exists(select 1 from jsonb_to_recordset(p_items) as x(product_id uuid,quantity integer,personalization_size text,personalization_photo text) where product_id is null or quantity is null or quantity not between 1 and 50) then raise exception 'INVALID_ITEMS'; end if;
  if v_email is null then select lower(email) into v_email from auth.users where id=v_user_id; end if;
  if v_email is not null and (char_length(v_email)>254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$') then raise exception 'INVALID_EMAIL'; end if;
  for v_item in select x.* from jsonb_to_recordset(p_items) as x(product_id uuid,quantity integer,personalization_size text,personalization_photo text) order by x.product_id loop
    select id,slug,title,price,image_url,stock_quantity, exists(select 1 from public.categories c where c.id = products.category_id and c.slug in ('mini-bouquets','mini-custom-fridge-magnets','custom-keychains','custom-gift-cards','custom-hampers')) as personalized into v_product from public.products where id=v_item.product_id and published and not archived and available for update;
    if not found or (not v_product.personalized and v_product.stock_quantity is not null and v_product.stock_quantity<v_item.quantity) then raise exception 'SOLD_OR_UNAVAILABLE'; end if;
    if v_product.price<=0 then raise exception 'PRICE_ON_REQUEST'; end if;
    if v_product.personalized then
      if p_payment_method <> 'cash_on_delivery' or v_item.quantity is distinct from 1
        or char_length(btrim(coalesce(v_item.personalization_size,''))) not between 2 and 120
        or not exists (
          select 1 from storage.objects o where o.bucket_id='gift-order-photos'
            and o.name=v_item.personalization_photo
            and split_part(o.name,'/',1)=v_user_id::text
            and split_part(o.name,'/',2)=v_product.id::text
        ) then raise exception 'GIFT_PERSONALIZATION_REQUIRED'; end if;
    elsif v_item.personalization_size is not null or v_item.personalization_photo is not null then
      raise exception 'GIFT_PERSONALIZATION_INVALID';
    end if;
    v_subtotal:=v_subtotal+(v_product.price*v_item.quantity);
    v_snapshots:=v_snapshots||jsonb_build_array(jsonb_build_object('product_id',v_product.id,'product_title',v_product.title,'product_slug',v_product.slug,'image_url',v_product.image_url,'unit_price',v_product.price,'quantity',v_item.quantity,'personalization_size',btrim(v_item.personalization_size),'personalization_photo',v_item.personalization_photo));
  end loop;
  insert into public.orders(user_id,customer_name,customer_email,phone,address_line1,address_line2,city,state,postal_code,country,delivery_method,delivery_notes,payment_method,subtotal)
  values(v_user_id,trim(p_customer_name),v_email,trim(p_phone),coalesce(trim(p_address_line1),''),coalesce(trim(p_address_line2),''),coalesce(trim(p_city),''),coalesce(trim(p_state),''),coalesce(trim(p_postal_code),''),coalesce(trim(p_country),''),p_delivery_method,coalesce(trim(p_delivery_notes),''),p_payment_method,v_subtotal) returning id into v_order_id;
  insert into public.order_items(order_id,product_id,product_title,product_slug,image_url,unit_price,quantity,personalization_size,personalization_photo)
  select v_order_id,x.product_id,x.product_title,x.product_slug,x.image_url,x.unit_price,x.quantity,x.personalization_size,x.personalization_photo from jsonb_to_recordset(v_snapshots) as x(product_id uuid,product_title text,product_slug text,image_url text,unit_price numeric,quantity integer,personalization_size text,personalization_photo text);
  update public.products p set stock_quantity=case when p.stock_quantity is null then null else p.stock_quantity-x.quantity end,available=case when p.stock_quantity is null then false else p.stock_quantity>x.quantity end
  from jsonb_to_recordset(v_snapshots) as x(product_id uuid,quantity integer,personalization_size text,personalization_photo text) where p.id=x.product_id and x.personalization_photo is null;
  return v_order_id;
end;
$$;
