alter table public.orders add column first_dispatched_at timestamptz;
create function private.capture_first_dispatch()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    new.first_dispatched_at := old.first_dispatched_at;
  else
    new.first_dispatched_at := null;
  end if;
  if new.first_dispatched_at is null and (new.status = 'shipped' or new.packaging_status = 'dispatched') then
    new.first_dispatched_at := now();
  end if;
  return new;
end;
$$;
create trigger capture_first_dispatch before insert or update on public.orders
for each row execute function private.capture_first_dispatch();

create table public.shop_search_activity (
  id bigint generated always as identity primary key,
  session_id uuid not null,
  term text not null,
  no_results boolean not null,
  created_at timestamptz not null default now()
);
create index shop_search_activity_recent on public.shop_search_activity(created_at);
create index shop_search_activity_session on public.shop_search_activity(session_id,created_at);
alter table public.shop_search_activity enable row level security;
revoke all on public.shop_search_activity from public, anon, authenticated;
grant select on public.shop_search_activity to authenticated;
create policy "Admin reads shop search insights" on public.shop_search_activity for select to authenticated
using (private.is_store_portal_user());

create function public.record_shop_search(p_session uuid,p_term text,p_empty boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare normalized text := lower(trim(p_term));
begin
  if p_session is null or p_empty is null or normalized is null or length(normalized) not between 2 and 60
    or normalized !~ '^[[:alpha:] -]+$' then return; end if;
  perform pg_advisory_xact_lock(hashtextextended('shop-search:' || p_session::text,0));
  if (select count(*) from public.shop_search_activity where session_id=p_session and created_at > now()-interval '1 minute') >= 10
    or exists(select 1 from public.shop_search_activity where session_id=p_session and term=normalized
      and no_results=p_empty and created_at > now()-interval '1 minute') then return; end if;
  insert into public.shop_search_activity(session_id,term,no_results) values(p_session,normalized,p_empty);
end;
$$;
revoke all on function public.record_shop_search(uuid,text,boolean) from public;
grant execute on function public.record_shop_search(uuid,text,boolean) to anon, authenticated;

create function public.admin_commerce_insights(p_days integer)
returns jsonb language sql stable security invoker set search_path = '' as $$
with bounds as (
  select (date_trunc('day',now() at time zone 'Asia/Kolkata') -
    (case when p_days=30 then 29 else 6 end)*interval '1 day') at time zone 'Asia/Kolkata' as start_at
), recent as (
  select id,user_id,total,status,payment_status,payment_method,state,created_at,first_dispatched_at
  from public.orders where created_at >= (select start_at from bounds)
), search_events as (
  select s.term,s.session_id,s.no_results,exists (
    select 1 from public.customer_activity a where a.session_id=s.session_id and a.event='cart_added'
      and a.created_at >= s.created_at and a.created_at < s.created_at + interval '30 minutes'
      and a.created_at < coalesce((select min(n.created_at) from public.shop_search_activity n
        where n.session_id=s.session_id and n.created_at>s.created_at), 'infinity'::timestamptz)
  ) and not s.no_results as added
  from public.shop_search_activity s where s.created_at >= (select start_at from bounds)
), searches as (
  select term,count(distinct session_id) as sessions,count(distinct session_id) filter(where no_results) as empty,
    count(distinct session_id) filter(where added) as added
  from search_events group by term order by sessions desc,term limit 50
), inventory as (
  select p.id,p.title,floor(extract(epoch from now()-p.created_at)/86400) as age,
    (select count(distinct a.session_id) from public.customer_activity a where a.event='cart_added'
      and a.artwork=p.title and a.created_at >= (select start_at from bounds)) as adds,
    (select count(*) from public.order_items i join recent r on r.id=i.order_id
      where i.product_id=p.id and r.status <> 'cancelled') as orders
  from public.products p where p.published and not p.archived and p.available
  order by p.created_at limit 100
), buyers as (
  select r.user_id,min(r.created_at) as first_in_window,count(*) as orders
  from recent r where r.payment_status='paid' and r.status <> 'cancelled' group by r.user_id
), buyer_details as (
  select b.*, previous.created_at as previous_order_at
  from buyers b left join lateral (
    select o.created_at from public.orders o where o.user_id=b.user_id and o.payment_status='paid'
      and o.status <> 'cancelled' and o.created_at<b.first_in_window order by o.created_at desc limit 1
  ) previous on true
), repeat_categories as (
  select c.name,count(distinct r.id) as orders
  from recent r join buyer_details b on b.user_id=r.user_id
  join public.order_items i on i.order_id=r.id join public.products p on p.id=i.product_id
  join public.categories c on c.id=p.category_id
  where b.previous_order_at is not null and r.payment_status='paid' and r.status<>'cancelled'
  group by c.name order by orders desc,c.name
)
select jsonb_build_object(
  'paid',coalesce((select sum(total) from recent where payment_status='paid'),0),
  'refunded',coalesce((select sum(total) from recent where payment_status='refunded'),0),
  'pending_cod',coalesce((select sum(total) from recent where payment_method='cash_on_delivery'
    and payment_status in ('unpaid','pending') and status<>'cancelled'),0),
  'average', (select avg(total) from recent where payment_status='paid'),
  'orders',coalesce((select jsonb_agg(to_jsonb(r) - 'user_id') from
    (select * from recent order by created_at desc limit 200) r),'[]'::jsonb),
  'cancelled',(select count(*) from recent where status='cancelled'),
  'delivered_unpaid',(select count(*) from recent where status='delivered' and payment_method='cash_on_delivery' and payment_status in ('unpaid','pending')),
  'dispatch_hours',(select avg(extract(epoch from first_dispatched_at-created_at)/3600) from recent where first_dispatched_at is not null),
  'inventory',coalesce((select jsonb_agg(to_jsonb(inventory) order by age desc) from inventory),'[]'::jsonb),
  'searches',coalesce((select jsonb_agg(to_jsonb(searches) order by sessions desc,term) from searches),'[]'::jsonb),
  'first_time',(select count(*) from buyer_details where previous_order_at is null),
  'returning',(select count(*) from buyer_details where previous_order_at is not null),
  'repeat_days',(select avg(extract(epoch from first_in_window-previous_order_at)/86400) from buyer_details),
  'repeat_categories',coalesce((select jsonb_agg(to_jsonb(repeat_categories) order by orders desc,name) from repeat_categories),'[]'::jsonb),
  'repeat_buyers',coalesce((select jsonb_agg(to_jsonb(b)) from
    (select * from buyer_details where previous_order_at is not null order by first_in_window desc limit 100) b),'[]'::jsonb),
  'states',coalesce((select jsonb_agg(to_jsonb(s) order by orders desc,state) from (
    select state,count(*) as orders,count(*) filter(where status='cancelled') as cancelled,
      count(*) filter(where status='delivered' and payment_method='cash_on_delivery' and payment_status in ('unpaid','pending')) as delivered_unpaid
    from recent group by state having count(*)>=5
  ) s),'[]'::jsonb)
)
where private.is_store_portal_user();
$$;
revoke all on function public.admin_commerce_insights(integer) from public, anon;
grant execute on function public.admin_commerce_insights(integer) to authenticated;
