'use client';
import Image from 'next/image';
import { createBrowserClient } from '@supabase/ssr';
import CartGiftPhoto from './cart-gift-photo';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { recordCustomerActivity } from '@/lib/customer-activity';
import { ShoppingBag, Trash2 } from 'lucide-react';

export type CartItem = { id: string; slug: string; title: string; price: number; image_url: string | null; quantity: number; personalization?: { size: string; photo: string } };
export const cartLineKey = (item: CartItem) => item.personalization?.photo ?? item.id;
type CartContextValue = { items: CartItem[]; add: (item: Omit<CartItem, 'quantity'>) => void; replace: (key: string, item: Omit<CartItem, 'quantity'>) => boolean; remove: (id: string) => void; clear: () => void };
const STORAGE_KEY = 'art-house-cart-v1';
const EMPTY_CART: CartItem[] = [];
let cartSnapshot: CartItem[] = [];
let cartInitialized = false;
let reminderSync = Promise.resolve();
function syncReminder(items: CartItem[]) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return;
  reminderSync = reminderSync.then(async () => {
    const db = createBrowserClient(url, key);
    const { data: { user } } = await db.auth.getUser();
    if (!user) return;
    const signature = items.map(item => item.id + ':' + (item.personalization?.size || '')).join(',');
    await db.from('cart_reminders').update({ item_count: items.length, cart_signature: signature, cart_changed_at: new Date().toISOString(), ready: false }).eq('user_id', user.id).eq('enabled', true);
  }).catch(() => {});
}
const cartListeners = new Set<() => void>();

function publishCart(items: CartItem[]) {
  cartSnapshot = items;
  if (typeof window !== 'undefined') localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  cartListeners.forEach(listener => listener());
  syncReminder(items);
}
function initializeCart() {
  if (cartInitialized || typeof window === 'undefined') return;
  cartInitialized = true;
  try { const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); if (Array.isArray(parsed)) cartSnapshot = parsed; }
  catch { localStorage.removeItem(STORAGE_KEY); }
}
function subscribeCart(listener: () => void) { cartListeners.add(listener); initializeCart(); listener(); return () => { cartListeners.delete(listener); }; }
function getCartSnapshot() { return cartSnapshot; }
function getServerCartSnapshot() { return EMPTY_CART; }

export function CartProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname.startsWith('/admin') || pathname === '/account/admin') return;
    function recordPresence() {
      if (document.visibilityState === 'visible') void recordCustomerActivity('active');
    }
    recordPresence();
    window.addEventListener('focus', recordPresence);
    const interval = window.setInterval(recordPresence, 300000);
    return () => {
      window.removeEventListener('focus', recordPresence);
      window.clearInterval(interval);
    };
  }, [pathname]);
  return <>{children}</>;
}

export function useCart(): CartContextValue {
  const items = useSyncExternalStore(subscribeCart, getCartSnapshot, getServerCartSnapshot);
  const add = useCallback((item: Omit<CartItem, 'quantity'>) => {
    const current = cartSnapshot;
    const existing = current.find(row => cartLineKey(row) === (item.personalization?.photo ?? item.id));
    if (existing) return;
    publishCart([...current, { ...item, quantity: 1 }]);
    void recordCustomerActivity('cart_added', item.id);
  }, []);
  const remove = useCallback((id: string) => {
    const item = cartSnapshot.find(row => cartLineKey(row) === id);
    if (!item) return;
    publishCart(cartSnapshot.filter(row => cartLineKey(row) !== id));
    void recordCustomerActivity('cart_removed', item.id);
  }, []);
  const replace = useCallback((key: string, item: Omit<CartItem, 'quantity'>) => {
    if (!cartSnapshot.some(row => cartLineKey(row) === key && row.id === item.id)) return false;
    publishCart(cartSnapshot.map(row => cartLineKey(row) === key ? { ...item, quantity: row.quantity } : row));
    return true;
  }, []);
  const clear = useCallback(() => publishCart([]), []);
  return useMemo(() => ({ items, add, replace, remove, clear }), [items, add, replace, remove, clear]);
}


export function AddToCartButton({ item, className = 'craft-button' }: { item: Omit<CartItem, 'quantity'>; className?: string }) {
  const { add } = useCart();
  const [added, setAdded] = useState(false);
  return <button type="button" className={className} onClick={() => { add(item); setAdded(true); window.setTimeout(() => setAdded(false), 1800); }}><ShoppingBag size={17} />{added ? 'Added to your cart' : 'Add to cart'}</button>;
}

export function CartCount() { const { items } = useCart(); const count = items.length; return <Link href="/cart" aria-label={`Shopping cart, ${count} items`} className="cart-count-link"><ShoppingBag size={19}/>{count > 0 && <span>{count}</span>}</Link>; }

export function CartContents() {
  const router = useRouter();
  const { items, remove } = useCart();
  const total = items.reduce((sum, item) => sum + Number(item.price), 0);
  if (!items.length) return <div className="empty-card">Your cart is waiting for a piece you love.<p><Link className="text-link" href="/shop">Browse paintings</Link></p></div>;
  return <div className="cart-layout"><section className="cart-items" aria-label="Items in your cart">{items.map(item => <article className="cart-item" key={cartLineKey(item)}>
    <Link href={`/shop/${item.slug}`} className="cart-item-image" aria-label={item.title}>{item.image_url ? <Image width={640} height={640} src={item.image_url} alt=""/> : <span aria-hidden="true">✳</span>}</Link>
    <div className="cart-item-info"><Link href={`/shop/${item.slug}`}><strong>{item.title}</strong></Link><span>₹{Number(item.price).toLocaleString('en-IN')}</span><span className="muted">{item.personalization ? 'Personalized gift · ' + item.personalization.size : 'One original painting'}</span>{item.personalization && <CartGiftPhoto path={item.personalization.photo} />}{item.personalization && <Link href={`/shop/${item.slug}?` + new URLSearchParams({ edit: cartLineKey(item).split("/").at(-1) ?? "", size: item.personalization.size }) + '#gift-personalization'}>Edit size or photo</Link>}</div>
    <button type="button" className="cart-remove" onClick={() => remove(cartLineKey(item))} aria-label={`Remove ${item.title}`}><Trash2 size={17}/></button>
  </article>)}</section><aside className="cart-summary"><h2>Order summary</h2><div className="cart-summary-row"><span>Artwork ({items.reduce((n,i)=>n+i.quantity,0)} items)</span><strong>₹{total.toLocaleString('en-IN')}</strong></div><p>Delivery cost will be confirmed by the studio before dispatch.</p><button className="button primary cart-checkout-button" onClick={() => { void recordCustomerActivity('checkout_started'); router.push('/cart/checkout'); }}>Continue to delivery details</button><Link className="cart-continue" href="/shop">Continue shopping</Link></aside></div>;
}

