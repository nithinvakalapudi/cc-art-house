import Image from 'next/image';
import { unstable_cache } from 'next/cache';
import { publicDb } from '@/lib/data';
const getReviews = unstable_cache(async (productId: string) => {
  const db = publicDb();
  if (!db) return [];
  const { data, error } = await db.from('product_reviews').select('id,display_name,rating,body,photo_path,created_at')
    .eq('product_id', productId).order('created_at', { ascending: false }).limit(50);
  if (error) throw new Error('Artwork reviews lookup failed');
  return data;
}, ['artwork-reviews', process.env.NEXT_PUBLIC_SUPABASE_URL || ''], { revalidate: 60 });

export default async function ProductReviews({productId}:{productId:string}){
 const db = publicDb();
 if (!db) return null;
 const reviews = await getReviews(productId).catch(() => null);
 return <section className="product-reviews content"><p className="craft-eyebrow">FROM REAL COLLECTORS</p><h2>Verified customer reviews</h2>{reviews===null?<p>Reviews could not load. Please try again shortly.</p>:reviews?.length?reviews.map(review=><article className="panel" key={review.id}><strong>{review.display_name}</strong><p aria-label={`${review.rating} out of 5 stars`}>{'★'.repeat(review.rating)}{'☆'.repeat(5-review.rating)} · Verified purchase</p><p>{review.body}</p>{review.photo_path&&<Image width={800} height={800} className="review-photo" src={db.storage.from('review-photos').getPublicUrl(review.photo_path).data.publicUrl} alt={`Artwork photo shared by ${review.display_name}`} loading="lazy"/>}<small>{new Date(review.created_at).toLocaleDateString('en-IN')}</small></article>):<p>No reviews yet. Customers can share their experience from Your orders after delivery.</p>}</section>;
}
