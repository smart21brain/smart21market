/* NDIO — vanilla JS storefront. No frameworks, no build step. Hash routing (#/shop) so it works on any static host. */
(function () {
  'use strict';
  var CFG = window.CONFIG, PRODUCTS = window.PRODUCTS, CATEGORIES = window.CATEGORIES;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------------- tiny helpers ---------------- */
  var ICONS = {
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', cart: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
    home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>', grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>', truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.7a1 1 0 0 0-.2-.6l-3-3.7a1 1 0 0 0-.8-.4H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.7 9a1 1 0 0 1-.6 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.2-2.7a1.2 1.2 0 0 1 1.6 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    zap: '<path d="M4 14a1 1 0 0 1-.8-1.6l9.9-10.2a.5.5 0 0 1 .9.4l-1.9 6a1 1 0 0 0 1 1.4h6a1 1 0 0 1 .8 1.6l-9.9 10.2a.5.5 0 0 1-.9-.4l1.9-6A1 1 0 0 0 10 14z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>', plus: '<path d="M5 12h14M12 5v14"/>', minus: '<path d="M5 12h14"/>', trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/>',
    left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>', filter: '<path d="M22 3H2l8 9.5V19l4 2v-8.5z"/>', phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 5L2 7"/>', pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>', info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>', chat: '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.5 8.5 0 0 1-3.8-.9L3 21l2-5.2A8.4 8.4 0 0 1 3 11.5 8.5 8.5 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5z"/>',
  };
  function icon(n, cls) { return '<svg class="i ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[n] || '') + '</svg>'; }
  function hydrate(root) { $$('svg.i[data-i]', root).forEach(function (s) { s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = ICONS[s.getAttribute('data-i')] || ''; s.removeAttribute('data-i'); }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(n) { return CFG.currencyLabel + ' ' + Math.round(n).toLocaleString('en-US'); }
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  };
  function toast(msg, err) {
    var t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.innerHTML = icon(err ? 'info' : 'check') + '<span>' + esc(msg) + '</span>';
    $('#toasts').appendChild(t); setTimeout(function () { t.style.opacity = '0'; t.style.transition = 'opacity .3s'; setTimeout(function () { t.remove(); }, 300); }, 2800);
  }
  function byId(id) { return PRODUCTS.filter(function (p) { return p.id === id; })[0]; }
  function bySlug(s) { return PRODUCTS.filter(function (p) { return p.slug === s; })[0]; }
  function catName(slug) { var c = CATEGORIES.filter(function (x) { return x.slug === slug; })[0]; return c ? c.name : slug; }

  /* flash sale end = end of today + (days-1), so countdowns look the same all day */
  var endOfToday = new Date(); endOfToday.setHours(23, 59, 59, 999);
  function flashEnd(p) { return p.flashDays ? endOfToday.getTime() + (p.flashDays - 1) * 86400000 : 0; }

  /* ---------------- product helpers ---------------- */
  function unit(p, v) { return (p.sale != null ? p.sale : p.price) + (v ? v.delta : 0); }
  function orig(p, v) { return p.price + (v ? v.delta : 0); }
  function pct(p) { return p.sale != null && p.sale < p.price ? Math.round((p.price - p.sale) / p.price * 100) : 0; }
  function totalStock(p) { return p.variants.reduce(function (s, v) { return s + v.stock; }, 0); }
  function sizes(p) { var o = []; p.variants.forEach(function (v) { if (v.size && o.indexOf(v.size) < 0) o.push(v.size); }); return o; }
  function colors(p) { var o = [], seen = {}; p.variants.forEach(function (v) { if (v.color && !seen[v.color]) { seen[v.color] = 1; o.push({ name: v.color, hex: v.hex }); } }); return o; }
  function firstInStock(p) { for (var i = 0; i < p.variants.length; i++) if (p.variants[i].stock > 0) return i; return -1; }
  function starsHtml(r, count) {
    var s = ''; for (var i = 1; i <= 5; i++) s += '<svg viewBox="0 0 24 24" class="' + (i <= Math.round(r) ? 'f' : '') + '">' + ICONS.star + '</svg>';
    return '<span class="stars"><span class="s" role="img" aria-label="' + r + ' out of 5">' + s + '</span>' + (count != null ? '<span>(' + count + ')</span>' : '') + '</span>';
  }

  /* ---------------- persistent state (this browser only) ---------------- */
  var cart = store.get('s21_cart', []);      // [{pid, vi, qty}]
  var wish = store.get('s21_wish', []);      // [pid]
  var orders = store.get('s21_orders', []);
  var promo = store.get('s21_promo', '');
  function save() { store.set('s21_cart', cart); store.set('s21_wish', wish); store.set('s21_orders', orders); store.set('s21_promo', promo); }

  function cartLines() {
    var out = [];
    cart.forEach(function (l) {
      var p = byId(l.pid); if (!p) return; var v = p.variants[l.vi]; if (!v) return;
      out.push({ p: p, v: v, vi: l.vi, qty: Math.min(l.qty, v.stock), unit: unit(p, v), orig: orig(p, v), total: unit(p, v) * Math.min(l.qty, v.stock) });
    });
    return out.filter(function (l) { return l.qty > 0; });
  }
  function subtotalOf(lines) { return lines.reduce(function (s, l) { return s + l.total; }, 0); }
  function getPromo(code) { return (CFG.promoCodes && CFG.promoCodes[code]) || (NDIO.resolvePromo ? NDIO.resolvePromo(code) : null); }
  function promoDiscount(sub) {
    var c = getPromo(promo); if (!promo || !c) return { amount: 0, error: promo ? 'Invalid promo code' : '' };
    if (sub < c.minSubtotal) return { amount: 0, error: 'Spend at least ' + money(c.minSubtotal) + ' to use ' + promo };
    return { amount: c.type === 'percent' ? Math.floor(sub * c.value / 100) : Math.min(c.value, sub), error: '' };
  }
  function deliveryFee(region, method, afterDiscount) {
    if (method === 'pickup') return { fee: 0, eta: 'Ready in 1 day' };
    var z = CFG.deliveryZones.filter(function (x) { return x.region === region; })[0] || CFG.deliveryZones[CFG.deliveryZones.length - 1];
    var free = method === 'standard' && z.freeOver != null && afterDiscount >= z.freeOver;
    return { fee: free ? 0 : Math.round(method === 'express' ? z.fee * CFG.express.multiplier + CFG.express.extra : z.fee), eta: z.eta };
  }
  function cartCount() { return cartLines().reduce(function (s, l) { return s + l.qty; }, 0); }

  function addToCart(pid, vi, qty) {
    var p = byId(pid), v = p && p.variants[vi]; if (!v) { toast('Please choose your options', true); return false; }
    var ex = cart.filter(function (l) { return l.pid === pid && l.vi === vi; })[0];
    var n = (ex ? ex.qty : 0) + (qty || 1);
    if (n > v.stock) { toast(v.stock === 0 ? 'Sorry, this item is out of stock' : 'Only ' + v.stock + ' left in stock', true); return false; }
    if (ex) ex.qty = n; else cart.push({ pid: pid, vi: vi, qty: n });
    save(); updateBadges(); renderDrawer(); return true;
  }
  function setQty(pid, vi, q) {
    var l = cart.filter(function (x) { return x.pid === pid && x.vi === vi; })[0]; if (!l) return;
    var v = byId(pid).variants[vi];
    if (q <= 0) cart = cart.filter(function (x) { return x !== l; });
    else if (q > v.stock) { toast('Only ' + v.stock + ' left in stock', true); return; } else l.qty = q;
    save(); updateBadges(); renderDrawer(); if (route().path === 'cart' || route().path === 'checkout') render();
  }
  function toggleWish(pid) {
    var i = wish.indexOf(pid); if (i >= 0) { wish.splice(i, 1); toast('Removed from wishlist'); } else { wish.push(pid); toast('Added to wishlist'); }
    save(); updateBadges(); $$('.heart[data-pid="' + pid + '"]').forEach(function (b) { b.classList.toggle('on', wish.indexOf(pid) >= 0); b.setAttribute('aria-pressed', wish.indexOf(pid) >= 0); });
    if (route().path === 'wishlist') render();
  }
  function updateBadges() {
    var c = cartCount(), w = wish.length;
    [['#cart-count', c], ['#cart-count-m', c], ['#wish-count', w]].forEach(function (x) { var e = $(x[0]); e.textContent = x[1]; e.hidden = !x[1]; });
  }

  /* ---------------- product card ---------------- */
  function card(p, opts) {
    opts = opts || {}; var pc = pct(p), stock = totalStock(p), liked = wish.indexOf(p.id) >= 0;
    var needs = sizes(p).length > 1;
    var btn = stock === 0 ? '<button class="btn btn-teal" disabled>Sold out</button>' : needs ? '<a class="btn btn-teal" href="#/product/' + p.slug + '">Select options</a>' : '<button class="btn btn-teal" data-action="quick-add" data-pid="' + p.id + '">' + icon('cart') + ' Add to Cart</button>';
    return '<article class="card pcard' + (opts.hl ? ' hl' : '') + '">' +
      '<a class="pimg" href="#/product/' + p.slug + '" aria-label="' + esc(p.name) + '"><img src="' + p.images[0] + '" alt="' + esc(p.name) + '" loading="lazy" width="600" height="600">' + (p.images[1] ? '<img src="' + p.images[1] + '" alt="" aria-hidden="true" loading="lazy">' : '') +
      '<span class="tags">' + (pc ? '<span class="tag">-' + pc + '%</span>' : '') + (stock === 0 ? '<span class="tag red">Sold out</span>' : '') + '</span>' + (p.real ? '' : '<span class="sample">Sample</span>') + '</a>' +
      '<button class="heart' + (liked ? ' on' : '') + '" data-action="wish" data-pid="' + p.id + '" aria-label="Toggle wishlist" aria-pressed="' + liked + '">' + icon('heart') + '</button>' +
      '<div class="pbody">' + (p.brand ? '<div class="pbrand">' + esc(p.brand) + '</div>' : '') + '<a class="pname" href="#/product/' + p.slug + '">' + esc(p.name) + '</a>' + starsHtml(p.rating, p.reviews) +
      '<div class="price"><b>' + money(unit(p)) + '</b>' + (p.sale != null && p.sale < p.price ? '<s>' + money(p.price) + '</s>' : '') + '</div>' +
      (opts.timer && p.flashDays ? '<div class="timer">Ends in <b data-cd="' + flashEnd(p) + '" data-mode="c"></b></div>' : '') + btn + '</div></article>';
  }
  function grid(list, cls, opts) { return '<div class="grid ' + (cls || 'g4') + '">' + list.map(function (p, i) { return card(p, { timer: opts && opts.timer, hl: opts && opts.hlFirst && i === 0 }); }).join('') + '</div>'; }
  function sectionHead(title, sub, link) { return '<div class="sec-head"><div><h2>' + title + '</h2>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (link ? '<a href="' + link + '">View all →</a>' : '') + '</div>'; }

  /* ---------------- routing ---------------- */
  function route() {
    var h = location.hash.replace(/^#\/?/, ''), qi = h.indexOf('?'), q = new URLSearchParams(qi >= 0 ? h.slice(qi + 1) : ''); if (qi >= 0) h = h.slice(0, qi);
    var parts = h.split('/').filter(Boolean); return { path: parts[0] || '', arg: parts[1], q: q };
  }
  var lastPath = null;
  function setMeta(title, desc) {
    document.title = title; var m = $('meta[name="description"]'); if (m && desc) m.setAttribute('content', desc);
    var old = $('#ld'); if (old) old.remove();
  }
  function render() {
    var r = route(), main = $('#main'), html = '', t = CFG.storeName + ' — ' + CFG.tagline;
    switch (r.path) {
      case '': html = pageHome(); break;
      case 'shop': html = pageShop(r, 'all'); t = 'Shop — ' + CFG.storeName; break;
      case 'category': r.q.set('category', r.arg || ''); html = pageShop(r, 'all'); t = catName(r.arg) + ' — ' + CFG.storeName; break;
      case 'flash-deals': html = pageShop(r, 'flash'); t = 'Flash Deals — ' + CFG.storeName; break;
      case 'new-arrivals': html = pageShop(r, 'new'); t = 'New Arrivals — ' + CFG.storeName; break;
      case 'categories': html = pageCategories(); t = 'Categories — ' + CFG.storeName; break;
      case 'brands': html = pageBrands(); t = 'Brands — ' + CFG.storeName; break;
      case 'product': var pp = bySlug(r.arg); html = pp ? pageProduct(pp) : notFound('Product not found'); if (pp) { t = pp.name + ' — ' + CFG.storeName; } break;
      case 'cart': html = pageCart(); t = 'Cart — ' + CFG.storeName; break;
      case 'checkout': html = pageCheckout(); t = 'Checkout — ' + CFG.storeName; break;
      case 'order': html = pageOrder(r.arg); t = 'Order ' + (r.arg || '') + ' — ' + CFG.storeName; break;
      case 'orders': html = pageOrders(); t = 'My orders — ' + CFG.storeName; break;
      case 'wishlist': html = pageWishlist(); t = 'Wishlist — ' + CFG.storeName; break;
      case 'help': html = pageHelp(r.arg); t = 'Help centre — ' + CFG.storeName; break;
      case 'legal': html = pageLegal(r.arg); t = 'Legal — ' + CFG.storeName; break;
      default:
        if (NDIO.routes[r.path]) { var cr = NDIO.routes[r.path](r); html = cr.html; t = cr.title || t; }
        else html = notFound('Page not found');
    }
    setMeta(t, r.path === 'product' && bySlug(r.arg) ? bySlug(r.arg).desc.slice(0, 155) : 'Everything you need. One extraordinary marketplace.');
    main.innerHTML = html; hydrate(main);
    if (r.path === 'product' && bySlug(r.arg)) addJsonLd(bySlug(r.arg));
    if (lastPath !== r.path + '/' + (r.arg || '')) { window.scrollTo(0, 0); lastPath = r.path + '/' + (r.arg || ''); }
    $$('[data-nav]').forEach(function (a) { a.classList.toggle('active', a.getAttribute('data-nav') === r.path); });
    $('#mobile-menu').hidden = true; $('#mobile-search').hidden = true;
    if (r.path === '') startParticles(); tickCountdowns(); hydrate(document);
    NDIO.afterRender.forEach(function (fn) { try { fn(r); } catch (e) { if (window.console) console.error(e); } });
  }
  function addJsonLd(p) {
    var s = document.createElement('script'); s.id = 'ld'; s.type = 'application/ld+json';
    s.text = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.desc, sku: p.sku, image: p.images.map(function (i) { return new URL(i, location.href).href; }), brand: p.brand ? { '@type': 'Brand', name: p.brand } : undefined, aggregateRating: p.reviews ? { '@type': 'AggregateRating', ratingValue: p.rating, reviewCount: p.reviews } : undefined, offers: { '@type': 'Offer', priceCurrency: 'TZS', price: p.sale != null ? p.sale : p.price, availability: totalStock(p) ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' } });
    document.head.appendChild(s);
  }
  function notFound(msg) { return '<div class="wrap page" style="text-align:center;padding:90px 20px"><div style="font-size:72px;font-weight:800;color:var(--teal)">404</div><h1 class="title">' + esc(msg) + '</h1><p class="mute" style="margin:10px 0 24px">It may have been removed or never existed.</p><a class="btn btn-teal" href="#/">Back to home</a></div>'; }

  /* ---------------- pages ---------------- */
  function brandsList() { var m = {}; PRODUCTS.forEach(function (p) { if (p.brand) m[p.brand] = (m[p.brand] || 0) + 1; }); return Object.keys(m).sort().map(function (b) { return { name: b, slug: b.toLowerCase().replace(/[^a-z0-9]+/g, '-'), count: m[b] }; }); }
  function brandSlug(p) { return p.brand ? p.brand.toLowerCase().replace(/[^a-z0-9]+/g, '-') : ''; }

  function pageHome() {
    var trending = PRODUCTS.slice().sort(function (a, b) { return (b.sold * 2 + b.id) - (a.sold * 2 + a.id); }).slice(0, 8);
    var best = PRODUCTS.slice().sort(function (a, b) { return b.sold - a.sold; }).slice(0, 8);
    var fresh = PRODUCTS.slice().sort(function (a, b) { return b.id - a.id; }).slice(0, 8);
    var flash = PRODUCTS.filter(function (p) { return p.flashDays; }).sort(function (a, b) { return a.flashDays - b.flashDays; }).slice(0, 6);
    var rec = PRODUCTS.slice().sort(function (a, b) { return b.rating - a.rating || b.reviews - a.reviews; }).slice(0, 8);
    var fl = trending.slice(0, 3);
    return '<section class="hero"><canvas id="particles" aria-hidden="true"></canvas><div class="wrap hero-grid"><div class="hero-anim"><span class="chip" style="border-color:rgba(42,164,240,.3);background:rgba(42,164,240,.1);color:#b5dcfa">' + icon('zap') + ' THE FUTURE OF SHOPPING.</span>' +
      '<h1 id="hero-title">DISCOVER THE <em>FUTURE</em> OF SHOPPING.</h1><p class="sub">Everything you need. One extraordinary marketplace.</p>' +
      '<div class="hero-cta"><a class="btn btn-teal btn-lg" href="#/shop">EXPLORE PRODUCTS →</a><a class="btn btn-ghost btn-lg" href="#/flash-deals">DISCOVER DEALS</a></div>' +
      '<div class="hero-stats"><div><b>' + CATEGORIES.length + '</b><span>Categories</span></div><div><b>' + PRODUCTS.length + '+</b><span>Products</span></div><div><b>Fast</b><span>Delivery</span></div></div></div>' +
      '<div class="hero-art" aria-hidden="true">' + fl.map(function (p) { return '<div class="glass float"><img src="' + p.images[0] + '" alt=""><div>' + esc(p.name) + '<small>' + money(unit(p)) + '</small></div></div>'; }).join('') + '</div></div></section>' +
      '<div class="wrap"><div class="perks glass">' + [['truck', 'Fast delivery', 'Across Tanzania'], ['shield', 'Safe ordering', 'Confirm on WhatsApp'], ['chat', 'Real support', 'We are here to help'], ['zap', 'Flash deals', 'New offers every week']].map(function (x) { return '<div class="perk"><span>' + icon(x[0]) + '</span><div><b>' + x[1] + '</b><small>' + x[2] + '</small></div></div>'; }).join('') + '</div>' +
      '<section class="section">' + sectionHead('Shop by category', 'Everything you need, in one place', '#/categories') + '<div class="cat-grid">' + CATEGORIES.map(catCard).join('') + '</div></section>' +
      '<section class="section">' + sectionHead('Trending now', 'What everyone is looking at', '#/shop?sort=popular') + grid(trending) + '</section>' +
      (flash.length ? '<section class="section"><div class="flash"><div class="flash-head"><div><span class="pill">🔥 Limited time</span><h2 style="font-size:clamp(22px,3vw,30px);margin-top:8px">Flash sales</h2><p class="mute" style="font-size:14px;margin-top:4px">Grab them before the clock runs out.</p></div><div><div class="mute" style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;margin-bottom:6px">Next deal ends in</div><div class="cd" data-cd="' + flashEnd(flash[0]) + '" data-mode="b"></div></div></div>' + grid(flash, 'g4', { timer: true }) + '</div></section>' : '') +
      '<section class="section">' + sectionHead('Best sellers', 'Loved by our customers', '#/shop?sort=popular') + grid(best) + '</section>' +
      '<section class="section">' + sectionHead('New arrivals', 'Fresh from our sellers', '#/new-arrivals') + grid(fresh) + '</section>' +
      '<section class="section">' + sectionHead('Featured brands', '', '#/brands') + '<div class="brand-grid">' + brandsList().map(brandCard).join('') + '</div></section>' +
      '<section class="section">' + sectionHead('Recommended for you', 'Top rated by shoppers', '#/shop?sort=rating') + grid(rec) + '</section></div>';
  }
  function catCard(c) { var n = PRODUCTS.filter(function (p) { return p.category === c.slug; }).length; return '<a class="cat" href="#/shop?category=' + c.slug + '"><img src="' + c.image + '" alt="" loading="lazy"><span>' + esc(c.name) + '<small>' + n + ' product' + (n === 1 ? '' : 's') + '</small></span></a>'; }
  function brandCard(b) { return '<a class="card brand" href="#/shop?brand=' + b.slug + '"><b>' + esc(b.name) + '</b><small>' + b.count + ' product' + (b.count === 1 ? '' : 's') + '</small></a>'; }
  function pageCategories() { return '<div class="wrap page"><h1 class="title" style="margin-bottom:22px">All categories</h1><div class="cat-grid">' + CATEGORIES.map(catCard).join('') + '</div></div>'; }
  function pageBrands() { return '<div class="wrap page"><h1 class="title" style="margin-bottom:22px">Brands</h1><div class="brand-grid" style="grid-template-columns:repeat(auto-fill,minmax(200px,1fr))">' + brandsList().map(brandCard).join('') + '</div></div>'; }

  /* ---- shop with filters ---- */
  var PER = 12;
  function list(q, k) { return (q.get(k) || '').split(',').filter(Boolean); }
  function pageShop(r, mode) {
    var q = r.q, f = {
      q: (q.get('q') || '').trim().toLowerCase(), cat: list(q, 'category'), brand: list(q, 'brand'), size: list(q, 'size'), color: list(q, 'color'),
      min: parseInt(q.get('min')) || 0, max: parseInt(q.get('max')) || 0, rating: parseFloat(q.get('rating')) || 0, stock: q.get('stock') === '1', sale: q.get('sale') === '1',
      sort: q.get('sort') || (mode === 'new' ? 'newest' : 'popular'), page: parseInt(q.get('page')) || 1,
    };
    var res = PRODUCTS.filter(function (p) {
      if (mode === 'flash' && !p.flashDays) return false;
      if (f.q) { var hay = (p.name + ' ' + p.desc + ' ' + catName(p.category) + ' ' + (p.brand || '') + ' ' + p.sku).toLowerCase(); if (!f.q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; })) return false; }
      if (f.cat.length && f.cat.indexOf(p.category) < 0) return false;
      if (f.brand.length && f.brand.indexOf(brandSlug(p)) < 0) return false;
      if (f.min && unit(p) < f.min) return false; if (f.max && unit(p) > f.max) return false;
      if (f.rating && p.rating < f.rating) return false; if (f.stock && !totalStock(p)) return false; if (f.sale && pct(p) === 0) return false;
      if (f.size.length && !p.variants.some(function (v) { return f.size.indexOf(v.size) >= 0; })) return false;
      if (f.color.length && !p.variants.some(function (v) { return f.color.indexOf(v.color) >= 0; })) return false;
      return true;
    });
    var sorters = { popular: function (a, b) { return (b.sold * 3 + b.id) - (a.sold * 3 + a.id); }, newest: function (a, b) { return b.id - a.id; }, price_asc: function (a, b) { return unit(a) - unit(b); }, price_desc: function (a, b) { return unit(b) - unit(a); }, rating: function (a, b) { return b.rating - a.rating || b.reviews - a.reviews; } };
    res.sort(sorters[f.sort] || sorters.popular);
    var pages = Math.max(1, Math.ceil(res.length / PER)); f.page = Math.min(f.page, pages);
    var show = res.slice((f.page - 1) * PER, f.page * PER);
    var title = mode === 'flash' ? 'Flash Deals' : mode === 'new' ? 'New Arrivals' : f.q ? 'Results for “' + esc(q.get('q')) + '”' : 'Homepage';
    var activeCount = f.cat.length + f.brand.length + f.size.length + f.color.length + (f.min ? 1 : 0) + (f.max ? 1 : 0) + (f.rating ? 1 : 0) + (f.stock ? 1 : 0) + (f.sale ? 1 : 0);
    var chips = f.cat.map(function (c) { return chip('category', c, catName(c)); }).concat(f.brand.map(function (b) { return chip('brand', b, (brandsList().filter(function (x) { return x.slug === b; })[0] || {}).name || b); }), f.size.map(function (s) { return chip('size', s, 'Size ' + s); }), f.color.map(function (c) { return chip('color', c, c); }));
    function chip(k, v, label) { return '<button class="chip" data-action="rm-filter" data-k="' + k + '" data-v="' + esc(v) + '">' + esc(label) + ' ✕</button>'; }
    var body = !show.length ? '<div class="card empty"><div class="emoji">🔍</div><h3>No products found</h3><p>Try adjusting your filters or searching for something else.</p><button class="btn btn-teal" data-action="reset-filters">Reset filters</button></div>' :
      grid(show, 'g3', { timer: mode === 'flash', hlFirst: !activeCount && !f.q && f.page === 1 && mode === 'all' });
    var pager = pages > 1 ? '<nav class="pager" aria-label="Pagination"><button class="btn btn-ghost" data-action="page" data-n="' + (f.page - 1) + '"' + (f.page <= 1 ? ' disabled' : '') + '>Previous</button><span>Page ' + f.page + ' of ' + pages + '</span><button class="btn btn-ghost" data-action="page" data-n="' + (f.page + 1) + '"' + (f.page >= pages ? ' disabled' : '') + '>Next</button></nav>' : '';
    window.__shopMode = mode;
    return '<div class="wrap page"><div class="shop"><aside class="glass filters" aria-label="Filters">' + filtersHtml(f) + '</aside><section aria-live="polite"><div class="shop-top"><div><h1 class="title">' + title + '</h1><p class="mute" style="font-size:14px;margin-top:2px">' + res.length + ' product' + (res.length === 1 ? '' : 's') + '</p></div>' +
      '<div class="tools"><button class="btn btn-ghost only-filters-btn" data-action="open-filters">' + icon('filter') + ' Filters' + (activeCount ? ' (' + activeCount + ')' : '') + '</button><select class="input" data-action="sort" aria-label="Sort products">' + [['popular', 'Popularity'], ['newest', 'Newest'], ['price_asc', 'Price: low to high'], ['price_desc', 'Price: high to low'], ['rating', 'Top rated']].map(function (s) { return '<option value="' + s[0] + '"' + (f.sort === s[0] ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select></div></div>' +
      (chips.length ? '<div class="active-f">' + chips.join('') + '<button class="chip" style="color:#7cc3f7" data-action="reset-filters">Clear all</button></div>' : '') + body + pager + '</section></div></div>';
  }
  function switchRow(k, v, label, on, count) { return '<label class="frow"><span>' + esc(label) + (count != null ? ' <small>(' + count + ')</small>' : '') + '</span><input type="checkbox" class="sr" hidden data-action="toggle" data-k="' + k + '" data-v="' + esc(v) + '"' + (on ? ' checked' : '') + '><span class="switch' + (on ? ' on' : '') + '"></span></label>'; }
  function filtersHtml(f) {
    var bl = brandsList(), allSizes = [], allColors = [], seen = {};
    PRODUCTS.forEach(function (p) { sizes(p).forEach(function (s) { if (allSizes.indexOf(s) < 0) allSizes.push(s); }); colors(p).forEach(function (c) { if (!seen[c.name]) { seen[c.name] = 1; allColors.push(c); } }); });
    allSizes.sort(function (a, b) { var na = parseFloat(a), nb = parseFloat(b); return isNaN(na) || isNaN(nb) ? ['S', 'M', 'L', 'XL'].indexOf(a) - ['S', 'M', 'L', 'XL'].indexOf(b) : na - nb; });
    var prices = PRODUCTS.map(function (p) { return unit(p); }), lo = Math.min.apply(null, prices), hi = Math.max.apply(null, prices);
    return '<div class="fgroup"><h3>Categories</h3>' + CATEGORIES.map(function (c) { return switchRow('category', c.slug, c.name, f.cat.indexOf(c.slug) >= 0, PRODUCTS.filter(function (p) { return p.category === c.slug; }).length); }).join('') + '</div>' +
      '<div class="fgroup"><h3>Availability &amp; deals</h3>' + switchRow('stock', '1', 'In stock only', f.stock) + switchRow('sale', '1', 'On sale', f.sale) +
      '<div class="lbl" style="margin-top:14px">Minimum rating</div><div class="rate-row">' + [0, 3, 4, 4.5].map(function (r) { return '<button class="size-b' + ((f.rating || 0) === r ? ' on' : '') + '" data-action="rating" data-v="' + r + '">' + (r ? r + '★+' : 'Any') + '</button>'; }).join('') + '</div></div>' +
      '<div class="fgroup"><h3>Brand</h3>' + bl.map(function (b) { return '<label class="frow"><span>' + esc(b.name) + '</span><span><small>' + b.count + '</small> <input type="checkbox" class="cb" data-action="toggle" data-k="brand" data-v="' + b.slug + '"' + (f.brand.indexOf(b.slug) >= 0 ? ' checked' : '') + '></span></label>'; }).join('') + '</div>' +
      '<div class="fgroup"><h3>Price range</h3><div class="price-inputs"><input class="input" type="number" min="0" step="1000" placeholder="' + lo + '" value="' + (f.min || '') + '" data-action="price" data-k="min" aria-label="Minimum price"><span class="mute">–</span><input class="input" type="number" min="0" step="1000" placeholder="' + hi + '" value="' + (f.max || '') + '" data-action="price" data-k="max" aria-label="Maximum price"></div><p class="mute" style="font-size:11px;margin-top:8px">' + money(lo) + ' – ' + money(hi) + '</p></div>' +
      '<div class="fgroup"><h3>Size</h3><div class="size-row">' + allSizes.map(function (s) { return '<button class="size-b' + (f.size.indexOf(s) >= 0 ? ' on' : '') + '" data-action="toggle-btn" data-k="size" data-v="' + esc(s) + '">' + esc(s) + '</button>'; }).join('') + '</div></div>' +
      '<div class="fgroup"><h3>Colour</h3><div class="color-row">' + allColors.map(function (c) { return '<button class="dot' + (f.color.indexOf(c.name) >= 0 ? ' on' : '') + '" style="background:' + esc(c.hex) + '" title="' + esc(c.name) + '" aria-label="' + esc(c.name) + '" data-action="toggle-btn" data-k="color" data-v="' + esc(c.name) + '"></button>'; }).join('') + '</div></div>';
  }
  function setQuery(mut) {
    var r = route(), q = new URLSearchParams(r.q.toString());
    if (r.path === 'category' && r.arg) q.set('category', r.arg);
    mut(q); q.delete('page' in {} ? '' : '_'); var s = q.toString();
    var base = (r.path === 'flash-deals' || r.path === 'new-arrivals') ? r.path : 'shop';
    var next = '#/' + base + (s ? '?' + s : ''); if (location.hash === next) render(); else location.hash = next;
  }
  function toggleIn(q, k, v) { var a = list(q, k), i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); if (a.length) q.set(k, a.join(',')); else q.delete(k); q.delete('page'); }

  /* ---- product page ---- */
  var sel = { pid: 0, color: null, size: null, qty: 1, img: 0, tab: 'description' };
  function selVariantIndex(p) { for (var i = 0; i < p.variants.length; i++) { var v = p.variants[i]; if ((v.color || null) === sel.color && (v.size || null) === sel.size) return i; } return -1; }
  function pageProduct(p) {
    if (sel.pid !== p.id) { var fi = firstInStock(p), v = p.variants[fi < 0 ? 0 : fi]; sel = { pid: p.id, color: v.color || null, size: v.size || null, qty: 1, img: 0, tab: 'description' }; }
    var vi = selVariantIndex(p), v = p.variants[vi], u = unit(p, v), o = orig(p, v), stock = v ? v.stock : 0, cs = colors(p), ss = sizes(p);
    var rel = PRODUCTS.filter(function (x) { return x.id !== p.id && x.category === p.category; }).slice(0, 4);
    if (rel.length < 4) PRODUCTS.forEach(function (x) { if (rel.length < 4 && x.id !== p.id && rel.indexOf(x) < 0 && x.brand === p.brand) rel.push(x); });
    var dist = [5, 4, 3, 2, 1].map(function (n) { return p.reviewList.filter(function (r) { return r.rating === n; }).length; });
    var tabBody = sel.tab === 'description' ? '<p style="max-width:720px;line-height:1.7;color:rgba(255,255,255,.75)">' + esc(p.desc) + '</p>' :
      sel.tab === 'specs' ? '<dl class="card specs" style="margin:0">' + (Object.keys(p.specs).length ? Object.keys(p.specs).map(function (k) { return '<div><dt>' + esc(k) + '</dt><dd>' + esc(p.specs[k]) + '</dd></div>'; }).join('') : '<div>No specifications provided.</div>') + '</dl>' :
      '<div class="reviews-grid"><div><div class="big-rate">' + (p.reviews ? p.rating.toFixed(1) : '—') + '</div>' + starsHtml(p.rating) + '<p class="mute" style="font-size:14px;margin-top:4px">' + p.reviews + ' review' + (p.reviews === 1 ? '' : 's') + '</p></div><div>' + (p.reviewList.length ? p.reviewList.map(function (r) { return '<article class="card review">' + starsHtml(r.rating) + (r.title ? '<h4>' + esc(r.title) + '</h4>' : '') + (r.body ? '<p>' + esc(r.body) + '</p>' : '') + '</article>'; }).join('') : '<p class="mute">No reviews yet.</p>') + '</div></div>';
    var liked = wish.indexOf(p.id) >= 0;
    return '<div class="wrap page" style="padding-bottom:110px"><nav class="crumbs" aria-label="Breadcrumb"><a href="#/">Home</a>/<a href="#/shop?category=' + p.category + '">' + esc(catName(p.category)) + '</a>/<span style="color:#fff">' + esc(p.name) + '</span></nav>' +
      '<div class="pdp"><div class="gallery"><div class="gmain"><img src="' + p.images[sel.img] + '" alt="' + esc(p.name) + ' image ' + (sel.img + 1) + '">' + (pct(p) ? '<span class="tags" style="left:16px;top:16px"><span class="tag" style="font-size:14px;padding:4px 12px">-' + pct(p) + '%</span></span>' : '') +
      '<button class="heart' + (liked ? ' on' : '') + '" style="right:14px;top:14px;width:40px;height:40px" data-action="wish" data-pid="' + p.id + '" aria-label="Toggle wishlist" aria-pressed="' + liked + '">' + icon('heart') + '</button>' +
      (p.images.length > 1 ? '<button class="gnav l" data-action="img-prev" aria-label="Previous image">' + icon('left') + '</button><button class="gnav r" data-action="img-next" aria-label="Next image">' + icon('right') + '</button><div class="gdots">' + p.images.map(function (_, i) { return '<i class="' + (i === sel.img ? 'on' : '') + '"></i>'; }).join('') + '</div>' : '') + '</div>' +
      '<div class="thumbs">' + p.images.map(function (im, i) { return '<button class="' + (i === sel.img ? 'on' : '') + '" data-action="img" data-i="' + i + '" aria-label="View image ' + (i + 1) + '"><img src="' + im + '" alt="" loading="lazy"></button>'; }).join('') + '</div></div>' +
      '<div>' + (p.brand ? '<a class="pbrand" style="font-size:12px;letter-spacing:.2em" href="#/shop?brand=' + brandSlug(p) + '">' + esc(p.brand) + '</a>' : '') + '<h1>' + esc(p.name) + '</h1>' +
      '<div class="meta">' + starsHtml(p.rating, p.reviews) + '<span>|</span><span>' + p.sold + ' sold</span><span>|</span><span>SKU ' + esc(p.sku) + '</span></div>' +
      (p.real ? '' : '<p class="note">Sample product — demonstration data, not a real item for sale.</p>') +
      '<div class="pdp-price"><b>' + money(u) + '</b>' + (u < o ? '<s>' + money(o) + '</s><span class="pill">Save ' + money(o - u) + '</span>' : '') + '</div>' +
      (p.flashDays ? '<div class="meta"><span class="pill warn">Flash sale ends in</span><b style="font-family:ui-monospace,monospace;color:var(--teal)" data-cd="' + flashEnd(p) + '" data-mode="c"></b></div>' : '') +
      (cs.length ? '<div class="opt"><div class="lbl">Colour: <span style="text-transform:none;letter-spacing:0;color:#fff">' + esc(sel.color) + '</span></div><div class="color-row">' + cs.map(function (c) { return '<button class="dot' + (sel.color === c.name ? ' on' : '') + '" style="width:36px;height:36px;background:' + esc(c.hex) + '" data-action="pick-color" data-v="' + esc(c.name) + '" aria-label="' + esc(c.name) + '" aria-pressed="' + (sel.color === c.name) + '"></button>'; }).join('') + '</div></div>' : '') +
      (ss.length ? '<div class="opt"><div class="lbl">Size</div><div class="size-row">' + ss.map(function (s) { var ok = p.variants.some(function (x) { return x.size === s && (x.color || null) === sel.color && x.stock > 0; }); return '<button class="size-b' + (sel.size === s ? ' on' : '') + '" style="padding:9px 14px;font-size:14px" data-action="pick-size" data-v="' + esc(s) + '"' + (ok ? '' : ' disabled') + '>' + esc(s) + '</button>'; }).join('') + '</div></div>' : '') +
      '<div class="opt" style="display:flex;gap:16px;align-items:center;flex-wrap:wrap"><div class="qty"><button data-action="qty-dec" aria-label="Decrease quantity">' + icon('minus') + '</button><span aria-live="polite">' + sel.qty + '</span><button data-action="qty-inc" aria-label="Increase quantity">' + icon('plus') + '</button></div><span class="stock ' + (stock === 0 ? 'out' : stock <= 5 ? 'low' : '') + '">' + (!v ? 'Select options' : stock === 0 ? 'Out of stock' : stock <= 5 ? 'Only ' + stock + ' left!' : 'In stock (' + stock + ' available)') + '</span></div>' +
      '<div class="actions"><button class="btn btn-ghost" data-action="add" ' + (stock ? '' : 'disabled') + '>' + icon('cart') + ' Add to Cart</button><button class="btn btn-teal btn-lg" data-action="buy" ' + (stock ? '' : 'disabled') + '>' + icon('zap') + ' BUY NOW</button></div>' +
      '<div class="trust">' + [['truck', 'Fast delivery', 'Fees by region'], ['shield', 'Safe ordering', 'Confirmed on WhatsApp'], ['chat', 'Real support', 'Ask us anything']].map(function (x) { return '<div class="glass">' + icon(x[0]) + '<span style="font-weight:600">' + x[1] + '<small>' + x[2] + '</small></span></div>'; }).join('') + '</div></div></div>' +
      '<div class="tabs" role="tablist">' + [['description', 'Description'], ['specs', 'Specifications'], ['reviews', 'Reviews (' + p.reviews + ')']].map(function (t) { return '<button role="tab" class="' + (sel.tab === t[0] ? 'on' : '') + '" aria-selected="' + (sel.tab === t[0]) + '" data-action="tab" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' + tabBody +
      (rel.length ? '<section class="section">' + sectionHead('You may also like') + grid(rel) + '</section>' : '') + '</div>' +
      '<div class="sticky-buy"><button class="btn btn-ghost" data-action="add" aria-label="Add to cart" ' + (stock ? '' : 'disabled') + '>' + icon('cart') + '</button><button class="btn btn-teal btn-lg" data-action="buy" ' + (stock ? '' : 'disabled') + '>BUY NOW · ' + money(u * sel.qty) + '</button></div>';
  }

  /* ---- cart drawer + page ---- */
  function lineHtml(l, big) {
    return '<div class="card line"><a href="#/product/' + l.p.slug + '"><img src="' + l.p.images[0] + '" alt="' + esc(l.p.name) + '"></a><div class="info"><div class="t"><a href="#/product/' + l.p.slug + '">' + esc(l.p.name) + '</a><button class="x" data-action="remove" data-pid="' + l.p.id + '" data-vi="' + l.vi + '" aria-label="Remove ' + esc(l.p.name) + '">' + icon('trash') + '</button></div>' +
      ((l.v.color || l.v.size) ? '<div class="v">' + esc([l.v.color, l.v.size].filter(Boolean).join(' · ')) + '</div>' : '') + (big ? '<div class="v">' + money(l.unit) + (l.unit < l.orig ? ' <s>' + money(l.orig) + '</s>' : '') + '</div>' : '') +
      '<div class="b"><div class="qty"><button data-action="dec" data-pid="' + l.p.id + '" data-vi="' + l.vi + '" aria-label="Decrease">' + icon('minus') + '</button><span>' + l.qty + '</span><button data-action="inc" data-pid="' + l.p.id + '" data-vi="' + l.vi + '" aria-label="Increase"' + (l.qty >= l.v.stock ? ' disabled' : '') + '>' + icon('plus') + '</button></div><b>' + money(l.total) + '</b></div></div></div>';
  }
  function renderDrawer() { renderDrawerBase(); NDIO.afterDrawer.forEach(function (fn) { try { fn(); } catch (e) { if (window.console) console.error(e); } }); }
  function renderDrawerBase() {
    var lines = cartLines(), sub = subtotalOf(lines), d = promoDiscount(sub);
    $('#cart-drawer').innerHTML = '<div class="drawer-head"><h2>Your cart <span class="mute" style="font-size:14px;font-weight:400">(' + cartCount() + ')</span></h2><button class="icon-btn" data-action="close-cart" aria-label="Close cart">' + icon('x') + '</button></div>' +
      (lines.length ? '<div class="drawer-body">' + lines.map(function (l) { return lineHtml(l); }).join('') + '</div><div class="drawer-foot"><div class="row"><span>Subtotal</span><span>' + money(sub) + '</span></div>' + (d.amount ? '<div class="row acc"><span>Discount (' + promo + ')</span><span>- ' + money(d.amount) + '</span></div>' : '') + '<p class="mute" style="font-size:12px">Delivery calculated at checkout.</p><a class="btn btn-teal btn-block btn-lg" href="#/checkout" data-action="close-cart">Checkout · ' + money(sub - d.amount) + '</a><a class="btn btn-ghost btn-block" href="#/cart" data-action="close-cart">View full cart</a></div>' :
        '<div class="drawer-body" style="place-content:center;text-align:center;min-height:60%"><div style="font-size:48px">🛍️</div><h3 style="font-size:18px">Your cart is empty</h3><p class="mute" style="font-size:14px">Discover something extraordinary.</p><a class="btn btn-teal" href="#/shop" data-action="close-cart" style="justify-self:center;margin-top:8px">Explore products</a></div>');
    hydrate($('#cart-drawer'));
  }
  function openCart() { renderDrawer(); $('#backdrop').hidden = false; var d = $('#cart-drawer'); d.classList.add('open'); d.setAttribute('aria-hidden', 'false'); document.body.style.overflow = 'hidden'; }
  function closeCart() { $('#backdrop').hidden = true; var d = $('#cart-drawer'); d.classList.remove('open'); d.setAttribute('aria-hidden', 'true'); document.body.style.overflow = ''; }

  function stepsHtml(n) { var s = ['Cart', 'Shipping', 'Payment', 'Confirm']; return '<ol class="steps" style="list-style:none;padding:0" aria-label="Checkout progress">' + s.map(function (x, i) { var k = i + 1; return '<li class="step ' + (k === n ? 'on' : k < n ? 'done' : '') + '"><i>' + (k < n ? '✓' : k) + '</i><span>' + x + '</span></li>' + (k < 4 ? '<hr class="' + (k < n ? 'done' : '') + '">' : ''); }).join('') + '</ol>'; }
  function summaryHtml(lines, region, method) {
    var sub = subtotalOf(lines), d = promoDiscount(sub), dl = method ? deliveryFee(region, method, sub - d.amount) : null, tot = sub - d.amount + (dl ? dl.fee : 0);
    return '<div class="row"><span>Subtotal</span><span>' + money(sub) + '</span></div>' + (d.amount ? '<div class="row acc"><span>Discount (' + promo + ')</span><span>- ' + money(d.amount) + '</span></div>' : '') + '<div class="row"><span>Delivery</span><span>' + (dl ? (dl.fee ? money(dl.fee) : 'Free') : 'Calculated at checkout') + '</span></div><div class="row tot hr"><span>' + (dl ? 'Total' : 'Estimated total') + '</span><span>' + money(tot) + '</span></div>';
  }
  function pageCart() {
    var lines = cartLines(); if (!lines.length) return '<div class="wrap page page-narrow"><div class="card empty"><div class="emoji">🛍️</div><h3>Your cart is empty</h3><p>Looks like you haven\'t added anything yet.</p><a class="btn btn-teal" href="#/shop">Start shopping</a></div></div>';
    var sub = subtotalOf(lines), d = promoDiscount(sub);
    return '<div class="wrap page">' + stepsHtml(1) + '<h1 class="title" style="margin-bottom:22px">Shopping cart</h1><div class="two"><div style="display:grid;gap:12px">' + lines.map(function (l) { return lineHtml(l, true); }).join('') + '</div>' +
      '<aside class="card box" style="display:grid;gap:14px"><h2 style="margin:0">Order summary</h2>' + (promo && !d.error ? '<div class="glass" style="display:flex;justify-content:space-between;padding:10px 12px;border-radius:12px;color:#b5dcfa;font-size:14px"><span>' + esc(promo) + ' applied</span><button data-action="remove-promo" class="x" aria-label="Remove promo code">' + icon('x') + '</button></div>' : '<form id="promo-form" style="display:flex;gap:8px"><input class="input" id="promo-input" placeholder="Promo code" aria-label="Promo code" style="text-transform:uppercase"><button class="btn btn-ghost">Apply</button></form>') + (d.error ? '<p class="err" style="margin:0">' + esc(d.error) + '</p>' : '') +
      '<div style="display:grid;gap:10px">' + summaryHtml(lines) + '</div><a class="btn btn-teal btn-block btn-lg" href="#/checkout">Proceed to checkout →</a><a href="#/shop" class="mute" style="text-align:center;font-size:14px">Continue shopping</a><p class="mute" style="font-size:11px;text-align:center">Try <code style="color:#b5dcfa">WELCOME10</code> for 10% off orders over ' + money(CFG.promoCodes.WELCOME10 ? CFG.promoCodes.WELCOME10.minSubtotal : 0) + '.</p></aside></div></div>';
  }

  /* ---- checkout ---- */
  var co = Object.assign({ step: 2, name: '', phone: '', email: '', line1: '', city: '', region: 'Dar es Salaam', notes: '', delivery: 'standard', pay: '' }, store.get('s21_customer', {}));
  co.step = 2; co.pay = '';
  function pageCheckout() {
    var lines = cartLines(); if (!lines.length) return '<div class="wrap page page-narrow"><div class="card empty"><div class="emoji">🛍️</div><h3>Nothing to check out</h3><p>Your cart is empty.</p><a class="btn btn-teal" href="#/shop">Browse products</a></div></div>';
    var dl = deliveryFee(co.region, co.delivery, subtotalOf(lines) - promoDiscount(subtotalOf(lines)).amount), method = CFG.paymentMethods.filter(function (m) { return m.id === co.pay; })[0], body = '';
    if (co.step === 2) body = '<section class="card box"><h2>Customer information &amp; delivery address</h2><div class="fgrid">' +
      field('name', 'Full name', 'text', 'name') + field('phone', 'Phone / WhatsApp', 'tel', 'tel', '+255 7XX XXX XXX') + field('email', 'Email (optional)', 'email', 'email', '', 'full') + field('line1', 'Street address / landmark', 'text', 'address-line1', '', 'full') + field('city', 'City / town', 'text', 'address-level2') +
      '<div><label class="lbl" for="f-region">Region</label><select class="input" id="f-region" data-action="field" data-k="region">' + CFG.deliveryZones.map(function (z) { return '<option' + (z.region === co.region ? ' selected' : '') + '>' + esc(z.region) + '</option>'; }).join('') + '</select></div></div>' +
      '<div style="margin-top:20px"><div class="lbl">Delivery method</div><div class="opts c3">' + [['standard', 'Standard delivery'], ['express', 'Express delivery'], ['pickup', 'Store pickup (free)']].map(function (m) { return '<button class="opt-card' + (co.delivery === m[0] ? ' on' : '') + '" data-action="delivery" data-v="' + m[0] + '">' + icon('truck') + '<span><b>' + m[1] + '</b></span></button>'; }).join('') + '</div><p class="mute" style="font-size:12px;margin-top:8px">' + (dl.fee ? 'Delivery ' + money(dl.fee) : 'Free delivery') + ' · estimated ' + dl.eta + '</p></div>' +
      '<div style="margin-top:16px"><label class="lbl" for="f-notes">Order notes (optional)</label><textarea class="input" id="f-notes" rows="2" maxlength="300" data-action="field" data-k="notes">' + esc(co.notes) + '</textarea></div><div id="co-err" class="err"></div>' +
      '<div class="nav-row"><a class="btn btn-ghost" href="#/cart">← Cart</a><button class="btn btn-teal" data-action="to-payment">Continue to payment →</button></div></section>';
    else if (co.step === 3) {
      var groups = {}; CFG.paymentMethods.forEach(function (m) { (groups[m.group] = groups[m.group] || []).push(m); });
      body = '<section class="card box"><h2>Payment method</h2><div class="warn-box" style="margin-bottom:18px">' + icon('info') + '<p><b>How payment works.</b> This store does not take payments on the website. Choose how you will pay; after you place the order you will see the payment details and your order is sent to us on WhatsApp. We confirm payment manually before shipping.</p></div>' +
        Object.keys(groups).map(function (g) { return '<div style="margin-bottom:16px"><div class="lbl">' + esc(g) + '</div><div class="opts c2">' + groups[g].map(function (m) { return '<button class="opt-card' + (co.pay === m.id ? ' on' : '') + '" data-action="pay" data-v="' + m.id + '"><span><b>' + esc(m.label) + '</b></span>' + (co.pay === m.id ? '<span style="margin-left:auto;color:var(--teal)">' + icon('check') + '</span>' : '') + '</button>'; }).join('') + '</div></div>'; }).join('') +
        (method ? '<div class="pay-info glass"><b>' + esc(method.label) + '</b><br><span class="mute">' + esc(method.info) + '</span></div>' : '') +
        '<div class="nav-row"><button class="btn btn-ghost" data-action="goto-step" data-n="2">← Shipping</button><button class="btn btn-teal" data-action="goto-step" data-n="4"' + (co.pay ? '' : ' disabled') + '>Review order →</button></div></section>';
    } else body = '<section class="card box"><h2>Review &amp; confirm</h2><div class="fgrid"><div class="glass" style="padding:16px;border-radius:12px;font-size:14px"><div class="lbl">Deliver to</div><b>' + esc(co.name) + '</b><br><span class="mute">' + esc(co.line1) + ', ' + esc(co.city) + ', ' + esc(co.region) + '<br>' + esc(co.phone) + '</span><br><a href="#" data-action="goto-step" data-n="2" style="color:var(--teal);font-size:12px">Edit</a></div>' +
      '<div class="glass" style="padding:16px;border-radius:12px;font-size:14px"><div class="lbl">Payment &amp; delivery</div><b>' + esc(method.label) + '</b><br><span class="mute">' + esc({ standard: 'Standard delivery', express: 'Express delivery', pickup: 'Store pickup' }[co.delivery]) + ' · ' + dl.eta + '</span><br><a href="#" data-action="goto-step" data-n="3" style="color:var(--teal);font-size:12px">Edit</a></div></div>' +
      '<div class="warn-box" style="margin-top:16px">' + icon('info') + '<p>Placing the order saves it on this device and opens WhatsApp with your order ready to send to ' + esc(CFG.storeName) + '. <b>Your order is only confirmed once we reply.</b> No payment is taken on this website.</p></div>' +
      '<div class="nav-row"><button class="btn btn-ghost" data-action="goto-step" data-n="3">← Back</button><button class="btn btn-teal btn-lg" data-action="place">Place order · ' + money(subtotalOf(lines) - promoDiscount(subtotalOf(lines)).amount + dl.fee) + '</button></div></section>';
    return '<div class="wrap page">' + stepsHtml(co.step) + '<h1 class="title" style="margin-bottom:22px">Streamlined checkout</h1><div class="two"><div>' + body + '</div><aside class="card box" style="display:grid;gap:14px"><h2 style="margin:0">Order summary</h2><div style="display:grid;gap:12px;max-height:240px;overflow:auto">' + lines.map(function (l) { return '<div class="sumline"><img src="' + l.p.images[0] + '" alt=""><div>' + esc(l.p.name) + '<small>' + esc([l.v.color, l.v.size].filter(Boolean).join(' · ')) + ' × ' + l.qty + '</small></div><b style="font-size:14px">' + money(l.total) + '</b></div>'; }).join('') + '</div><div style="display:grid;gap:10px;border-top:1px solid var(--line);padding-top:14px">' + summaryHtml(lines, co.region, co.delivery) + '</div></aside></div></div>';
  }
  function field(k, label, type, ac, ph, cls) { return '<div class="' + (cls || '') + '"><label class="lbl" for="f-' + k + '">' + label + '</label><input class="input" id="f-' + k + '" type="' + type + '" autocomplete="' + ac + '" placeholder="' + esc(ph || '') + '" value="' + esc(co[k]) + '" data-action="field" data-k="' + k + '"></div>'; }

  function orderNumber() { var d = new Date(), s = ''; for (var i = 0; i < 5; i++) s += 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]; return 'S21-' + String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + s; }
  function waText(o) {
    var t = '*New order ' + o.id + '*\n\n';
    o.items.forEach(function (i) { t += '• ' + i.name + (i.variant ? ' (' + i.variant + ')' : '') + ' × ' + i.qty + ' — ' + money(i.total) + '\n'; });
    t += '\nSubtotal: ' + money(o.subtotal) + (o.discount ? '\nDiscount (' + o.promo + '): -' + money(o.discount) : '') + '\nDelivery: ' + (o.fee ? money(o.fee) : 'Free') + '\n*Total: ' + money(o.total) + '*\n\nPayment method: ' + o.payLabel + '\nDelivery: ' + o.deliveryLabel + '\n\nName: ' + o.customer.name + '\nPhone: ' + o.customer.phone + (o.customer.email ? '\nEmail: ' + o.customer.email : '') + '\nAddress: ' + o.customer.line1 + ', ' + o.customer.city + ', ' + o.customer.region + (o.customer.notes ? '\nNotes: ' + o.customer.notes : '') + (o.pickup ? '\nPickup point: ' + o.pickup : '') + (o.ref ? '\nReferral code: ' + o.ref : '');
    return t;
  }
  function waLink(o) { return 'https://wa.me/' + CFG.whatsappNumber.replace(/\D/g, '') + '?text=' + encodeURIComponent(waText(o)); }
  function placeOrder() {
    var lines = cartLines(); if (!lines.length) return; var sub = subtotalOf(lines), d = promoDiscount(sub), dl = deliveryFee(co.region, co.delivery, sub - d.amount), m = CFG.paymentMethods.filter(function (x) { return x.id === co.pay; })[0];
    var o = { id: orderNumber(), date: new Date().toISOString(), status: 'Awaiting confirmation', subtotal: sub, discount: d.amount, promo: d.amount ? promo : '', fee: dl.fee, total: sub - d.amount + dl.fee, pay: co.pay, payLabel: m.label, payInfo: m.info, deliveryLabel: { standard: 'Standard delivery', express: 'Express delivery', pickup: 'Store pickup' }[co.delivery] + ' (' + dl.eta + ')',
      customer: { name: co.name, phone: co.phone, email: co.email, line1: co.line1, city: co.city, region: co.region, notes: co.notes },
      items: lines.map(function (l) { return { pid: l.p.id, vi: l.vi, name: l.p.name, variant: [l.v.color, l.v.size].filter(Boolean).join(' / '), qty: l.qty, total: l.total, image: l.p.images[0] }; }) };
    o.delivery = co.delivery;
    NDIO.beforeOrder.forEach(function (fn) { try { fn(o); } catch (e) { if (window.console) console.error(e); } });
    orders.unshift(o); cart = []; promo = ''; save(); updateBadges(); renderDrawer();
    var online = m.online && NDIO.startOnlinePayment;
    if (!online) window.open(waLink(o), '_blank', 'noopener');
    NDIO.afterOrder.forEach(function (fn) { try { fn(o); } catch (e) { if (window.console) console.error(e); } });
    if (online) { NDIO.startOnlinePayment(o); return; }
    location.hash = '#/order/' + o.id;
  }
  function pageOrder(id) {
    var o = orders.filter(function (x) { return x.id === id; })[0]; if (!o) return notFound('Order not found on this device');
    return '<div class="wrap page page-narrow"><div class="card box" style="text-align:center;position:relative;overflow:hidden"><div class="okmark">' + icon('check') + '</div><h1 class="title">Order saved</h1><p class="mute" style="margin-top:6px">Thank you, ' + esc(o.customer.name.split(' ')[0]) + '! Your order number is</p><p style="font-size:22px;font-weight:800;color:var(--teal);margin-top:6px;font-family:ui-monospace,monospace">' + esc(o.id) + '</p></div>' +
      '<div class="warn-box" style="margin-top:14px">' + icon('info') + '<div><b>Next step: send your order on WhatsApp.</b><br>WhatsApp should have opened with your order. If not, press the green button below. Your order is confirmed once we reply.<br><br><b>Pay with ' + esc(o.payLabel) + ':</b> ' + esc(o.payInfo) + '<br>Use <b>' + esc(o.id) + '</b> as the payment reference. Amount: <b>' + money(o.total) + '</b></div></div>' +
      '<a class="btn btn-teal btn-block btn-lg" style="margin-top:14px" target="_blank" rel="noopener" href="' + waLink(o) + '">' + icon('chat') + ' Send order on WhatsApp</a>' +
      '<div class="card box" style="margin-top:14px"><h2>Items</h2><div style="display:grid;gap:12px">' + o.items.map(function (i) { return '<div class="sumline"><img src="' + i.image + '" alt=""><div>' + esc(i.name) + '<small>' + esc(i.variant) + ' × ' + i.qty + '</small></div><b style="font-size:14px">' + money(i.total) + '</b></div>'; }).join('') + '</div><div style="display:grid;gap:10px;margin-top:16px;border-top:1px solid var(--line);padding-top:14px"><div class="row"><span>Subtotal</span><span>' + money(o.subtotal) + '</span></div>' + (o.discount ? '<div class="row acc"><span>Discount</span><span>- ' + money(o.discount) + '</span></div>' : '') + '<div class="row"><span>Delivery</span><span>' + (o.fee ? money(o.fee) : 'Free') + '</span></div><div class="row tot"><span>Total</span><span>' + money(o.total) + '</span></div></div></div>' +
      '<div style="display:flex;gap:12px;justify-content:center;margin-top:20px;flex-wrap:wrap"><a class="btn btn-ghost" href="#/orders">My orders</a><a class="btn btn-ghost" href="#/shop">Continue shopping</a></div></div>';
  }
  function pageOrders() {
    return '<div class="wrap page page-narrow"><h1 class="title" style="margin-bottom:6px">My orders</h1><p class="mute" style="font-size:13px;margin-bottom:20px">Orders are saved on this device only. Clearing your browser data removes them.</p>' +
      (orders.length ? orders.map(function (o) { return '<a class="card ord" href="#/order/' + o.id + '"><img src="' + o.items[0].image + '" alt="" style="width:60px;height:60px;border-radius:12px;object-fit:cover"><div class="m"><code>' + esc(o.id) + '</code><div class="mute" style="font-size:12px">' + new Date(o.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + ' · ' + o.items.length + ' item' + (o.items.length === 1 ? '' : 's') + '</div><span class="pill warn" style="margin-top:6px;display:inline-block">' + esc(o.status) + '</span></div><b>' + money(o.total) + '</b></a>'; }).join('') :
        '<div class="card empty"><div class="emoji">📦</div><h3>No orders yet</h3><p>When you place an order it will show up here.</p><a class="btn btn-teal" href="#/shop">Start shopping</a></div>') + '</div>';
  }
  function pageWishlist() {
    var items = wish.map(byId).filter(Boolean);
    return '<div class="wrap page"><h1 class="title" style="margin-bottom:20px">Wishlist</h1>' + (items.length ? grid(items, 'g4') : '<div class="card empty"><div class="emoji">🤍</div><h3>Your wishlist is empty</h3><p>Tap the heart on any product to save it here.</p><a class="btn btn-teal" href="#/shop">Discover products</a></div>') + '</div>';
  }
  function pageHelp(a) {
    var qa = [['delivery', 'How does delivery work?', 'Delivery fees depend on your region and the delivery method you pick at checkout. Large orders ship free with standard delivery. We contact you on WhatsApp with your delivery update.'], ['payments', 'How do I pay?', 'Choose M-Pesa, Tigo Pesa, Airtel Money, HaloPesa, bank transfer or cash on delivery at checkout. After placing your order you get our payment details and we confirm your payment before shipping.'], ['returns', 'Returns and refunds', 'Contact us on WhatsApp with your order number within 7 days of delivery and we will help.'], ['contact', 'Contact us', esc(CFG.supportEmail) + ' · ' + esc(CFG.supportPhone)]];
    return '<div class="wrap page page-narrow"><h1 class="title" style="margin-bottom:22px">Help centre</h1><div style="display:grid;gap:12px">' + qa.map(function (x) { return '<section class="card box" id="' + x[0] + '"' + (a === x[0] ? ' style="border-color:var(--teal)"' : '') + '><h2 style="margin-bottom:6px;font-size:17px">' + x[1] + '</h2><p class="mute" style="font-size:14px;line-height:1.6">' + x[2] + '</p></section>'; }).join('') + '</div></div>';
  }
  function pageLegal(k) {
    var P = { terms: ['Terms of service', 'By using this site you agree to provide accurate information and to use it lawfully. Prices are shown in Tanzanian shillings. An order is confirmed only after we reply to you. This text is a template; have it reviewed by a lawyer before launch.'], privacy: ['Privacy policy', 'This website stores your cart, wishlist and orders in your own browser. Order details you send on WhatsApp are handled by the store owner. This text is a template; have it reviewed by a lawyer before launch.'], refunds: ['Refund policy', 'Contact us with your order number within 7 days of delivery. Approved refunds are returned using the same method you paid with. This text is a template; have it reviewed by a lawyer before launch.'] };
    var p = P[k] || P.terms; return '<div class="wrap page page-narrow"><h1 class="title">' + p[0] + '</h1><p style="margin-top:18px;line-height:1.8;color:rgba(255,255,255,.7)">' + p[1] + '</p></div>';
  }

  /* ---------------- events (one delegated listener) ---------------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]'); if (!el) return; var a = el.getAttribute('data-action'), pid = +el.getAttribute('data-pid'), vi = +el.getAttribute('data-vi'), v = el.getAttribute('data-v'), k = el.getAttribute('data-k');
    var p;
    switch (a) {
      case 'open-cart': openCart(); break;
      case 'close-cart': closeCart(); break;
      case 'toggle-menu': var mm = $('#mobile-menu'); mm.hidden = !mm.hidden; el.setAttribute('aria-expanded', !mm.hidden); break;
      case 'toggle-search': var ms = $('#mobile-search'); ms.hidden = !ms.hidden; if (!ms.hidden) $('input', ms).focus(); break;
      case 'wish': e.preventDefault(); toggleWish(pid); break;
      case 'quick-add': p = byId(pid); if (addToCart(pid, firstInStock(p), 1)) toast(p.name + ' added to cart'); break;
      case 'remove': setQty(pid, vi, 0); break;
      case 'inc': setQty(pid, vi, cart.filter(function (x) { return x.pid === pid && x.vi === vi; })[0].qty + 1); break;
      case 'dec': setQty(pid, vi, cart.filter(function (x) { return x.pid === pid && x.vi === vi; })[0].qty - 1); break;
      case 'remove-promo': promo = ''; save(); render(); break;
      // product page
      case 'img': sel.img = +el.getAttribute('data-i'); render(); break;
      case 'img-prev': p = byId(sel.pid); sel.img = (sel.img - 1 + p.images.length) % p.images.length; render(); break;
      case 'img-next': p = byId(sel.pid); sel.img = (sel.img + 1) % p.images.length; render(); break;
      case 'pick-color': p = byId(sel.pid); sel.color = v; if (!p.variants.some(function (x) { return (x.color || null) === v && x.size === sel.size && x.stock > 0; })) { var m = p.variants.filter(function (x) { return x.color === v && x.stock > 0; })[0]; if (m) sel.size = m.size || null; } sel.qty = 1; render(); break;
      case 'pick-size': sel.size = v; sel.qty = 1; render(); break;
      case 'qty-inc': p = byId(sel.pid); var vv = p.variants[selVariantIndex(p)]; if (vv && sel.qty < vv.stock) sel.qty++; render(); break;
      case 'qty-dec': if (sel.qty > 1) sel.qty--; render(); break;
      case 'tab': sel.tab = v; render(); break;
      case 'add': case 'buy': p = byId(sel.pid); var idx = selVariantIndex(p); if (addToCart(p.id, idx, sel.qty)) { if (a === 'buy') location.hash = '#/checkout'; else toast(p.name + ' added to cart'); } break;
      // shop
      case 'toggle-btn': setQuery(function (q) { toggleIn(q, k, v); }); break;
      case 'rating': setQuery(function (q) { if (+v) q.set('rating', v); else q.delete('rating'); q.delete('page'); }); break;
      case 'reset-filters': e.preventDefault(); var qq = route().q.get('q'); closeSheet(); location.hash = '#/' + (route().path === 'flash-deals' || route().path === 'new-arrivals' ? route().path : 'shop') + (qq ? '?q=' + encodeURIComponent(qq) : ''); break;
      case 'rm-filter': setQuery(function (q) { toggleIn(q, k, v); }); break;
      case 'page': setQuery(function (q) { q.set('page', el.getAttribute('data-n')); }); window.scrollTo(0, 0); break;
      case 'open-filters': openSheet(); break;
      case 'close-sheet': closeSheet(); break;
      // checkout
      case 'delivery': co.delivery = v; render(); break;
      case 'pay': co.pay = v; render(); break;
      case 'to-payment': if (validShipping()) { co.step = 3; store.set('s21_customer', customerSave()); render(); window.scrollTo(0, 0); } break;
      case 'goto-step': e.preventDefault(); co.step = +el.getAttribute('data-n'); render(); window.scrollTo(0, 0); break;
      case 'place': placeOrder(); break;
    }
  });
  function customerSave() { return { name: co.name, phone: co.phone, email: co.email, line1: co.line1, city: co.city, region: co.region, delivery: co.delivery }; }
  function validShipping() {
    var err = !co.name.trim() || co.name.trim().length < 2 ? 'Enter your full name.' : !/^\+?[0-9 ()-]{7,20}$/.test(co.phone) ? 'Enter a valid phone number.' : (co.email && !/^\S+@\S+\.\S+$/.test(co.email)) ? 'Enter a valid email or leave it blank.' : co.line1.trim().length < 3 ? 'Enter your street address or landmark.' : co.city.trim().length < 2 ? 'Enter your city or town.' : '';
    if (err) { $('#co-err').textContent = err; return false; } return true;
  }
  document.addEventListener('change', function (e) {
    var el = e.target.closest('[data-action]'); if (!el) return; var a = el.getAttribute('data-action'), k = el.getAttribute('data-k');
    if (a === 'toggle') { var v = el.getAttribute('data-v'); setQuery(function (q) { if (k === 'stock' || k === 'sale') { if (el.checked) q.set(k, '1'); else q.delete(k); q.delete('page'); } else toggleIn(q, k, v); }); }
    else if (a === 'sort') setQuery(function (q) { q.set('sort', el.value); q.delete('page'); });
    else if (a === 'price') setQuery(function (q) { var n = parseInt(el.value); if (n > 0) q.set(k, n); else q.delete(k); q.delete('page'); });
    else if (a === 'field' && k === 'region') { co.region = el.value; render(); }
  });
  document.addEventListener('input', function (e) { var el = e.target; if (el.getAttribute && el.getAttribute('data-action') === 'field' && el.getAttribute('data-k') !== 'region') co[el.getAttribute('data-k')] = el.value; });
  document.addEventListener('submit', function (e) {
    var id = e.target.id;
    if (id === 'search-form' || id === 'search-form-m') { e.preventDefault(); var v = $('input', e.target).value.trim(); location.hash = '#/shop' + (v ? '?q=' + encodeURIComponent(v) : ''); }
    else if (id === 'promo-form') { e.preventDefault(); var c = $('#promo-input').value.trim().toUpperCase(); if (!getPromo(c)) { toast('Invalid promo code', true); return; } var d = (promo = c, promoDiscount(subtotalOf(cartLines()))); if (d.error) { promo = ''; toast(d.error, true); return; } save(); toast('Promo code ' + c + ' applied'); render(); renderDrawer(); }
    else if (id === 'newsletter-form') { e.preventDefault(); var em = $('input', e.target).value.trim(); var subs = store.get('s21_subs', []); if (subs.indexOf(em) < 0) subs.push(em); store.set('s21_subs', subs); e.target.reset(); toast('Thanks for subscribing!'); if (NDIO.onSubscribe) NDIO.onSubscribe(em); }
  });
  $('#backdrop').addEventListener('click', closeCart);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeCart(); closeSheet(); } });
  window.addEventListener('hashchange', function () { closeCart(); var mm = $('#mobile-menu'); if (mm) mm.hidden = true; render(); });

  /* mobile filter sheet reuses the sidebar markup */
  function openSheet() { var f = $('.filters'); if (!f) return; var s = document.createElement('div'); s.className = 'sheet'; s.id = 'sheet'; s.innerHTML = '<div class="bg" data-action="close-sheet"></div><div class="panel" role="dialog" aria-modal="true" aria-label="Filters"><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="font-size:20px">Filters</h2><button class="icon-btn" data-action="close-sheet" aria-label="Close filters">' + icon('x') + '</button></div>' + f.innerHTML + '<button class="btn btn-teal btn-block" data-action="close-sheet" style="margin-top:14px">Show results</button></div>'; document.body.appendChild(s); document.body.style.overflow = 'hidden'; }
  function closeSheet() { var s = $('#sheet'); if (s) { s.remove(); document.body.style.overflow = ''; } }
  /* keep the open sheet in sync after a filter changes */
  var _render = render; render = function () { var open = !!$('#sheet'); closeSheet(); _render(); if (open && route().path !== 'product') openSheet(); };

  /* ---------------- countdowns & particles ---------------- */
  function tickCountdowns() {
    $$('[data-cd]').forEach(function (el) {
      var diff = Math.max(0, +el.getAttribute('data-cd') - Date.now()), d = Math.floor(diff / 864e5), h = Math.floor(diff % 864e5 / 36e5), m = Math.floor(diff % 36e5 / 6e4), s = Math.floor(diff % 6e4 / 1e3), z = function (n) { return String(n).padStart(2, '0'); };
      if (!diff) { el.textContent = 'Ended'; return; }
      if (el.getAttribute('data-mode') === 'c') el.textContent = (d ? d + 'd ' : '') + z(h) + ':' + z(m) + ':' + z(s);
      else el.innerHTML = (d ? '<div><b>' + z(d) + '</b><small>days</small></div>' : '') + '<div><b>' + z(h) + '</b><small>hrs</small></div><div><b>' + z(m) + '</b><small>min</small></div><div><b>' + z(s) + '</b><small>sec</small></div>';
    });
  }
  setInterval(tickCountdowns, 1000);
  var raf = 0;
  function startParticles() {
    cancelAnimationFrame(raf); var c = $('#particles'); if (!c || matchMedia('(prefers-reduced-motion: reduce)').matches) return; var x = c.getContext('2d'), dpr = Math.min(devicePixelRatio || 1, 2), w, h;
    function size() { w = c.clientWidth; h = c.clientHeight; c.width = w * dpr; c.height = h * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); } size();
    var n = innerWidth < 640 ? 18 : 36, pts = []; for (var i = 0; i < n; i++) pts.push({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.6 + .4, vx: (Math.random() - .5) * .18, vy: -Math.random() * .22 - .04, a: Math.random() * .5 + .15 });
    (function tick() { if (!document.body.contains(c)) return; x.clearRect(0, 0, w, h); pts.forEach(function (p) { p.x += p.vx; p.y += p.vy; if (p.y < -5) { p.y = h + 5; p.x = Math.random() * w; } x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.283); x.fillStyle = 'rgba(42,164,240,' + p.a + ')'; x.shadowColor = 'rgba(42,164,240,.8)'; x.shadowBlur = 8; x.fill(); }); raf = requestAnimationFrame(tick); })();
  }

  /* ---------------- boot ---------------- */
  Object.assign(NDIO, { CFG: CFG, PRODUCTS: PRODUCTS, CATEGORIES: CATEGORIES, $: $, $$: $$, esc: esc, money: money, icon: icon, hydrate: hydrate, toast: toast, store: store, byId: byId, bySlug: bySlug, catName: catName,
    unit: unit, orig: orig, pct: pct, totalStock: totalStock, sizes: sizes, colors: colors, firstInStock: firstInStock, starsHtml: starsHtml, card: card, grid: grid, sectionHead: sectionHead, notFound: notFound, route: route,
    render: function () { render(); }, addToCart: addToCart, cartLines: cartLines, subtotalOf: subtotalOf, promoDiscount: promoDiscount, deliveryFee: deliveryFee, waLink: waLink, waText: waText, save: save, openCart: openCart,
    getCo: function () { return co; }, getOrders: function () { return orders; }, setOrders: function (o) { orders = o; save(); }, getWish: function () { return wish; }, setWish: function (w) { wish = w; save(); updateBadges(); },
    getPromoCode: function () { return promo; }, setPromoCode: function (c) { promo = c; save(); }, getSel: function () { return sel; }, selVariantIndex: selVariantIndex, ICONS: ICONS, updateBadges: updateBadges, renderDrawer: renderDrawer, brandSlug: brandSlug });
  NDIO.inits.forEach(function (fn) { try { fn(); } catch (e) { if (window.console) console.error(e); } });
  hydrate(document); $('#year').textContent = new Date().getFullYear();
  $('#footer-contact').innerHTML = '<li>' + icon('pin') + esc(CFG.address) + '</li><li>' + icon('mail') + esc(CFG.supportEmail) + '</li><li>' + icon('phone') + esc(CFG.supportPhone) + '</li>';
  updateBadges(); renderDrawer(); render();
  setTimeout(function () { $('#loader').classList.add('done'); }, 500);
})();
