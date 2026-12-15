import { CFG, STATIC_PRODUCTS } from './data.js';
import { HttpError, bad, str, int, now, json, readJson, bearer, verifyToken, signToken, safeEqual, rateLimit, hashPassword, randomHex } from './util.js';
import { loadCatalog, invalidate, cleanProduct } from './catalog.js';
import { setStatus, getOrder, getEvents, STATUSES } from './orders.js';

export async function adminLogin(env, req) {
  if (!env.ADMIN_PASSWORD) throw new HttpError(503, 'ADMIN_PASSWORD is not set. See DEPLOY.md');
  await rateLimit(env, req, 'admin', 8, 600);
  const b = await readJson(req, 2000);
  if (!safeEqual(String(b.password || ''), env.ADMIN_PASSWORD)) throw new HttpError(401, 'Wrong password');
  return json({ ok: true, token: await signToken(env, { sub: 'admin' }, 12 * 3600) });
}
async function guard(env, req) { const t = await verifyToken(env, bearer(req)); if (!t || t.sub !== 'admin') throw new HttpError(401, 'Sign in again'); }

const orderRow = (r) => ({ id: r.id, status: r.status, payStatus: r.pay_status, payMethod: r.pay_method, total: r.total, subtotal: r.subtotal, discount: r.discount, fee: r.fee, promo: r.promo, ref: r.ref, delivery: r.delivery_label, pickup: r.pickup, adminNote: r.admin_note, createdAt: r.created_at, customer: JSON.parse(r.customer), items: JSON.parse(r.items), customerId: r.customer_id });

