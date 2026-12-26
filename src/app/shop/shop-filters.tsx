'use client';

import { budgets, occasions, recipients } from '@/lib/shopping-discovery';
import { useRef, useTransition, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronDown, Search, SlidersHorizontal } from 'lucide-react';
import { Button, Field, Grid, Input, NativeSelect } from '@flowstack-ui/brick';
const sortOptions = [['featured','Featured'],['newest','Newest First'],['price-low','Price: Low to High'],['price-high','Price: High to Low'],['discount','Highest Discount']];

import { customGiftTypes, findStorefrontCategory, paintingCategories } from '@/lib/custom-gift-types';

export default function ShopFilters({ params }: {
  params: { category?: string; q?: string; sort?: string; available?: string; budget?: string; occasion?: string; recipient?: string };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const sheet = useRef<HTMLDialogElement>(null);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    sheet.current?.close();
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

  function renderFilters(mobile = false) {
    return <form key={JSON.stringify(params)} className="shop-filter-form" onSubmit={applyFilters}>
    <Grid.Root columns={{ initial: 1, sm: 2, lg: 4 }} gap={3} align="end">
      <Field.Root><Field.Label>Search artwork</Field.Label><Input name="q" type="search" defaultValue={params.q || ''} placeholder="Title or subject" startAdornment={<Search size={18} />} /></Field.Root>
      <Field.Root><Field.Label>Category</Field.Label><NativeSelect.Root><NativeSelect.Field name="category" defaultValue={params.category || ''}><option value="">All categories</option><option value="paintings">Paintings</option><option value="gifts">Gifts</option><optgroup label="Paintings">
        {paintingCategories.map(category => <option key={category.slug} value={category.slug}>{category.label}</option>)}
      </optgroup><optgroup label="Custom gifts">
        {customGiftTypes.map(gift => <option key={gift.slug} value={gift.slug}>{gift.label}</option>)}
      </optgroup></NativeSelect.Field><NativeSelect.Indicator /></NativeSelect.Root></Field.Root>
      <Field.Root><Field.Label>Sort by</Field.Label><NativeSelect.Root><NativeSelect.Field name="sort" defaultValue={params.sort || 'featured'}>{sortOptions.map(([value,label]) => <option key={value} value={value}>{label}</option>)}</NativeSelect.Field><NativeSelect.Indicator /></NativeSelect.Root></Field.Root>
      {!mobile && <Button type="submit" tone="accent" startIcon={<SlidersHorizontal />} disabled={pending}>Apply filters</Button>}
    </Grid.Root>
    <div className="shop-quick-filters">
      <label><input type="checkbox" name="available" value="1" onChange={event => { if (!sheet.current?.open) event.currentTarget.form?.requestSubmit(); }} defaultChecked={params.available === '1'} /> Available</label>
      <label>Budget <select name="budget" defaultValue={params.budget === '1' ? '3000' : params.budget || ''} onChange={event => { if (!sheet.current?.open) event.currentTarget.form?.requestSubmit(); }}><option value="">Any budget</option>{budgets.map(amount => <option key={amount} value={amount}>Under ₹{amount.toLocaleString('en-IN')}</option>)}</select></label><label>Occasion <select name="occasion" defaultValue={params.occasion || ''} onChange={event => { if (!sheet.current?.open) event.currentTarget.form?.requestSubmit(); }}><option value="">All occasions</option>{occasions.map(item => <option key={item.slug} value={item.slug}>{item.label}</option>)}</select></label>

      <label>Recipient <select name="recipient" defaultValue={params.recipient || ''} onChange={event => { if (!sheet.current?.open) event.currentTarget.form?.requestSubmit(); }}><option value="">Anyone</option>{recipients.map(item=><option key={item.slug} value={item.slug}>{item.label}</option>)}</select></label>
    </div>
    <div className="shop-filter-actions">
      {Object.values(params).some(Boolean) && <Link className="text-link" href="/shop" onClick={() => sheet.current?.close()}>Clear all</Link>}
      {mobile && <Button type="submit" tone="accent" disabled={pending}>Apply filters</Button>}
    </div>
    <p className="shop-filter-help" aria-live="polite">{pending ? 'Updating your results…' : 'Browse artwork and gift designs, or choose Custom paintings to request a commission.'}</p>
  </form>;
  }

  return <>
    <div className="desktop-shop-filters">{renderFilters()}</div>
    <div className="shop-mobile-toolbar">
      <button className="mobile-shop-filter-trigger" type="button" onClick={() => sheet.current?.showModal()}>
        <SlidersHorizontal size={18}/> Filters
        {Object.entries(params).some(([key, value]) => key !== 'sort' && Boolean(value)) && <span className="shop-active-filters" aria-label="Filters active"/>}
      </button>
      <label className="shop-mobile-sort"><span aria-hidden="true">Sort:</span><select aria-label="Sort artwork" value={params.sort || 'featured'} disabled={pending} onChange={event => {
        const next = new URLSearchParams();
        for (const [key, value] of Object.entries(params)) if (value && key !== 'sort') next.set(key, value);
        next.set('sort', event.target.value);
        startTransition(() => router.push('/shop?' + next.toString()));
      }}>{sortOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><ChevronDown size={14} aria-hidden="true"/></label>
    </div>
    <dialog ref={sheet} className="mobile-shop-filter-sheet" aria-labelledby="mobile-shop-filter-title">
      <header><h2 id="mobile-shop-filter-title">Filters</h2><button type="button" onClick={() => sheet.current?.close()}>Close</button></header>
      {renderFilters(true)}
    </dialog>
  </>;
}


