import { CFG } from './data.js';
import { HttpError, bad, str, int, now, phone9, validPhone, json, readJson, rateLimit } from './util.js';
import { getOrder } from './orders.js';
import { loadCatalog, findProduct } from './catalog.js';

const PHOTO = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;

export async function listReviews(env, url) {
  const pid = int(url.searchParams.get('pid'), 1, 1e7);
  const rows = (await env.DB.prepare("SELECT rating, name, title, body, photos, verified, created_at FROM reviews WHERE pid=? AND status='approved' ORDER BY created_at DESC LIMIT 50").bind(pid).all()).results;
  return json({ ok: true, reviews: rows.map((r) => ({ rating: r.rating, name: r.name, title: r.title, body: r.body, verified: !!r.verified, photos: JSON.parse(r.photos || '[]'), at: r.created_at })) }, 200, { 'cache-control': 'public, max-age=60' });
}
export async function addReview(env, req) {
  await rateLimit(env, req, 'review', 10, 3600);
  const b = await readJson(req, 700000), pid = int(b.pid, 1, 1e7), rating = int(b.rating, 1, 5);
  const cat = await loadCatalog(env); if (!findProduct(cat, pid)) throw new HttpError(404, 'Product not found');
  const photos = (Array.isArray(b.photos) ? b.photos : []).slice(0, 3); photos.forEach((p) => { if (typeof p !== 'string' || p.length > 220000 || !PHOTO.test(p)) throw bad('Photos must be small JPEG images'); });
  let verified = 0, orderId = null;
  if (b.orderId) { const o = await getOrder(env, String(b.orderId).toUpperCase()); if (o && o.status !== 'cancelled' && o.phone9 === phone9(b.phone) && JSON.parse(o.items).some((i) => i.pid === pid)) { verified = 1; orderId = o.id; } }
  await env.DB.prepare("INSERT INTO reviews(pid,rating,name,title,body,photos,verified,order_id,status,created_at) VALUES(?,?,?,?,?,?,?,?,'pending',?)").bind(pid, rating, str(b.name, 40, 1), str(b.title, 80), str(b.body, 1000, 5), JSON.stringify(photos), verified, orderId, now()).run();
  return json({ ok: true });
}
export async function addAlert(env, req) {
  await rateLimit(env, req, 'alert', 10, 3600);
  const b = await readJson(req, 4000), pid = int(b.pid, 1, 1e7), kind = b.kind === 'stock' ? 'stock' : 'price', contact = str(b.contact, 80, 5);
  if (!/^\S+@\S+\.\S+$/.test(contact) && !validPhone(contact)) throw bad('Enter a valid phone number or email');
  const cat = await loadCatalog(env), p = findProduct(cat, pid); if (!p) throw new HttpError(404, 'Product not found');
  const price = p.sale != null ? p.sale : p.price;
  if (await env.DB.prepare('SELECT 1 FROM alerts WHERE pid=? AND kind=? AND contact=? AND notified_at IS NULL').bind(pid, kind, contact).first()) return json({ ok: true });
  await env.DB.prepare('INSERT INTO alerts(pid,kind,contact,price,created_at) VALUES(?,?,?,?,?)').bind(pid, kind, contact, price, now()).run();
  return json({ ok: true });
}
export async function subscribe(env, req) {
  await rateLimit(env, req, 'sub', 5, 3600);
  const b = await readJson(req, 2000), email = str(b.email, 120, 5).toLowerCase(); if (!/^\S+@\S+\.\S+$/.test(email)) throw bad('Enter a valid email');
  await env.DB.prepare('INSERT OR IGNORE INTO subscribers(email,created_at) VALUES(?,?)').bind(email, now()).run(); return json({ ok: true });
}
export async function registerReferral(env, req) {
  await rateLimit(env, req, 'ref', 30, 3600);
  const b = await readJson(req, 1000), code = str(b.code, 16, 5).toUpperCase(), pre = (CFG.referral && CFG.referral.prefix) || 'REF-';
  if (code.indexOf(pre) !== 0 || !/^[A-Z0-9-]+$/.test(code)) throw bad('Invalid code');
  await env.DB.prepare('INSERT OR IGNORE INTO referrals(code,created_at) VALUES(?,?)').bind(code, now()).run(); return json({ ok: true });
}
// "Customers also bought": products that appear in the same (non-cancelled) orders as this one.
export async function alsoBought(env, url) {
  const pid = int(url.searchParams.get('pid'), 1, 1e7);
  const rows = (await env.DB.prepare("SELECT items FROM orders WHERE status != 'cancelled' AND items LIKE ? ORDER BY created_at DESC LIMIT 300").bind('%"pid":' + pid + ',%').all()).results;
  const count = new Map();
  rows.forEach((r) => { try { const items = JSON.parse(r.items); if (items.some((i) => i.pid === pid)) items.forEach((i) => { if (i.pid !== pid) count.set(i.pid, (count.get(i.pid) || 0) + 1); }); } catch (e) { /* skip */ } });
  const ids = [...count.entries()].filter((e) => e[1] >= 2).sort((a, b) => b[1] - a[1]).slice(0, 6).map((e) => e[0]);
  return json({ ok: true, ids }, 200, { 'cache-control': 'public, max-age=300' });
}
