alter table public.products add column personalization_sizes text[] not null default '{}',
  add constraint product_personalization_sizes_count check (cardinality(personalization_sizes) in (0,4));

create function private.validate_order_item_personalization_size()
returns trigger language plpgsql set search_path='' as $$
begin
  if new.personalization_photo is not null and not exists (
    select 1 from public.products p where p.id=new.product_id
      and new.personalization_size = any(p.personalization_sizes)
  ) then
    raise exception 'GIFT_SIZE_UNAVAILABLE';
  end if;
  return new;
end;
$$;
revoke all on function private.validate_order_item_personalization_size() from public, anon, authenticated;
create trigger validate_order_item_personalization_size before insert on public.order_items
for each row execute function private.validate_order_item_personalization_size();
