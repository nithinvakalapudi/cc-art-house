grant select on public.order_notification_events to authenticated;
create policy "Portal users read order notification status"
on public.order_notification_events for select to authenticated
using ((select private.is_store_portal_user()));

create function private.log_admin_field_changes()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  fields text[] := tg_argv;
  before_row jsonb := to_jsonb(old);
  after_row jsonb := to_jsonb(new);
  changes jsonb;
  actor_email text;
begin
  if not (select public.is_store_admin()) then return new; end if;
  select jsonb_object_agg(field, jsonb_build_object('before', before_row->field, 'after', after_row->field))
    into changes from unnest(fields) as allowed(field)
    where before_row->field is distinct from after_row->field;
  if changes is null then return new; end if;
  select email into actor_email from auth.users where id = (select auth.uid());
  insert into public.admin_activity_log(actor_user_id,actor_email,action,entity_type,entity_id,summary)
  values ((select auth.uid()),actor_email,'field_change',tg_table_name,coalesce(after_row->>'id',after_row->>'key','unknown'),changes);
  return new;
end;
$$;
revoke all on function private.log_admin_field_changes() from public, anon, authenticated;
create trigger admin_field_products after update on public.products for each row execute function private.log_admin_field_changes('price','original_price','stock_quantity');
create trigger admin_field_orders after update on public.orders for each row execute function private.log_admin_field_changes('status','payment_status','total');
create trigger admin_field_promotions after update on public.store_promotions for each row execute function private.log_admin_field_changes('code','discount_value','discount_type','enabled');
create trigger admin_field_settings after update on public.site_settings for each row execute function private.log_admin_field_changes('value','enabled');
