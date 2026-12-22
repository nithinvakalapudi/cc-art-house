alter table public.cart_reminders add column if not exists email_sent_at timestamptz, add column if not exists email_claimed_at timestamptz, add column if not exists cart_signature text;
create function private.reset_cart_reminder_delivery() returns trigger language plpgsql set search_path='' as $$
begin
 if new.cart_changed_at is distinct from old.cart_changed_at or new.enabled is distinct from old.enabled then
 new.email_sent_at:=null; new.email_claimed_at:=null;
 end if;
 return new;
end $$;
create trigger reset_cart_reminder_delivery before update on public.cart_reminders for each row execute function private.reset_cart_reminder_delivery();
create function public.claim_cart_reminder_emails(p_qa_email text default null) returns table(user_id uuid,email text,cart_changed_at timestamptz) language sql security invoker set search_path='' as $$
with candidates as (
 select r.user_id from public.cart_reminders r join auth.users u on u.id=r.user_id
 where r.enabled and r.ready and r.item_count>0 and r.email_sent_at is null
 and (r.email_claimed_at is null or r.email_claimed_at<now()-interval '30 minutes')
 and u.email_confirmed_at is not null and u.email is not null
 and (p_qa_email is null or u.email=p_qa_email)
 order by r.cart_changed_at limit 20 for update of r skip locked
), claimed as (
 update public.cart_reminders r set email_claimed_at=now() from candidates c where r.user_id=c.user_id returning r.user_id,r.cart_changed_at
)
select c.user_id,u.email::text,c.cart_changed_at from claimed c join auth.users u on u.id=c.user_id
$$;
revoke all on function public.claim_cart_reminder_emails(text) from public,anon,authenticated;
grant execute on function public.claim_cart_reminder_emails(text) to service_role;
grant select on auth.users to service_role;
grant select,update on public.cart_reminders to service_role;

