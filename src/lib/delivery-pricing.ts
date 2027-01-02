// Enable the new threshold only after the matching checkout migration is applied.
const lowerThresholdEnabled = process.env.NEXT_PUBLIC_FREE_DELIVERY_ABOVE_1000 === 'true';

export const freeDeliveryMessage = lowerThresholdEnabled
  ? 'Free delivery on orders above ₹1,000 in supported PIN codes.'
  : 'Free delivery on orders of ₹2,000 or more in supported PIN codes.';

export function deliveryPrice(subtotal: number, zoneFee: number): number {
  const paise = Math.round(subtotal * 100);
  return (lowerThresholdEnabled ? paise > 100000 : paise >= 200000) ? 0 : zoneFee;
}
