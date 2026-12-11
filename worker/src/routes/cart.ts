import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../types';
import { body, bad, id, notFound } from '../lib/http';
import { resolveCart, loadCartLines, validateCoupon, deliveryFee } from '../lib/cart';

export const cart = new Hono<AppEnv>();

async function cartResponse(c: any, cartInfo: { id: number; guestToken?: string; couponCode: string | null }, extra: { region?: string; method?: string } = {}) {
  const lines = await loadCartLines(c.env.DB, cartInfo.id);
  const subtotal = lines.reduce((s, l) => s + l.line_total, 0);
  const { coupon, discount, error } = await validateCoupon(c.env.DB, cartInfo.couponCode, subtotal);
  const delivery = await deliveryFee(c.env.DB, extra.region, extra.method ?? 'standard', subtotal - discount);
  return {
    guest_token: cartInfo.guestToken,
    items: lines,
    count: lines.reduce((s, l) => s + l.quantity, 0),
    subtotal,
    discount,
    delivery_fee: lines.length ? delivery.fee : 0,
    delivery_eta: delivery.eta,
    total: subtotal - discount + (lines.length ? delivery.fee : 0),
    coupon,
    coupon_error: error,
  };
}

cart.get('/', async (c) => {
  const info = await resolveCart(c, false);
  if (!info) return c.json({ items: [], count: 0, subtotal: 0, discount: 0, delivery_fee: 0, total: 0, coupon: null });
  return c.json(await cartResponse(c, info, { region: c.req.query('region'), method: c.req.query('method') }));
});

const addSchema = z.object({ variant_id: z.number().int().positive(), quantity: z.number().int().min(1).max(99).default(1) });

cart.post('/items', async (c) => {
  const data = await body(c, addSchema);
  const variant = await c.env.DB.prepare(
    `SELECT v.id, COALESCE(i.quantity - i.reserved, 0) AS stock
     FROM product_variants v JOIN products p ON p.id = v.product_id AND p.status = 'approved'
     LEFT JOIN inventory i ON i.variant_id = v.id WHERE v.id = ? AND v.active = 1`,
  ).bind(data.variant_id).first<{ id: number; stock: number }>();
  if (!variant) throw notFound('This product option is no longer available');
  const info = (await resolveCart(c, true))!;
  const existing = await c.env.DB.prepare('SELECT quantity FROM cart_items WHERE cart_id = ? AND variant_id = ?').bind(info.id, data.variant_id).first<{ quantity: number }>();
  const newQty = (existing?.quantity ?? 0) + data.quantity;
  if (newQty > variant.stock) throw bad(variant.stock === 0 ? 'Sorry, this item is out of stock' : `Only ${variant.stock} left in stock`);
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO cart_items (cart_id, variant_id, quantity) VALUES (?, ?, ?)
       ON CONFLICT(cart_id, variant_id) DO UPDATE SET quantity = excluded.quantity`,
    ).bind(info.id, data.variant_id, newQty),
    c.env.DB.prepare(`UPDATE carts SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`).bind(info.id),
  ]);
  return c.json(await cartResponse(c, info), 201);
});

const qtySchema = z.object({ quantity: z.number().int().min(1).max(99) });

cart.patch('/items/:id', async (c) => {
  const itemId = id(c);
  const data = await body(c, qtySchema);
  const info = await resolveCart(c, false);
  if (!info) throw notFound('Cart not found');
  const item = await c.env.DB.prepare(
    `SELECT ci.id, COALESCE(i.quantity - i.reserved, 0) AS stock FROM cart_items ci LEFT JOIN inventory i ON i.variant_id = ci.variant_id WHERE ci.id = ? AND ci.cart_id = ?`,
  ).bind(itemId, info.id).first<{ id: number; stock: number }>();
  if (!item) throw notFound('Cart item not found');
  if (data.quantity > item.stock) throw bad(`Only ${item.stock} left in stock`);
  await c.env.DB.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').bind(data.quantity, itemId).run();
  return c.json(await cartResponse(c, info));
});

cart.delete('/items/:id', async (c) => {
  const itemId = id(c);
  const info = await resolveCart(c, false);
  if (!info) throw notFound('Cart not found');
  await c.env.DB.prepare('DELETE FROM cart_items WHERE id = ? AND cart_id = ?').bind(itemId, info.id).run();
  return c.json(await cartResponse(c, info));
});

cart.delete('/', async (c) => {
  const info = await resolveCart(c, false);
  if (info) await c.env.DB.prepare('DELETE FROM cart_items WHERE cart_id = ?').bind(info.id).run();
  return c.json({ items: [], count: 0, subtotal: 0, discount: 0, delivery_fee: 0, total: 0, coupon: null });
});

const couponSchema = z.object({ code: z.string().trim().min(1).max(40) });

cart.post('/coupon', async (c) => {
  const data = await body(c, couponSchema);
  const info = (await resolveCart(c, true))!;
  const lines = await loadCartLines(c.env.DB, info.id);
  const subtotal = lines.reduce((s, l) => s + l.line_total, 0);
  const { coupon, error } = await validateCoupon(c.env.DB, data.code.toUpperCase(), subtotal);
  if (error || !coupon) throw bad(error ?? 'Invalid promo code');
  await c.env.DB.prepare('UPDATE carts SET coupon_code = ? WHERE id = ?').bind(coupon.code, info.id).run();
  return c.json(await cartResponse(c, { ...info, couponCode: coupon.code }));
});

cart.delete('/coupon', async (c) => {
  const info = await resolveCart(c, false);
  if (!info) return c.json({ ok: true });
  await c.env.DB.prepare('UPDATE carts SET coupon_code = NULL WHERE id = ?').bind(info.id).run();
  return c.json(await cartResponse(c, { ...info, couponCode: null }));
});
