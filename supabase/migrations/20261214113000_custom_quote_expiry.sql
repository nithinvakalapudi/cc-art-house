create table public.custom_quote_renewals (quote_id uuid primary key references public.custom_order_quotes(id) on delete cascade, requested_at timestamptz not null default now());
alter table public.custom_quote_renewals enable row level security;
revoke all on public.custom_quote_renewals from public,anon,authenticated;
grant select,delete on public.custom_quote_renewals to authenticated;
create policy "Read own renewals or manage studio renewals" on public.custom_quote_renewals for select to authenticated using (private.is_store_portal_user() or exists(select 1 from public.custom_order_quotes q join public.custom_orders o on o.id=q.custom_order_id where q.id=quote_id and o.user_id=auth.uid()));
create policy "Studio clears renewals" on public.custom_quote_renewals for delete to authenticated using (public.is_store_admin());
create function private.guard_quote_deadline() returns trigger language plpgsql set search_path='' as $$
begin
 if current_user = 'authenticated' and not public.is_store_admin() then
   if new.expires_on is distinct from old.expires_on then raise exception 'QUOTE_DEADLINE_RESTRICTED'; end if;
   if old.expires_on < (now() at time zone 'Asia/Kolkata')::date then raise exception 'QUOTE_EXPIRED'; end if;
 end if;
 return new;
end $$;
create trigger guard_quote_deadline before update on public.custom_order_quotes for each row execute function private.guard_quote_deadline();
create function public.request_custom_quote_renewal(p_request uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then return false; end if;
 insert into public.custom_quote_renewals(quote_id) select q.id from public.custom_order_quotes q
 where q.custom_order_id=p_request and q.status='sent' and q.expires_on < (now() at time zone 'Asia/Kolkata')::date
 and exists(select 1 from public.custom_orders o where o.id=p_request and o.user_id=auth.uid() and o.production_status not in ('cancelled','refunded','delivered'))
 on conflict(quote_id) do update set requested_at=public.custom_quote_renewals.requested_at;
 return found;
end $$;
revoke all on function public.request_custom_quote_renewal(uuid) from public,anon;
grant execute on function public.request_custom_quote_renewal(uuid) to authenticated;
create function private.cap_custom_references() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.kind='reference' then
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('custom-reference:' || new.custom_order_id::text,0));
  if exists(select 1 from public.custom_order_images where custom_order_id=new.custom_order_id and storage_path=new.storage_path) then raise exception 'DUPLICATE_REFERENCE' using errcode='23505'; end if;
  if (select count(*) from public.custom_order_images where custom_order_id=new.custom_order_id and kind='reference')>=3 then raise exception 'REFERENCE_LIMIT'; end if;
 end if;
 return new;
end $$;
create trigger cap_custom_references before insert on public.custom_order_images for each row execute function private.cap_custom_references();

