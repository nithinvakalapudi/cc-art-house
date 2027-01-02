import { isMadeToOrderArtwork } from '@/lib/artwork-fulfillment';
import ProductAvailabilityBadge from './product-availability-badge';
import { AddToCartButton } from './cart-store';
import { WishlistButton } from './wishlist';
import Link from 'next/link';
import {ArrowUpRight, Leaf} from 'lucide-react';
import {Card} from '@flowstack-ui/brick/card';
import {HStack} from '@flowstack-ui/brick/stack';
import ProductCardGallery from './product-card-gallery';
import BotanicalLeafDecoration from './botanical-leaf-decoration';
import { discountPercent, priceLabel, type Product } from '@/lib/data';

export default function ProductCard({product, shop = false, review, gift}:{product:Product; shop?:boolean; gift?:string; review?:{ rating:number; count:number }}){
  const title = product.title === product.slug ? product.title.replace(/(^|-)([a-z])/g, (_, separator, letter) => (separator ? " " : "") + letter.toUpperCase()) : product.title;
  const price = Number(product.price);
  const available = product.available && (Boolean(gift) || product.stock_quantity !== 0);
  const discount = price > 0 ? discountPercent(product) : 0;
  return <Card.Root className="flow-product-card" size="sm">
    <ProductCardGallery product={{...product, title}}/>
    <span className="product-handmade-mark"><Leaf size={14} aria-hidden="true"/> Handmade</span>
    <WishlistButton id={product.id} compact/>
    <Card.Header><HStack gap={2} justify="between" align="start"><Card.Title as="h3"><Link href={`/shop/${product.slug}`}>{title}</Link></Card.Title><ArrowUpRight size={18} aria-hidden="true"/></HStack><Card.Description>{product.medium||(gift ? 'Personalized gift' : 'Original artwork')}</Card.Description><ProductAvailabilityBadge available={available} stock={product.stock_quantity} madeToOrder={Boolean(gift) || isMadeToOrderArtwork(product.slug)} onRequest={price === 0}/></Card.Header>
    <Card.Content><BotanicalLeafDecoration className="product-botanical-decoration"/>{shop && product.dimensions && <p className="shop-card-detail">{product.dimensions}</p>}{shop && review && <Link className="shop-card-detail" href={`/shop/${product.slug}#artwork-reviews`}>★ {review.rating.toFixed(1)} · {review.count} {review.count === 1 ? "review" : "reviews"}</Link>}<div className="product-price-stack">{discount>0&&<span className="product-original-price">{priceLabel(product.original_price!)}</span>}<div className="product-current-price"><span className="flow-product-price">{priceLabel(product.price)}</span>{discount>0&&<span className="product-discount-badge">{discount}% OFF</span>}</div></div>
      {shop && <div className="shop-card-actions">
        {!available
          ? <Link className="button outline" href="/custom-art#request">Request Similar Artwork</Link>
          : gift ? <Link className="button outline" href={`/shop/${product.slug}`}>View design</Link> : Number(product.price) > 0
            ? <AddToCartButton className="button primary" item={{id:product.id,slug:product.slug,title,price:Number(product.price),image_url:product.image_url}} />
            : <Link className="button outline" href="/contact">Enquire about this artwork</Link>}
      </div>}
    </Card.Content>
  </Card.Root>;
}
