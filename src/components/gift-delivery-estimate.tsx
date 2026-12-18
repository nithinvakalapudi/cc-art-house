'use client';

import { useState, type FormEvent } from 'react';
import { createBrowserClient } from '@supabase/ssr';

export default function GiftDeliveryEstimate({ days }: { days?: number | null }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function estimate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const pin = String(new FormData(event.currentTarget).get('pin')).trim();
    setBusy(true);
    setMessage('');
    try {
      const db = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
      const { data, error } = await db.rpc('get_delivery_quote', { p_postal_code: pin });
      if (error || !data?.priced || !data.estimated_days) {
        setMessage('The studio will confirm delivery for this PIN.');
      } else {
        setMessage(days == null
          ? `About ${data.estimated_days} days in transit. Ask the studio about preparation time.`
          : `About ${days + Number(data.estimated_days)} days from proof approval, including ${days} days for preparation.`);
      }
    } catch {
      setMessage('Delivery estimate unavailable. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return <form className="panel gift-delivery-estimate" onSubmit={estimate}>
    <label className="field">Delivery PIN<input name="pin" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required disabled={busy} onChange={() => setMessage('')} /></label>
    <button type="submit" className="button outline" disabled={busy}>{busy ? 'Checking…' : 'Check delivery estimate'}</button>
    {message && <p role="status">{message}</p>}
  </form>;
}
