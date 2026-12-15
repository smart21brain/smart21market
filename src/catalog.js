// Live catalogue = products bundled from public/js/products.js, overlaid with edits/new items from the admin panel (D1) and live stock.
import { STATIC_PRODUCTS, STATIC_CATEGORIES } from './data.js';
import { bad, str, int } from './util.js';

let cache = null;
export function invalidate() { cache = null; }

export async function loadCatalog(env, fresh) {
  if (!fresh && cache && Date.now() - cache.at < 15000) return cache.v;
  const [pr, st] = await env.DB.batch([env.DB.prepare('SELECT id, slug, data, active FROM products'), env.DB.prepare('SELECT pid, vi, qty FROM stock')]);
  const map = new Map(STATIC_PRODUCTS.map((p) => [p.id, JSON.parse(JSON.stringify(p))]));
  const origin = new Map(STATIC_PRODUCTS.map((p) => [p.id, 'site']));
  const hidden = new Set();
  for (const r of pr.results) {
    if (!r.active) { hidden.add(r.id); map.delete(r.id); continue; }
    try { map.set(r.id, JSON.parse(r.data)); origin.set(r.id, 'admin'); } catch (e) { /* ignore broken row */ }
  }
  const products = [...map.values()].sort((a, b) => a.id - b.id);
  const baseStock = {};
  products.forEach((p) => p.variants.forEach((v, i) => { baseStock[p.id + ':' + i] = v.stock; }));
  const stockRows = new Map(st.results.map((r) => [r.pid + ':' + r.vi, r.qty]));
  products.forEach((p) => p.variants.forEach((v, i) => { const q = stockRows.get(p.id + ':' + i); if (q !== undefined) v.stock = Math.max(0, q); }));
  const v = { products, categories: STATIC_CATEGORIES, baseStock, origin, hidden };
  cache = { at: Date.now(), v };
  return v;
}
export const findProduct = (cat, id) => cat.products.find((p) => p.id === id);
export const unitPrice = (p, v) => (p.sale != null ? p.sale : p.price) + (v.delta || 0);

/* Validate and normalise a product coming from the admin panel. Never trust the browser. */
const IMG = /^(images\/[\w\-./%]+|\/img\/[\w\-.]+|https:\/\/[\w\-./%?=&:+~@,]+)$/;
export function cleanProduct(input, id, cat, existingSlugs) {
  const name = str(input.name, 120, 2), price = int(input.price, 0, 1e9), sale = input.sale === null || input.sale === '' || input.sale === undefined ? null : int(input.sale, 0, 1e9);
  if (sale !== null && sale >= price) throw bad('Sale price must be lower than the normal price');
  const category = str(input.category, 60, 1); if (!cat.categories.some((c) => c.slug === category)) throw bad('Unknown category');
  let slug = str(input.slug || name, 100).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'product-' + id;
  if (existingSlugs && existingSlugs.has(slug)) slug = slug + '-' + id;
  const images = (Array.isArray(input.images) ? input.images : []).map((u) => str(u, 300)).filter(Boolean).slice(0, 8);
  if (!images.length) throw bad('Add at least one image');
  images.forEach((u) => { if (!IMG.test(u)) throw bad('Invalid image address: ' + u.slice(0, 40)); });
  const vin = Array.isArray(input.variants) && input.variants.length ? input.variants.slice(0, 40) : [{ color: null, hex: null, size: null, delta: 0, stock: 0 }];
  const variants = vin.map((v) => ({ color: v.color ? str(v.color, 30) : null, hex: v.hex && /^#[0-9a-f]{6}$/i.test(v.hex) ? v.hex : v.color ? '#888888' : null, size: v.size ? str(v.size, 20) : null, delta: int(v.delta, -1e9, 1e9, 0), stock: int(v.stock, 0, 100000, 0) }));
  const specs = {}; if (input.specs && typeof input.specs === 'object') Object.keys(input.specs).slice(0, 30).forEach((k) => { const key = str(k, 40), val = str(input.specs[k], 160); if (key && val) specs[key] = val; });
  return { id, slug, real: true, name, desc: str(input.desc, 2000), price, sale, sku: str(input.sku || 'S21-' + String(id).padStart(4, '0'), 40), category, brand: str(input.brand, 60), rating: Number(input.rating) >= 0 && Number(input.rating) <= 5 ? Number(input.rating) : 0, reviews: int(input.reviews, 0, 1e6, 0), sold: int(input.sold, 0, 1e7, 0), newOrder: int(input.newOrder, 0, 1e6, id), flashDays: int(input.flashDays, 0, 30, 0), specs, images, variants, reviewList: [] };
}
