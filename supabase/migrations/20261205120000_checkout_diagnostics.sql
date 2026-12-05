create table public.checkout_diagnostics (
  id bigint generated always as identity primary key,
  customer_id uuid not null references auth.users(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  event text not null,
  created_at timestamptz not null default now()
);

create index checkout_diagnostics_customer_recent on public.checkout_diagnostics(customer_id, created_at desc);
create index checkout_diagnostics_recent on public.checkout_diagnostics(created_at desc);
alter table public.checkout_diagnostics enable row level security;
revoke all on public.checkout_diagnostics from public, anon, authenticated;
grant select on public.checkout_diagnostics to authenticated;
create policy "Admin portal can read checkout diagnostics"
on public.checkout_diagnostics for select to authenticated
using (exists (
  select 1 from public.user_roles
  where user_id = (select auth.uid()) and role in ('owner', 'admin', 'viewer')
));

create function public.record_checkout_diagnostic(p_event text, p_order_id uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_customer uuid := auth.uid();
begin
  if v_customer is null or p_event is null or p_event not in (
    'checkout_started', 'delivery_unpriced', 'gift_wrap_requires_quote',
    'item_unavailable', 'price_requires_quote', 'coupon_rejected',
    'order_rejected', 'order_confirmation_failed', 'order_received',
    'payment_closed', 'payment_start_failed', 'payment_verification_failed',
    'payment_verified', 'payment_declined', 'delivery_lookup_failed'
  ) then return; end if;

  if p_order_id is not null and not exists (
    select 1 from public.orders where id = p_order_id and user_id = v_customer
  ) then return; end if;
  if p_event like 'payment_%' and p_order_id is null then return; end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('checkout-diagnostics:' || v_customer::text, 0));
  if (select count(*) from public.checkout_diagnostics
      where customer_id = v_customer and created_at > now() - interval '1 minute') >= 30
  then return; end if;

  insert into public.checkout_diagnostics(customer_id, order_id, event)
  values (v_customer, p_order_id, p_event);
end;
$$;
revoke all on function public.record_checkout_diagnostic(text, uuid) from public, anon;
grant execute on function public.record_checkout_diagnostic(text, uuid) to authenticated;
