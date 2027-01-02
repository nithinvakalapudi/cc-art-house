import AdminListingDraft from './admin-listing-draft';
import AdminListingReview from './admin-listing-review';
import { listingChecks } from './listing-checks';
import StudioTable from '@/components/studio-table';
import AdminArtworkDetails from "./admin-artwork-details";
import AdminListingIdentity from '@/components/admin-listing-identity';
import AdminCatalogueImage from '@/components/admin-catalogue-image';
import AdminProductSizes from '@/components/admin-product-sizes';
import { findStorefrontCategory } from '@/lib/custom-gift-types';
import { isAdmin, requireAdminDb } from '@/lib/supabase-server';
import { saveProduct } from './product-action';
import Link from 'next/link';
import AdminSubmitButton from '@/components/admin-submit-button';

const isListingCategory = (slug: string) => slug !== 'custom-paintings' && !!findStorefrontCategory(slug);

export default async function Products({ searchParams }: { searchParams: Promise<{ attention?: string }> }) {
  const attentionOnly = (await searchParams).attention === '1';
  const db = await requireAdminDb();
  const canWrite=await isAdmin();
  const [{ data: items, error }, { data: categories }] = await Promise.all([
    db.from('products').select('*').order('created_at', { ascending: false }),
    db.from('categories').select('id,name,slug').order('name'),
  ]);
  const categoryById = new Map(categories?.map(category => [category.id, category.slug]));
  const catalogue = (items ?? []).map(item => ({
    ...item,
    missing: listingChecks(item, categoryById.get(item.category_id ?? '')).filter(check => !check.complete).map(check => check.label),
  }));
  const attention = catalogue.filter(item => !item.archived && item.missing.length > 0);
  const visibleItems = attentionOnly ? attention : catalogue;
  return <>
    <div className="studio-catalogue-head"><div><span className="studio-caption">Studio collection</span><h1>Catalogue</h1></div><Link href="/admin/catalogue-checks">Check listings &rarr;</Link></div>
    {items && <nav aria-label="Listing completeness">
      <Link href="/admin/products" aria-current={!attentionOnly ? 'page' : undefined}>All listings ({catalogue.length})</Link>
      {' · '}
      <Link href="/admin/products?attention=1" aria-current={attentionOnly ? 'page' : undefined}>Needs attention ({attention.length})</Link>
    </nav>}
    {error && <p className="error">Unable to load paintings.</p>}
    {canWrite&&<details className="panel studio-create"><summary>Add artwork or a gift design</summary><p className="muted">Start with one clear artwork photo. Enter 0 when the price is not confirmed; the shop will say “Price on request.” Set a positive fixed price and add a design photo before publishing a custom gift. You can edit every listing after saving it.</p>
      <form action={saveProduct} className="form-grid">
        <AdminListingIdentity />
        <label className="field">Price (INR; 0 = on request)<input name="price" type="number" min="0" step="0.01" required /></label>
        <label className="field">Discount percentage<input name="discount_percent" type="number" min="0" max="95" step="1" defaultValue="0" /><small>Enter 0 for no discount. Checkout uses the reduced price.</small></label>
        <label className="field">Category<select name="category_id"><option value="">No category</option>{categories?.filter(c => isListingCategory(c.slug)).map(c => <option key={c.id} value={c.id}>{findStorefrontCategory(c.slug)?.label ?? 'Existing category'}</option>)}</select></label>
        <label className="field">Medium and materials<input name="medium" placeholder="Acrylic on canvas" /></label>
        <label className="field">Dimensions<input name="dimensions" placeholder="40 × 50 cm" /></label>
        <label className="field">Framing<input name="framing_details" maxLength={160} placeholder="e.g. Frame included" /></label>
        <label className="field">Dispatch estimate<input name="dispatch_details" maxLength={160} placeholder="e.g. Dispatches in 3–5 business days" /><small>Enter the time until the studio sends the item.</small></label>
        <AdminProductSizes />
        <label className="field">Gift preparation days<input name="gift_preparation_days" type="number" min="0" max="90" step="1" /><small>Count from approval of the proof. Leave blank if timing varies.</small></label>
        <label className="field full">Artwork story and maker’s note<textarea name="description" rows={5} placeholder="What inspired this piece? Describe its colours, texture, and the feeling it brings to a space." /></label>
        <AdminArtworkDetails />
        <div className="full"><AdminCatalogueImage name="image_url" label="Main listing image" /></div>
        <AdminListingDraft />
        {(['Detail view', 'Framed view', 'In a room for scale'] as const).map((label, index) => <div className="admin-gallery-pair" key={label}>
          <AdminCatalogueImage name={`gallery_url_${index + 1}`} label={`${label} image`} />
          <label className="field">Image description<input name={`gallery_alt_${index + 1}`} maxLength={180} placeholder={`Describe the ${label.toLowerCase()}`} /></label>
        </div>)}
        <label className="field">Availability<select name="available"><option value="true">Available</option><option value="false">Sold</option></select></label>
        <label><input type="checkbox" name="published" /> Publish</label>
        <label><input type="checkbox" name="featured" /> Featured</label>
        <AdminListingReview categories={categories ?? []} />
        <AdminSubmitButton>Save item</AdminSubmitButton>
      </form></details>}
    <div className="panel"><h2>Artworks &amp; gifts</h2>{!error && !visibleItems.length && <p>{attentionOnly ? 'No incomplete active listings.' : 'No items yet.'}</p>}<StudioTable headers={["Item","Price","Availability","Visibility","Manage"]} label="Catalogue" hint="Search artwork or gifts" records={visibleItems.map(p=>({text:p.title,state:p.archived?"Archived":p.published?"Published":"Draft"}))}>{visibleItems.map(p => <tr key={p.id}><td data-label="Item"><Link className="studio-piece" href={`/admin/products/${p.id}`}>{p.image_url ? <img loading="lazy" referrerPolicy="no-referrer" width="64" height="72" alt="" src={p.image_url}/> : <span className="studio-missing">No photo</span>}<strong>{p.title}</strong></Link>{!p.archived && p.missing.length > 0 && <small className="muted">Missing · {p.missing.join(', ')}</small>}</td><td data-label="Price">{Number(p.price) === 0 ? 'On request' : <>{p.original_price&&<><s>₹{Number(p.original_price).toLocaleString('en-IN')}</s><br/></>}₹{Number(p.price).toLocaleString('en-IN')}</>}</td><td data-label="Availability">{Number(p.price) === 0 ? 'Confirm with studio' : p.available ? 'Available' : 'Sold'}</td><td data-label="Visibility"><span className={p.published && !p.archived ? "studio-live" : "studio-inactive"}>{p.archived ? 'Archived' : p.published ? 'Published' : 'Draft'}</span></td><td data-label="Manage"><Link href={`/admin/products/${p.id}`}>{canWrite?'Edit item':'View item'}</Link></td></tr>)}</StudioTable></div>
  </>;
}
