import AdminListingIdentity from '@/components/admin-listing-identity';
import AdminCatalogueImage from '@/components/admin-catalogue-image';
import AdminProductSizes from '@/components/admin-product-sizes';
import { findStorefrontCategory } from '@/lib/custom-gift-types';
import { isAdmin, requireAdminDb } from '@/lib/supabase-server';
import { saveProduct } from './product-action';
import Link from 'next/link';
import AdminSubmitButton from '@/components/admin-submit-button';

const isListingCategory = (slug: string) => slug !== 'custom-paintings' && !!findStorefrontCategory(slug);

export default async function Products() {
  const db = await requireAdminDb();
  const canWrite=await isAdmin();
  const [{ data: items, error }, { data: categories }] = await Promise.all([
    db.from('products').select('id,title,slug,price,original_price,available,published,archived').order('created_at', { ascending: false }),
    db.from('categories').select('id,name,slug').order('name'),
  ]);
  return <>
    <h1>Paintings</h1>
    {error && <p className="error">Unable to load paintings.</p>}
    {canWrite&&<div className="panel"><h2>Add artwork or a gift design</h2><p className="muted">Start with one clear artwork photo. Enter 0 when the price is not confirmed; the shop will say “Price on request.” Set a positive fixed price and add a design photo before publishing a custom gift. You can edit every listing after saving it.</p>
      <form action={saveProduct} className="form-grid">
        <AdminListingIdentity />
        <label className="field">Price (INR; 0 = on request)<input name="price" type="number" min="0" step="0.01" required /></label>
        <label className="field">Discount percentage<input name="discount_percent" type="number" min="0" max="95" step="1" defaultValue="0" /><small>Enter 0 for no discount. Checkout uses the reduced price.</small></label>
        <label className="field">Category<select name="category_id"><option value="">No category</option>{categories?.filter(c => isListingCategory(c.slug)).map(c => <option key={c.id} value={c.id}>{findStorefrontCategory(c.slug)?.label ?? 'Existing category'}</option>)}</select></label>
        <label className="field">Medium and materials<input name="medium" placeholder="Acrylic on canvas" /></label>
        <label className="field">Dimensions<input name="dimensions" placeholder="40 × 50 cm, unframed" /></label>
        <AdminProductSizes />
        <label className="field">Gift preparation days<input name="gift_preparation_days" type="number" min="0" max="90" step="1" /><small>Count from approval of the proof. Leave blank if timing varies.</small></label>
        <label className="field full">Artwork story and maker’s note<textarea name="description" rows={5} placeholder="What inspired this piece? Describe its colours, texture, and the feeling it brings to a space." /></label>
        <div className="full"><AdminCatalogueImage name="image_url" label="Main listing image" /></div>
        {(['Detail view', 'Framed view', 'In a room for scale'] as const).map((label, index) => <div className="admin-gallery-pair" key={label}>
          <AdminCatalogueImage name={`gallery_url_${index + 1}`} label={`${label} image`} />
          <label className="field">Image description<input name={`gallery_alt_${index + 1}`} maxLength={180} placeholder={`Describe the ${label.toLowerCase()}`} /></label>
        </div>)}
        <label className="field">Availability<select name="available"><option value="true">Available</option><option value="false">Sold</option></select></label>
        <label><input type="checkbox" name="published" /> Publish</label>
        <label><input type="checkbox" name="featured" /> Featured</label>
        <AdminSubmitButton>Save painting</AdminSubmitButton>
      </form>
    </div>}
    <div className="panel"><h2>Catalogue</h2><div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Painting catalogue"><table className="table"><thead><tr><th>Painting</th><th>Price</th><th>Availability</th><th>Visibility</th><th>Manage</th></tr></thead><tbody>{items?.map(p => <tr key={p.id}><td>{p.title}</td><td>{Number(p.price) === 0 ? 'On request' : <>{p.original_price&&<><s>₹{Number(p.original_price).toLocaleString('en-IN')}</s><br/></>}₹{Number(p.price).toLocaleString('en-IN')}</>}</td><td>{Number(p.price) === 0 ? 'Confirm with studio' : p.available ? 'Available' : 'Sold'}</td><td>{p.archived ? 'Archived' : p.published ? 'Published' : 'Draft'}</td><td><Link href={`/admin/products/${p.id}`}>{canWrite?'Edit painting':'View painting'}</Link></td></tr>)}</tbody></table></div></div>
  </>;
}
