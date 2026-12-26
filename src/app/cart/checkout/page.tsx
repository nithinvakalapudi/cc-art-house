import BotanicalLeafDecoration from '@/components/botanical-leaf-decoration';
import './checkout-boutique.css';
import Link from 'next/link';
import CheckoutForm from '@/components/checkout-form';
import { serverDb } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

function CheckoutHero() {
  return <header className="checkout-boutique-hero">
      <BotanicalLeafDecoration className="checkout-leaves-left"/>
      <BotanicalLeafDecoration className="checkout-leaves-right"/>
      <h1>Checkout</h1>
      <p>Complete your order with ease</p>
    </header>;
}

export default async function CheckoutPage() {
  const db = await serverDb();
  if (!db) return <><div className="page-header"><h1>Delivery details</h1></div><div className="content"><div className="notice">Checkout is temporarily unavailable. Please try again shortly.</div><Link className="text-link" href="/cart">Back to cart</Link></div></>;
  const { data } = await db.auth.getUser();
  if (!data.user) return <div className="checkout-boutique"><CheckoutHero/><div className="content checkout-content"><div className="checkout-login panel checkout-boutique-card"><h2>Sign in to place your order</h2><p>Sign in or create an account to continue. You’ll return to checkout after signing in.</p><Link className="button primary" href="/account?returnTo=checkout">Continue to sign in</Link><Link className="text-link" href="/cart">Back to cart</Link></div></div></div>;
  await db.rpc('claim_wallet_welcome_credit');
  const { data: wallet } = await db.rpc('wallet_summary', { p_user: data.user.id });
  const identity = { name: String(data.user.user_metadata?.full_name || ''), email: data.user.email || '' };
  return <div className="checkout-boutique">
    <CheckoutHero/>
    <div className="checkout-progress" aria-label="Checkout progress">
      <Link href="/cart"><b aria-hidden="true">✓</b>Cart</Link>
      <span aria-current="step"><b aria-hidden="true">2</b>Details</span>
      <span><b aria-hidden="true">3</b>Confirmation</span>
    </div>
    <div className="content checkout-content"><CheckoutForm identity={identity} wallet={wallet ?? undefined}/></div>
  </div>;
}
