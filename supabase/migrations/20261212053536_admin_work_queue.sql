alter table public.orders add column dispatch_due date;
alter table public.custom_order_quotes add column expires_on date;
alter table public.custom_orders add column follow_up_on date;

create table public.admin_order_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders on delete cascade,
  actor_id uuid,
  changes jsonb not null,
  created_at timestamptz not null default now()
);
create index on public.admin_order_history(order_id,created_at desc);
alter table public.admin_order_history enable row level security;
revoke all on public.admin_order_history from public,anon,authenticated;
grant select on public.admin_order_history to authenticated;
create policy "Portal reads order history" on public.admin_order_history for select to authenticated using (private.is_store_portal_user());

create function private.capture_admin_order_history()
returns trigger language plpgsql security definer set search_path='' as $$
declare changes jsonb;
begin
  select jsonb_object_agg(key,jsonb_build_object('before',to_jsonb(old)->key,'after',to_jsonb(new)->key))
  into changes from unnest(array['status','payment_status','payment_method','packaging_status','tracking_number',
    'tracking_carrier','tracking_url','delivery_fee','dispatch_due']) key
  where (to_jsonb(old)->key) is distinct from (to_jsonb(new)->key);
  if changes is not null then
    insert into public.admin_order_history(order_id,actor_id,changes) values(new.id,auth.uid(),changes);
  end if;
  return new;
end;
$$;
revoke all on function private.capture_admin_order_history() from public,anon,authenticated;
create trigger capture_admin_order_history after update on public.orders
for each row execute function private.capture_admin_order_history();

create table public.admin_email_attempts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders on delete cascade,
  request_id uuid references public.custom_orders on delete cascade,
  event text not null,
  message text,
  status text not null default 'pending' check(status in ('pending','sent','failed')),
  created_at timestamptz not null default now(),
  check ((order_id is null) <> (request_id is null))
);
alter table public.admin_email_attempts enable row level security;
revoke all on public.admin_email_attempts from public,anon,authenticated;
grant select,insert,update on public.admin_email_attempts to authenticated;
create policy "Portal reads email attempts" on public.admin_email_attempts for select to authenticated using (private.is_store_portal_user());
create policy "Admins create email attempts" on public.admin_email_attempts for insert to authenticated with check (public.is_store_admin());
create policy "Admins update email attempts" on public.admin_email_attempts for update to authenticated using (public.is_store_admin()) with check (public.is_store_admin());
