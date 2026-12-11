import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../types';
import { body, bad, id, notFound, slugify, intParam, likePattern, nowIso } from '../lib/http';
import { requireRole } from '../middleware/auth';
import { applyItemStatus, ALL_STATUSES, markPaymentPaid } from '../lib/orders';

export const admin = new Hono<AppEnv>();
admin.use('*', requireRole('admin'));

// ---------------------------------------------------------------- overview (all numbers computed live from D1)
admin.get('/overview', async (c) => {
  const db = c.env.DB;
  const days = intParam(c.req.query('days'), 30, 7, 365);
  const since = `-${days - 1} days`;
  const [sales, counts, daily, topProducts, byCategory, statusMix, pendingWork] = await Promise.all([
    db.prepare(`SELECT COALESCE(SUM(CASE WHEN payment_status='paid' THEN total END),0) AS paid_sales, COALESCE(SUM(CASE WHEN status NOT IN ('cancelled','returned') THEN total END),0) AS gross_sales,
                COUNT(*) AS orders, COALESCE(AVG(CASE WHEN status NOT IN ('cancelled','returned') THEN total END),0) AS avg_order FROM orders`).first(),
    db.prepare(`SELECT (SELECT COUNT(*) FROM users WHERE role_id = 3) AS customers, (SELECT COUNT(*) FROM sellers) AS sellers, (SELECT COUNT(*) FROM products WHERE status <> 'archived') AS products,
                (SELECT COALESCE(SUM(commission_amount),0) FROM seller_commissions WHERE status <> 'reversed') AS commission`).first(),
    db.prepare(`SELECT substr(created_at,1,10) AS day, COUNT(*) AS orders, COALESCE(SUM(CASE WHEN status NOT IN ('cancelled','returned') THEN total END),0) AS revenue
                FROM orders WHERE created_at >= date('now', ?) GROUP BY day ORDER BY day`).bind(since).all(),
    db.prepare(`SELECT oi.product_name AS name, SUM(oi.quantity) AS units, SUM(oi.line_total) AS revenue FROM order_items oi WHERE oi.fulfilment_status NOT IN ('cancelled','returned') GROUP BY oi.product_id ORDER BY revenue DESC LIMIT 5`).all(),
    db.prepare(`SELECT c.name, SUM(oi.line_total) AS revenue FROM order_items oi JOIN products p ON p.id = oi.product_id JOIN categories c ON c.id = p.category_id WHERE oi.fulfilment_status NOT IN ('cancelled','returned') GROUP BY c.id ORDER BY revenue DESC LIMIT 6`).all(),
    db.prepare(`SELECT status, COUNT(*) AS n FROM orders GROUP BY status`).all(),
    db.prepare(`SELECT (SELECT COUNT(*) FROM products WHERE status='pending') AS products_pending, (SELECT COUNT(*) FROM sellers WHERE verification_status='pending') AS sellers_pending,
                (SELECT COUNT(*) FROM orders WHERE refund_status='requested') AS refunds_pending, (SELECT COUNT(*) FROM payments WHERE status='pending') AS payments_pending`).first(),
  ]);
  return c.json({ sales, counts, daily: daily.results, top_products: topProducts.results, by_category: byCategory.results, status_mix: statusMix.results, pending: pendingWork, days });
});

