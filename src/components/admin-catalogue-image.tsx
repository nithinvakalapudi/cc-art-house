'use client';

import { hasSupportedImageSignature } from '@/lib/image-signature';
import { createBrowserClient } from '@supabase/ssr';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const db = url && key ? createBrowserClient(url, key) : null;
const bucket = 'catalogue-images';
const extensions: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export default function AdminCatalogueImage({ name, label, initialUrl = '' }: {
  name: string;
  label: string;
  initialUrl?: string;
}) {
  const [value, setValue] = useState(initialUrl);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const notifyAfterUpload = useRef(false);

  useEffect(() => {
    if (!notifyAfterUpload.current) return;
    notifyAfterUpload.current = false;
    input.current?.dispatchEvent(new Event('change', { bubbles: true }));
  }, [value]);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const picker = event.currentTarget;
    const file = picker.files?.[0];
    if (!file) return;
    picker.value = '';
    const extension = extensions[file.type];
    setFailed(true);
    if (!extension || !file.size || file.size > 5_000_000 || !await hasSupportedImageSignature(file)) {
      setMessage('Choose a JPG, PNG, or WebP image up to 5 MB.');
      return;
    }
    if (!db) { setMessage('Image uploads are temporarily unavailable.'); return; }

    setBusy(true);
    setFailed(false);
    setMessage('Uploading image…');
    const form = picker.form;
    const blockSave = (submitEvent: Event) => submitEvent.preventDefault();
    form?.addEventListener('submit', blockSave);
    try {
      const { data: { user } } = await db.auth.getUser();
      if (!user) throw new Error('Sign in again before uploading.');
      const path = user.id + '/' + crypto.randomUUID() + '.' + extension;
      const { error } = await db.storage.from(bucket).upload(path, file, { contentType: file.type });
      if (error) throw error;
      notifyAfterUpload.current = true;
      setValue(db.storage.from(bucket).getPublicUrl(path).data.publicUrl);
      setMessage('Image uploaded. Save the listing to use it.');
    } catch {
      setFailed(true);
      setMessage('Image upload failed. Try again or paste an image URL.');
    } finally {
      form?.removeEventListener('submit', blockSave);
      setBusy(false);
    }
  }

  return <div className="field">
    <label className="field">{label}<input ref={input} name={name} value={value} readOnly={busy}
      onChange={event => setValue(event.target.value)} placeholder="https://… or /artist-gallery/image.jpg" /></label>
    <label className="field">Upload {label.toLowerCase()}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={upload} /></label>
    {message && <small role={failed ? 'alert' : 'status'}>{message}</small>}
  </div>;
}
