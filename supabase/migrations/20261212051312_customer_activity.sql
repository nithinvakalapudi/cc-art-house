create table public.customer_activity (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  event text not null check (event in ('active','cart_added','cart_removed','checkout_started','order_placed')),
  user_id uuid references auth.users(id) on delete cascade,
  guest_id uuid,
  session_id uuid,
  customer_email text,
  artwork text,
  order_id uuid,
  check ((user_id is null) <> (guest_id is null))
);

create index customer_activity_recent on public.customer_activity (created_at desc);
create index customer_activity_event_recent on public.customer_activity (event, created_at desc);
alter table public.customer_activity enable row level security;
revoke all on public.customer_activity from public, anon, authenticated;
grant select on public.customer_activity to authenticated;
create policy "Admin can read customer activity" on public.customer_activity for select to authenticated
using (exists (
  select 1 from public.user_roles where user_id = (select auth.uid()) and role in ('owner','admin','viewer')
));

create function public.record_customer_activity(p_event text, p_guest uuid, p_product uuid default null, p_order uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  artwork_title text;
begin
  if p_event is null or p_event not in ('active','cart_added','cart_removed','checkout_started','order_placed')
    or (actor is null and p_guest is null) then
    return;
  end if;

  if p_event = 'order_placed' then
    update public.customer_activity set session_id = p_guest
      where order_id = p_order and user_id = actor and event = 'order_placed'
        and session_id is null and created_at > now() - interval '1 hour';
    return;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(coalesce(actor,p_guest)::text, 0));
  if (select count(*) from public.customer_activity
    where created_at > now() - interval '1 minute'
      and (user_id = actor or guest_id = p_guest)) >= 30 then return; end if;

  if p_event in ('cart_added','cart_removed') then
    select title into artwork_title from public.products
      where id = p_product and published and not archived;
    if artwork_title is null then return; end if;
  end if;

  insert into public.customer_activity(event,user_id,guest_id,session_id,customer_email,artwork)
    values (p_event,actor,case when actor is null then p_guest end,p_guest,auth.jwt()->>'email',artwork_title);
end;
$$;
revoke all on function public.record_customer_activity(text,uuid,uuid,uuid) from public;
grant execute on function public.record_customer_activity(text,uuid,uuid,uuid) to anon, authenticated;

create function private.record_order_placed_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.user_id is not null then
    insert into public.customer_activity(event,user_id,customer_email,order_id)
      values ('order_placed',new.user_id,new.customer_email,new.id);
  end if;
  return new;
end;
$$;
revoke all on function private.record_order_placed_activity() from public, anon, authenticated;
create trigger record_order_placed_activity after insert on public.orders
  for each row execute function private.record_order_placed_activity();

create function public.customer_activity_today()
returns jsonb language sql stable security invoker set search_path = '' as $$
  with bounds as (
    select date_trunc('day', now() at time zone 'Asia/Kolkata') as day
  ), latest as (
    select distinct on (coalesce(user_id, guest_id), user_id is null)
      user_id, guest_id, customer_email as email, created_at as last_seen
    from public.customer_activity cross join bounds
    where created_at >= day at time zone 'Asia/Kolkata'
      and created_at < (day + interval '1 day') at time zone 'Asia/Kolkata'
    order by coalesce(user_id, guest_id), user_id is null, created_at desc, id desc
  )
  select jsonb_build_object(
    'customers', (select count(*) from latest where user_id is not null),
    'guests', (select count(*) from latest where guest_id is not null),
    'recent_customers', coalesce((select jsonb_agg(to_jsonb(customer) order by last_seen desc)
      from (select user_id,email,last_seen from latest where user_id is not null order by last_seen desc limit 200) customer), '[]'::jsonb)
  );
$$;
revoke all on function public.customer_activity_today() from public, anon;
grant execute on function public.customer_activity_today() to authenticated;

create index customer_activity_actor_recent on public.customer_activity(user_id, created_at desc);
create index customer_activity_guest_recent on public.customer_activity(guest_id, created_at desc);
create index customer_activity_order on public.customer_activity(order_id) where order_id is not null;

create view public.customer_activity_timeline with (security_invoker=true) as
select * from (
select 'activity-' || id as id, created_at, event, user_id, guest_id, customer_email, artwork, order_id,
  null::uuid as request_id
from public.customer_activity
union all
select 'diagnostic-' || id, created_at, event, customer_id, null, null, null, order_id, null
from public.checkout_diagnostics
where event in ('delivery_lookup_failed','delivery_unpriced','item_unavailable','coupon_rejected',
  'order_rejected','order_confirmation_failed','price_requires_quote','gift_wrap_requires_quote')
union all
select 'request-' || id, created_at, 'request_received', user_id, null, email, painting_type, null, id
from public.custom_orders
union all
select 'quote-' || q.id, q.created_at, 'quote_sent', o.user_id, null, o.email, o.painting_type, null, o.id
from public.custom_order_quotes q join public.custom_orders o on o.id=q.custom_order_id
union all
select 'accepted-' || q.id, q.customer_responded_at, 'quote_accepted', o.user_id, null, o.email, o.painting_type, null, o.id
from public.custom_order_quotes q join public.custom_orders o on o.id=q.custom_order_id
where q.status='accepted' and q.customer_responded_at is not null
) timeline
where exists (select 1 from public.user_roles where user_id=auth.uid() and role in ('owner','admin','viewer'));
revoke all on public.customer_activity_timeline from public, anon, authenticated;
grant select on public.customer_activity_timeline to authenticated;

create function public.customer_insights(p_start timestamptz, p_end timestamptz)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with activity as (
    select * from public.customer_activity where created_at >= p_start and created_at < p_end
  ), carts as (
    select session_id,min(created_at) as at from activity where event='cart_added' group by session_id
  ), checkouts as (
    select a.session_id,min(a.created_at) as at from activity a join carts c using(session_id)
    where a.event='checkout_started' and a.created_at >= c.at group by a.session_id
  ), conversions as (
    select distinct a.session_id from activity a join checkouts c using(session_id)
    where a.event='order_placed' and a.created_at >= c.at
  ), demand as (
    select artwork, (select bool_or(p.available) from public.products p where p.title=activity.artwork and p.published and not p.archived) as available, count(distinct session_id) filter(where event='cart_added') as adds,
      count(distinct session_id) filter(where event='cart_removed') as removals
    from activity where artwork is not null group by artwork order by adds desc, artwork limit 10
  ), summary as (
    select event,count(*) as total from public.customer_activity_timeline
    where created_at >= p_start and created_at < p_end group by event
  )
  select jsonb_build_object(
    'carts',(select count(*) from carts),
    'checkouts',(select count(*) from checkouts),
    'orders',(select count(*) from conversions),
    'demand',coalesce((select jsonb_agg(to_jsonb(demand) order by adds desc, artwork) from demand),'[]'::jsonb),
    'totals',coalesce((select jsonb_object_agg(event,total) from summary),'{}'::jsonb),
    'hours_to_quote',(select round(avg(extract(epoch from q.created_at-o.created_at)/3600)::numeric,1)
      from public.custom_order_quotes q join public.custom_orders o on o.id=q.custom_order_id
      where q.created_at >= p_start and q.created_at < p_end and q.created_at >= o.created_at)
  )
  where exists (select 1 from public.user_roles where user_id=auth.uid() and role in ('owner','admin','viewer'));
$$;
revoke all on function public.customer_insights(timestamptz,timestamptz) from public, anon;
grant execute on function public.customer_insights(timestamptz,timestamptz) to authenticated;
