import BotanicalLeafDecoration from '@/components/botanical-leaf-decoration';
import ShopCategoryPills from './shop-category-pills';
import { discountPercent } from '@/lib/data';
import { budgetLimit, matchesOccasion, matchesRecipient, recipients, occasions } from '@/lib/shopping-discovery';
import { ShoppingDiscovery } from '@/components/shopping-discovery';
import { redirect } from 'next/navigation';
import { findStorefrontCategory } from '@/lib/custom-gift-types';
import ShopSearchActivity from '@/components/shop-search-activity';
import {AlertRoot,AlertContent,AlertTitle,AlertDescription} from '@flowstack-ui/brick/alert';
import {Button} from '@flowstack-ui/brick/button';
import {Container} from '@flowstack-ui/brick/container';
import {EmptyState} from '@flowstack-ui/brick/empty-state';
import {Grid} from '@flowstack-ui/brick/grid';
import {VStack} from '@flowstack-ui/brick/stack';
import {Heading,Paragraph} from '@flowstack-ui/brick/text';
import {Section} from '@flowstack-ui/brick/section';
import { customGiftTypes } from '@/lib/custom-gift-types';
import ProductCard from '@/components/product-card';
import CopyButton from '@/components/copy-button';
import {getCatalogue,getActivePromotions,publicDb,withPublicDataTimeout} from '@/lib/data';
import ShopFilters from './shop-filters';
import {getSiteSettings} from '@/lib/site-settings';
import {searchSiteName} from '@/lib/search-metadata';
export const dynamic='force-dynamic';
export const metadata = {
  title: `Shop Original Paintings | ${searchSiteName}`,
  description: 'Browse original handmade paintings from CC Art Works, including devotional paintings.',
  alternates: { canonical: '/shop' },
};

