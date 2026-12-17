export const customGiftTypes = [
  { slug: 'mini-bouquets', label: 'Mini bouquets' },
  { slug: 'mini-custom-fridge-magnets', label: 'Mini custom fridge magnets' },
  { slug: 'custom-keychains', label: 'Custom keychains' },
  { slug: 'custom-gift-cards', label: 'Custom gift cards' },
  { slug: 'custom-hampers', label: 'Custom hampers' },
];

export function customRequestHref(type?: string, design?: string) {
  const gift = customGiftTypes.find(item => item.slug === type);
  if (!gift) return '/custom-art#request';
  const params = new URLSearchParams({ type: gift.slug });
  if (design) params.set('design', design);
  return '/custom-art?' + params + '#request';
}

export const devotionalCategory = { slug: 'traditional-art', label: 'Devotional paintings', href: '/shop?category=traditional-art' };

export const paintingCategories = [
  { slug: 'custom-paintings', label: 'Custom paintings', href: customRequestHref() },
  devotionalCategory,
];

export const storefrontCategories = [
  ...paintingCategories,
  ...customGiftTypes.map(gift => ({ ...gift, href: `/shop?category=${gift.slug}` })),
];

export function findStorefrontCategory(slug?: string) {
  return storefrontCategories.find(category => category.slug === (slug === 'devotional-paintings' ? devotionalCategory.slug : slug));
}
