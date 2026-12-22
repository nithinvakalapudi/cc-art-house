'use client';
import Image from 'next/image';
import {useState} from 'react';import {createBrowserClient} from '@supabase/ssr';import {useRouter} from 'next/navigation';
const db=createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
type Quote={id:string;amount:number;advance_amount:number;estimated_completion_date:string|null;expires_on?:string|null;terms:string;status:string}|null;
type Preview={id:string;image_url:string;caption:string;revision_number:number;status:string;customer_note:string}|null;
export default function CustomRequestActions({orderId,quote,preview,expired,renewalRequested,canUpload}:{orderId:string;quote:Quote;preview:Preview;expired:boolean;renewalRequested:boolean;canUpload:boolean}){
 const[message,setMessage]=useState('');const[busy,setBusy]=useState(false);const router=useRouter();
 async function requestRenewal(){
   setBusy(true);
   const { data, error } = await db.rpc('request_custom_quote_renewal', { p_request: orderId });
   setBusy(false);
   setMessage(!error && data ? 'The studio has your request for a new quote.' : 'Could not request a new quote. Refresh and try again.');
   router.refresh();
 }
 async function uploadReferences(event: React.FormEvent<HTMLFormElement>){
   event.preventDefault();
   const form = event.currentTarget;
   const body = new FormData(form);
   body.set('request_id', orderId);
   setBusy(true);
   try {
     const response = await fetch('/api/custom-orders', { method: 'POST', body });
     const result = await response.json();
     setMessage(response.ok ? 'Reference photos saved to this request.' : result.error || 'Could not upload the references.');
     if (response.ok) form.reset();
   } catch {
     setMessage('Could not upload the references. Check your connection and try again.');
   } finally {
     setBusy(false);
   }
 }
 async function respondQuote(status:'accepted'|'declined'){if(!quote)return;setBusy(true);const{data,error}=await db.from('custom_order_quotes').update({status,customer_responded_at:new Date().toISOString()}).eq('id',quote.id).eq('custom_order_id',orderId).eq('status','sent').select('id').maybeSingle();setBusy(false);setMessage(error||!data?'Could not save your response.':status==='accepted'?'Quote accepted. The studio will contact you about the advance payment.':'Quote declined. The studio will contact you to discuss changes.');router.refresh()}
 async function savePreview(status:'approved'|'changes_requested',note=''){if(!preview)return;setBusy(true);const{data,error}=await db.from('custom_order_previews').update({status,customer_note:note,responded_at:new Date().toISOString()}).eq('id',preview.id).eq('custom_order_id',orderId).eq('status','awaiting_approval').select('id').maybeSingle();setBusy(false);setMessage(error||!data?'Could not save your preview response.':status==='approved'?'Preview approved. The artist can continue.':'Your requested changes were sent to the artist.');router.refresh()}
 async function requestRevision(event:React.FormEvent<HTMLFormElement>){event.preventDefault();await savePreview('changes_requested',String(new FormData(event.currentTarget).get('note')||'').trim())}
 return <div className="custom-customer-actions">{quote&&<section className="quote-card"><span className="craft-eyebrow">PERSONAL QUOTE</span><h3>₹{Number(quote.amount).toLocaleString('en-IN')}</h3><p>Advance: ₹{Number(quote.advance_amount).toLocaleString('en-IN')}{quote.estimated_completion_date?` · Estimated completion ${new Date(quote.estimated_completion_date).toLocaleDateString('en-IN')}`:''}</p><p>Balance after advance: ₹{(Number(quote.amount)-Number(quote.advance_amount)).toLocaleString('en-IN')}</p>{quote.expires_on&&<p>Quote expires {quote.expires_on}</p>}{quote.terms&&<p className="commission-quote-terms">{quote.terms}</p>}<strong>Status: {expired ? 'Expired' : quote.status}</strong>{expired && (renewalRequested ? <p>New quote requested.</p> : <button type="button" className="button outline" disabled={busy} onClick={requestRenewal}>Request a new quote</button>)}{quote.status==='sent'&&!expired&&<div><button className="button primary" disabled={busy} onClick={()=>respondQuote('accepted')}>Accept quote</button><button className="button outline" disabled={busy} onClick={()=>respondQuote('declined')}>Request changes</button></div>}</section>}{preview&&<section className="preview-approval"><span className="craft-eyebrow">ARTIST PREVIEW · REVISION {preview.revision_number}</span><Image width={800} height={800} src={preview.image_url} alt={preview.caption||'Artwork preview from the artist'}/>{preview.caption&&<p>{preview.caption}</p>}<strong>Status: {preview.status.replaceAll('_',' ')}</strong>{preview.status==='awaiting_approval'&&<form onSubmit={requestRevision}><label className="field">Revision note (optional)<textarea name="note" maxLength={1500} placeholder="Tell the artist what you would like adjusted"/></label><div><button className="button primary" type="button" disabled={busy} onClick={()=>savePreview('approved')}>Approve preview</button><button className="button outline" disabled={busy}>Request revision</button></div></form>}</section>}{canUpload && <form method="post" action="/api/custom-orders" encType="multipart/form-data" onSubmit={uploadReferences}>
 <input type="hidden" name="request_id" value={orderId} />
 <label className="field">Add or retry reference photos<input type="file" name="references" accept="image/jpeg,image/png,image/webp" multiple required /></label>
 <p>Up to three photos per request, 5 MB each.</p>
 <button className="button outline" disabled={busy}>Upload references</button>
 </form>}{message&&<p role="status" className="success">{message}</p>}</div>;
}
