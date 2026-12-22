import Link from 'next/link';
import { requireAdminDb, isAdmin } from '@/lib/supabase-server';
import { saveMaterial, saveOrderCost } from './actions';
const currentTime = () => Date.now();
const money = (value: number) => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(value);
export default async function StudioPlanning() {
  const db = await requireAdminDb();
  const canWrite = await isAdmin();
  const [orders, costs, materials, commissions] = await Promise.all([
    db.from('orders').select('id,user_id,status,payment_status,total,created_at,promotion_code').order('created_at',{ascending:false}).limit(1000),
    db.from('studio_order_costs').select('*'), db.from('studio_materials').select('*').order('name'),
    db.from('custom_orders').select('id,customer_name,production_status,delivery_date').not('production_status','in','(delivered,cancelled,refunded)').order('delivery_date',{ascending:true}).limit(100)
  ]);
  const paid = (orders.data ?? []).filter(o => o.payment_status==='paid' && o.status!=='cancelled');
  const costMap = new Map((costs.data ?? []).map(row=>[row.order_id,Number(row.materials)+Number(row.labour)+Number(row.shipping)+Number(row.other)]));
  const known = paid.filter(o=>costMap.has(o.id));
  const revenue = known.reduce((sum,o)=>sum+Number(o.total),0);
  const profit = known.reduce((sum,o)=>sum+Number(o.total)-costMap.get(o.id)!,0);
  const customers = new Map<string,{count:number,total:number}>();
  const campaigns = new Map<string,{count:number,total:number}>();
  for(const order of paid){
    const customer = customers.get(order.user_id) ?? {count:0,total:0}; customer.count++; customer.total+=Number(order.total); customers.set(order.user_id,customer);
    if(order.promotion_code){const campaign=campaigns.get(order.promotion_code)??{count:0,total:0}; campaign.count++;campaign.total+=Number(order.total);campaigns.set(order.promotion_code,campaign);}
  }
  const cutoff=currentTime()-30*86400000;
  const recent=paid.filter(o=>new Date(o.created_at).getTime()>=cutoff).reduce((sum,o)=>sum+Number(o.total),0);
  return <div className="admin-feature-page"><h1>Studio planning</h1><p>Financial estimates use paid orders and recorded costs. Latest 1,000 orders.</p>{[orders,costs,materials,commissions].some(r=>r.error)&&<p role="alert">Some studio data could not be loaded.</p>}
    <section className="admin-feature-stats"><article><span>Recorded-cost profit</span><strong>{money(profit)}</strong><small>{known.length} of {paid.length} paid orders costed</small></article><article><span>Recorded margin</span><strong>{revenue?`${(profit/revenue*100).toFixed(1)}%`:'—'}</strong></article><article><span>Average customer spend</span><strong>{money(customers.size?[...customers.values()].reduce((s,c)=>s+c.total,0)/customers.size:0)}</strong></article><article><span>30-day run-rate forecast</span><strong>{money(recent)}</strong><small>Based on prior 30 days; excludes future assumptions</small></article></section>
    <section className="panel"><h2>Production workload</h2>{commissions.data?.length?<ul>{commissions.data.map(o=><li key={o.id}><Link href={'/admin/custom-orders/'+o.id}>{o.customer_name} · {o.delivery_date||'Unscheduled'}</Link> · {o.production_status.replaceAll('_',' ')}</li>)}</ul>:<p>No scheduled commissions.</p>}</section>
    <section className="panel"><h2>Raw materials</h2>{materials.data?.map(m=><div key={m.id}><p><strong>{m.name}</strong> · {m.quantity} {m.unit} · {Number(m.quantity)<=Number(m.reorder_level)?'Reorder needed':'In stock'}</p>{canWrite&&<form action={saveMaterial} className="form-grid"><input type="hidden" name="id" value={m.id}/><label className="field">Name<input name="name" defaultValue={m.name} required/></label><label className="field">Unit<input name="unit" defaultValue={m.unit} required/></label>{['quantity','reorder_level','unit_cost'].map(k=><label key={k} className="field">{k.replaceAll('_',' ')}<input name={k} type="number" min="0" step="0.01" defaultValue={m[k]} required/></label>)}<button className="button outline">Save material</button></form>}</div>)}{canWrite&&<form action={saveMaterial} className="form-grid"><label className="field">New material<input name="name" required maxLength={120}/></label><label className="field">Unit<input name="unit" required maxLength={30}/></label>{['quantity','reorder_level','unit_cost'].map(k=><label key={k} className="field">{k.replaceAll('_',' ')}<input name={k} type="number" min="0" step="0.01" defaultValue="0" required/></label>)}<button className="button primary">Add material</button></form>}</section>
    <section className="panel"><h2>Order costs</h2>{canWrite&&<form action={saveOrderCost} className="form-grid"><label className="field">Order<select name="order_id" required><option value="">Select order</option>{(orders.data??[]).slice(0,100).map(o=><option value={o.id} key={o.id}>#{o.id.slice(0,8)} · {money(Number(o.total))}</option>)}</select></label>{['materials','labour','shipping','other'].map(k=><label key={k} className="field">{k} (₹)<input name={k} type="number" min="0" step="0.01" required defaultValue="0"/></label>)}<button className="button primary">Save costs</button></form>}<ul>{[...costMap].map(([id,cost])=><li key={id}><Link href={'/admin/orders/'+id}>#{id.slice(0,8)}</Link> · {money(cost)}</li>)}</ul></section>
    <section className="panel"><h2>Repeat customers and promotion performance</h2><p>{[...customers.values()].filter(c=>c.count>1).length} customers with multiple paid orders.</p>{[...campaigns].map(([code,c])=><p key={code}>{code} · {c.count} paid orders · {money(c.total)}</p>)}<Link href="/admin/insights">View detailed customer insights</Link></section>
  </div>;
}

