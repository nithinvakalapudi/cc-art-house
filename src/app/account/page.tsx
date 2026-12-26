'use client';

import { customRequestHref } from '@/lib/custom-gift-types';
import Link from 'next/link';
import { Brush, ChevronRight, Flower2, Heart, Image, LogOut, Package, Settings, Wallet } from 'lucide-react';
import BotanicalLeafDecoration from '@/components/botanical-leaf-decoration';
import './account-boutique.css';

const shortcuts = [
  { label: 'My Orders', href: '/account/orders', Icon: Package },
  { label: 'Custom Requests', href: '/account/custom-orders', Icon: Brush },
  { label: 'My Collection', href: '/account/collection', Icon: Image },
  { label: 'Wallet', href: '/account/wallet', Icon: Wallet },
  { label: 'My Wishlist', href: '/wishlist', Icon: Heart },
];

function maskedIdentity(value: string) {
  const at = value.indexOf('@');
  if (at >= 0) return value.slice(0, Math.min(3, at - 1)) + '*****' + value.slice(at);
  return /^\+?\d+$/.test(value) ? '•••• ' + value.slice(-4) : value;
}

import ReferralRewards from '@/components/referral-rewards';
import CartReminderSettings from '@/components/cart-reminder-settings';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserClient } from '@supabase/ssr';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const db = url && key ? createBrowserClient(url, key) : null;
type Mode = 'email' | 'phone';

function normalizePhone(input: string) {
  const number = input.trim().replace(/[\s()-]/g, '');
  if (/^[6-9]\d{9}$/.test(number)) return '+91' + number;
  if (/^91[6-9]\d{9}$/.test(number)) return '+' + number;
  return /^\+[1-9]\d{7,14}$/.test(number) ? number : null;
}

function authErrorMessage(error: { code?: string; message: string }, mode: Mode) {
  const message = error.message.toLowerCase();

  if (error.code?.includes('rate_limit') || message.includes('rate limit') || message.includes('too many')) {
    return 'Too many code requests. Please wait a few minutes, then try again.';
  }
  if (error.code === 'otp_expired' || message.includes('token has expired')) {
    return 'That code is incorrect or expired. Check the latest code or request another.';
  }

  if (error.code === 'otp_disabled' || message.includes('signups not allowed for otp') || message.includes('otp is disabled')) {
    return `Use the ${mode === 'phone' ? 'mobile number' : 'email'} you signed up with, or choose “Create an account” if you’re new.`;
  }
  if (mode === 'phone' && (['phone_provider_disabled', 'sms_provider_not_found', 'sms_send_failed'].includes(error.code ?? '') || message.includes('unsupported phone provider'))) {
    return 'We couldn’t send an SMS right now. Try again later or use Email code.';
  }

  return error.message;
}

