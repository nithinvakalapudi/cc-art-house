import { isAdmin, requireAdminDb } from '@/lib/supabase-server';
import { normalizeLegacyBrand, settingDefaults } from '@/lib/site-settings';
import { saveSettings } from '@/app/admin/content/setting-action';
import AdminSubmitButton from '@/components/admin-submit-button';
import { BadgeCheck, Globe2, LayoutTemplate, Mail, Navigation, Store } from 'lucide-react';

export const dynamic = 'force-dynamic';

function Field({ name, label, value, area = false, type = 'text', hint, rows = 3 }: { name: string; label: string; value: string; area?: boolean; type?: string; hint?: string; rows?: number }) {
  return <label className={`field ${area ? 'full' : ''}`}><span>{label}</span>{area ? <textarea name={name} defaultValue={value} rows={rows} maxLength={5000} /> : <input name={name} type={type} defaultValue={value} maxLength={type === 'url' ? 1000 : 500} />}{hint && <small className="admin-settings-hint">{hint}</small>}</label>;
}

function Toggle({ name, label, checked }: { name: string; label: string; checked: boolean }) {
  return <label className="admin-settings-toggle"><input type="checkbox" name={name} defaultChecked={checked} /><span>{label}</span></label>;
}

export default async function StoreSettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const [{ saved }, db, canWrite] = await Promise.all([searchParams, requireAdminDb(), isAdmin()]);
  const { data, error } = await db.from('site_settings').select('key,value,updated_at');
  const values = normalizeLegacyBrand({ ...settingDefaults, ...Object.fromEntries((data ?? []).map((row) => [row.key, row.value])) }) as Record<keyof typeof settingDefaults, string>;
  const latestSaved = [...(data ?? [])].map((row) => row.updated_at).filter(Boolean).sort().at(-1);
  const customLinks = [1, 2, 3].filter((n) => values[`footer_link_${n}_label` as keyof typeof settingDefaults] && values[`footer_link_${n}_url` as keyof typeof settingDefaults]).length;

  return <div className="admin-feature-page admin-settings-page">
    <header className="admin-feature-heading"><div><span className="admin-eyebrow">STORE CONTROL CENTRE</span><h1>Store settings</h1><p>Manage the words and links customers see across your storefront, without editing code.</p></div><span className="admin-readonly-tag"><Store size={14}/> One place for store content</span></header>
    {error && <p className="notice">Settings could not be loaded from Supabase. Defaults are shown; saving requires a working database connection.</p>}
    {saved === '1' && <p className="form-feedback success" role="status">Settings saved. Your storefront content and metadata have been refreshed.</p>}
    {!canWrite && <p className="notice">Read access: settings are visible but only an editor or owner can change them.</p>}
    {latestSaved && <p className="admin-settings-updated">Last saved {new Date(latestSaved).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</p>}
    <form action={saveSettings} className="admin-settings-form">
      <fieldset disabled={!canWrite}>
        <section className="panel admin-settings-section"><div className="admin-settings-section-title"><Store/><div><h2>Brand & announcement</h2><p>Your name, tagline and message shown at the top of the store.</p></div></div><div className="form-grid"><Field name="site_name" label="Store name" value={values.site_name}/><Field name="site_tagline" label="Tagline" value={values.site_tagline}/><Field name="announcement_text" label="Announcement banner" value={values.announcement_text} area/><Field name="contact_strip_text" label="Header note" value={values.contact_strip_text}/></div></section>

        <section className="panel admin-settings-section"><div className="admin-settings-section-title"><LayoutTemplate/><div><h2>Homepage & shop</h2><p>Update the main message and the featured artwork introduction.</p></div></div><div className="form-grid"><Field name="hero_eyebrow" label="Hero eyebrow" value={values.hero_eyebrow}/><Field name="hero_title" label="Hero heading" value={values.hero_title}/><Field name="hero_accent" label="Highlighted heading" value={values.hero_accent}/><Field name="hero_image_url" label="Hero image URL or public path" value={values.hero_image_url} hint="Use a local path such as /artist-gallery/artwork.webp or a trusted https image URL."/><Field name="hero_description" label="Hero description" value={values.hero_description} area/><Field name="featured_title" label="Featured paintings heading" value={values.featured_title}/><Field name="featured_description" label="Featured paintings introduction" value={values.featured_description} area/><Field name="shop_title" label="Shop heading" value={values.shop_title}/><Field name="shop_description" label="Shop introduction" value={values.shop_description} area/><Field name="about_title" label="Our story heading" value={values.about_title}/><Field name="about_intro" label="Our story introduction" value={values.about_intro} area/><Field name="about_story_title" label="Story section title" value={values.about_story_title}/><Field name="about_story" label="Story text" value={values.about_story} area/></div></section>

        <section className="panel admin-settings-section"><div className="admin-settings-section-title"><Navigation/><div><h2>Navigation & footer</h2><p>Change link labels, choose which pages appear in the menu, and add up to three footer links.</p></div></div><div className="form-grid"><Field name="home_label" label="Home link" value={values.home_label}/><Field name="nav_shop_label" label="Shop link" value={values.nav_shop_label}/><Field name="nav_gallery_label" label="Artist gallery link" value={values.nav_gallery_label}/><Field name="nav_style_label" label="Style finder link" value={values.nav_style_label}/><Field name="nav_custom_label" label="Custom artwork link" value={values.nav_custom_label}/><Field name="nav_about_label" label="Our story link" value={values.nav_about_label}/><Field name="nav_contact_label" label="Contact link" value={values.nav_contact_label}/></div><div className="admin-settings-toggle-grid"><Toggle name="show_gallery" label="Show Artist gallery" checked={values.show_gallery === 'true'}/><Toggle name="show_style_finder" label="Show Style finder" checked={values.show_style_finder === 'true'}/><Toggle name="show_about" label="Show Our story" checked={values.show_about === 'true'}/><Toggle name="show_contact" label="Show Contact" checked={values.show_contact === 'true'}/></div><div className="form-grid admin-settings-footer-fields"><Field name="footer_explore_title" label="Footer explore heading" value={values.footer_explore_title}/><Field name="footer_help_title" label="Footer help heading" value={values.footer_help_title}/><Field name="footer_account_title" label="Footer account heading" value={values.footer_account_title}/><Field name="footer_copyright_line" label="Copyright line ending" value={values.footer_copyright_line}/>{[1, 2, 3].map((n) => <div className="admin-settings-link-pair" key={n}><Field name={`footer_link_${n}_label`} label={`Custom footer link ${n} label`} value={values[`footer_link_${n}_label` as keyof typeof settingDefaults]}/><Field name={`footer_link_${n}_url`} label={`Custom footer link ${n} destination`} value={values[`footer_link_${n}_url` as keyof typeof settingDefaults]} hint="Internal path (/faq) or full https:// link."/></div>)}</div><p className="admin-settings-hint">{customLinks} custom footer {customLinks === 1 ? 'link' : 'links'} currently configured.</p></section>

        <section className="panel admin-settings-section"><div className="admin-settings-section-title"><Mail/><div><h2>Contact & social</h2><p>Keep the studio’s customer-facing contact details current.</p></div></div><div className="form-grid"><Field name="contact_heading" label="Contact page heading" value={values.contact_heading}/><Field name="contact_email" label="Public contact email" value={values.contact_email} type="email"/><Field name="contact_phone" label="Phone number" value={values.contact_phone}/><Field name="whatsapp_number" label="WhatsApp number" value={values.whatsapp_number}/><Field name="contact_address" label="Studio address (not open for visits or collection)" value={values.contact_address}/><Field name="map_query" label="Internal map location" value={values.map_query}/><Field name="instagram_handle" label="Instagram handle" value={values.instagram_handle}/><Field name="instagram_url" label="Instagram profile URL" value={values.instagram_url} type="url"/><Field name="contact_intro" label="Contact introduction" value={values.contact_intro} area/></div></section>

        <section className="panel admin-settings-section"><div className="admin-settings-section-title"><Globe2/><div><h2>Search preview (SEO)</h2><p>Default title and description shown in search and link previews.</p></div></div><div className="form-grid"><Field name="seo_title" label="Site title" value={values.seo_title}/><Field name="seo_description" label="Search description" value={values.seo_description} area/></div></section>

        <section className="panel admin-settings-section"><div className="admin-settings-section-title"><BadgeCheck/><div><h2>Customer information</h2><p>Edit the frequently asked questions and policies pages.</p></div></div><div className="form-grid"><Field name="faq" label="Frequently asked questions page" value={values.faq} area rows={10} hint="Plain text is supported. Use a new line for each question or answer."/><Field name="policies" label="Store policies page" value={values.policies} area rows={10} hint="Add delivery, returns, custom artwork and privacy information."/></div></section>

        <section className="panel admin-settings-section"><div className="admin-settings-section-title"><LayoutTemplate/><div><h2>Gallery experience</h2><p>Set the default pace and narration preference for the 3D gallery.</p></div></div><div className="admin-settings-toggle-grid"><Toggle name="gallery_curator_default" label="Curator narration on by default" checked={values.gallery_curator_default === 'true'}/></div><div className="form-grid"><Field name="gallery_auto_seconds" label="Seconds at each artwork" value={values.gallery_auto_seconds} type="number"/></div></section>

        <section className="panel admin-settings-section">
          <h2>Custom artwork</h2>
          <div className="form-grid">
            <Field name="custom_art_starting_price" label="Commission starting price (₹)" type="number" value={values.custom_art_starting_price} hint="Leave blank to show price on request." />
            <Field name="custom_art_reply_estimate" label="Estimated time for a quote" value={values.custom_art_reply_estimate} hint="Enter a timeframe the studio can meet, such as Within 2 business days." />
          </div>
        </section>
        {canWrite && <div className="admin-sticky-save"><AdminSubmitButton>Save all store settings</AdminSubmitButton></div>}
      </fieldset>
    </form>
  </div>;
}
