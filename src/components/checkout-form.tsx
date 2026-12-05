'use client';



import { useRef, useState } from 'react';

import { useRouter } from 'next/navigation';

import { createBrowserClient } from '@supabase/ssr';

import Link from 'next/link';

import { useCart } from './cart-store';
import RazorpayPayButton from './razorpay-pay-button';
import CheckoutPromotionCode from './checkout-promotion-code';
import { recordCheckoutDiagnostic } from '@/lib/checkout-diagnostics';



const url = process.env.NEXT_PUBLIC_SUPABASE_URL;

const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

const db = url && key ? createBrowserClient(url, key) : null;

const FREE_DELIVERY_MINIMUM = 2000;



export default function CheckoutForm({ identity, razorpayReady }: { razorpayReady: boolean; identity: { name: string; email: string } }) {

  const router = useRouter();

  const { items, clear } = useCart();

  const submitting = useRef(false);
  const attempt = useRef<{ scope: string; key: string; confirmed?: boolean } | null>(null);
  const quoteVersion = useRef(0);
  const lastAutofill = useRef<{ city: string; state: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState('');

  const [orderId, setOrderId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('to_be_arranged');
  const [orderTotal, setOrderTotal] = useState(0);
  const [deliveryQuote, setDeliveryQuote] = useState<{priced:boolean;zone?:string;fee?:number;estimated_days?:number;pin?:string}|null>(null);
  const [quotingDelivery, setQuotingDelivery] = useState(false);
  const [giftWrap, setGiftWrap] = useState(false);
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

      const submittedPaymentMethod = String(form.get('payment_method') || 'to_be_arranged');
      if (submittedPaymentMethod === 'razorpay' && (!deliveryQuote?.priced || deliveryQuote.pin !== String(form.get('postal_code') || '').trim())) { recordCheckoutDiagnostic('delivery_unpriced'); setError('Enter a supported Bengaluru PIN code to confirm delivery pricing before paying online.'); return; }
      if (submittedPaymentMethod === 'razorpay' && giftWrap) { recordCheckoutDiagnostic('gift_wrap_requires_quote'); setError('The studio must confirm gift wrapping before online payment. Choose another payment preference for now.'); return; }
      const details: Record<string,string|boolean> = Object.fromEntries(['customer_name','customer_email','phone','address_line1','address_line2','city','state','postal_code','country','delivery_notes','payment_method','scheduled_delivery_date'].map(name => [name, String(form.get(name) || '').trim()]));
      details.delivery_method = 'shipping';
      Object.assign(details,{hide_price_in_package:form.get('hide_price_in_package')==='on',handwritten_note:form.get('handwritten_note')==='on',whatsapp_opt_in:form.get('whatsapp_opt_in')==='on'});

      const scope = 'checkout-attempt:' + auth.user.id + ':' + items.map(item => item.id + ':' + item.quantity).sort().join(',');
      if (attempt.current?.scope !== scope) {
        let key: string = crypto.randomUUID();
        try {
          key = sessionStorage.getItem(scope) || key;
          sessionStorage.setItem(scope, key);
        } catch { /* The in-memory key still protects retries in this form. */ }
        attempt.current = { scope, key };
      }

      const { data, error: orderError } = await db.rpc('create_checkout_order_once', {
        p_attempt_id: attempt.current.key,

        p_details: details,

        p_gift_wrap: form.get('gift_wrap') === 'on',

        p_gift_message: String(form.get('gift_message') || '').trim(),

        p_items: items.map(item => ({ product_id: item.id, quantity: item.quantity })),
        p_promo_code: promotion?.code || null,

      });

      if (orderError) { recordCheckoutDiagnostic(orderError.message.includes('SOLD') ? 'item_unavailable' : orderError.message.includes('PRICE_ON_REQUEST') ? 'price_requires_quote' : orderError.message.includes('PROMO_') ? 'coupon_rejected' : 'order_rejected'); setError(orderError.message.includes('SOLD') ? 'One of these paintings is no longer available. Refresh your cart and try again.' : orderError.message.includes('PRICE_ON_REQUEST') ? 'A painting in your cart needs a custom quote. Please remove it and contact the studio.' : orderError.message.includes('PROMO_FIRST_ORDER_ONLY') ? 'WELCOME10 is only available on your first order. Remove the coupon or use another offer.' : orderError.message.includes('PROMO_') ? 'That coupon is no longer available. Review the code and try again.' : 'We could not place your order. Please check your details and try again.'); return; }

      const id = typeof data === 'string' ? data : (data as { id?: string } | null)?.id;
      if (id) recordCheckoutDiagnostic('order_received', id);
      else recordCheckoutDiagnostic('order_confirmation_failed');

      if (!id) { setError('The order was received but we could not confirm its number. Check Your orders before trying again.'); router.refresh(); return; }

      const {data:placedOrder,error:confirmationError}=await db.from('orders').select('total,delivery_fee,delivery_priced,payment_method').eq('id',id).maybeSingle();
      if (confirmationError || !placedOrder) throw new Error("ORDER_CONFIRMATION_UNAVAILABLE");
      setOrderTotal(Number(placedOrder.total));
      setDeliveryQuote({priced:!!placedOrder?.delivery_priced,fee:Number(placedOrder?.delivery_fee||0)});
      setPaymentMethod(placedOrder?.payment_method ?? submittedPaymentMethod);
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



  if (orderId) return <div className="checkout-success" role="status"><span aria-hidden="true">✓</span><h2>Order received</h2><p>Order <strong>#{orderId.slice(0, 8).toUpperCase()}</strong> · Order total ₹{orderTotal.toLocaleString('en-IN')} {deliveryQuote?.priced?'including confirmed delivery':'with delivery to be confirmed by the studio'}.</p>{paymentMethod==='razorpay'?<RazorpayPayButton orderId={orderId} canPay={!!deliveryQuote?.priced}/>:<p>The studio will contact you about delivery and payment before dispatch.</p>}<Link className="button primary" href="/account/orders">View your order</Link></div>;

  if (!items.length) return <div className="empty-card checkout-empty">Your cart is empty. Choose a painting before entering delivery details.<p><Link className="text-link" href="/shop">Browse paintings</Link></p></div>;



  const total = items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);

  const deliveryFee = deliveryQuote?.priced ? (total >= FREE_DELIVERY_MINIMUM ? 0 : Number(deliveryQuote.fee ?? 0)) : null;
  const estimatedTotal = Math.max(0, total - (promotion?.discount ?? 0)) + (deliveryFee ?? 0);

  return <><section className="checkout-order-review"><h2>Your order</h2>{items.map(item=><div className="checkout-review-item" key={item.id}><span>{item.title}<small> · Qty {item.quantity}</small></span><strong>₹{(Number(item.price)*item.quantity).toLocaleString('en-IN')}</strong></div>)}<div className="checkout-review-total"><span>Artwork subtotal</span><strong>₹{total.toLocaleString('en-IN')}</strong></div><CheckoutPromotionCode subtotal={total} onApplied={setPromotion}/>{promotion&&<><div className="checkout-review-total checkout-discount-row"><span>{promotion.code} discount</span><strong>−₹{promotion.discount.toLocaleString('en-IN')}</strong></div><div className="checkout-review-total"><span>After coupon (delivery not included)</span><strong>₹{Math.max(0,total-promotion.discount).toLocaleString('en-IN')}</strong></div></>}</section><form className="checkout-form" onSubmit={submit}>

    <h2>Delivery details</h2><p className="muted">We’ll use your account email for order updates.</p>

    <div className="form-grid">

      <label className="field">Full name<input autoComplete="name" name="customer_name" minLength={2} maxLength={120} required defaultValue={identity.name}/></label>

      <label className="field">Email address<input type="email" name="customer_email" value={identity.email || undefined} readOnly={!!identity.email} autoComplete="email" placeholder={identity.email ? undefined : 'Optional email for order updates'}/></label>

      <label className="field">Mobile number<input autoComplete="tel" name="phone" type="tel" inputMode="tel" minLength={7} maxLength={24} required placeholder="+91 00000 00000"/></label>

      <div className="checkout-delivery-choice full"><strong>Online delivery</strong><span>We’ll deliver your artwork to the address below.</span></div>

        <label className="field full">Address line 1<input autoComplete="address-line1" name="address_line1" minLength={4} maxLength={180} required placeholder="House / flat, building, street"/></label>

        <label className="field full">Address line 2 (optional)<input autoComplete="address-line2" name="address_line2" maxLength={180} placeholder="Area, landmark, apartment"/></label>

        <label className="field">PIN / postal code<input autoComplete="postal-code" name="postal_code" inputMode="numeric" minLength={4} maxLength={12} required onChange={async event => {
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
          } catch {
            if (version === quoteVersion.current) recordCheckoutDiagnostic('delivery_lookup_failed');
            // Keep the editable address fields available if lookup fails.
          }
        }}/></label>
        <label className="field">City<input autoComplete="address-level2" name="city" minLength={2} maxLength={100} required/></label>

        <label className="field">State<input autoComplete="address-level1" name="state" minLength={2} maxLength={100} required/></label>


        <label className="field">Country<input autoComplete="country-name" name="country" defaultValue="India" minLength={2} maxLength={80} required/></label>

      <label className="field full">Delivery instructions (optional)<textarea name="delivery_notes" rows={3} maxLength={1000} placeholder="A helpful landmark or delivery timing"/></label>

      {deliveryQuote&&<p className="delivery-quote full" role="status">{deliveryQuote.priced?((deliveryFee ?? 0)===0?`Free delivery to ${deliveryQuote.zone||'your area'} · estimated ${deliveryQuote.estimated_days||'several'} days.`:`Delivery to ${deliveryQuote.zone||'your area'}: ₹${(deliveryFee ?? 0).toLocaleString('en-IN')} · estimated ${deliveryQuote.estimated_days||'several'} days.`):'No fixed rate yet for this PIN code. The studio will confirm delivery before payment.'}</p>}
      <label className="field full">Preferred payment method<select name="payment_method" value={paymentMethod} onChange={event=>setPaymentMethod(event.target.value)}><option value="to_be_arranged">Discuss with the studio</option><option value="upi">UPI (after order confirmation)</option><option value="bank_transfer">Bank transfer (after confirmation)</option><option value="cash_on_delivery">Cash on delivery (COD)</option><option value="razorpay" disabled={!razorpayReady||giftWrap}>Pay online with Razorpay{giftWrap?' (gift wrapping must be confirmed first)':!razorpayReady?' (being configured)':''}</option></select></label>

    </div>

    <fieldset className="gift-options"><legend>Delivery and updates</legend><label className="field">Preferred delivery date (optional)<input type="date" name="scheduled_delivery_date" min={new Date().toISOString().slice(0,10)}/></label><label><input type="checkbox" name="whatsapp_opt_in"/> Send order and packaging updates on WhatsApp</label></fieldset><fieldset className="gift-options"><legend>Make it a gift</legend><label><input type="checkbox" name="gift_wrap" checked={giftWrap} onChange={event=>{setGiftWrap(event.target.checked);if(event.target.checked&&paymentMethod==='razorpay')setPaymentMethod('to_be_arranged');}}/> Request gift wrapping</label><p className="muted">The studio will confirm wrapping availability and any charge before payment.</p><label><input type="checkbox" name="handwritten_note"/> Handwrite the message on a studio card</label><label><input type="checkbox" name="hide_price_in_package"/> Keep prices out of the package</label><label className="field">Personal message (optional)<textarea name="gift_message" maxLength={500} rows={3} placeholder="A little note for someone special…"/></label></fieldset><div className="checkout-payment-note"><strong>{paymentMethod==='razorpay'?'Secure online payment':paymentMethod==='cash_on_delivery'?'Pay in cash on delivery':'Payment preference only'}</strong><span>{paymentMethod==='razorpay'?'Your order total is calculated from the store record. Razorpay will process the payment securely; the store only marks it paid after verifying the provider signature.':paymentMethod==='cash_on_delivery'?'No online payment is taken. The studio will confirm cash on delivery availability and your final total before dispatch.':'This does not charge you online. The studio will confirm availability, delivery charges and your chosen payment method before you pay.'}</span></div>

    <div className="checkout-payment-note" aria-live="polite">
      <span>Delivery fee: {quotingDelivery ? 'Checking' : deliveryFee === null ? 'To be confirmed' : deliveryFee === 0 ? 'Free' : '₹' + deliveryFee.toLocaleString('en-IN')}</span>
      <strong>{deliveryFee === null ? 'Total before delivery' : 'Order total'}: ₹{estimatedTotal.toLocaleString('en-IN')}</strong>
      {giftWrap && <span>Any gift wrapping charge will be confirmed separately.</span>}
    </div>

    {error && <p role="alert" className="error">{error}</p>}

    <button className="button primary" type="submit" disabled={busy || quotingDelivery || items.length === 0}>{busy ? <><span className="loading-spinner" aria-hidden="true"/> Placing order…</> : 'Place order'}</button>

  </form></>;

}

