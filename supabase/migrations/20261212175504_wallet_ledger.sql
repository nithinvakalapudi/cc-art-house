-- Promotional rewards only. Amounts are stored in paise.
create table public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  transaction_type text not null check (transaction_type in ('promotion','cashback','refund_credit')),
  amount integer not null check (amount between 1 and 10000000),
  description text not null check (char_length(description) between 3 and 500),
  expires_at timestamptz,
  idempotency_key uuid not null unique,
  created_at timestamptz not null default now()
);
create index on public.wallet_transactions(user_id, created_at desc);

create table public.loyalty_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  points integer not null check (points > 0),
  description text not null,
  reference_key text not null unique,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.loyalty_transactions(user_id, created_at desc);

create table public.wallet_audit_logs (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null unique references public.wallet_transactions(id) on delete restrict,
  actor_id uuid not null references auth.users(id) on delete restrict,
  reason text not null,
  created_at timestamptz not null default now()
);

alter table public.wallet_transactions enable row level security;
alter table public.loyalty_transactions enable row level security;
alter table public.wallet_audit_logs enable row level security;
revoke all on public.wallet_transactions,public.loyalty_transactions,public.wallet_audit_logs from public,anon,authenticated;
grant select on public.wallet_transactions,public.loyalty_transactions,public.wallet_audit_logs to authenticated;

create policy "Customers and portal can read wallet credits" on public.wallet_transactions for select to authenticated
using ((select auth.uid())=user_id or (select private.is_store_portal_user()));
create policy "Customers and portal can read loyalty points" on public.loyalty_transactions for select to authenticated
using ((select auth.uid())=user_id or (select private.is_store_portal_user()));
create policy "Portal can read wallet audit" on public.wallet_audit_logs for select to authenticated
using ((select private.is_store_portal_user()));

create function private.issue_promotional_wallet_credit(p_user uuid,p_amount integer,p_reason text,p_expires timestamptz,p_key uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare credit_id uuid;
begin
  if auth.uid() is null or not public.is_store_admin() then
    raise exception 'Unauthorized';
  end if;
  if p_expires is not null and p_expires <= now() then raise exception 'Expiry must be in the future'; end if;
  insert into public.wallet_transactions(user_id,transaction_type,amount,description,expires_at,idempotency_key)
    values(p_user,'promotion',p_amount,trim(p_reason),p_expires,p_key)
    on conflict(idempotency_key) do nothing returning id into credit_id;
  if credit_id is null then
    select id into credit_id from public.wallet_transactions
      where idempotency_key=p_key and user_id=p_user and amount=p_amount
        and description=trim(p_reason) and expires_at is not distinct from p_expires;
    if credit_id is null then raise exception 'Request key already used'; end if;
    return credit_id;
  end if;
  insert into public.wallet_audit_logs(transaction_id,actor_id,reason) values(credit_id,auth.uid(),trim(p_reason));
  return credit_id;
end;
$$;
create function public.issue_promotional_wallet_credit(p_user uuid,p_amount integer,p_reason text,p_expires timestamptz,p_key uuid)
returns uuid language sql security invoker set search_path='' as $$
  select private.issue_promotional_wallet_credit(p_user,p_amount,p_reason,p_expires,p_key);
$$;
revoke all on function private.issue_promotional_wallet_credit(uuid,integer,text,timestamptz,uuid),public.issue_promotional_wallet_credit(uuid,integer,text,timestamptz,uuid) from public,anon,authenticated;
grant execute on function private.issue_promotional_wallet_credit(uuid,integer,text,timestamptz,uuid),public.issue_promotional_wallet_credit(uuid,integer,text,timestamptz,uuid) to authenticated;

create function public.wallet_summary(p_user uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
select jsonb_build_object(
  'credit',(select coalesce(sum(amount),0) from public.wallet_transactions where user_id=p_user and (expires_at is null or expires_at>now())),
  'cashback',(select coalesce(sum(amount),0) from public.wallet_transactions where user_id=p_user and transaction_type='cashback'),
  'expiring',(select coalesce(sum(amount),0) from public.wallet_transactions where user_id=p_user and expires_at>now() and expires_at<=now()+interval '30 days'),
  'points',(select coalesce(sum(points),0) from public.loyalty_transactions where user_id=p_user and (expires_at is null or expires_at>now()))
)
where (select auth.uid())=p_user or (select private.is_store_portal_user());
$$;
revoke all on function public.wallet_summary(uuid) from public,anon,authenticated;
grant execute on function public.wallet_summary(uuid) to authenticated;
