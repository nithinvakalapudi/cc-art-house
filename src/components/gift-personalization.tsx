'use client';

import { createBrowserClient } from '@supabase/ssr';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { ImagePlus, ShoppingBag } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { WishlistButton } from './wishlist';
import { useCart, type CartItem } from './cart-store';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const db = url && key ? createBrowserClient(url, key) : null;
const extensions: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const money = (amount: number) => '₹' + amount.toLocaleString('en-IN');

export default function GiftPersonalization({ item, sizes, prices = [], originalPrices = [], originalPrice }: {
  item: Omit<CartItem, 'quantity'>; sizes: string[]; prices?: number[]; originalPrices?: number[]; originalPrice?: number;
}) {
  const { add } = useCart();
  const router = useRouter();
  const saving = useRef(false);
  const [selectedSize, setSelectedSize] = useState(sizes[0] ?? '');
  const index = sizes.indexOf(selectedSize);
  const selectedPrice = Number(prices[index] ?? item.price);
  const original = Number(originalPrices[index] ?? originalPrice ?? selectedPrice);
  const discount = original > selectedPrice ? Math.round((1 - selectedPrice / original) * 100) : 0;
  const [busy, setBusy] = useState(false);
  const [shareStatus, setShareStatus] = useState('');
  const [error, setError] = useState('');
  const [photo, setPhoto] = useState<File>();
  const [preview, setPreview] = useState('');
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;
    if (!db) { setError('Photo uploads are temporarily unavailable.'); return; }

    const photo = new FormData(event.currentTarget).get('photo');
    const extension = photo instanceof File ? extensions[photo.type] : undefined;
    if (!sizes.includes(selectedSize) || !(photo instanceof File) || !extension || !photo.size || photo.size > 5_000_000) {
      setError('Select an available size and choose one JPG, PNG, or WebP photo up to 5 MB.');
      return;
    }

    saving.current = true;
    setBusy(true);
    setError('');
    try {
      const { data } = await db.auth.getUser();
      if (!data.user) {
        const returnTo = '/account?' + new URLSearchParams({ returnTo: 'gift', design: item.slug });
        router.push(returnTo);
        return;
      }
      const path = [data.user.id, item.id, crypto.randomUUID() + '.' + extension].join('/');
      const { error: uploadError } = await db.storage.from('gift-order-photos').upload(path, photo, { contentType: photo.type });
      if (uploadError) { setError('The photo could not be uploaded. Please try again.'); return; }
      add({ ...item, price: selectedPrice, personalization: { size: selectedSize, photo: path } });
      router.push('/cart');
    } catch {
      setError('The gift could not be added. Please try again.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return <>
    <div className="artwork-price-row gift-price-row" aria-live="polite">
      {original > selectedPrice && <s aria-label={`Original price ${money(original)}`}>{money(original)}</s>}
      <p className="artwork-price">{money(selectedPrice)}</p>
      {discount > 0 && <span>{discount}% OFF</span>}
    </div>
    <form className="panel gift-personalization" onSubmit={submit}>
      <h2>Personalize this design</h2>
      <fieldset className="gift-size-picker" disabled={busy}>
        <legend>Finished size</legend>
        <div className="gift-size-grid">
          {sizes.map(size => <label key={size}>
            <input type="radio" name="size" value={size} required checked={size === selectedSize}
              onChange={() => setSelectedSize(size)} />
            <span className="gift-size-label">{size}</span>
            <span className="gift-size-price">{money(Number(prices[sizes.indexOf(size)] ?? item.price))}</span>
          </label>)}
        </div>
      </fieldset>
      <label className="gift-photo-picker">
        <input name="photo" type="file" required accept="image/jpeg,image/png,image/webp" disabled={busy}
          aria-label="Photo for your gift" onChange={event => {
            const file = event.target.files?.[0];
            setPhoto(file);
            setPreview(file && extensions[file.type] && file.size <= 5_000_000 ? URL.createObjectURL(file) : '');
          }} />
        {preview ? <Image src={preview} alt="Selected photo preview" width={48} height={48} unoptimized /> : <ImagePlus size={24} aria-hidden="true" />}
        <span><strong>{photo?.name || 'Choose your photo'}</strong>
          <small>{photo ? 'Tap to replace photo' : 'JPG, PNG or WebP · up to 5 MB'}</small></span>
      </label>
      {error && <p role="alert">{error}</p>}
      <button className="button primary" type="submit" disabled={busy}><ShoppingBag size={18} aria-hidden="true" /> {busy ? 'Uploading photo…' : 'Add personalized gift to cart'}</button>
      <div className="gift-product-actions">
        <WishlistButton id={item.id} />
        <button type="button" className="button outline" onClick={async () => {
          try {
            await navigator.clipboard.writeText(new URL(`/shop/${item.slug}`, window.location.origin).href);
            setShareStatus('Link copied');
          } catch {
            setShareStatus('Copy the product link from your address bar.');
          }
        }}>Share</button>
        {shareStatus && <small role="status">{shareStatus}</small>}
      </div>
    </form>
  </>;
}
