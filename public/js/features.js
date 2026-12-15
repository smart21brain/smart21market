/* NDIO storefront extras: WhatsApp chat, share, compare, recently viewed, live search, stock badges,
   sticky mobile bar, instalment estimates, delivery checker, pickup points, PWA install, SEO tags. */
(function () {
  'use strict';
  var N = window.NDIO;
  function esc(s) { return N.esc(s); }
  function money(n) { return N.money(n); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function T(s) { return N.t ? N.t(s) : s; }
  function digits(s) { return String(s || '').replace(/\D/g, ''); }
  function site() { return ((N.CFG.site && N.CFG.site.url) || location.origin).replace(/\/+$/, ''); }
  function waBase(text) { return 'https://wa.me/' + digits(N.CFG.whatsappNumber) + (text ? '?text=' + encodeURIComponent(text) : ''); }
  function curProduct() { var r = N.route(); return r.path === 'product' ? N.bySlug(r.arg) : null; }
  function productUrl(p) { return N.api && N.api.isUp() ? site() + '/p/' + p.slug : site() + '/#/product/' + p.slug; }
  N.waBase = waBase; N.siteUrl = site; N.productUrl = productUrl; N.digits = digits;
  function cardPid(card) { var h = $('.heart[data-pid]', card); return h ? +h.getAttribute('data-pid') : 0; }

  /* ---------- 2. WhatsApp chat button + ask about product ---------- */
  function mountWhatsApp() {
    var c = N.CFG.whatsappChat; if (!c || !c.enabled || $('#wa-float')) return;
    var a = document.createElement('a'); a.id = 'wa-float'; a.className = 'wa-float'; a.target = '_blank'; a.rel = 'noopener'; a.href = waBase(c.greeting);
    a.setAttribute('aria-label', 'Chat with us on WhatsApp');
    a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>';
    document.body.appendChild(a);
  }
  function decoratePdp(p) {
    if ($('.pdp-extras')) return;
    var host = $('.pdp .trust'); if (!host) return;
    var wrap = document.createElement('div'); wrap.className = 'pdp-extras';
    var c = N.CFG.whatsappChat || {};
    var cmpOn = cmp().indexOf(p.id) >= 0;
    wrap.innerHTML = '<div class="xrow">' +
      (c.enabled !== false ? '<a class="btn btn-ghost" target="_blank" rel="noopener" href="' + esc(waBase('Hello NDIO, I would like to ask about: ' + p.name + ' (' + p.sku + ') ' + productUrl(p))) + '">' + N.icon('chat') + ' Ask about this product</a>' : '') +
      '<button class="btn btn-ghost" data-action="x-share" data-pid="' + p.id + '">' + shareIcon() + ' Share</button>' +
      '<button class="btn btn-ghost" data-action="x-cmp" data-pid="' + p.id + '" aria-pressed="' + cmpOn + '">' + (cmpOn ? '✓ ' : '⇄ ') + 'Compare</button></div>' +
      '<div id="x-installments"></div><div id="x-delivery"></div><div id="x-alerts"></div>';
    host.parentNode.insertBefore(wrap, host);
    renderInstallments(p); renderDeliveryCheck(); if (N.renderAlerts) N.renderAlerts(p);
  }
  function shareIcon() { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>'; }

  /* ---------- 3. Share ---------- */
  function shareProduct(p) {
    var url = productUrl(p), text = p.name + ' — ' + money(N.unit(p)) + ' on ' + N.CFG.storeName;
    if (navigator.share) { navigator.share({ title: p.name, text: text, url: url }).catch(function () { /* cancelled */ }); return; }
    var sheet = document.createElement('div'); sheet.className = 'x-modal'; sheet.id = 'share-sheet';
    var links = [['WhatsApp', 'https://wa.me/?text=' + encodeURIComponent(text + ' ' + url)], ['Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url)], ['X', 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(url)], ['Telegram', 'https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(text)]];
    sheet.innerHTML = '<div class="x-bg" data-action="x-close-modal"></div><div class="x-panel" role="dialog" aria-modal="true" aria-label="Share"><h2>Share</h2><p class="mute" style="font-size:13px;margin:4px 0 14px">' + esc(p.name) + '</p><div class="share-grid">' +
      links.map(function (l) { return '<a class="btn btn-ghost" target="_blank" rel="noopener" href="' + esc(l[1]) + '">' + l[0] + '</a>'; }).join('') + '<button class="btn btn-ghost" data-action="x-copy" data-v="' + esc(url) + '">Copy link</button></div>' +
      '<p class="mute" style="font-size:12px;margin-top:12px">Instagram: copy the link and paste it in your story or bio.</p><button class="btn btn-teal btn-block" style="margin-top:14px" data-action="x-close-modal">Close</button></div>';
    document.body.appendChild(sheet); document.body.style.overflow = 'hidden';
  }
  function closeModal() { var m = $('.x-modal'); if (m) { m.remove(); document.body.style.overflow = ''; } }
  N.closeModal = closeModal;
  function copy(text) {
    function fallback() { var t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch (e) { /* ignore */ } t.remove(); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).catch(fallback); else fallback();
  }
  N.copy = copy;

  /* ---------- 6. Compare ---------- */
  function cmp() { return N.store.get('s21_cmp', []); }
  function setCmp(a) { N.store.set('s21_cmp', a); renderTray(); $$('.cmp-btn').forEach(function (b) { var on = a.indexOf(+b.getAttribute('data-pid')) >= 0; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); }
  function toggleCmp(pid) {
    var a = cmp(), i = a.indexOf(pid);
    if (i >= 0) { a.splice(i, 1); setCmp(a); return; }
    if (a.length >= 3) { N.toast('You can compare up to 3 products.', true); return; }
    a.push(pid); setCmp(a); N.toast('Added to compare');
  }
  function renderTray() {
    var a = cmp().map(N.byId).filter(Boolean), t = $('#cmp-tray');
    if (!a.length || N.route().path === 'compare') { if (t) t.remove(); document.body.classList.remove('has-tray'); return; }
    if (!t) { t = document.createElement('div'); t.id = 'cmp-tray'; t.className = 'cmp-tray'; document.body.appendChild(t); }
    document.body.classList.add('has-tray');
    t.innerHTML = '<div class="wrap cmp-in"><div class="cmp-thumbs">' + a.map(function (p) { return '<span class="cmp-thumb"><img src="' + esc(p.images[0]) + '" alt="' + esc(p.name) + '"><button data-action="x-cmp" data-pid="' + p.id + '" aria-label="Remove from compare">✕</button></span>'; }).join('') + '</div>' +
      '<div class="cmp-act"><button class="btn btn-ghost" data-action="x-cmp-clear">Clear</button><a class="btn btn-teal" href="#/compare"' + (a.length < 2 ? ' aria-disabled="true" data-action="x-cmp-need"' : '') + '>Compare now (' + a.length + ')</a></div></div>';
    if (N.lang && N.lang() === 'sw') N.i18n.apply(t);
  }
  function decorateCards() {
    var a = cmp();
    $$('.pcard').forEach(function (card) {
      var pid = cardPid(card); if (!pid) return; var p = N.byId(pid); if (!p) return;
      if (!$('.cmp-btn', card)) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'cmp-btn' + (a.indexOf(pid) >= 0 ? ' on' : ''); b.setAttribute('data-action', 'x-cmp'); b.setAttribute('data-pid', pid); b.setAttribute('aria-pressed', a.indexOf(pid) >= 0); b.setAttribute('aria-label', 'Compare'); b.title = 'Compare';
        b.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>';
        card.appendChild(b);
      }
      // 7. stock urgency (real stock only)
      var st = N.totalStock(p), tags = $('.tags', card);
      if (tags && st > 0 && st <= 5 && !$('.tag.low', tags)) { var s = document.createElement('span'); s.className = 'tag low'; s.textContent = 'Only ' + st + ' left'; tags.appendChild(s); }
    });
  }
  function pageCompare() {
    var list = cmp().map(N.byId).filter(Boolean);
    if (list.length < 2) return { title: 'Compare products — ' + N.CFG.storeName, html: '<div class="wrap page page-narrow"><div class="card empty"><div class="emoji">⇄</div><h3>Compare products</h3><p>Pick at least 2 products to compare.</p><a class="btn btn-teal" href="#/shop">Browse products</a></div></div>' };
    var keys = []; list.forEach(function (p) { Object.keys(p.specs || {}).forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); }); });
    var prices = list.map(function (p) { return N.unit(p); }), lo = Math.min.apply(null, prices);
    function row(label, fn, cls) { return '<tr><th scope="row">' + esc(label) + '</th>' + list.map(function (p) { return '<td' + (cls ? ' class="' + cls(p) + '"' : '') + '>' + fn(p) + '</td>'; }).join('') + '</tr>'; }
    var html = '<div class="wrap page"><h1 class="title" style="margin-bottom:20px">Compare products</h1><div class="cmp-wrap card"><table class="cmp-table"><thead><tr><td></td>' + list.map(function (p) { return '<td><a href="#/product/' + p.slug + '"><img src="' + esc(p.images[0]) + '" alt="' + esc(p.name) + '"><b>' + esc(p.name) + '</b></a><button class="btn btn-ghost" data-action="x-cmp" data-pid="' + p.id + '">Remove</button></td>'; }).join('') + '</tr></thead><tbody>' +
      row('Price', function (p) { return '<b>' + money(N.unit(p)) + '</b>' + (N.pct(p) ? ' <s class="mute">' + money(p.price) + '</s>' : ''); }, function (p) { return N.unit(p) === lo ? 'best' : ''; }) +
      row('Brand', function (p) { return esc(p.brand || '—'); }) + row('Rating', function (p) { return p.reviews ? p.rating.toFixed(1) + ' ★ (' + p.reviews + ')' : '—'; }) +
      row('Availability', function (p) { var s = N.totalStock(p); return s ? (s <= 5 ? 'Only ' + s + ' left' : 'In stock') : 'Out of stock'; }) +
      keys.map(function (k) { return row(k, function (p) { return esc((p.specs || {})[k] || '—'); }); }).join('') +
      '<tr><th></th>' + list.map(function (p) { return '<td><a class="btn btn-teal" href="#/product/' + p.slug + '">View</a></td>'; }).join('') + '</tr></tbody></table></div></div>';
    return { title: 'Compare products — ' + N.CFG.storeName, html: html };
  }

  /* ---------- 4. Recently viewed + goes well with ---------- */
  function recent() { return N.store.get('s21_recent', []); }
  function trackView(p) { var a = recent().filter(function (x) { return x !== p.id; }); a.unshift(p.id); N.store.set('s21_recent', a.slice(0, 12)); }
  var COMPLEMENTS = { smartphones: ['electronics', 'watches-accessories', 'networking-equipment'], 'computers-laptops': ['networking-equipment', 'office-equipment', 'electronics'], electronics: ['smartphones', 'gaming'], gaming: ['electronics', 'sports-fitness'], 'networking-equipment': ['computers-laptops', 'smartphones'], 'office-equipment': ['computers-laptops'], 'fashion-clothing': ['shoes-sneakers', 'watches-accessories'], 'shoes-sneakers': ['fashion-clothing', 'sports-fitness'], 'sports-fitness': ['shoes-sneakers', 'fashion-clothing'], 'home-furniture': ['electronics'], 'beauty-personal-care': ['fashion-clothing', 'watches-accessories'], 'watches-accessories': ['fashion-clothing', 'smartphones'] };
  var coBought = {};
  function alsoBought(p) {
    var real = coBought[p.id];
    if (real && real.length) return { real: true, list: real.map(N.byId).filter(function (x) { return x && N.totalStock(x) > 0; }).slice(0, 4) };
    var cats = (N.CFG.complements || COMPLEMENTS)[p.category] || [];
    var pool = N.PRODUCTS.filter(function (x) { return x.id !== p.id && cats.indexOf(x.category) >= 0 && N.totalStock(x) > 0; }).sort(function (a, b) { return b.sold - a.sold || b.rating - a.rating; });
    return { real: false, list: pool.slice(0, 4) };
  }
  function section(id, title, sub, list) { return '<section class="section x-sec" id="' + id + '">' + N.sectionHead(title, sub) + N.grid(list, 'g4') + '</section>'; }
  function decorateStrips(r) {
    $$('.x-sec').forEach(function (s) { s.remove(); });
    var main = $('#main'), p;
    if (r.path === 'product' && (p = N.bySlug(r.arg))) {
      var rv = recent().filter(function (id) { return id !== p.id; }).map(N.byId).filter(Boolean).slice(0, 4);
      var ab = alsoBought(p), wrap = $('.wrap.page', main); if (!wrap) return;
      var html = (ab.list.length ? section('x-also', ab.real ? 'Customers also bought' : 'Goes well with', '', ab.list) : '') + (rv.length ? section('x-recent', 'Recently viewed', '', rv) : '');
      if (html) wrap.insertAdjacentHTML('beforeend', html);
      if (N.api.isUp() && coBought[p.id] === undefined) { coBought[p.id] = null; N.api.get('/also-bought?pid=' + p.id).then(function (j) { coBought[p.id] = j.ids || []; if (j.ids && j.ids.length && curProduct() && curProduct().id === p.id) N.render(); }).catch(function () { coBought[p.id] = []; }); }
    } else if (r.path === '') {
      var rv2 = recent().map(N.byId).filter(Boolean).slice(0, 4); if (!rv2.length) return;
      var secs = $$('.section', main), last = secs[secs.length - 1];
      var tmp = document.createElement('div'); tmp.innerHTML = section('x-recent', 'Recently viewed', 'Pick up where you left off', rv2);
      if (last) last.parentNode.insertBefore(tmp.firstChild, last); else $('.wrap', main).appendChild(tmp.firstChild);
    }
  }

  /* ---------- 5. Live search suggestions (typo tolerant) ---------- */
  function norm(s) { return String(s || '').toLowerCase().normalize ? String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '') : String(s || '').toLowerCase(); }
  function lev(a, b, max) {
    if (a === b) return 0; if (Math.abs(a.length - b.length) > max) return max + 1;
    var prev = [], cur = [], prevprev = [], i, j; for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i]; var best = i;
      for (j = 1; j <= b.length; j++) { var c = a[i - 1] === b[j - 1] ? 0 : 1; cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + c); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], (prevprev[j - 2] || 0) + 1); if (cur[j] < best) best = cur[j]; }
      if (best > max) return max + 1; prevprev = prev; prev = cur;
    }
    return prev[b.length];
  }
  var index = null;
  function buildIndex() {
    index = N.PRODUCTS.map(function (p) { var name = norm(p.name), brand = norm(p.brand), cat = norm(N.catName(p.category)); return { p: p, name: name, brand: brand, cat: cat, words: (name + ' ' + brand + ' ' + cat).split(/[^a-z0-9]+/).filter(Boolean), hay: name + ' ' + brand + ' ' + cat + ' ' + norm(p.sku) }; });
  }
  function searchProducts(q, limit) {
    if (!index || index.length !== N.PRODUCTS.length) buildIndex();
    var toks = norm(q).split(/[^a-z0-9]+/).filter(Boolean); if (!toks.length) return [];
    var out = [];
    index.forEach(function (e) {
      var score = 0, ok = true;
      toks.forEach(function (t) {
        if (!ok) return;
        if (e.name.indexOf(t) === 0) score += 6; else if (e.name.indexOf(' ' + t) >= 0) score += 5; else if (e.hay.indexOf(t) >= 0) score += 3;
        else if (t.length >= 3) { var max = t.length >= 7 ? 2 : 1, best = 9; e.words.forEach(function (w) { var d = lev(t, w.slice(0, Math.max(t.length, 1) + (w.length > t.length ? 0 : 0)), max); var d2 = lev(t, w, max); best = Math.min(best, d, d2); }); if (best <= max) score += 2 - best * 0.5; else ok = false; } else ok = false;
      });
      if (ok && score > 0) out.push({ p: e.p, s: score + (N.totalStock(e.p) ? 0.5 : 0) + e.p.sold / 1000 });
    });
    out.sort(function (a, b) { return b.s - a.s; });
    return out.slice(0, limit || 6).map(function (x) { return x.p; });
  }
  N.searchProducts = searchProducts;
  var sugBox = null, sugInput = null, sugIdx = -1, sugTimer = 0;
  function closeSug() { if (sugBox) { sugBox.remove(); sugBox = null; } sugIdx = -1; }
  function showSug(input) {
    var q = input.value.trim(); if (q.length < 2) { closeSug(); return; }
    var prods = searchProducts(q, 6), nq = norm(q);
    var cats = N.CATEGORIES.filter(function (c) { return norm(c.name).indexOf(nq) >= 0; }).slice(0, 2);
    var brands = []; N.PRODUCTS.forEach(function (p) { if (p.brand && norm(p.brand).indexOf(nq) >= 0 && brands.indexOf(p.brand) < 0) brands.push(p.brand); });
    closeSug(); sugInput = input;
    var box = document.createElement('div'); box.className = 'sug'; box.setAttribute('role', 'listbox'); box.id = 'sug-box';
    var h = '';
    cats.forEach(function (c) { h += '<a class="sug-i" role="option" href="#/shop?category=' + c.slug + '"><span class="sug-t">in <b>' + esc(c.name) + '</b></span></a>'; });
    brands.slice(0, 2).forEach(function (b) { h += '<a class="sug-i" role="option" href="#/shop?brand=' + esc(b.toLowerCase().replace(/[^a-z0-9]+/g, '-')) + '"><span class="sug-t">Brand: <b>' + esc(b) + '</b></span></a>'; });
    prods.forEach(function (p) { h += '<a class="sug-i" role="option" href="#/product/' + p.slug + '"><img src="' + esc(p.images[0]) + '" alt="" width="40" height="40"><span class="sug-t">' + esc(p.name) + '<small>' + esc(N.catName(p.category)) + '</small></span><b>' + money(N.unit(p)) + '</b></a>'; });
    if (!prods.length && !cats.length && !brands.length) h = '<div class="sug-none">No matches</div>';
    h += '<a class="sug-all" role="option" href="#/shop?q=' + encodeURIComponent(q) + '">See all results for “' + esc(q) + '”</a>';
    box.innerHTML = h; input.closest('form').appendChild(box); sugBox = box;
    if (N.lang && N.lang() === 'sw') N.i18n.apply(box);
  }
  function wireSearch() {
    document.addEventListener('input', function (e) { var el = e.target; if (el.matches && el.matches('#search-input,#search-form-m input')) { clearTimeout(sugTimer); sugTimer = setTimeout(function () { showSug(el); }, 90); } });
    document.addEventListener('keydown', function (e) {
      if (!sugBox) return; var items = $$('.sug-i,.sug-all', sugBox);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sugIdx = (sugIdx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; items.forEach(function (it, i) { it.classList.toggle('on', i === sugIdx); }); }
      else if (e.key === 'Enter' && sugIdx >= 0) { e.preventDefault(); items[sugIdx].click(); closeSug(); }
      else if (e.key === 'Escape') closeSug();
    }, true);
    document.addEventListener('click', function (e) { if (sugBox && !e.target.closest('.search-box,.mobile-search')) closeSug(); else if (e.target.closest('.sug a')) setTimeout(closeSug, 0); });
    window.addEventListener('hashchange', closeSug);
  }
  function decorateEmptySearch(r) {
    if (r.path !== 'shop' || !r.q.get('q')) return; var e = $('.card.empty'); if (!e || $('.did-you-mean')) return;
    var near = searchProducts(r.q.get('q'), 4); if (!near.length) return;
    var d = document.createElement('div'); d.className = 'did-you-mean'; d.innerHTML = '<p class="mute" style="font-size:13px;margin:14px 0 8px">Did you mean:</p>' + near.map(function (p) { return '<a class="chip" href="#/product/' + p.slug + '">' + esc(p.name) + '</a>'; }).join(' ');
    e.appendChild(d);
  }

  /* ---------- 8. Sticky mobile buy bar ---------- */
  function decorateSticky(p) {
    var bar = $('.sticky-buy'); if (!bar) return; var sel = N.getSel(), vi = N.selVariantIndex(p), v = p.variants[vi], stock = v ? v.stock : 0;
    bar.innerHTML = '<img src="' + esc(p.images[0]) + '" alt="" width="44" height="44"><div class="sb-info"><b>' + money(N.unit(p, v) * sel.qty) + '</b><small>' + esc(p.name) + '</small></div>' +
      '<button class="btn btn-ghost" data-action="add" aria-label="Add to Cart"' + (stock ? '' : ' disabled') + '>' + N.icon('cart') + '</button><button class="btn btn-teal" data-action="buy"' + (stock ? '' : ' disabled') + '>BUY NOW</button>';
  }

  /* ---------- 10. Instalments ---------- */
  var inst = { months: 0 };
  function instPlans(p) {
    var c = N.CFG.installments; if (!c || !c.enabled) return null; var sel = N.getSel(), vi = N.selVariantIndex(p), price = N.unit(p, p.variants[vi < 0 ? 0 : vi]);
    if (price < (c.minPrice || 0)) return null;
    var deposit = Math.round(price * (c.depositPercent || 0) / 100), fin = price - deposit;
    return { price: price, deposit: deposit, plans: (c.plans || []).map(function (pl) { var total = Math.round(fin * (1 + (pl.rate || 0) / 100)); return { months: pl.months, rate: pl.rate || 0, monthly: Math.ceil(total / pl.months / 100) * 100, total: deposit + total }; }) };
  }
  function renderInstallments(p) {
    var host = $('#x-installments'); if (!host) return; var d = instPlans(p); if (!d || !d.plans.length) { host.innerHTML = ''; return; }
    if (!inst.months || !d.plans.some(function (x) { return x.months === inst.months; })) inst.months = d.plans[0].months;
    var cur = d.plans.filter(function (x) { return x.months === inst.months; })[0];
    host.innerHTML = '<section class="x-card glass"><h3>Pay in installments</h3><div class="size-row">' + d.plans.map(function (x) { return '<button class="size-b' + (x.months === inst.months ? ' on' : '') + '" data-action="x-inst" data-v="' + x.months + '" data-pid="' + p.id + '">' + x.months + ' months</button>'; }).join('') + '</div>' +
      '<p class="inst-big"><b>' + money(cur.monthly) + '</b> per month</p><p class="mute" style="font-size:12px">Deposit ' + money(d.deposit) + ' · total ' + money(cur.total) + (cur.rate ? ' (incl. ' + cur.rate + '% plan fee)' : ' (no extra fee)') + '</p>' +
      '<p class="mute" style="font-size:11px;margin:6px 0 10px">Estimate only. Final plan is agreed with the store.</p><a class="btn btn-ghost btn-block" target="_blank" rel="noopener" href="' + esc(waBase('Hello NDIO, I would like an installment plan for ' + p.name + ' (' + productUrl(p) + '): deposit ' + money(d.deposit) + ', ' + cur.months + ' months at about ' + money(cur.monthly) + ' per month.')) + '">' + N.icon('chat') + ' Ask about an installment plan</a></section>';
    if (N.lang && N.lang() === 'sw') N.i18n.apply(host);
  }

  /* ---------- 13. Delivery checker + pickup page ---------- */
  function renderDeliveryCheck() {
    var host = $('#x-delivery'); if (!host) return; var zones = N.CFG.deliveryZones || []; if (!zones.length) return;
    var region = N.store.get('s21_region', (N.getCo() || {}).region || zones[0].region);
    host.innerHTML = '<section class="x-card glass"><h3>Check delivery to your area</h3><label class="lbl" for="x-region">Choose your region</label><select id="x-region" class="input" data-action="x-region">' + zones.map(function (z) { return '<option' + (z.region === region ? ' selected' : '') + '>' + esc(z.region) + '</option>'; }).join('') + '</select><div id="x-dres">' + deliveryResult(region) + '</div></section>';
  }
  function deliveryResult(region) {
    var z = (N.CFG.deliveryZones || []).filter(function (x) { return x.region === region; })[0]; if (!z) return '';
    var ex = N.deliveryFee(region, 'express', 0);
    return '<ul class="dres"><li><span>Delivery fee</span><b>' + money(z.fee) + '</b></li><li><span>Express</span><b>' + money(ex.fee) + '</b></li><li><span>Estimated time</span><b>' + esc(z.eta) + '</b></li>' + (z.freeOver != null ? '<li><span>Free delivery over</span><b>' + money(z.freeOver) + '</b></li>' : '') + '</ul>';
  }
  function mapEmbed(l) { if (l.lat == null) return ''; var d = 0.004; return '<iframe class="map" title="' + esc(l.name) + '" loading="lazy" referrerpolicy="no-referrer" src="https://www.openstreetmap.org/export/embed.html?bbox=' + (l.lng - d) + '%2C' + (l.lat - d * .75) + '%2C' + (l.lng + d) + '%2C' + (l.lat + d * .75) + '&amp;layer=mapnik&amp;marker=' + l.lat + '%2C' + l.lng + '"></iframe>'; }
  function mapsLink(l) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(l.mapQuery || (l.name + ' ' + l.address)); }
  var pickSel = 0;
  function pagePickup() {
    var locs = N.CFG.pickupLocations || [], zones = N.CFG.deliveryZones || [];
    if (pickSel >= locs.length) pickSel = 0;
    var html = '<div class="wrap page"><h1 class="title" style="margin-bottom:6px">Pickup &amp; delivery</h1><p class="mute" style="margin-bottom:22px">Collect your order for free, or have it delivered. Check fees and times for your region.</p><div class="two" style="align-items:start">' +
      '<div style="display:grid;gap:14px"><h2 style="font-size:18px">Pickup locations</h2>' + (locs.length ? locs.map(function (l, i) { return '<article class="card box loc' + (i === pickSel ? ' on' : '') + '"><h3>' + esc(l.name) + '</h3><p class="mute">' + esc(l.address) + '</p><p class="mute" style="font-size:13px">' + esc(l.hours || '') + (l.phone ? ' · ' + esc(l.phone) : '') + '</p><div class="xrow" style="margin-top:12px"><button class="btn btn-ghost" data-action="x-loc" data-v="' + i + '">Show on map</button><a class="btn btn-ghost" target="_blank" rel="noopener" href="' + esc(mapsLink(l)) + '">Open in Maps</a></div></article>'; }).join('') : '<p class="mute">No pickup locations yet.</p>') + (locs[pickSel] ? '<div id="loc-map">' + mapEmbed(locs[pickSel]) + '</div>' : '') + '</div>' +
      '<aside class="card box"><h2>Check delivery to your area</h2><label class="lbl" for="x-region">Choose your region</label><select id="x-region" class="input" data-action="x-region">' + zones.map(function (z) { return '<option>' + esc(z.region) + '</option>'; }).join('') + '</select><div id="x-dres">' + deliveryResult(N.store.get('s21_region', zones[0] && zones[0].region)) + '</div>' +
      '<table class="cmp-table" style="margin-top:18px"><thead><tr><td>Region</td><td>Fee</td><td>Time</td></tr></thead><tbody>' + zones.map(function (z) { return '<tr><th>' + esc(z.region) + '</th><td>' + money(z.fee) + '</td><td>' + esc(z.eta) + '</td></tr>'; }).join('') + '</tbody></table></aside></div></div>';
    return { title: 'Pickup & delivery — ' + N.CFG.storeName, html: html };
  }
  function decorateCheckout() {
    var co = N.getCo(), locs = N.CFG.pickupLocations || []; if (!locs.length || co.step !== 2 || co.delivery !== 'pickup' || $('#x-pickup')) return;
    var cardEl = $$('.opts.c3')[0]; if (!cardEl) return; var saved = N.store.get('s21_pickup', locs[0].id);
    var div = document.createElement('div'); div.id = 'x-pickup'; div.style.marginTop = '12px';
    div.innerHTML = '<label class="lbl" for="x-pick">Pickup point</label><select class="input" id="x-pick" data-action="x-pick">' + locs.map(function (l) { return '<option value="' + esc(l.id) + '"' + (l.id === saved ? ' selected' : '') + '>' + esc(l.name + ' — ' + l.address) + '</option>'; }).join('') + '</select>';
    cardEl.parentNode.insertBefore(div, cardEl.nextSibling);
    if (N.lang && N.lang() === 'sw') N.i18n.apply(div);
  }
  function pickupName() { var locs = N.CFG.pickupLocations || [], id = N.store.get('s21_pickup', locs[0] && locs[0].id), l = locs.filter(function (x) { return x.id === id; })[0] || locs[0]; return l ? l.name + ' — ' + l.address : ''; }

  /* ---------- 9. PWA ---------- */
  var deferredInstall = null;
  function setupPwa() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) { window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () { /* ignore */ }); }); }
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredInstall = e; showInstall(true); });
    window.addEventListener('appinstalled', function () { deferredInstall = null; showInstall(false); N.toast('App installed'); });
  }
  function showInstall(on) {
    var b = $('#install-btn');
    if (on && !b) {
      var li = document.createElement('li'); li.innerHTML = '<button id="install-btn" class="install-btn" data-action="x-install">' + N.icon('plus') + ' Install app</button>'; var fc = $('#footer-contact'); if (fc) fc.appendChild(li);
      var m = $('#mobile-menu'); if (m) { var a = document.createElement('a'); a.href = '#'; a.id = 'install-m'; a.setAttribute('data-action', 'x-install'); a.textContent = 'Install app'; m.appendChild(a); }
      if (N.lang && N.lang() === 'sw') N.i18n.apply(document.body);
    } else if (!on) { var l = $('#install-btn'); if (l) l.parentNode.remove(); var mm = $('#install-m'); if (mm) mm.remove(); }
  }

  /* ---------- 16. SEO tags (client side; the Worker also serves them for crawlers) ---------- */
  function setTag(sel, attr, val, create) { var el = $(sel); if (!el && create) { el = document.createElement(create.tag); Object.keys(create.attrs).forEach(function (k) { el.setAttribute(k, create.attrs[k]); }); document.head.appendChild(el); } if (el) el.setAttribute(attr, val); }
  function seoTags(r) {
    var p = r.path === 'product' ? N.bySlug(r.arg) : null, title = document.title, desc = (p ? p.desc : 'Everything you need. One extraordinary marketplace.').slice(0, 155), img = p ? site() + '/' + p.images[0] : site() + '/images/ndio-logo-full.png', url = p ? productUrl(p) : site() + '/';
    setTag('meta[property="og:title"]', 'content', title); setTag('meta[property="og:description"]', 'content', desc); setTag('meta[property="og:image"]', 'content', img, { tag: 'meta', attrs: { property: 'og:image' } });
    setTag('meta[property="og:url"]', 'content', url, { tag: 'meta', attrs: { property: 'og:url' } }); setTag('meta[property="og:type"]', 'content', p ? 'product' : 'website');
    setTag('meta[name="twitter:card"]', 'content', 'summary_large_image', { tag: 'meta', attrs: { name: 'twitter:card' } });
    setTag('link[rel="canonical"]', 'href', url, { tag: 'link', attrs: { rel: 'canonical' } });
    var old = $('#ld-org'); if (old) old.remove();
    if (r.path === '') { var s = document.createElement('script'); s.type = 'application/ld+json'; s.id = 'ld-org'; s.text = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Store', name: N.CFG.storeName, url: site() + '/', telephone: N.CFG.supportPhone, address: { '@type': 'PostalAddress', addressLocality: N.CFG.address } }); document.head.appendChild(s); }
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]'); if (!el) return; var a = el.getAttribute('data-action'); if (a.indexOf('x-') !== 0) return; var pid = +el.getAttribute('data-pid'), v = el.getAttribute('data-v');
    switch (a) {
      case 'x-cmp': e.preventDefault(); e.stopPropagation(); toggleCmp(pid); var b = $('.pdp-extras [data-action="x-cmp"]'); if (b) { var on = cmp().indexOf(pid) >= 0; b.setAttribute('aria-pressed', on); b.innerHTML = (on ? '✓ ' : '⇄ ') + T('Compare'); } if (N.route().path === 'compare') N.render(); break;
      case 'x-cmp-clear': setCmp([]); if (N.route().path === 'compare') N.render(); break;
      case 'x-cmp-need': e.preventDefault(); N.toast('Pick at least 2 products to compare.', true); break;
      case 'x-share': shareProduct(N.byId(pid)); break;
      case 'x-copy': copy(v); N.toast('Link copied'); closeModal(); break;
      case 'x-close-modal': closeModal(); break;
      case 'x-inst': inst.months = +v; renderInstallments(N.byId(pid)); break;
      case 'x-loc': pickSel = +v; N.render(); break;
      case 'x-install': e.preventDefault(); if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; showInstall(false); } break;
    }
  });
  document.addEventListener('change', function (e) {
    var el = e.target.closest('[data-action]'); if (!el) return; var a = el.getAttribute('data-action');
    if (a === 'x-region') { N.store.set('s21_region', el.value); var d = $('#x-dres'); if (d) d.innerHTML = deliveryResult(el.value); if (N.lang && N.lang() === 'sw') N.i18n.apply(d); }
    else if (a === 'x-pick') N.store.set('s21_pickup', el.value);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });

  /* ---------- wire up ---------- */
  N.routes.compare = pageCompare; N.routes.pickup = pagePickup;
  N.afterRender.push(function (r) {
    var p = r.path === 'product' ? N.bySlug(r.arg) : null;
    if (p) { trackView(p); }
    decorateCards(); decorateStrips(r); decorateEmptySearch(r); seoTags(r); renderTray();
    if (p) { decoratePdp(p); decorateSticky(p); }
    if (r.path === 'checkout') decorateCheckout();
    document.body.classList.toggle('on-pdp', !!p);
    if (N.lang && N.lang() === 'sw') N.i18n.apply($('#main'));
  });
  N.beforeOrder.push(function (o) { if (o.deliveryLabel.indexOf('Store pickup') === 0 && (N.CFG.pickupLocations || []).length) o.pickup = pickupName(); });
  N.init(function () {
    // clean-URL landing (/p/slug) from shared links
    var m = location.pathname.match(/^\/p\/([a-z0-9-]+)/i); if (m) { history.replaceState(null, '', '/'); location.hash = '#/product/' + m[1]; }
    mountWhatsApp(); wireSearch(); setupPwa();
    // footer + menu links
    var sup = $$('.footer-grid > div').filter(function (d) { return /Support/.test(d.textContent); })[0];
    if (sup) { sup.insertAdjacentHTML('beforeend', '<a href="#/track">Track your order</a><a href="#/pickup">Pickup locations</a><a href="#/compare">Compare products</a>'); }
    var mm = $('#mobile-menu'); if (mm) mm.insertAdjacentHTML('beforeend', '<a href="#/track">Track your order</a><a href="#/pickup">Pickup locations</a>');
    // keep the search index in sync when the live catalogue changes
    N.invalidateSearch = function () { index = null; };
  });
})();
