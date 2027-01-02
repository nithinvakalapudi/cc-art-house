import AdminListingDraft from '../admin-listing-draft';
import AdminListingReview from '../admin-listing-review';
import AdminArtworkDetails from "../admin-artwork-details";
import AdminListingIdentity from '@/components/admin-listing-identity';
import AdminCatalogueImage from '@/components/admin-catalogue-image';
import AdminProductSizes from '@/components/admin-product-sizes';
import { findStorefrontCategory } from '@/lib/custom-gift-types';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isAdmin, requireAdminDb } from '@/lib/supabase-server';
import { updateProduct } from '../product-action';
import AdminSubmitButton from '@/components/admin-submit-button';

const isListingCategory = (slug: string) => slug !== 'custom-paintings' && !!findStorefrontCategory(slug);

export default async function EditPainting({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { id } = await params;
  const { saved } = await searchParams;
  const db = await requireAdminDb();
  const canWrite=await isAdmin();
  const [{ data: painting }, { data: categories }, { data: images }] = await Promise.all([
    db.from('products').select('*').eq('id', id).single(),
    db.from('categories').select('id,name,slug').order('name'),
    db.from('product_images').select('id,url,alt_text,sort_order').eq('product_id', id).order('sort_order'),
  ]);
  if (!painting) notFound();
  if(!canWrite)return <><p><Link href="/admin/products">← All paintings</Link></p><h1>{painting.title}</h1><p className="muted">Read access · editing is disabled for this account.</p><div className="panel">{painting.image_url&&<Image width={800} height={800} src={painting.image_url} alt={painting.title} className="admin-product-preview"/>}<p><b>Price:</b> ₹{Number(painting.price).toLocaleString('en-IN')}{painting.original_price?` (original ₹${Number(painting.original_price).toLocaleString('en-IN')})`:''}</p><p><b>Availability:</b> {painting.available?'Available':'Sold'}</p><p><b>Visibility:</b> {painting.archived?'Archived':painting.published?'Published':'Draft'}</p><p><b>Medium:</b> {painting.medium||'—'}</p><p><b>Dimensions:</b> {painting.dimensions||'—'}</p><p>{painting.description||'No description.'}</p>{painting.published&&<Link href={`/shop/${painting.slug}`}>View in shop ↗</Link>}</div></>;
  const action = updateProduct.bind(null, id);
  return <>
    <p><Link href="/admin/products">← All paintings</Link></p>
    <h1>Edit {painting.title}</h1>
    {saved === '1' && <p className="form-feedback success" role="status">Painting saved. Published changes are now visible in the shop.</p>}
    <p className="muted">Changes to a published painting appear in the shop. Use price 0 for “Price on request.”</p>
    <div className="panel">
      {painting.image_url && <Image width={800} height={800} src={painting.image_url} alt={painting.title} className="admin-product-preview" />}
      <form action={action} className="form-grid">
        <AdminListingIdentity initialTitle={painting.title} initialSlug={painting.slug} />
        <label className="field">Original price (INR; 0 = on request)<input name="price" type="number" min="0" step="0.01" defaultValue={painting.original_price || painting.price} required /></label>
        <label className="field">Discount percentage<input name="discount_percent" type="number" min="0" max="95" step="1" defaultValue={painting.original_price ? Math.round((1 - Number(painting.price) / Number(painting.original_price)) * 100) : 0} /><small>Enter 0 to remove the offer.</small></label>
        <label className="field">Category<select name="category_id" defaultValue={painting.category_id || ''}><option value="">No category</option>{categories?.filter(c => isListingCategory(c.slug) || c.id === painting.category_id).map(c => <option key={c.id} value={c.id}>{findStorefrontCategory(c.slug)?.label ?? 'Existing category'}</option>)}</select></label>
        <label className="field">Medium and materials<input name="medium" defaultValue={painting.medium || ''} placeholder="Add only when confirmed" /></label>
        <label className="field">Dimensions<input name="dimensions" defaultValue={painting.dimensions || ''} placeholder="Add only when confirmed" /></label>
        <label className="field">Framing<input name="framing_details" maxLength={160} defaultValue={painting.framing_details ?? ''} placeholder="e.g. Frame included" /></label>
        <label className="field">Dispatch estimate<input name="dispatch_details" maxLength={160} defaultValue={painting.dispatch_details ?? ''} placeholder="e.g. Dispatches in 3–5 business days" /><small>Enter the time until the studio sends the item.</small></label>
        <AdminProductSizes sizes={painting.personalization_sizes} prices={painting.personalization_original_prices} />
        <label className="field">Gift preparation days<input name="gift_preparation_days" type="number" min="0" max="90" step="1" defaultValue={painting.gift_preparation_days ?? ""} /><small>Count from approval of the proof. Leave blank if timing varies.</small></label>
        <label className="field full">Artwork story and maker’s note<textarea name="description" rows={5} defaultValue={painting.description || ''} /></label>
        <AdminArtworkDetails painting={painting} />
        <div className="full"><AdminCatalogueImage name="image_url" label="Main listing image" initialUrl={painting.image_url || ''} /></div>
        <AdminListingDraft />
        {(['Detail view', 'Framed view', 'In a room for scale'] as const).map((label, index) => {
          const image = images?.find(item => item.sort_order === index + 1);
          return <div className="admin-gallery-pair" key={label}><AdminCatalogueImage name={`gallery_url_${index + 1}`} label={`${label} image`} initialUrl={image?.url || ''} /><label className="field">Image description<input name={`gallery_alt_${index + 1}`} defaultValue={image?.alt_text || ''} maxLength={180} /></label></div>;
        })}
        <label className="field">Availability<select name="available" defaultValue={painting.available ? 'true' : 'false'}><option value="true">Available</option><option value="false">Sold</option></select></label>
        <label><input type="checkbox" name="published" defaultChecked={painting.published} /> Publish in shop</label>
        <label><input type="checkbox" name="featured" defaultChecked={painting.featured} /> Featured</label>
        <label><input type="checkbox" name="archived" defaultChecked={painting.archived} /> Archive</label>
        <AdminListingReview categories={categories ?? []} shopHref={painting.published && !painting.archived ? `/shop/${painting.slug}` : undefined} />
        <AdminSubmitButton>Save changes</AdminSubmitButton>
      </form>
    </div>
    {painting.published && <p><Link href={`/shop/${painting.slug}`}>View painting in shop ↗</Link></p>}
  </>;
}
