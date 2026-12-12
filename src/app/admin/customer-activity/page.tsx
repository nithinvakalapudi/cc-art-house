import Link from 'next/link';
import { requireAdminDb } from '@/lib/supabase-server';

const events = {
  request_received: 'Custom request received',
  quote_sent: 'Quote sent',
  quote_accepted: 'Quote accepted',
  delivery_lookup_failed: 'Delivery lookup failed',
  delivery_unpriced: 'Delivery charge unavailable',
  item_unavailable: 'Artwork unavailable',
  coupon_rejected: 'Coupon rejected',
  order_rejected: 'Order submission failed',
  order_confirmation_failed: 'Order confirmation failed',
  price_requires_quote: 'Artwork price requires quote',
  gift_wrap_requires_quote: 'Gift wrap requires quote',
  active: 'Storefront activity',
  cart_added: 'Added to cart',
  cart_removed: 'Removed from cart',
  checkout_started: 'Checkout started',
  order_placed: 'Order placed',
} as const;

const dateFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
const timeFormat = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });

export default async function CustomerActivityPage({ searchParams }: {
  searchParams: Promise<{ date?: string; event?: string; actor?: string; days?: string; artwork?: string }>;
}) {
  const db = await requireAdminDb();
  const filters = await searchParams;
  const parts = Object.fromEntries(dateFormat.formatToParts(new Date()).map(part => [part.type, part.value]));
  const today = [parts.year, parts.month, parts.day].join('-');
  const date = filters.date && /^\d{4}-\d{2}-\d{2}$/.test(filters.date) &&
    Number.isFinite(Date.parse(filters.date)) ? filters.date : today;
  const event = Object.keys(events).find(key => key === filters.event) as keyof typeof events | undefined;
  const actor = filters.actor === 'guest' || filters.actor === 'customer' ? filters.actor : '';
  const start = (day: string) => new Date(day + 'T00:00:00+05:30').toISOString();
  const end = (day: string) => new Date(Date.parse(start(day)) + 86400000).toISOString();

  const days = filters.days === '30' ? 30 : 7;
  const since = new Date(Date.parse(start(today)) - (days - 1) * 86400000).toISOString();
  const artwork = typeof filters.artwork === 'string' ? filters.artwork.slice(0, 200) : '';
  const insightLink = (event: string, title?: string) => '/admin/customer-activity?' +
    new URLSearchParams({ days: String(days), event, ...(title ? { artwork: title } : {}) }).toString() + '#timeline';

  let timeline = db.from('customer_activity_timeline').select('id,created_at,event,user_id,guest_id,customer_email,artwork,order_id,request_id')
    .gte('created_at', filters.date ? start(date) : since).lt('created_at', end(filters.date ? date : today)).order('created_at', { ascending: false }).limit(200);
  if (event) timeline = timeline.eq('event', event);
  else timeline = timeline.neq('event', 'active');
  if (artwork) timeline = timeline.eq('artwork', artwork);
  if (actor === 'guest') timeline = timeline.not('guest_id', 'is', null);
  if (actor === 'customer') timeline = timeline.not('user_id', 'is', null);
  const [activity, rows, insights] = await Promise.all([
    db.rpc('customer_activity_today'), timeline, db.rpc('customer_insights', { p_start: since, p_end: end(today) }),
  ]);
  const data = insights.data as {
    carts: number; checkouts: number; orders: number; hours_to_quote: number | null;
    totals: Record<string, number>; demand: { artwork: string; available: boolean | null; adds: number; removals: number }[];
  } | null;
  const blockers = ['delivery_lookup_failed','delivery_unpriced','item_unavailable','coupon_rejected',
    'order_rejected','order_confirmation_failed','price_requires_quote','gift_wrap_requires_quote'] as const;
  const rate = (value: number, base: number) => base ? Math.round(100 * value / base) + '%' : '—';


  return <>
    <h1>Customer activity</h1>
    <section className="panel">
      <h2>Active today</h2>
      {activity.error ? <p role="alert">Today’s activity could not be loaded.</p> : <>
        <p>{activity.data?.customers ?? 0} signed-in customers · {activity.data?.guests ?? 0} anonymous guest sessions</p>
        <ul>{(activity.data?.recent_customers ?? []).map((customer: { user_id: string; email: string | null; last_seen: string }) =>
          <li key={customer.user_id}>{customer.email || 'Customer ' + customer.user_id.slice(0, 8)} · {timeFormat.format(new Date(customer.last_seen))}</li>)}</ul>
      </>}
    </section>
    <section className="panel">
      <h2>Customer insights</h2>
      <nav aria-label="Insight date range">
        <Link href="?days=7" aria-current={days === 7 ? 'page' : undefined}>Last 7 days</Link>
        {' · '}
        <Link href="?days=30" aria-current={days === 30 ? 'page' : undefined}>Last 30 days</Link>
      </nav>
      {!data ? <p role="alert">Insights could not be loaded.</p> : <>
        <h3>Checkout funnel</h3>
        <p>Consented sessions with events in order during this period.</p>
        <ul>
          <li><Link href={insightLink('cart_added')}>{data.carts} added to cart</Link></li>
          <li><Link href={insightLink('checkout_started')}>{data.checkouts} started checkout</Link> · {rate(data.carts - data.checkouts, data.carts)} drop-off</li>
          <li><Link href={insightLink('order_placed')}>{data.orders} placed an order</Link> · {rate(data.checkouts - data.orders, data.checkouts)} drop-off</li>
        </ul>
        <h3>Most wanted artworks</h3>
        {!data.demand.length && <p>No cart activity in this period.</p>}
        <ul>{data.demand.map(item => <li key={item.artwork}>{item.artwork} · {item.available === null ? 'Unlisted' : item.available ? 'Available' : 'Unavailable'} · <Link href={insightLink('cart_added', item.artwork)}>{item.adds} adds</Link> · <Link href={insightLink('cart_removed', item.artwork)}>{item.removals} removals</Link></li>)}</ul>
        <h3>Checkout blockers</h3>
        <ul>{blockers.map(key => <li key={key}><Link href={insightLink(key)}>{events[key]} · {data.totals[key] ?? 0}</Link></li>)}</ul>
        <h3>Custom quote activity</h3>
        <ul>{(['request_received','quote_sent','quote_accepted'] as const).map(key => <li key={key}>
          <Link href={insightLink(key)}>{events[key]} · {data.totals[key] ?? 0}</Link>
        </li>)}</ul>
        <p>Average time to first quote · {data.hours_to_quote === null ? '—' : data.hours_to_quote + ' hours'}</p>
      </>}
    </section>
    <section className="panel" id="timeline">
      <h2>Activity timeline</h2>
      <form className="form-grid" action="/admin/customer-activity#timeline">
        <input type="hidden" name="days" value={days} />
        <label className="field">Artwork title<input name="artwork" defaultValue={artwork} maxLength={200} /></label>
        <label className="field">Date (India time)<input name="date" type="date" defaultValue={filters.date ? date : ''} /></label>
        <label className="field">Event<select name="event" defaultValue={event ?? ''}>
          <option value="">Cart and checkout events</option>
          {Object.entries(events).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <label className="field">Visitor<select name="actor" defaultValue={actor}>
          <option value="">Everyone</option><option value="customer">Signed-in customers</option><option value="guest">Anonymous guests</option>
        </select></label>
        <div><button className="button primary">Apply filters</button></div>
      </form>
      {rows.error ? <p role="alert">Timeline could not be loaded.</p> : !rows.data?.length ? <p>No matching activity.</p> :
        <div className="admin-table-scroll"><table className="table">
          <caption>Latest {rows.data.length} matching events</caption>
          <thead><tr><th scope="col">Time</th><th scope="col">Visitor</th><th scope="col">Event</th><th scope="col">Details</th></tr></thead>
          <tbody>{rows.data.map(row => <tr key={row.id}>
            <td>{timeFormat.format(new Date(row.created_at))}</td>
            <td>{row.user_id ? row.customer_email || 'Customer ' + row.user_id.slice(0, 8) : row.guest_id ? 'Guest ' + row.guest_id.slice(0, 8) : 'Custom request'}</td>
            <td>{events[row.event as keyof typeof events]}</td>
            <td>{row.artwork || (row.order_id ? '#' + row.order_id.slice(0, 8).toUpperCase() : row.request_id ? '#' + row.request_id.slice(0, 8).toUpperCase() : '—')}</td>
          </tr>)}</tbody>
        </table></div>}
    </section>
  </>;
}
