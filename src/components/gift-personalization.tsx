'use client';

import { createBrowserClient } from '@supabase/ssr';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { ImagePlus, ShoppingBag } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { WishlistButton } from './wishlist';
import { cartLineKey, useCart, type CartItem } from './cart-store';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const db = url && key ? createBrowserClient(url, key) : null;
const extensions: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const money = (amount: number) => '₹' + amount.toLocaleString('en-IN');

export default function GiftPersonalization({ item, sizes, prices = [], originalPrices = [], originalPrice, signedIn = false, initialSize, editKey }: {
  item: Omit<CartItem, 'quantity'>; sizes: string[]; prices?: number[]; originalPrices?: number[]; originalPrice?: number; signedIn?: boolean; initialSize?: string; editKey?: string;
}) {
  const { add, items, replace } = useCart();
  const editing = editKey ? items.find(row => row.id === item.id && row.personalization && cartLineKey(row).split("/").at(-1) === editKey) : undefined;
  const router = useRouter();
  const saving = useRef(false);
  const photoInput = useRef<HTMLInputElement>(null);
  const frameDialog = useRef<HTMLDialogElement>(null);
  const [selectedSize, setSelectedSize] = useState(initialSize && sizes.includes(initialSize) ? initialSize : sizes[0] ?? '');
  const index = sizes.indexOf(selectedSize);
  const selectedPrice = Number(prices[index] ?? item.price);
  const original = Number(originalPrices[index] ?? originalPrice ?? selectedPrice);
  const discount = original > selectedPrice ? Math.round((1 - selectedPrice / original) * 100) : 0;
  const [busy, setBusy] = useState(false);
  const [shareStatus, setShareStatus] = useState('');
  const [added, setAdded] = useState(false);
  const [error, setError] = useState('');
  const [photo, setPhoto] = useState<File>();
  const [zoom, setZoom] = useState(1);
  const [horizontal, setHorizontal] = useState(50);
  const [vertical, setVertical] = useState(50);
  const [preview, setPreview] = useState('');
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current || added) return;
    if (!db) { setError('Photo uploads are temporarily unavailable.'); return; }

    const photo = new FormData(event.currentTarget).get('photo');
    const hasNewPhoto = photo instanceof File && photo.size > 0;
    const extension = hasNewPhoto ? extensions[photo.type] : undefined;
    if (!sizes.includes(selectedSize) || (hasNewPhoto ? !extension || photo.size > 25_000_000 : !editing?.personalization)) {
      setError('Select an available size and choose one JPG, PNG, or WebP photo up to 25 MB.');
      return;
    }

    saving.current = true;
    setBusy(true);
    setError('');
    try {
      const { data } = await db.auth.getUser();
      if (!data.user) {
        const returnTo = '/account?' + new URLSearchParams({ returnTo: 'gift', design: item.slug, size: selectedSize });
        router.push(returnTo);
        return;
      }
      let path = editing?.personalization?.photo;
      if (hasNewPhoto) {
        const bitmap = await createImageBitmap(photo);
        const canvas = document.createElement('canvas');
        canvas.width = 1200; canvas.height = 960;
        const scale = Math.max(canvas.width / bitmap.width, canvas.height / bitmap.height) * zoom;
        const width = bitmap.width * scale;
        const height = bitmap.height * scale;
        const context = canvas.getContext('2d');
        if (!context) { bitmap.close(); throw new Error('Photo editing unavailable'); }
        context.drawImage(bitmap, (canvas.width - width) * horizontal / 100, (canvas.height - height) * vertical / 100, width, height);
        bitmap.close();
        const crop = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92));
        if (!crop) throw new Error('Could not prepare the photo');
        path = [data.user.id, item.id, crypto.randomUUID() + '.jpg'].join('/');
        const { error: uploadError } = await db.storage.from('gift-order-photos').upload(path, crop, { contentType: 'image/jpeg' });
        if (uploadError) { setError('The photo could not be uploaded. Please try again.'); return; }
      }
      if (!path?.startsWith(data.user.id + '/')) { setError('Choose a photo for this account.'); return; }
      const updated = { ...item, price: selectedPrice, personalization: { size: selectedSize, photo: path } };
      if (editKey) {
        if (!editing || !replace(cartLineKey(editing), updated)) { setError('This cart item is no longer available to edit.'); return; }
        router.push('/cart');
      } else {
        add(updated);
        setAdded(true);
      }
    } catch {
      setError('The gift could not be added. Please try again.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  const signInUrl = '/account?' + new URLSearchParams({
    returnTo: 'gift', design: item.slug, size: selectedSize,
  });
  const needsPhoto = !photo && !editing;

  return <>
    <div className="artwork-price-row gift-price-row" aria-live="polite">
      {original > selectedPrice && <s aria-label={`Original price ${money(original)}`}>{money(original)}</s>}
      <p className="artwork-price">{money(selectedPrice)}</p>
      {discount > 0 && <span>{discount}% OFF</span>}
    </div>
    <form id="gift-personalization" className="panel gift-personalization" onSubmit={submit}>
      <h2>{editKey ? "Edit personalization" : "Personalize this design"}</h2>
      <fieldset className="gift-size-picker" disabled={busy}>
        <legend>Finished size</legend>
        <div className="gift-size-grid">
          {sizes.map(size => <label key={size}>
            <input type="radio" name="size" value={size} required checked={size === selectedSize}
              onChange={() => { setSelectedSize(size); setAdded(false); }} />
            <span className="gift-size-label">{size}</span>
            <span className="gift-size-price">{money(Number(prices[sizes.indexOf(size)] ?? item.price))}</span>
          </label>)}
        </div>
      </fieldset>
      {signedIn ? <>
      <label className="gift-photo-picker">
        <input ref={photoInput} name="photo" type="file" required={!editing} accept="image/jpeg,image/png,image/webp" disabled={busy}
          aria-label="Upload photo for your gift" onChange={event => {
            const file = event.target.files?.[0];
            setError('');
            setAdded(false);
            const valid = Boolean(file && extensions[file.type] && file.size > 0 && file.size <= 25_000_000);
            setPhoto(valid ? file : undefined);
            if (file && (!extensions[file.type] || !file.size || file.size > 25_000_000)) {
              setError('Choose a JPG, PNG, or WebP photo up to 25 MB.');
            }
            setPreview(file && valid ? URL.createObjectURL(file) : '');
          }} />
        {preview ? <Image src={preview} alt="Selected photo preview" width={48} height={48} unoptimized /> : <ImagePlus size={24} aria-hidden="true" />}
        <span><strong>{photo?.name || (editing ? 'Replace photo (optional)' : 'Upload your photo (required)')}</strong>
          <small>{photo ? 'Tap to replace photo' : 'JPG, PNG or WebP · up to 25 MB'}</small></span>
      </label>
      {preview && <><button type="button" className="button outline" onClick={() => frameDialog.current?.showModal()}>Open full-screen photo adjustment</button><dialog ref={frameDialog} className="gift-frame-dialog" aria-label="Adjust gift photo"><button type="button" className="button outline" onClick={() => frameDialog.current?.close()}>Done</button><fieldset className="gift-frame-controls">
        <legend>Adjust the photo inside the frame</legend>
        <div className="gift-frame-preview"><Image src={preview} alt="Photo inside an illustrative frame" width={800} height={640} unoptimized style={{objectPosition: `${horizontal}% ${vertical}%`, transformOrigin: `${horizontal}% ${vertical}%`, transform: `scale(${zoom})`}} /></div>
        <small>Illustrative opening. The studio will share a proof of the finished design.</small>
        <label className="field">Zoom<input type="range" min="1" max="3" step="0.05" value={zoom} onChange={event => setZoom(Number(event.target.value))} /></label>
        <label className="field">Horizontal position<input type="range" min="0" max="100" value={horizontal} onChange={event => setHorizontal(Number(event.target.value))} /></label>
        <label className="field">Vertical position<input type="range" min="0" max="100" value={vertical} onChange={event => setVertical(Number(event.target.value))} /></label>
      </fieldset></dialog><div className="gift-frame-preview"><Image src={preview} alt="Selected crop" width={800} height={640} unoptimized style={{objectPosition: `${horizontal}% ${vertical}%`, transformOrigin: `${horizontal}% ${vertical}%`, transform: `scale(${zoom})`}} /></div></>}
      {error && <p role="alert">{error}</p>}
      <div role="status">
        {added && <p>Added to cart. <Link className="text-link" href="/cart">View cart</Link></p>}
      </div>
      <button className="button primary" type="submit" disabled={busy || added}><ShoppingBag size={18} aria-hidden="true" /> {busy ? 'Uploading photo…' : editKey ? 'Save personalization' : added ? 'Added to cart' : 'Add personalized gift to cart'}</button>
      </> : <div>
        <p>Sign in to upload a photo for your gift. Your selected size will be kept.</p>
        <a className="button primary" href={signInUrl}>Sign in to upload photo</a>
      </div>}
      <div className="gift-mobile-purchase">
        <strong>{money(selectedPrice)}</strong>
        {signedIn ? added ? <Link className="button primary" href="/cart">View cart</Link> : needsPhoto
          ? <button type="button" className="button primary" onClick={() => photoInput.current?.click()}><ImagePlus size={18} aria-hidden="true"/> Upload photo</button>
          : <button type="submit" className="button primary" disabled={busy}>{busy ? 'Uploading photo…' : editKey ? 'Save personalization' : 'Add to cart'}</button>
          : <a className="button primary" href={signInUrl}>Sign in to upload</a>}
      </div>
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
