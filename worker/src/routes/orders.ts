import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../types';
import { body, bad, emailSchema, id, notFound, phoneSchema, HttpError, nowIso } from '../lib/http';
import { requireAuth } from '../middleware/auth';
import { rateLimit } from '../middleware/ratelimit';
import { resolveCart, loadCartLines, validateCoupon, deliveryFee } from '../lib/cart';
import { orderNumber, STATUS_LABELS } from '../lib/orders';
import { PROVIDERS, providerStatus, type ProviderId } from '../lib/payments';

export const orders = new Hono<AppEnv>();
orders.use('*', requireAuth);

orders.get('/payment-methods', (c) => c.json({ mode: c.env.PAYMENT_MODE, methods: providerStatus(c.env) }));

const quoteSchema = z.object({ region: z.string().trim().max(80).optional(), delivery_method: z.string().max(20).default('standard') });

orders.post('/quote', async (c) => {
  const data = await body(c, quoteSchema);
  const cartInfo = await resolveCart(c, false);
  if (!cartInfo) throw bad('Your cart is empty');
  const lines = await loadCartLines(c.env.DB, cartInfo.id);
  const subtotal = lines.reduce((s, l) => s + l.line_total, 0);
  const { coupon, discount } = await validateCoupon(c.env.DB, cartInfo.couponCode, subtotal);
  const d = await deliveryFee(c.env.DB, data.region, data.delivery_method, subtotal - discount);
  return c.json({ subtotal, discount, delivery_fee: d.fee, delivery_eta: d.eta, total: subtotal - discount + d.fee, coupon });
});

const placeSchema = z.object({
  contact: z.object({ name: z.string().trim().min(2).max(100), email: emailSchema, phone: phoneSchema }),
  address: z.object({
    full_name: z.string().trim().min(2).max(100), phone: phoneSchema, line1: z.string().trim().min(3).max(200), line2: z.string().trim().max(200).optional(),
    city: z.string().trim().min(2).max(80), region: z.string().trim().min(2).max(80), country: z.string().trim().min(2).max(60).default('Tanzania'),
  }),
  delivery_method: z.enum(['standard', 'express', 'pickup']),
  payment_provider: z.enum(['mpesa', 'tigopesa', 'airtelmoney', 'halopesa', 'bank_transfer', 'card', 'cash_on_delivery']),
  payer_phone: phoneSchema.optional(),
  notes: z.string().trim().max(500).optional(),
  save_address: z.boolean().optional(),
});

