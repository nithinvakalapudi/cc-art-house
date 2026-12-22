'use client';
import Image from 'next/image';

import { Maximize2 } from 'lucide-react';
import { useRef, useState } from 'react';

export type ArtworkImage = { url: string; alt: string; label: string };

export default function ArtworkGallery({ images, title, gift = false }: { images: ArtworkImage[]; title: string; gift?: boolean }) {
  const [active, setActive] = useState(0);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const selectedIndex = active < images.length ? active : 0;
  const selected = images[selectedIndex];
  if (!selected) return <div className="artwork-gallery-empty" role="img" aria-label={`No image available for ${title}`}>✺</div>;
  return <div className={gift ? "artwork-gallery gift-gallery" : "artwork-gallery"}>
    <div className="artwork-gallery-main" onTouchStart={event => {
      const finger = event.touches[0];
      touch.current = event.touches.length === 1 && finger ? { x: finger.clientX, y: finger.clientY } : null;
    }} onTouchEnd={event => {
      const start = touch.current; touch.current = null;
      const finger = event.changedTouches[0];
      if (!start || !finger || images.length < 2) return;
      const dx = finger.clientX - start.x, dy = finger.clientY - start.y;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) setActive((selectedIndex + (dx < 0 ? 1 : -1) + images.length) % images.length);
    }}><Image width={640} height={640} src={selected.url} alt={selected.alt} />{gift && <a className="gift-gallery-expand" href={selected.url} target="_blank" rel="noreferrer" aria-label="Open full-size product photo"><Maximize2 size={19}/></a>}</div>
    {images.length > 1 && <div className="artwork-thumbnails" aria-label="Artwork views">{images.map((image, index) => <button type="button" key={`${image.url}-${index}`} className={index === selectedIndex ? 'active' : ''} onClick={() => setActive(index)} aria-label={`Show ${image.label}`} aria-pressed={index === selectedIndex}><Image width={640} height={640} src={image.url} alt="" />{!gift && <span>{image.label}</span>}</button>)}</div>}
  </div>;
}
