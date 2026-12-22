import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSiteSettings } from '@/lib/site-settings';

export default async function Info({ params }: { params: Promise<{ info: string }> }) {
  const { info } = await params;
  if (info !== 'policies' && info !== 'faq') notFound();

  const settings = await getSiteSettings();
  const content = settings[info]?.trim();
  return <>
    <div className="page-header"><h1>{info === 'policies' ? 'Store policies' : 'Frequently asked questions'}</h1></div>
    <div className="content">
      <div className="panel" style={{ lineHeight: 1.8 }}>
        {content ? <div style={{ whiteSpace: 'pre-wrap' }}>{content}</div> : info === 'policies' ? <>
          <section>
            <h2>Delivery</h2>
            <p>Enter your PIN code at checkout to check delivery pricing. If a charge or arrival estimate is unavailable, contact the studio for confirmation. You can check order status and any tracking details under <Link href="/account/orders">My orders</Link>.</p>
          </section>
          <section>
            <h2>Cancellation</h2>
            <p>You can cancel an unpaid order awaiting confirmation under My orders. For confirmed, paid, or dispatched orders, <Link href="/contact">contact the studio</Link> with your order number.</p>
          </section>
          <section>
            <h2>Returns and damaged items</h2>
            <p>If your artwork arrives damaged or you receive the wrong piece, contact the studio with your order number and photos of the artwork and packaging. For other return requests, ask the studio whether your order is eligible before sending anything back.</p>
          </section>
          <section>
            <h2>Refunds</h2>
            <p>For a refund on a paid order, contact the studio with your order number. The studio will review the request and confirm the refund amount, method, and timing if approved.</p>
          </section>
        </> : <p>Have a question about your order or a custom artwork? <Link href="/contact">Contact the studio</Link>.</p>}
      </div>
    </div>
  </>;
}
