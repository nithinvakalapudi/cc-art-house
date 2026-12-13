update public.store_promotions set enabled=false, show_in_cart=false, updated_at=now()
where upper(code)='WELCOME10';

create unique index wallet_one_welcome_credit
on public.wallet_transactions(user_id) where transaction_type='welcome';

alter table public.wallet_transactions drop constraint wallet_transactions_transaction_type_check;
alter table public.wallet_transactions add constraint wallet_transactions_transaction_type_check
  check (transaction_type in ('promotion','cashback','refund_credit','welcome'));

create function private.claim_wallet_welcome_credit()
returns void language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid();
begin
  if actor is null then return; end if;
  if not exists(select 1 from auth.users where id=actor and
    (email_confirmed_at is not null or phone_confirmed_at is not null)) then return; end if;
  if exists(select 1 from public.orders where user_id=actor and
    (status<>'cancelled' or upper(promotion_code)='WELCOME10')) then return; end if;
  insert into public.wallet_transactions(user_id,transaction_type,amount,description,idempotency_key)
  values(actor,'welcome',25000,'One-time welcome credit',gen_random_uuid())
  on conflict (user_id) where transaction_type='welcome' do nothing;
end;
$$;
create function public.claim_wallet_welcome_credit()
returns void language sql security invoker set search_path='' as $$
select private.claim_wallet_welcome_credit();
$$;
revoke all on function private.claim_wallet_welcome_credit(),public.claim_wallet_welcome_credit() from public,anon,authenticated;
grant execute on function private.claim_wallet_welcome_credit(),public.claim_wallet_welcome_credit() to authenticated;
