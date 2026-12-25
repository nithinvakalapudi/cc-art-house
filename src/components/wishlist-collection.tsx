'use client';

import Link from 'next/link';
import { ArrowRight, Heart } from 'lucide-react';
import BotanicalLeafDecoration from './botanical-leaf-decoration';
import ProductCard from './product-card';
import { useWishlist } from './wishlist';
import type { Product } from '@/lib/data';

export default function WishlistCollection({ products, giftCategories, unavailable }: {
  products: Product[];
  giftCategories: Record<string, string>;
  unavailable: boolean;
}) {
  const ids = useWishlist();
  const saved = products.filter(product => ids.includes(product.id));

  return <>
    <header className="wishlist-boutique-hero">
      <BotanicalLeafDecoration className="wishlist-hero-leaves"/>
      <Heart className="wishlist-hero-heart" size={26} aria-hidden="true"/>
      <h1>My Wishlist ({ids.length})</h1>
      <p>Your saved artworks, all in one place.</p>
    </header>
    <div className="content wishlist-boutique-content">
      {unavailable ? <p role="alert">Your saved collection could not load. Please refresh shortly.</p> :
        saved.length ? <div className="luxury-shop-grid wishlist-boutique-grid">
          {saved.map(product => <ProductCard key={product.id} product={product} shop gift={giftCategories[product.category_id ?? '']}/>)}
        </div> : <section className="wishlist-boutique-empty">
          <BotanicalLeafDecoration className="wishlist-empty-leaves"/>
          <Heart size={34} aria-hidden="true"/>
          <h2>{ids.length ? 'Saved artworks are unavailable' : 'Your Wishlist is Empty'}</h2>
          <p>Save your favourite artworks here and come back anytime.</p>
          <Link className="button primary" href="/shop">Explore Collection <ArrowRight size={17}/></Link>
        </section>}
    </div>
  </>;
}
