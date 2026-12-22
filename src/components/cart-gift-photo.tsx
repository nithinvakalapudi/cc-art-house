'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { createBrowserClient } from '@supabase/ssr';

export default function CartGiftPhoto({ path }: { path: string }) {
  const [photo, setPhoto] = useState('');
  useEffect(() => {
    let active = true;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) return;
    const db = createBrowserClient(url, key);
    void db.storage.from('gift-order-photos').createSignedUrl(path, 300).then(({ data }) => {
      if (active) setPhoto(data?.signedUrl ?? '');
    });
    return () => { active = false; };
  }, [path]);
  return photo ? <Image className="cart-gift-photo" src={photo} alt="Your personalized photo" width={80} height={80} unoptimized /> : <small>Personalized photo saved</small>;
}
