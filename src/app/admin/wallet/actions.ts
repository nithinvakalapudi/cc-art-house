'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { isAdmin, serverDb } from '@/lib/supabase-server';

const creditSchema = z.object({
  user: z.uuid(),
  key: z.uuid(),
  rupees: z.string().regex(/^\d+(\.\d{1,2})?$/),
  reason: z.string().trim().min(3).max(500),
  expiry: z.union([z.iso.date(), z.literal('')]),
});

export async function issueWalletCredit(form: FormData) {
  if (!await isAdmin()) throw new Error('Unauthorized');
  const parsed = creditSchema.safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success) throw new Error('Enter a valid customer, amount, reason and expiry date.');
  const { user, key, rupees, reason, expiry } = parsed.data;
  const paise = Math.round(Number(rupees) * 100);
  if (paise < 1 || paise > 10000000) throw new Error('Enter an amount from ₹0.01 to ₹100,000.');
  const db = await serverDb();
  if (!db) throw new Error('Database unavailable.');
  const { error } = await db.rpc('issue_promotional_wallet_credit', {
    p_user: user, p_amount: paise, p_reason: reason, p_key: key,
    p_expires: expiry ? new Date(expiry + 'T23:59:59.999+05:30').toISOString() : null,
  });
  redirect('/admin/wallet?customer=' + user + '&result=' + (error ? 'failed' : 'issued'));
}

const campaignSchema = z.object({
  name: z.string().trim().min(3).max(120),
  reward_type: z.enum(['cashback', 'points']),
  rate: z.coerce.number().positive().max(100),
  maximum_reward: z.coerce.number().int().min(1).max(10000000),
  minimum: z.coerce.number().min(0).max(10000000),
  expiry: z.union([z.literal(''), z.coerce.number().int().min(1).max(3650)]),
  start: z.iso.date(),
  end: z.union([z.iso.date(), z.literal('')]),
  products: z.string().trim(),
});

export async function createWalletCampaign(form: FormData) {
  if (!await isAdmin()) throw new Error('Unauthorized');
  const input = campaignSchema.parse(Object.fromEntries(form.entries()));
  const productIds = input.products ? input.products.split(',').map(id => z.uuid().parse(id.trim())) : [];
  const db = await serverDb();
  if (!db) throw new Error('Database unavailable.');
  const { error } = await db.from('wallet_campaigns').insert({
    name: input.name, reward_type: input.reward_type, rate: input.rate, maximum_reward: input.maximum_reward,
    minimum_order_paise: Math.round(input.minimum * 100), product_ids: productIds,
    expiry_days: input.expiry || null, starts_at: new Date(input.start + 'T00:00:00+05:30').toISOString(),
    ends_at: input.end ? new Date(input.end + 'T23:59:59.999+05:30').toISOString() : null,
    first_purchase_only: form.has('first_purchase_only'), active: form.has('active'),
  });
  if (error) throw new Error('Could not create the campaign. Check dates and amounts.');
  redirect('/admin/wallet');
}

export async function setWalletCampaignStatus(form: FormData) {
  if (!await isAdmin()) throw new Error('Unauthorized');
  const id = z.uuid().parse(form.get('id'));
  const db = await serverDb();
  if (!db) throw new Error('Database unavailable.');
  const { error } = await db.from('wallet_campaigns').update({ active: form.get('active') === 'true' }).eq('id', id);
  if (error) throw new Error('Could not update campaign status.');
  redirect('/admin/wallet');
}
