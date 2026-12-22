create table public.referral_codes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code uuid not null unique default gen_random_uuid()
);
create table public.customer_referrals (
  user_id uuid primary key references auth.users(id),
  referrer_id uuid not null references auth.users(id),
  rewarded_order_id uuid unique references public.orders(id),
  created_at timestamptz not null default now(),
  check (user_id <> referrer_id)
);
alter table public.referral_codes enable row level security;
alter table public.customer_referrals enable row level security;
grant select on public.referral_codes, public.customer_referrals to authenticated;
create policy own_code on public.referral_codes for select to authenticated using (user_id=auth.uid());
create policy own_referral on public.customer_referrals for select to authenticated using (user_id=auth.uid() or referrer_id=auth.uid());
create function private.get_referral_code() returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if auth.uid() is null then raise exception 'Sign in first'; end if;
 insert into public.referral_codes(user_id) values(auth.uid()) on conflict(user_id) do nothing;
 select code into result from public.referral_codes where user_id=auth.uid();
 return result;
end $$;
create function private.claim_referral(p_code uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare inviter uuid; actor uuid:=auth.uid();
begin
 if actor is null then return false; end if;
 perform pg_advisory_xact_lock(hashtextextended('referral:'||actor::text,0));
 select user_id into inviter from public.referral_codes where code=p_code;
 if inviter is null or inviter=actor or exists(select 1 from public.orders where user_id=actor) then return false; end if;
 insert into public.customer_referrals(user_id,referrer_id) values(actor,inviter) on conflict(user_id) do nothing;
 return exists(select 1 from public.customer_referrals where user_id=actor and referrer_id=inviter);
end $$;
create function public.get_referral_code() returns uuid language sql security invoker set search_path='' as $$ select private.get_referral_code() $$;
create function public.claim_referral(p_code uuid) returns boolean language sql security invoker set search_path='' as $$ select private.claim_referral(p_code) $$;
revoke all on function private.get_referral_code(),private.claim_referral(uuid),public.get_referral_code(),public.claim_referral(uuid) from public,anon,authenticated;
grant execute on function private.get_referral_code(),private.claim_referral(uuid),public.get_referral_code(),public.claim_referral(uuid) to authenticated;
create function private.referral_reward() returns trigger language plpgsql security definer set search_path='' as $$
declare inviter uuid;
begin
 if new.user_id is null then return new; end if;
 if new.status='cancelled' or new.payment_status='refunded' then
   if exists(select 1 from public.customer_referrals where rewarded_order_id=new.id) then
     insert into public.wallet_reward_reversals(order_id,user_id,reason) values(new.id,new.user_id,case when new.payment_status='refunded' then 'refunded' else 'cancelled' end) on conflict(order_id) do nothing;
   end if;
   return new;
 end if;
 if new.status='delivered' and new.payment_status='paid' and new.total>0 then
   update public.customer_referrals set rewarded_order_id=new.id where user_id=new.user_id and rewarded_order_id is null returning referrer_id into inviter;
   if inviter is not null then
     insert into public.wallet_transactions(user_id,transaction_type,amount,description,idempotency_key,reward_order_id) values(inviter,'promotion',10000,'Referral reward',gen_random_uuid(),new.id);
   end if;
 end if;
 return new;
end $$;
revoke all on function private.referral_reward() from public,anon,authenticated;
create trigger referral_reward after update of status,payment_status on public.orders for each row execute function private.referral_reward();
-- The recipient must be able to see the reversal of their own referral credit.
create policy referral_recipient_reversal on public.wallet_reward_reversals for select to authenticated using (exists(select 1 from public.customer_referrals r where r.rewarded_order_id=order_id and r.referrer_id=auth.uid()));
create table public.cart_reminders (
 user_id uuid primary key references auth.users(id) on delete cascade,
 enabled boolean not null default false,
 item_count integer not null default 0 check(item_count between 0 and 100),
 cart_changed_at timestamptz not null default now(),
 ready boolean not null default false
);
alter table public.cart_reminders enable row level security;
grant select,insert,update on public.cart_reminders to authenticated;
create policy own_cart_reminder on public.cart_reminders for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create function private.prepare_cart_reminders() returns void language sql security definer set search_path='' as $$
 update public.cart_reminders set ready=true where enabled and item_count>0 and not ready and cart_changed_at<=now()-interval '24 hours';
$$;
revoke all on function private.prepare_cart_reminders() from public,anon,authenticated;
select cron.schedule('cc-cart-reminders','*/15 * * * *','select private.prepare_cart_reminders()');

