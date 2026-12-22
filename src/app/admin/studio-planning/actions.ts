'use server';
import { isAdmin, serverDb } from '@/lib/supabase-server';
import { revalidatePath } from 'next/cache';
function amount(form: FormData, key: string) {
  const value = Number(form.get(key));
  if (!Number.isFinite(value) || value < 0 || value > 10000000) throw new Error('Enter a valid nonnegative amount.');
  return value;
}
export async function saveMaterial(form: FormData) {
  if (!await isAdmin()) throw new Error('Unauthorized');
  const db = await serverDb();
  const name = String(form.get('name') ?? '').trim();
  const unit = String(form.get('unit') ?? '').trim();
  const id = String(form.get('id') ?? '');
  const values = { name, unit, quantity: amount(form,'quantity'), reorder_level: amount(form,'reorder_level'), unit_cost: amount(form,'unit_cost'), updated_at: new Date().toISOString() };
  if (!db || !name || !unit) throw new Error('Material name and unit are required.');
  const result = id ? await db.from('studio_materials').update(values).eq('id',id) : await db.from('studio_materials').insert(values);
  if (result.error) throw new Error('Unable to save material.');
  revalidatePath('/admin/studio-planning');
}
export async function saveOrderCost(form: FormData) {
  if (!await isAdmin()) throw new Error('Unauthorized');
  const db = await serverDb();
  if (!db) throw new Error('Database unavailable');
  const {error} = await db.from('studio_order_costs').upsert({ order_id: String(form.get('order_id')), materials: amount(form,'materials'), labour: amount(form,'labour'), shipping: amount(form,'shipping'), other: amount(form,'other') });
  if (error) throw new Error('Unable to save costs.');
  revalidatePath('/admin/studio-planning');
}
