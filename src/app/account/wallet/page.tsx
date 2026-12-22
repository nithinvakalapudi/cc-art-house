import RedeemGiftCard from '@/components/redeem-gift-card';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { serverDb } from '@/lib/supabase-server';
import { walletCurrency } from '@/lib/wallet-format';
import styles from './wallet.module.css';

export default async function AccountWallet({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const db = await serverDb();
  if (!db) redirect('/account');
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect('/account');

  await db.rpc('claim_wallet_welcome_credit');
  const { type } = await searchParams;
  let credits = db.from('wallet_transactions').select('id,transaction_type,amount,description,expires_at,created_at')
    .eq('user_id', user.id).order('created_at', { ascending: false }).limit(100);
  if (type === 'promotion' || type === 'cashback' || type === 'refund_credit' || type === 'welcome') credits = credits.eq('transaction_type', type);
  const [summary, history, points, reversals, reservations] = await Promise.all([
    db.rpc('wallet_summary', { p_user: user.id }),
    credits,
    db.from('loyalty_transactions').select('id,points,description,expires_at,created_at')
      .eq('user_id', user.id).order('created_at', { ascending: false }).limit(100),
    db.from('wallet_reward_reversals').select('id,order_id,reason,created_at')
      .eq('user_id', user.id).order('created_at', { ascending: false }).limit(100),
    db.from('wallet_reservations').select('id,order_id,credit_id,quantity,status,created_at')
      .eq('user_id', user.id).order('created_at', { ascending: false }).limit(100),
  ]);
  const view = summary.data;
  const date = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
  const creditTypes = { welcome: 'Welcome credit', promotion: 'Promotional credit', cashback: 'Cashback', refund_credit: 'Refund credit' } as const;

  return <div className="content account-content">
    <Link href="/account">Back to account</Link>
    <h1>CC Art Wallet</h1><RedeemGiftCard/>
    {!view || summary.error ? <p role="alert">Wallet balances are temporarily unavailable.</p> : <>
      <section className={styles.card} aria-label="Store credit balance">
        <p>CC Art Works</p>
        <span>Available store credit</span>
        <strong>{walletCurrency(view.credit)}</strong>
        <span>{user.user_metadata?.full_name || user.email || user.phone || 'Member'}</span>
        <small>Member {user.id.slice(0, 8).toUpperCase()}</small>
      </section>
      <section className="panel"><h2>Loyalty points</h2><p>{view.points} available points</p></section>
      <section className="panel"><h2>Credit summary</h2>
        <p>{walletCurrency(view.cashback)} cashback earned</p>
        <p>{walletCurrency(view.expiring)} expiring in the next 30 days</p>
      </section>
    </>}
    {view && (view.expiring > 0 || view.cashback > 0 || view.points > 0 || !!reversals.data?.length ||
      history.data?.some(row => row.transaction_type === 'welcome') ||
      reservations.data?.some(row => row.status !== 'released')) && <section className="panel" aria-labelledby="wallet-notices">
      <h2 id="wallet-notices">Wallet notices</h2>
      <ul>
        {view.expiring > 0 && <li>{walletCurrency(view.expiring)} of available credit expires within 30 days.</li>}
        {history.data?.some(row => row.transaction_type === 'welcome') && <li>Your one-time welcome credit was issued.</li>}
        {view.cashback > 0 && <li>You have earned {walletCurrency(view.cashback)} in eligible cashback.</li>}
        {view.points > 0 && <li>{view.points} points available. {100 - view.points % 100} more points earns the next ₹10 discount.</li>}
        {reservations.data?.some(row => row.status === 'reserved') && <li>Rewards are reserved on an unpaid order. Unconfirmed COD orders expire after 48 hours.</li>}
        {reservations.data?.some(row => row.status === 'spent') && <li>Rewards were applied to a paid order. See checkout reward activity below.</li>}
        {!!reversals.data?.length && <li>Rewards from a cancelled or refunded order were reversed. See reversal history below.</li>}
      </ul>
    </section>}
    <section className="panel">
      <h2>Credit history</h2>
      <nav className={styles.filters} aria-label="Filter credit history">
        <Link href="/account/wallet" aria-current={!type ? 'page' : undefined}>All credits</Link>
        {Object.entries(creditTypes).map(([value, label]) =>
          <Link key={value} href={'?type=' + value} aria-current={type === value ? 'page' : undefined}>{label}</Link>)}
      </nav>
      {history.error ? <p role="alert">Credit history could not be loaded.</p> : history.data?.length ? <ul>
        {history.data.map(row => <li key={row.id}>
          <strong>{walletCurrency(row.amount)}</strong> · {creditTypes[row.transaction_type as keyof typeof creditTypes]}
          <p>{row.description} · {date.format(new Date(row.created_at))}</p>
          <small>Reference {row.id}{row.expires_at ? ' · Expiry ' + date.format(new Date(row.expires_at)) : ''}</small>
        </li>)}
      </ul> : <p>No matching credit transactions.</p>}
    </section>
    <section className="panel">
      <h2>Points history</h2>
      {points.error ? <p role="alert">Points history could not be loaded.</p> : points.data?.length ? <ul>
        {points.data.map(row => <li key={row.id}>{row.points} points · {row.description} · {date.format(new Date(row.created_at))}
          {row.expires_at ? ' · Expiry ' + date.format(new Date(row.expires_at)) : ''}</li>)}
      </ul> : <p>No points transactions yet.</p>}
    </section>
    {reversals.error ? <p role="alert">Reward reversal history could not be loaded.</p> : !!reversals.data?.length && <section className="panel">
      <h2>Reward reversals</h2>
      <ul>{reversals.data.map(row => <li key={row.id}>Order #{row.order_id.slice(0, 8).toUpperCase()} · {row.reason} · {date.format(new Date(row.created_at))}</li>)}</ul>
    </section>}
    <section className="panel">
      <h2>Checkout rewards and activity</h2>
      {reservations.error ? <p role="alert">Checkout reward history could not be loaded.</p> : reservations.data?.length ? <ul>
        {reservations.data.map(row => <li key={row.id}>
          {row.credit_id ? walletCurrency(row.quantity) : row.quantity + ' points'} · {row.status} · {date.format(new Date(row.created_at))}
          {' · '}Order #{row.order_id.slice(0, 8).toUpperCase()}
        </li>)}
      </ul> : <p>No checkout reservations yet.</p>}
    </section>
    <Link href="/wallet-terms">Wallet terms</Link>
  </div>;
}

