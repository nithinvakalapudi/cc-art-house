import { getSiteSettings } from '@/lib/site-settings';
import { getCatalogue } from '@/lib/data';
import { selectMuseumArtworks } from '@/components/immersive-gallery/select-museum-artworks';
import ImmersiveGallery from '@/components/immersive-gallery/immersive-gallery';

export const metadata = { title: 'Immersive gallery | CC Art Works', description: 'Walk through a cinematic 3D gallery and discover handmade artworks.' };
export const dynamic = 'force-dynamic';

export default async function GalleryPage() {
  const [{ products, categories }, settings] = await Promise.all([getCatalogue(), getSiteSettings()]);
  const autoAdvanceMs = 1000 * Math.min(30, Math.max(4, Number(settings.gallery_auto_seconds) || 6.5));
  return <ImmersiveGallery artworks={selectMuseumArtworks(products, categories, true)} autoAdvanceMs={autoAdvanceMs} />;
}
