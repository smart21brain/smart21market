import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../types';
import { body, bad, id, notFound, passwordSchema, phoneSchema, unauthorized } from '../lib/http';
import { requireAuth } from '../middleware/auth';
import { hashPassword, signJwt, verifyPassword } from '../lib/crypto';
import { rateLimit } from '../middleware/ratelimit';

export const account = new Hono<AppEnv>();
account.use('*', requireAuth);

// ---------------------------------------------------------------- profile
const profileSchema = z.object({ full_name: z.string().trim().min(2).max(100), phone: phoneSchema.nullable().optional() });

account.put('/profile', async (c) => {
  const user = c.get('user')!;
  const data = await body(c, profileSchema);
  await c.env.DB.prepare(`UPDATE users SET full_name = ?, phone = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`).bind(data.full_name, data.phone ?? null, user.id).run();
  return c.json({ ok: true });
});

const pwSchema = z.object({ current_password: z.string().min(1).max(128), new_password: passwordSchema });

account.put('/password', rateLimit('change-password', 5, 900), async (c) => {
  const user = c.get('user')!;
  const data = await body(c, pwSchema);
  const row = await c.env.DB.prepare('SELECT password_hash FROM users WHERE id = ?').bind(user.id).first<{ password_hash: string }>();
  if (!row || !(await verifyPassword(data.current_password, row.password_hash))) throw unauthorized('Current password is incorrect');
  const hash = await hashPassword(data.new_password);
  // bumping token_version signs the user out everywhere else; a fresh token is issued for this device
  await c.env.DB.prepare('UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?').bind(hash, user.id).run();
  const tv = await c.env.DB.prepare('SELECT token_version FROM users WHERE id = ?').bind(user.id).first<{ token_version: number }>();
  const token = await signJwt({ sub: user.id, tv: tv!.token_version }, c.env.JWT_SECRET);
  return c.json({ ok: true, token });
});

account.post('/logout-all', async (c) => {
  const user = c.get('user')!;
  await c.env.DB.prepare('UPDATE users SET token_version = token_version + 1 WHERE id = ?').bind(user.id).run();
  return c.json({ ok: true });
});

// ---------------------------------------------------------------- addresses
const addressSchema = z.object({
  label: z.string().trim().min(1).max(40).default('Home'),
  full_name: z.string().trim().min(2).max(100), phone: phoneSchema, line1: z.string().trim().min(3).max(200), line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2).max(80), region: z.string().trim().min(2).max(80), country: z.string().trim().min(2).max(60).default('Tanzania'),
  is_default: z.boolean().optional(),
});

account.get('/addresses', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC').bind(c.get('user')!.id).all();
  return c.json({ addresses: results });
});

