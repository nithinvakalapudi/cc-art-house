import { createBrowserClient } from '@supabase/ssr';

export async function recordCustomerActivity(
  event: 'active' | 'cart_added' | 'cart_removed' | 'checkout_started' | 'order_placed',
  productId?: string,
) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) return;
    const guest = getActivitySession();
    if (!guest) return;
    await createBrowserClient(url, key).rpc('record_customer_activity', {
      p_event: event, p_guest: guest, p_product: event.startsWith('cart_') ? productId : null, p_order: event === 'order_placed' ? productId : null,
    });
  } catch {
    // Activity recording is optional and must never interrupt shopping.
  }
}

export function getActivitySession() {
  if (localStorage.getItem('art-house-cookie-choice') !== 'accepted') return null;
  const session = sessionStorage.getItem('art-house-activity-session') || crypto.randomUUID();
  sessionStorage.setItem('art-house-activity-session', session);
  return session;
}
