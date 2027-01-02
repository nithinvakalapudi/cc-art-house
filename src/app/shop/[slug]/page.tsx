import { isMadeToOrderArtwork } from '@/lib/artwork-fulfillment';
import ProductAvailabilityBadge from '@/components/product-availability-badge';
import { RecordViewed, RecentlyViewed } from '@/components/shopping-return';
import GiftDeliveryEstimate from '@/components/gift-delivery-estimate';
import { currentUser, serverDb } from '@/lib/supabase-server';
import { Gift, Hand, ImagePlus, PackageCheck } from 'lucide-react';
import GiftPersonalization from '@/components/gift-personalization';
import { customGiftTypes } from '@/lib/custom-gift-types';
import Image from 'next/image';
import { WishlistButton } from '@/components/wishlist';
import ArtworkPreview from '@/components/artwork-preview';
import RelatedPaintings from '@/components/related-paintings';
import ProductReviews from '@/components/product-reviews';
import PremiumArtworkActions from '@/components/premium-artwork-actions';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { notFound } from 'next/navigation';
import ArtworkGallery, { type ArtworkImage } from '@/components/artwork-gallery';
import { discountPercent, priceLabel, publicDb } from '@/lib/data';
import { artistGallery } from '@/lib/artist-gallery';
import { AddToCartButton } from '@/components/cart-store';
import { cache, Suspense } from 'react';
import { unstable_cache } from 'next/cache';
import { searchSiteName } from '@/lib/search-metadata';

const paintingReads = new Map<string, ReturnType<typeof readPainting>>();

async function readPainting(slug: string) {
  const db = publicDb();
  if (!db) throw new Error('Store connection is not configured');
  const { data, error } = await db.from('products').select('*,categories(slug),product_images(url,alt_text,sort_order)')
    .eq('slug', slug).eq('published', true).eq('archived', false).maybeSingle();
  if (error) throw new Error('Artwork lookup failed');
  return data;
}

const cachedPainting = unstable_cache(async (slug: string) => {
  const pending = paintingReads.get(slug);
  if (pending) return pending;
  const lookup = readPainting(slug);
  paintingReads.set(slug, lookup);
  try {
    return await lookup;
  } finally {
    paintingReads.delete(slug);
  }
}, ['public-painting-v1', process.env.NEXT_PUBLIC_SUPABASE_URL || ''], { tags: ['catalogue'], revalidate: 60 });

const getPainting = cache((slug: string) => /^[a-z0-9-]{1,200}$/.test(slug) ? cachedPainting(slug) : Promise.resolve(null));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let painting;
  try { painting = await getPainting(slug); } catch { return {}; }

  if (!painting) return {};
  return {
    title: `${painting.title} | ${searchSiteName}`,
    description: painting.description || `View ${painting.title}, an original artwork from CC Art Works.`,
    alternates: { canonical: `/shop/${encodeURIComponent(slug)}` },
  };
}

