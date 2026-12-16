import { redirect } from 'next/navigation';
import { findStorefrontCategory } from '@/lib/custom-gift-types';

export default async function CollectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = findStorefrontCategory(slug);
  redirect(category?.href ?? '/shop');
}
