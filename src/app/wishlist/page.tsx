import { getCatalogue } from '@/lib/data';
import { customGiftTypes } from '@/lib/custom-gift-types';
import WishlistCollection from '@/components/wishlist-collection';
import './wishlist-boutique.css';

export default async function WishlistPage() {
  const { products, categories, error } = await getCatalogue();
  const giftCategories = Object.fromEntries(
    categories.filter(category => customGiftTypes.some(gift => gift.slug === category.slug))
      .map(category => [category.id, category.slug]),
  );

  return <div className="wishlist-boutique">
    <WishlistCollection products={products} giftCategories={giftCategories} unavailable={Boolean(error)}/>
  </div>;
}
