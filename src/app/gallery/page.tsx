import { getCatalogue } from '@/lib/data';
import { selectMuseumArtworks } from '@/components/immersive-gallery/select-museum-artworks';
import ImmersiveGallery from '@/components/immersive-gallery/immersive-gallery';
import { getSiteSettings } from '@/lib/site-settings';

export const metadata = { title: 'Immersive gallery | CC Art Works', description: 'Walk through a cinematic 3D gallery and discover eight handmade artworks.' };
export const dynamic = 'force-dynamic';

export default async function GalleryPage() {
  const [{ products },settings] = await Promise.all([getCatalogue(),getSiteSettings()]);
  const autoSeconds=Math.min(30,Math.max(2,Number(settings.gallery_auto_seconds)||6.5));
  return <ImmersiveGallery artworks={selectMuseumArtworks(products)} autoAdvanceMs={autoSeconds*1000} curatorDefault={settings.gallery_curator_default==='true'} />;
}
