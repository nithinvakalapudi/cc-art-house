import Link from 'next/link';
import { adminAccess, requireAdminDb } from '@/lib/supabase-server';

const issueActions: Record<string, string> = {
  payment_closed: 'Check the order for a pending payment.',
  payment_declined: 'Check payment status before asking the customer to retry.',
  payment_verification_failed: 'Reconcile the order with the payment provider before requesting another payment.',
  payment_start_failed: 'Check payment configuration and delivery pricing.',
  delivery_lookup_failed: 'Check whether the customer entered the city and state manually.',
  item_unavailable: 'Review inventory before offering a replacement.',
  coupon_rejected: 'Check the offer dates and eligibility.',
  order_confirmation_failed: 'Look for an existing order before helping the customer retry.',
};

export default async function OperationsPage() {
  const db = await requireAdminDb();
  const [role, orders, stock, diagnostics, notifications] = await Promise.all([
    adminAccess(),
    db.from('orders').select('id,user_id,status,payment_status,payment_method,delivery_method,address_line1,postal_code,scheduled_delivery_date,created_at,cancelled_by').order('created_at', { ascending: false }).limit(250),
    db.from('products').select('id,title,stock_quantity,low_stock_threshold').eq('published', true).eq('archived', false).order('stock_quantity').limit(250),
    db.from('checkout_diagnostics').select('id,customer_id,order_id,event,created_at').order('created_at', { ascending: false }).limit(150),
    db.from('order_notification_events').select('id,order_id,event,status,created_at').order('created_at', { ascending: false }).limit(50),
  ]);
  const now = new Date();
  const today = new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
  const date = (value: string) => new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  const label = (value: string) => value.replaceAll('_', ' ');
  const exceptions = (orders.data ?? []).flatMap(order => {
    const reasons: string[] = [];
    if (order.status === 'cancelled' && order.cancelled_by === 'customer') reasons.push('Cancelled by customer');
    if (['cancelled', 'delivered'].includes(order.status)) return reasons.length ? [{ order, reasons }] : [];
    if (order.payment_method === 'razorpay' && order.payment_status !== 'paid') reasons.push('Online payment needs review');
    if (order.delivery_method !== 'pickup' && (!order.address_line1 || !order.postal_code)) reasons.push('Delivery details missing');
    if (order.scheduled_delivery_date && order.scheduled_delivery_date < today) reasons.push('Requested delivery date passed');
    return reasons.length ? [{ order, reasons }] : [];
  });
  const lowStock = (stock.data ?? []).filter(item => item.stock_quantity !== null && item.stock_quantity <= (item.low_stock_threshold ?? 1));
  const issues = (diagnostics.data ?? []).filter(item => !['checkout_started', 'order_received', 'payment_verified'].includes(item.event));
  const followedThrough = new Map<string, string>();
  for (const order of orders.data ?? []) {
    if (order.user_id && !followedThrough.has(order.user_id)) followedThrough.set(order.user_id, order.created_at);
  }
  const attempts = new Map<string, string>();
  for (const event of diagnostics.data ?? []) {
    if (event.event === 'checkout_started' && !attempts.has(event.customer_id)) attempts.set(event.customer_id, event.created_at);
  }
  const incomplete = [...attempts].filter(([id, time]) =>
    now.getTime() - Date.parse(time) > 30 * 60_000 && (followedThrough.get(id) ?? '') < time);

  return <div className="admin-feature-page">
    <header className="admin-feature-heading"><div><h1>Store operations</h1><p>Review orders, customer issues, stock and notification activity.</p></div>
      <span className="admin-readonly-tag">{role === 'viewer' ? 'Read only' : role === 'owner' ? 'Owner access' : 'Write access'}</span></header>
    <section className="panel"><h2>Order exceptions</h2>
      {orders.error ? <p>Order data couldn’t load.</p> : exceptions.length ? <ul className="admin-ranking-list">{exceptions.map(({ order, reasons }) =>
        <li key={order.id}><span>{reasons.join(' · ')}</span><OrderLink id={order.id} /></li>)}</ul> : <p>No exceptions in the latest 250 orders.</p>}
    </section>
    <section className="panel"><h2>Customer issue inbox</h2>
      {diagnostics.error ? <p>Checkout diagnostics couldn’t load.</p> : issues.length ? <ul className="admin-ranking-list">{issues.map(event =>
        <li key={event.id}><span>{label(event.event)}<small>{date(event.created_at)} · Customer {event.customer_id.slice(0, 8)}</small>
          {issueActions[event.event] && <small>{issueActions[event.event]}</small>}</span>
          {event.order_id && <OrderLink id={event.order_id} />}</li>)}</ul> : <p>No issues in recent checkout reports.</p>}
      <Link href="/admin/activity">View full activity log</Link>
    </section>
    <section className="panel"><h2>Incomplete checkouts</h2>
      <p>Recent signed-in checkout attempts older than 30 minutes with no later order found in the latest 250 records.</p>
      {orders.error || diagnostics.error ? <p>Checkout follow-up data couldn’t load.</p> : incomplete.length ? <ul>{incomplete.map(([id, time]) =>
        <li key={id}>Customer {id.slice(0, 8)} · {date(time)}</li>)}</ul> : <p>No incomplete attempts found.</p>}
    </section>
    <section className="panel"><h2>Low stock</h2>
      {stock.error ? <p>Inventory couldn’t load.</p> : lowStock.length ? <ul className="admin-ranking-list">{lowStock.map(item =>
        <li key={item.id}><Link href={`/admin/products/${item.id}`}>{item.title}</Link><span>{item.stock_quantity} remaining</span></li>)}</ul> : <p>No low-stock alerts in the checked inventory.</p>}
      <Link href="/admin/inventory">Open inventory</Link>
    </section>
    <section className="panel"><h2>Notification health</h2>
      {notifications.error ? <p>Order notification history couldn’t load.</p> : notifications.data?.length ? <ul className="admin-ranking-list">{notifications.data.map(event =>
        <li key={event.id}><span>{event.event} · {event.status}<small>{date(event.created_at)}</small></span><OrderLink id={event.order_id} /></li>)}</ul> : <p>No order notification attempts recorded.</p>}
      <p>OTP delivery is tracked separately by Supabase Auth.</p>
    </section>
    <section className="panel"><h2>Reports</h2>
      <form className="form-grid" method="get" action="/api/admin/order-export">
        <label className="field">From (India time)<input name="from" type="date" required /></label>
        <label className="field">Through (India time)<input name="through" type="date" required /></label>
        <button className="button secondary" name="report" value="orders">Download orders CSV</button>
        <button className="button secondary" name="report" value="sales">Download sales CSV</button>
      </form>
    </section>
  </div>;
}

function OrderLink({ id }: { id: string }) {
  return <Link href={`/admin/orders/${id}`}>Order #{id.slice(0, 8).toUpperCase()}</Link>;
}
