import { hasSupportedImageSignature } from '@/lib/image-signature';
import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { serverDb } from '@/lib/supabase-server';
import { readBoundedBody } from '@/lib/request-body';

const guidedPreference = (max: number, fallback: string) => z.string().trim().max(max)
  .optional().transform(value => value || fallback).pipe(z.string().min(2));

const schema = z.object({
  customer_name: z.string().trim().min(2).max(120),
  email: z.email(),
  phone: z.string().trim().min(7).max(25),
  painting_type: z.string().trim().min(2).max(120),
  description: z.string().trim().max(5000),
  gift_product_id: z.uuid().optional(),
  size: guidedPreference(120, 'Open to studio guidance'),
  style: guidedPreference(200, 'Open to studio guidance'),
  medium: guidedPreference(200, 'Open to studio guidance'),
  frame: guidedPreference(200, 'Open to studio guidance'),
  complexity: guidedPreference(500, 'Open to studio guidance'),
  priority: guidedPreference(200, 'Flexible'),
  dimensions: z.string().trim().max(120),
  colors: z.string().trim().max(200),
  budget: z.string().trim(),
  delivery_date: z.string().trim(),
  instructions: z.string().trim().max(5000),
});

export async function POST(request: NextRequest) {
  const db = await serverDb();
  if (!db) return NextResponse.json({ error: 'Store is not connected.' }, { status: 503 });

  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: 'Please sign in before submitting your request.' }, { status: 401 });

  const { data: allowed, error: limitError } = await db.rpc('consume_custom_art_submission_limit');
  if (limitError) return NextResponse.json({ error: 'Store is temporarily unavailable.' }, { status: 503 });
  if (!allowed) return NextResponse.json({ error: 'Please wait a few minutes before sending another custom artwork request.' }, { status: 429, headers: { 'Retry-After': '600' } });

  const body = await readBoundedBody(request, 16_000_000);
  if (!body) return NextResponse.json({ error: 'The request must be under 16 MB, including reference images.' }, { status: 413 });

  let form: FormData;
  const formBytes = new ArrayBuffer(body.byteLength);
  new Uint8Array(formBytes).set(body);
  try { form = await new Response(formBytes, { headers: { 'content-type': request.headers.get('content-type') ?? '' } }).formData(); }
  catch { return NextResponse.json({ error: 'We could not read this form. Please try again.' }, { status: 400 }); }

  const files = form.getAll('references').filter((value): value is File => value instanceof File && value.size > 0);
  if (files.length > 3 || files.some(file => file.size > 5_000_000 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))) {
    return NextResponse.json({ error: 'Use up to three JPG, PNG, or WebP images of 5 MB each.' }, { status: 400 });
  }

  if (!(await Promise.all(files.map(hasSupportedImageSignature))).every(Boolean)) return NextResponse.json({ error: 'One of the files is not a valid supported image.' }, { status: 400 });

  const requestId = form.get('request_id');
  let order: { id: string };
  let usedSlots = 0;
  if (requestId !== null) {
    if (!z.uuid().safeParse(requestId).success || !files.length) {
      return NextResponse.json({ error: 'Choose reference images for an existing request.' }, { status: 400 });
    }
    const { data: owned, error } = await db.from('custom_orders').select('id')
      .eq('id', requestId).eq('user_id', auth.user.id)
      .not('production_status', 'in', '(cancelled,refunded,delivered)').maybeSingle();
    if (error || !owned) return NextResponse.json({ error: 'Request unavailable.' }, { status: 404 });
    order = owned;
    const { count, error: countError } = await db.from('custom_order_images')
      .select('id', { count: 'exact', head: true }).eq('custom_order_id', order.id).eq('kind', 'reference');
    if (countError) return NextResponse.json({ error: 'Could not check existing references.' }, { status: 503 });
    usedSlots = count ?? 0;
  } else {
    const raw = Object.fromEntries([...form.entries()].filter(([, value]) => typeof value === 'string'));
    const parsed = schema.safeParse(raw);
    if (!parsed.success) return NextResponse.json({ error: 'Please complete every required field and check the information entered.' }, { status: 400 });

    const details = parsed.data;
    if (details.gift_product_id) return NextResponse.json({ error: "Personalized gifts are ordered through the cart." }, { status: 400 });
    if (details.description.length < 10) {
      return NextResponse.json({ error: 'Describe your artwork in at least 10 characters.' }, { status: 400 });
    }
    const budget = details.budget ? Number(details.budget) : null;
    if (budget !== null && (!Number.isFinite(budget) || budget < 0)) return NextResponse.json({ error: 'Please enter a valid budget.' }, { status: 400 });

    const { data: created, error } = await db.from('custom_orders').insert({
      user_id: auth.user.id,
      ...details,
      description: details.description || "Personalize this design with my uploaded photo.",
      budget,
      delivery_date: details.delivery_date || null,
      estimated_price: 0,
      pricing_snapshot: { status: 'quote_pending', submitted_at: new Date().toISOString() },
      production_status: 'submitted',
      payment_status: 'unpaid',
    }).select('id').single();

    if (error?.message === 'GIFT_DESIGN_OR_SIZE_UNAVAILABLE') return NextResponse.json({ error: 'This design is unavailable or the size is missing.' }, { status: 409 });
    if (error || !created) return NextResponse.json({ error: 'We could not save your request. Please try again.' }, { status: 500 });
    order = created;
  }

  for (const file of files) {
    const extension = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
    const digest = createHash('sha256').update(Buffer.from(await file.arrayBuffer())).digest('hex');
    const path = `${auth.user.id}/${order.id}/${digest}.${extension}`;
    const { data: existing, error: lookupError } = await db.from('custom_order_images').select('id')
      .eq('custom_order_id', order.id).eq('storage_path', path).maybeSingle();
    if (lookupError) return NextResponse.json({ error: 'Could not check the reference. Try again from your request.', id: order.id }, { status: 503 });
    if (existing) continue;
    if (usedSlots >= 3) return NextResponse.json({ error: 'This request already has three reference images.', id: order.id }, { status: 409 });
    const upload = await db.storage.from('custom-references').upload(path, file, { contentType: file.type, upsert: false });
    if (upload.error && upload.error.status !== 409 && upload.error.statusCode !== '409') return NextResponse.json({ error: `Request ${order.id.slice(0, 8).toUpperCase()} was saved, but a reference image failed to upload.`, id: order.id }, { status: 500 });
    const image = await db.from('custom_order_images').insert({ custom_order_id: order.id, storage_path: path, content_type: file.type, byte_size: file.size, kind: 'reference' });
    if (image.error?.code === '23505') continue;
    if (image.error) return NextResponse.json({ error: `Request ${order.id.slice(0, 8).toUpperCase()} was saved, but its image record could not be completed.`, id: order.id }, { status: 500 });
    usedSlots += 1;
  }

  return NextResponse.json({ id: order.id, quote_status: 'pending' }, { status: 201 });
}
