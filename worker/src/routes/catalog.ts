import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../types';
import { body, id, intParam, likePattern, notFound, parse, HttpError } from '../lib/http';
import { requireAuth } from '../middleware/auth';
import { rateLimit } from '../middleware/ratelimit';

export const catalog = new Hono<AppEnv>();

const CARD_SELECT = `
  p.id, p.slug, p.name, p.price, p.discount_price, p.rating_avg, p.rating_count, p.sold_count,
  p.flash_sale_ends_at, p.created_at, p.is_sample,
  b.name AS brand, c.name AS category, c.slug AS category_slug, st.name AS store_name,
  (SELECT url FROM product_images WHERE product_id = p.id ORDER BY sort_order LIMIT 1) AS image,
  (SELECT url FROM product_images WHERE product_id = p.id ORDER BY sort_order LIMIT 1 OFFSET 1) AS image2,
  COALESCE((SELECT SUM(inv.quantity - inv.reserved) FROM product_variants v JOIN inventory inv ON inv.variant_id = v.id WHERE v.product_id = p.id AND v.active = 1), 0) AS stock,
  (SELECT COUNT(DISTINCT size) FROM product_variants WHERE product_id = p.id AND active = 1 AND size IS NOT NULL) AS size_count,
  (SELECT v.id FROM product_variants v LEFT JOIN inventory i ON i.variant_id = v.id WHERE v.product_id = p.id AND v.active = 1 AND COALESCE(i.quantity - i.reserved, 0) > 0 ORDER BY v.id LIMIT 1) AS default_variant_id
`;
const CARD_FROM = `
  FROM products p
  JOIN categories c ON c.id = p.category_id
  JOIN stores st ON st.id = p.store_id
  LEFT JOIN brands b ON b.id = p.brand_id
`;

function shapeCard(r: any) {
  return {
    id: r.id, slug: r.slug, name: r.name, brand: r.brand, category: r.category, category_slug: r.category_slug,
    store_name: r.store_name, price: r.price, sale_price: r.discount_price, image: r.image, image2: r.image2,
    rating: r.rating_avg, rating_count: r.rating_count, sold: r.sold_count, in_stock: r.stock > 0, stock: r.stock,
    flash_sale_ends_at: r.flash_sale_ends_at, created_at: r.created_at, is_sample: !!r.is_sample,
    // products sold in several sizes need the shopper to pick one on the details page;
    // colour-only products can be added straight from the card using the first in-stock colour
    needs_options: r.size_count > 1,
    default_variant_id: r.default_variant_id,
  };
}

const SORTS: Record<string, string> = {
  newest: 'p.created_at DESC',
  popular: '(p.sold_count * 3 + p.view_count) DESC, p.created_at DESC',
  price_asc: 'COALESCE(p.discount_price, p.price) ASC',
  price_desc: 'COALESCE(p.discount_price, p.price) DESC',
  rating: 'p.rating_avg DESC, p.rating_count DESC',
};

