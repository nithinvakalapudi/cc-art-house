import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

const collections = [
  { title: 'Paintings', href: '/shop?category=paintings', image: '/artist-gallery/srinivasa-kalyanam-collection.webp' },
  { title: 'Personalised gifts', href: '/shop?category=gifts', image: '/artist-gallery/mini-photo-bouquet.webp' },
];

export default function MobileBoutique() {
  return <div className="mobile-boutique studio-home">
    <section className="studio-home-hero">
      <Image src="/artist-gallery/traditional-portrait-optimized.webp" alt="" fill priority sizes="100vw"/>
      <div className="studio-home-copy">
        <span>The studio collection</span>
        <h1>Art made<br/>by hand.</h1>
        <Link href="/shop?category=paintings">Explore paintings <ArrowRight aria-hidden="true" size={22}/></Link>
      </div>
    </section>
    <section className="studio-home-collections" aria-labelledby="studio-collections">
      <header><h2 id="studio-collections">Shop by collection</h2><Link href="/shop">View all</Link></header>
      <ul>{collections.map(({title,href,image}) => <li key={href}><Link href={href}>
        <Image src={image} alt="" width={500} height={500} sizes="45vw"/>
        <span>{title}</span>
      </Link></li>)}</ul>
    </section>
  </div>;
}
