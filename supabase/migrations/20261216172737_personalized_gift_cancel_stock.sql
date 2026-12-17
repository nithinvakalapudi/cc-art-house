create or replace function private.restore_cancelled_order_stock()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status='cancelled' and old.status<>'cancelled' then
    update public.products p set stock_quantity=p.stock_quantity+i.quantity,available=(not p.archived and p.published)
    from public.order_items i where i.order_id=new.id and i.product_id=p.id and p.stock_quantity is not null
      and i.personalization_photo is null;
    if old.promotion_id is not null then update public.store_promotions set redemption_count=greatest(0,redemption_count-1) where id=old.promotion_id; end if;
  end if;
  return new;
end;
$$;
