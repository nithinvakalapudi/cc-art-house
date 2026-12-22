create table public.studio_gift_cards (
 id uuid primary key default gen_random_uuid(), code uuid not null unique default gen_random_uuid(), amount integer not null check(amount between 100 and 10000000), expires_at timestamptz not null, issued_by uuid not null references auth.users(id), redeemed_by uuid references auth.users(id), redeemed_at timestamptz, created_at timestamptz not null default now(), check((redeemed_by is null)=(redeemed_at is null))
);
alter table public.studio_gift_cards enable row level security;
grant select on public.studio_gift_cards to authenticated;
create policy gift_card_admin_read on public.studio_gift_cards for select to authenticated using ((select public.is_store_admin()));
create function private.issue_studio_gift_card(p_amount integer,p_expiry timestamptz) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if not public.is_store_admin() or auth.uid() is null then raise exception 'Unauthorized'; end if;
 if p_expiry<=now() then raise exception 'Invalid expiry'; end if;
 insert into public.studio_gift_cards(amount,expires_at,issued_by) values(p_amount,p_expiry,auth.uid()) returning code into result;
 return result;
end $$;
create function private.redeem_studio_gift_card(p_code uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare card public.studio_gift_cards%rowtype; actor uuid:=auth.uid();
begin
 if actor is null then return false; end if;
 update public.studio_gift_cards set redeemed_by=actor,redeemed_at=now() where code=p_code and redeemed_by is null and expires_at>now() returning * into card;
 if not found then return false; end if;
 insert into public.wallet_transactions(user_id,transaction_type,amount,description,expires_at,idempotency_key) values(actor,'promotion',card.amount,'Studio digital gift card',card.expires_at,card.id);
 return true;
end $$;
create function public.issue_studio_gift_card(p_amount integer,p_expiry timestamptz) returns uuid language sql security invoker set search_path='' as $$select private.issue_studio_gift_card(p_amount,p_expiry)$$;
create function public.redeem_studio_gift_card(p_code uuid) returns boolean language sql security invoker set search_path='' as $$select private.redeem_studio_gift_card(p_code)$$;
revoke all on function private.issue_studio_gift_card(integer,timestamptz),private.redeem_studio_gift_card(uuid),public.issue_studio_gift_card(integer,timestamptz),public.redeem_studio_gift_card(uuid) from public,anon,authenticated;
grant execute on function private.issue_studio_gift_card(integer,timestamptz),private.redeem_studio_gift_card(uuid),public.issue_studio_gift_card(integer,timestamptz),public.redeem_studio_gift_card(uuid) to authenticated;
create table public.occasion_reward_settings(id boolean primary key default true check(id),enabled boolean not null default false,amount integer not null default 10000 check(amount between 100 and 100000),expiry_days integer not null default 30 check(expiry_days between 1 and 365));
insert into public.occasion_reward_settings(id) values(true);
alter table public.occasion_reward_settings enable row level security;
grant select,update on public.occasion_reward_settings to authenticated;
create policy occasion_settings_read on public.occasion_reward_settings for select to authenticated using ((select private.is_store_portal_user()));
create policy occasion_settings_write on public.occasion_reward_settings for update to authenticated using ((select public.is_store_admin())) with check ((select public.is_store_admin()));
create table public.occasion_reward_log(user_id uuid not null references auth.users(id),occasion text not null check(occasion in ('birthday','anniversary')),year integer not null,primary key(user_id,occasion,year));
alter table public.occasion_reward_log enable row level security;
create function private.issue_occasion_rewards(p_qa uuid default null) returns integer language plpgsql security definer set search_path='' as $$
declare cfg public.occasion_reward_settings%rowtype; today date:=(now() at time zone 'Asia/Kolkata')::date; r record; n integer:=0;
begin
 select * into cfg from public.occasion_reward_settings where id;
 if not cfg.enabled then return 0; end if;
 for r in select d.user_id,v.occasion from public.customer_gift_dates d cross join lateral(values('birthday',d.birthday_month,d.birthday_day),('anniversary',d.anniversary_month,d.anniversary_day)) v(occasion,month,day) where d.opt_in and (p_qa is null or d.user_id=p_qa) and v.month=extract(month from today) and v.day=extract(day from today)
 loop
 insert into public.occasion_reward_log values(r.user_id,r.occasion,extract(year from today)::integer) on conflict do nothing;
 if found then
 insert into public.wallet_transactions(user_id,transaction_type,amount,description,expires_at,idempotency_key) values(r.user_id,'promotion',cfg.amount,initcap(r.occasion)||' offer',now()+make_interval(days=>cfg.expiry_days),gen_random_uuid()); n:=n+1;
 end if;
 end loop;
 return n;
end $$;
revoke all on function private.issue_occasion_rewards(uuid) from public,anon,authenticated;
select cron.schedule('cc-occasion-rewards','5 19 * * *','select private.issue_occasion_rewards()');

