create extension if not exists pg_cron;
alter table public.orders drop constraint orders_cancelled_by_check;
alter table public.orders add constraint orders_cancelled_by_check
  check (cancelled_by is null or cancelled_by in ('customer','admin','system'));

create function private.expire_wallet_orders()
returns integer language plpgsql security definer set search_path='' as $$
declare expired integer;
begin
  with due as (
    select o.id from public.orders o
    where o.status='pending_confirmation' and o.payment_status='unpaid'
      and o.payment_method='cash_on_delivery' and o.created_at <= now()-interval '48 hours'
      and exists(select 1 from public.wallet_reservations r where r.order_id=o.id and r.status='reserved')
    order by o.created_at limit 100 for update of o skip locked
  )
  update public.orders o set status='cancelled', cancelled_by='system', cancelled_at=now(),
    cancellation_reason='Unconfirmed wallet order expired after 48 hours.', updated_at=now()
  from due where o.id=due.id;
  get diagnostics expired=row_count;
  return expired;
end;
$$;
revoke all on function private.expire_wallet_orders() from public,anon,authenticated;
select cron.schedule('expire-wallet-orders','*/10 * * * *','select private.expire_wallet_orders()');
