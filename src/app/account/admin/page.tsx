'use client';

import '../../studio-admin.css';
import { ArrowLeft, LockKeyhole } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserClient } from '@supabase/ssr';
import PasswordField from '@/components/password-field';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const db = url && key ? createBrowserClient(url, key) : null;

export default function AdminSignIn() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!db) { setMessage('Admin sign-in is temporarily unavailable.'); return; }
    setBusy(true); setMessage('');
    try {
      const { data, error } = await db.auth.signInWithPassword({ email: email.trim(), password });
      if (error) {
        const normalized = error.message.toLowerCase();
        setMessage(normalized.includes('invalid login credentials')
          ? 'That email and password do not match. Check both details or use “Forgot your password?” to reset it.'
          : normalized.includes('email not confirmed')
            ? 'Confirm this email address in Supabase before signing in, or ask the store owner for help.'
            : error.message);
        return;
      }
      const { data: role, error: roleError } = await db.from('user_roles').select('role').eq('user_id', data.user.id).in('role', ['admin', 'owner']).maybeSingle();
      if (roleError || !role) {
        await db.auth.signOut();
        setMessage('This email does not have studio admin access. Ask the owner to add it.');
        return;
      }
      router.push('/admin');
      router.refresh();
    } catch {
      setMessage('We couldn’t reach the sign-in service. Check your connection and try again.');
    } finally {
      setPassword('');
      setBusy(false);
    }
  }

  return <section className="studio-access" aria-labelledby="studio-access-title">
    <div className="studio-entry">
      <div className="studio-illustration" aria-hidden="true">
        <span>CC Art Works</span>
        <strong>The studio</strong>
      </div>
      <div className="studio-credentials">
        <div className="studio-caption"><LockKeyhole size={14} aria-hidden="true"/> Invited team members</div>
        <h1 id="studio-access-title">Admin sign in</h1>
        <p>Use your studio account to manage artwork, orders and requests.</p>
        <form onSubmit={signIn} className="account-form">
        <label className="field">Admin email<input type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" /></label>
        <label className="field">Password<PasswordField autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} /></label>
        <button className="button primary account-submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in to studio'}</button>
      </form>
        <p role="status" className="studio-feedback">{message}</p>
        <Link className="studio-reset" href="/account/reset-password">Forgot your password?</Link>
        <Link className="studio-customer" href="/account"><ArrowLeft size={16}/> Customer sign in</Link>
      </div>
    </div>
  </section>;
}