export async function admin(env, ctx, req, url, path) {
  await guard(env, req);
  const m = req.method, origin = url.origin; let x;
  if (path === '/summary' && m === 'GET') {
    const day = now() - 86400000, week = now() - 7 * 86400000;
    const q = (sql, ...a) => env.DB.prepare(sql).bind(...a).first();
    const [today, wk, pending, rev, alerts, subs, custs] = await Promise.all([q("SELECT COUNT(*) n, COALESCE(SUM(total),0) s FROM orders WHERE created_at>? AND status!='cancelled'", day), q("SELECT COUNT(*) n, COALESCE(SUM(total),0) s FROM orders WHERE created_at>? AND status!='cancelled'", week), q("SELECT COUNT(*) n FROM orders WHERE status='pending'"), q("SELECT COUNT(*) n FROM reviews WHERE status='pending'"), q('SELECT COUNT(*) n FROM alerts WHERE notified_at IS NULL'), q('SELECT COUNT(*) n FROM subscribers'), q('SELECT COUNT(*) n FROM customers')]);
    const cat = await loadCatalog(env, true), low = [];
    cat.products.forEach((p) => p.variants.forEach((v, i) => { if (v.stock <= 3) low.push({ pid: p.id, vi: i, name: p.name, variant: [v.color, v.size].filter(Boolean).join(' / '), stock: v.stock }); }));
    return json({ ok: true, today, week: wk, pending: pending.n, pendingReviews: rev.n, openAlerts: alerts.n, subscribers: subs.n, customers: custs.n, low: low.slice(0, 30) });
  }
  if (path === '/orders' && m === 'GET') {
    const st = url.searchParams.get('status'), qs = (url.searchParams.get('q') || '').trim().slice(0, 40), where = [], a = [];
    if (st && STATUSES.includes(st)) { where.push('status=?'); a.push(st); }
    if (qs) { where.push('(id LIKE ? OR phone LIKE ? OR name LIKE ?)'); a.push('%' + qs + '%', '%' + qs + '%', '%' + qs + '%'); }
    const rows = (await env.DB.prepare('SELECT * FROM orders' + (where.length ? ' WHERE ' + where.join(' AND ') : '') + ' ORDER BY created_at DESC LIMIT 200').bind(...a).all()).results;
    return json({ ok: true, orders: rows.map(orderRow) });
  }
  if ((x = path.match(/^\/orders\/(S21-[0-9]{6}-[A-Z2-9]{5})$/))) {
    if (m === 'GET') { const r = await getOrder(env, x[1]); if (!r) throw new HttpError(404, 'Not found'); return json({ ok: true, order: orderRow(r), history: await getEvents(env, x[1]) }); }
    if (m === 'PATCH') { const b = await readJson(req, 4000); const o = await setStatus(env, ctx, x[1], { status: b.status, payStatus: b.payStatus, note: b.note, adminNote: b.adminNote }, origin); invalidate(); return json({ ok: true, order: o }); }
  }
  if (path === '/export/orders.csv' && m === 'GET') {
    const rows = (await env.DB.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 5000').all()).results;
    const cell = (v) => { v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
    const head = ['id', 'date', 'status', 'payment', 'method', 'name', 'phone', 'region', 'items', 'subtotal', 'discount', 'delivery fee', 'total', 'promo', 'referral'];
    const out = [head.join(',')].concat(rows.map((r) => { const c = JSON.parse(r.customer); return [r.id, new Date(r.created_at).toISOString(), r.status, r.pay_status, r.pay_method, c.name, c.phone, c.region, JSON.parse(r.items).map((i) => i.name + ' x' + i.qty).join('; '), r.subtotal, r.discount, r.fee, r.total, r.promo, r.ref].map(cell).join(','); }));
    return new Response(out.join('\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="orders.csv"', 'cache-control': 'no-store' } });
  }
  /* ---- products & stock ---- */
  if (path === '/products' && m === 'GET') {
    const cat = await loadCatalog(env, true), hiddenRows = [...cat.hidden].map((id) => STATIC_PRODUCTS.find((p) => p.id === id)).filter(Boolean);
    return json({ ok: true, categories: cat.categories.map((c) => ({ slug: c.slug, name: c.name })), products: cat.products.map((p) => Object.assign({ source: cat.origin.get(p.id), active: true }, p)).concat(hiddenRows.map((p) => Object.assign({ source: 'site', active: false }, p))) });
  }
  if (path === '/products' && m === 'POST') {
    const cat = await loadCatalog(env, true), b = await readJson(req), maxId = Math.max(0, ...STATIC_PRODUCTS.map((p) => p.id), ...cat.products.map((p) => p.id)) + 1;
    const p = cleanProduct(b, maxId, cat, new Set(cat.products.map((q) => q.slug)));
    await saveProduct(env, p); return json({ ok: true, product: p });
  }
  if ((x = path.match(/^\/products\/(\d+)$/))) {
    const id = Number(x[1]), cat = await loadCatalog(env, true), cur = cat.products.find((p) => p.id === id) || STATIC_PRODUCTS.find((p) => p.id === id);
    if (!cur) throw new HttpError(404, 'Product not found');
    if (m === 'PUT') { const b = await readJson(req); const slugs = new Set(cat.products.filter((p) => p.id !== id).map((p) => p.slug)); const p = cleanProduct(Object.assign({ slug: cur.slug }, b), id, cat, slugs); p.reviewList = cur.reviewList || []; if (b.rating === undefined) { p.rating = cur.rating; p.reviews = cur.reviews; } await saveProduct(env, p); return json({ ok: true, product: p }); }
    if (m === 'DELETE') { await env.DB.prepare('INSERT INTO products(id,slug,data,active,updated_at) VALUES(?,?,?,0,?) ON CONFLICT(id) DO UPDATE SET active=0, updated_at=?').bind(id, cur.slug, JSON.stringify(cur), now(), now()).run(); invalidate(); return json({ ok: true }); }
    if (m === 'POST' && url.searchParams.get('restore') === '1') { await env.DB.prepare('UPDATE products SET active=1, updated_at=? WHERE id=?').bind(now(), id).run(); invalidate(); return json({ ok: true }); }
  }
  if (path === '/stock' && m === 'PUT') {
    const b = await readJson(req, 4000), pid = int(b.pid, 1, 1e7), vi = int(b.vi, 0, 200), qty = int(b.qty, 0, 100000);
    await env.DB.prepare('INSERT INTO stock(pid,vi,qty) VALUES(?,?,?) ON CONFLICT(pid,vi) DO UPDATE SET qty=excluded.qty').bind(pid, vi, qty).run(); invalidate(); return json({ ok: true });
  }
  /* ---- reviews, alerts, subscribers, customers ---- */
  if (path === '/reviews' && m === 'GET') {
    const st = url.searchParams.get('status') || 'pending', rows = (await env.DB.prepare('SELECT * FROM reviews WHERE status=? ORDER BY created_at DESC LIMIT 100').bind(st).all()).results;
    return json({ ok: true, reviews: rows.map((r) => ({ id: r.id, pid: r.pid, rating: r.rating, name: r.name, title: r.title, body: r.body, photos: JSON.parse(r.photos), verified: !!r.verified, status: r.status, createdAt: r.created_at })) });
  }
  if ((x = path.match(/^\/reviews\/(\d+)$/))) {
    if (m === 'PATCH') { const b = await readJson(req, 1000); if (!['approved', 'rejected', 'pending'].includes(b.status)) throw bad('Bad status'); await env.DB.prepare('UPDATE reviews SET status=? WHERE id=?').bind(b.status, Number(x[1])).run(); return json({ ok: true }); }
    if (m === 'DELETE') { await env.DB.prepare('DELETE FROM reviews WHERE id=?').bind(Number(x[1])).run(); return json({ ok: true }); }
  }
  if (path === '/alerts' && m === 'GET') { const rows = (await env.DB.prepare('SELECT * FROM alerts ORDER BY created_at DESC LIMIT 200').all()).results; return json({ ok: true, alerts: rows }); }
  if ((x = path.match(/^\/alerts\/(\d+)$/)) && m === 'DELETE') { await env.DB.prepare('DELETE FROM alerts WHERE id=?').bind(Number(x[1])).run(); return json({ ok: true }); }
  if (path === '/subscribers' && m === 'GET') {
    const rows = (await env.DB.prepare('SELECT email, created_at FROM subscribers ORDER BY created_at DESC LIMIT 5000').all()).results;
    if (url.searchParams.get('format') === 'csv') return new Response('email,subscribed\n' + rows.map((r) => '"' + r.email.replace(/"/g, '""') + '",' + new Date(r.created_at).toISOString()).join('\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="subscribers.csv"' } });
    return json({ ok: true, subscribers: rows });
  }
  if (path === '/customers' && m === 'GET') { const rows = (await env.DB.prepare('SELECT id, name, phone, email, created_at FROM customers ORDER BY created_at DESC LIMIT 300').all()).results; return json({ ok: true, customers: rows }); }
  if ((x = path.match(/^\/customers\/(\d+)\/reset-password$/)) && m === 'POST') {
    const b = await readJson(req, 1000), pw = str(b.password, 100, 6), salt = randomHex(16);
    await env.DB.prepare('UPDATE customers SET pass_hash=?, salt=? WHERE id=?').bind(await hashPassword(pw, salt), salt, Number(x[1])).run(); return json({ ok: true });
  }
  if (path === '/referrals' && m === 'GET') { const rows = (await env.DB.prepare('SELECT u.code, u.order_id, u.created_at, o.total, o.status FROM referral_uses u LEFT JOIN orders o ON o.id=u.order_id ORDER BY u.created_at DESC LIMIT 200').all()).results; return json({ ok: true, uses: rows }); }
  /* ---- image upload (needs an R2 bucket bound as IMAGES) ---- */
  if (path === '/upload' && m === 'POST') {
    if (!env.IMAGES) throw new HttpError(501, 'Image upload needs an R2 bucket. See DEPLOY.md, or paste an image address instead.');
    const type = (req.headers.get('content-type') || '').split(';')[0], ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[type]; if (!ext) throw bad('Use a JPEG, PNG or WebP image');
    const buf = await req.arrayBuffer(); if (buf.byteLength > 3 * 1024 * 1024) throw new HttpError(413, 'Image is larger than 3 MB');
    const key = randomHex(10) + '.' + ext; await env.IMAGES.put(key, buf, { httpMetadata: { contentType: type } }); return json({ ok: true, url: '/img/' + key });
  }
  throw new HttpError(404, 'Not found');
}
async function saveProduct(env, p) {
  const ts = now(), st = [env.DB.prepare('INSERT INTO products(id,slug,data,active,updated_at) VALUES(?,?,?,1,?) ON CONFLICT(id) DO UPDATE SET slug=excluded.slug, data=excluded.data, active=1, updated_at=excluded.updated_at').bind(p.id, p.slug, JSON.stringify(p), ts)];
  p.variants.forEach((v, i) => st.push(env.DB.prepare('INSERT INTO stock(pid,vi,qty) VALUES(?,?,?) ON CONFLICT(pid,vi) DO UPDATE SET qty=excluded.qty').bind(p.id, i, v.stock)));
  await env.DB.batch(st); invalidate();
}
