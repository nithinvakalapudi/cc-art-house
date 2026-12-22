import { deliverCartReminders } from '../../src/lib/cart-reminder-email';
export const config = { schedule: '*/15 * * * *' };
export default async function () {
  const result = await deliverCartReminders();
  return new Response(JSON.stringify(result), { status: result.failed ? 500 : 200 });
}
