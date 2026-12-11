import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../types';
import { body, bad, id, notFound, slugify, intParam, nowIso, HttpError } from '../lib/http';
import { requireSeller } from '../middleware/auth';
import { applyItemStatus, ALL_STATUSES } from '../lib/orders';
import { randomToken } from '../lib/crypto';

export const seller = new Hono<AppEnv>();
seller.use('*', requireSeller);

// Everything below is scoped by the store/seller id taken from the authenticated session (never from the request).

seller.get('/overview', async (c) => {
  const u = c.get('user')!;
  const db = c.env.DB;
  const [totals, productCount, lowStock, earnings, series, recent] = await Promise.all([
    db.prepare(`SELECT COALESCE(SUM(oi.line_total),0) AS revenue, COUNT(DISTINCT oi.order_id) AS orders, COALESCE(SUM(oi.quantity),0) AS units
                FROM order_items oi WHERE oi.store_id = ? AND oi.fulfilment_status NOT IN ('cancelled','returned')`).bind(u.storeId).first(),
    db.prepare(`SELECT COUNT(*) AS total, SUM(status='approved') AS approved, SUM(status='pending') AS pending FROM products WHERE store_id = ? AND status <> 'archived'`).bind(u.storeId).first(),
    db.prepare(`SELECT COUNT(*) AS n FROM inventory i JOIN product_variants v ON v.id = i.variant_id JOIN products p ON p.id = v.product_id
                WHERE p.store_id = ? AND p.status <> 'archived' AND v.active = 1 AND i.quantity <= i.low_stock_threshold`).bind(u.storeId).first<{ n: number }>(),
    db.prepare(`SELECT COALESCE(SUM(CASE WHEN status='earned' THEN net_amount END),0) AS available, COALESCE(SUM(CASE WHEN status='pending' THEN net_amount END),0) AS pending,
                COALESCE(SUM(CASE WHEN status='paid_out' THEN net_amount END),0) AS paid_out, COALESCE(SUM(CASE WHEN status IN ('earned','pending','paid_out') THEN commission_amount END),0) AS commission
                FROM seller_commissions WHERE seller_id = ?`).bind(u.sellerId).first(),
    db.prepare(`SELECT substr(o.created_at,1,10) AS day, SUM(oi.line_total) AS revenue, COUNT(DISTINCT o.id) AS orders
                FROM order_items oi JOIN orders o ON o.id = oi.order_id
                WHERE oi.store_id = ? AND oi.fulfilment_status NOT IN ('cancelled','returned') AND o.created_at >= date('now','-13 days')
                GROUP BY day ORDER BY day`).bind(u.storeId).all(),
    db.prepare(`SELECT o.id, o.order_number, o.created_at, o.status, SUM(oi.line_total) AS amount FROM orders o JOIN order_items oi ON oi.order_id = o.id
                WHERE oi.store_id = ? GROUP BY o.id ORDER BY o.created_at DESC LIMIT 5`).bind(u.storeId).all(),
  ]);
  const seller = await db.prepare('SELECT verification_status, commission_rate FROM sellers WHERE id = ?').bind(u.sellerId).first();
  return c.json({ totals, products: productCount, low_stock: lowStock?.n ?? 0, earnings, daily: series.results, recent_orders: recent.results, seller });
});

// ---------------------------------------------------------------- store profile
const storeSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).optional(),
  logo_key: z.string().max(200).regex(/^u\d+\/[\w.-]+$/, 'Invalid logo').nullable().optional(),
  contact_phone: z.string().trim().min(7).max(20).optional(),
});

seller.get('/store', async (c) => {
  const u = c.get('user')!;
  const row = await c.env.DB.prepare(
    `SELECT st.id, st.name, st.slug, st.description, st.logo_key, s.business_name, s.owner_name, s.contact_email, s.contact_phone, s.verification_status, s.commission_rate
     FROM stores st JOIN sellers s ON s.id = st.seller_id WHERE st.id = ?`,
  ).bind(u.storeId).first();
  return c.json({ store: row });
});

