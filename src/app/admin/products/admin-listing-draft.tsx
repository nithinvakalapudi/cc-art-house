'use client';

import { useState, type MouseEvent } from 'react';

export default function AdminListingDraft() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function generate(event: MouseEvent<HTMLButtonElement>) {
    const form = event.currentTarget.form;
    if (!form || busy) return;
    const values = new FormData(form);
    const description = String(values.get('description') ?? '').trim();
    const imageUrl = String(values.get('image_url') ?? '').trim();
    setBusy(true);
    setMessage('Drafting listing details…');
    try {
      let image: string | undefined;
      if (imageUrl) {
        const url = new URL(imageUrl, location.origin);
        const storage = process.env.NEXT_PUBLIC_SUPABASE_URL;
        if (url.origin !== location.origin && (!storage || url.origin !== new URL(storage).origin)) {
          throw new Error('Upload the photo through the listing editor to use it in the draft.');
        }
        const response = await fetch(url, { credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(10000) });
        if (!response.ok) throw new Error('Could not read the listing photo. Check the photo and try again.');
        const blob = await response.blob();
        if (blob.size > 5_000_000) throw new Error('Choose a listing photo up to 5 MB.');
        image = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      }
      if (!description && !image) throw new Error('Add a listing photo or description first.');
      const response = await fetch('/api/admin/listing-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image, description }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      let count = 0;
      for (const [name, suggestion] of Object.entries(result.draft)) {
        const field = form.elements.namedItem(name);
        if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) continue;
        if (field.value.trim() || typeof suggestion !== 'string' || !suggestion.trim()) continue;
        field.value = suggestion;
        field.dispatchEvent(new Event('input', { bubbles: true }));
        count++;
      }
      setMessage(count ? `Filled ${count} blank fields. Review the suggestions before saving.` : 'No additional blank fields could be filled from the information provided.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not generate a draft.');
    } finally {
      setBusy(false);
    }
  }

  return <div className="full">
    <button type="button" className="button outline" disabled={busy} onClick={generate}>Fill details with AI</button>
    <p className="muted">Uses the main listing photo and description. Only send images you have permission to share for automated drafting.</p>
    <p role="status">{message}</p>
  </div>;
}
