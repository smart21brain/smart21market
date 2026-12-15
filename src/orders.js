import { CFG } from './data.js';
import { HttpError, bad, str, int, now, phone9, validPhone, json, readJson, bearer, verifyToken } from './util.js';
import { loadCatalog, findProduct, unitPrice, invalidate } from './catalog.js';
import { notifyOwner, notifyCustomer, customerText } from './notify.js';
import { paymentsEnabled } from './pay.js';

export const STATUSES = ['pending', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled'];
const ID_RE = /^S21-\d{6}-[A-Z2-9]{5}$/;
const orderMoney = (n) => CFG.currencyLabel + ' ' + Math.round(n).toLocaleString('en-US');

export async function getOrder(env, id) { return env.DB.prepare('SELECT * FROM orders WHERE id=?').bind(id).first(); }
export async function getEvents(env, id) { return (await env.DB.prepare('SELECT status, note, at FROM order_events WHERE order_id=? ORDER BY id').bind(id).all()).results; }
export function addEvent(env, id, status, note) { return env.DB.prepare('INSERT INTO order_events(order_id,status,note,at) VALUES(?,?,?,?)').bind(id, status, note || '', now()); }

function deliveryFee(region, method, afterDiscount) {
  if (method === 'pickup') return { fee: 0, label: 'Store pickup' };
  const zones = CFG.deliveryZones, z = zones.find((x) => x.region === region) || zones[zones.length - 1];
  const free = method === 'standard' && z.freeOver != null && afterDiscount >= z.freeOver;
  return { fee: free ? 0 : Math.round(method === 'express' ? z.fee * CFG.express.multiplier + CFG.express.extra : z.fee), label: (method === 'express' ? 'Express delivery' : 'Standard delivery') + ' (' + z.eta + ')' };
}
async function resolvePromo(env, code, sub, p9) {
  code = String(code || '').toUpperCase().slice(0, 20); if (!code) return { amount: 0, code: '' };
  let c = CFG.promoCodes[code], isRef = false;
  if (!c && CFG.referral && CFG.referral.enabled && code.indexOf(CFG.referral.prefix) === 0) {
    const known = await env.DB.prepare('SELECT code FROM referrals WHERE code=?').bind(code).first(); if (!known) return { amount: 0, code: '', why: 'That referral code is not valid.' };
    if (await env.DB.prepare('SELECT 1 FROM referral_uses WHERE phone9=?').bind(p9).first()) return { amount: 0, code: '', why: 'A referral discount was already used with this phone number.' };
    c = CFG.referral.friendDiscount; isRef = true;
  }
  if (!c) return { amount: 0, code: '', why: 'That promo code is not valid.' };
  if (sub < c.minSubtotal) return { amount: 0, code: '', why: 'The promo code needs a higher order total.' };
  return { amount: c.type === 'percent' ? Math.floor(sub * c.value / 100) : Math.min(c.value, sub), code, isRef };
}

export function publicOrder(row, events) {
  return { id: row.id, status: row.status, payStatus: row.pay_status, total: row.total, subtotal: row.subtotal, discount: row.discount, fee: row.fee, payMethod: row.pay_method, createdAt: row.created_at, pickup: row.pickup || '', deliveryLabel: row.delivery_label || '',
    items: JSON.parse(row.items).map((i) => ({ name: i.name, variant: i.variant, qty: i.qty, total: i.total, image: i.image })), history: (events || []).map((e) => ({ status: e.status, note: e.note, at: e.at })) };
}

async function customerFromReq(env, req) { const t = await verifyToken(env, bearer(req)); return t && t.sub === 'c' ? t.id : null; }

async function restock(env, items) {
  const st = []; for (const i of items) st.push(env.DB.prepare('UPDATE stock SET qty = qty + ? WHERE pid=? AND vi=?').bind(i.qty, i.pid, i.vi)); if (st.length) await env.DB.batch(st); invalidate();
}

export async function createOrder(env, ctx, req, origin) {
  const b = await readJson(req);
  const id = str(b.id, 24); if (!ID_RE.test(id)) throw bad('Invalid order number');
  const existing = await getOrder(env, id);
  const cust = b.customer || {}, name = str(cust.name, 80, 2), phone = str(cust.phone, 20); if (!validPhone(phone)) throw bad('Invalid phone number');
  const p9 = phone9(phone);
  if (existing) { if (existing.phone9 !== p9) throw new HttpError(409, 'Order number already used'); return json({ ok: true, order: publicOrder(existing, await getEvents(env, id)) }); }
  const email = cust.email ? str(cust.email, 120) : ''; if (email && !/^\S+@\S+\.\S+$/.test(email)) throw bad('Invalid email');
  const customer = { name, phone, email, line1: str(cust.line1, 160, 3), city: str(cust.city, 80, 2), region: str(cust.region, 60, 1), notes: str(cust.notes, 300) };
  const delivery = ['standard', 'express', 'pickup'].includes(b.delivery) ? b.delivery : 'standard';
  const pm = CFG.paymentMethods.find((m) => m.id === b.pay); if (!pm) throw bad('Unknown payment method');
  if (pm.online && !paymentsEnabled(env)) throw bad('Online payment is not available');
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > 30) throw bad('Your cart is empty');

  // authoritative prices + stock from the live catalogue
  const cat = await loadCatalog(env, true), lines = [], want = new Map();
  for (const it of b.items) {
    const pid = int(it.pid, 1, 1e7), vi = int(it.vi, 0, 200), qty = int(it.qty, 1, 50), p = findProduct(cat, pid), v = p && p.variants[vi];
    if (!v) throw new HttpError(409, 'An item in your cart is no longer available.');
    const key = pid + ':' + vi; want.set(key, (want.get(key) || 0) + qty);
    const unit = unitPrice(p, v); lines.push({ pid, vi, qty, name: p.name, variant: [v.color, v.size].filter(Boolean).join(' / '), unit, total: unit * qty, image: p.images[0] });
  }
  const merged = []; for (const [key, qty] of want) { const [pid, vi] = key.split(':').map(Number); merged.push({ pid, vi, qty }); }
  const subtotal = lines.reduce((s, l) => s + l.total, 0);
  const promo = await resolvePromo(env, b.promo || b.ref, subtotal, p9), fee = deliveryFee(customer.region, delivery, subtotal - promo.amount);
  const total = subtotal - promo.amount + fee.fee;

  // reserve stock atomically: each UPDATE only succeeds while enough is left
  const seed = merged.map((m) => env.DB.prepare('INSERT OR IGNORE INTO stock(pid,vi,qty) VALUES(?,?,?)').bind(m.pid, m.vi, cat.baseStock[m.pid + ':' + m.vi] ?? 0));
  const take = merged.map((m) => env.DB.prepare('UPDATE stock SET qty = qty - ? WHERE pid=? AND vi=? AND qty >= ?').bind(m.qty, m.pid, m.vi, m.qty));
  const res = await env.DB.batch(seed.concat(take)), results = res.slice(seed.length);
  const failed = merged.filter((m, i) => !results[i].meta || results[i].meta.changes !== 1);
  if (failed.length) { await restock(env, merged.filter((m, i) => results[i].meta && results[i].meta.changes === 1)); invalidate(); const p = findProduct(cat, failed[0].pid); throw new HttpError(409, 'Sorry, ' + (p ? p.name : 'an item') + ' is out of stock or has fewer left than you asked for.'); }
  invalidate();

  const custId = await customerFromReq(env, req), ts = now();
  const refCode = promo.isRef ? promo.code : (String(b.ref || '').toUpperCase().slice(0, 20) || null);
  try {
    const stmts = [env.DB.prepare('INSERT INTO orders(id,customer_id,phone,phone9,name,email,customer,items,subtotal,discount,fee,total,promo,ref,pay_method,pay_status,status,delivery,delivery_label,pickup,lang,stock_held,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(id, custId, phone, p9, name, email || null, JSON.stringify(customer), JSON.stringify(lines), subtotal, promo.amount, fee.fee, total, promo.code || null, refCode, pm.id, 'unpaid', 'pending', delivery, fee.label, str(b.pickup, 200) || null, b.lang === 'sw' ? 'sw' : 'en', 1, ts, ts), addEvent(env, id, 'pending', 'Order received')];
    if (promo.isRef) stmts.push(env.DB.prepare('INSERT OR IGNORE INTO referral_uses(phone9,code,order_id,created_at) VALUES(?,?,?,?)').bind(p9, promo.code, id, ts));
    await env.DB.batch(stmts);
  } catch (e) { await restock(env, merged); throw e; }

  const row = await getOrder(env, id);
  ctx.waitUntil(afterCreate(env, row, lines, pm, origin));
  let notice = ''; if (promo.why) notice = promo.why + ' The discount was not applied.'; else if (Number(b.clientTotal) !== total) notice = 'Prices were updated. Your total is ' + orderMoney(total) + '.';
  return json({ ok: true, notice, order: publicOrder(row, await getEvents(env, id)) });
}
async function afterCreate(env, row, lines, pm, origin) {
  const c = JSON.parse(row.customer);
  await notifyOwner(env, 'New order ' + row.id + (row.pay_method === 'online' ? ' (ONLINE)' : '') + '\n' + c.name + ' · ' + c.phone + '\n' + lines.map((l) => '• ' + l.name + (l.variant ? ' (' + l.variant + ')' : '') + ' × ' + l.qty).join('\n') + '\nTotal ' + orderMoney(row.total) + ' · ' + pm.label + '\n' + c.city + ', ' + c.region + (row.pickup ? '\nPickup: ' + row.pickup : '') + (row.ref ? '\nReferral: ' + row.ref : '') + '\n' + origin + '/admin/');
  await notifyCustomer(env, row, customerText(row, 'placed', origin));
}

export async function track(env, req, url) {
  const id = String(url.searchParams.get('id') || '').toUpperCase(), ph = url.searchParams.get('phone') || '';
  const row = ID_RE.test(id) ? await getOrder(env, id) : null;
  if (!row || row.phone9 !== phone9(ph)) throw new HttpError(404, 'Order not found');
  return json({ ok: true, order: publicOrder(row, await getEvents(env, id)) });
}

/* ---- status changes (admin panel + payment callbacks) ---- */
export async function markPaid(env, ctx, order, origin) {
  if (order.pay_status === 'paid') return;
  const st = [env.DB.prepare("UPDATE orders SET pay_status='paid', updated_at=? WHERE id=? AND pay_status != 'paid'").bind(now(), order.id), addEvent(env, order.id, order.status === 'pending' ? 'confirmed' : order.status, 'Payment received')];
  if (order.status === 'pending') st.push(env.DB.prepare("UPDATE orders SET status='confirmed' WHERE id=? AND status='pending'").bind(order.id));
  await env.DB.batch(st);
  const row = await getOrder(env, order.id);
  ctx.waitUntil(Promise.all([notifyOwner(env, 'Payment received for ' + row.id + ' — ' + orderMoney(row.total)), notifyCustomer(env, row, customerText(row, 'paid', origin))]));
}
export async function setStatus(env, ctx, id, patch, origin) {
  const row = await getOrder(env, id); if (!row) throw new HttpError(404, 'Order not found');
  const sets = [], vals = [], events = []; let restockIt = false, note = patch.note ? str(patch.note, 300) : '';
  if (patch.status && patch.status !== row.status) {
    if (!STATUSES.includes(patch.status)) throw bad('Unknown status'); if (row.status === 'cancelled') throw new HttpError(409, 'Cancelled orders cannot be changed');
    sets.push('status=?'); vals.push(patch.status); events.push(addEvent(env, id, patch.status, note));
    if (patch.status === 'cancelled' && row.stock_held) { restockIt = true; sets.push('stock_held=0'); }
  }
  if (patch.payStatus && patch.payStatus !== row.pay_status) {
    if (!['unpaid', 'paid', 'failed', 'refunded'].includes(patch.payStatus)) throw bad('Unknown payment status'); sets.push('pay_status=?'); vals.push(patch.payStatus); events.push(addEvent(env, id, patch.status || row.status, 'Payment: ' + patch.payStatus));
  }
  if (patch.adminNote !== undefined) { sets.push('admin_note=?'); vals.push(str(patch.adminNote, 500)); }
  if (!sets.length) return publicOrder(row, await getEvents(env, id));
  sets.push('updated_at=?'); vals.push(now());
  await env.DB.batch([env.DB.prepare('UPDATE orders SET ' + sets.join(',') + ' WHERE id=?').bind(...vals, id)].concat(events));
  if (restockIt) await restock(env, JSON.parse(row.items));
  const fresh = await getOrder(env, id);
  if (patch.status && patch.status !== row.status) { const t = customerText(fresh, patch.status, origin); if (t) ctx.waitUntil(notifyCustomer(env, fresh, t)); }
  else if (patch.payStatus === 'paid') ctx.waitUntil(notifyCustomer(env, fresh, customerText(fresh, 'paid', origin)));
  return publicOrder(fresh, await getEvents(env, id));
}

/* Orders nobody confirmed or paid for are cancelled automatically so their stock goes back on sale. */
export async function expireStale(env, ctx) {
  const hours = Number(env.HOLD_HOURS) || 72, cutoff = now() - hours * 3600 * 1000;
  const rows = (await env.DB.prepare("SELECT id FROM orders WHERE status='pending' AND pay_status != 'paid' AND created_at < ?").bind(cutoff).all()).results;
  for (const r of rows) { try { await setStatus(env, ctx, r.id, { status: 'cancelled', note: 'Auto-cancelled: not confirmed within ' + hours + ' hours' }, ''); } catch (e) { console.warn('expire', r.id, e && e.message); } }
  return rows.length;
}
