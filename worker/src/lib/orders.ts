import { nowIso } from './http';

export const STATUS_FLOW = ['confirmed', 'processing', 'packed', 'dispatched', 'out_for_delivery', 'delivered'] as const;
export const ALL_STATUSES = [...STATUS_FLOW, 'cancelled', 'returned'] as const;
export type OrderStatus = (typeof ALL_STATUSES)[number];

export const STATUS_LABELS: Record<string, string> = {
  confirmed: 'Order confirmed', processing: 'Processing', packed: 'Packed', dispatched: 'Dispatched',
  out_for_delivery: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled', returned: 'Returned',
};

/** Valid next states from a given state. */
export function allowedTransitions(from: string): string[] {
  const i = STATUS_FLOW.indexOf(from as any);
  if (from === 'cancelled' || from === 'returned') return [];
  if (from === 'delivered') return ['returned'];
  const next = i >= 0 ? STATUS_FLOW.slice(i + 1) : [];
  const out: string[] = [...next];
  if (['confirmed', 'processing', 'packed'].includes(from)) out.push('cancelled');
  return out;
}

export function orderNumber(): string {
  const d = new Date();
  const ymd = `${String(d.getUTCFullYear()).slice(2)}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
  const rand = [...crypto.getRandomValues(new Uint8Array(4))].map((b) => b.toString(36).padStart(2, '0')).join('').slice(0, 6).toUpperCase();
  return `S21-${ymd}-${rand}`;
}

/** Overall order status = least advanced among non-cancelled items (all cancelled -> cancelled; all returned -> returned). */
export function deriveOrderStatus(itemStatuses: string[]): string {
  const live = itemStatuses.filter((s) => s !== 'cancelled');
  if (live.length === 0) return 'cancelled';
  if (live.every((s) => s === 'returned')) return 'returned';
  const rank = (s: string) => (s === 'returned' ? STATUS_FLOW.length : STATUS_FLOW.indexOf(s as any));
  return live.reduce((a, b) => (rank(a) <= rank(b) ? a : b));
}

/**
 * Apply a fulfilment status change to some or all items of an order and cascade side-effects:
 *  - recompute the order status, write a tracking event, notify the customer
 *  - cancelled  -> restock inventory, reverse commissions
 *  - delivered  -> earn commissions, bump product sold counts, mark cash-on-delivery payments paid
 *  - returned   -> reverse commissions
 */
export async function applyItemStatus(
  db: D1Database,
  opts: { orderId: number; storeId?: number; newStatus: string; actorId: number; note?: string; location?: string; carrier?: string; trackingRef?: string },
) {
  const { orderId, storeId, newStatus, actorId } = opts;
  const where = storeId ? 'order_id = ? AND store_id = ?' : 'order_id = ?';
  const bindArgs = storeId ? [orderId, storeId] : [orderId];
  const { results: items } = await db
    .prepare(`SELECT id, variant_id, product_id, quantity, fulfilment_status FROM order_items WHERE ${where}`)
    .bind(...bindArgs).all<{ id: number; variant_id: number; product_id: number; quantity: number; fulfilment_status: string }>();
  const targets = items.filter((i) => allowedTransitions(i.fulfilment_status).includes(newStatus));
  if (targets.length === 0) return { changed: 0 };

  const stmts: D1PreparedStatement[] = [];
  for (const it of targets) {
    stmts.push(db.prepare('UPDATE order_items SET fulfilment_status = ? WHERE id = ?').bind(newStatus, it.id));
    if (newStatus === 'cancelled') {
      stmts.push(db.prepare(`UPDATE inventory SET quantity = quantity + ?, updated_at = ? WHERE variant_id = ?`).bind(it.quantity, nowIso(), it.variant_id));
      stmts.push(db.prepare(`UPDATE seller_commissions SET status = 'reversed' WHERE order_item_id = ?`).bind(it.id));
    }
    if (newStatus === 'delivered') {
      stmts.push(db.prepare(`UPDATE seller_commissions SET status = 'earned' WHERE order_item_id = ? AND status = 'pending'`).bind(it.id));
      stmts.push(db.prepare('UPDATE products SET sold_count = sold_count + ? WHERE id = ?').bind(it.quantity, it.product_id));
    }
    if (newStatus === 'returned') {
      stmts.push(db.prepare(`UPDATE seller_commissions SET status = 'reversed' WHERE order_item_id = ?`).bind(it.id));
    }
  }
  await db.batch(stmts);

  const { results: all } = await db.prepare('SELECT fulfilment_status FROM order_items WHERE order_id = ?').bind(orderId).all<{ fulfilment_status: string }>();
  const overall = deriveOrderStatus(all.map((a) => a.fulfilment_status));
  const order = await db.prepare('SELECT user_id, order_number, status, payment_status FROM orders WHERE id = ?').bind(orderId).first<{ user_id: number; order_number: string; status: string; payment_status: string }>();
  if (!order) return { changed: targets.length };

  const extra: D1PreparedStatement[] = [
    db.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').bind(overall, nowIso(), orderId),
    db.prepare(`INSERT INTO delivery_tracking (order_id, status, note, location, carrier, tracking_ref, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .bind(orderId, newStatus, opts.note ?? null, opts.location ?? null, opts.carrier ?? null, opts.trackingRef ?? null, actorId),
    db.prepare(`INSERT INTO notifications (user_id, type, title, body, link) VALUES (?, 'order', ?, ?, ?)`)
      .bind(order.user_id, `Order ${order.order_number}: ${STATUS_LABELS[newStatus] ?? newStatus}`, opts.note ?? 'Your order status has been updated.', `/account/orders/${orderId}`),
  ];
  // Cash on delivery is settled when the goods are delivered.
  if (overall === 'delivered' && order.payment_status === 'pending') {
    extra.push(db.prepare(`UPDATE payments SET status = 'paid', verified_at = ? WHERE order_id = ? AND provider = 'cash_on_delivery' AND status = 'pending'`).bind(nowIso(), orderId));
    extra.push(db.prepare(`UPDATE orders SET payment_status = 'paid' WHERE id = ? AND EXISTS (SELECT 1 FROM payments WHERE order_id = ? AND provider = 'cash_on_delivery' AND status = 'paid')`).bind(orderId, orderId));
  }
  await db.batch(extra);
  return { changed: targets.length, overall };
}