account.post('/addresses', async (c) => {
  const user = c.get('user')!;
  const a = await body(c, addressSchema);
  const count = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM addresses WHERE user_id = ?').bind(user.id).first<{ n: number }>();
  if ((count?.n ?? 0) >= 20) throw bad('You can save up to 20 addresses');
  const makeDefault = a.is_default || (count?.n ?? 0) === 0;
  const stmts = [];
  if (makeDefault) stmts.push(c.env.DB.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').bind(user.id));
  stmts.push(c.env.DB.prepare(`INSERT INTO addresses (user_id, label, full_name, phone, line1, line2, city, region, country, is_default) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(user.id, a.label, a.full_name, a.phone, a.line1, a.line2 ?? null, a.city, a.region, a.country, makeDefault ? 1 : 0));
  await c.env.DB.batch(stmts);
  return c.json({ ok: true }, 201);
});

account.put('/addresses/:id', async (c) => {
  const user = c.get('user')!;
  const addrId = id(c);
  const a = await body(c, addressSchema);
  const own = await c.env.DB.prepare('SELECT id FROM addresses WHERE id = ? AND user_id = ?').bind(addrId, user.id).first();
  if (!own) throw notFound('Address not found');
  const stmts = [];
  if (a.is_default) stmts.push(c.env.DB.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').bind(user.id));
  stmts.push(c.env.DB.prepare(`UPDATE addresses SET label=?, full_name=?, phone=?, line1=?, line2=?, city=?, region=?, country=?, is_default = CASE WHEN ? THEN 1 ELSE is_default END WHERE id = ? AND user_id = ?`)
    .bind(a.label, a.full_name, a.phone, a.line1, a.line2 ?? null, a.city, a.region, a.country, a.is_default ? 1 : 0, addrId, user.id));
  await c.env.DB.batch(stmts);
  return c.json({ ok: true });
});

account.delete('/addresses/:id', async (c) => {
  await c.env.DB.prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?').bind(id(c), c.get('user')!.id).run();
  return c.json({ ok: true });
});

// ---------------------------------------------------------------- wishlist
account.get('/wishlist', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT p.id, p.slug, p.name, p.price, p.discount_price AS sale_price, p.rating_avg AS rating, p.rating_count,
            b.name AS brand, c.name AS category,
            (SELECT url FROM product_images WHERE product_id = p.id ORDER BY sort_order LIMIT 1) AS image,
            (SELECT url FROM product_images WHERE product_id = p.id ORDER BY sort_order LIMIT 1 OFFSET 1) AS image2,
            COALESCE((SELECT SUM(i.quantity - i.reserved) FROM product_variants v JOIN inventory i ON i.variant_id = v.id WHERE v.product_id = p.id AND v.active = 1), 0) > 0 AS in_stock,
            (SELECT COUNT(DISTINCT size) FROM product_variants WHERE product_id = p.id AND active = 1 AND size IS NOT NULL) > 1 AS needs_options,
            (SELECT v.id FROM product_variants v LEFT JOIN inventory i ON i.variant_id = v.id WHERE v.product_id = p.id AND v.active = 1 AND COALESCE(i.quantity - i.reserved, 0) > 0 ORDER BY v.id LIMIT 1) AS default_variant_id
     FROM wishlists w JOIN products p ON p.id = w.product_id AND p.status = 'approved'
     JOIN categories c ON c.id = p.category_id LEFT JOIN brands b ON b.id = p.brand_id
     WHERE w.user_id = ? ORDER BY w.created_at DESC`,
  ).bind(c.get('user')!.id).all<any>();
  return c.json({ items: results.map((r) => ({ ...r, in_stock: !!r.in_stock, needs_options: !!r.needs_options })) });
});

account.get('/wishlist/ids', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT product_id FROM wishlists WHERE user_id = ?').bind(c.get('user')!.id).all<{ product_id: number }>();
  return c.json({ ids: results.map((r) => r.product_id) });
});

account.post('/wishlist/:id', async (c) => {
  const pid = id(c);
  const exists = await c.env.DB.prepare(`SELECT id FROM products WHERE id = ? AND status = 'approved'`).bind(pid).first();
  if (!exists) throw notFound('Product not found');
  await c.env.DB.prepare('INSERT OR IGNORE INTO wishlists (user_id, product_id) VALUES (?, ?)').bind(c.get('user')!.id, pid).run();
  return c.json({ ok: true }, 201);
});

account.delete('/wishlist/:id', async (c) => {
  await c.env.DB.prepare('DELETE FROM wishlists WHERE user_id = ? AND product_id = ?').bind(c.get('user')!.id, id(c)).run();
  return c.json({ ok: true });
});

// ---------------------------------------------------------------- notifications
account.get('/notifications', async (c) => {
  const uid = c.get('user')!.id;
  const [list, unread] = await Promise.all([
    c.env.DB.prepare('SELECT id, type, title, body, link, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 50').bind(uid).all(),
    c.env.DB.prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND is_read = 0').bind(uid).first<{ n: number }>(),
  ]);
  return c.json({ notifications: list.results, unread: unread?.n ?? 0 });
});

account.post('/notifications/read', async (c) => {
  await c.env.DB.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').bind(c.get('user')!.id).run();
  return c.json({ ok: true });
});

// ---------------------------------------------------------------- shopping history (distinct purchased products)
account.get('/history', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT p.id, p.slug, p.name, oi.image_url AS image, MAX(o.created_at) AS last_purchased, SUM(oi.quantity) AS times_bought, oi.unit_price
     FROM order_items oi JOIN orders o ON o.id = oi.order_id JOIN products p ON p.id = oi.product_id
     WHERE o.user_id = ? AND o.status <> 'cancelled' GROUP BY p.id ORDER BY last_purchased DESC LIMIT 50`,
  ).bind(c.get('user')!.id).all();
  return c.json({ items: results });
});
