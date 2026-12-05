import { permanentRedirect } from 'next/navigation';

export default function CheckoutAlias() {
  permanentRedirect('/cart/checkout');
}
