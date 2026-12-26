alter table public.orders add column gift_packing_fee numeric(12,2) not null default 0;
alter table public.orders add constraint orders_gift_packing_fee_valid check (gift_packing_fee in (0, 50));
alter table public.orders alter column total set expression as (subtotal - discount_amount + delivery_fee + gift_packing_fee);

create function private.price_gift_packing() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.gift_packing_fee := case when new.gift_wrap then 50 else 0 end;
  elsif new.gift_wrap is distinct from old.gift_wrap then
    new.gift_packing_fee := case when new.gift_wrap then 50 else 0 end;
  end if;
  return new;
end;
$$;

create trigger price_gift_packing before insert or update of gift_wrap on public.orders
for each row execute function private.price_gift_packing();
