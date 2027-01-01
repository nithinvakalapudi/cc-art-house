import MobileBoutique from '@/components/mobile-boutique';
import { WelcomeWallet, ShoppingDiscovery } from '@/components/shopping-discovery';
import { RecentlyViewed, CartReminder } from '@/components/shopping-return';
import { CustomArtworkBanner, GiftBanner, HomeCategories } from "@/components/home-boutique";
import { customGiftTypes } from '@/lib/custom-gift-types';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, PackageCheck, Palette, Gift, Brush } from 'lucide-react';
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
  const giftSlugs = new Set(customGiftTypes.map(gift => gift.slug));
  const categorySlugs = new Map(categories.map(category => [category.id, category.slug]));
  const featured = products.map(product => {
    const slug = categorySlugs.get(product.category_id ?? '');
    return { product, gift: slug && giftSlugs.has(slug) ? slug : undefined };
  })
    .filter(({ product, gift }) => product.available && (gift || product.stock_quantity !== 0))
    .sort((a, b) => Number(b.product.featured) - Number(a.product.featured))
    .slice(0, 6);
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }} />
    <MobileBoutique />
    <section className={settings.hero_image_url === "/artist-gallery/traditional-portrait-optimized.webp" ? "craft-hero craft-hero-framed" : "craft-hero"}>
      <div className="craft-hero-copy">
        <span className="craft-eyebrow">{settings.hero_eyebrow === "THE ART OF MAKING IT PERSONAL" ? "THE BEAUTY OF HANDMADE" : settings.hero_eyebrow}</span>
        <h1>{settings.hero_title === "Art that feels" ? "Art that tells" : settings.hero_title}<br /><em>{settings.hero_accent === "like you." ? "your story." : settings.hero_accent}</em></h1>
        <p>{settings.hero_description === "Handmade paintings for the corners you love, the people you cherish, and the stories worth keeping." ? "Handmade with love. Inspired by your memories. Created exclusively for you." : settings.hero_description}</p>
        <div className="craft-actions"><Link className="craft-button" href="/shop">Explore collection <ArrowRight size={18}/></Link><Link className="craft-outline-button" href="/custom-art">Create custom artwork <ArrowRight size={17}/></Link></div>
      </div>
      <div className="craft-hero-image"><Image src={settings.hero_image_url === "/artist-gallery/traditional-portrait-optimized.webp" ? "/studio-hero-framed.webp" : settings.hero_image_url} alt="Featured handmade artwork" fill priority sizes="(max-width: 800px) 100vw, 48vw" quality={85} /></div>
    </section>

    <section className="craft-promise" aria-label="Buying from the studio">
      <div className="craft-section-inner craft-promise-grid">
        <div><Brush size={28} aria-hidden="true"/><span><h3>100% handmade</h3><small>Original artwork</small></span></div>
        <div><Palette size={28} aria-hidden="true"/><span><h3>Custom creations</h3><small>Bring your ideas to life</small></span></div><div><Gift size={28} aria-hidden="true"/><span><h3>Perfect for gifting</h3><small>Personalized and meaningful</small></span></div>
        <div><PackageCheck size={28} aria-hidden="true"/><span><h3>Careful delivery</h3><small>Pay on delivery</small></span></div>
      </div>
    </section>

    <HomeCategories products={products} categories={categories} />

    {promotions.length > 0 && <section className="home-promotion-banner" aria-label="Current studio offers"><div className="home-promotion-inner"><span className="craft-eyebrow">A LITTLE SOMETHING FROM THE STUDIO</span>{promotions.map(promotion=><article className="home-promotion-card" key={promotion.code}><div><h2>{promotion.title}</h2><p><strong>{promotion.discount_type==='percentage'?`${Number(promotion.discount_value)}% off`:`₹${Number(promotion.discount_value).toLocaleString('en-IN')} off`}</strong> your order when you enter <b>{promotion.code}</b> at checkout.</p>{promotion.ends_at&&<small>Offer ends {new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeZone:'Asia/Kolkata'}).format(new Date(promotion.ends_at))}</small>}</div><div className="home-promotion-actions"><CopyButton value={promotion.code} label="Copy code"/><Link href="/shop">Shop <ArrowRight size={16}/></Link></div></article>)}</div></section>}

    <section className="craft-featured">
      <div className="craft-section-inner">
        <div className="craft-centered-heading"><span className="craft-eyebrow">FROM OUR STUDIO</span><h2><span className="featured-desktop-title">{settings.featured_title === "Paintings to fall in love with" ? "Featured Artworks" : settings.featured_title}</span><span className="featured-mobile-title">Paintings to fall in love with</span></h2><p>{settings.featured_description}</p></div>
        {error && <p className="craft-catalogue-note" role="status">The catalogue is taking a moment to load. You can still explore custom artwork.</p>}
        {featured.length ? <div className="craft-product-grid home-featured-grid">{featured.map(({ product, gift }) => <ProductCard key={product.id} product={product} shop gift={gift}/>)}</div> : <div className="craft-empty-art"><span aria-hidden="true">✳</span><div><h3>New art is on its way</h3><p>Check back for available artwork and gifts.</p><Link href="/custom-art">Request a custom painting <ArrowRight size={17}/></Link></div></div>}
        <div className="craft-section-action"><Link className="craft-outline-button" href="/shop">Explore all paintings <ArrowRight size={17}/></Link></div>
      </div>
    </section>

    <CustomArtworkBanner />

    {reviews.length > 0 && <section className="product-reviews content" aria-labelledby="customer-stories">
      <h2 id="customer-stories">Customer stories</h2>
      <div className="craft-product-grid">{reviews.map(review => <article className="panel" key={review.id}>
        <h3>{review.display_name}</h3>
        <p aria-label={review.rating + ' out of 5 stars'}>{'★'.repeat(review.rating)}</p>
        <p>{review.body}</p>
        {review.photo_path && db && <Image width={400} height={400} className="review-photo" src={db.storage.from('review-photos').getPublicUrl(review.photo_path).data.publicUrl} alt="Artwork photo shared by a customer" loading="lazy"/>}
      </article>)}</div>
    </section>}

    <GiftBanner />
    <ShoppingDiscovery /><WelcomeWallet /><RecentlyViewed /><CartReminder />
    <LazyHomeGallery products={products} />
    <section className="craft-section-inner home-artist-story">
      <Image src={recentArtistGallery[2]?.image || artistGallery[0].image} alt={recentArtistGallery[2]?.alt || artistGallery[0].alt} width={560} height={560} sizes="(max-width: 600px) 90vw, 40vw"/>
      <div><h2>Meet the artists</h2><p>{settings.about_story}</p><Link href="/about" className="text-link">Our studio story <ArrowRight size={17}/></Link></div>
    </section>
    <section className="home-artist-gallery" id="artist-gallery"><div className="craft-section-inner"><div className="craft-section-heading"><div><h2>From the studio on Instagram</h2></div><a href={settings.instagram_url} target="_blank" rel="noopener noreferrer">Follow on Instagram <ArrowRight size={17}/></a></div><p className="home-gallery-intro">Paintings, mandalas and keepsakes from @artworksof_cctwinzz.</p><div className="home-gallery-grid">{[...recentArtistGallery,...artistGallery.slice(0,4)].map(artwork => <a href={artwork.source} target="_blank" rel="noopener noreferrer" key={artwork.image} className="home-gallery-card"><Image width={800} height={800} src={artwork.image} alt={artwork.alt} loading="lazy" style={recentArtistGallery.includes(artwork) ? { objectFit: "contain" } : undefined}/><span>{artwork.title}</span></a>)}</div></div></section>

    <section className="craft-last-cta" aria-labelledby="studio-newsletter">
      <h2 id="studio-newsletter">Studio newsletter</h2>
      <p>Ask the studio to add you to the list for new collections and exclusive offers.</p>
      <a className="craft-outline-button" href={'mailto:' + settings.contact_email + '?subject=Newsletter%20signup&body=Please%20add%20me%20to%20the%20CC%20Art%20Works%20newsletter.'}>Request email updates <ArrowRight size={17}/></a>
    </section>

    <section className="home-faq"><div className="home-faq-inner"><h2>Frequently asked questions</h2><details><summary>Can I request a painting made just for me?</summary><p>Yes. Share your idea, preferred size, style, colours and references through our <Link href="/custom-art">custom artwork form</Link>. We’ll review it with you before production.</p></details><details><summary>How is my artwork delivered?</summary><p>We arrange delivery to the address you provide at checkout. The delivery charge and estimated arrival are shown when available.</p></details><details><summary>How do I see recent artwork?</summary><p>Explore the <Link href="/gallery">artist gallery</Link> or follow <a href="https://www.instagram.com/artworksof_cctwinzz/" target="_blank" rel="noopener noreferrer">@artworksof_cctwinzz</a> for studio updates.</p></details></div></section>
    <section className="craft-last-cta"><h2>Have a question for the studio?</h2><Link className="craft-outline-button" href="/contact">Get in touch <ArrowRight size={17}/></Link></section>
  </>;
}

