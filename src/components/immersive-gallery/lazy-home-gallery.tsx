'use client';

import { LoadingEmblem } from '@/components/storefront-loading';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useState } from 'react';
import { Play } from 'lucide-react';
import type { Product } from '@/lib/data';



const HomeGalleryShowcase = dynamic(() => import('./home-gallery-showcase'), {
  ssr: false,
  loading: () => <GalleryPoster busy />,
});

export default function LazyHomeGallery({ products }: { products: Product[] }) {
  const [activated, setActivated] = useState(false);
  if (activated) return <HomeGalleryShowcase products={products} />;
  return <section id="home-gallery" className="home-gallery-poster-shell"><GalleryPoster onStart={() => setActivated(true)} /></section>;
}

function GalleryPoster({ onStart, busy = false }: { onStart?: () => void; busy?: boolean }) {
  return <div className="home-gallery-poster">
    <Image src="/museum-finale.webp" alt="Preview of the interactive private art gallery" fill sizes="100vw" loading="lazy" />
    <div className="home-gallery-poster-shade" />
    <div className="home-gallery-poster-copy"><span>IMMERSIVE PRIVATE GALLERY</span><h2>Experience Art Beyond<br/>the Canvas.</h2>{busy && <LoadingEmblem />}<p role={busy ? 'status' : undefined}>{busy ? 'Preparing your gallery…' : 'Explore our artwork in an immersive virtual gallery experience.'}</p>{onStart&&<button type="button" onClick={onStart}><Play size={17} fill="currentColor"/> Enter 3D Gallery</button>}</div>
  </div>;
}
