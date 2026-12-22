import { serverDb } from '@/lib/supabase-server';
import { respondToGiftProof, saveGiftFulfillment } from '@/app/gift-fulfillment-actions';

const proofLabels: Record<string, string> = {
  pending: 'The studio is preparing your proof.',
  review: 'Proof ready for your review.',
  approved: 'Proof approved.',
  changes_requested: 'Changes requested.',
};

export default async function GiftFulfillment({ itemId, orderId, admin = false, canEdit = false, closed = false, status }: {
  itemId: string; orderId: string; admin?: boolean; canEdit?: boolean; closed?: boolean; status?: string;
}) {
  const db = await serverDb();
  if (!db) return null;
  const { data: entry, error } = await db.from('gift_fulfillment').select('*').eq('order_item_id', itemId).maybeSingle();
  if (error) return <p role="status">Gift progress is temporarily unavailable.</p>;
  const state = entry?.proof_state ?? 'pending';
  const proof = entry?.proof_path
    ? (await db.storage.from('gift-proofs').createSignedUrl(entry.proof_path, 300)).data?.signedUrl
    : undefined;

  return <div className="panel gift-fulfillment">
    <h3>{admin ? 'Gift fulfillment checklist' : 'Personalized gift progress'}</h3>
    <p>{proofLabels[state]}</p>
    {!admin && status !== 'cancelled' && <ol className="gift-progress-timeline">
      {[
        ['Proof approval', state === 'approved'],
        ['Preparation', state === 'approved' && !!entry?.photo_checked && !!entry?.size_checked],
        ['Packing', !!entry?.packed],
        ['Shipped', ['shipped','delivered'].includes(status ?? '')],
        ['Delivered', status === 'delivered'],
      ].map(([label, complete]) => <li key={String(label)} data-complete={complete}><span aria-hidden="true">{complete ? '✓' : '○'}</span>{label}</li>)}
    </ol>}
    {entry?.customer_note && <p>Customer note: {entry.customer_note}</p>}
    {proof && <a href={proof} target="_blank" rel="noreferrer">Open design proof</a>}
    {entry?.dispatch_due && <p>Target dispatch: {entry.dispatch_due}</p>}
    {entry?.packed && <p>Packed for dispatch.</p>}
    {admin && canEdit && !closed && <form action={saveGiftFulfillment.bind(null, orderId, itemId)}>
      <label><input type="checkbox" name="photo_checked" defaultChecked={entry?.photo_checked} /> Photo quality checked</label>
      <label><input type="checkbox" name="size_checked" defaultChecked={entry?.size_checked} /> Size verified</label>
      <label><input type="checkbox" name="packed" defaultChecked={entry?.packed} disabled={state !== 'approved'} /> Packed</label>
      <label className="field">Target dispatch<input type="date" name="dispatch_due" defaultValue={entry?.dispatch_due ?? ''} /></label>
      <label className="field">Send a proof (optional, up to 4 MB)<input type="file" name="proof" accept="image/jpeg,image/png,image/webp" /></label>
      <button className="button primary">Save checklist</button>
    </form>}
    {!admin && !closed && state === 'review' && proof && entry?.proof_path && <form action={respondToGiftProof.bind(null, itemId, entry.proof_path)}>
      <label className="field">What should the studio change?<textarea name="note" maxLength={500} rows={2} /></label>
      <button className="button primary" name="decision" value="approve">Approve proof</button>
      <button className="button outline" name="decision" value="revise">Request changes</button>
    </form>}
  </div>;
}