// ---------------------------------------------------------------- sellers
admin.get('/sellers', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT s.id, s.business_name, s.owner_name, s.contact_email, s.contact_phone, s.verification_status, s.commission_rate, s.created_at, u.status AS user_status, st.name AS store_name,
            (SELECT COUNT(*) FROM products WHERE store_id = st.id AND status <> 'archived') AS products,
            COALESCE((SELECT SUM(gross_amount) FROM seller_commissions WHERE seller_id = s.id AND status <> 'reversed'),0) AS gross_sales
     FROM sellers s JOIN users u ON u.id = s.user_id LEFT JOIN stores st ON st.seller_id = s.id ORDER BY s.created_at DESC`,
  ).all();
  return c.json({ sellers: results });
});

const sellerUpdate = z.object({ verification_status: z.enum(['pending', 'verified', 'rejected', 'suspended']).optional(), commission_rate: z.number().min(0).max(0.5).optional() });

admin.patch('/sellers/:id', async (c) => {
  const sid = id(c);
  const d = await body(c, sellerUpdate);
  const s = await c.env.DB.prepare('SELECT user_id FROM sellers WHERE id = ?').bind(sid).first<{ user_id: number }>();
  if (!s) throw notFound('Seller not found');
  await c.env.DB.prepare('UPDATE sellers SET verification_status = COALESCE(?, verification_status), commission_rate = COALESCE(?, commission_rate) WHERE id = ?').bind(d.verification_status ?? null, d.commission_rate ?? null, sid).run();
  if (d.verification_status) {
    await c.env.DB.prepare(`INSERT INTO notifications (user_id, type, title, body) VALUES (?, 'account', ?, 'Your seller verification status was updated by an administrator.')`).bind(s.user_id, `Seller status: ${d.verification_status}`).run();
  }
  return c.json({ ok: true });
});

// ---------------------------------------------------------------- customers
admin.get('/customers', async (c) => {
  const q = c.req.query('q')?.trim();
  const { results } = await c.env.DB.prepare(
    `SELECT u.id, u.full_name, u.email, u.phone, u.status, u.created_at,
            (SELECT COUNT(*) FROM orders WHERE user_id = u.id) AS orders, COALESCE((SELECT SUM(total) FROM orders WHERE user_id = u.id AND status NOT IN ('cancelled','returned')),0) AS spent
     FROM users u WHERE u.role_id = 3 ${q ? `AND (u.full_name LIKE ?1 ESCAPE '\\' OR u.email LIKE ?1 ESCAPE '\\')` : ''} ORDER BY u.created_at DESC LIMIT 200`,
  ).bind(...(q ? [likePattern(q)] : [])).all();
  return c.json({ customers: results });
});

admin.patch('/users/:id/status', async (c) => {
  const uid = id(c);
  const d = await body(c, z.object({ status: z.enum(['active', 'suspended']) }));
  if (uid === c.get('user')!.id) throw bad('You cannot change your own status');
  const target = await c.env.DB.prepare('SELECT r.name AS role FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?').bind(uid).first<{ role: string }>();
  if (!target) throw notFound('User not found');
  if (target.role === 'admin') throw bad('Administrator accounts cannot be suspended here');
  // bump token_version so suspended users are signed out immediately
  await c.env.DB.prepare('UPDATE users SET status = ?, token_version = token_version + 1 WHERE id = ?').bind(d.status, uid).run();
  return c.json({ ok: true });
});

// ---------------------------------------------------------------- products & approval
admin.get('/products', async (c) => {
  const status = c.req.query('status');
  const { results } = await c.env.DB.prepare(
    `SELECT p.id, p.name, p.slug, p.sku, p.price, p.discount_price, p.status, p.is_sample, p.created_at, c.name AS category, st.name AS store, s.verification_status,
            (SELECT url FROM product_images WHERE product_id = p.id ORDER BY sort_order LIMIT 1) AS image
     FROM products p JOIN categories c ON c.id = p.category_id JOIN stores st ON st.id = p.store_id JOIN sellers s ON s.id = st.seller_id
     WHERE p.status <> 'archived' ${status ? 'AND p.status = ?' : ''} ORDER BY (p.status = 'pending') DESC, p.created_at DESC LIMIT 300`,
  ).bind(...(status ? [status] : [])).all();
  return c.json({ products: results });
});

admin.patch('/products/:id/status', async (c) => {
  const pid = id(c);
  const d = await body(c, z.object({ status: z.enum(['approved', 'rejected', 'pending', 'archived']) }));
  const p = await c.env.DB.prepare(`SELECT p.id, p.name, s.verification_status, s.user_id FROM products p JOIN stores st ON st.id = p.store_id JOIN sellers s ON s.id = st.seller_id WHERE p.id = ?`).bind(pid).first<any>();
  if (!p) throw notFound('Product not found');
  if (d.status === 'approved' && p.verification_status !== 'verified') throw bad('Verify the seller before approving their products');
  await c.env.DB.prepare('UPDATE products SET status = ?, updated_at = ? WHERE id = ?').bind(d.status, nowIso(), pid).run();
  await c.env.DB.prepare(`INSERT INTO notifications (user_id, type, title, body) VALUES (?, 'product', ?, ?)`).bind(p.user_id, `Product ${d.status}: ${p.name}`, d.status === 'approved' ? 'Your product is now live on SMART21MARKET.' : 'Your product status was updated by an administrator.').run();
  return c.json({ ok: true });
});

// ---------------------------------------------------------------- categories
const catSchema = z.object({ name: z.string().trim().min(2).max(60), icon: z.string().trim().max(40).optional(), image_url: z.string().max(500).optional(), sort_order: z.number().int().min(0).max(999).optional(), active: z.boolean().optional() });

admin.get('/categories', async (c) => {
  const { results } = await c.env.DB.prepare(`SELECT c.*, (SELECT COUNT(*) FROM products WHERE category_id = c.id AND status <> 'archived') AS products FROM categories c ORDER BY sort_order`).all();
  return c.json({ categories: results });
});
admin.post('/categories', async (c) => {
  const d = await body(c, catSchema);
  const slug = slugify(d.name);
  if (await c.env.DB.prepare('SELECT 1 FROM categories WHERE slug = ? OR name = ?').bind(slug, d.name).first()) throw bad('A category with this name already exists');
  await c.env.DB.prepare('INSERT INTO categories (name, slug, icon, image_url, sort_order) VALUES (?, ?, ?, ?, ?)').bind(d.name, slug, d.icon ?? 'package', d.image_url ?? null, d.sort_order ?? 99).run();
  return c.json({ ok: true }, 201);
});
admin.put('/categories/:id', async (c) => {
  const d = await body(c, catSchema);
  await c.env.DB.prepare('UPDATE categories SET name = ?, icon = COALESCE(?, icon), image_url = COALESCE(?, image_url), sort_order = COALESCE(?, sort_order), active = COALESCE(?, active) WHERE id = ?')
    .bind(d.name, d.icon ?? null, d.image_url ?? null, d.sort_order ?? null, d.active === undefined ? null : d.active ? 1 : 0, id(c)).run();
  return c.json({ ok: true });
});
admin.delete('/categories/:id', async (c) => {
  const cid = id(c);
  const used = await c.env.DB.prepare('SELECT 1 FROM products WHERE category_id = ? LIMIT 1').bind(cid).first();
  if (used) throw bad('This category still has products. Deactivate it instead of deleting.');
  await c.env.DB.prepare('DELETE FROM categories WHERE id = ?').bind(cid).run();
  return c.json({ ok: true });
});

// ---------------------------------------------------------------- orders
admin.get('/orders', async (c) => {
  const status = c.req.query('status');
  const refund = c.req.query('refund');
  const conds: string[] = []; const args: unknown[] = [];
  if (status) { conds.push('o.status = ?'); args.push(status); }
  if (refund) { conds.push('o.refund_status = ?'); args.push(refund); }
  const { results } = await c.env.DB.prepare(
    `SELECT o.id, o.order_number, o.status, o.payment_status, o.refund_status, o.refund_reason, o.total, o.currency, o.created_at, o.contact_name, o.contact_email, o.ship_region,
            (SELECT COUNT(*) FROM order_items WHERE order_id = o.id) AS items, (SELECT provider FROM payments WHERE order_id = o.id LIMIT 1) AS provider
     FROM orders o ${conds.length ? 'WHERE ' + conds.join(' AND ') : ''} ORDER BY o.created_at DESC LIMIT 200`,
  ).bind(...args).all();
  return c.json({ orders: results });
});

admin.get('/orders/:id', async (c) => {
  const oid = id(c);
  const db = c.env.DB;
  const order = await db.prepare('SELECT * FROM orders WHERE id = ?').bind(oid).first();
  if (!order) throw notFound('Order not found');
  const [items, payments, tracking] = await Promise.all([
    db.prepare(`SELECT oi.*, st.name AS store_name FROM order_items oi JOIN stores st ON st.id = oi.store_id WHERE oi.order_id = ?`).bind(oid).all(),
    db.prepare('SELECT id, provider, mode, amount, currency, status, provider_reference, payer_phone, verified_at, created_at FROM payments WHERE order_id = ?').bind(oid).all(),
    db.prepare('SELECT status, note, location, carrier, tracking_ref, created_at FROM delivery_tracking WHERE order_id = ? ORDER BY created_at, id').bind(oid).all(),
  ]);
  return c.json({ order, items: items.results, payments: payments.results, tracking: tracking.results });
});

const statusSchema = z.object({ status: z.enum(ALL_STATUSES), note: z.string().trim().max(300).optional(), location: z.string().trim().max(120).optional(), carrier: z.string().trim().max(80).optional(), tracking_ref: z.string().trim().max(80).optional() });

admin.patch('/orders/:id/status', async (c) => {
  const oid = id(c);
  const d = await body(c, statusSchema);
  const res = await applyItemStatus(c.env.DB, { orderId: oid, newStatus: d.status, actorId: c.get('user')!.id, note: d.note, location: d.location, carrier: d.carrier, trackingRef: d.tracking_ref });
  if (res.changed === 0) throw bad('That status change is not allowed for this order right now');
  return c.json({ ok: true, ...res });
});

// ---------------------------------------------------------------- payments monitoring & manual verification
admin.get('/payments', async (c) => {
  const status = c.req.query('status');
  const { results } = await c.env.DB.prepare(
    `SELECT p.id, p.provider, p.mode, p.amount, p.currency, p.status, p.provider_reference, p.payer_phone, p.created_at, p.verified_at, o.order_number, o.id AS order_id
     FROM payments p JOIN orders o ON o.id = p.order_id ${status ? 'WHERE p.status = ?' : ''} ORDER BY p.created_at DESC LIMIT 200`,
  ).bind(...(status ? [status] : [])).all();
  const sum = await c.env.DB.prepare(`SELECT COALESCE(SUM(CASE WHEN status='paid' THEN amount END),0) AS paid, COALESCE(SUM(CASE WHEN status='pending' THEN amount END),0) AS pending, COUNT(CASE WHEN status='failed' THEN 1 END) AS failed FROM payments`).first();
  return c.json({ payments: results, summary: sum });
});

// Manual verification is only offered for offline methods (bank transfer / cash on delivery). Online methods can only be settled by their verified webhook.
admin.post('/payments/:id/verify', async (c) => {
  const pid = id(c);
  const d = await body(c, z.object({ reference: z.string().trim().min(3).max(100) }));
  const pay = await c.env.DB.prepare('SELECT provider, status FROM payments WHERE id = ?').bind(pid).first<{ provider: string; status: string }>();
  if (!pay) throw notFound('Payment not found');
  if (!['bank_transfer', 'cash_on_delivery'].includes(pay.provider)) throw bad('Only bank transfers and cash payments can be verified manually. Online payments are confirmed by the provider.');
  const ok = await markPaymentPaid(c.env.DB, pid, d.reference, { verified_by: c.get('user')!.id });
  if (!ok) throw bad('Payment is already marked as paid');
  return c.json({ ok: true });
});

// ---------------------------------------------------------------- refunds
admin.patch('/orders/:id/refund', async (c) => {
  const oid = id(c);
  const d = await body(c, z.object({ decision: z.enum(['approve', 'reject', 'complete']) }));
  const order = await c.env.DB.prepare('SELECT user_id, order_number, refund_status, payment_status FROM orders WHERE id = ?').bind(oid).first<any>();
  if (!order) throw notFound('Order not found');
  if (d.decision === 'approve' && order.refund_status !== 'requested') throw bad('No pending refund request');
  if (d.decision === 'reject' && order.refund_status !== 'requested') throw bad('No pending refund request');
  if (d.decision === 'complete' && order.refund_status !== 'approved') throw bad('Approve the refund first');
  const next = d.decision === 'approve' ? 'approved' : d.decision === 'reject' ? 'rejected' : 'completed';
  const stmts = [c.env.DB.prepare('UPDATE orders SET refund_status = ?, updated_at = ? WHERE id = ?').bind(next, nowIso(), oid)];
  if (d.decision === 'complete') {
    // The actual money movement happens with the payment provider/bank; this records that it was completed.
    stmts.push(c.env.DB.prepare(`UPDATE orders SET payment_status = 'refunded' WHERE id = ?`).bind(oid));
    stmts.push(c.env.DB.prepare(`UPDATE payments SET status = 'refunded' WHERE order_id = ? AND status = 'paid'`).bind(oid));
    stmts.push(c.env.DB.prepare(`UPDATE seller_commissions SET status = 'reversed' WHERE order_id = ?`).bind(oid));
  }
  stmts.push(c.env.DB.prepare(`INSERT INTO notifications (user_id, type, title, body, link) VALUES (?, 'refund', ?, ?, '/account/orders')`).bind(order.user_id, `Refund ${next} for ${order.order_number}`, 'Your refund request was updated.'));
  await c.env.DB.batch(stmts);
  return c.json({ ok: true, refund_status: next });
});

// ---------------------------------------------------------------- coupons / discounts
const couponSchema = z.object({
  code: z.string().trim().toUpperCase().min(3).max(30).regex(/^[A-Z0-9_-]+$/), type: z.enum(['percent', 'fixed']), value: z.number().int().min(1).max(1_000_000_000),
  min_subtotal: z.number().int().min(0).default(0), max_uses: z.number().int().min(1).nullable().optional(), expires_at: z.string().datetime().nullable().optional(), active: z.boolean().default(true),
}).refine((d) => d.type !== 'percent' || d.value <= 100, { message: 'Percent discounts cannot exceed 100', path: ['value'] });

admin.get('/coupons', async (c) => c.json({ coupons: (await c.env.DB.prepare('SELECT * FROM coupons ORDER BY created_at DESC').all()).results }));
admin.post('/coupons', async (c) => {
  const d = await body(c, couponSchema);
  if (await c.env.DB.prepare('SELECT 1 FROM coupons WHERE code = ?').bind(d.code).first()) throw bad('This code already exists');
  await c.env.DB.prepare('INSERT INTO coupons (code, type, value, min_subtotal, max_uses, expires_at, active) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(d.code, d.type, d.value, d.min_subtotal, d.max_uses ?? null, d.expires_at ?? null, d.active ? 1 : 0).run();
  return c.json({ ok: true }, 201);
});
admin.patch('/coupons/:id', async (c) => {
  const d = await body(c, z.object({ active: z.boolean() }));
  await c.env.DB.prepare('UPDATE coupons SET active = ? WHERE id = ?').bind(d.active ? 1 : 0, id(c)).run();
  return c.json({ ok: true });
});
admin.delete('/coupons/:id', async (c) => { await c.env.DB.prepare('DELETE FROM coupons WHERE id = ?').bind(id(c)).run(); return c.json({ ok: true }); });

// ---------------------------------------------------------------- banners
const bannerSchema = z.object({ title: z.string().trim().min(2).max(100), subtitle: z.string().trim().max(200).optional(), link: z.string().trim().max(200).optional(), image_url: z.string().max(500).optional(), sort_order: z.number().int().min(0).max(99).default(0), active: z.boolean().default(true) });
admin.get('/banners', async (c) => c.json({ banners: (await c.env.DB.prepare('SELECT * FROM banners ORDER BY sort_order').all()).results }));
admin.post('/banners', async (c) => {
  const d = await body(c, bannerSchema);
  await c.env.DB.prepare('INSERT INTO banners (title, subtitle, link, image_url, sort_order, active) VALUES (?, ?, ?, ?, ?, ?)').bind(d.title, d.subtitle ?? null, d.link ?? null, d.image_url ?? null, d.sort_order, d.active ? 1 : 0).run();
  return c.json({ ok: true }, 201);
});
admin.patch('/banners/:id', async (c) => {
  const d = await body(c, z.object({ active: z.boolean() }));
  await c.env.DB.prepare('UPDATE banners SET active = ? WHERE id = ?').bind(d.active ? 1 : 0, id(c)).run();
  return c.json({ ok: true });
});
admin.delete('/banners/:id', async (c) => { await c.env.DB.prepare('DELETE FROM banners WHERE id = ?').bind(id(c)).run(); return c.json({ ok: true }); });

// ---------------------------------------------------------------- delivery zones & platform settings
admin.get('/delivery-zones', async (c) => c.json({ zones: (await c.env.DB.prepare('SELECT * FROM delivery_zones ORDER BY fee').all()).results }));
admin.put('/delivery-zones/:id', async (c) => {
  const d = await body(c, z.object({ fee: z.number().int().min(0).max(1_000_000), free_over: z.number().int().min(0).nullable(), eta_days: z.string().trim().max(20), active: z.boolean() }));
  await c.env.DB.prepare('UPDATE delivery_zones SET fee = ?, free_over = ?, eta_days = ?, active = ? WHERE id = ?').bind(d.fee, d.free_over, d.eta_days, d.active ? 1 : 0, id(c)).run();
  return c.json({ ok: true });
});
admin.post('/delivery-zones', async (c) => {
  const d = await body(c, z.object({ region: z.string().trim().min(2).max(80), fee: z.number().int().min(0).max(1_000_000), free_over: z.number().int().min(0).nullable().optional(), eta_days: z.string().trim().max(20).default('2-4') }));
  if (await c.env.DB.prepare('SELECT 1 FROM delivery_zones WHERE region = ? COLLATE NOCASE').bind(d.region).first()) throw bad('Zone already exists');
  await c.env.DB.prepare('INSERT INTO delivery_zones (region, fee, free_over, eta_days) VALUES (?, ?, ?, ?)').bind(d.region, d.fee, d.free_over ?? null, d.eta_days).run();
  return c.json({ ok: true }, 201);
});

const SETTING_KEYS = ['site_name', 'tagline', 'default_commission_rate', 'support_email', 'support_phone', 'company_address'] as const;
admin.get('/settings', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT key, value FROM settings').all<{ key: string; value: string }>();
  return c.json({ settings: Object.fromEntries(results.map((r) => [r.key, r.value])), editable: SETTING_KEYS });
});
admin.put('/settings', async (c) => {
  const d = await body(c, z.record(z.string(), z.string().max(300)));
  const stmts = Object.entries(d).filter(([k]) => (SETTING_KEYS as readonly string[]).includes(k)).map(([k, v]) =>
    c.env.DB.prepare(`INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = ?`).bind(k, v, nowIso()));
  if (stmts.length) await c.env.DB.batch(stmts);
  return c.json({ ok: true });
});

// ---------------------------------------------------------------- reports
admin.get('/reports', async (c) => {
  const days = intParam(c.req.query('days'), 30, 7, 365);
  const since = `-${days - 1} days`;
  const db = c.env.DB;
  const [daily, stores, methods, summary] = await Promise.all([
    db.prepare(`SELECT substr(created_at,1,10) AS day, COUNT(*) AS orders, COALESCE(SUM(CASE WHEN status NOT IN ('cancelled','returned') THEN total END),0) AS revenue FROM orders WHERE created_at >= date('now', ?) GROUP BY day ORDER BY day`).bind(since).all(),
    db.prepare(`SELECT st.name AS store, SUM(oi.line_total) AS gross, SUM(sc.commission_amount) AS commission, SUM(oi.quantity) AS units
                FROM order_items oi JOIN stores st ON st.id = oi.store_id LEFT JOIN seller_commissions sc ON sc.order_item_id = oi.id AND sc.status <> 'reversed'
                JOIN orders o ON o.id = oi.order_id WHERE oi.fulfilment_status NOT IN ('cancelled','returned') AND o.created_at >= date('now', ?) GROUP BY st.id ORDER BY gross DESC`).bind(since).all(),
    db.prepare(`SELECT provider, COUNT(*) AS payments, COALESCE(SUM(CASE WHEN status='paid' THEN amount END),0) AS paid FROM payments WHERE created_at >= date('now', ?) GROUP BY provider ORDER BY paid DESC`).bind(since).all(),
    db.prepare(`SELECT COUNT(*) AS orders, COALESCE(SUM(CASE WHEN status NOT IN ('cancelled','returned') THEN total END),0) AS revenue, COALESCE(SUM(discount_total),0) AS discounts, COALESCE(SUM(delivery_fee),0) AS delivery
                FROM orders WHERE created_at >= date('now', ?)`).bind(since).first(),
  ]);
  return c.json({ days, daily: daily.results, by_store: stores.results, by_payment_method: methods.results, summary });
});
