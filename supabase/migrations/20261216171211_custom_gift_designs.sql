alter table public.custom_orders add column if not exists gift_product_id uuid references public.products(id) on delete restrict;

insert into public.categories (slug, name, published, sort_order) values
  ('mini-bouquets', 'Mini bouquets', true, 101),
  ('mini-custom-fridge-magnets', 'Mini custom fridge magnets', true, 102),
  ('custom-keychains', 'Custom keychains', true, 103),
  ('custom-gift-cards', 'Custom gift cards', true, 104),
  ('custom-hampers', 'Custom hampers', true, 105)
on conflict (slug) do update set published = true;

create or replace function private.guard_custom_order_customer_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  design record;
begin
  if not (select public.is_store_admin()) then
    if new.user_id is distinct from (select auth.uid()) then
      raise exception 'CUSTOM_ORDER_OWNER_MISMATCH' using errcode = '42501';
    end if;
    new.estimated_price := 0;
    new.pricing_snapshot := '{"status":"quote_pending"}'::jsonb;
    new.production_status := 'submitted';
    new.payment_status := 'unpaid';
    new.created_at := now();
    new.updated_at := now();
  end if;

  if new.gift_product_id is not null then
    select p.title, p.price, c.name into design
    from public.products p join public.categories c on c.id = p.category_id
    where p.id = new.gift_product_id and p.published and not p.archived and p.available
      and p.price > 0 and c.published and c.slug in
        ('mini-bouquets','mini-custom-fridge-magnets','custom-keychains','custom-gift-cards','custom-hampers');
    if not found or char_length(btrim(coalesce(new.dimensions,''))) < 2 then
      raise exception 'GIFT_DESIGN_OR_SIZE_UNAVAILABLE' using errcode = '23514';
    end if;
    new.painting_type := design.name;
    new.size := new.dimensions;
    new.estimated_price := design.price;
    new.pricing_snapshot := jsonb_build_object('status','fixed_price','design',design.title,'price',design.price);
    new.production_status := 'submitted';
    new.payment_status := 'unpaid';
  end if;
  return new;
end;
$$;

insert into public.products (category_id, slug, title, description, price, image_url, authenticity_code, reservation_enabled)
select id, 'antique-gold-oval-photo-magnet', 'Antique gold oval photo magnet',
  'A decorative black and antique-gold frame with an oval opening for your own photo.',
  0, '/artist-gallery/antique-gold-oval-photo-magnet.jpg', 'CCA-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)), false
from public.categories where slug = 'mini-custom-fridge-magnets'
on conflict (slug) do nothing;
