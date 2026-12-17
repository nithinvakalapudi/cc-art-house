import Link from 'next/link';
import { Grid } from '@flowstack-ui/brick/grid';
import ProductCard from '@/components/product-card';
import { getCatalogue } from '@/lib/data';

export default async function RelatedPaintings({ id, categoryId }: { id: string; categoryId: string | null }) {
  const { products } = await getCatalogue();
  const related = products.filter(product => product.id !== id).sort((first, second) =>
    Number(!!categoryId && second.category_id === categoryId) - Number(!!categoryId && first.category_id === categoryId)
    || Number(second.available) - Number(first.available)
  ).slice(0, 3);

  if (!related.length) return null;

  return <section className="content" aria-labelledby="related-paintings">
    <div className="craft-section-heading">
      <h2 id="related-paintings">More like this</h2>
      <Link className="text-link" href="/shop">Browse all paintings</Link>
    </div>
    <Grid.Root columns={{ initial: 1, sm: 2, lg: 3 }} gap={5}>
      {related.map(product => <ProductCard key={product.id} product={product} />)}
    </Grid.Root>
  </section>;
}
