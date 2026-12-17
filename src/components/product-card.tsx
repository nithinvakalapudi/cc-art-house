import { AddToCartButton } from './cart-store';
import { WishlistButton } from './wishlist';
import Link from 'next/link';
import {ArrowUpRight} from 'lucide-react';
import {Card} from '@flowstack-ui/brick/card';
import {HStack} from '@flowstack-ui/brick/stack';
import {ImageContent,ImageFallback,ImageRoot} from '@flowstack-ui/brick/image';
import { discountPercent, priceLabel, type Product } from '@/lib/data';

export default function ProductCard({product, shop = false, review, gift}:{product:Product; shop?:boolean; gift?:string; review?:{ rating:number; count:number }}){
  const discount=discountPercent(product);
  return <Card.Root className="flow-product-card" size="sm">
    <Link href={`/shop/${product.slug}`} className="product-card-image-link" aria-label={`View ${product.title}`}>
      <ImageRoot src={product.image_url||undefined} ratio={0.84} fit="cover" className="flow-product-image">
        {product.image_url&&<ImageContent alt={product.title} width={600} height={720} loading="lazy" sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"/>}
        <ImageFallback><span className="product-placeholder" aria-hidden="true">✺</span></ImageFallback>
      </ImageRoot>
    </Link>
    <Card.Header><HStack gap={2} justify="between" align="start"><Card.Title as="h3"><Link href={`/shop/${product.slug}`}>{product.title}</Link></Card.Title><ArrowUpRight size={18} aria-hidden="true"/></HStack><Card.Description>{product.medium||(gift ? 'Personalized gift' : 'Original artwork')} · {Number(product.price) === 0 ? 'Ask about availability' : product.available ? (gift ? 'Made to order' : 'One available') : 'Sold'}</Card.Description></Card.Header>
    <Card.Content>{shop && product.dimensions && <p className="shop-card-detail">{product.dimensions}</p>}{shop && review && <Link className="shop-card-detail" href={`/shop/${product.slug}#artwork-reviews`}>★ {review.rating.toFixed(1)} · {review.count} {review.count === 1 ? "review" : "reviews"}</Link>}<div className="product-price-stack">{discount>0&&<span className="product-original-price" aria-label={`Original price ${priceLabel(product.original_price!)}`}>{priceLabel(product.original_price!)}</span>}<span className="flow-product-price">{priceLabel(product.price)}</span>{discount>0&&<span className="product-discount-badge">{discount}% OFF</span>}</div><WishlistButton id={product.id}/>
      {shop && <div className="shop-card-actions">
        {gift ? <Link className="button outline" href={`/shop/${product.slug}`}>View design</Link> : !product.available
          ? <Link className="button outline" href="/custom-art">Commission similar artwork</Link>
          : Number(product.price) > 0
            ? <AddToCartButton className="button primary" item={{id:product.id,slug:product.slug,title:product.title,price:Number(product.price),image_url:product.image_url}} />
            : <Link className="button outline" href="/contact">Enquire about this artwork</Link>}
      </div>}
    </Card.Content>
  </Card.Root>;
}
