import { WelcomeWallet, ShoppingDiscovery } from '@/components/shopping-discovery';
import { RecentlyViewed, CartReminder } from '@/components/shopping-return';
import { storefrontCategories } from '@/lib/custom-gift-types';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, PackageCheck, Palette, Wallet } from 'lucide-react';
import { getActivePromotions, getCatalogue, publicDb, withPublicDataTimeout } from '@/lib/data';
import ProductCard from '@/components/product-card';
import CopyButton from '@/components/copy-button';
import { artistGallery, recentArtistGallery } from '@/lib/artist-gallery';
import LazyHomeGallery from '@/components/immersive-gallery/lazy-home-gallery';
import { getSiteSettings } from '@/lib/site-settings';
import { searchSiteName, siteUrl } from '@/lib/search-metadata';

export async function generateMetadata() {
  const settings = await getSiteSettings();
  return {
    title: `${searchSiteName} | Handmade Paintings & Custom Artwork`,
    description: settings.seo_description,
    alternates: { canonical: '/' },
    openGraph: { type: 'website', siteName: searchSiteName, url: '/' },
  } as const;
}

const websiteSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: searchSiteName,
  alternateName: 'CC ArtHouse',
  url: `${siteUrl}/`,
};

export const dynamic = 'force-dynamic';

