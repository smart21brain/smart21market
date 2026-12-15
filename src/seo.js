// Search-engine and social-share support: robots.txt, sitemap.xml and /p/<slug> pages that carry the right title, picture and price in the HTML itself.
import { CFG } from './data.js';
import { loadCatalog } from './catalog.js';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const base = (url) => ((CFG.site && CFG.site.url) || url.origin).replace(/\/+$/, '');

export async function seo(env, req, url) {
  const p = url.pathname, b = base(url);
  if (p === '/robots.txt') return new Response('User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\n\nSitemap: ' + b + '/sitemap.xml\n', { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
  const cat = await loadCatalog(env);
  if (p === '/sitemap.xml') {
    const urls = [b + '/'].concat(cat.categories.map((c) => b + '/c/' + c.slug), cat.products.map((x) => b + '/p/' + x.slug));
    return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls.map((u) => '<url><loc>' + esc(u) + '</loc></url>').join('') + '</urlset>', { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
  }
  const shell = await env.ASSETS.fetch(new Request(new URL('/', url), { headers: { accept: 'text/html' } }));
  let m, meta = null;
  if ((m = p.match(/^\/p\/([a-z0-9-]+)\/?$/))) {
    const x = cat.products.find((q) => q.slug === m[1]);
    if (x) {
      const price = x.sale != null ? x.sale : x.price, stock = x.variants.reduce((s, v) => s + v.stock, 0), img = b + '/' + x.images[0].replace(/^\//, ''), canon = b + '/p/' + x.slug;
      meta = { title: x.name + ' — ' + CFG.storeName, desc: x.desc.slice(0, 155), img, canon, type: 'product', noscript: '<h1>' + esc(x.name) + '</h1><p>' + esc(x.desc) + '</p><p>' + esc(CFG.currencyLabel) + ' ' + price.toLocaleString('en-US') + '</p>',
        ld: { '@context': 'https://schema.org', '@type': 'Product', name: x.name, description: x.desc, sku: x.sku, image: x.images.map((i) => b + '/' + i.replace(/^\//, '')), brand: x.brand ? { '@type': 'Brand', name: x.brand } : undefined, offers: { '@type': 'Offer', priceCurrency: 'TZS', price, url: canon, availability: stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' } } };
    }
  } else if ((m = p.match(/^\/c\/([a-z0-9-]+)\/?$/))) {
    const c = cat.categories.find((q) => q.slug === m[1]);
    if (c) meta = { title: c.name + ' — ' + CFG.storeName, desc: 'Shop ' + c.name + ' at ' + CFG.storeName + '. ' + CFG.tagline, img: b + '/' + c.image, canon: b + '/c/' + c.slug, type: 'website', noscript: '<h1>' + esc(c.name) + '</h1>', redirect: '/#/shop?category=' + c.slug };
  }
  if (!meta) return new Response(shell.body, { status: m ? 404 : 200, headers: shell.headers });
  const rw = new HTMLRewriter()
    .on('head', { element(e) { e.prepend('<base href="/">', { html: true }); if (meta.ld) e.append('<script type="application/ld+json">' + JSON.stringify(meta.ld).replace(/</g, '\\u003c') + '</script>', { html: true }); e.append('<meta property="og:url" content="' + esc(meta.canon) + '">', { html: true }); } })
    .on('title', { element(e) { e.setInnerContent(meta.title); } })
    .on('meta[name="description"]', { element(e) { e.setAttribute('content', meta.desc); } })
    .on('meta[property="og:title"]', { element(e) { e.setAttribute('content', meta.title); } })
    .on('meta[property="og:description"]', { element(e) { e.setAttribute('content', meta.desc); } })
    .on('meta[property="og:image"]', { element(e) { e.setAttribute('content', meta.img); } })
    .on('meta[property="og:type"]', { element(e) { e.setAttribute('content', meta.type); } })
    .on('link[rel="canonical"]', { element(e) { e.setAttribute('href', meta.canon); } })
    .on('main#main', { element(e) { e.prepend('<noscript>' + meta.noscript + '</noscript>', { html: true }); } })
    .on('body', { element(e) { if (meta.redirect) e.append('<script>location.replace(' + JSON.stringify(meta.redirect) + ')</script>', { html: true }); } });
  const h = new Headers(shell.headers); h.set('cache-control', 'public, max-age=300'); h.delete('content-length');
  return rw.transform(new Response(shell.body, { status: 200, headers: h }));
}
