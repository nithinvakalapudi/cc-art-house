'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { customGiftTypes } from '@/lib/custom-gift-types';

const entries = [
  { slug: '', label: 'All' },
  { slug: 'paintings', label: 'Paintings' },
  { slug: 'traditional-art', label: 'Devotional Art' },
  { slug: 'gifts', label: 'Gifts' },
  { slug: 'custom-paintings', label: 'Custom' },
  ...customGiftTypes,
];

export default function ShopCategoryPills({ params }: { params: Record<string, string | undefined> }) {
  const activeLink = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const link = activeLink.current;
    const row = link?.parentElement;
    if (link && row) row.scrollLeft = Math.max(0, link.offsetLeft - row.offsetLeft - 12);
  }, [params.category]);

  return <nav className="shop-category-pills" aria-label="Shop categories">
    {entries.map(({ slug, label }) => {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(params)) if (key !== 'category' && value) query.set(key, value);
      if (slug) query.set('category', slug);
      const active = (params.category || '') === slug;
      const href = slug === 'custom-paintings' ? '/custom-art#request' : '/shop' + (query.size ? '?' + query.toString() : '');
      return <Link key={slug} ref={active ? activeLink : undefined} href={href} aria-current={active ? 'page' : undefined} scroll={slug === 'custom-paintings'}>{label}</Link>;
    })}
  </nav>;
}
