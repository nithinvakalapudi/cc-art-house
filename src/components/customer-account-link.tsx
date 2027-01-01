'use client';

import { createBrowserClient } from '@supabase/ssr';
import { UserRound } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

export default function CustomerAccountLink() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) return;
    const client = createBrowserClient(url, key);
    const { data } = client.auth.onAuthStateChange((_, session) => setSignedIn(Boolean(session?.user)));
    return () => data.subscription.unsubscribe();
  }, []);
  return <Link href="/account" className="customer-account-link" aria-label={signedIn ? "Account" : "Sign in"} title={signedIn ? "Account" : "Sign in"}>
    <UserRound size={17} aria-hidden="true" />
    <span>{signedIn ? 'Account' : 'Sign in'}</span>
  </Link>;
}
