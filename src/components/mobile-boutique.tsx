import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Brush, Gem, Gift, Palette, ShieldCheck } from 'lucide-react';
import type { Product } from '@/lib/data';

export default function MobileBoutique({ products, categories }: {
  products: Product[];
  categories: { id: string; slug: string }[];
}) {
  function categoryImage(slug: string) {
    return products.find(product => product.image_url && categories.some(category => category.id === product.category_id && category.slug === slug))?.image_url;
  }
  const collections = [
    { title: 'Paintings', href: '/shop?category=traditional-art', image: '/artist-gallery/srinivasa-kalyanam-collection.webp' },
    { title: 'Bouquets', href: '/shop?category=mini-bouquets', image: categoryImage('mini-bouquets') },
    { title: 'Mini Gifts', href: '/shop?category=mini-custom-fridge-magnets', image: categoryImage('mini-custom-fridge-magnets') || '/artist-gallery/antique-gold-oval-photo-magnet.jpg' },
  ];
  return <div className="mobile-boutique">
    <section className="mobile-boutique-hero">
      <Image className="mobile-boutique-hero-background" src="/studio-mobile-hero.webp" alt="" fill sizes="(max-width: 800px) 100vw, 1px" />
      <div className="mobile-boutique-hero-copy">
        <span>Handmade art · Personal gifts</span>
        <h1>Art that feels like <em>you.</em></h1>
        <p>Handmade paintings and meaningful gifts, created just for your story.</p>
        <Link href="/shop" className="mobile-boutique-button">Shop Artwork <ArrowRight size={15}/></Link>
      </div>
    </section>
    <div className="mobile-boutique-actions">
      <Link className="mobile-boutique-button" href="/shop"><Palette size={19}/> Shop Artwork</Link>
      <Link className="mobile-boutique-button mobile-boutique-outline" href="/custom-art"><Brush size={19}/> Custom Art</Link>
    </div>
    <ul className="mobile-boutique-trust" aria-label="Buying from the studio">
      <li><Gem size={23}/> Handmade with Love</li>
      <li><ShieldCheck size={23}/> Safe Delivery</li>
      <li><Gift size={23}/> Personalized Gifts</li>
    </ul>
    <section className="mobile-boutique-collections">
      <div><h2>Explore Collections</h2><Link href="/shop">View All <ArrowRight size={14}/></Link></div>
      <ul>{collections.map(({title,href,image}) => <li key={href}><Link href={href}>
        {image ? <Image className={title === 'Paintings' ? 'collection-artwork-contained' : undefined} src={image} alt="" width={300} height={300} sizes="(max-width: 600px) 33vw, 200px"/> : <Gift size={34} aria-hidden="true"/>}
        <strong>{title}</strong>
      </Link></li>)}</ul>
    </section>
  </div>;
}
