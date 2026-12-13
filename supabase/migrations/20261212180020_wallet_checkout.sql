alter table public.orders add column wallet_applied_paise integer not null default 0 check (wallet_applied_paise >= 0),
  add column loyalty_applied_points integer not null default 0 check (loyalty_applied_points >= 0);

create table public.wallet_reservations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  credit_id uuid references public.wallet_transactions(id) on delete restrict,
  points_id uuid references public.loyalty_transactions(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  status text not null default 'reserved' check (status in ('reserved','spent','released')),
  created_at timestamptz not null default now(),
  check ((credit_id is null) <> (points_id is null))
);
create index on public.wallet_reservations(order_id);
create index on public.wallet_reservations(credit_id) where status<>'released';
create index on public.wallet_reservations(points_id) where status<>'released';
alter table public.wallet_reservations enable row level security;
revoke all on public.wallet_reservations from public,anon,authenticated;
grant select on public.wallet_reservations to authenticated;
create policy "Customer and portal read redemptions" on public.wallet_reservations for select to authenticated
using (user_id=(select auth.uid()) or (select private.is_store_portal_user()));

create function private.checkout_with_wallet(
  p_attempt_id uuid,p_details jsonb,p_items jsonb,p_gift_wrap boolean,p_gift_message text,p_promo_code text,
  p_credit integer,p_points integer
) returns uuid language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  order_ref uuid;
  remaining integer;
  lot record;
  used integer;
begin
  if actor is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_credit is null or p_points is null or p_credit not between 0 and 10000000
    or p_points not between 0 and 100000 or mod(p_points,100)<>0
    or (p_credit=0 and p_points=0) then raise exception 'WALLET_INVALID'; end if;
  if coalesce(p_details->>'payment_method','') <> 'cash_on_delivery' then raise exception 'WALLET_COD_ONLY'; end if;

  perform pg_advisory_xact_lock(hashtextextended('wallet-reward:' || actor::text,0));
  perform pg_advisory_xact_lock(hashtextextended('checkout:' || actor::text || ':' || p_attempt_id::text,0));
  select order_id into order_ref from private.checkout_attempts where user_id=actor and attempt_id=p_attempt_id;
  if found then
    if not exists(select 1 from public.orders where id=order_ref and user_id=actor
      and wallet_applied_paise=p_credit and loyalty_applied_points=p_points) then raise exception 'WALLET_ATTEMPT_MISMATCH'; end if;
    return order_ref;
  end if;
  order_ref := private.create_checkout_order_once(p_attempt_id,p_details,p_items,p_gift_wrap,p_gift_message,p_promo_code);
  -- Keep a positive COD amount and leave delivery charges payable on delivery.
  if not exists (select 1 from public.orders o where o.id=order_ref
    and (p_credit + p_points*10) < round((o.total-o.delivery_fee)*100)) then raise exception 'WALLET_LIMIT'; end if;

  remaining := p_credit;
  for lot in select w.id,w.amount-coalesce((select sum(r.quantity) from public.wallet_reservations r
      where r.credit_id=w.id and r.status<>'released'),0) as available
    from public.wallet_transactions w where w.user_id=actor
      and (w.expires_at is null or w.expires_at>now())
      and not exists(select 1 from public.wallet_reward_reversals x where x.order_id=w.reward_order_id)
    order by w.expires_at nulls last,w.created_at,w.id loop
    exit when remaining=0;
    used := least(remaining,lot.available);
    if used<=0 then continue; end if;
    insert into public.wallet_reservations(order_id,user_id,credit_id,quantity) values(order_ref,actor,lot.id,used);
    remaining := remaining-used;
  end loop;
  if remaining<>0 then raise exception 'WALLET_INSUFFICIENT'; end if;

  remaining := p_points;
  for lot in select w.id,w.points-coalesce((select sum(r.quantity) from public.wallet_reservations r
      where r.points_id=w.id and r.status<>'released'),0) as available
    from public.loyalty_transactions w where w.user_id=actor
      and (w.expires_at is null or w.expires_at>now())
      and not exists(select 1 from public.wallet_reward_reversals x where x.order_id=w.reward_order_id)
    order by w.expires_at nulls last,w.created_at,w.id loop
    exit when remaining=0;
    used := least(remaining,lot.available);
    if used<=0 then continue; end if;
    insert into public.wallet_reservations(order_id,user_id,points_id,quantity) values(order_ref,actor,lot.id,used);
    remaining := remaining-used;
  end loop;
  if remaining<>0 then raise exception 'WALLET_INSUFFICIENT'; end if;

  update public.orders set wallet_applied_paise=p_credit,loyalty_applied_points=p_points where id=order_ref;
  return order_ref;
end;
$$;
create function public.checkout_with_wallet(
  p_attempt_id uuid,p_details jsonb,p_items jsonb,p_gift_wrap boolean,p_gift_message text,p_promo_code text,
  p_credit integer,p_points integer
) returns uuid language sql security invoker set search_path='' as $$
  select private.checkout_with_wallet(p_attempt_id,p_details,p_items,p_gift_wrap,p_gift_message,p_promo_code,p_credit,p_points);
