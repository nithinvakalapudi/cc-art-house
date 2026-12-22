'use client';
import { useEffect, useState } from 'react';
import { createBrowserClient } from '@supabase/ssr';
import CopyButton from './copy-button';

export default function ReferralRewards() {
  const [code, setCode] = useState('');
  const [invitation, setInvitation] = useState('');
  const [message, setMessage] = useState('');
  const [share, setShare] = useState('');
  useEffect(() => {
    const db = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
    void db.rpc('get_referral_code').then(({data, error}) => {
      if (error) setMessage('Referral rewards are temporarily unavailable.');
      else { setCode(data); setShare(window.location.origin + '/account?ref=' + data); }
    });
    queueMicrotask(() => setInvitation(new URLSearchParams(window.location.search).get('ref') || ''));
  }, []);
  async function claim(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const db = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
    const { data, error } = await db.rpc('claim_referral', { p_code: invitation.trim() });
    setMessage(data && !error ? 'Invitation accepted.' : 'This invitation cannot be accepted. Use a valid code before your first order.');
  }
  return <section className="panel"><h2>Invite a friend</h2><p>Earn ₹100 store credit when a new customer you invite completes their first paid delivery.</p>{code && <><p>{code}</p><CopyButton value={share} label="Copy invitation link"/></>}<form onSubmit={claim}><label className="field">Invitation code<input value={invitation} onChange={event => setInvitation(event.target.value)} required /></label><button className="button outline">Accept invitation</button></form>{message && <p role="status">{message}</p>}</section>;
}

