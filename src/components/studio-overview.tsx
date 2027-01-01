import Link from 'next/link';
import { ArrowRight, BadgePercent, Boxes, ChartNoAxesCombined, ImagePlus, MessageSquareText, PackageCheck, ShoppingBag, Sparkles, UsersRound } from 'lucide-react';

type Order = {id:string;customer_name:string|null;status:string;total:number|string;created_at:string};
type Summary = {
  pending:number|null; low:number|null; live:number|null; messages:number|null;
  total:number|null; orders:Order[]; ordersFailed:boolean;
};
const inr = (value:number|string) => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:0}).format(Number(value));
const orderStatusLabel = (value:string) => value.replaceAll('_',' ');

export default function StudioOverview({pending, low, live, messages, total, orders, ordersFailed}:Summary) {
  const cards = [
    {label:'Awaiting confirmation',value:pending,icon:PackageCheck,href:'/admin/orders'},
    {label:'Low stock',value:low,icon:Boxes,href:'/admin/inventory'},
    {label:'Available products',value:live,icon:ShoppingBag,href:'/admin/products'},
    {label:'Inbox messages',value:messages,icon:MessageSquareText,href:'/admin/messages'}
  ];
  return <div className="admin-dashboard studio-overview">
    <div className="studio-mast">
      <div><span className="studio-caption">CC Art Works</span><h1>Studio overview</h1></div>
      <Link href="/admin/products"><ImagePlus size={18}/> Manage products</Link>
    </div>
    {(ordersFailed || total === null || cards.some(c=>c.value===null)) && <p role="status" className="admin-data-notice">Some figures are unavailable. A dash means the count could not be loaded.</p>}
    <section aria-label="Studio priorities" className="studio-metrics">
      {cards.map(({label,value,icon:Icon,href},index)=><Link key={href} href={href} className={index<2 && value ? 'needs-review' : ''}>
        <div><Icon size={20} aria-hidden="true"/><ArrowRight size={15} aria-hidden="true"/></div>
        <strong>{value?.toLocaleString('en-IN') ?? '—'}</strong><span>{label}</span>
      </Link>)}
    </section>
    <div className="studio-summary"><span>{total===null?'Order history':total.toLocaleString('en-IN')+' orders in total'}</span><Link href="/admin/needs-attention">Review priorities <ArrowRight size={15}/></Link></div>
    <section className="admin-dashboard-grid">
        <div className="admin-card admin-recent-orders">
          <header className="admin-card-heading"><div><span className="admin-eyebrow">WHAT’S HAPPENING</span><h2>Recent orders</h2></div><Link href="/admin/orders">All orders<ArrowRight size={15}/></Link></header>
          {ordersFailed ? <p className="admin-empty-state">Orders could not be loaded right now.</p> : orders?.length ? (
            <div className="admin-recent-list">
              {orders.map((order) => (
                <Link className="admin-recent-order" href={`/admin/orders/${order.id}`} key={order.id}>
                  <span className="admin-order-avatar">{order.customer_name?.trim().charAt(0).toUpperCase() || 'A'}</span>
                  <span className="admin-order-person"><strong>{order.customer_name || 'Customer'}</strong><small>#{order.id.slice(0, 8).toUpperCase()} · {new Date(order.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small></span>
                  <span className="admin-order-right"><strong>{inr(order.total)}</strong><small className={`admin-status-pill ${order.status}`}>{orderStatusLabel(order.status)}</small></span>
                </Link>
              ))}
            </div>
          ) : <p className="admin-empty-state">Your first customer order will appear here. In the meantime, make sure your paintings are ready to browse.</p>}
        </div>

        <aside className="admin-card admin-quick-actions">
          <span className="admin-eyebrow">CATALOGUE & SALES</span>
          <h2>Quick actions</h2>
          <Link href="/admin/products"><span className="admin-quick-icon"><ImagePlus size={17}/></span><span><strong>Manage paintings</strong><small>Photos, prices and discounts</small></span><ArrowRight size={16}/></Link>
          <Link href="/admin/content"><span className="admin-quick-icon"><Sparkles size={17}/></span><span><strong>Edit your storefront</strong><small>Homepage, story and contact details</small></span><ArrowRight size={16}/></Link>
          <Link href="/admin/custom-orders"><span className="admin-quick-icon"><MessageSquareText size={17}/></span><span><strong>Review custom requests</strong><small>Reply with a quote and timeline</small></span><ArrowRight size={16}/></Link>
          <Link href="/admin/inventory"><span className="admin-quick-icon"><Boxes size={17}/></span><span><strong>Check inventory</strong><small>Review low stock and sold artwork</small></span><ArrowRight size={16}/></Link>
          <Link href="/admin/promotions"><span className="admin-quick-icon"><BadgePercent size={17}/></span><span><strong>Create a coupon</strong><small>Set up a customer promotion</small></span><ArrowRight size={16}/></Link>
          <Link href="/admin/analytics"><span className="admin-quick-icon"><ChartNoAxesCombined size={17}/></span><span><strong>View sales</strong><small>Revenue and popular paintings</small></span><ArrowRight size={16}/></Link>
          <Link href="/admin/customers"><span className="admin-quick-icon"><UsersRound size={17}/></span><span><strong>Customer notes</strong><small>Keep follow-ups and preferences</small></span><ArrowRight size={16}/></Link>

        </aside>
      </section>

      <div className="admin-dashboard-footer"><span>Studio tools</span><Link href="/admin/delivery">Delivery rates</Link><Link href="/admin/pricing">Custom art pricing</Link><Link href="/admin/messages">Customer messages</Link></div>
    </div>
  ;
}
