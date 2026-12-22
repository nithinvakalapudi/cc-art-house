'use client';
import Link from 'next/link';
import { useSyncExternalStore, useEffect } from 'react';
import { useCart } from './cart-store';

type Viewed = { slug: string; title: string };
const key = 'cc-recently-viewed';
const empty: Viewed[] = [];
let cachedRaw: string | null = null;
let cached: Viewed[] = empty;
function snapshot() {
  try {
    const raw = localStorage.getItem('art-house-cookie-choice') === 'accepted' ? localStorage.getItem(key) : null;
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      cached = raw ? JSON.parse(raw) : empty;
    }
    return cached;
  } catch { return empty; }
}
function subscribe(listener: () => void) {
  window.addEventListener('cc-viewed', listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener('cc-viewed', listener);
    window.removeEventListener('storage', listener);
  };
}
export function RecordViewed({ slug, title }: Viewed) {
  useEffect(() => {
    if (localStorage.getItem('art-house-cookie-choice') !== 'accepted') return;
    localStorage.setItem(key, JSON.stringify([{ slug, title }, ...snapshot().filter(item => item.slug !== slug)].slice(0, 6)));
    window.dispatchEvent(new Event('cc-viewed'));
  }, [slug, title]);
  return null;
}
export function RecentlyViewed() {
  const items = useSyncExternalStore(subscribe, snapshot, () => empty);
  if (!items.length) return null;
  return <section className="shopping-discovery"><div><h2>Recently viewed</h2><div className="discovery-links">{items.map(item => <Link key={item.slug} href={'/shop/' + encodeURIComponent(item.slug)}>{item.title}</Link>)}</div></div></section>;
}
export function CartReminder() {
  const { items } = useCart();
  if (!items.length) return null;
  return <aside className="discovery-welcome"><div><strong>Your favourites are waiting</strong><p>{items.length} {items.length === 1 ? 'item' : 'items'} in your cart on this device.</p></div><Link href="/cart">Continue shopping your cart</Link></aside>;
}
