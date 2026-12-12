'use server';

import { revalidatePath } from 'next/cache';
import { isAdmin, serverDb } from '@/lib/supabase-server';
import { sendCustomOrderEmail, sendOrderEmail } from '@/lib/order-email';

export async function retryCustomerEmail(form: FormData) {
  if (!await isAdmin()) throw new Error('Unauthorized');
  const id = String(form.get('id') || '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const db = await serverDb();
  if (!db) return;
  const { data: attempt } = await db.from('admin_email_attempts').update({ status: 'pending' })
    .eq('id', id).eq('status', 'failed').select('order_id,request_id,event,message').maybeSingle();
  if (!attempt) return;

  let sent = false;
  try {
    sent = attempt.order_id
      ? await sendOrderEmail(attempt.order_id, attempt.event + ':retry:' + Date.now())
      : await sendCustomOrderEmail(attempt.request_id, attempt.event, attempt.message ?? '');
  } catch {
    sent = false;
  } finally {
    await db.from('admin_email_attempts').update({ status: sent ? 'sent' : 'failed' }).eq('id', id);
    revalidatePath('/admin/needs-attention');
  }
}