$$;
revoke all on function private.checkout_with_wallet(uuid,jsonb,jsonb,boolean,text,text,integer,integer),
  public.checkout_with_wallet(uuid,jsonb,jsonb,boolean,text,text,integer,integer) from public,anon,authenticated;
grant execute on function private.checkout_with_wallet(uuid,jsonb,jsonb,boolean,text,text,integer,integer),
  public.checkout_with_wallet(uuid,jsonb,jsonb,boolean,text,text,integer,integer) to authenticated;

create function private.settle_wallet_reservations()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.wallet_applied_paise=0 and new.loyalty_applied_points=0 then return new; end if;
  if new.payment_method <> 'cash_on_delivery' then raise exception 'WALLET_COD_ONLY'; end if;
  if new.status='cancelled' or new.payment_status='refunded' then
    update public.wallet_reservations set status='released' where order_id=new.id and status<>'released';
  elsif new.payment_status='paid' then
    if exists(select 1 from public.wallet_reservations where order_id=new.id and status='released') then
      raise exception 'WALLET_RESERVATION_RELEASED';
    end if;
    update public.wallet_reservations set status='spent' where order_id=new.id and status='reserved';
  end if;
  return new;
end;
$$;
revoke all on function private.settle_wallet_reservations() from public,anon,authenticated;
create trigger settle_wallet_reservations after update of status,payment_status,payment_method on public.orders
for each row execute function private.settle_wallet_reservations();

create or replace function public.wallet_summary(p_user uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
with credits as (
  select w.*, greatest(w.amount-coalesce((select sum(r.quantity) from public.wallet_reservations r
    where r.credit_id=w.id and r.status<>'released'),0),0) as remaining
  from public.wallet_transactions w where w.user_id=p_user
    and not exists(select 1 from public.wallet_reward_reversals x where x.order_id=w.reward_order_id)
), points as (
  select w.*, greatest(w.points-coalesce((select sum(r.quantity) from public.wallet_reservations r
    where r.points_id=w.id and r.status<>'released'),0),0) as remaining
  from public.loyalty_transactions w where w.user_id=p_user
    and not exists(select 1 from public.wallet_reward_reversals x where x.order_id=w.reward_order_id)
)
select jsonb_build_object(
  'credit',(select coalesce(sum(remaining),0) from credits where expires_at is null or expires_at>now()),
  'cashback',(select coalesce(sum(amount),0) from credits where transaction_type='cashback'),
  'expiring',(select coalesce(sum(remaining),0) from credits where expires_at>now() and expires_at<=now()+interval '30 days'),
  'points',(select coalesce(sum(remaining),0) from points where expires_at is null or expires_at>now())
)
where (select auth.uid())=p_user or (select private.is_store_portal_user());
$$;

-- Keep the original order total for accounting; subtract wallet tender only from COD collection.
create function private.guard_wallet_tender()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' and (new.wallet_applied_paise,new.loyalty_applied_points)
    is distinct from (old.wallet_applied_paise,old.loyalty_applied_points) then
    if new.wallet_applied_paise <> coalesce((select sum(quantity) from public.wallet_reservations where order_id=new.id and credit_id is not null and status='reserved'),0)
      or new.loyalty_applied_points <> coalesce((select sum(quantity) from public.wallet_reservations where order_id=new.id and points_id is not null and status='reserved'),0)
    then raise exception 'WALLET_TENDER_MISMATCH'; end if;
  end if;
  return new;
end; $$;
revoke all on function private.guard_wallet_tender() from public,anon,authenticated;
create trigger guard_wallet_tender before update of wallet_applied_paise,loyalty_applied_points on public.orders
for each row execute function private.guard_wallet_tender();

create or replace function private.create_razorpay_attempt(p_order_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare o public.orders%rowtype; attempt uuid; paise bigint;
begin
  select * into o from public.orders where id=p_order_id and user_id=auth.uid() for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if o.wallet_applied_paise>0 or o.loyalty_applied_points>0 then raise exception 'WALLET_COD_ONLY'; end if;
  if o.status='cancelled' then raise exception 'ORDER_CANCELLED'; end if;
  if not o.delivery_priced then raise exception 'DELIVERY_PRICE_REQUIRED'; end if;
  if o.gift_wrap then raise exception 'GIFT_OPTIONS_NEED_CONFIRMATION'; end if;
  if o.payment_status='paid' then raise exception 'ALREADY_PAID'; end if;
  paise:=round(o.total*100)::bigint;
  if paise<100 then raise exception 'INVALID_PAYMENT_AMOUNT'; end if;
  insert into public.razorpay_payment_attempts(order_id,user_id,amount_paise)
    values(o.id,o.user_id,paise) returning id into attempt;
  return jsonb_build_object('attempt_id',attempt,'amount',paise,'currency','INR');
end; $$;
