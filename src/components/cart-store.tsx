'use client';
import { isMadeToOrderArtwork } from '@/lib/artwork-fulfillment';
import Image from 'next/image';
import { createBrowserClient } from '@supabase/ssr';
import { GIFT_PACKING_FEE, readGiftPacking, saveGiftPacking } from '@/lib/gift-packing';
import CartGiftPhoto from './cart-gift-photo';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { recordCustomerActivity } from '@/lib/customer-activity';
import BotanicalLeafDecoration from './botanical-leaf-decoration';
import { WishlistButton } from './wishlist';
import type { Product } from '@/lib/data';
import { ArrowRight, ChevronRight, Gift, Leaf, LockKeyhole, ShieldCheck, ShoppingBag, TicketPercent, Trash2, Truck } from 'lucide-react';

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
  const clear = useCallback(() => { publishCart([]); saveGiftPacking(false, ''); }, []);
  return useMemo(() => ({ items, add, replace, remove, clear }), [items, add, replace, remove, clear]);
}


export function AddToCartButton({ item, className = 'craft-button' }: { item: Omit<CartItem, 'quantity'>; className?: string }) {
  const { add } = useCart();
  const [added, setAdded] = useState(false);
  return <button type="button" className={className} onClick={() => { add(item); setAdded(true); window.setTimeout(() => setAdded(false), 1800); }}><ShoppingBag size={17} />{added ? 'Added to your cart' : 'Add to cart'}</button>;
}

export function CartCount() { const { items } = useCart(); const count = items.length; return <Link href="/cart" aria-label={`Shopping cart, ${count} items`} className="cart-count-link"><ShoppingBag size={19}/>{count > 0 && <span>{count}</span>}</Link>; }

type CartCatalogueEntry = Pick<Product, 'id' | 'price' | 'original_price' | 'available' | 'stock_quantity' | 'medium'>;
const cartMoney = (value: number) => '₹' + value.toLocaleString('en-IN', { maximumFractionDigits: 2 });

export function CartContents({ catalogue, delivery }: { catalogue: CartCatalogueEntry[]; delivery: React.ReactNode }) {
  const router = useRouter();
  const { items, remove } = useCart();
  const [packing, setPacking] = useState(readGiftPacking);
  const packingFee = packing.enabled ? GIFT_PACKING_FEE : 0;
  function updatePacking(enabled: boolean, message: string) {
    setPacking({ enabled, message });
    saveGiftPacking(enabled, message);
  }
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
  function checkout(coupon = false) {
    void recordCustomerActivity('checkout_started');
    router.push(coupon ? '/cart/checkout#checkout-coupon' : '/cart/checkout');
  }

  return <>
    <header className="cart-boutique-heading">
      <BotanicalLeafDecoration className="cart-heading-leaves"/>
      <h1>My Cart ({count})</h1>
      <p>Review your selected artworks and proceed to checkout.</p>
    </header>
    {!items.length ? <div className="empty-card">Your cart is waiting for a piece you love.<p><Link className="text-link" href="/shop">Browse paintings</Link></p></div> :
      <div className="cart-layout">
        <section className="cart-items" aria-label="Items in your cart">{items.map(item => {
          const listing = catalogue.find(product => product.id === item.id);
          const regular = Number(listing?.original_price);
          const price = Number(item.price);
          const discount = !item.personalization && price > 0 && Number(listing?.price) === price && regular > price
            ? Math.round(100 * (regular - price) / regular) : 0;
          const availability = listing && (!listing.available || listing.stock_quantity === 0) ? 'Currently unavailable'
            : isMadeToOrderArtwork(item.slug) ? 'Made to order'
            : listing?.stock_quantity === 1 ? 'One available' : 'Original artwork';
          return <article className="cart-item" key={cartLineKey(item)}>
            <Link href={`/shop/${item.slug}`} className="cart-item-image" aria-label={item.title}>{item.image_url ? <Image width={220} height={220} src={item.image_url} alt=""/> : <span aria-hidden="true">✳</span>}</Link>
            <div className="cart-item-info">
              <Link href={`/shop/${item.slug}`}><strong>{item.title}</strong></Link>
              <span className="muted">{item.personalization ? 'Personalized gift · ' + item.personalization.size : listing?.medium ? listing.medium + ' · ' + availability : availability}</span>
              <div className="cart-line-price">{discount > 0 && <del>{cartMoney(regular)}</del>}<strong>{cartMoney(price)}</strong>{discount > 0 && <small>{discount}% OFF</small>}</div>
              <span className="cart-quantity">Qty {item.quantity}</span>
              {item.personalization && <><CartGiftPhoto path={item.personalization.photo}/><Link href={`/shop/${item.slug}?` + new URLSearchParams({ edit: cartLineKey(item).split('/').at(-1) ?? '', size: item.personalization.size }) + '#gift-personalization'}>Edit size or photo</Link></>}
            </div>
            <div className="cart-line-actions">
              <button type="button" className="cart-remove" onClick={() => remove(cartLineKey(item))} aria-label={`Remove ${item.title}`}><Trash2 size={19}/></button>
              <WishlistButton id={item.id} compact/>
            </div>
          </article>;
        })}</section>
        <div className="cart-boutique-order">
          <button type="button" className="cart-coupon-link" onClick={() => checkout(true)}><TicketPercent size={21}/> Apply Coupon <ChevronRight size={18}/></button>
          <fieldset className="cart-summary">
            <legend>Make it a gift</legend>
            <label><input type="checkbox" checked={packing.enabled} onChange={event => updatePacking(event.target.checked, packing.message)}/> Pack all items together in one gift wrap · ₹{GIFT_PACKING_FEE}</label>
            {packing.enabled && <label className="field">Gift message (optional)<textarea rows={3} maxLength={500} value={packing.message} onChange={event => updatePacking(true, event.target.value)}/></label>}
          </fieldset>
          <aside className="cart-summary">
            <BotanicalLeafDecoration className="cart-summary-leaves"/>
            <h2>Order Summary</h2>
            <div className="cart-summary-row"><span>Subtotal ({count} {count === 1 ? 'item' : 'items'})</span><strong>{cartMoney(subtotal)}</strong></div>
            <div className="cart-summary-row"><span>Shipping</span><span>Calculated at checkout</span></div>
            {packingFee > 0 && <div className="cart-summary-row"><span>Gift packing</span><strong>{cartMoney(packingFee)}</strong></div>}
            <div className="cart-summary-row cart-summary-total"><strong>Estimated total</strong><strong>{cartMoney(subtotal + packingFee)}</strong></div>
          </aside>
          <button type="button" className="button primary cart-checkout-button" onClick={() => checkout()}><LockKeyhole size={18}/> Proceed to Checkout <ArrowRight size={18}/></button>
          <p className="cart-secure-note"><ShieldCheck size={17}/> Secure checkout · Pay on delivery</p>
          <div className="cart-trust"><span><Leaf size={23}/>100% Handmade</span><span><Gift size={23}/>Perfect for Gifting</span><span><Truck size={23}/>Safe Delivery</span></div>
          {delivery}
          <Link className="cart-continue" href="/shop">Continue shopping</Link>
        </div>
      </div>}
  </>;
}
