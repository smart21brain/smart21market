import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../types';
import { body, emailSchema } from '../lib/http';
import { rateLimit } from '../middleware/ratelimit';

export const misc = new Hono<AppEnv>();

misc.post('/newsletter', rateLimit('newsletter', 5, 3600), async (c) => {
  const d = await body(c, z.object({ email: emailSchema }));
  await c.env.DB.prepare('INSERT OR IGNORE INTO newsletter_subscribers (email) VALUES (?)').bind(d.email).run();
  return c.json({ ok: true, message: 'Thanks for subscribing!' });
});

misc.get('/settings', async (c) => {
  const { results } = await c.env.DB.prepare(`SELECT key, value FROM settings WHERE key IN ('site_name','tagline','support_email','support_phone','company_address','default_currency')`).all<{ key: string; value: string }>();
  c.header('Cache-Control', 'public, max-age=300');
  return c.json({ settings: Object.fromEntries(results.map((r) => [r.key, r.value])), payment_mode: c.env.PAYMENT_MODE });
});

export const seo = new Hono<AppEnv>();

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

seo.get('/sitemap.xml', async (c) => {
  const origin = c.env.ALLOWED_ORIGIN.replace(/\/$/, '');
  const [products, cats] = await Promise.all([
    c.env.DB.prepare(`SELECT slug, updated_at FROM products WHERE status = 'approved' ORDER BY id`).all<{ slug: string; updated_at: string }>(),
    c.env.DB.prepare(`SELECT slug FROM categories WHERE active = 1`).all<{ slug: string }>(),
  ]);
  const urls = [
    ...['/', '/shop', '/flash-deals', '/new-arrivals', '/brands'].map((p) => `<url><loc>${esc(origin + p)}</loc></url>`),
    ...cats.results.map((r) => `<url><loc>${esc(`${origin}/category/${r.slug}`)}</loc></url>`),
    ...products.results.map((r) => `<url><loc>${esc(`${origin}/product/${r.slug}`)}</loc><lastmod>${r.updated_at.slice(0, 10)}</lastmod></url>`),
  ];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
});

seo.get('/robots.txt', (c) => {
  const origin = c.env.ALLOWED_ORIGIN.replace(/\/$/, '');
  return new Response(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /seller\nDisallow: /account\nDisallow: /checkout\nDisallow: /api/\nSitemap: ${origin}/sitemap.xml\n`, { headers: { 'Content-Type': 'text/plain' } });
});
