import Link from 'next/link';
import { requireAdminDb } from '@/lib/supabase-server';

type Order = {
  id: string; total: number; status: string; payment_status: string; payment_method: string;
  state: string; created_at: string; first_dispatched_at: string | null;
};
type Report = {
  paid: number; refunded: number; pending_cod: number; average: number | null; orders: Order[];
  cancelled: number; delivered_unpaid: number; dispatch_hours: number | null;
  inventory: { id: string; title: string; age: number; adds: number; orders: number }[];
  searches: { term: string; sessions: number; empty: number; added: number }[];
  first_time: number; returning: number; repeat_days: number | null;
  repeat_buyers: { user_id: string; orders: number; first_in_window: string; previous_order_at: string }[];
  repeat_categories: { name: string; orders: number }[];
  states: { state: string; orders: number; cancelled: number; delivered_unpaid: number }[];
};

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const date = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' });
const codDue = (order: Order) => order.payment_method === 'cash_on_delivery'
  && ['unpaid', 'pending'].includes(order.payment_status) && order.status !== 'cancelled';

function Orders({ rows }: { rows: Order[] }) {
  if (!rows.length) return <p>No matching orders in the latest 200 orders for this period.</p>;
  return <ul>{rows.map(order => <li key={order.id}>
    <Link href={'/admin/orders/' + order.id}>Order #{order.id.slice(0, 8).toUpperCase()}</Link>
    {' · '}{date.format(new Date(order.created_at))}{' · '}{money.format(order.total)}{' · '}{order.status.replaceAll('_', ' ')}
  </li>)}</ul>;
}

export default async function AdminInsights({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const db = await requireAdminDb();
  const days = (await searchParams).days === '30' ? 30 : 7;
  const { data, error } = await db.rpc('admin_commerce_insights', { p_days: days });
  const report = data as Report | null;
  return <>
    <h1>Store insights</h1>
    <nav aria-label="Reporting period">
      <Link href="?days=7" aria-current={days === 7 ? 'page' : undefined}>Last 7 days</Link>
      {' · '}
      <Link href="?days=30" aria-current={days === 30 ? 'page' : undefined}>Last 30 days</Link>
      {' · '}
      <Link href={'/admin/customer-activity?days=' + days}>Customer activity</Link>
    </nav>
    {error || !report ? <p role="alert">Store insights could not be loaded.</p> : <>
      <section className="panel">
        <h2>Revenue and refunds</h2>
        <p>Totals use the current payment status of orders placed during this period. Details cover the latest 200 orders.</p>
        <details><summary>Collected sales · {money.format(report.paid)}</summary><Orders rows={report.orders.filter(o => o.payment_status === 'paid')} /></details>
        <details><summary>Refunded order value · {money.format(report.refunded)}</summary><Orders rows={report.orders.filter(o => o.payment_status === 'refunded')} /></details>
        <details><summary>Pending COD · {money.format(report.pending_cod)}</summary><Orders rows={report.orders.filter(codDue)} /></details>
        <details><summary>Average paid order · {report.average === null ? '—' : money.format(report.average)}</summary><Orders rows={report.orders.filter(o => o.payment_status === 'paid')} /></details>
      </section>
      <section className="panel">
        <h2>Inventory aging</h2>
        <p>Oldest available artwork first. Age is measured from the catalogue creation date. Cart adds and orders reflect the selected period.</p>
        {!report.inventory.length && <p>No available artwork.</p>}
        <ul>{report.inventory.map(item => <li key={item.id}>
          <Link href={'/admin/products/' + item.id}>{item.title}</Link>
          {' · '}{item.age} days old{' · '}
          <Link href={'/admin/customer-activity?' + new URLSearchParams({ days: String(days), event: 'cart_added', artwork: item.title }) + '#timeline'}>{item.adds} sessions added to cart</Link>
          {' · '}{item.orders} orders
        </li>)}</ul>
      </section>
      <section className="panel">
        <h2>Delivery and COD</h2>
        <details><summary>Average time to dispatch · {report.dispatch_hours === null ? '—' : report.dispatch_hours.toFixed(1) + ' hours'}</summary>
          <p>Dispatch timing starts with the first dispatch recorded after this feature was added.</p>
          <Orders rows={report.orders.filter(o => o.first_dispatched_at)} />
        </details>
        <details><summary>Cancelled · {report.cancelled}</summary><Orders rows={report.orders.filter(o => o.status === 'cancelled')} /></details>
        <details><summary>Delivered COD still unpaid · {report.delivered_unpaid}</summary><Orders rows={report.orders.filter(o => o.status === 'delivered' && codDue(o))} /></details>
        {report.states.map(state => <details key={state.state}>
          <summary>{state.state} · {state.orders} orders · {state.cancelled} cancelled · {state.delivered_unpaid} delivered COD unpaid</summary>
          <Orders rows={report.orders.filter(o => o.state === state.state)} />
        </details>)}
      </section>
      <section className="panel">
        <h2>Search demand</h2>
        <p>Counts use anonymous sessions with optional activity tracking enabled. A cart add is attributed to the latest search within 30 minutes.</p>
        {!report.searches.length && <p>No tracked searches yet.</p>}
        {report.searches.map(search => <details key={search.term}>
          <summary>{search.term} · {search.sessions} sessions · {search.empty} with no results · {search.added} with cart adds</summary>
          <Link href={'/shop?' + new URLSearchParams({ q: search.term })}>View current shop results</Link>
        </details>)}
      </section>
      <section className="panel">
        <h2>Repeat customers</h2>
        <p>{report.first_time} first-time buyers · {report.returning} returning buyers with a paid order before this period</p>
        <details><summary>Average time between purchases · {report.repeat_days === null ? '—' : report.repeat_days.toFixed(1) + ' days'}</summary>
          <ul>{report.repeat_buyers.map(buyer => <li key={buyer.user_id}>
            Customer #{buyer.user_id.slice(0, 8).toUpperCase()} · {buyer.orders} paid orders this period · {date.format(new Date(buyer.previous_order_at))} to {date.format(new Date(buyer.first_in_window))}
          </li>)}</ul>
        </details>
        <details><summary>Repeat purchases by category</summary>
          <ul>{report.repeat_categories.map(category => <li key={category.name}>{category.name} · {category.orders} paid orders</li>)}</ul>
        </details>
      </section>
    </>}
  </>;
}
