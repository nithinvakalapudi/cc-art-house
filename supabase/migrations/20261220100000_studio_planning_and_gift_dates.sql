create table public.studio_materials (
id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name)) between 1 and 120), unit text not null check(length(trim(unit)) between 1 and 30), quantity numeric(12,2) not null check(quantity>=0), reorder_level numeric(12,2) not null check(reorder_level>=0), unit_cost numeric(12,2) not null check(unit_cost>=0), updated_at timestamptz not null default now()
);
create table public.studio_order_costs (
order_id uuid primary key references public.orders(id) on delete cascade, materials numeric(12,2) not null check(materials>=0), labour numeric(12,2) not null check(labour>=0), shipping numeric(12,2) not null check(shipping>=0), other numeric(12,2) not null check(other>=0)
);
alter table public.studio_materials enable row level security;
alter table public.studio_order_costs enable row level security;
grant select,insert,update,delete on public.studio_materials,public.studio_order_costs to authenticated;
create policy studio_materials_read on public.studio_materials for select to authenticated using ((select private.is_store_portal_user()));
create policy studio_costs_read on public.studio_order_costs for select to authenticated using ((select private.is_store_portal_user()));
create policy studio_materials_write on public.studio_materials for all to authenticated using ((select public.is_store_admin())) with check ((select public.is_store_admin()));
create policy studio_costs_write on public.studio_order_costs for all to authenticated using ((select public.is_store_admin())) with check ((select public.is_store_admin()));
create table public.customer_gift_dates (
 user_id uuid primary key references auth.users(id) on delete cascade,
 birthday_month smallint check(birthday_month between 1 and 12), birthday_day smallint check(birthday_day between 1 and 31),
 anniversary_month smallint check(anniversary_month between 1 and 12), anniversary_day smallint check(anniversary_day between 1 and 31),
 opt_in boolean not null default false,
 check((birthday_month is null)=(birthday_day is null)), check((anniversary_month is null)=(anniversary_day is null))
);
alter table public.customer_gift_dates enable row level security;
grant select,insert,update,delete on public.customer_gift_dates to authenticated;
create policy gift_dates_own on public.customer_gift_dates for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());