export default async function Home() {
  const [{ products, categories, error },settings,promotions] = await Promise.all([getCatalogue(),getSiteSettings(),getActivePromotions()]);
  const db = publicDb();
  const reviewQuery = db?.from('product_reviews').select('id,display_name,rating,body,photo_path')
    .order('created_at', { ascending: false }).limit(3);
  const reviewResult = reviewQuery ? await withPublicDataTimeout(Promise.resolve(reviewQuery), 1000, null) : null;
  const reviews = reviewResult?.data ?? [];
  const featured = [...products].sort((a, b) => Number(b.featured) - Number(a.featured) || Number(b.available) - Number(a.available)).slice(0, 6);
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }} />
    <section className="craft-hero">
      <div className="craft-hero-copy">
        <span className="craft-eyebrow">{settings.hero_eyebrow}</span>
        <h1>{settings.hero_title}<br /><em>{settings.hero_accent}</em></h1>
        <p>{settings.hero_description}</p>
        <div className="craft-actions"><Link className="craft-button" href="/shop">Shop now <ArrowRight size={18}/></Link><Link className="craft-text-link" href="/custom-art">Create something custom <ArrowRight size={17}/></Link></div>
      </div>
      <div className="craft-hero-image"><Image src={settings.hero_image_url} alt="Featured handmade artwork" fill priority sizes="(max-width: 800px) 100vw, 48vw" quality={85} /></div>
    </section>

    <section className="craft-promise" aria-label="Buying from the studio">
      <div className="craft-section-inner craft-promise-grid">
        <div><Palette size={22} aria-hidden="true"/><h3>Handmade artwork</h3></div>
        <div><Wallet size={22} aria-hidden="true"/><h3>Pay on delivery</h3></div>
        <div><PackageCheck size={22} aria-hidden="true"/><h3>Carefully packed</h3></div>
      </div>
    </section>

    {promotions.length > 0 && <section className="home-promotion-banner" aria-label="Current studio offers"><div className="home-promotion-inner"><span className="craft-eyebrow">A LITTLE SOMETHING FROM THE STUDIO</span>{promotions.map(promotion=><article className="home-promotion-card" key={promotion.code}><div><h2>{promotion.title}</h2><p><strong>{promotion.discount_type==='percentage'?`${Number(promotion.discount_value)}% off`:`₹${Number(promotion.discount_value).toLocaleString('en-IN')} off`}</strong> your order when you enter <b>{promotion.code}</b> at checkout.</p>{promotion.ends_at&&<small>Offer ends {new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeZone:'Asia/Kolkata'}).format(new Date(promotion.ends_at))}</small>}</div><div className="home-promotion-actions"><CopyButton value={promotion.code} label="Copy code"/><Link href="/shop">Shop paintings <ArrowRight size={16}/></Link></div></article>)}</div></section>}

    <WelcomeWallet /><CartReminder /><ShoppingDiscovery /><RecentlyViewed /><section className="craft-featured">
      <div className="craft-section-inner">
        <div className="craft-centered-heading"><span className="craft-eyebrow">FROM OUR STUDIO</span><h2>{settings.featured_title}</h2><p>{settings.featured_description}</p></div>
        {error && <p className="craft-catalogue-note" role="status">The catalogue is taking a moment to load. You can still explore custom artwork.</p>}
        {products.length ? <div className="craft-product-grid">{featured.map(product => <ProductCard key={product.id} product={product}/>)}</div> : <div className="craft-empty-art"><span aria-hidden="true">✳</span><div><h3>New art is on its way</h3><p>Original paintings will appear here when they are published.</p><Link href="/custom-art">Request a custom painting <ArrowRight size={17}/></Link></div></div>}
        <div className="craft-section-action"><Link className="craft-outline-button" href="/shop">Explore all paintings <ArrowRight size={17}/></Link></div>
      </div>
    </section>

    <section className="craft-categories"><div className="craft-section-inner"><div className="craft-section-heading"><div><h2>Browse by category</h2></div><Link href="/shop">View all categories <ArrowRight size={17}/></Link></div><div className="craft-category-grid">{storefrontCategories.map((category, index) => <Link key={category.slug} href={category.href} className={`craft-category craft-category-${index % 4}`}>{products.find(p => p.category_id === categories.find(c => c.slug === category.slug)?.id && p.image_url)?.image_url ? <Image src={products.find(p => p.category_id === categories.find(c => c.slug === category.slug)?.id && p.image_url)!.image_url!} alt="" width={320} height={180} className="discovery-category-photo"/> : <span className="craft-category-mark" aria-hidden="true">{['✺','◒','✦','❀'][index % 4]}</span>}<strong>{category.label}<ArrowRight size={20}/></strong></Link>)}</div></div></section>

    <LazyHomeGallery products={products} />

    <section className="craft-custom"><div className="craft-custom-art" aria-hidden="true"><span>✿</span><span>✻</span><span>✳</span></div><div className="craft-custom-copy"><h2>Commission a painting</h2><p>Share a photo, a memory or an idea. Tell us the size and colours you have in mind.</p><Link className="craft-button" href="/custom-art">Upload a reference and request artwork <ArrowRight size={18}/></Link></div></section>



    {reviews.length > 0 && <section className="product-reviews content" aria-labelledby="customer-stories">
      <h2 id="customer-stories">Customer stories</h2>
      <div className="craft-product-grid">{reviews.map(review => <article className="panel" key={review.id}>
        <h3>{review.display_name}</h3>
        <p aria-label={review.rating + ' out of 5 stars'}>{'★'.repeat(review.rating)}</p>
        <p>{review.body}</p>
        {review.photo_path && db && <Image width={400} height={400} className="review-photo" src={db.storage.from('review-photos').getPublicUrl(review.photo_path).data.publicUrl} alt="Artwork photo shared by a customer" loading="lazy"/>}
      </article>)}</div>
    </section>}

    <section className="home-artist-gallery" id="artist-gallery"><div className="craft-section-inner"><div className="craft-section-heading"><div><h2>From the studio on Instagram</h2></div><a href={settings.instagram_url} target="_blank" rel="noopener noreferrer">Follow on Instagram <ArrowRight size={17}/></a></div><p className="home-gallery-intro">Paintings, mandalas and keepsakes from @artworksof_cctwinzz.</p><div className="home-gallery-grid">{[...recentArtistGallery,...artistGallery.slice(0,4)].map(artwork => <a href={artwork.source} target="_blank" rel="noopener noreferrer" key={artwork.image} className="home-gallery-card"><Image width={800} height={800} src={artwork.image} alt={artwork.alt} loading="lazy" style={recentArtistGallery.includes(artwork) ? { objectFit: "contain" } : undefined}/><span>{artwork.title}</span></a>)}</div></div></section>

    <section className="craft-last-cta" aria-labelledby="studio-newsletter">
      <h2 id="studio-newsletter">Studio newsletter</h2>
      <p>Ask the studio to add you to the list for new collections and exclusive offers.</p>
      <a className="craft-outline-button" href={'mailto:' + settings.contact_email + '?subject=Newsletter%20signup&body=Please%20add%20me%20to%20the%20CC%20Art%20Works%20newsletter.'}>Request email updates <ArrowRight size={17}/></a>
    </section>

    <section className="craft-story"><div className="craft-section-inner craft-story-inner"><div><span className="craft-eyebrow">CC ART WORKS STORY</span><h2>Made slowly.<br /><em>Made to mean more.</em></h2></div><div><p>We believe the best art feels personal. Every canvas carries the marks of a real hand and the care of someone who loves the process.</p><Link href="/about">Get to know us <ArrowRight size={17}/></Link></div></div></section>
    <section className="home-faq"><div className="home-faq-inner"><h2>Frequently asked questions</h2><details><summary>Can I request a painting made just for me?</summary><p>Yes. Share your idea, preferred size, style, colours and references through our <Link href="/custom-art">custom artwork form</Link>. We’ll review it with you before production.</p></details><details><summary>How is my artwork delivered?</summary><p>We arrange delivery to the address you provide at checkout. The delivery charge and estimated arrival are shown when available.</p></details><details><summary>How do I see recent artwork?</summary><p>Explore the <Link href="/gallery">artist gallery</Link> or follow <a href="https://www.instagram.com/artworksof_cctwinzz/" target="_blank" rel="noopener noreferrer">@artworksof_cctwinzz</a> for studio updates.</p></details></div></section>
    <section className="craft-last-cta"><h2>Have a question for the studio?</h2><Link className="craft-outline-button" href="/contact">Get in touch <ArrowRight size={17}/></Link></section>
  </>;
}

