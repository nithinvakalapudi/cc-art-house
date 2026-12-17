'use server';

import { formatGiftSize } from '@/lib/gift-size';
import { customGiftTypes } from '@/lib/custom-gift-types';
import { z } from 'zod';
import { revalidatePath, updateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { isAdmin, serverDb } from '@/lib/supabase-server';

const artworkImage = z.union([z.url(), z.string().regex(/^\/artist-gallery\/[A-Za-z0-9._-]+$/), z.literal('')]);
const product = z.object({
  title: z.string().trim().min(2).max(200),
  slug: z.string().trim().regex(/^[a-z0-9-]{2,200}$/),
  price: z.coerce.number().nonnegative(),
  discount_percent: z.coerce.number().min(0).max(95),
  medium: z.string().trim().max(120),
  dimensions: z.string().trim().max(120),
  description: z.string().trim().max(5000),
  inspiration: z.string().trim().max(3000), care_instructions: z.string().trim().max(1500),
  creation_hours: z.string(), edition_number: z.string(), edition_total: z.string(),
  palette: z.string().trim().max(500), room_tags: z.string().trim().max(500),
  artist_video_url: z.union([z.url(), z.literal('')]), reference_image_url: artworkImage, completed_image_url: artworkImage,
  image_url: artworkImage,
  category_id: z.string(),
  available: z.enum(['true', 'false']),
});

function parseProduct(form: FormData) {
  const parsed = product.safeParse({discount_percent:'0',inspiration:'',care_instructions:'',creation_hours:'',edition_number:'',edition_total:'',palette:'',room_tags:'',artist_video_url:'',reference_image_url:'',completed_image_url:'',...Object.fromEntries(form.entries())});
  if (!parsed.success) throw new Error('Check the painting title, slug, price and image URL.');
  const d = parsed.data;
  const gallery: { url: string; alt_text: string; sort_order: number }[] = [];
  for (let index = 1; index <= 3; index++) {
    const url = String(form.get(`gallery_url_${index}`) || '').trim();
    const alt = String(form.get(`gallery_alt_${index}`) || '').trim();
    if (!artworkImage.safeParse(url).success || alt.length > 180) throw new Error('Check the extra image URLs and descriptions.');
    if (url) gallery.push({ url, alt_text: alt || d.title, sort_order: index });
  }
  const enteredSizes = form.getAll('personalization_size').map(value => String(value).trim()).filter(Boolean);
  const sizes = enteredSizes.map(value => formatGiftSize(value));
  if (sizes.length && (sizes.length !== 4 || sizes.some(value => !value || value.length > 120))) {
    throw new Error('Enter four sizes as two positive numbers, for example 4 x 5.');
  }
  const sizeKeys = sizes.map(value => value?.split(' x ').map(Number).join(' x '));
  if (new Set(sizeKeys).size !== sizes.length) throw new Error('Enter four different sizes.');
  const enteredPrices = form.getAll('personalization_price').map(value => String(value).trim());
  const prices = enteredPrices.some(Boolean) ? enteredPrices.map(Number) : [];
  const discounted = (price: number) => Math.round(price * (1 - d.discount_percent / 100) * 100) / 100;
  if (prices.length && (sizes.length !== 4 || prices.length !== 4 || prices.some(price =>
    !Number.isFinite(price) || price > 9999999999.99 || price <= 0 || discounted(price) <= 0))) {
    throw new Error('Enter a positive price for each of the four sizes.');
  }
  const basePrice = prices.length ? Math.min(...prices) : d.price;
  const finalPrice = discounted(basePrice);
  return { values: {
    title: d.title, slug: d.slug, price: finalPrice, original_price: d.discount_percent > 0 ? basePrice : null, medium: d.medium || null,
    dimensions: d.dimensions || null, description: d.description || null,
    image_url: d.image_url || null, category_id: d.category_id || null,
    available: d.available === 'true', published: form.has('published'),
    featured: form.has('featured'), archived: form.has('archived'), inspiration: d.inspiration || null,
    care_instructions: d.care_instructions || null, creation_hours: d.creation_hours ? Number(d.creation_hours) : null,
    edition_number: d.edition_number ? Number(d.edition_number) : null, edition_total: d.edition_total ? Number(d.edition_total) : null,
    palette: d.palette.split(',').map(value => value.trim()).filter(Boolean), room_tags: d.room_tags.split(',').map(value => value.trim()).filter(Boolean),
    artist_video_url: d.artist_video_url || null, reference_image_url: d.reference_image_url || null, completed_image_url: d.completed_image_url || null,
    reservation_enabled: false, personalization_original_prices: prices, personalization_prices: prices.map(discounted), personalization_sizes: sizes.filter((size): size is string => size !== null),
  }, gallery };
}

async function validateGiftListing(db: NonNullable<Awaited<ReturnType<typeof serverDb>>>, values: ReturnType<typeof parseProduct>['values']) {
  if (!values.category_id || !values.published || values.archived) return;
  const { data: category, error } = await db.from('categories').select('slug').eq('id', values.category_id).single();
  if (error) throw new Error('Could not verify the selected category.');
  if (customGiftTypes.some(gift => gift.slug === category?.slug) && (values.price <= 0 || !values.image_url || values.personalization_sizes.length !== 4 || values.personalization_prices.length !== 4)) {
    throw new Error('Add a design photo and four sizes with their prices before publishing a personalized gift.');
  }
}

function refresh(slug: string) {
  updateTag('catalogue');
  revalidatePath('/'); revalidatePath('/shop'); revalidatePath('/style-finder');
  revalidatePath(`/shop/${slug}`); revalidatePath('/admin/products');
}

export async function saveProduct(form: FormData) {
  if (!await isAdmin()) throw new Error('Unauthorized');
  const { values, gallery } = parseProduct(form);
  const db = await serverDb(); if (!db) throw new Error('Database unavailable');
  await validateGiftListing(db, values);
  const authenticityCode = 'CCA-' + crypto.randomUUID().replaceAll('-', '').toUpperCase();
  const { data: created, error } = await db.from('products')
    .insert({ ...values, authenticity_code: authenticityCode }).select('id').single();
  if (error || !created) throw new Error(error?.message || 'Unable to save painting');
  if (gallery.length) {
    const result = await db.from('product_images').insert(gallery.map(item => ({ ...item, product_id: created.id })));
    if (result.error) throw new Error(`Painting saved, but extra images failed: ${result.error.message}`);
  }
  refresh(values.slug);
  redirect(`/admin/products/${created.id}?saved=1`);
}

export async function updateProduct(id: string, form: FormData) {
  if (!await isAdmin()) throw new Error('Unauthorized');
  const { values, gallery } = parseProduct(form);
  const db = await serverDb(); if (!db) throw new Error('Database unavailable');
  await validateGiftListing(db, values);
  const { data: existing, error: readError } = await db.from('products').select('slug').eq('id', id).single();
  if (readError || !existing) throw new Error('Painting not found');
  const { error } = await db.from('products').update(values).eq('id', id);
  if (error) throw new Error(error.message);
  const { data: oldImages, error: imagesError } = await db.from('product_images').select('id,sort_order').eq('product_id', id);
  if (imagesError) throw new Error(imagesError.message);
  for (let index = 1; index <= 3; index++) {
    const wanted = gallery.find(item => item.sort_order === index);
    const old = oldImages?.find(item => item.sort_order === index);
    if (wanted && old) {
      const result = await db.from('product_images').update(wanted).eq('id', old.id);
      if (result.error) throw new Error(result.error.message);
    } else if (wanted) {
      const result = await db.from('product_images').insert({ ...wanted, product_id: id });
      if (result.error) throw new Error(result.error.message);
    } else if (old) {
      const result = await db.from('product_images').delete().eq('id', old.id);
      if (result.error) throw new Error(result.error.message);
    }
  }
  refresh(existing.slug); refresh(values.slug);
  redirect(`/admin/products/${id}?saved=1`);
}
