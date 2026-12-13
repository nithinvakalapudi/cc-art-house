import Link from 'next/link';

export default function WalletTerms() {
  return <div className="content"><div className="panel">
    <h1>CC Art Wallet terms</h1>
    <h2>Promotional store credit</h2>
    <p>Credits are tied to your CC Art Works account. They have no cash withdrawal or transfer option.</p>
    <h2>Points and expiry</h2>
    <p>Loyalty points and store credit are displayed separately. Any expiry date is shown next to the transaction in your wallet.</p>
    <h2>Checkout and support</h2>
    <p>Eligible rewards can be reserved on cash-on-delivery orders while an amount remains payable. The studio applies the reserved rewards permanently when payment is recorded. Unconfirmed, unpaid COD orders expire after 48 hours and their reserved rewards are released. Cancelling or refunding the order releases the reserved rewards, subject to their original expiry and eligibility. Contact the studio for help with a credit, refund request, disputed transaction, or account closure.</p>
    <Link href="/contact">Contact the studio</Link>
  </div></div>;
}
