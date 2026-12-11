import type { Context } from 'hono';
import type { AppEnv } from '../types';
import { randomToken } from './crypto';

export interface CartLine {
  item_id: number;
  variant_id: number;
  product_id: number;
  store_id: number;
  slug: string;
  name: string;
  image_url: string | null;
  color: string | null;
  size: string | null;
  quantity: number;
  stock: number;
  unit_price: number;      // price actually charged per unit
  original_price: number;  // list price per unit (for strike-through)
  line_total: number;
}

/** Find or create the cart for the current request (user cart, or guest cart via X-Cart-Token). */
export async function resolveCart(c: Context<AppEnv>, create = true): Promise<{ id: number; guestToken?: string; couponCode: string | null } | null> {
  const user = c.get('user');
  const db = c.env.DB;
  if (user) {
    let cart = await db.prepare('SELECT id, coupon_code FROM carts WHERE user_id = ?').bind(user.id).first<{ id: number; coupon_code: string | null }>();
    if (!cart && create) {
      const r = await db.prepare('INSERT INTO carts (user_id) VALUES (?)').bind(user.id).run();
      cart = { id: r.meta.last_row_id as number, coupon_code: null };
    }
    return cart ? { id: cart.id, couponCode: cart.coupon_code } : null;
  }
  const token = c.req.header('X-Cart-Token');
  if (token && token.length >= 16 && token.length <= 64) {
    const cart = await db.prepare('SELECT id, coupon_code FROM carts WHERE guest_token = ?').bind(token).first<{ id: number; coupon_code: string | null }>();
    if (cart) return { id: cart.id, guestToken: token, couponCode: cart.coupon_code };
  }
  if (!create) return null;
  const newToken = randomToken(24);
  const r = await db.prepare('INSERT INTO carts (guest_token) VALUES (?)').bind(newToken).run();
  return { id: r.meta.last_row_id as number, guestToken: newToken, couponCode: null };
}

export async function loadCartLines(db: D1Database, cartId: number): Promise<CartLine[]> {
  const { results } = await db
    .prepare(
      `SELECT ci.id AS item_id, ci.variant_id, ci.quantity,
              v.color, v.size, v.price_delta,
              p.id AS product_id, p.store_id, p.slug, p.name, p.price, p.discount_price, p.status,
              COALESCE(inv.quantity - inv.reserved, 0) AS stock,
              (SELECT url FROM product_images WHERE product_id = p.id ORDER BY sort_order LIMIT 1) AS image_url
       FROM cart_items ci
       JOIN product_variants v ON v.id = ci.variant_id AND v.active = 1
       JOIN products p ON p.id = v.product_id AND p.status = 'approved'
       LEFT JOIN inventory inv ON inv.variant_id = v.id
       WHERE ci.cart_id = ?
       ORDER BY ci.added_at DESC`,
    )
    .bind(cartId)
    .all<any>();
  return results.map((r) => {
    const original = r.price + r.price_delta;
    const unit = (r.discount_price ?? r.price) + r.price_delta;
    return {
      item_id: r.item_id,
      variant_id: r.variant_id,
      product_id: r.product_id,
      store_id: r.store_id,
      slug: r.slug,
      name: r.name,
      image_url: r.image_url,
      color: r.color,
      size: r.size,
      quantity: r.quantity,
      stock: r.stock,
      unit_price: unit,
      original_price: original,
      line_total: unit * r.quantity,
    };
  });
}

export interface Totals {
  subtotal: number;
  discount: number;
  delivery_fee: number;
  total: number;
  coupon: { code: string; type: string; value: number } | null;
  coupon_error?: string;
}

export async function validateCoupon(db: D1Database, code: string | null, subtotal: number) {
  if (!code) return { coupon: null as null | { id: number; code: string; type: string; value: number }, discount: 0, error: undefined as string | undefined };
  const row = await db.prepare(`SELECT id, code, type, value, min_subtotal, max_uses, used_count, starts_at, expires_at, active FROM coupons WHERE code = ?`).bind(code).first<any>();
  const now = new Date().toISOString();
  let error: string | undefined;
  if (!row || !row.active) error = 'Invalid promo code';
  else if (row.starts_at && row.starts_at > now) error = 'This promo code is not active yet';
  else if (row.expires_at && row.expires_at < now) error = 'This promo code has expired';
  else if (row.max_uses != null && row.used_count >= row.max_uses) error = 'This promo code has reached its usage limit';
  else if (subtotal < row.min_subtotal) error = `Spend at least ${row.min_subtotal.toLocaleString()} to use this code`;
  if (error) return { coupon: null, discount: 0, error };
  const discount = row.type === 'percent' ? Math.floor((subtotal * row.value) / 100) : Math.min(row.value, subtotal);
  return { coupon: { id: row.id, code: row.code, type: row.type, value: row.value }, discount, error: undefined };
}

export async function deliveryFee(db: D1Database, region: string | null | undefined, methodCode: string, subtotalAfterDiscount: number): Promise<{ fee: number; eta: string | null; zone: string | null }> {
  const method = await db.prepare('SELECT fee_multiplier, extra_fee FROM delivery_methods WHERE code = ? AND active = 1').bind(methodCode).first<{ fee_multiplier: number; extra_fee: number }>();
  if (!method) return { fee: 0, eta: null, zone: null };
  if (methodCode === 'pickup') return { fee: 0, eta: 'Ready in 1 day', zone: null };
  const zone =
    (region && (await db.prepare('SELECT region, fee, free_over, eta_days FROM delivery_zones WHERE region = ? COLLATE NOCASE AND active = 1').bind(region).first<any>())) ||
    (await db.prepare(`SELECT region, fee, free_over, eta_days FROM delivery_zones WHERE region = 'Other regions' AND active = 1`).first<any>());
  if (!zone) return { fee: 0, eta: null, zone: null };
  const free = methodCode === 'standard' && zone.free_over != null && subtotalAfterDiscount >= zone.free_over;
  const fee = free ? 0 : Math.round(zone.fee * method.fee_multiplier + method.extra_fee);
  return { fee, eta: `${zone.eta_days} days`, zone: zone.region };
}

export async function mergeGuestCart(db: D1Database, userId: number, guestToken: string | undefined) {
  if (!guestToken) return;
  const guest = await db.prepare('SELECT id, coupon_code FROM carts WHERE guest_token = ?').bind(guestToken).first<{ id: number; coupon_code: string | null }>();
  if (!guest) return;
  let userCart = await db.prepare('SELECT id FROM carts WHERE user_id = ?').bind(userId).first<{ id: number }>();
  if (!userCart) {
    const r = await db.prepare('INSERT INTO carts (user_id) VALUES (?)').bind(userId).run();
    userCart = { id: r.meta.last_row_id as number };
  }
  await db.batch([
    db.prepare(
      `INSERT INTO cart_items (cart_id, variant_id, quantity)
       SELECT ?, variant_id, quantity FROM cart_items WHERE cart_id = ?
       ON CONFLICT(cart_id, variant_id) DO UPDATE SET quantity = MIN(99, cart_items.quantity + excluded.quantity)`,
    ).bind(userCart.id, guest.id),
    db.prepare('UPDATE carts SET coupon_code = COALESCE(coupon_code, ?) WHERE id = ?').bind(guest.coupon_code, userCart.id),
    db.prepare('DELETE FROM carts WHERE id = ?').bind(guest.id),
  ]);
}
