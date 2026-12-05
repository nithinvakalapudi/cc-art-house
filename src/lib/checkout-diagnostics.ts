import { createBrowserClient } from '@supabase/ssr';

export function recordCheckoutDiagnostic(event: string, orderId?: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return;

  const db = createBrowserClient(url, key);
  void Promise.resolve(db.rpc('record_checkout_diagnostic', {
    p_event: event,
    ...(orderId ? { p_order_id: orderId } : {}),
  })).catch(() => {});
}