export default function Account() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('email');
  const [intent, setIntent] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [name, setName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [signedInAs, setSignedInAs] = useState<string | null>(null);
  const [admin, setAdmin] = useState(false);
  const [message, setMessage] = useState('');
  const [resendUntil, setResendUntil] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(!!db);

  useEffect(() => {
    if (!db) return;
    const client = db;
    let active = true;
    const timeout = window.setTimeout(() => {
      active = false;
      setMessage('We couldn’t check your sign-in session. Refresh the page or sign in again.');
      setChecking(false);
    }, 6000);

    void client.auth.getUser().then(async ({ data, error }) => {
      if (!active) return;
      window.clearTimeout(timeout);
      const user = data.user;
      if (!user) {
        if (error && error.name !== 'AuthSessionMissingError') {
          setMessage('We couldn’t check your sign-in session. Refresh the page or sign in again.');
        }
        setChecking(false);
        return;
      }
      const params = new URLSearchParams(window.location.search);
      if (params.get('returnTo') === 'gift' && /^[a-z0-9-]{1,200}$/.test(params.get('design') ?? '')) { window.location.replace('/shop/' + params.get('design') + '?' + new URLSearchParams({ size: params.get('size') ?? '' })); return; }
      if (params.get('returnTo') === 'custom-art') { window.location.replace(customRequestHref(params.get('type') ?? undefined, params.get('design') ?? undefined)); return; }
      if (params.get('returnTo') === 'checkout' || params.get('next') === '/cart/checkout') {
        window.location.replace('/cart/checkout');
        return;
      }
      setSignedInAs(user.email || user.phone || 'Your account');
      setChecking(false);
      const { data: role } = await client.from('user_roles').select('role')
        .eq('user_id', user.id).in('role', ['admin', 'owner', 'viewer']).maybeSingle();
      if (active && role) {
        const { data: session } = await client.auth.getSession();
        if (active && session.session?.user.id === user.id) setAdmin(true);
      }
    }).catch(() => {
      if (!active) return;
      window.clearTimeout(timeout);
      setMessage('We couldn’t check your sign-in session. Refresh the page or sign in again.');
      setChecking(false);
    });

    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, []);

  useEffect(() => {
    if (!resendUntil) return;
    const interval = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((resendUntil - Date.now()) / 1000));
      setSeconds(remaining);
      if (!remaining) window.clearInterval(interval);
    }, 250);
    return () => window.clearInterval(interval);
  }, [resendUntil]);

  async function sendCode(event?: React.FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (busy || (otpSent && Date.now() < resendUntil)) return;
    if (!db) { setMessage('Account sign-in is temporarily unavailable.'); return; }
    setBusy(true); setMessage('');
    const value = mode === 'phone' ? normalizePhone(identifier) : identifier.trim();
    if (!value) { setBusy(false); setMessage('Enter a 10-digit Indian mobile number or include the international country code.'); return; }
    if (intent === 'sign-up' && name.trim().length < 2) { setBusy(false); setMessage('Enter your full name.'); return; }
    const isResend = otpSent;
    if (!isResend) setOtp('');
    setOtpSent(true);
    const options = { shouldCreateUser: intent === 'sign-up', ...(intent === 'sign-up' ? { data: { full_name: name.trim() } } : {}) };
    try {
      const { error } = mode === 'email'
        ? await db.auth.signInWithOtp({ email: value, options })
        : await db.auth.signInWithOtp({ phone: value, options });
      if (error) {
        if (!isResend) setOtpSent(false);
        setMessage(authErrorMessage(error, mode));
      }
      else { setResendUntil(Date.now() + 60_000); setSeconds(60); setMessage(mode === 'email' ? 'Check your inbox and spam folder for your one-time code.' : 'Check your phone for your one-time code.'); }
    } catch {
      if (!isResend) setOtpSent(false);
      setMessage('We couldn’t reach the sign-in service. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!db || busy || !otpSent) return;
    const value = mode === 'phone' ? normalizePhone(identifier) : identifier.trim();
    if (!value) { setMessage('Check the mobile number and request a new code.'); return; }
    setBusy(true); setMessage('');
    try {
      const { data, error } = mode === 'email'
        ? await db.auth.verifyOtp({ email: value, token: otp.trim(), type: 'email' })
        : await db.auth.verifyOtp({ phone: value, token: otp.trim(), type: 'sms' });
      if (error) setMessage(authErrorMessage(error, mode));
      else {
        const params = new URLSearchParams(window.location.search);
        if (data.session && params.get('returnTo') === 'gift' && /^[a-z0-9-]{1,200}$/.test(params.get('design') ?? '')) { window.location.replace('/shop/' + params.get('design') + '?' + new URLSearchParams({ size: params.get('size') ?? '' })); return; }
        if (data.session && params.get('returnTo') === 'custom-art') { window.location.replace(customRequestHref(params.get('type') ?? undefined, params.get('design') ?? undefined)); return; }
        if (data.session && (params.get('returnTo') === 'checkout' || params.get('next') === '/cart/checkout')) {
          window.location.replace('/cart/checkout');
          return;
        }
        setSignedInAs(data.user?.email || data.user?.phone || identifier);
        if (data.user) {
          const { data: role } = await db.from('user_roles').select('role').eq('user_id', data.user.id).in('role', ['admin', 'owner']).maybeSingle();
          setAdmin(!!role);
        }
        setOtp(''); setMessage('You are signed in.'); router.refresh();
      }
    } catch {
      setMessage('We couldn’t verify your code right now. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    if (!db) return;
    setBusy(true);
    const { error } = await db.auth.signOut();
    setBusy(false);
    if (error) setMessage(error.message);
    else { setSignedInAs(null); setAdmin(false); setOtpSent(false); setMessage('You are signed out.'); router.refresh(); }
  }

  function changeMode(next: Mode) { setMode(next); setOtpSent(false); setOtp(''); setIdentifier(''); setMessage(''); }
  function changeIntent(next: 'sign-in' | 'sign-up') { setIntent(next); setOtpSent(false); setOtp(''); setMessage(''); }

  return <div className="account-boutique">
    <div className="page-header account-header"><BotanicalLeafDecoration className="account-hero-left"/><BotanicalLeafDecoration className="account-hero-right"/><div className="eyebrow">YOUR ACCOUNT</div><h1>{signedInAs ? 'Welcome back' : 'Sign in to your account'}</h1><p>Access your orders and custom artwork requests.</p></div>
    <div className="content account-content">
      {checking ? <div className="panel account-panel account-checking" role="status"><span className="loading-spinner" aria-hidden="true"/>Checking your account…</div> : signedInAs ? <div className="account-boutique-dashboard">
        <section className="account-boutique-profile panel">
          <span className="account-boutique-emblem"><Flower2 size={36} aria-hidden="true"/></span>
          <div><p className="account-kicker">SIGNED IN AS</p><h2>{maskedIdentity(signedInAs)}</h2><p>View your purchases and follow your custom artwork.</p></div>
        </section>
        <nav className="account-boutique-shortcuts" aria-label="Account shortcuts">
          {shortcuts.map(({ label, href, Icon }) => <Link key={href} href={href}><Icon size={22} aria-hidden="true"/><span>{label}</span><ChevronRight size={17} aria-hidden="true"/></Link>)}
          {admin && <Link href="/admin"><Settings size={22} aria-hidden="true"/><span>Admin dashboard</span><ChevronRight size={17} aria-hidden="true"/></Link>}
        </nav>
        <ReferralRewards/>
        <section className="account-boutique-preferences panel">
          <BotanicalLeafDecoration className="account-panel-leaf"/>
          <h2><Settings size={22} aria-hidden="true"/> Preferences</h2>
          <CartReminderSettings/>
          <Link className="text-link" href="/account/preferences">Update preferences</Link>
          <button className="account-signout" type="button" onClick={signOut} disabled={busy}><LogOut size={19} aria-hidden="true"/>{busy ? 'Signing out…' : 'Sign out'}<ChevronRight size={17} aria-hidden="true"/></button>
        </section>
      </div> : <div className="panel account-panel">
        <div className="account-methods"><button type="button" className={mode === 'email' ? 'selected' : ''} disabled={busy} aria-pressed={mode === 'email'} onClick={() => changeMode('email')}>Email code</button><button type="button" className={mode === 'phone' ? 'selected' : ''} disabled={busy} aria-pressed={mode === 'phone'} onClick={() => changeMode('phone')}>Mobile code</button></div>
        <h2>{otpSent ? 'Enter your code' : intent === 'sign-up' ? 'Create your account' : 'Welcome back'}</h2>
        <p>{otpSent ? `Enter your code when it arrives at ${identifier}.` : intent === 'sign-up' ? 'Tell us your name and we’ll send a one-time code.' : `We’ll send a one-time code to your ${mode === 'email' ? 'email' : 'mobile number'}.`}</p>
        {otpSent ? <form onSubmit={verifyCode} className="account-form">
          <label className="field">One-time code<input inputMode="numeric" autoComplete="one-time-code" required value={otp} onChange={e => setOtp(e.target.value)} /></label>
          <button className="button primary account-submit" disabled={busy}>{busy ? 'Verifying…' : 'Verify and sign in'}</button>
          <button type="button" className="button outline" disabled={busy || seconds > 0} onClick={() => void sendCode()}>
            {seconds > 0 ? 'Resend code in ' + seconds + 's' : 'Resend code'}
          </button>
          <button type="button" className="account-signout" disabled={busy} onClick={() => setOtpSent(false)}>Change {mode === 'email' ? 'email' : 'number'}</button>
        </form> : <form onSubmit={sendCode} className="account-form">
          {intent === 'sign-up' && <label className="field">Full name<input type="text" autoComplete="name" minLength={2} maxLength={100} required value={name} onChange={e => setName(e.target.value)} placeholder="Your full name" /></label>}
          <label className="field">{mode === 'email' ? 'Email address' : 'Mobile number with country code'}<input type={mode === 'email' ? 'email' : 'tel'} autoComplete={mode === 'email' ? 'email' : 'tel'} required value={identifier} onChange={e => setIdentifier(e.target.value)} placeholder={mode === 'email' ? 'you@example.com' : '+919876543210'} /></label>
          <button className="button primary account-submit" disabled={busy}>{intent === 'sign-up' ? 'Create account and send code' : 'Send one-time code'}</button>
        </form>}
        {!otpSent && <p className="account-switch">{intent === 'sign-in' ? 'New to CC Art Works?' : 'Already have an account?'} <button type="button" onClick={() => changeIntent(intent === 'sign-in' ? 'sign-up' : 'sign-in')}>{intent === 'sign-in' ? 'Create an account' : 'Sign in'}</button></p>}
        <p className="account-admin-link"><Link href="/account/admin">Studio admin sign in</Link></p>
      </div>}
      <p role="status" className="account-message">{message}</p>
    </div>
  </div>;
}