// ---------------------------------------------------------------- product listing / search
catalog.get('/products', async (c) => {
  const url = new URL(c.req.url);
  const sp = url.searchParams;
  const where: string[] = [`p.status = 'approved'`];
  const args: unknown[] = [];

  const q = sp.get('q')?.trim().slice(0, 100);
  if (q) {
    // name, description, category and brand search; every word must match somewhere
    for (const word of q.split(/\s+/).slice(0, 5)) {
      const pat = likePattern(word);
      where.push(`(p.name LIKE ? ESCAPE '\\' OR p.description LIKE ? ESCAPE '\\' OR c.name LIKE ? ESCAPE '\\' OR b.name LIKE ? ESCAPE '\\' OR p.sku LIKE ? ESCAPE '\\')`);
      args.push(pat, pat, pat, pat, pat);
    }
  }
  const cats = sp.getAll('category').flatMap((s) => s.split(',')).filter(Boolean).slice(0, 15);
  if (cats.length) { where.push(`c.slug IN (${cats.map(() => '?').join(',')})`); args.push(...cats); }
  const brands = sp.getAll('brand').flatMap((s) => s.split(',')).filter(Boolean).slice(0, 15);
  if (brands.length) { where.push(`b.slug IN (${brands.map(() => '?').join(',')})`); args.push(...brands); }
  const store = sp.get('store');
  if (store) { where.push('st.slug = ?'); args.push(store); }

  const min = parseInt(sp.get('min_price') ?? '', 10);
  const max = parseInt(sp.get('max_price') ?? '', 10);
  if (Number.isFinite(min)) { where.push('COALESCE(p.discount_price, p.price) >= ?'); args.push(min); }
  if (Number.isFinite(max)) { where.push('COALESCE(p.discount_price, p.price) <= ?'); args.push(max); }
  const rating = parseFloat(sp.get('min_rating') ?? '');
  if (Number.isFinite(rating)) { where.push('p.rating_avg >= ?'); args.push(rating); }
  if (sp.get('in_stock') === '1') {
    where.push(`EXISTS (SELECT 1 FROM product_variants v JOIN inventory i ON i.variant_id = v.id WHERE v.product_id = p.id AND v.active = 1 AND i.quantity - i.reserved > 0)`);
  }
  const sizes = sp.getAll('size').flatMap((s) => s.split(',')).filter(Boolean).slice(0, 10);
  if (sizes.length) { where.push(`EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND v.active = 1 AND v.size IN (${sizes.map(() => '?').join(',')}))`); args.push(...sizes); }
  const colors = sp.getAll('color').flatMap((s) => s.split(',')).filter(Boolean).slice(0, 10);
  if (colors.length) { where.push(`EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND v.active = 1 AND v.color IN (${colors.map(() => '?').join(',')}))`); args.push(...colors); }
  if (sp.get('on_sale') === '1') where.push('p.discount_price IS NOT NULL');
  if (sp.get('flash') === '1') { where.push('p.flash_sale_ends_at > ?'); args.push(new Date().toISOString()); }

  const sort = SORTS[sp.get('sort') ?? ''] ?? SORTS.popular;
  const limit = intParam(sp.get('limit') ?? undefined, 12, 1, 48);
  const page = intParam(sp.get('page') ?? undefined, 1, 1, 1000);
  const whereSql = where.join(' AND ');

  const [list, count] = await Promise.all([
    c.env.DB.prepare(`SELECT ${CARD_SELECT} ${CARD_FROM} WHERE ${whereSql} ORDER BY ${sort} LIMIT ? OFFSET ?`).bind(...args, limit, (page - 1) * limit).all<any>(),
    c.env.DB.prepare(`SELECT COUNT(*) AS n ${CARD_FROM} WHERE ${whereSql}`).bind(...args).first<{ n: number }>(),
  ]);
  return c.json({ products: list.results.map(shapeCard), total: count?.n ?? 0, page, limit });
});

// ---------------------------------------------------------------- facets for the filter sidebar
catalog.get('/facets', async (c) => {
  const db = c.env.DB;
  const [cats, brands, price, sizes, colors] = await Promise.all([
    db.prepare(`SELECT c.id, c.name, c.slug, COUNT(p.id) AS count FROM categories c LEFT JOIN products p ON p.category_id = c.id AND p.status = 'approved' WHERE c.active = 1 GROUP BY c.id ORDER BY c.sort_order`).all(),
    db.prepare(`SELECT b.id, b.name, b.slug, COUNT(p.id) AS count FROM brands b LEFT JOIN products p ON p.brand_id = b.id AND p.status = 'approved' WHERE b.active = 1 GROUP BY b.id HAVING count > 0 ORDER BY b.name`).all(),
    db.prepare(`SELECT MIN(COALESCE(discount_price, price)) AS min, MAX(COALESCE(discount_price, price)) AS max FROM products WHERE status = 'approved'`).first(),
    db.prepare(`SELECT DISTINCT v.size FROM product_variants v JOIN products p ON p.id = v.product_id AND p.status = 'approved' WHERE v.size IS NOT NULL AND v.active = 1`).all<{ size: string }>(),
    db.prepare(`SELECT v.color, v.color_hex FROM product_variants v JOIN products p ON p.id = v.product_id AND p.status = 'approved' WHERE v.color IS NOT NULL AND v.active = 1 GROUP BY v.color`).all(),
  ]);
  return c.json({ categories: cats.results, brands: brands.results, price: price, sizes: sizes.results.map((s) => s.size), colors: colors.results });
});

