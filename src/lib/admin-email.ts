import { sendCustomOrderEmail, sendOrderEmail } from '@/lib/order-email';
import { serverDb } from '@/lib/supabase-server';

export async function deliverAdminEmail(input: { order_id?: string; request_id?: string; event: string; message?: string }) {
  const db = await serverDb();
  if (!db) return false;
  const { data: attempt } = await db.from('admin_email_attempts').insert(input).select('id').single();
  if (!attempt) return false;
  let sent = false;
  try {
    sent = input.order_id
      ? await sendOrderEmail(input.order_id, input.event)
      : await sendCustomOrderEmail(input.request_id!, input.event, input.message ?? '');
  } catch {
    sent = false;
  }
  await db.from('admin_email_attempts').update({ status: sent ? 'sent' : 'failed' }).eq('id', attempt.id);
  return sent;
}
