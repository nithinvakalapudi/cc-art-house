import { CheckCircle2, Clock3, CircleMinus } from 'lucide-react';

export default function ProductAvailabilityBadge({ available, stock, madeToOrder, onRequest }: {
  available: boolean;
  stock?: number | null;
  madeToOrder?: boolean;
  onRequest?: boolean;
}) {
  const status = !available ? 'sold' : onRequest || madeToOrder ? 'order' : stock === 1 ? 'last' : 'available';
  const Icon = status === 'sold' ? CircleMinus : status === 'order' ? Clock3 : CheckCircle2;
  const label = status === 'sold' ? 'Sold out' : onRequest ? 'Ask the studio'
    : madeToOrder ? 'Made to order' : status === 'last' ? 'One available' : stock ? `${stock} available` : 'Available';

  return <span className="product-availability" data-status={status}><Icon size={14} aria-hidden="true"/>{label}</span>;
}
