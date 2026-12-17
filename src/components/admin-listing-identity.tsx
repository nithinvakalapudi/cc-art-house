'use client';

import { useState } from 'react';

function slugFromTitle(title: string) {
  return title.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 200).replace(/-$/, '');
}

export default function AdminListingIdentity({ initialTitle = '', initialSlug = '' }: {
  initialTitle?: string;
  initialSlug?: string;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [customSlug, setCustomSlug] = useState<string | null>(initialSlug || null);
  const slug = customSlug ?? slugFromTitle(title);

  return <>
    <label className="field">Title<input name="title" required maxLength={200} value={title}
      onChange={event => setTitle(event.target.value)} /></label>
    <label className="field">Slug<input name="slug" required minLength={2} maxLength={200}
      pattern="[a-z0-9\-]+" value={slug} onChange={event => setCustomSlug(event.target.value)}
      autoCapitalize="none" spellCheck={false} />
      <small>Use lowercase letters, numbers, and hyphens.</small>
      {customSlug !== null && <button type="button" className="text-link" onClick={() => setCustomSlug(null)}>Generate from title</button>}
    </label>
  </>;
}
