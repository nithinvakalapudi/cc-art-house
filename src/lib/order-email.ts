import nodemailer from 'nodemailer';
import { isAdmin, serverDb } from '@/lib/supabase-server';

function orderMailTransport() {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const password = process.env.SMTP_PASSWORD;
  const port = Number(process.env.SMTP_PORT || 587);
  const from = process.env.SMTP_FROM || user;
  if (!host || !user || !password || !from) return null;
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass: password },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  return { transporter, from };
}

export async function sendOrderEmail(orderId: string, event: string) {
  const mail = orderMailTransport();
  if (!mail) return false;
  const { transporter, from } = mail;
  const admin = process.env.ART_HOUSE_ADMIN_EMAIL;

  const db = await serverDb();
  if (!db) return false;
  const { data: { user: viewer } } = await db.auth.getUser();
  if (!viewer) return false;

  const isStatus = event.startsWith('status:');
  const isCustomerCancellation = event === 'customer_cancelled';
  if (isStatus && !await isAdmin()) return false;
  if (!['placed', 'payment:paid', 'customer_cancelled'].includes(event) && !isStatus) return false;

  const { data: claim, error: claimError } = await db.rpc('claim_order_notification', {
    p_order_id: orderId,
    p_event: event,
  });
  if (claimError || !claim) return false;

  try {
    const { data: order, error } = await db.from('orders')
      .select('id,user_id,customer_name,customer_email,phone,address_line1,address_line2,city,state,postal_code,country,delivery_method,delivery_fee,delivery_priced,total,wallet_applied_paise,loyalty_applied_points,status,payment_status,payment_method,packaging_status,tracking_carrier,tracking_number,tracking_url,gift_wrap,gift_message,cancellation_reason,order_items(product_title,quantity,unit_price)')
      .eq('id', orderId)
      .single();
    if (error || !order) throw new Error('Order unavailable');
    if ((event === 'placed' || isCustomerCancellation) && order.user_id !== viewer.id) throw new Error('Order unavailable');

    const orderCode = order.id.slice(0, 8).toUpperCase();
    const address = order.delivery_method === 'pickup'
      ? 'Collection near Kundalahalli Gate, Bengaluru'
      : `${order.address_line1}${order.address_line2 ? `, ${order.address_line2}` : ''}, ${order.city}, ${order.state} ${order.postal_code}, ${order.country}`;
    const items = order.order_items.map((item) => `${item.product_title} × ${item.quantity} — ₹${Number(item.unit_price).toLocaleString('en-IN')}`).join('\n');


    const walletCredit = Number(order.wallet_applied_paise || 0) / 100;
    const pointsCredit = Number(order.loyalty_applied_points || 0) / 10;
    const total = Number(order.total);
    const payable = Math.max(0, total - walletCredit - pointsCredit);
    const formatAmount = (amount: number) => `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
    const payableLabel = isCustomerCancellation || order.status === 'cancelled' ? 'Original payable amount' : order.payment_status === 'paid' ? 'Amount paid' : order.payment_method === 'cash_on_delivery' ? 'Amount payable on delivery' : 'Amount payable';
    const paymentBreakdown = [
      `Order total: ${formatAmount(total)}`,
      ...(walletCredit ? [`Wallet credit: −${formatAmount(walletCredit)}`] : []),
      ...(pointsCredit ? [`Loyalty points: −${formatAmount(pointsCredit)}`] : []),
      ...(walletCredit || pointsCredit ? [`${payableLabel}: ${formatAmount(payable)}`] : []),
    ].join('\n');
    const subject = event === 'placed'
      ? `We received your art order #${orderCode}`
      : event === 'payment:paid'
        ? `Payment confirmed for order #${orderCode}`
        : isCustomerCancellation
          ? `Cancellation confirmed for art order #${orderCode}`
          : `An update on art order #${orderCode}`;
    const customerText = isCustomerCancellation
      ? `Hello ${order.customer_name},\n\nYour order #${orderCode} has been cancelled as requested. The studio has been notified.${order.payment_status === 'paid' ? '\n\nThe studio will review your payment and contact you about the refund.' : ''}\n\nItems:\n${items}`
      : event === 'placed'
        ? `Hello ${order.customer_name},\n\nWe received your order.\n\n${items}\n\nStatus: ${order.status.replaceAll('_', ' ')}\nDelivery: ${address}\n${order.delivery_priced ? `Delivery charge: ₹${Number(order.delivery_fee).toLocaleString('en-IN')}` : 'Delivery charge: to be confirmed by the studio'}\n${paymentBreakdown}\n\nThe studio will contact you before dispatch.`
        : event === 'payment:paid'
          ? `Hello ${order.customer_name},\n\nYour payment for order #${orderCode} has been confirmed.\n${paymentBreakdown}\n\nThe studio will prepare your artwork and keep you updated.`
          : `Hello ${order.customer_name},\n\nOrder #${orderCode}
Status: ${order.status.replaceAll('_', ' ')}
Payment: ${order.payment_status.replaceAll('_', ' ')} (${order.payment_method?.replaceAll('_', ' ') || 'to be arranged'})
Packaging: ${order.packaging_status?.replaceAll('_', ' ') || 'awaiting artwork'}
Delivery charge: ${order.delivery_priced ? '₹' + Number(order.delivery_fee).toLocaleString('en-IN') : 'to be confirmed'}\n${paymentBreakdown}${[order.tracking_carrier, order.tracking_number, order.tracking_url].filter(Boolean).map(value => '\n' + value).join('')}\n\nView your order in Your account on CC Art Works.`;

    let sent = false;
    if (isCustomerCancellation) {
      if (!admin) throw new Error('Studio notification email is not configured');
      await transporter.sendMail({
        from,
        to: admin,
        subject: `Customer cancelled order #${orderCode}`,
        text: `A customer cancelled their order on CC Art Works.\n\nOrder: #${orderCode}\nCustomer: ${order.customer_name}\nEmail: ${order.customer_email || 'No email provided'}\nPhone: ${order.phone}\nDelivery: ${address}\nPayment status: ${order.payment_status}\n${paymentBreakdown}\nReason: ${order.cancellation_reason || 'No reason provided'}\n\nItems:\n${items}\n\nReview this order in the admin portal.${order.payment_status === 'paid' ? '\nPayment was marked paid; review and arrange a refund if appropriate.' : ''}`,
      });
      sent = true;
      if (order.customer_email) {
        await transporter.sendMail({ from, to: order.customer_email, subject, text: customerText });
      }
    } else {
      if (order.customer_email) {
        await transporter.sendMail({ from, to: order.customer_email, subject, text: customerText });
        sent = true;
      }
      if (admin && !isStatus) {
        await transporter.sendMail({
          from,
          to: admin,
          subject: `${event === 'placed' ? 'New order' : 'Order update'} #${orderCode}`,
          text: `${customerText}\n\nCustomer: ${order.customer_name}\nEmail: ${order.customer_email || 'No verified email'}\nPhone: ${order.phone}\nDelivery address: ${address}\nGift wrap: ${order.gift_wrap ? 'requested' : 'no'}\nGift note: ${order.gift_message || 'none'}`,
        });
        sent = true;
      }
    }

    if (!sent) throw new Error('No recipient configured');
    await db.rpc('finish_order_notification', { p_order_id: orderId, p_event: event, p_sent: true });
    return true;
  } catch {
    await db.rpc('finish_order_notification', { p_order_id: orderId, p_event: event, p_sent: false });
    return false;
  }
}

export async function sendCustomOrderEmail(id: string, subject: string, message: string) {
  const mail = orderMailTransport();
  if (!mail || !await isAdmin()) return false;
  const db = await serverDb();
  if (!db) return false;

  try {
    const { data } = await db.from('custom_orders').select('email,customer_name').eq('id', id).single();
    if (!data?.email) return false;
    await mail.transporter.sendMail({
      from: mail.from,
      to: data.email,
      subject: `${subject} · #${id.slice(0, 8).toUpperCase()}`,
      text: `Hello ${data.customer_name},\n\n${message}\n\nView your request in My custom orders on CC Art Works.`,
    });
    return true;
  } catch {
    return false;
  }
}
