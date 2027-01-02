'use client';

import { useEffect, useRef, useState } from 'react';
import { listingChecks } from './listing-checks';

export default function AdminListingReview({ categories, shopHref }: {
  categories: { id: string; slug: string }[];
  shopHref?: string;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [formValues, setFormValues] = useState<FormData>();
  const [phone, setPhone] = useState(true);
  useEffect(() => {
    const form = panel.current?.closest('form');
    if (!form) return;
    const read = () => setFormValues(new FormData(form));
    read();
    form.addEventListener('input', read);
    form.addEventListener('change', read);
    return () => {
      form.removeEventListener('input', read);
      form.removeEventListener('change', read);
    };
  }, []);

  const value = (name: string) => String(formValues?.get(name) ?? '').trim();
  const sizePrices = (formValues?.getAll('personalization_price') ?? []).map(Number);
  const sizes = (formValues?.getAll('personalization_size') ?? []).map((size, index) => ({
    size: String(size).trim(), price: sizePrices[index],
  })).filter(option => option.size || option.price);
  const title = value('title');
  const description = value('description');
  const checks = listingChecks({
    title, description, image_url: value('image_url'), medium: value('medium'), dimensions: value('dimensions'),
    framing_details: value('framing_details'), dispatch_details: value('dispatch_details'),
    gift_preparation_days: value('gift_preparation_days') === '' ? null : Number(value('gift_preparation_days')),
    personalization_sizes: sizes.map(option => option.size), personalization_prices: sizes.map(option => option.price),
  }, categories.find(category => category.id === value('category_id'))?.slug);
  const photos = ['Main listing', 'Detail view', 'Framed view', 'In a room for scale'].map((label, index) => ({
    label,
    src: value(index ? `gallery_url_${index}` : 'image_url'),
    alt: index ? value(`gallery_alt_${index}`) : title,
  })).filter(photo => /^https?:\/\/|^\/(?!\/)/i.test(photo.src));
  const price = Number(value('price'));
  const sale = price * (1 - Number(value('discount_percent')) / 100);

  return <div className="full" ref={panel}>
    <h2>Ready to publish?</h2>
    <ul>{checks.map(check => <li key={check.label}>
      {check.complete ? check.review ? 'Review' : 'Complete' : 'Missing'} · {check.label}
    </li>)}</ul>
    <details className="panel">
      <summary>Preview listing and photos</summary>
      <p className="muted">Preview uses your current edits. Check orientation, full image edges, and descriptions before saving.</p>
      <button type="button" aria-pressed={phone} onClick={() => setPhone(true)}>Phone</button>{' '}
      <button type="button" aria-pressed={!phone} onClick={() => setPhone(false)}>Desktop</button>
      <div style={{ maxWidth: phone ? 390 : undefined, margin: '1rem auto' }}>
        <h3>{title || 'Untitled listing'}</h3>
        <p>{price > 0 ? sale.toLocaleString('en-IN', { style: 'currency', currency: 'INR' }) : 'Price on request'}</p>
        {description && <p>{description}</p>}
        {!photos.length && <p>No photos to preview yet.</p>}
        <div style={{ display: 'grid', gridTemplateColumns: phone ? '1fr' : 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: '1rem' }}>
          {photos.map(photo => <figure key={photo.label} style={{ margin: 0 }}>
            {/* The draft URL may be on an external host. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.src} alt={photo.alt || photo.label} loading="lazy" referrerPolicy="no-referrer" style={{ width: '100%', aspectRatio: '4 / 5', objectFit: 'contain' }} />
            <figcaption>{photo.label} · {photo.alt || 'Image description missing'}</figcaption>
          </figure>)}
        </div>
      </div>
      {shopHref && <a href={shopHref} target="_blank" rel="noreferrer">Open published storefront listing ↗</a>}
    </details>
  </div>;
}
