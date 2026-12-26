'use client';
import { useEffect, useState } from 'react';
import { createBrowserClient } from '@supabase/ssr';
import { Gift } from 'lucide-react';
import BotanicalLeafDecoration from './botanical-leaf-decoration';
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
  return <section className="panel account-boutique-referral"><BotanicalLeafDecoration className="account-panel-leaf"/><h2><Gift size={25} aria-hidden="true"/> Invite a Friend</h2><p>Earn ₹100 store credit when a new customer you invite completes their first paid delivery.</p>{code && <div className="account-referral-share"><p><small>Your referral code</small><strong>{code}</strong></p><CopyButton value={share} label="Copy invitation link"/></div>}<form onSubmit={claim}><label className="field">Invitation code<input value={invitation} onChange={event => setInvitation(event.target.value)} required /></label><button className="button outline">Accept invitation</button></form>{message && <p role="status">{message}</p>}</section>;
}

