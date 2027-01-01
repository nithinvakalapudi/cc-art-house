import StudioOverview from '@/components/studio-overview';
import { requireAdminDb } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

export default async function Admin() {
  const db = await requireAdminDb();
  const [ordersCount, waitingCount, artworkCount, messageCount, recentOrders, stock] = await Promise.all([
    db.from('orders').select('id', { count: 'exact', head: true }),
    db.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'pending_confirmation'),
    db.from('products').select('id', { count: 'exact', head: true }).eq('available', true).eq('published', true).eq('archived', false).or('stock_quantity.is.null,stock_quantity.gt.0'),
    db.from('contact_messages').select('id', { count: 'exact', head: true }),
    db.from('orders').select('id,customer_name,status,total,created_at').order('created_at', { ascending: false }).limit(6),
    db.from('products').select('stock_quantity,low_stock_threshold').eq('archived',false).gt('stock_quantity',0),
  ]);

  const low = stock.error ? null : stock.data.filter(item => item.stock_quantity <= (item.low_stock_threshold ?? 1)).length;
  return <StudioOverview pending={waitingCount.count} low={low} live={artworkCount.count}
    messages={messageCount.count} total={ordersCount.count} orders={recentOrders.data ?? []}
    ordersFailed={Boolean(recentOrders.error)} />;
}
