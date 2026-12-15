// NDIO Worker: serves the website files and the /api (orders, accounts, payments, admin). Everything else is static assets.
import { CFG } from './data.js';
import { HttpError, json, now } from './util.js';
import { loadCatalog } from './catalog.js';
import { createOrder, track, expireStale } from './orders.js';
import { createPayment, payReturn, webhook, paymentsEnabled } from './pay.js';
import * as cu from './customers.js';
import * as ct from './content.js';
import { admin, adminLogin } from './admin.js';
import { seo } from './seo.js';
import { notifyOwner, smsTo, email } from './notify.js';

async function api(req, env, ctx, url) {
  const p = url.pathname.slice(4), m = req.method;           // strip "/api"
  if (!env.DB) throw new HttpError(503, 'Database is not set up. See DEPLOY.md');
  if (p === '/health') return json({ ok: true, payments: paymentsEnabled(env), sms: !!env.AT_API_KEY, uploads: !!env.IMAGES, seo: true });
  if (p === '/catalog' && m === 'GET') { const c = await loadCatalog(env); return json({ ok: true, products: c.products, categories: c.categories }, 200, { 'cache-control': 'public, max-age=20' }); }
  if (p === '/orders' && m === 'POST') return createOrder(env, ctx, req, url.origin);
  if (p === '/track' && m === 'GET') { const { rateLimit } = await import('./util.js'); await rateLimit(env, req, 'track', 20, 60); return track(env, req, url); }
  if (p === '/pay' && m === 'POST') { const { readJson, rateLimit } = await import('./util.js'); await rateLimit(env, req, 'pay', 10, 300); return createPayment(env, ctx, url.origin, await readJson(req, 2000)); }
  if (p === '/pay/return' && m === 'GET') return payReturn(env, ctx, url);
  if (p === '/pay/webhook' && m === 'POST') return webhook(env, ctx, req, url);
  if (p === '/auth/register' && m === 'POST') return cu.register(env, req);
  if (p === '/auth/login' && m === 'POST') return cu.login(env, req);
  if (p === '/me' && m === 'GET') return cu.me(env, req);
  if (p === '/me' && m === 'PUT') return cu.updateMe(env, req);
  if (p === '/me/orders' && m === 'GET') return cu.myOrders(env, req);
  if (p === '/me/wishlist' && m === 'PUT') return cu.setWishlist(env, req);
  if (p === '/reviews' && m === 'GET') return ct.listReviews(env, url);
  if (p === '/reviews' && m === 'POST') return ct.addReview(env, req);
  if (p === '/alerts' && m === 'POST') return ct.addAlert(env, req);
  if (p === '/subscribe' && m === 'POST') return ct.subscribe(env, req);
  if (p === '/referral/register' && m === 'POST') return ct.registerReferral(env, req);
  if (p === '/also-bought' && m === 'GET') return ct.alsoBought(env, url);
  if (p === '/admin/login' && m === 'POST') return adminLogin(env, req);
  if (p.startsWith('/admin/')) return admin(env, ctx, req, url, p.slice(6));
  throw new HttpError(404, 'Not found');
}

async function image(env, url) {
  if (!env.IMAGES) return new Response('Not found', { status: 404 });
  const key = url.pathname.slice(5); if (!/^[a-f0-9]{20}\.(jpg|png|webp)$/.test(key)) return new Response('Not found', { status: 404 });
  const o = await env.IMAGES.get(key); if (!o) return new Response('Not found', { status: 404 });
  return new Response(o.body, { headers: { 'content-type': o.httpMetadata.contentType || 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
}

/* Daily job: cancel stale unpaid orders (stock goes back on sale), send back-in-stock / price-drop alerts, tidy the rate-limit table. */
async function cron(env, ctx) {
  if (!env.DB) return;
  const cancelled = await expireStale(env, ctx);
  const cat = await loadCatalog(env, true), rows = (await env.DB.prepare('SELECT * FROM alerts WHERE notified_at IS NULL LIMIT 300').all()).results;
  for (const a of rows) {
    const p = cat.products.find((x) => x.id === a.pid); if (!p) continue;
    const price = p.sale != null ? p.sale : p.price, stock = p.variants.reduce((s, v) => s + v.stock, 0);
    const hit = a.kind === 'stock' ? stock > 0 : price < a.price; if (!hit) continue;
    const msg = CFG.storeName + ': ' + p.name + (a.kind === 'stock' ? ' is back in stock!' : ' is now ' + CFG.currencyLabel + ' ' + price.toLocaleString('en-US') + '.') + ' ' + ((CFG.site && CFG.site.url) || '') + '/p/' + p.slug;
    const sent = /@/.test(a.contact) ? await email(env, a.contact, p.name + (a.kind === 'stock' ? ' is back' : ' price drop'), msg) : await smsTo(env, a.contact, msg);
    if (sent || (!env.AT_API_KEY && !env.RESEND_API_KEY)) await env.DB.prepare('UPDATE alerts SET notified_at=? WHERE id=?').bind(now(), a.id).run();
  }
  await env.DB.prepare('DELETE FROM rate WHERE reset_at < ?').bind(Math.floor(Date.now() / 1000)).run();
  if (cancelled) await notifyOwner(env, cancelled + ' unpaid order(s) were auto-cancelled and their stock released.');
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), p = url.pathname;
    try {
      if (p.startsWith('/api/')) return await api(req, env, ctx, url);
      if (p === '/robots.txt' || p === '/sitemap.xml' || p.startsWith('/p/') || p.startsWith('/c/')) { if (!env.DB) return env.ASSETS.fetch(req); return await seo(env, req, url); }
      if (p.startsWith('/img/')) return await image(env, url);
      return env.ASSETS.fetch(req);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e && e.stack || e); return json({ error: 'Something went wrong. Please try again.' }, 500);
    }
  },
  async scheduled(event, env, ctx) { ctx.waitUntil(cron(env, ctx)); },
};
