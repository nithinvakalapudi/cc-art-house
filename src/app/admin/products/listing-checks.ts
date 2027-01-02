import { customGiftTypes } from '@/lib/custom-gift-types';

export function listingChecks(item: {
  title?: string | null;
  image_url?: string | null;
  description?: string | null;
  dimensions?: string | null;
  medium?: string | null;
  framing_details?: string | null;
  dispatch_details?: string | null;
  gift_preparation_days?: number | null;
  personalization_sizes?: string[] | null;
  personalization_prices?: number[] | null;
}, category?: string) {
  const hasText = (value?: string | null) => !!value?.trim();
  const gift = customGiftTypes.some(type => type.slug === category);
  const hasDispatch = hasText(item.dispatch_details);
  return [
    { label: 'Listing title', complete: hasText(item.title) },
    { label: 'Category', complete: !!category },
    { label: 'Main listing photo', complete: hasText(item.image_url) },
    ...(gift ? [
      { label: category === 'mini-bouquets' ? 'Description with customer photo instructions' : 'Description with personalization instructions', complete: hasText(item.description), review: true },
      { label: 'Priced size options', complete: [1, 4].includes(item.personalization_sizes?.length ?? 0) && !!item.personalization_sizes?.every((size, index) => hasText(size) && Number(item.personalization_prices?.[index]) > 0) },
      { label: 'Preparation or dispatch estimate', complete: hasDispatch || item.gift_preparation_days != null },
    ] : [
      { label: 'Artwork description', complete: hasText(item.description) },
      { label: 'Medium and materials', complete: hasText(item.medium) },
      { label: 'Dimensions', complete: hasText(item.dimensions) },
      { label: 'Framing', complete: hasText(item.framing_details) },
      { label: 'Dispatch estimate', complete: hasDispatch },
    ]),
  ];
}
