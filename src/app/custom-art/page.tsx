import { ArrowRight, Brush, Check, MessageCircle, Pencil } from 'lucide-react';
import './commission.css';
import { redirect } from 'next/navigation';
import { customGiftTypes } from '@/lib/custom-gift-types';
import Image from 'next/image';
import { currentUser, serverDb } from '@/lib/supabase-server';
import { artistGallery, recentArtistGallery } from '@/lib/artist-gallery';
import { getSiteSettings } from '@/lib/site-settings';
import GiftPersonalization from '@/components/gift-personalization';
import Link from 'next/link';
import CustomArtForm from './request-form';

const steps = [
  { icon: Pencil, title: 'Share your idea', copy: 'Tell us the subject, colours, size, and feeling you have in mind. Add reference images if they help.' },
  { icon: MessageCircle, title: 'Receive your quote', copy: 'The artist reviews the size, detail, medium, references, and timeline to prepare a personal quotation.' },
  { icon: Check, title: 'Confirm the details', copy: 'The studio reviews your request and confirms the final scope, timing, and payment terms with you.' },
  { icon: Brush, title: 'Follow the progress', copy: 'Once confirmed, your account shows the production status through completion and dispatch.' },
];

const examples = [
  { type: 'Personal portrait', work: recentArtistGallery[2] },
  { type: 'Pet portrait', work: artistGallery[4] },
  { type: 'Wedding keepsake', work: artistGallery[6] },
];

export default async function CustomArt({ searchParams }: { searchParams: Promise<{ type?: string; design?: string }> }) {
  const { type, design: slug } = await searchParams;
  const gift = customGiftTypes.find(item => item.slug === type);
  const db = gift && slug ? await serverDb() : null;
  const { data: design } = gift && slug && db
    ? await db.from('products').select('id,slug,title,image_url,price,personalization_sizes,personalization_prices,personalization_original_prices,original_price,categories!inner(slug)').eq('slug', slug)
      .eq('categories.slug', gift.slug).eq('published', true).eq('archived', false).eq('available', true).gt('price', 0).maybeSingle()
    : { data: null };
  const [user, settings] = await Promise.all([currentUser(), getSiteSettings()]);
  const startingPrice = Number(settings.custom_art_starting_price);

  if (gift && !slug) redirect(`/shop?category=${gift.slug}`);
  const giftSignIn = gift && slug
    ? '/account?' + new URLSearchParams({ returnTo: 'custom-art', type: gift.slug, design: slug })
    : '/account';
  if (gift) return <section id="request" className="content custom-request-section">
    <h1>{design?.title ?? gift.label}</h1>
    {design ? <>
      {design.image_url && <Image src={design.image_url} alt={design.title} width={480} height={480} unoptimized style={{ maxWidth: '100%', height: 'auto' }}/>}
      <p>Made to order</p>
      {!design.personalization_sizes.length ? <p>Size options are being prepared for this design.</p>
        : user ? <GiftPersonalization item={{ id: design.id, slug: design.slug, title: design.title, image_url: design.image_url, price: Number(design.price) }} sizes={design.personalization_sizes} prices={design.personalization_prices} originalPrices={design.personalization_original_prices} originalPrice={design.original_price} signedIn />
        : <Link className="button primary" href={giftSignIn}>Sign in to personalize this gift</Link>}
    </> : <>
      <p>{user ? 'This design is unavailable for your current account or is no longer offered.' : 'Sign in to check whether this design is available to you.'}</p>
      <Link className="button primary" href={user ? '/account' : giftSignIn}>{user ? 'Manage your account' : 'Sign in to continue'}</Link>
      {' '}<Link href={`/shop?category=${gift.slug}`}>Browse designs</Link>
    </>}
  </section>;

  return <div className="commission-page">
    <header className="commission-hero">
      <Image src="/studio-commission.webp" alt="Illustration of a traditional painting being painted by hand" width={900} height={600} preload sizes="(max-width: 800px) 100vw, 850px"/>
      <div><h1>Let’s make it personal.</h1><p>Turn your favourite memories into handmade art.</p><Link className="commission-primary" href="#request">Request a quote <ArrowRight size={20}/></Link></div>
    </header>
    <section className="custom-journey"><div className="craft-section-inner">
      <span className="craft-eyebrow">HOW IT WORKS</span><h2>From your idea to your wall</h2>
      <ol className="commission-timeline">{steps.map(({icon: Icon, title, copy}) => <li key={title}><span><Icon size={22} aria-hidden="true"/></span><div><h3>{title}</h3><p>{copy}</p></div></li>)}</ol>
    </div></section>
    <section className="content commission-examples" aria-labelledby="commission-examples-title">
      <h2 id="commission-examples-title">Examples from the studio</h2>
      <p>{startingPrice > 0 ? `Commissions start at ₹${startingPrice.toLocaleString('en-IN')}. Your quote depends on size and detail.` : 'The studio will quote a price based on the size and detail of your piece.'}</p>
      <div className="commission-example-grid">
        {examples.map(({ type, work }) => <figure key={type} className="panel">
          <Image src={work.image} alt={work.alt} width={480} height={480} sizes="(max-width: 600px) 90vw, 300px" />
          <figcaption>{type}</figcaption>
        </figure>)}
      </div>
    </section>
    <section id="request" className="content custom-request-section"><div className="custom-request-heading"><span className="craft-eyebrow">YOUR CUSTOM ART REQUEST</span><h2>Tell us what you imagine</h2><p>Tell us what you have in mind. You can leave size and materials to the studio.</p></div><CustomArtForm signedIn={!!user} email={user?.email} replyEstimate={settings.custom_art_reply_estimate} /></section>
  </div>;
}
