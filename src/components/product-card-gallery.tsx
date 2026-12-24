'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { Product } from '@/lib/data';

export default function ProductCardGallery({ product }: { product: Product }) {
  const images = [
    ...(product.image_url ? [{ url: product.image_url, alt: product.title }] : []),
    ...[...(product.product_images ?? [])].sort((a,b) => a.sort_order - b.sort_order).map(image => ({ url: image.url, alt: image.alt_text || product.title })),
  ].filter((image,index,all) => all.findIndex(other => other.url === image.url) === index);
  const [selected, setSelected] = useState(0);
  const active = images[selected] ?? images[0];
  return <div className="product-card-gallery">
    <Link href={'/shop/' + product.slug} className="product-card-image-link" aria-label={'View ' + product.title}>
      <div className="flow-product-image">{active ? <Image src={active.url} alt={active.alt} width={600} height={750} sizes="(max-width:600px) 50vw, (max-width:1024px) 33vw, 25vw" loading="lazy"/> : <span className="product-placeholder" aria-hidden="true">✺</span>}</div>
    </Link>
    {images.length > 1 && <div className="product-image-dots" role="group" aria-label="Artwork images">{images.map((image,index) => <button key={image.url} type="button" aria-label={'View image ' + (index+1) + ' of ' + images.length} aria-pressed={selected===index} onClick={()=>setSelected(index)}><span/></button>)}</div>}
  </div>;
}
