import GuestDeliveryQuote from '@/components/guest-delivery-quote';
import { CartContents } from '@/components/cart-store';
import { getCatalogue } from '@/lib/data';

export default async function Cart() {
  const { products } = await getCatalogue();
  const catalogue = products.map(({ id, price, original_price, available, stock_quantity, medium }) =>
    ({ id, price, original_price, available, stock_quantity, medium }));
  return <div className="cart-boutique">
    <div className="content cart-content">
      <CartContents catalogue={catalogue} delivery={<GuestDeliveryQuote />} />
    </div>
  </div>;
}
