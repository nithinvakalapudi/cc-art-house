import { createClient } from '@supabase/supabase-js';
import nodemailer from 'nodemailer';

export async function deliverCartReminders() {
  const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key, SMTP_HOST: host, SMTP_USER: user, SMTP_PASSWORD: pass, SMTP_FROM: from, CART_REMINDER_QA_EMAIL: qaEmail } = process.env;
  if (!url || !key || !host || !from) throw new Error('Cart reminder delivery is not configured');
  if (process.env.NETLIFY !== 'true' && !qaEmail) throw new Error('Local delivery requires a QA recipient');
  const port = Number(process.env.SMTP_PORT || 587);
  const mail = nodemailer.createTransport({ host, port, secure: port === 465, ...(user && pass ? { auth: { user, pass } } : {}), connectionTimeout: 10000, socketTimeout: 15000 });
  const db = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await db.rpc('claim_cart_reminder_emails', { p_qa_email: qaEmail || null });
  if (error) throw error;
  let sent = 0;
  let failed = 0;
  for (const row of data ?? []) {
    try {
      const { data: current, error: readError } = await db.from('cart_reminders').select('enabled,ready,item_count,email_sent_at').eq('user_id', row.user_id).eq('cart_changed_at', row.cart_changed_at).maybeSingle();
      if (readError) throw readError;
      if (!current?.enabled || !current.ready || !current.item_count || current.email_sent_at) continue;
      await mail.sendMail({ from, to: row.email, subject: 'Your CC Art Works favourites are waiting', text: 'You asked us to remind you about the items in your cart. Return to https://cc-art-works.netlify.app/cart whenever you are ready. You can disable reminders in your account preferences.' });
      const { error: saveError } = await db.from('cart_reminders').update({ email_sent_at: new Date().toISOString() }).eq('user_id', row.user_id).eq('cart_changed_at', row.cart_changed_at);
      if (saveError) throw saveError;
      sent++;
    } catch { failed++; }
  }
  return { sent, failed };
}

