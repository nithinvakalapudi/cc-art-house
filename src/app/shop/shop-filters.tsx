'use client';

import { budgets, occasions, recipients } from '@/lib/shopping-discovery';
import { useTransition, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, SlidersHorizontal } from 'lucide-react';
import { Button, Field, Grid, Input, NativeSelect } from '@flowstack-ui/brick';
import { customGiftTypes, findStorefrontCategory, paintingCategories } from '@/lib/custom-gift-types';

export default function ShopFilters({ params }: {
  params: { category?: string; q?: string; sort?: string; available?: string; budget?: string; occasion?: string; recipient?: string };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const category = String(form.get('category') ?? '');
    const destination = findStorefrontCategory(category);
    if (destination?.slug === 'custom-paintings') {
      startTransition(() => router.push(destination.href));
      return;
    }
    const query = new URLSearchParams();
    for (const key of ['category', 'q', 'sort', 'available', 'budget', 'occasion', 'recipient']) {
      const value = String(form.get(key) ?? '').trim();
      if (value) query.set(key, value);
    }
    startTransition(() => router.push(`/shop?${query.toString()}`));
  }

  return <form className="shop-filter-form" onSubmit={applyFilters}>
    <Grid.Root columns={{ initial: 1, sm: 2, lg: 4 }} gap={3} align="end">
      <Field.Root><Field.Label>Search paintings</Field.Label><Input name="q" type="search" defaultValue={params.q || ''} placeholder="Title or subject" startAdornment={<Search size={18} />} /></Field.Root>
      <Field.Root><Field.Label>Category</Field.Label><NativeSelect.Root><NativeSelect.Field name="category" defaultValue={params.category || ''}><option value="">All categories</option><optgroup label="Paintings">
        {paintingCategories.map(category => <option key={category.slug} value={category.slug}>{category.label}</option>)}
      </optgroup><optgroup label="Custom gifts">
        {customGiftTypes.map(gift => <option key={gift.slug} value={gift.slug}>{gift.label}</option>)}
      </optgroup></NativeSelect.Field><NativeSelect.Indicator /></NativeSelect.Root></Field.Root>
      <Field.Root><Field.Label>Sort by</Field.Label><NativeSelect.Root><NativeSelect.Field name="sort" defaultValue={params.sort || ''}><option value="">Newest</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></NativeSelect.Field><NativeSelect.Indicator /></NativeSelect.Root></Field.Root>
      <Button type="submit" tone="accent" startIcon={<SlidersHorizontal />} disabled={pending}>{pending ? 'Loading paintings…' : 'Apply filters'}</Button>
    </Grid.Root>
    <div className="shop-quick-filters">
      <label><input type="checkbox" name="available" value="1" onChange={event => event.currentTarget.form?.requestSubmit()} defaultChecked={params.available === '1'} /> Available</label>
      <label>Budget <select name="budget" defaultValue={params.budget === '1' ? '3000' : params.budget || ''} onChange={event => event.currentTarget.form?.requestSubmit()}><option value="">Any budget</option>{budgets.map(amount => <option key={amount} value={amount}>Under ₹{amount.toLocaleString('en-IN')}</option>)}</select></label><label>Occasion <select name="occasion" defaultValue={params.occasion || ''} onChange={event => event.currentTarget.form?.requestSubmit()}><option value="">All occasions</option>{occasions.map(item => <option key={item.slug} value={item.slug}>{item.label}</option>)}</select></label>

      <label>Recipient <select name="recipient" defaultValue={params.recipient || ''} onChange={event=>event.currentTarget.form?.requestSubmit()}><option value="">Anyone</option>{recipients.map(item=><option key={item.slug} value={item.slug}>{item.label}</option>)}</select></label>
    </div>
    {Object.values(params).some(Boolean) && <Link className="text-link" href="/shop">Clear filters</Link>}
    <p className="shop-filter-help" aria-live="polite">{pending ? 'Updating your results…' : 'Browse artwork and gift designs, or choose Custom paintings to request a commission.'}</p>
  </form>;
}