/** Mark a payment as verified/paid. Only call from signature-verified webhooks or admin manual verification. */
export async function markPaymentPaid(db: D1Database, paymentId: number, reference?: string | null, raw?: unknown) {
  const pay = await db.prepare('SELECT id, order_id, status FROM payments WHERE id = ?').bind(paymentId).first<{ id: number; order_id: number; status: string }>();
  if (!pay || pay.status === 'paid') return false;
  const order = await db.prepare('SELECT user_id, order_number FROM orders WHERE id = ?').bind(pay.order_id).first<{ user_id: number; order_number: string }>();
  await db.batch([
    db.prepare(`UPDATE payments SET status = 'paid', verified_at = ?, provider_reference = COALESCE(?, provider_reference), raw_response = COALESCE(?, raw_response) WHERE id = ?`)
      .bind(nowIso(), reference ?? null, raw ? JSON.stringify(raw).slice(0, 4000) : null, paymentId),
    db.prepare(`UPDATE orders SET payment_status = 'paid', updated_at = ? WHERE id = ?`).bind(nowIso(), pay.order_id),
    db.prepare(`INSERT INTO notifications (user_id, type, title, body, link) VALUES (?, 'payment', ?, 'We have received your payment. Thank you!', ?)`)
      .bind(order!.user_id, `Payment received for ${order!.order_number}`, `/account/orders/${pay.order_id}`),
  ]);
  return true;
}