orders.post('/', rateLimit('place-order', 10, 600), async (c) => {
  const user = c.get('user')!;
  const data = await body(c, placeSchema);
  const db = c.env.DB;
  const provider = PROVIDERS[data.payment_provider as ProviderId];
  if (provider.needsPhone && !data.payer_phone) throw bad(`Enter the ${provider.label} phone number to pay with`);

  const cartInfo = await resolveCart(c, false);
  if (!cartInfo) throw bad('Your cart is empty');
  const lines = await loadCartLines(db, cartInfo.id);
  if (lines.length === 0) throw bad('Your cart is empty');
  for (const l of lines) {
    if (l.quantity > l.stock) throw bad(l.stock === 0 ? `"${l.name}" is out of stock` : `Only ${l.stock} of "${l.name}" left in stock`);
  }

  // Prices, discounts and fees are ALWAYS recomputed on the server — the browser's numbers are never trusted.
  const subtotal = lines.reduce((s, l) => s + l.line_total, 0);
  const { coupon, discount, error: couponError } = await validateCoupon(db, cartInfo.couponCode, subtotal);
  if (cartInfo.couponCode && couponError) throw bad(couponError);
  const d = await deliveryFee(db, data.address.region, data.delivery_method, subtotal - discount);
  const total = subtotal - discount + d.fee;
  const number = orderNumber();
  const currency = c.env.DEFAULT_CURRENCY || 'TZS';
  const ts = nowIso();

  const stmts: D1PreparedStatement[] = [
    db.prepare(
      `INSERT INTO orders (order_number, user_id, status, payment_status, subtotal, discount_total, delivery_fee, total, currency, coupon_code, delivery_method,
        contact_name, contact_email, contact_phone, ship_name, ship_phone, ship_line1, ship_line2, ship_city, ship_region, ship_country, notes, created_at, updated_at)
       VALUES (?, ?, 'confirmed', 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(number, user.id, subtotal, discount, d.fee, total, currency, coupon?.code ?? null, data.delivery_method,
      data.contact.name, data.contact.email, data.contact.phone, data.address.full_name, data.address.phone, data.address.line1, data.address.line2 ?? null,
      data.address.city, data.address.region, data.address.country, data.notes ?? null, ts, ts),
  ];
  const orderIdSql = '(SELECT id FROM orders WHERE order_number = ?)';
  for (const l of lines) {
    const label = [l.color, l.size].filter(Boolean).join(' / ') || null;
    stmts.push(
      db.prepare(`INSERT INTO order_items (order_id, product_id, variant_id, store_id, product_name, variant_label, image_url, unit_price, quantity, line_total) VALUES (${orderIdSql}, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(number, l.product_id, l.variant_id, l.store_id, l.name, label, l.image_url, l.unit_price, l.quantity, l.line_total),
      // inventory.quantity has CHECK(quantity >= 0): an oversell makes the whole batch fail and roll back atomically
      db.prepare('UPDATE inventory SET quantity = quantity - ?, updated_at = ? WHERE variant_id = ?').bind(l.quantity, ts, l.variant_id),
    );
  }
  // seller commissions (one row per item, using the seller's own rate)
  stmts.push(
    db.prepare(
      `INSERT INTO seller_commissions (seller_id, order_id, order_item_id, gross_amount, commission_rate, commission_amount, net_amount, status)
       SELECT s.id, oi.order_id, oi.id, oi.line_total, s.commission_rate, CAST(ROUND(oi.line_total * s.commission_rate) AS INTEGER),
              oi.line_total - CAST(ROUND(oi.line_total * s.commission_rate) AS INTEGER), 'pending'
       FROM order_items oi JOIN stores st ON st.id = oi.store_id JOIN sellers s ON s.id = st.seller_id
       WHERE oi.order_id = ${orderIdSql}`,
    ).bind(number),
    db.prepare(`INSERT INTO payments (order_id, provider, mode, amount, currency, status, payer_phone) VALUES (${orderIdSql}, ?, ?, ?, ?, 'pending', ?)`)
      .bind(number, data.payment_provider, c.env.PAYMENT_MODE, total, currency, data.payer_phone ?? null),
    db.prepare(`INSERT INTO delivery_tracking (order_id, status, note, created_by) VALUES (${orderIdSql}, 'confirmed', 'Order placed and confirmed', ?)`).bind(number, user.id),
    db.prepare(`INSERT INTO notifications (user_id, type, title, body, link) VALUES (?, 'order', ?, 'We received your order and will start preparing it.', ?)`)
      .bind(user.id, `Order ${number} confirmed`, `/account/orders`),
    db.prepare('DELETE FROM cart_items WHERE cart_id = ?').bind(cartInfo.id),
    db.prepare('UPDATE carts SET coupon_code = NULL WHERE id = ?').bind(cartInfo.id),
  );
  if (coupon) stmts.push(db.prepare('UPDATE coupons SET used_count = used_count + 1 WHERE id = ?').bind(coupon.id));
  if (data.save_address) {
    stmts.push(db.prepare(`INSERT INTO addresses (user_id, label, full_name, phone, line1, line2, city, region, country) VALUES (?, 'Saved at checkout', ?, ?, ?, ?, ?, ?, ?)`)
      .bind(user.id, data.address.full_name, data.address.phone, data.address.line1, data.address.line2 ?? null, data.address.city, data.address.region, data.address.country));
  }
  try {
    await db.batch(stmts);
  } catch (e: any) {
    if (String(e?.message ?? e).includes('CHECK constraint')) throw new HttpError(409, 'Some items just sold out. Please review your cart and try again.');
    throw e;
  }

  const orderRow = await db.prepare('SELECT id FROM orders WHERE order_number = ?').bind(number).first<{ id: number }>();
  const payRow = await db.prepare('SELECT id FROM payments WHERE order_id = ?').bind(orderRow!.id).first<{ id: number }>();

  // Start the payment. In sandbox mode (or when credentials are missing) nothing is contacted and the payment stays PENDING.
  const live = c.env.PAYMENT_MODE === 'live' && provider.requiredSecrets.every((k) => !!c.env[k]);
  let payment = { status: 'pending' as 'pending' | 'failed', message: '', redirect_url: undefined as string | undefined, mode: live || provider.requiredSecrets.length === 0 ? (live ? 'live' : 'manual') : 'sandbox' };
  if (live || provider.requiredSecrets.length === 0) {
    const origin = new URL(c.req.url).origin;
    const res = await provider.initiate(c.env, {
      orderNumber: number, amount: total, currency, payerPhone: data.payer_phone, customerEmail: data.contact.email,
      returnUrl: `${c.env.ALLOWED_ORIGIN || origin}/order/${number}`,
    });
    payment = { status: res.status, message: res.message, redirect_url: res.redirectUrl, mode: payment.mode };
    await db.prepare('UPDATE payments SET provider_reference = ?, raw_response = ?, status = ? WHERE id = ?')
      .bind(res.reference, res.raw ? JSON.stringify(res.raw).slice(0, 2000) : null, res.status, payRow!.id).run();
  } else {
    payment.message = `SANDBOX MODE: no real payment was taken and none was simulated. Your order is saved with payment PENDING. Add live ${provider.label} credentials to enable real payments.`;
    await db.prepare('UPDATE payments SET provider_reference = ? WHERE id = ?').bind(`SANDBOX-${number}`, payRow!.id).run();
  }

  return c.json({ order: { id: orderRow!.id, order_number: number, total, currency, status: 'confirmed', payment_status: 'pending' }, payment }, 201);
});

// ---------------------------------------------------------------- customer order history / tracking
orders.get('/', async (c) => {
  const user = c.get('user')!;
  const { results } = await c.env.DB.prepare(
    `SELECT o.id, o.order_number, o.status, o.payment_status, o.total, o.currency, o.created_at,
            (SELECT COUNT(*) FROM order_items WHERE order_id = o.id) AS item_count,
            (SELECT image_url FROM order_items WHERE order_id = o.id LIMIT 1) AS image
     FROM orders o WHERE o.user_id = ? ORDER BY o.created_at DESC LIMIT 100`,
  ).bind(user.id).all();
  return c.json({ orders: results });
});

orders.get('/number/:number', async (c) => {
  const user = c.get('user')!;
  const row = await c.env.DB.prepare('SELECT id FROM orders WHERE order_number = ? AND user_id = ?').bind(c.req.param('number'), user.id).first<{ id: number }>();
  if (!row) throw notFound('Order not found');
  return c.redirect(`/api/orders/${row.id}`);
});

orders.get('/:id', async (c) => {
  const user = c.get('user')!;
  const orderId = id(c);
  const db = c.env.DB;
  // customers only ever see their own orders
  const order = await db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').bind(orderId, user.id).first<any>();
  if (!order) throw notFound('Order not found');
  const [items, payments, tracking] = await Promise.all([
    db.prepare(`SELECT oi.id, oi.product_id, oi.product_name, oi.variant_label, oi.image_url, oi.unit_price, oi.quantity, oi.line_total, oi.fulfilment_status, st.name AS store_name, p.slug
                FROM order_items oi JOIN stores st ON st.id = oi.store_id JOIN products p ON p.id = oi.product_id WHERE oi.order_id = ?`).bind(orderId).all(),
    db.prepare('SELECT provider, mode, amount, currency, status, provider_reference, created_at, verified_at FROM payments WHERE order_id = ?').bind(orderId).all(),
    db.prepare('SELECT status, note, location, carrier, tracking_ref, created_at FROM delivery_tracking WHERE order_id = ? ORDER BY created_at, id').bind(orderId).all<any>(),
  ]);
  return c.json({
    order, items: items.results, payments: payments.results,
    tracking: tracking.results.map((t: any) => ({ ...t, label: STATUS_LABELS[t.status] ?? t.status })),
  });
});

orders.post('/:id/cancel', async (c) => {
  const user = c.get('user')!;
  const orderId = id(c);
  const order = await c.env.DB.prepare('SELECT id, status, payment_status FROM orders WHERE id = ? AND user_id = ?').bind(orderId, user.id).first<any>();
  if (!order) throw notFound('Order not found');
  if (!['confirmed', 'processing'].includes(order.status)) throw bad('This order can no longer be cancelled');
  const { applyItemStatus } = await import('../lib/orders');
  await applyItemStatus(c.env.DB, { orderId, newStatus: 'cancelled', actorId: user.id, note: 'Cancelled by customer' });
  if (order.payment_status === 'paid') await c.env.DB.prepare(`UPDATE orders SET refund_status = 'requested', refund_reason = 'Cancelled by customer' WHERE id = ?`).bind(orderId).run();
  return c.json({ ok: true });
});

const refundSchema = z.object({ reason: z.string().trim().min(5).max(500) });

orders.post('/:id/refund-request', async (c) => {
  const user = c.get('user')!;
  const orderId = id(c);
  const data = await body(c, refundSchema);
  const order = await c.env.DB.prepare('SELECT status, payment_status, refund_status FROM orders WHERE id = ? AND user_id = ?').bind(orderId, user.id).first<any>();
  if (!order) throw notFound('Order not found');
  if (order.refund_status !== 'none') throw bad('A refund has already been requested for this order');
  if (!['delivered', 'returned'].includes(order.status)) throw bad('Refunds can be requested once the order is delivered');
  await c.env.DB.prepare(`UPDATE orders SET refund_status = 'requested', refund_reason = ?, updated_at = ? WHERE id = ?`).bind(data.reason, nowIso(), orderId).run();
  return c.json({ ok: true });
});