export default async function ProductPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ size?: string; edit?: string }> }) {
  const { slug } = await params;
  const db = publicDb();
  if (!db) return <div className="content artwork-load-error" role="alert"><h1>Artwork details are unavailable</h1><p>The store connection is not configured right now. Please try again later or return to the collection.</p><div><Link className="button outline" href="/shop">Back to paintings</Link></div></div>;
  let painting;
  try { painting = await getPainting(slug); } catch {
    return <div className="content artwork-load-error" role="alert"><h1>We couldn’t open this artwork</h1><p>The painting details are temporarily unavailable. Try again, or return to the collection.</p><div><Link className="button primary" href={`/shop/${encodeURIComponent(slug)}`}>Try again</Link><Link className="button outline" href="/shop">Back to paintings</Link></div></div>;
  }
  if (!painting && /^[a-z0-9-]{1,200}$/.test(slug)) {
    const sessionDb = await serverDb();
    if (sessionDb) {
      const { data } = await sessionDb.from('products').select('*,categories(slug),product_images(url,alt_text,sort_order)')
        .eq('slug', slug).eq('published', true).eq('archived', false).maybeSingle();
      painting = data;
    }
  }
  if (!painting) notFound();
  const productCategory = Array.isArray(painting.categories) ? painting.categories[0] : painting.categories;
  const gift = customGiftTypes.find(item => item.slug === productCategory?.slug);
  const discount = discountPercent(painting);
  const gallery = [...(painting.product_images || [])].sort((first, second) => first.sort_order - second.sort_order);
  const images: ArtworkImage[] = [
    ...(painting.image_url ? [{ url: painting.image_url, alt: painting.title, label: 'Artwork' }] : []),
    ...gallery.map((image, index) => ({ url: image.url, alt: image.alt_text || `${painting.title}, view ${index + 2}`, label: image.alt_text || `View ${index + 2}` })),
  ];
  const artistSource = artistGallery.find(item => item.image === painting.image_url || (item.image === '/artist-gallery/traditional-portrait.jpg' && painting.image_url === '/artist-gallery/traditional-portrait-hd.png'));
  const [giftUser, giftQuery] = gift ? await Promise.all([currentUser(), searchParams]) : [null, null];
  const benefits = <ul className="gift-product-benefits">
          <li><Hand aria-hidden="true"/>Handmade with care</li>
          <li><ImagePlus aria-hidden="true"/>Personalized with your photo</li>
          <li><PackageCheck aria-hidden="true"/>Carefully packed</li>
          <li><Gift aria-hidden="true"/>Made for gifting</li>
        </ul>;
  if (gift) return <div className="gift-product"><RecordViewed slug={painting.slug} title={painting.title}/>
    <nav className="artwork-breadcrumb" aria-label="Breadcrumb">
      <Link href="/shop">Shop</Link><span aria-hidden="true">/</span>
      <Link href={`/shop?category=${gift.slug}`}>{gift.label}</Link>
    </nav>
    <div className="artwork-detail gift-product-detail">
      <div className="gift-product-media">
        <ArtworkGallery images={images} title={painting.title} gift />
        <div className="gift-benefits-desktop">{benefits}</div>
      </div>
      <div className="artwork-detail-copy">
        <span className="gift-product-category"><Gift size={16} aria-hidden="true"/> Personalized gift</span>
        <h1>{painting.title === painting.slug ? painting.title.replaceAll('-', ' ').replace(/\b[a-z]/g, (letter: string) => letter.toUpperCase()) : painting.title}</h1>
        <p className="gift-product-intro">Made to order with your photo.</p>
        {(Number(painting.price) > 0 && painting.available
          ? (painting.personalization_sizes?.length
            ? <GiftPersonalization item={{id:painting.id,slug:painting.slug,title:painting.title,price:Number(painting.price),image_url:painting.image_url}} sizes={painting.personalization_sizes} prices={painting.personalization_prices} originalPrices={painting.personalization_original_prices} originalPrice={painting.original_price} signedIn={!!giftUser} initialSize={giftQuery?.size} editKey={giftQuery?.edit} />
            : <p>Size options are being prepared for this design.</p>)
          : <p className="artwork-order-note">This design is currently unavailable.</p>)}

      </div>
    </div>
    <div className="content"><GiftDeliveryEstimate days={painting.gift_preparation_days} /></div>
    <section className="gift-product-information panel" aria-label="Product information">
      <nav aria-label="Product details" className="gift-detail-nav">
        <a href="#gift-description">Description</a>
        {(painting.medium || painting.care_instructions) && <a href="#gift-care">Gift details</a>}
        <a href="#gift-delivery">Shipping &amp; delivery</a>
        <a href="#artwork-reviews">Reviews</a>
      </nav>
      <div className="gift-description" id="gift-description">
        <div><h2>Description</h2><p>{painting.description || 'Choose a finished size and upload the photo you would like the studio to use.'}</p></div>
        <aside><Gift aria-hidden="true"/><strong>Make it yours</strong><p>Turn a favourite memory into a handmade gift.</p></aside>
      </div>
      {(painting.medium || painting.care_instructions) && <div id="gift-care"><h2>Gift details</h2>{painting.medium && <p>{painting.medium}</p>}{painting.care_instructions && <p>{painting.care_instructions}</p>}</div>}
      <div id="gift-delivery"><h2>Shipping &amp; delivery</h2><p>{painting.dispatch_details}</p><p>Delivery charges are shown at checkout. Pay in cash on delivery.</p></div>
      <div id="artwork-reviews"><Suspense fallback={null}><ProductReviews productId={painting.id}/></Suspense></div>
    </section>
    <div className="gift-benefits-mobile content">{benefits}</div>
    <RecentlyViewed/><Suspense fallback={null}><RelatedPaintings id={painting.id} categoryId={painting.category_id}/></Suspense>
  </div>;
  return <>
    <RecordViewed slug={painting.slug} title={painting.title}/><div className="artwork-breadcrumb"><Link href="/shop">Shop</Link><span aria-hidden="true">/</span><span>{painting.title}</span></div>
    <div className="artwork-detail">
      <ArtworkGallery images={images} title={painting.title} />
      <div className="artwork-detail-copy">
        <span className="craft-eyebrow">{isMadeToOrderArtwork(painting.slug) ? 'HAND-PAINTED ARTWORK' : 'ORIGINAL ARTWORK'}</span><h1>{painting.title}</h1><div className="artwork-price-row">{discount>0&&<s aria-label={`Original price ${priceLabel(painting.original_price)}`}>{priceLabel(painting.original_price)}</s>}<p className="artwork-price">{priceLabel(painting.price)}</p>{discount>0&&<span>{discount}% OFF</span>}</div>
        <ProductAvailabilityBadge available={painting.available && painting.stock_quantity !== 0} stock={painting.stock_quantity} madeToOrder={isMadeToOrderArtwork(painting.slug)} onRequest={Number(painting.price) === 0}/>
        {isMadeToOrderArtwork(painting.slug) && <p>Your artwork is painted by hand after you place your order. The images show an example of the finished piece.</p>}
        {painting.description && <div className="artwork-story"><h2>About the artwork</h2><p>{painting.description}</p>{painting.inspiration&&<p><strong>Inspiration and themes:</strong> {painting.inspiration}</p>}</div>}
        <dl className="artwork-facts">
          {painting.medium&&<div><dt>Artwork type</dt><dd>{painting.medium}</dd></div>}{painting.dimensions&&<div><dt>Dimensions</dt><dd>{painting.dimensions}</dd></div>}{painting.framing_details && <div><dt>Framing</dt><dd>{painting.framing_details}</dd></div>}
          {painting.dispatch_details && <div><dt>Dispatch</dt><dd>{painting.dispatch_details}</dd></div>}
          {painting.creation_hours&&<div><dt>Time to create</dt><dd>{painting.creation_hours} hours</dd></div>}
          {!isMadeToOrderArtwork(painting.slug) && <div><dt>Authenticity</dt><dd>{painting.authenticity_code} · Original {painting.edition_total?`${painting.edition_number||1} of ${painting.edition_total}`:'1 of 1'}</dd></div>}
          {painting.care_instructions&&<div><dt>Care guide</dt><dd>{painting.care_instructions}</dd></div>}{painting.palette?.length>0&&<div><dt>Colour palette</dt><dd>{painting.palette.join(', ')}</dd></div>}{painting.room_tags?.length>0&&<div><dt>Suggested rooms</dt><dd>{painting.room_tags.join(', ')}</dd></div>}
        </dl>
        {artistSource&&<p className="artwork-source"><a href={artistSource.source} target="_blank" rel="noopener noreferrer">See the original artist post ↗</a></p>}
        {painting.artist_video_url&&<a className="button outline artist-video-link" href={painting.artist_video_url} target="_blank" rel="noopener noreferrer">Watch the artist’s studio message ↗</a>}
        {Number(painting.price)>0&&painting.available&&painting.stock_quantity!==0?<div className="artwork-buy-bar"><div className="artwork-buy-summary"><strong>{priceLabel(painting.price)}</strong></div><AddToCartButton item={{id:painting.id,slug:painting.slug,title:painting.title,price:Number(painting.price),image_url:painting.image_url}}/></div>:<p className="artwork-order-note">{Number(painting.price)===0?'This painting is available by custom quote. ':'This painting has been sold. '}<Link href="/custom-art">Request a similar artwork <ArrowRight size={15}/></Link></p>}
        <WishlistButton id={painting.id}/><PremiumArtworkActions productId={painting.id}/><p className="artwork-order-note">Pay on delivery. Enter your PIN at checkout for a delivery estimate. {(!painting.framing_details || !painting.dispatch_details) && ' Contact the studio for any framing or dispatch details not listed above.'}</p>
      </div>
    </div>
    <div className="content"><ArtworkPreview image={painting.image_url} title={painting.title} dimensions={painting.dimensions}/>{painting.reference_image_url&&painting.completed_image_url&&<section className="before-after panel"><p className="craft-eyebrow">FROM MEMORY TO ART</p><h2>Reference and finished painting</h2><div><figure><Image width={800} height={800} src={painting.reference_image_url} alt="Customer reference supplied with permission"/><figcaption>Reference</figcaption></figure><figure><Image width={800} height={800} src={painting.completed_image_url} alt={`Completed ${painting.title}`}/><figcaption>Finished artwork</figcaption></figure></div></section>}</div>
    <div id="artwork-reviews"><Suspense fallback={null}><ProductReviews productId={painting.id}/></Suspense></div>
    <RecentlyViewed/><Suspense fallback={null}><RelatedPaintings id={painting.id} categoryId={painting.category_id}/></Suspense>
    <div className="artwork-detail-bottom"><h2>Looking for something personal?</h2><p>Tell us what you imagine and we’ll help plan a custom piece.</p><Link href="/custom-art">Explore custom artwork <ArrowRight size={17}/></Link></div>
  </>;
}

