import GiftFulfillment from '@/components/gift-fulfillment';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import AdminSubmitButton from '@/components/admin-submit-button';
import { isAdmin, requireAdminDb } from '@/lib/supabase-server';
import { updateOrder } from '../order-actions';

export const dynamic = 'force-dynamic';
const statuses = ['pending_confirmation', 'confirmed', 'preparing', 'ready_for_pickup', 'shipped', 'delivered', 'cancelled'];
const payments = ['unpaid', 'pending', 'paid', 'refunded'];
const methods = ['to_be_arranged', 'cash_on_delivery', 'upi', 'bank_transfer', 'razorpay'];
const packaging = ['awaiting_artwork', 'quality_check', 'protective_wrap', 'framed', 'packed', 'dispatched', 'delivered'];
const label = (value: string) => value.replaceAll('_', ' ');
const money = (value: number | string) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

export default async function AdminOrderDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ updated?: string; email?: string }> }) {
  const { id } = await params;
  const { updated, email } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = await requireAdminDb();
  const canWrite = await isAdmin();
  const [{ data: order, error }, { data: items }] = await Promise.all([
    db.from('orders').select('*').eq('id', id).maybeSingle(),
    db.from('order_items').select('id,product_title,product_slug,image_url,unit_price,quantity,line_total,personalization_size,personalization_photo').eq('order_id', id),
  ]);
  if (!order) notFound();
  const giftPhotos = new Map(await Promise.all((items ?? []).filter(item => item.personalization_photo).map(async item => {
    const { data } = await db.storage.from('gift-order-photos').createSignedUrl(item.personalization_photo, 300);
    return [item.id, data?.signedUrl] as const;
  })));

  const { data: history, error: historyError } = await db.from('admin_order_history')
    .select('id,actor_id,changes,created_at').eq('order_id',id).order('created_at',{ascending:false}).limit(50);
  return <>
    <p><Link href="/admin/orders">← All orders</Link></p>
    <p className="craft-eyebrow">CUSTOMER ORDER</p>
    <h1>Order #{id.slice(0, 8).toUpperCase()}</h1>
    {email === 'sent' && <p className="notice" role="status">Customer email sent.</p>}{email === 'failed' && <p className="notice" role="alert">Update saved. Customer email could not be sent.</p>}
    {updated === '1' && <p className="notice admin-order-save-confirmation" role="status">Order update saved. The customer can now see the latest fulfillment, payment, and tracking details in My orders.</p>}
    {!canWrite && <p className="notice">Read access: order details are visible, updates are disabled.</p>}
    {error && <p className="error">Order could not be loaded.</p>}
    <p className="muted">Placed {new Date(order.created_at).toLocaleString('en-IN')}</p>
    {order.cancelled_by === 'customer' && <section className="notice customer-cancellation-notice"><strong>Customer cancellation received</strong><p>{order.cancellation_reason || 'No reason was provided.'}</p>{order.cancelled_at && <small>Cancelled {new Date(order.cancelled_at).toLocaleString('en-IN')}</small>}{order.payment_status === 'paid' && <p>Payment was paid when this order was cancelled. Review the payment and arrange a refund if appropriate.</p>}</section>}
    <div className="order-admin-grid">
      <section className="panel order-detail-panel">
        <h2>Customer and delivery</h2>
        <p><strong>{order.customer_name}</strong></p>
        <p>{order.customer_email ? <a href={`mailto:${order.customer_email}`}>{order.customer_email}</a> : 'No email provided'}</p>
        <p><a href={`tel:${order.phone}`}>{order.phone}</a> · <a href={`https://wa.me/${String(order.phone).replace(/\D/g, '')}`} target="_blank" rel="noreferrer">WhatsApp</a></p>
        <p><strong>{order.delivery_method === 'pickup' ? 'Collection' : 'Home delivery'}</strong></p>
        {order.delivery_method === 'pickup' ? <p>Near Kundalahalli Gate, Bengaluru</p> : <address>{order.address_line1}{order.address_line2 && <><br />{order.address_line2}</>}<br />{order.city}, {order.state} {order.postal_code}<br />{order.country}</address>}
        {order.delivery_notes && <p><strong>Instructions:</strong> {order.delivery_notes}</p>}
        {order.scheduled_delivery_date && <p><strong>Preferred date:</strong> {new Date(order.scheduled_delivery_date).toLocaleDateString('en-IN')}</p>}
        <h3>Gift experience</h3>
        <p>{order.gift_wrap ? Number(order.gift_packing_fee) > 0 ? 'Pack all items together in one gift wrap' : 'Gift wrapping requested' : 'No gift wrapping requested'}{order.handwritten_note ? ' · Handwritten card' : ''}{order.hide_price_in_package ? ' · Hide prices' : ''}</p>
        {order.gift_message && <p><strong>Gift message:</strong> {order.gift_message}</p>}
      </section>

      {canWrite ? <form key={order.updated_at} action={updateOrder} className="panel order-update-form">
        <h2>Fulfillment and payment</h2>
        <input type="hidden" name="id" value={order.id} />
        <label className="field">Order status<select name="status" defaultValue={order.status}>{statuses.map((status) => <option key={status} value={status}>{status === 'ready_for_pickup' ? 'Ready for collection' : label(status)}</option>)}</select></label>
        <label className="field">Packaging progress<select name="packaging_status" defaultValue={order.packaging_status || 'awaiting_artwork'}>{packaging.map((status) => <option key={status} value={status}>{label(status)}</option>)}</select></label>
        <label className="field">Payment status<select name="payment_status" defaultValue={order.payment_status}>{payments.map((status) => <option key={status} value={status}>{label(status)}</option>)}</select></label>
        <label className="field">Payment method<select name="payment_method" defaultValue={order.payment_method}>{methods.map((method) => <option key={method} value={method}>{label(method)}</option>)}</select></label>
        <label className="field">Delivery charge (INR)<input type="number" name="delivery_fee" min="0" max="100000" step="0.01" defaultValue={order.delivery_fee} /></label>
        <label><input type="checkbox" name="delivery_priced" defaultChecked={order.delivery_priced} /> Confirm this delivery charge</label>
        <label className="field">Delivery carrier<input name="tracking_carrier" maxLength={120} defaultValue={order.tracking_carrier || ''} placeholder="India Post, Delhivery…" /></label>
        <label className="field">Tracking number<input name="tracking_number" maxLength={160} defaultValue={order.tracking_number || ''} /></label>
        <label className="field full">Tracking link<input type="url" name="tracking_url" maxLength={1000} defaultValue={order.tracking_url || ''} placeholder="https://…" /></label>
        <label className="field">Dispatch due date<input type="date" name="dispatch_due" defaultValue={order.dispatch_due || ''}/></label>
        <label className="field full">Internal fulfillment note<textarea name="fulfillment_note" maxLength={1000} rows={3} defaultValue={order.fulfillment_note || ''} placeholder="Internal note for the studio team" /></label>
        <p className="muted">Customers can see packaging progress and the tracking link in their order.</p>
        <AdminSubmitButton>Save order update</AdminSubmitButton>
      </form> : <section className="panel"><h2>Fulfillment and payment</h2><p>Status: {label(order.status)} · {label(order.payment_status)}</p><p>Packaging: {label(order.packaging_status || 'awaiting artwork')}</p>{order.tracking_url && <p><a href={order.tracking_url} target="_blank" rel="noreferrer">Track shipment ↗</a></p>}</section>}
    </div>

    <section className="panel order-lines">
      <h2>Items ordered</h2>
      {items?.map((item) => <div className="order-line" key={item.id}>{item.image_url && <Image width={96} height={96} src={item.image_url} alt="" />}<div><strong>{item.product_title}</strong><p className="muted">{item.personalization_size ? 'Personalized gift · ' + item.personalization_size : 'Original painting'} · Qty {item.quantity}</p>{item.personalization_photo && (giftPhotos.get(item.id) ? <a href={giftPhotos.get(item.id)} target="_blank" rel="noreferrer">Open customer photo</a> : <p>Customer photo temporarily unavailable.</p>)}</div><strong>{money(item.line_total)}</strong></div>)}
      {items?.filter(item => item.personalization_photo).map(item => <GiftFulfillment key={item.id} itemId={item.id} orderId={id} admin canEdit={canWrite} closed={['cancelled','shipped','delivered'].includes(order.status)} />)}
      <div className="cart-summary-row"><span>Artwork subtotal</span><strong>{money(order.subtotal)}</strong></div>
      {Number(order.discount_amount) > 0 && <div className="cart-summary-row"><span>Promotion {order.promotion_code && `(${order.promotion_code})`}</span><strong>−{money(order.discount_amount)}</strong></div>}
      {Number(order.gift_packing_fee) > 0 && <div className="cart-summary-row"><span>Gift packing</span><strong>{money(order.gift_packing_fee)}</strong></div>}
      <div className="cart-summary-row"><span>Delivery</span><strong>{order.delivery_priced ? money(order.delivery_fee) : 'To be confirmed'}</strong></div>
      {(order.wallet_applied_paise || order.loyalty_applied_points) ? <div className="cart-summary-row">
        <span>Cash to collect after wallet rewards</span>
        <strong>{money(Number(order.total) - ((order.wallet_applied_paise || 0) + (order.loyalty_applied_points || 0) * 10) / 100)}</strong>
      </div> : null}
      <div className="cart-summary-row"><span>Order total</span><strong>{money(order.total)}</strong></div>
    </section>
    <section className="panel">
    <h2>Order history</h2>
    {historyError ? <p role="alert">Order history could not be loaded.</p> : !history?.length ? <p>No changes recorded yet.</p> :
      <ul>{history.map(entry => <li key={entry.id}>
        <strong>{new Date(entry.created_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})}</strong>
        {' · '}{entry.actor_id ? 'Account #' + entry.actor_id.slice(0,8).toUpperCase() : 'System'}
        <ul>{Object.entries(entry.changes as Record<string,{before:unknown;after:unknown}>).map(([field, change]) =>
          <li key={field}>{field.replaceAll('_',' ')} · {String(change.before ?? '—')} → {String(change.after ?? '—')}</li>)}</ul>
      </li>)}</ul>}
  </section>
  </>;
}
