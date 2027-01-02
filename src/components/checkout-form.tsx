'use client';
import Image from 'next/image';
import { GIFT_PACKING_FEE, readGiftPacking, saveGiftPacking } from '@/lib/gift-packing';
import { LockKeyhole, MapPin, ShieldCheck, ShoppingBag, TicketPercent, Truck, UserRound, Wallet } from 'lucide-react';



import { useRef, useState } from 'react';

import { useRouter } from 'next/navigation';

import { createBrowserClient } from '@supabase/ssr';

import Link from 'next/link';

import { cartLineKey, useCart } from './cart-store';
import CheckoutPromotionCode from './checkout-promotion-code';
import { recordCustomerActivity } from '@/lib/customer-activity';
import { recordCheckoutDiagnostic } from '@/lib/checkout-diagnostics';



const url = process.env.NEXT_PUBLIC_SUPABASE_URL;

const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

const db = url && key ? createBrowserClient(url, key) : null;

import { deliveryPrice, freeDeliveryMessage } from '@/lib/delivery-pricing';



export default function CheckoutForm({ identity, wallet }: { identity: { name: string; email: string }; wallet?: { credit: number; points: number } }) {

  const router = useRouter();

  const { items: cartItems, clear } = useCart();
  const [reviewedPrices, setReviewedPrices] = useState<Record<string, number>>({});
  const items = cartItems.map(item => ({ ...item, price: reviewedPrices[cartLineKey(item)] ?? item.price }));

  const submitting = useRef(false);
  const attempt = useRef<{ scope: string; key: string; confirmed?: boolean } | null>(null);
  const quoteVersion = useRef(0);
  const lastAutofill = useRef<{ city: string; state: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [addressStatus, setAddressStatus] = useState('');
  const [error, setError] = useState('');

  const [orderId, setOrderId] = useState('');
  const [creditInput, setCreditInput] = useState('');
  const [pointsInput, setPointsInput] = useState('');
  const [applyMaximumCredit, setApplyMaximumCredit] = useState(false);
  const points = Number(pointsInput);
  const [orderTotal, setOrderTotal] = useState(0);
  const [deliveryQuote, setDeliveryQuote] = useState<{priced:boolean;zone?:string;fee?:number;estimated_days?:number;pin?:string}|null>(null);
  const [quotingDelivery, setQuotingDelivery] = useState(false);
  const [packing, setPacking] = useState(readGiftPacking);
  const giftWrap = packing.enabled;
  const packingFee = giftWrap ? GIFT_PACKING_FEE : 0;
  function updatePacking(enabled: boolean, message: string) {
    setPacking({ enabled, message });
    saveGiftPacking(enabled, message);
  }
  const [promotion, setPromotion] = useState<{code:string;title:string;discount:number}|null>(null);



  async function submit(event: React.FormEvent<HTMLFormElement>) {

    event.preventDefault();
    if (submitting.current || quotingDelivery) return;
    const form = new FormData(event.currentTarget);
    submitting.current = true;
    setBusy(true); setError('');
    recordCheckoutDiagnostic('checkout_started');
    try {

      if (!db) { setError('Ordering is temporarily unavailable. Please try again.'); return; }

      if (!items.length) { setError('Your cart is empty.'); return; }

      const { data: auth, error: authError } = await db.auth.getUser();

      if (authError || !auth.user) { router.push('/account?returnTo=checkout'); return; }

      const details: Record<string,string|boolean> = Object.fromEntries(['customer_name','customer_email','phone','address_line1','address_line2','city','state','postal_code','country','delivery_notes','scheduled_delivery_date'].map(name => [name, String(form.get(name) || '').trim()]));
      details.payment_method = 'cash_on_delivery';
      details.delivery_method = 'shipping';
      Object.assign(details,{hide_price_in_package:form.get('hide_price_in_package')==='on',handwritten_note:form.get('handwritten_note')==='on',whatsapp_opt_in:form.get('whatsapp_opt_in')==='on'});

      const scope = 'checkout-attempt:' + auth.user.id + ':' + items.map(item => cartLineKey(item) + ':' + (item.personalization?.size ?? '') + ':' + item.quantity).sort().join(',');
      if (attempt.current?.scope !== scope) {
        let key: string = crypto.randomUUID();
        try {
          key = sessionStorage.getItem(scope) || key;
          sessionStorage.setItem(scope, key);
        } catch { /* The in-memory key still protects retries in this form. */ }
        attempt.current = { scope, key };
      }

      const { data, error: orderError } = await db.rpc(credit || points ? 'checkout_with_wallet' : 'create_checkout_order_once', {
        ...(credit || points ? { p_credit: credit, p_points: points } : {}),
        p_attempt_id: attempt.current.key,

        p_details: details,

        p_gift_wrap: form.get('gift_wrap') === 'on',

        p_gift_message: giftWrap ? packing.message.trim() : '',

        p_items: items.map(item => ({ product_id: item.id, quantity: item.quantity, expected_unit_price: item.price, personalization_size: item.personalization?.size, personalization_photo: item.personalization?.photo })),
        p_promo_code: promotion?.code || null,

      });

      if (orderError?.message.includes('CHECKOUT_PRICE_CHANGED')) {
        const { data: listings, error: priceError } = await db.from('products')
          .select('id,price,personalization_sizes,personalization_prices')
          .in('id', items.map(item => item.id)).eq('published', true).eq('archived', false).eq('available', true);
        const refreshed: Record<string, number> = {};
        for (const item of items) {
          const listing = listings?.find(row => row.id === item.id);
          const sizeIndex = item.personalization ? listing?.personalization_sizes.indexOf(item.personalization.size) ?? -1 : -1;
          if (priceError || !listing || (item.personalization && sizeIndex < 0)) {
            setError('We could not refresh your cart prices. Return to your cart and check that each design and size is still available.');
            return;
          }
          refreshed[cartLineKey(item)] = Number(listing.personalization_prices[sizeIndex] ?? listing.price);
        }
        setReviewedPrices(refreshed);
        setPromotion(null);
        setError('A listing price changed. Review your updated subtotal and reapply any coupon before placing your order.');
        return;
      }

      if (orderError) { recordCheckoutDiagnostic(orderError.message.includes('SOLD') ? 'item_unavailable' : orderError.message.includes('PRICE_ON_REQUEST') ? 'price_requires_quote' : orderError.message.includes('PROMO_') ? 'coupon_rejected' : 'order_rejected'); setError(orderError.message.includes('GIFT_SIZE_UNAVAILABLE') ? 'That size is no longer offered. Remove the gift and add it again with an available size.' : orderError.message.includes('GIFT_PERSONALIZATION') ? 'A personalized gift needs its size and photo. Remove it and add it again from the design page.' : orderError.message.includes('WALLET_') ? 'Wallet redemption could not be applied. Check your available balance and leave an amount payable on delivery.' : orderError.message.includes('SOLD') ? 'One of these paintings is no longer available. Refresh your cart and try again.' : orderError.message.includes('PRICE_ON_REQUEST') ? 'A painting in your cart needs a custom quote. Please remove it and contact the studio.' : orderError.message.includes('PROMO_FIRST_ORDER_ONLY') ? 'WELCOME10 is only available on your first order. Remove the coupon or use another offer.' : orderError.message.includes('PROMO_') ? 'That coupon is no longer available. Review the code and try again.' : 'We could not place your order. Please check your details and try again.'); return; }

      const id = typeof data === 'string' ? data : (data as { id?: string } | null)?.id;
      if (id) {
        recordCheckoutDiagnostic('order_received', id);
        void recordCustomerActivity('order_placed', id);
      }
      else recordCheckoutDiagnostic('order_confirmation_failed');

      if (!id) { setError('The order was received but we could not confirm its number. Check Your orders before trying again.'); router.refresh(); return; }

      const {data:placedOrder,error:confirmationError}=await db.from('orders').select('total,delivery_fee,delivery_priced').eq('id',id).maybeSingle();
      if (confirmationError || !placedOrder) throw new Error("ORDER_CONFIRMATION_UNAVAILABLE");
      setOrderTotal(Number(placedOrder.total) - (credit + points * 10) / 100);
      setDeliveryQuote({priced:!!placedOrder?.delivery_priced,fee:Number(placedOrder?.delivery_fee||0)});
      void fetch('/api/order-notifications',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({orderId:id,event:'placed'})});
      attempt.current.confirmed = true;
      setOrderId(id);
      clear();
      try { sessionStorage.removeItem(scope); } catch { /* Storage may be unavailable. */ }
      router.refresh();
    } catch {
      recordCheckoutDiagnostic('order_confirmation_failed');
      setError('We could not confirm your order. Try again to recover the same checkout.');
    } finally {
      if (!attempt.current?.confirmed) {
        submitting.current = false;
        setBusy(false);
      }
    }

  }



  if (orderId) return <div className="checkout-success" role="status"><span aria-hidden="true">✓</span><h2>Order received</h2><p>Order <strong>#{orderId.slice(0, 8).toUpperCase()}</strong> · Pay on delivery ₹{orderTotal.toLocaleString('en-IN')} {deliveryQuote?.priced?'including confirmed delivery':'with delivery to be confirmed by the studio'}.</p><p>Pay in cash when your artwork arrives.</p><Link className="button primary" href="/account/orders">View your order</Link></div>;

  if (!items.length) return <div className="empty-card checkout-empty">Your cart is empty. Choose a painting before entering delivery details.<p><Link className="text-link" href="/shop">Browse paintings</Link></p></div>;



  const total = items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);

  const deliveryFee = deliveryQuote?.priced ? deliveryPrice(total, Number(deliveryQuote.fee ?? 0)) : null;
  const estimatedTotal = Math.max(0, total - (promotion?.discount ?? 0)) + (deliveryFee ?? 0) + packingFee;

  const eligiblePaise = Math.round((total - (promotion?.discount ?? 0)) * 100);
  const creditLimit = Math.max(0, Math.min(wallet?.credit ?? 0, eligiblePaise - points * 10 - 1));
  const credit = applyMaximumCredit ? creditLimit : Math.round(Number(creditInput) * 100);
  const cashEstimate = Math.max(0, eligiblePaise - credit - points * 10) / 100 + (deliveryFee ?? 0) + packingFee;

  const money = (value: number) => '₹' + value.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  const rewards = (credit + points * 10) / 100;
  return <div className="checkout-boutique-grid"><form id="checkout-details" className="checkout-form checkout-boutique-details" onSubmit={submit}>
    <section className="checkout-boutique-card">
      <h2><UserRound size={22}/>Contact Information</h2>
      <p className="muted">We’ll use these details to keep you updated on your order.</p>
      <div className="form-grid">
      <label className="field">Email address<input type="email" name="customer_email" value={identity.email || undefined} readOnly={!!identity.email} autoComplete="email" placeholder={identity.email ? undefined : 'Optional email for order updates'}/></label>

      <label className="field">Mobile number<input autoComplete="tel" name="phone" type="tel" inputMode="tel" minLength={7} maxLength={24} required placeholder="+91 00000 00000"/></label>

      </div>
    </section>
    <section className="checkout-boutique-card">
      <h2><MapPin size={22}/>Shipping Address</h2>
      <div className="form-grid">
        <label className="field full">Full name<input autoComplete="name" name="customer_name" minLength={2} maxLength={120} required defaultValue={identity.name}/></label>

        <label className="field full">Address line 1<input autoComplete="address-line1" name="address_line1" minLength={4} maxLength={180} required placeholder="House / flat, building, street"/></label>

        <label className="field full">Address line 2 (optional)<input autoComplete="address-line2" name="address_line2" maxLength={180} placeholder="Area, landmark, apartment"/></label>

        <label className="field">PIN / postal code<input autoComplete="postal-code" name="postal_code" inputMode="numeric" minLength={4} maxLength={12} required onChange={async event => {
          setAddressStatus('');
          const version = ++quoteVersion.current;
          setDeliveryQuote(null);
          const input = event.currentTarget;
          const pin = input.value.trim();
          const needsQuote = /^[1-9][0-9]{5}$/.test(pin) || (/[A-Za-z]/.test(pin) && /^[0-9A-Za-z -]{4,12}$/.test(pin));
          setQuotingDelivery(Boolean(db && needsQuote));
          if (db && needsQuote) {
            void Promise.resolve(db.rpc('get_delivery_quote', { p_postal_code: pin })).then(({ data, error }) => {
              if (!error && data && version === quoteVersion.current && input.isConnected && input.value.trim() === pin) {
                setDeliveryQuote({ ...data, pin });
              }
            }).catch(() => {
              // Delivery stays unconfirmed when the quote service is unavailable.
            }).finally(() => {
              if (version === quoteVersion.current) setQuotingDelivery(false);
            });
          }
          const city = input.form?.elements.namedItem('city');
          const state = input.form?.elements.namedItem('state');
          if (!(city instanceof HTMLInputElement) || !(state instanceof HTMLInputElement)) return;
          if (lastAutofill.current) {
            if (city.value === lastAutofill.current.city) city.value = '';
            if (state.value === lastAutofill.current.state) state.value = '';
            lastAutofill.current = null;
          }
          if (!/^[1-9][0-9]{5}$/.test(pin)) return;
          setAddressStatus('Finding your city and state…');
          const previousCity = city.value, previousState = state.value;
          try {
            const response = await fetch('/api/postal-lookup?pin=' + pin, { signal: AbortSignal.timeout(5500) });
            if (!response.ok) throw new Error();
            const address = await response.json();
            if (typeof address.city !== "string" || typeof address.state !== "string") return;
            if (version !== quoteVersion.current || !input.isConnected || input.value.trim() !== pin) return;
            if (city.value === previousCity) city.value = address.city;
            if (state.value === previousState) state.value = address.state;
            lastAutofill.current = address;
            setAddressStatus("Location found. Check your city and state.");
          } catch {
            if (version === quoteVersion.current) { recordCheckoutDiagnostic('delivery_lookup_failed'); setAddressStatus('Enter your city and state manually.'); }
            // Keep the editable address fields available if lookup fails.
          }
        }}/></label>
        {addressStatus && <p role="status" className="full">{addressStatus}</p>}
        <label className="field">City<input autoComplete="address-level2" name="city" minLength={2} maxLength={100} required/></label>

        <label className="field">State<input autoComplete="address-level1" name="state" minLength={2} maxLength={100} required/></label>


        <label className="field">Country<input autoComplete="country-name" name="country" defaultValue="India" minLength={2} maxLength={80} required/></label>

      <label className="field full">Delivery instructions (optional)<textarea name="delivery_notes" rows={3} maxLength={1000} placeholder="A helpful landmark or delivery timing"/></label>

      {deliveryQuote&&<p className="delivery-quote full" role="status">{deliveryQuote.priced?((deliveryFee ?? 0)===0?`Free delivery to ${deliveryQuote.zone||'your area'} · estimated ${deliveryQuote.estimated_days||'several'} days.`:`Delivery to ${deliveryQuote.zone||'your area'}: ₹${(deliveryFee ?? 0).toLocaleString('en-IN')} · estimated ${deliveryQuote.estimated_days||'several'} days.`):'No fixed rate yet for this PIN code. The studio will confirm delivery before payment.'}</p>}

    </div>

    </section>
    <section className="checkout-boutique-card">
    <h2><Truck size={22}/>Delivery and Updates</h2>
    <fieldset className="gift-options"><legend>Delivery preferences</legend><label className="field">Preferred delivery date (optional)<input type="date" name="scheduled_delivery_date" min={new Date().toISOString().slice(0,10)}/></label><label><input type="checkbox" name="whatsapp_opt_in"/> Send order and packaging updates on WhatsApp</label></fieldset><fieldset className="gift-options"><legend>Make it a gift</legend><label><input type="checkbox" name="gift_wrap" checked={giftWrap} onChange={event=>updatePacking(event.target.checked, packing.message)}/> Pack all items together in one gift wrap · ₹{GIFT_PACKING_FEE}</label><label><input type="checkbox" name="handwritten_note"/> Handwrite the message on a studio card</label><label><input type="checkbox" name="hide_price_in_package"/> Keep prices out of the package</label>{giftWrap && <label className="field">Personal message (optional)<textarea name="gift_message" maxLength={500} rows={3} value={packing.message} onChange={event => updatePacking(true, event.target.value)} placeholder="A little note for someone special…"/></label>}</fieldset>
    </section>

    {error && <p role="alert" className="error">{error}</p>}

    {wallet && (wallet.credit > 0 || wallet.points >= 100) && <fieldset className="panel">
      <legend>CC Art Wallet</legend>
      <label className="field">Store credit to use (₹)
        <input type="number" min="0" max={creditLimit / 100} step=".01" value={applyMaximumCredit ? (creditLimit / 100).toFixed(2) : creditInput} onChange={event => { setApplyMaximumCredit(false); setCreditInput(event.target.value); }} />
      </label>
      {wallet.credit > 0 && <button type="button" className="button outline" disabled={creditLimit === 0}
        onClick={() => setApplyMaximumCredit(true)}>
        Apply store credit · ₹{(creditLimit / 100).toLocaleString('en-IN')}
      </button>}
      <p>Available store credit ₹{(wallet.credit / 100).toLocaleString('en-IN')}</p>
      <label className="field">Loyalty points to use
        <input type="number" min="0" max={Math.floor(wallet.points / 100) * 100} step="100" value={pointsInput} onChange={event => setPointsInput(event.target.value)} />
      </label>
      <p>{wallet.points} points available · 100 points equals ₹10</p>
      <p>Wallet rewards applied ₹{((credit + points * 10) / 100).toLocaleString('en-IN')}.</p>
      <p>Estimated cash payable ₹{cashEstimate.toLocaleString('en-IN')}{deliveryQuote?.priced ? ' including delivery' : ' before delivery'}.</p>
    </fieldset>}
  </form>
  <div className="checkout-boutique-sidebar">
    <section className="checkout-boutique-card checkout-order-review">
      <h2><ShoppingBag size={22}/>Order Summary</h2>
      {items.map(item => <div className="checkout-review-item" key={cartLineKey(item)}>
        {item.image_url && <Image className="checkout-review-photo" src={item.image_url} width={56} height={56} alt=""/>}
        <span>{item.title}{item.personalization && <small> · {item.personalization.size}</small>}<small> · Qty {item.quantity}</small></span>
        <strong>{money(Number(item.price) * item.quantity)}</strong>
      </div>)}
      <div className="checkout-review-total"><span>Subtotal</span><strong>{money(total)}</strong></div>
      {promotion && <div className="checkout-review-total checkout-discount-row"><span>{promotion.code} discount</span><strong>−{money(promotion.discount)}</strong></div>}
      {rewards > 0 && <div className="checkout-review-total"><span>Wallet rewards</span><strong>−{money(rewards)}</strong></div>}
      <p className="muted">{freeDeliveryMessage}</p>
      <div className="checkout-review-total" aria-live="polite"><span>Shipping</span><strong>{quotingDelivery ? 'Checking…' : deliveryFee === null ? 'To be confirmed' : deliveryFee === 0 ? 'Free' : money(deliveryFee)}</strong></div>
      {giftWrap && <div className="checkout-review-total"><span>Gift packing</span><strong>{money(packingFee)}</strong></div>}
      <div className="checkout-review-total checkout-boutique-total"><span>{deliveryFee === null ? 'Payable before delivery' : 'Total payable'}</span><strong>{money(rewards > 0 ? cashEstimate : estimatedTotal)}</strong></div>
    </section>
    <section className="checkout-boutique-card">
      <h2><TicketPercent size={22}/>Have a Coupon?</h2>
      <CheckoutPromotionCode key={JSON.stringify(reviewedPrices)} subtotal={total} onApplied={setPromotion}/>
    </section>
    <section className="checkout-boutique-card">
      <h2><Wallet size={22}/>Payment Method</h2>
      <div className="checkout-boutique-cod"><ShieldCheck size={19}/><div><strong>Cash on delivery</strong><p>Pay in cash when your artwork arrives.</p></div></div>
    </section>
    <button className="button primary checkout-boutique-submit" form="checkout-details" type="submit" disabled={busy || quotingDelivery || items.length === 0}>
      <LockKeyhole size={18}/>{busy ? 'Placing order…' : 'Place Order'}
    </button>
  </div></div>;
}
