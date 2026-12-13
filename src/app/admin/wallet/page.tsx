import { randomUUID } from 'node:crypto';
import { requireAdminDb, isAdmin } from '@/lib/supabase-server';
import { walletCurrency } from '@/lib/wallet-format';
import { createWalletCampaign, issueWalletCredit, setWalletCampaignStatus } from './actions';

export default async function AdminWallet({ searchParams }: {
  searchParams: Promise<{ customer?: string; result?: string }>;
}) {
  const db = await requireAdminDb();
  const { customer, result } = await searchParams;
  const valid = typeof customer === 'string' && /^[a-f0-9-]{36}$/i.test(customer);
  const [canWrite, balance, history, campaigns] = await Promise.all([
    isAdmin(),
    valid ? db.rpc('wallet_summary', { p_user: customer }) : null,
    valid ? db.from('wallet_transactions').select('id,amount,description,created_at')
      .eq('user_id', customer).order('created_at', { ascending: false }).limit(50) : null,
    db.from('wallet_campaigns').select('id,name,reward_type,rate,active').order('starts_at', { ascending: false }).limit(100),
  ]);

  return <>
    <h1>CC Art Wallet</h1>
    <section className="panel">
      <form action="/admin/wallet">
        <label className="field">Customer account ID<input name="customer" defaultValue={customer} required /></label>
        <button className="button primary">View wallet</button>
      </form>
      {result === 'issued' && <p role="status">Promotional credit issued.</p>}
      {result === 'failed' && <p role="alert">Credit could not be issued. Check the customer ID and expiry date.</p>}
      {balance?.error && <p role="alert">Wallet balances are temporarily unavailable.</p>}
      {balance?.data && <p>{walletCurrency(balance.data.credit)} store credit · {balance.data.points} points</p>}
      {history?.error && <p role="alert">Transaction history could not be loaded.</p>}
      {history?.data?.length ? <ul>{history.data.map(row => <li key={row.id}>
        {walletCurrency(row.amount)} · {row.description} · {new Date(row.created_at).toLocaleDateString('en-IN')}
      </li>)}</ul> : null}
    </section>
    {canWrite && valid && !balance?.error && <section className="panel">
      <h2>Issue promotional credit</h2>
      <form action={issueWalletCredit} className="form-grid">
        <input type="hidden" name="user" value={customer} />
        <input type="hidden" name="key" value={randomUUID()} />
        <label className="field">Amount (₹)<input name="rupees" type="number" min=".01" max="100000" step=".01" required /></label>
        <label className="field">Expiry date (India time)<input name="expiry" type="date" /></label>
        <label className="field">Reason<textarea name="reason" minLength={3} maxLength={500} required /></label>
        <div><button className="button primary">Issue credit</button></div>
      </form>
    </section>}
    <section className="panel">
      <h2>Reward campaigns</h2>
      {campaigns.error ? <p role="alert">Campaigns could not load.</p> : <ul>{campaigns.data?.map(campaign => <li key={campaign.id}>
        {campaign.name} · {campaign.reward_type} · {campaign.active ? 'Active' : 'Inactive'}
        {canWrite && <form action={setWalletCampaignStatus}>
          <input type="hidden" name="id" value={campaign.id}/>
          <input type="hidden" name="active" value={String(!campaign.active)}/>
          <button className="button outline">{campaign.active ? 'Pause' : 'Activate'}</button>
        </form>}
      </li>)}</ul>}
      {canWrite && !campaigns.error && <form action={createWalletCampaign} className="form-grid">
        <label className="field">Campaign name<input name="name" minLength={3} maxLength={120} required/></label>
        <label className="field">Reward<select name="reward_type"><option value="cashback">Cashback</option><option value="points">Loyalty points</option></select></label>
        <label className="field">Cashback percent or points per ₹100<input name="rate" type="number" min=".01" max="100" step=".01" required/></label>
        <label className="field">Maximum reward (paise or points)<input name="maximum_reward" type="number" min="1" max="10000000" required/></label>
        <label className="field">Minimum eligible spend (₹)<input name="minimum" type="number" min="0" step=".01" defaultValue="0" required/></label>
        <label className="field">Eligible product IDs (comma separated)<input name="products"/></label>
        <label className="field">Starts (India time)<input name="start" type="date" required/></label>
        <label className="field">Ends (India time)<input name="end" type="date"/></label>
        <label className="field">Reward expires after days<input name="expiry" type="number" min="1" max="3650"/></label>
        <label><input type="checkbox" name="first_purchase_only"/> First completed purchase only</label>
        <label><input type="checkbox" name="active"/> Activate campaign</label>
        <div><button className="button primary">Create campaign</button></div>
      </form>}
    </section>
  </>;
}
