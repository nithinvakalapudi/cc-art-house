-- Apply the free-delivery rule at order creation for supported PIN codes.
create or replace function private.create_gift_order_with_promo(p_details jsonb,p_items jsonb,p_gift_wrap boolean,p_gift_message text,p_promo_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_fee numeric;
  v_priced boolean:=false;
  v_details jsonb;
  v_verified_email text;
  v_subtotal numeric;
  v_discount numeric:=0;
  v_promo public.store_promotions%rowtype;
  v_used integer;
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null then raise exception 'AUTH_REQUIRED'; end if;
  if char_length(coalesce(p_gift_message,''))>500 then raise exception 'INVALID_GIFT_MESSAGE'; end if;
  select email into v_verified_email from auth.users where id=v_user_id and email_confirmed_at is not null;
  v_details:=p_details||jsonb_build_object('customer_email',coalesce(v_verified_email,''));
  if nullif(trim(p_promo_code),'') is not null then
    select * into v_promo from public.store_promotions where code=upper(trim(p_promo_code)) for update;
    if not found or not v_promo.enabled or v_promo.starts_at>now() or (v_promo.ends_at is not null and v_promo.ends_at<=now()) then raise exception 'PROMO_INVALID'; end if;
    if v_promo.first_order_only and exists (select 1 from public.orders where user_id=v_user_id and status <> 'cancelled') then raise exception 'PROMO_FIRST_ORDER_ONLY'; end if;
    select count(*) into v_used from public.orders where promotion_id=v_promo.id and status<>'cancelled';
    if v_promo.max_redemptions is not null and v_used>=v_promo.max_redemptions then raise exception 'PROMO_EXHAUSTED'; end if;
  end if;
  v_id:=private.create_store_order(v_details->>'customer_name',v_details->>'customer_email',v_details->>'phone',v_details->>'address_line1',v_details->>'address_line2',v_details->>'city',v_details->>'state',v_details->>'postal_code',v_details->>'country',v_details->>'delivery_method',v_details->>'delivery_notes',v_details->>'payment_method',p_items);
  select subtotal into v_subtotal from public.orders where id=v_id and user_id=v_user_id;
  if v_promo.id is not null then
    v_discount:=case when v_promo.discount_type='percentage' then round(v_subtotal*v_promo.discount_value/100,2) else least(v_subtotal,v_promo.discount_value) end;
  end if;
  if v_details->>'delivery_method'='pickup' then v_fee:=0;v_priced:=true;
  else select case when v_subtotal>1000 then 0 else r.fee end into v_fee from public.delivery_rates r where r.active and upper(v_details->>'postal_code') like upper(r.postal_prefix)||'%' order by length(r.postal_prefix) desc limit 1; v_priced:=found;
  end if;
  update public.orders set gift_wrap=coalesce(p_gift_wrap,false),gift_message=coalesce(p_gift_message,''),delivery_fee=coalesce(v_fee,0),delivery_priced=v_priced,discount_amount=v_discount,promotion_id=v_promo.id,promotion_code=v_promo.code where id=v_id and user_id=v_user_id;
  if v_promo.id is not null then update public.store_promotions set redemption_count=redemption_count+1,updated_at=now() where id=v_promo.id; end if;
  return v_id;
end;
$$;
revoke all on function private.create_gift_order_with_promo(jsonb,jsonb,boolean,text,text) from public,anon,authenticated;
grant execute on function private.create_gift_order_with_promo(jsonb,jsonb,boolean,text,text) to authenticated;
