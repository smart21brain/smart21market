import { HttpError, bad, str, now, phone9, validPhone, json, readJson, bearer, verifyToken, signToken, hashPassword, randomHex, safeEqual, rateLimit } from './util.js';
import { publicOrder, getEvents } from './orders.js';

const dto = (c) => ({ id: c.id, name: c.name, phone: c.phone, email: c.email || '', addresses: JSON.parse(c.addresses || '[]') });
export async function authed(env, req) {
  const t = await verifyToken(env, bearer(req)); if (!t || t.sub !== 'c') throw new HttpError(401, 'Please sign in');
  const c = await env.DB.prepare('SELECT * FROM customers WHERE id=?').bind(t.id).first(); if (!c) throw new HttpError(401, 'Please sign in'); return c;
}
const session = (env, c) => signToken(env, { sub: 'c', id: c.id }, 30 * 86400);

export async function register(env, req) {
  await rateLimit(env, req, 'reg', 8, 3600);
  const b = await readJson(req), name = str(b.name, 60, 2), phone = str(b.phone, 20), pw = str(b.password, 100, 6);
  if (!validPhone(phone)) throw bad('Enter a valid phone number');
  if (await env.DB.prepare('SELECT 1 FROM customers WHERE phone9=?').bind(phone9(phone)).first()) throw new HttpError(409, 'An account with this phone already exists. Sign in instead.');
  const salt = randomHex(16), hash = await hashPassword(pw, salt);
  const r = await env.DB.prepare('INSERT INTO customers(phone,phone9,name,pass_hash,salt,created_at) VALUES(?,?,?,?,?,?)').bind(phone, phone9(phone), name, hash, salt, now()).run();
  const c = await env.DB.prepare('SELECT * FROM customers WHERE id=?').bind(r.meta.last_row_id).first();
  return json({ ok: true, token: await session(env, c), customer: dto(c), wishlist: [] });
}
export async function login(env, req) {
  await rateLimit(env, req, 'login', 10, 600);
  const b = await readJson(req), phone = str(b.phone, 20), pw = str(b.password, 100);
  const c = await env.DB.prepare('SELECT * FROM customers WHERE phone9=?').bind(phone9(phone)).first();
  const hash = c ? await hashPassword(pw, c.salt) : await hashPassword(pw, 'x'.repeat(32));   // same work either way
  if (!c || !safeEqual(hash, c.pass_hash)) throw new HttpError(401, 'Wrong phone number or password');
  return json({ ok: true, token: await session(env, c), customer: dto(c), wishlist: JSON.parse(c.wishlist || '[]') });
}
export async function me(env, req) { const c = await authed(env, req); return json({ ok: true, customer: dto(c), wishlist: JSON.parse(c.wishlist || '[]') }); }
export async function updateMe(env, req) {
  const c = await authed(env, req), b = await readJson(req); const name = b.name !== undefined ? str(b.name, 60, 2) : c.name, email = b.email !== undefined ? str(b.email, 120) : c.email || '';
  if (email && !/^\S+@\S+\.\S+$/.test(email)) throw bad('Invalid email');
  let addrs = JSON.parse(c.addresses || '[]');
  if (Array.isArray(b.addresses)) addrs = b.addresses.slice(0, 5).map((a) => ({ line1: str(a.line1, 160, 3), city: str(a.city, 80, 2), region: str(a.region, 60, 1) }));
  await env.DB.prepare('UPDATE customers SET name=?, email=?, addresses=? WHERE id=?').bind(name, email || null, JSON.stringify(addrs), c.id).run();
  return json({ ok: true, customer: dto(Object.assign({}, c, { name, email, addresses: JSON.stringify(addrs) })) });
}
export async function setWishlist(env, req) {
  const c = await authed(env, req), b = await readJson(req, 20000), ids = (Array.isArray(b.ids) ? b.ids : []).map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 200);
  await env.DB.prepare('UPDATE customers SET wishlist=? WHERE id=?').bind(JSON.stringify(ids), c.id).run(); return json({ ok: true });
}
export async function myOrders(env, req) {
  const c = await authed(env, req), rows = (await env.DB.prepare('SELECT * FROM orders WHERE customer_id=? ORDER BY created_at DESC LIMIT 50').bind(c.id).all()).results;
  return json({ ok: true, orders: rows.map((r) => publicOrder(r, [])) });
}