// ---------------------------------------------------------------- home page data
catalog.get('/home', async (c) => {
  const db = c.env.DB;
  const now = new Date().toISOString();
  const section = (order: string, extraWhere = '', args: unknown[] = [], limit = 8) =>
    db.prepare(`SELECT ${CARD_SELECT} ${CARD_FROM} WHERE p.status = 'approved' ${extraWhere} ORDER BY ${order} LIMIT ${limit}`).bind(...args).all<any>();
  const [trending, best, fresh, flash, recommended, cats, brands, banners] = await Promise.all([
    section('(p.view_count + p.sold_count * 2) DESC'),
    section('p.sold_count DESC'),
    section('p.created_at DESC'),
    section('p.flash_sale_ends_at ASC', 'AND p.flash_sale_ends_at > ?', [now], 6),
    section('p.rating_avg DESC, p.rating_count DESC'),
    db.prepare(`SELECT id, name, slug, icon, image_url, (SELECT COUNT(*) FROM products WHERE category_id = categories.id AND status = 'approved') AS count FROM categories WHERE active = 1 ORDER BY sort_order`).all(),
    db.prepare(`SELECT b.id, b.name, b.slug, COUNT(p.id) AS count FROM brands b JOIN products p ON p.brand_id = b.id AND p.status = 'approved' WHERE b.active = 1 GROUP BY b.id ORDER BY count DESC`).all(),
    db.prepare(`SELECT id, title, subtitle, image_url, link FROM banners WHERE active = 1 ORDER BY sort_order`).all(),
  ]);
  c.header('Cache-Control', 'public, max-age=30');
  return c.json({
    trending: trending.results.map(shapeCard), best_sellers: best.results.map(shapeCard), new_arrivals: fresh.results.map(shapeCard),
    flash_deals: flash.results.map(shapeCard), recommended: recommended.results.map(shapeCard),
    categories: cats.results, brands: brands.results, banners: banners.results,
  });
});

catalog.get('/categories', async (c) => {
  const { results } = await c.env.DB.prepare(`SELECT id, name, slug, icon, image_url FROM categories WHERE active = 1 ORDER BY sort_order`).all();
  return c.json({ categories: results });
});

catalog.get('/delivery/zones', async (c) => {
  const [zones, methods] = await Promise.all([
    c.env.DB.prepare('SELECT region, fee, free_over, eta_days FROM delivery_zones WHERE active = 1 ORDER BY fee').all(),
    c.env.DB.prepare('SELECT code, name FROM delivery_methods WHERE active = 1').all(),
  ]);
  return c.json({ zones: zones.results, methods: methods.results });
});

