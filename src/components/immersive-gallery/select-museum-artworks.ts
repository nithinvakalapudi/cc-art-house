import type { Product } from '@/lib/data';
import { artistGallery } from '@/lib/artist-gallery';
import type { GalleryArtwork } from './immersive-gallery';

function imageKey(image: string) {
  const url = new URL(image, 'https://museum.local');
  const key = url.pathname.replace(/^\/(?:storage\/v1\/object\/public|storage\/v1\/render\/image\/public)\//, '/');
  if (key.startsWith('/artist-gallery/traditional-portrait')) return 'studio:traditional-portrait';
  return url.host + key;
}

export function selectMuseumArtworks(products: Product[]): GalleryArtwork[] {
  const catalogue = products.flatMap<GalleryArtwork>(product => product.image_url ? [{
    id: product.id, slug: product.slug, title: product.title === product.slug ? product.title.replaceAll('-', ' ').replace(/\b[a-z]/g, letter => letter.toUpperCase()) : product.title, artist: 'CC Art Works',
    description: product.description || 'Original handmade artwork',
    medium: product.medium || 'Hand-painted original', dimensions: product.dimensions || 'Ask the studio',
    price: Number(product.price), available: product.available && product.stock_quantity !== 0, image: product.image_url, purchasable: true,
  }] : []);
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
