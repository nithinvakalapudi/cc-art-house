'use client';

import { useEffect } from 'react';
import { createBrowserClient } from '@supabase/ssr';
import { getActivitySession } from '@/lib/customer-activity';

export default function ShopSearchActivity({ term, noResults }: { term: string; noResults: boolean }) {
  useEffect(() => {
    try {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      const session = getActivitySession();
      if (!url || !key || !session) return;
      void Promise.resolve(createBrowserClient(url, key).rpc('record_shop_search', {
        p_session: session, p_term: term, p_empty: noResults,
      })).catch(() => {});
    } catch {
      // Optional analytics must never interrupt shopping.
    }
  }, [term, noResults]);
  return null;
}
