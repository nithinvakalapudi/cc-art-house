create table public.wallet_campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 3 and 120),
  reward_type text not null check (reward_type in ('cashback','points')),
  rate numeric(8,2) not null check (rate > 0 and rate <= 100),
  minimum_order_paise bigint not null default 0 check (minimum_order_paise >= 0),
  maximum_reward integer not null check (maximum_reward between 1 and 10000000),
  product_ids uuid[] not null default '{}',
  first_purchase_only boolean not null default false,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  expiry_days integer check (expiry_days between 1 and 3650),
  active boolean not null default false,
  check (ends_at is null or ends_at > starts_at)
);
alter table public.wallet_campaigns enable row level security;
revoke all on public.wallet_campaigns from public,anon,authenticated;
grant select,insert,update on public.wallet_campaigns to authenticated;
create policy "Portal reads reward campaigns" on public.wallet_campaigns for select to authenticated
using ((select private.is_store_portal_user()));
create policy "Admins create reward campaigns" on public.wallet_campaigns for insert to authenticated
with check ((select public.is_store_admin()));
create policy "Admins update reward campaigns" on public.wallet_campaigns for update to authenticated
using ((select public.is_store_admin())) with check ((select public.is_store_admin()));

alter table public.wallet_transactions add column reward_order_id uuid references public.orders(id) on delete restrict,
  add column campaign_id uuid references public.wallet_campaigns(id) on delete restrict,
  add unique (reward_order_id,campaign_id);
alter table public.loyalty_transactions add column reward_order_id uuid references public.orders(id) on delete restrict;

create table public.wallet_reward_reversals (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  reason text not null check (reason in ('cancelled','refunded')),
  created_at timestamptz not null default now()
);
alter table public.wallet_reward_reversals enable row level security;
revoke all on public.wallet_reward_reversals from public,anon,authenticated;
grant select on public.wallet_reward_reversals to authenticated;
create policy "Customers and portal read reward reversals" on public.wallet_reward_reversals for select to authenticated
using ((select auth.uid())=user_id or (select private.is_store_portal_user()));

create function private.record_wallet_order_rewards()
returns trigger language plpgsql security definer set search_path='' as $$
declare campaign public.wallet_campaigns%rowtype; basis bigint; reward integer; expiry timestamptz;
begin
  if new.user_id is null then return new; end if;
  if new.status is not distinct from old.status and new.payment_status is not distinct from old.payment_status then return new; end if;
  if new.status='cancelled' or new.payment_status='refunded' then
    if exists(select 1 from public.wallet_transactions where reward_order_id=new.id)
      or exists(select 1 from public.loyalty_transactions where reward_order_id=new.id) then
      insert into public.wallet_reward_reversals(order_id,user_id,reason)
        values(new.id,new.user_id,case when new.payment_status='refunded' then 'refunded' else 'cancelled' end)
        on conflict(order_id) do nothing;
    end if;
    return new;
  end if;
  if new.status <> 'delivered' or new.payment_status <> 'paid'
    or exists(select 1 from public.wallet_reward_reversals where order_id=new.id) then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended('wallet-reward:' || new.user_id::text,0));
  for campaign in select * from public.wallet_campaigns where active and starts_at<=new.created_at
    and (ends_at is null or ends_at>new.created_at) order by id loop
    if campaign.first_purchase_only and exists (
      select 1 from public.orders where user_id=new.user_id and id<>new.id and status='delivered' and payment_status='paid'
    ) then continue; end if;
    select least(round(new.total*100)::bigint,coalesce(round(sum(i.line_total)*100),0)::bigint) into basis
      from public.order_items i where i.order_id=new.id
        and (cardinality(campaign.product_ids)=0 or i.product_id=any(campaign.product_ids));
    if basis < campaign.minimum_order_paise then continue; end if;
    reward := least(campaign.maximum_reward,floor(basis*campaign.rate/
      case when campaign.reward_type='cashback' then 100 else 10000 end))::integer;
    if reward <= 0 then continue; end if;
    expiry := case when campaign.expiry_days is not null then now()+make_interval(days=>campaign.expiry_days) end;
    if campaign.reward_type='cashback' then
      insert into public.wallet_transactions(user_id,transaction_type,amount,description,expires_at,idempotency_key,reward_order_id,campaign_id)
        values(new.user_id,'cashback',reward,campaign.name,expiry,gen_random_uuid(),new.id,campaign.id)
        on conflict(reward_order_id,campaign_id) do nothing;
    else
      insert into public.loyalty_transactions(user_id,points,description,reference_key,expires_at,reward_order_id)
        values(new.user_id,reward,campaign.name,new.id::text || ':' || campaign.id::text,expiry,new.id)
        on conflict(reference_key) do nothing;
    end if;
  end loop;
  return new;
end;
$$;
revoke all on function private.record_wallet_order_rewards() from public,anon,authenticated;
create trigger record_wallet_order_rewards after update of status,payment_status on public.orders
for each row execute function private.record_wallet_order_rewards();

create or replace function public.wallet_summary(p_user uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
with credits as (
  select w.* from public.wallet_transactions w where w.user_id=p_user
    and not exists(select 1 from public.wallet_reward_reversals r where r.order_id=w.reward_order_id)
), points as (
  select l.* from public.loyalty_transactions l where l.user_id=p_user
    and not exists(select 1 from public.wallet_reward_reversals r where r.order_id=l.reward_order_id)
)
select jsonb_build_object(
  'credit',(select coalesce(sum(amount),0) from credits where expires_at is null or expires_at>now()),
  'cashback',(select coalesce(sum(amount),0) from credits where transaction_type='cashback'),
  'expiring',(select coalesce(sum(amount),0) from credits where expires_at>now() and expires_at<=now()+interval '30 days'),
  'points',(select coalesce(sum(points),0) from points where expires_at is null or expires_at>now())
)
where (select auth.uid())=p_user or (select private.is_store_portal_user());
$$;
