import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Leaf } from 'lucide-react';
import type { Product } from '@/lib/data';
import { customGiftTypes } from '@/lib/custom-gift-types';

export function HomeCategories({ products, categories }: {
  products: Product[];
  categories: { id: string; slug: string }[];
}) {
  const featuredGift = products.find(product => customGiftTypes.some(gift => gift.slug === categories.find(category => category.id === product.category_id)?.slug) && product.image_url);
  const devotional = products.find(product => categories.find(category => category.id === product.category_id)?.slug === 'traditional-art' && product.image_url);
  const entries = [
    { label: 'Paintings', href: '/shop', image: '/artist-gallery/traditional-portrait-optimized.webp' },
    { label: 'Devotional Art', href: '/shop?category=traditional-art', image: devotional?.image_url || '/artist-gallery/srinivasa-kalyanam.jpg' },
    { label: 'Personalized Gifts', href: '/shop?category=mini-custom-fridge-magnets', image: featuredGift?.image_url || '/artist-gallery/antique-gold-oval-photo-magnet.jpg' },
    { label: 'Custom Artwork', href: '/custom-art', image: '/studio-commission.webp' },
    { label: '3D Art Gallery', href: '#home-gallery', image: '/museum-finale.webp' },
  ];
  return <section className="craft-categories boutique-categories"><div className="craft-section-inner">
    <div className="craft-section-heading"><Leaf aria-hidden="true"/><h2>Shop by Category</h2><Leaf aria-hidden="true"/></div>
    <div className="craft-category-grid">{entries.map(entry => <Link key={entry.label} href={entry.href} className="craft-category">
      <Image src={entry.image} alt="" width={360} height={360} className="discovery-category-photo"/>
      <strong>{entry.label}</strong>
    </Link>)}</div>
  </div></section>;
}

export function CustomArtworkBanner() {
  return <section className="craft-custom luxury-commission"><div className="craft-custom-art"><Image src="/studio-commission.webp" alt="Illustrative artist painting a traditional Indian artwork" width={900} height={600}/></div><div className="craft-custom-copy"><span className="craft-eyebrow">CUSTOM ARTWORK</span><h2>Your Memories.<br/>Our Canvas.</h2><p>Commission a one-of-a-kind painting made just for you.</p><Link className="craft-button" href="/custom-art">Create Your Artwork <ArrowRight size={18}/></Link></div></section>;
}

export function GiftBanner() {
  return <section className="luxury-gift-banner"><Image src="/studio-gift-banner.webp" alt="Illustrative handmade gift packaging with natural ribbon and flowers" width={900} height={600}/><div><h2>Looking for a Meaningful Gift?</h2><p>Handmade, personalized and always special.</p><Link className="craft-outline-button" href="/shop?category=mini-custom-fridge-magnets">Explore Gift Collection <ArrowRight size={18}/></Link></div></section>;
}
