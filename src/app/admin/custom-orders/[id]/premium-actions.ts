'use server';
import { redirect } from 'next/navigation';
import { deliverAdminEmail } from '@/lib/admin-email';
import {revalidatePath} from 'next/cache';import {isAdmin,serverDb} from '@/lib/supabase-server';
export async function sendCustomQuote(form:FormData){if(!await isAdmin())throw new Error('Unauthorized');const customOrderId=String(form.get('id')||''),amount=Number(form.get('amount')),advanceAmount=Number(form.get('advance_amount')||0),estimatedCompletionDate=String(form.get('estimated_completion_date')||'')||null,notes=String(form.get('terms')||'').trim();
  const framing = String(form.get('framing') || '').trim();
  const delivery = String(form.get('delivery') || '').trim();
  const revisions = String(form.get('revisions') || '').trim();
  const breakdown = [framing && 'Framing: ' + framing, delivery && 'Delivery: ' + delivery, revisions && 'Included revisions: ' + revisions].filter(Boolean);
  const template = String(form.get('scope_template') || '');
  const scopes: Record<string, string> = {
    portrait: 'Scope: A hand-painted portrait based on the approved reference photo.',
    pet: 'Scope: A hand-painted pet portrait based on the approved reference photo.',
    wedding: 'Scope: A personalised keepsake based on the agreed names, date and design.',
  };
  const terms = [...new Set([scopes[template], ...breakdown, ...notes.split('\n')].filter(Boolean))].join('\n');
  if(!/^[0-9a-f-]{36}$/.test(customOrderId)||!Number.isFinite(amount)||amount<=0||!Number.isFinite(advanceAmount)||advanceAmount<0||advanceAmount>amount||terms.length>3000)throw new Error('Check the quote details.');const db=await serverDb();if(!db)throw new Error('Database unavailable');const { data: order, error: lookupError } = await db.from('custom_orders').select('gift_product_id').eq('id', customOrderId).single();
  if (lookupError || !order || order.gift_product_id) throw new Error('Quotes are only available for custom artwork requests.');
  const{data: savedQuote,error}=await db.from('custom_order_quotes').upsert({custom_order_id:customOrderId,customer_responded_at:null,amount,advance_amount:advanceAmount,estimated_completion_date:estimatedCompletionDate,terms,expires_on:String(form.get('expires_on')||'')||null,status:'sent',updated_at:new Date().toISOString()},{onConflict:'custom_order_id'}).select('id').single();if(error)throw new Error(error.message);if(savedQuote) await db.from('custom_quote_renewals').delete().eq('quote_id',savedQuote.id);const {error: requestError} = await db.from('custom_orders').update({estimated_price:amount}).eq('id',customOrderId);if(requestError)throw new Error('The quote was saved, but the request summary could not be updated.');revalidatePath(`/admin/custom-orders/${customOrderId}`);revalidatePath('/account/custom-orders');
  const sent = await deliverAdminEmail({ request_id: customOrderId, event: 'Your custom artwork quote', message: 'Your quote is ready. Total: ₹' + amount.toLocaleString('en-IN') + '. Advance: ₹' + advanceAmount.toLocaleString('en-IN') + (estimatedCompletionDate ? '. Estimated completion: ' + estimatedCompletionDate : '') + (terms ? '\n\n' + terms : '') });
  redirect('/admin/custom-orders/' + customOrderId + '?email=' + (sent ? 'sent' : 'failed'));
}
export async function sendArtworkPreview(form:FormData){if(!await isAdmin())throw new Error('Unauthorized');const customOrderId=String(form.get('id')||''),imageUrl=String(form.get('image_url')||'').trim(),caption=String(form.get('caption')||'').trim();if(!/^[0-9a-f-]{36}$/.test(customOrderId)||!/^https?:\/\//.test(imageUrl)||caption.length>1000)throw new Error('Check the preview URL and caption.');const db=await serverDb();if(!db)throw new Error('Database unavailable');const{count}=await db.from('custom_order_previews').select('id',{count:'exact',head:true}).eq('custom_order_id',customOrderId);const{error}=await db.from('custom_order_previews').insert({custom_order_id:customOrderId,image_url:imageUrl,caption,revision_number:(count||0)+1,status:'awaiting_approval'});if(error)throw new Error(error.message);await db.from('custom_orders').update({production_status:'preview_ready'}).eq('id',customOrderId);revalidatePath(`/admin/custom-orders/${customOrderId}`);revalidatePath('/account/custom-orders');
  const sent = await deliverAdminEmail({ request_id: customOrderId, event: 'Your artwork preview is ready', message: 'The studio has shared a new preview for your approval.' });
  redirect('/admin/custom-orders/' + customOrderId + '?email=' + (sent ? 'sent' : 'failed'));
}