// ---------------------------------------------------------------- product details
catalog.get('/products/:slug', async (c) => {
  const slug = c.req.param('slug');
  const db = c.env.DB;
  const p = await db.prepare(
    `SELECT p.*, b.name AS brand, b.slug AS brand_slug, c.name AS category, c.slug AS category_slug,
            st.name AS store_name, st.slug AS store_slug, st.id AS store_id
     FROM products p JOIN categories c ON c.id = p.category_id JOIN stores st ON st.id = p.store_id LEFT JOIN brands b ON b.id = p.brand_id
     WHERE p.slug = ? AND p.status = 'approved'`,
  ).bind(slug).first<any>();
  if (!p) throw notFound('Product not found');

  const [images, variants, reviews, related, dist] = await Promise.all([
    db.prepare('SELECT url, alt FROM product_images WHERE product_id = ? ORDER BY sort_order').bind(p.id).all(),
    db.prepare(
      `SELECT v.id, v.sku, v.color, v.color_hex, v.size, v.price_delta, COALESCE(i.quantity - i.reserved, 0) AS stock
       FROM product_variants v LEFT JOIN inventory i ON i.variant_id = v.id WHERE v.product_id = ? AND v.active = 1 ORDER BY v.id`,
    ).bind(p.id).all(),
    db.prepare(
      `SELECT r.id, r.rating, r.title, r.body, r.verified_purchase, r.created_at, u.full_name AS author
       FROM reviews r JOIN users u ON u.id = r.user_id WHERE r.product_id = ? ORDER BY r.created_at DESC LIMIT 20`,
    ).bind(p.id).all(),
    db.prepare(`SELECT ${CARD_SELECT} ${CARD_FROM} WHERE p.status = 'approved' AND p.id <> ? AND (p.category_id = ? OR p.brand_id = ?) ORDER BY (p.category_id = ?) DESC, p.sold_count DESC LIMIT 4`).bind(p.id, p.category_id, p.brand_id, p.category_id).all<any>(),
    db.prepare('SELECT rating, COUNT(*) AS n FROM reviews WHERE product_id = ? GROUP BY rating').bind(p.id).all<{ rating: number; n: number }>(),
  ]);
  c.executionCtx.waitUntil(db.prepare('UPDATE products SET view_count = view_count + 1 WHERE id = ?').bind(p.id).run());

  let specs: Record<string, string> = {};
  try { specs = JSON.parse(p.specs_json || '{}'); } catch { /* ignore */ }
  return c.json({
    product: {
      id: p.id, slug: p.slug, name: p.name, description: p.description, sku: p.sku, price: p.price, sale_price: p.discount_price,
      brand: p.brand, brand_slug: p.brand_slug, category: p.category, category_slug: p.category_slug,
      store: { id: p.store_id, name: p.store_name, slug: p.store_slug }, rating: p.rating_avg, rating_count: p.rating_count,
      sold: p.sold_count, flash_sale_ends_at: p.flash_sale_ends_at, is_sample: !!p.is_sample, specs, created_at: p.created_at,
    },
    images: images.results, variants: variants.results, reviews: reviews.results,
    rating_distribution: Object.fromEntries([5, 4, 3, 2, 1].map((r) => [r, dist.results.find((d) => d.rating === r)?.n ?? 0])),
    related: related.results.map(shapeCard),
  });
});

const reviewSchema = z.object({ rating: z.number().int().min(1).max(5), title: z.string().trim().max(100).optional(), body: z.string().trim().max(2000).optional() });

catalog.post('/products/:id/reviews', requireAuth, rateLimit('review', 20, 3600), async (c) => {
  const productId = id(c);
  const user = c.get('user')!;
  const data = await body(c, reviewSchema);
  const product = await c.env.DB.prepare(`SELECT id FROM products WHERE id = ? AND status = 'approved'`).bind(productId).first();
  if (!product) throw notFound('Product not found');
  const purchased = await c.env.DB.prepare(
    `SELECT 1 FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.user_id = ? AND oi.product_id = ? AND o.status = 'delivered' LIMIT 1`,
  ).bind(user.id, productId).first();
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO reviews (product_id, user_id, rating, title, body, verified_purchase) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(product_id, user_id) DO UPDATE SET rating = excluded.rating, title = excluded.title, body = excluded.body`,
    ).bind(productId, user.id, data.rating, data.title ?? null, data.body ?? null, purchased ? 1 : 0),
    c.env.DB.prepare(
      `UPDATE products SET rating_avg = (SELECT ROUND(AVG(rating), 1) FROM reviews WHERE product_id = ?1), rating_count = (SELECT COUNT(*) FROM reviews WHERE product_id = ?1) WHERE id = ?1`,
    ).bind(productId),
  ]);
  return c.json({ ok: true }, 201);
});

// ---------------------------------------------------------------- AI image search (architecture hook)
// Image-based search is wired as a provider interface so a vision model + vector index can be dropped in
// without touching the frontend. See docs/IMAGE_SEARCH.md for the Workers AI + Vectorize recipe.
catalog.post('/search/image', rateLimit('image-search', 10, 600), async (c) => {
  throw new HttpError(501, 'Image search is not enabled yet. The endpoint and UI hook are ready; enable Workers AI + Vectorize (see docs/IMAGE_SEARCH.md).');
});