seller.put('/store', async (c) => {
  const u = c.get('user')!;
  const d = await body(c, storeSchema);
  // a seller may only reference logos uploaded under their own user folder
  if (d.logo_key && !d.logo_key.startsWith(`u${u.id}/`)) throw bad('Invalid logo');
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE stores SET name = ?, description = ?, logo_key = ? WHERE id = ?').bind(d.name, d.description ?? null, d.logo_key ?? null, u.storeId),
    ...(d.contact_phone ? [c.env.DB.prepare('UPDATE sellers SET contact_phone = ? WHERE id = ?').bind(d.contact_phone, u.sellerId)] : []),
  ]);
  return c.json({ ok: true });
});

// ---------------------------------------------------------------- products
const imageUrl = z.string().max(500).refine((s) => s.startsWith('/api/media/') || s.startsWith('/samples/') || /^https:\/\//.test(s), 'Image must be an uploaded file or an https URL');

const productSchema = z.object({
  name: z.string().trim().min(3).max(150),
  description: z.string().trim().min(10).max(5000),
  category_id: z.number().int().positive(),
  brand_id: z.number().int().positive().nullable().optional(),
  new_brand: z.string().trim().min(2).max(60).optional(),
  price: z.number().int().min(1).max(1_000_000_000),
  discount_price: z.number().int().min(0).nullable().optional(),
  sku: z.string().trim().min(3).max(40).regex(/^[A-Za-z0-9._-]+$/).optional(),
  specs: z.record(z.string().max(60), z.string().max(300)).default({}),
  images: z.array(imageUrl).min(1, 'Add at least one image').max(8),
  flash_sale_ends_at: z.string().datetime().nullable().optional(),
  variants: z.array(z.object({
    id: z.number().int().positive().optional(),
    color: z.string().trim().max(30).nullable().optional(),
    color_hex: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
    size: z.string().trim().max(20).nullable().optional(),
    price_delta: z.number().int().min(-1_000_000_000).max(1_000_000_000).default(0),
    quantity: z.number().int().min(0).max(1_000_000),
  })).min(1).max(60),
}).refine((d) => d.discount_price == null || d.discount_price <= d.price, { message: 'Discount price cannot exceed the price', path: ['discount_price'] });

seller.get('/products', async (c) => {
  const u = c.get('user')!;
  const { results } = await c.env.DB.prepare(
    `SELECT p.id, p.name, p.slug, p.sku, p.price, p.discount_price, p.status, p.sold_count, p.created_at,
            (SELECT url FROM product_images WHERE product_id = p.id ORDER BY sort_order LIMIT 1) AS image,
            c.name AS category,
            COALESCE((SELECT SUM(i.quantity) FROM product_variants v JOIN inventory i ON i.variant_id = v.id WHERE v.product_id = p.id AND v.active = 1), 0) AS stock
     FROM products p JOIN categories c ON c.id = p.category_id WHERE p.store_id = ? AND p.status <> 'archived' ORDER BY p.created_at DESC`,
  ).bind(u.storeId).all();
  return c.json({ products: results });
});

async function ownProduct(c: any, productId: number) {
  const p = await c.env.DB.prepare('SELECT * FROM products WHERE id = ? AND store_id = ?').bind(productId, c.get('user').storeId).first();
  if (!p) throw notFound('Product not found'); // 404 (not 403) so IDs of other stores are not revealed
  return p;
}

seller.get('/products/:id', async (c) => {
  const p: any = await ownProduct(c, id(c));
  const [images, variants] = await Promise.all([
    c.env.DB.prepare('SELECT url FROM product_images WHERE product_id = ? ORDER BY sort_order').bind(p.id).all<{ url: string }>(),
    c.env.DB.prepare(`SELECT v.id, v.color, v.color_hex, v.size, v.price_delta, COALESCE(i.quantity,0) AS quantity FROM product_variants v LEFT JOIN inventory i ON i.variant_id = v.id WHERE v.product_id = ? AND v.active = 1 ORDER BY v.id`).bind(p.id).all(),
  ]);
  return c.json({ product: { ...p, specs: JSON.parse(p.specs_json || '{}') }, images: images.results.map((i) => i.url), variants: variants.results });
});

async function resolveBrand(db: D1Database, d: z.infer<typeof productSchema>): Promise<number | null> {
  if (d.new_brand) {
    const slug = slugify(d.new_brand);
    await db.prepare('INSERT OR IGNORE INTO brands (name, slug) VALUES (?, ?)').bind(d.new_brand, slug).run();
    const b = await db.prepare('SELECT id FROM brands WHERE slug = ?').bind(slug).first<{ id: number }>();
    return b?.id ?? null;
  }
  if (d.brand_id) {
    const b = await db.prepare('SELECT id FROM brands WHERE id = ?').bind(d.brand_id).first();
    if (!b) throw bad('Unknown brand');
    return d.brand_id;
  }
  return null;
}

seller.post('/products', async (c) => {
  const u = c.get('user')!;
  const d = await body(c, productSchema);
  const db = c.env.DB;
  const cat = await db.prepare('SELECT id FROM categories WHERE id = ? AND active = 1').bind(d.category_id).first();
  if (!cat) throw bad('Unknown category');
  const brandId = await resolveBrand(db, d);
  let slug = slugify(d.name);
  if (await db.prepare('SELECT 1 FROM products WHERE slug = ?').bind(slug).first()) slug = `${slug}-${randomToken(3).toLowerCase().replace(/[^a-z0-9]/g, 'x')}`;
  const sku = d.sku ?? `S21-${randomToken(5).toUpperCase().replace(/[^A-Z0-9]/g, 'X')}`;
  if (await db.prepare('SELECT 1 FROM products WHERE sku = ?').bind(sku).first()) throw new HttpError(409, 'SKU already exists');

  const ins = await db.prepare(
    `INSERT INTO products (store_id, category_id, brand_id, name, slug, description, price, discount_price, sku, specs_json, status, flash_sale_ends_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
  ).bind(u.storeId, d.category_id, brandId, d.name, slug, d.description, d.price, d.discount_price ?? null, sku, JSON.stringify(d.specs), d.flash_sale_ends_at ?? null).run();
  const productId = ins.meta.last_row_id as number;
  await writeImagesAndVariants(db, productId, sku, d);
  return c.json({ id: productId, slug, status: 'pending', message: 'Product submitted. It will go live once an administrator approves it.' }, 201);
});

async function writeImagesAndVariants(db: D1Database, productId: number, sku: string, d: z.infer<typeof productSchema>) {
  const stmts: D1PreparedStatement[] = [db.prepare('DELETE FROM product_images WHERE product_id = ?').bind(productId)];
  d.images.forEach((url, i) => stmts.push(db.prepare('INSERT INTO product_images (product_id, url, alt, sort_order) VALUES (?, ?, ?, ?)').bind(productId, url, d.name, i)));
  await db.batch(stmts);

  const existing = await db.prepare('SELECT id FROM product_variants WHERE product_id = ?').bind(productId).all<{ id: number }>();
  const existingIds = new Set(existing.results.map((v) => v.id));
  const keep = new Set<number>();
  let n = existing.results.length;
  for (const v of d.variants) {
    if (v.id && existingIds.has(v.id)) {
      keep.add(v.id);
      await db.batch([
        db.prepare('UPDATE product_variants SET color = ?, color_hex = ?, size = ?, price_delta = ?, active = 1 WHERE id = ? AND product_id = ?').bind(v.color ?? null, v.color_hex ?? null, v.size ?? null, v.price_delta, v.id, productId),
        db.prepare(`INSERT INTO inventory (variant_id, quantity) VALUES (?, ?) ON CONFLICT(variant_id) DO UPDATE SET quantity = excluded.quantity, updated_at = ?`).bind(v.id, v.quantity, nowIso()),
      ]);
    } else {
      n++;
      const r = await db.prepare('INSERT INTO product_variants (product_id, sku, color, color_hex, size, price_delta) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(productId, `${sku}-${n}-${randomToken(2).toLowerCase().replace(/[^a-z0-9]/g, 'x')}`, v.color ?? null, v.color_hex ?? null, v.size ?? null, v.price_delta).run();
      const vid = r.meta.last_row_id as number;
      keep.add(vid);
      await db.prepare('INSERT INTO inventory (variant_id, quantity) VALUES (?, ?)').bind(vid, v.quantity).run();
    }
  }
  // variants that were removed from the form are deactivated (kept for order history)
  for (const eid of existingIds) if (!keep.has(eid)) await db.prepare('UPDATE product_variants SET active = 0 WHERE id = ?').bind(eid).run();
}

seller.put('/products/:id', async (c) => {
  const u = c.get('user')!;
  const existing: any = await ownProduct(c, id(c));
  const d = await body(c, productSchema);
  const db = c.env.DB;
  const cat = await db.prepare('SELECT id FROM categories WHERE id = ? AND active = 1').bind(d.category_id).first();
  if (!cat) throw bad('Unknown category');
  const brandId = await resolveBrand(db, d);
  // changes to what customers read (name/description/category) send the product back through approval
  const contentChanged = existing.name !== d.name || existing.description !== d.description || existing.category_id !== d.category_id;
  const status = contentChanged && existing.status === 'approved' ? 'pending' : existing.status === 'rejected' ? 'pending' : existing.status;
  await db.prepare(
    `UPDATE products SET category_id = ?, brand_id = ?, name = ?, description = ?, price = ?, discount_price = ?, specs_json = ?, status = ?, flash_sale_ends_at = ?, updated_at = ? WHERE id = ? AND store_id = ?`,
  ).bind(d.category_id, brandId, d.name, d.description, d.price, d.discount_price ?? null, JSON.stringify(d.specs), status, d.flash_sale_ends_at ?? null, nowIso(), existing.id, u.storeId).run();
  await writeImagesAndVariants(db, existing.id, existing.sku, d);
  return c.json({ ok: true, status });
});

seller.delete('/products/:id', async (c) => {
  const u = c.get('user')!;
  const p: any = await ownProduct(c, id(c));
  const used = await c.env.DB.prepare('SELECT 1 FROM order_items WHERE product_id = ? LIMIT 1').bind(p.id).first();
  if (used) {
    // has order history: archive instead of delete so past orders stay intact
    await c.env.DB.prepare(`UPDATE products SET status = 'archived', updated_at = ? WHERE id = ? AND store_id = ?`).bind(nowIso(), p.id, u.storeId).run();
    return c.json({ ok: true, archived: true });
  }
  await c.env.DB.prepare('DELETE FROM products WHERE id = ? AND store_id = ?').bind(p.id, u.storeId).run();
  return c.json({ ok: true, deleted: true });
});

// ---------------------------------------------------------------- inventory
seller.get('/inventory', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT v.id AS variant_id, p.id AS product_id, p.name, v.sku, v.color, v.size, i.quantity, i.low_stock_threshold
     FROM product_variants v JOIN products p ON p.id = v.product_id JOIN inventory i ON i.variant_id = v.id
     WHERE p.store_id = ? AND p.status <> 'archived' AND v.active = 1 ORDER BY (i.quantity <= i.low_stock_threshold) DESC, i.quantity ASC, p.name`,
  ).bind(c.get('user')!.storeId).all();
  return c.json({ items: results });
});

const stockSchema = z.object({ quantity: z.number().int().min(0).max(1_000_000), low_stock_threshold: z.number().int().min(0).max(10000).optional() });

seller.patch('/inventory/:variantId', async (c) => {
  const u = c.get('user')!;
  const vid = id(c, 'variantId');
  const d = await body(c, stockSchema);
  const own = await c.env.DB.prepare('SELECT v.id FROM product_variants v JOIN products p ON p.id = v.product_id WHERE v.id = ? AND p.store_id = ?').bind(vid, u.storeId).first();
  if (!own) throw notFound('Item not found');
  await c.env.DB.prepare(`UPDATE inventory SET quantity = ?, low_stock_threshold = COALESCE(?, low_stock_threshold), updated_at = ? WHERE variant_id = ?`).bind(d.quantity, d.low_stock_threshold ?? null, nowIso(), vid).run();
  return c.json({ ok: true });
});

// ---------------------------------------------------------------- orders
seller.get('/orders', async (c) => {
  const u = c.get('user')!;
  const status = c.req.query('status');
  const { results } = await c.env.DB.prepare(
    `SELECT o.id, o.order_number, o.created_at, o.payment_status, o.ship_name, o.ship_phone, o.ship_line1, o.ship_city, o.ship_region, o.delivery_method,
            MIN(oi.fulfilment_status) AS dummy, GROUP_CONCAT(DISTINCT oi.fulfilment_status) AS statuses, SUM(oi.line_total) AS amount, SUM(oi.quantity) AS units
     FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE oi.store_id = ? ${status ? 'AND oi.fulfilment_status = ?' : ''}
     GROUP BY o.id ORDER BY o.created_at DESC LIMIT 200`,
  ).bind(...(status ? [u.storeId, status] : [u.storeId])).all<any>();
  return c.json({ orders: results.map(({ dummy, ...r }) => r) });
});

seller.get('/orders/:id', async (c) => {
  const u = c.get('user')!;
  const oid = id(c);
  const items = await c.env.DB.prepare(
    `SELECT oi.id, oi.product_name, oi.variant_label, oi.image_url, oi.unit_price, oi.quantity, oi.line_total, oi.fulfilment_status FROM order_items oi WHERE oi.order_id = ? AND oi.store_id = ?`,
  ).bind(oid, u.storeId).all();
  if (items.results.length === 0) throw notFound('Order not found');
  const order = await c.env.DB.prepare(`SELECT id, order_number, status, payment_status, created_at, ship_name, ship_phone, ship_line1, ship_line2, ship_city, ship_region, ship_country, notes, delivery_method FROM orders WHERE id = ?`).bind(oid).first();
  const tracking = await c.env.DB.prepare('SELECT status, note, location, carrier, tracking_ref, created_at FROM delivery_tracking WHERE order_id = ? ORDER BY created_at, id').bind(oid).all();
  return c.json({ order, items: items.results, tracking: tracking.results });
});

const statusSchema = z.object({
  status: z.enum(ALL_STATUSES), note: z.string().trim().max(300).optional(), location: z.string().trim().max(120).optional(),
  carrier: z.string().trim().max(80).optional(), tracking_ref: z.string().trim().max(80).optional(),
});

seller.patch('/orders/:id/status', async (c) => {
  const u = c.get('user')!;
  const oid = id(c);
  const d = await body(c, statusSchema);
  const mine = await c.env.DB.prepare('SELECT 1 FROM order_items WHERE order_id = ? AND store_id = ? LIMIT 1').bind(oid, u.storeId).first();
  if (!mine) throw notFound('Order not found');
  const order = await c.env.DB.prepare('SELECT payment_status FROM orders WHERE id = ?').bind(oid).first<{ payment_status: string }>();
  const pay = await c.env.DB.prepare(`SELECT provider FROM payments WHERE order_id = ?`).bind(oid).first<{ provider: string }>();
  // do not ship goods that are unpaid (cash on delivery is the exception)
  if (['dispatched', 'out_for_delivery', 'delivered'].includes(d.status) && order?.payment_status !== 'paid' && pay?.provider !== 'cash_on_delivery') {
    throw bad('This order has not been paid yet. Wait for payment confirmation before dispatching.');
  }
  const res = await applyItemStatus(c.env.DB, { orderId: oid, storeId: u.storeId, newStatus: d.status, actorId: u.id, note: d.note, location: d.location, carrier: d.carrier, trackingRef: d.tracking_ref });
  if (res.changed === 0) throw bad('That status change is not allowed for this order right now');
  return c.json({ ok: true, ...res });
});

// ---------------------------------------------------------------- customers (people who bought from this store)
seller.get('/customers', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT o.user_id AS id, o.contact_name AS name, o.contact_phone AS phone, o.ship_city AS city, COUNT(DISTINCT o.id) AS orders, SUM(oi.line_total) AS spent, MAX(o.created_at) AS last_order
     FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE oi.store_id = ? AND oi.fulfilment_status NOT IN ('cancelled') GROUP BY o.user_id ORDER BY spent DESC LIMIT 200`,
  ).bind(c.get('user')!.storeId).all();
  return c.json({ customers: results });
});

// ---------------------------------------------------------------- reports & earnings
seller.get('/reports', async (c) => {
  const u = c.get('user')!;
  const days = intParam(c.req.query('days'), 30, 7, 365);
  const since = `-${days - 1} days`;
  const db = c.env.DB;
  const [daily, top, byCat, summary] = await Promise.all([
    db.prepare(`SELECT substr(o.created_at,1,10) AS day, SUM(oi.line_total) AS revenue, SUM(oi.quantity) AS units, COUNT(DISTINCT o.id) AS orders
                FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE oi.store_id = ? AND oi.fulfilment_status NOT IN ('cancelled','returned') AND o.created_at >= date('now', ?) GROUP BY day ORDER BY day`).bind(u.storeId, since).all(),
    db.prepare(`SELECT oi.product_name AS name, SUM(oi.quantity) AS units, SUM(oi.line_total) AS revenue FROM order_items oi JOIN orders o ON o.id = oi.order_id
                WHERE oi.store_id = ? AND oi.fulfilment_status NOT IN ('cancelled','returned') AND o.created_at >= date('now', ?) GROUP BY oi.product_id ORDER BY revenue DESC LIMIT 10`).bind(u.storeId, since).all(),
    db.prepare(`SELECT c.name, SUM(oi.line_total) AS revenue FROM order_items oi JOIN orders o ON o.id = oi.order_id JOIN products p ON p.id = oi.product_id JOIN categories c ON c.id = p.category_id
                WHERE oi.store_id = ? AND oi.fulfilment_status NOT IN ('cancelled','returned') AND o.created_at >= date('now', ?) GROUP BY c.id ORDER BY revenue DESC`).bind(u.storeId, since).all(),
    db.prepare(`SELECT COALESCE(SUM(gross_amount),0) AS gross, COALESCE(SUM(commission_amount),0) AS commission, COALESCE(SUM(net_amount),0) AS net, COUNT(*) AS lines
                FROM seller_commissions WHERE seller_id = ? AND status <> 'reversed' AND created_at >= date('now', ?)`).bind(u.sellerId, since).first(),
  ]);
  return c.json({ days, daily: daily.results, top_products: top.results, by_category: byCat.results, summary });
});

seller.get('/earnings', async (c) => {
  const u = c.get('user')!;
  const [summary, lines] = await Promise.all([
    c.env.DB.prepare(`SELECT COALESCE(SUM(CASE WHEN status='earned' THEN net_amount END),0) AS available, COALESCE(SUM(CASE WHEN status='pending' THEN net_amount END),0) AS pending,
                      COALESCE(SUM(CASE WHEN status='paid_out' THEN net_amount END),0) AS paid_out, COALESCE(SUM(CASE WHEN status<>'reversed' THEN commission_amount END),0) AS commission_total
                      FROM seller_commissions WHERE seller_id = ?`).bind(u.sellerId).first(),
    c.env.DB.prepare(`SELECT sc.id, o.order_number, sc.gross_amount, sc.commission_rate, sc.commission_amount, sc.net_amount, sc.status, sc.created_at
                      FROM seller_commissions sc JOIN orders o ON o.id = sc.order_id WHERE sc.seller_id = ? ORDER BY sc.created_at DESC LIMIT 100`).bind(u.sellerId).all(),
  ]);
  return c.json({ summary, lines: lines.results });
});
