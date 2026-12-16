import Link from 'next/link';
import { isAdmin, requireAdminDb } from '@/lib/supabase-server';
import { retryCustomerEmail } from './actions';

function Queue({ title, items }: { title: string; items: { id: string; href: string; label: string }[] | null }) {
  return <section className="panel">
    <h2>{title}</h2>
    {items === null ? <p role="alert">This queue could not be loaded.</p> : items.length
      ? <ul>{items.map(item => <li key={item.id}><Link href={item.href}>{item.label}</Link></li>)}</ul>
      : <p>Nothing needs attention here.</p>}
  </section>;
}

export default async function NeedsAttentionPage() {
  const db = await requireAdminDb();
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format();
  const [confirm, dispatch, cod, requests, reminders, quotes, emails, canWrite] = await Promise.all([
    db.from('orders').select('id').eq('status', 'pending_confirmation').order('created_at').limit(50),
    db.from('orders').select('id,dispatch_due').in('status', ['confirmed','preparing'])
      .lt('dispatch_due', today).is('first_dispatched_at', null).order('dispatch_due').limit(50),
    db.from('orders').select('id').eq('status', 'delivered').eq('payment_method', 'cash_on_delivery').in('payment_status', ['unpaid','pending']).limit(50),
    db.from('custom_orders').select('id,painting_type,custom_order_quotes(id)').is('custom_order_quotes', null)
      .eq('production_status', 'submitted').order('created_at').limit(50),
    db.from('custom_orders').select('id,painting_type,follow_up_on').lte('follow_up_on',today)
      .not('production_status','in','(cancelled,refunded,delivered)').order('follow_up_on').limit(50),
    db.from('custom_order_quotes').select('id,custom_order_id,expires_on').eq('status','sent')
      .order('expires_on', { nullsFirst: false }).limit(50),
    db.from('admin_email_attempts').select('id,order_id,request_id,event,status,created_at')
      .order('created_at', { ascending: false }).limit(50),
    isAdmin(),
  ]);
  const orderItems = (rows: { id: string; dispatch_due?: string }[] | null) =>
    rows?.map(row => ({ id: row.id, href: '/admin/orders/' + row.id,
      label: 'Order #' + row.id.slice(0,8).toUpperCase() + (row.dispatch_due ? ' · Due ' + row.dispatch_due : '') })) ?? null;
  return <>
    <h1>Needs attention</h1>
    <Queue title="Orders awaiting confirmation" items={orderItems(confirm.data)} />
    <Queue title="Dispatch overdue" items={orderItems(dispatch.data)} />
    <Queue title="Delivered COD awaiting payment" items={orderItems(cod.data)} />
    <Queue title="Custom requests awaiting a quote" items={requests.data?.map(row =>
      ({ id: row.id, href: '/admin/custom-orders/' + row.id, label: row.painting_type })) ?? null} />
    <Queue title="Studio follow-ups due" items={reminders.data?.map(row =>
      ({ id: row.id, href: '/admin/custom-orders/' + row.id, label: row.painting_type + ' · ' + row.follow_up_on })) ?? null} />
    <Queue title="Quotes awaiting the customer" items={quotes.data?.map(row => ({
      id: row.id, href: '/admin/custom-orders/' + row.custom_order_id,
      label: 'Quote #' + row.custom_order_id.slice(0,8).toUpperCase() +
        (row.expires_on ? (row.expires_on < today ? ' · Expired ' : ' · Expires ') + row.expires_on : ''),
    })) ?? null} />
    <section className="panel">
      <h2>Customer email history</h2>
      {emails.error ? <p role="alert">Email history could not be loaded.</p> : !emails.data?.length ? <p>No email attempts recorded yet.</p> :
        <ul>{emails.data.map(email => <li key={email.id}>
          <Link href={email.order_id ? '/admin/orders/' + email.order_id : '/admin/custom-orders/' + email.request_id}>
            {email.order_id ? 'Order update' : email.event}
          </Link>{' · '}{email.status}{' · '}{new Date(email.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
          {canWrite && email.status === 'failed' && <form action={retryCustomerEmail}>
            <input type="hidden" name="id" value={email.id} />
            <button className="button outline">Retry email</button>
          </form>}
        </li>)}</ul>}
    </section>
    <Link href="/admin/catalogue-checks">Review catalogue checks</Link>
  </>;
}
