'use server';

import { hasSupportedImageSignature } from '@/lib/image-signature';
import { revalidatePath } from 'next/cache';
import { isAdmin, serverDb } from '@/lib/supabase-server';

export async function saveGiftFulfillment(orderId: string, itemId: string, form: FormData) {
  if (!await isAdmin()) throw new Error('Studio write access is required.');
  const db = await serverDb();
  if (!db) throw new Error('Store unavailable.');
  const { data: order } = await db.from('orders').select('status').eq('id', orderId).single();
  const { data: item } = await db.from('order_items').select('personalization_photo').eq('order_id', orderId).eq('id', itemId).single();
  if (!order || ['cancelled','delivered','shipped'].includes(order.status) || !item?.personalization_photo) throw new Error('Gift order unavailable.');
  const photo = form.get('proof');
  const update = {
    order_item_id: itemId,
    photo_checked: form.has('photo_checked'),
    size_checked: form.has('size_checked'),
    packed: form.has('packed'),
    dispatch_due: String(form.get('dispatch_due') || '') || null,
  };

  if (photo instanceof File && photo.size) {
    const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[photo.type];
    if (!ext || photo.size > 4_000_000 || !await hasSupportedImageSignature(photo)) throw new Error('Use a JPG, PNG, or WebP proof up to 4 MB.');
    const path = itemId + '/' + crypto.randomUUID() + '.' + ext;
    const { error } = await db.storage.from('gift-proofs').upload(path, photo, { contentType: photo.type });
    if (error) throw new Error('Could not upload the proof.');
    const result = await db.from('gift_fulfillment').upsert({ ...update, packed: false, proof_path: path, proof_state: 'review', customer_note: '' });
    if (result.error) throw new Error('Could not send the proof for approval.');
  } else {
    const saved = await db.from('gift_fulfillment').update(update).eq('order_item_id', itemId).select('order_item_id').maybeSingle();
    const { error } = saved.error || saved.data ? saved : await db.from('gift_fulfillment').insert(update);
    if (error) throw new Error('Save the size and photo checks and get customer approval before marking the gift packed.');
  }
  revalidatePath('/admin/orders/' + orderId);
  revalidatePath('/account/orders');
}

export async function respondToGiftProof(itemId: string, path: string, form: FormData) {
  const db = await serverDb();
  if (!db) throw new Error('Store unavailable.');
  const result = await db.rpc('respond_to_gift_proof', {
    p_item: itemId, p_path: path, p_approve: form.get('decision') === 'approve', p_note: String(form.get('note') ?? '').trim(),
  });
  if (result.error || !result.data) throw new Error('This proof is no longer awaiting your approval, or your revision note is missing.');
  revalidatePath('/account/orders');
}
