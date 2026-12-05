import { requireAdminDb } from '@/lib/supabase-server';
import Link from 'next/link';

export const dynamic = 'force-dynamic';
const titleCase = (value: string) => value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

function displayChange(value: unknown) {
  if (value && typeof value === 'object' && 'before' in value && 'after' in value) {
    return `${value.before ?? 'Empty'} → ${value.after ?? 'Empty'}`;
  }
  return String(value);
}

export default async function ActivityPage() {
  const db = await requireAdminDb();
  const { data: diagnostics, error: diagnosticError } = await db.from('checkout_diagnostics')
    .select('id,customer_id,order_id,event,created_at')
    .order('created_at', { ascending: false }).limit(150);
  const { data: entries, error } = await db.from('admin_activity_log').select('id,actor_email,action,entity_type,entity_id,summary,created_at').order('created_at', { ascending: false }).limit(150);
  return <div className="admin-feature-page">
    <header className="admin-feature-heading"><div><span className="admin-eyebrow">STUDIO AUDIT TRAIL</span><h1>Admin activity</h1><p>Recent changes to paintings, orders, offers, and site settings.</p></div><span className="admin-readonly-tag">Latest 150 changes</span></header>
    <section className="panel">
      <h2>Customer checkout and payment events</h2>
      <p>Latest 150 browser reports. Use the order record to confirm payment and fulfillment status.</p>
      {diagnosticError ? <p className="notice">Checkout diagnostics are unavailable. Check the database migration and try again.</p>
        : !diagnostics?.length ? <p>No checkout events recorded yet.</p>
        : <div className="admin-activity-list">{diagnostics.map(entry => <article className="admin-activity-entry" key={entry.id}>
          <span className="admin-activity-dot" aria-hidden="true" />
          <div>
            <strong>{titleCase(entry.event)}</strong>
            <p><small>{new Date(entry.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST · Customer {entry.customer_id.slice(0, 8)}</small></p>
            {entry.order_id && <Link href={`/admin/orders/${entry.order_id}`}>View order #{entry.order_id.slice(0, 8).toUpperCase()}</Link>}
          </div>
        </article>)}</div>}
    </section>
    {error && <p className="notice">Activity history could not be loaded. The admin database migration may still be running.</p>}
    <section className="admin-activity-list">{entries?.map((entry) => <article className="admin-activity-entry" key={entry.id}><span className={`admin-activity-dot ${entry.action}`}/><div><p><strong>{titleCase(entry.action)} {titleCase(entry.entity_type.replaceAll('_', ' '))}</strong><span>{entry.actor_email || 'System'}</span></p><small>{new Date(entry.created_at).toLocaleString('en-IN')} · {entry.entity_id.slice(0, 14)}</small>{Object.keys(entry.summary || {}).length > 0 && <div className="admin-activity-summary">{Object.entries(entry.summary as Record<string, unknown>).filter(([, value]) => value !== null && value !== '').map(([key, value]) => <span key={key}><b>{titleCase(key)}:</b> {displayChange(value)}</span>)}</div>}</div></article>)}</section>
    {!entries?.length && !error && <section className="panel admin-empty-state">Admin changes will be recorded here as your store is managed.</section>}
  </div>;
}
