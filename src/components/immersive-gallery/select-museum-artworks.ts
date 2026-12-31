import { customGiftTypes } from '@/lib/custom-gift-types';
import type { Category, Product } from '@/lib/data';
import { artistGallery } from '@/lib/artist-gallery';
import type { Exhibition, GalleryArtwork } from './immersive-gallery';

function imageKey(image: string) {
  const url = new URL(image, 'https://museum.local');
  const key = url.pathname.replace(/^\/(?:storage\/v1\/object\/public|storage\/v1\/render\/image\/public)\//, '/');
  if (key.startsWith('/artist-gallery/traditional-portrait')) return 'studio:traditional-portrait';
  return url.host + key;
}

export function selectMuseumArtworks(products: Product[], categories: Category[] = [], fullCollection = false): GalleryArtwork[] {
  const slugs = new Map(categories.map(category => [category.id, category.slug]));
  const gifts = new Set(customGiftTypes.map(gift => String(gift.slug)));
  function classify(product: Product): Exhibition {
    const category = slugs.get(product.category_id || '') || '';
    if (['devotional-paintings', 'traditional-art'].includes(category)) return 'Heritage Hall';
    if (gifts.has(category) || /portrait|keepsake/i.test(product.title)) return 'Memory Room';
    return 'Art Studio';
  }
  const catalogue = products.flatMap<GalleryArtwork>(product => product.image_url ? [{
    id: product.id, slug: product.slug, title: product.title === product.slug ? product.title.replaceAll('-', ' ').replace(/\b[a-z]/g, letter => letter.toUpperCase()) : product.title, artist: 'CC Art Works',
    description: product.description || '', exhibition: classify(product), personalized: gifts.has(slugs.get(product.category_id || '') || ''),
    medium: product.medium || '', dimensions: product.dimensions || '',
    price: Number(product.price), available: product.available && (gifts.has(slugs.get(product.category_id || '') || '') || product.stock_quantity !== 0), image: product.image_url, purchasable: true,
  }] : []);
  if (fullCollection) return catalogue.sort((a, b) => ['Heritage Hall', 'Art Studio', 'Memory Room'].indexOf(a.exhibition!) - ['Heritage Hall', 'Art Studio', 'Memory Room'].indexOf(b.exhibition!));
  const archive = artistGallery.map<GalleryArtwork>((art, index) => ({
    id: `archive-${index}`, title: art.title, artist: 'CC Art Works', description: art.alt,
    medium: art.category, dimensions: 'Custom sizes available', price: 0, available: true,
    image: art.image, purchasable: false,
  }));

  const images = new Set<string>();
  const titles = new Set<string>();
  return [...catalogue, ...archive].filter(art => {
    const image = imageKey(art.image);
    const title = art.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    if (images.has(image) || (title && titles.has(title))) return false;
    images.add(image);
    if (title) titles.add(title);
    return true;
  }).slice(0, 8);
}
