import { hasAdminPortalAccess, serverDb } from '@/lib/supabase-server';

const columns = ['id', 'created_at', 'status', 'payment_status', 'payment_method', 'total'] as const;
function csvCell(value: unknown) {
  const text = String(value ?? '');
  return '"' + (/^\s*[=+@-]|^[\r\n\t]/.test(text) ? "'" : '') + text.replaceAll('"', '""') + '"';
}

function parseDate(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const timestamp = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value ? timestamp : NaN;
}

export async function GET(request: Request) {
  if (!await hasAdminPortalAccess()) return new Response('Admin access required.', { status: 403 });
  const params = new URL(request.url).searchParams;
  const from = parseDate(params.get('from'));
  const through = parseDate(params.get('through'));
  if (!Number.isFinite(from) || !Number.isFinite(through) || through < from || through - from > 365 * 86_400_000) {
    return new Response('Choose a valid date range of up to one year.', { status: 400 });
  }
  const db = await serverDb();
  if (!db) return new Response('Reports unavailable.', { status: 503 });
  const offset = 330 * 60_000;
  const rows: (string | number)[][] = [];
  const sales = params.get('report') === 'sales';
  const byDate = new Map<string, { count: number; paise: number }>();
  for (let start = 0; ; start += 500) {
    const { data, error } = await db.from('orders').select(columns.join(',') as 'id,created_at,status,payment_status,payment_method,total')
      .gte('created_at', new Date(from - offset).toISOString()).lt('created_at', new Date(through + 86_400_000 - offset).toISOString())
      .order('created_at').order('id').range(start, start + 499);
    if (error) return new Response('Could not load report.', { status: 503 });
    for (const order of data) {
      if (!sales) rows.push(columns.map(column => order[column] ?? ''));
      else if (order.payment_status === 'paid' && order.status !== 'cancelled') {
        const day = new Date(Date.parse(order.created_at) + offset).toISOString().slice(0, 10);
        const item = byDate.get(day) ?? { count: 0, paise: 0 };
        item.count++;
        item.paise += Math.round(Number(order.total) * 100);
        byDate.set(day, item);
      }
    }
    if (data.length < 500) break;
  }
  const csv = sales
    ? [['order_date_ist', 'paid_orders', 'paid_order_total_inr'], ...Array.from(byDate, ([day, item]) => [day, item.count, (item.paise / 100).toFixed(2)])]
    : [columns, ...rows];
  return new Response(csv.map(row => row.map(csvCell).join(',')).join('\r\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${sales ? 'sales' : 'orders'}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
