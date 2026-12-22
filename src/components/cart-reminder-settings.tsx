'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createBrowserClient } from '@supabase/ssr';
import { useCart } from './cart-store';

export default function CartReminderSettings() {
  const { items } = useCart();
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const [userId, setUserId] = useState('');
  const [message, setMessage] = useState('');
  const signature = items.map(item => item.id + ':' + (item.personalization?.size || '')).join(',');
  useEffect(() => {
    const db = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
    let active = true;
    void (async () => {
      const { data: { user } } = await db.auth.getUser();
      if (!user || !active) return;
      const { data } = await db.from('cart_reminders').select('*').eq('user_id', user.id).maybeSingle();
      if (!active) return;
      setUserId(user.id); setEnabled(!!data?.enabled); setReady(!!data?.ready);
      if (data?.enabled && (data.item_count !== items.length || data.cart_signature !== signature)) {
        await db.from('cart_reminders').update({ item_count: items.length, cart_signature: signature, cart_changed_at: new Date().toISOString(), ready: false }).eq('user_id', user.id);
        if (active) setReady(false);
      }
    })();
    return () => { active = false; };
  }, [items.length, signature]);
  async function change(value: boolean) {
    const db = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
    const { error } = await db.from('cart_reminders').upsert({ user_id: userId, enabled: value, item_count: items.length, cart_signature: signature, cart_changed_at: new Date().toISOString(), ready: false });
    if (error) { setMessage('Unable to save reminder preference. Try again.'); return; }
    setEnabled(value); setReady(false); setMessage('Preference saved.');
  }
  if (!userId) return null;
  return <aside className="panel"><label><input type="checkbox" checked={enabled} onChange={event => void change(event.target.checked)}/> Email me if my cart is left for 24 hours</label>{ready && enabled && <p role="status">Your cart is waiting. <Link href="/cart">Return to cart</Link></p>}{message && <p role="status">{message}</p>}</aside>;
}