export default async function Shop({searchParams}:{searchParams:Promise<{category?:string;q?:string;sort?:string;available?:string;budget?:string;occasion?:string;recipient?:string}>}){
  const params = await searchParams;
  const category = findStorefrontCategory(params.category);
  if (category?.slug === 'custom-paintings') redirect(category.href);

  if (params.category && params.category !== category?.slug && !['paintings', 'gifts'].includes(params.category)) {
    const filters = new URLSearchParams();
    for (const key of ['q', 'sort', 'available', 'budget', 'occasion', 'recipient'] as const) {
      const value = params[key];
      if (typeof value === 'string' && value) filters.set(key, value);
    }
    if (category) filters.set('category', category.slug);
    redirect(filters.size ? '/shop?' + filters.toString() : '/shop');
  }

  const [{products,categories,error},settings,promotions]=await Promise.all([getCatalogue(),getSiteSettings(),getActivePromotions()]);
  const query = params.q?.trim().toLowerCase();
  const limit = budgetLimit(params.budget);
  const occasion = occasions.find(item => item.slug === params.occasion);
  const recipient = recipients.find(item => item.slug === params.recipient);
  const filtered = Boolean(query || params.category || params.available === '1' || limit || occasion || recipient);
  const categorySlugs = new Map(categories.map(item => [item.id, item.slug]));
  const giftSlugs = new Set(customGiftTypes.map(gift => gift.slug));
  function matchesCategory(slug?: string) {
    if (params.category === 'gifts') return Boolean(slug && giftSlugs.has(slug));
    if (params.category === 'paintings') return !slug || !giftSlugs.has(slug);
    return !params.category || slug === params.category;
  }
  let shown=products.filter(p=>matchesCategory(categorySlugs.get(p.category_id ?? ''))&&(!query || [p.title, p.description, p.medium].some(value => value?.toLowerCase().includes(query))) && (params.available !== '1' || (p.available && (giftSlugs.has(categorySlugs.get(p.category_id ?? '') ?? '') || p.stock_quantity !== 0))) && (!limit || (Number(p.price) > 0 && Number(p.price) < limit)) && matchesOccasion(occasion?.slug, categories.find(c => c.id === p.category_id)?.slug) && matchesRecipient(recipient?.slug, categories.find(c => c.id === p.category_id)?.slug));
  if(params.sort==='price-low')shown=[...shown].sort((a,b)=>(Number(a.price)===0?Infinity:Number(a.price))-(Number(b.price)===0?Infinity:Number(b.price)));
  if(params.sort==='price-high')shown=[...shown].sort((a,b)=>(Number(b.price)===0?-1:Number(b.price))-(Number(a.price)===0?-1:Number(a.price)));
  if(params.sort==='discount')shown.sort((a,b)=>discountPercent(b)-discountPercent(a));
  if(!params.sort || params.sort==='featured')shown.sort((a,b)=>Number(b.featured)-Number(a.featured));
  const db = publicDb();
  const reviews = new Map<string, { rating: number; count: number }>();
  const [reviewRows, offers] = await Promise.all([
    db && shown.length ? withPublicDataTimeout(Promise.resolve(db.from('product_reviews').select('product_id,rating').in('product_id', shown.map(product => product.id)).limit(1000)), 1200, null) : null,
    db && promotions.length ? withPublicDataTimeout(Promise.resolve(db.rpc('get_checkout_promotions')), 1200, null) : null,
  ]);
  for (const row of reviewRows?.data ?? []) {
    const previous = reviews.get(row.product_id) ?? { rating: 0, count: 0 };
    reviews.set(row.product_id, { rating: (previous.rating * previous.count + row.rating) / (previous.count + 1), count: previous.count + 1 });
  }
  const offer = Array.isArray(offers?.data)
    ? promotions.map(promotion => offers.data.find((item: { code: string }) => item.code === promotion.code)).find(Boolean)
    : undefined;
  return <div className="shop-collection-page">
    {query && !error && <ShopSearchActivity term={query} noResults={!shown.length} />}
    <section className="shop-mobile-hero"><BotanicalLeafDecoration className="shop-hero-leaves"/><h1>{settings.shop_title}</h1><p>Discover our handmade artworks,<br/> devotional art and personalized creations.</p></section>
    <Section spacing="lg" className="shop-intro"><Container><VStack gap={3}><BotanicalLeafDecoration className="shop-hero-leaves"/><Heading level={1} variant="display-md">{settings.shop_title}</Heading><Paragraph variant="body-lg" tone="secondary">{settings.shop_description}</Paragraph></VStack></Container></Section>
    <Section spacing="lg" className="shop-catalogue"><Container><VStack gap={7}>{offer && <aside className="shop-featured-offer" aria-label="Featured offer"><div><strong>{offer.title}</strong><p>Use <b>{offer.code}</b> at checkout{offer.first_order_only ? " on your first order" : ""}.</p></div><CopyButton value={offer.code} label="Copy code" /></aside>}<ShopCategoryPills params={params}/><ShopFilters key={JSON.stringify(params)} params={params}/>
      {error&&<AlertRoot status="info" variant="soft" role="status"><AlertContent><AlertTitle>The catalogue is taking a moment to load</AlertTitle><AlertDescription>Please try again shortly, or explore custom artwork in the meantime.</AlertDescription></AlertContent></AlertRoot>}
      <div id="shop-results" className="shop-result-heading"><Heading level={2} variant="title-sm">{category?.label ?? occasion?.label ?? (filtered ? 'Matching items' : 'All artwork and gifts')}</Heading><span>{shown.length} {shown.length===1?'Artwork':'Artworks'} Found</span></div>
      <Grid.Root className="luxury-shop-grid" columns={{initial:2,sm:2,lg:3}} gap={5}>{shown.length?shown.map(p=><ProductCard product={p} shop gift={customGiftTypes.find(gift => gift.slug === categorySlugs.get(p.category_id ?? ''))?.slug} review={reviews.get(p.id)} key={p.id}/>):<EmptyState.Root align="start" className="shop-empty"><EmptyState.Content><BotanicalLeafDecoration className="shop-empty-leaves"/><VStack gap={2}><EmptyState.Title as="h3">{category && customGiftTypes.some(gift => gift.slug === category.slug) && !params.q ? 'New designs are coming to this collection' : filtered?'No designs match these filters':'Original paintings are on their way'}</EmptyState.Title><EmptyState.Description>{category && customGiftTypes.some(gift => gift.slug === category.slug) && !params.q ? 'Explore other gifts or contact the studio about a personalized design.' : filtered?'Try a different search or category.':'The first collection will be shown here once it is published.'}</EmptyState.Description></VStack><Button href={filtered?'/shop':'/custom-art'} variant="outline" tone="accent">{filtered?'Clear filters':'Explore custom art'}</Button></EmptyState.Content></EmptyState.Root>}</Grid.Root>
    </VStack></Container></Section><ShoppingDiscovery selected={params} />
  </div>;
}


