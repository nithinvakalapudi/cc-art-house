import StudioTable from '@/components/studio-table';
import Link from 'next/link';
import { requireAdminDb } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

export default async function Orders() {
  const db = await requireAdminDb();
  const { data, error } = await db!.from('orders').select('id,customer_name,customer_email,phone,status,payment_status,total,created_at,cancelled_by').order('created_at', { ascending: false }).limit(100);
  return <><h1>Customer orders</h1><p className="muted">Delivery information and order status for your latest 100 orders.</p>{error && <div className="notice">Orders aren’t available yet. Apply the store orders database migration to enable checkout.</div>}<div className="panel order-list-panel"><StudioTable headers={["Order","Customer","Delivery contact","Status","Payment","Total","Placed"]} label="Latest orders" hint="Order ID, name or phone" records={(data??[]).map(o=>({text:[o.id,"#"+o.id.slice(0,8),o.customer_name,o.phone,o.customer_email].join(" "),state:o.status}))}>{data?.map(o=><tr key={o.id}><td data-label="Order"><Link href={`/admin/orders/${o.id}`}><strong>#{o.id.slice(0,8).toUpperCase()}</strong></Link></td><td data-label="Customer">{o.customer_name}</td><td data-label="Delivery contact">{o.customer_email && <>{o.customer_email}<br/></>}<a href={`tel:${o.phone}`}>{o.phone}</a></td><td data-label="Status">{o.status.replaceAll('_',' ')}{o.cancelled_by === 'customer' && <small className="customer-cancelled-label">Cancelled by customer</small>}</td><td data-label="Payment">{o.payment_status}</td><td data-label="Total">₹{Number(o.total).toLocaleString('en-IN')}</td><td data-label="Placed">{new Date(o.created_at).toLocaleDateString('en-IN')}</td></tr>)}</StudioTable>{!error && !data?.length && <p>No customer orders yet. New orders will appear here.</p>}</div></>;
}
