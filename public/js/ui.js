/* NDIO UI pack (see css/ui.css). Loaded before app.js; hooks in through NDIO.afterRender. */
(function () {
  var N = window.NDIO, $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  function rt() { var h = location.hash.replace(/^#\/?/, '').split('?')[0].split('/'); return { p: h[0] || '', a: h[1] }; }
  function prod(s) { return PRODUCTS.filter(function (p) { return p.slug === s; })[0]; }
  function money(n) { return CFG.currencyLabel + ' ' + Math.round(n).toLocaleString('en-US'); }
  function unit(p) { return p.sale != null && p.sale < p.price ? p.sale : p.price; }
  function stock(p) { return p.variants.reduce(function (s, v) { return s + v.stock; }, 0); }
  function nsizes(p) { var o = {}; p.variants.forEach(function (v) { if (v.size) o[v.size] = 1; }); return Object.keys(o).length; }
  var IC={sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',mic:'<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/>',cart:'<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 7H6"/>',up:'<path d="M12 19V5M5 12l7-7 7 7"/>',flame:'<path d="M12 22c4 0 7-3 7-7 0-3-2-5-3-7-1 2-2 3-3 3 0-4-1-6-4-9-1 4-4 6-4 12 0 4 3 8 7 8z"/>',spark:'<path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z"/>',gift:'<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8M7.5 8a2.5 2.5 0 1 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 1 1 0 5"/>',truck:'<path d="M1 4h13v12H1zM14 8h5l3 3v5h-8"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'};
  function ic(n) { return '<svg class="ux-ic" viewBox="0 0 24 24" aria-hidden="true">' + IC[n] + '</svg>'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function closeM() { $$('.ux-modal').forEach(function (m) { m.remove(); }); }
  function modal(html, cls) { closeM(); var m = document.createElement('div'); m.className = 'ux-modal ' + (cls || ''); m.innerHTML = '<div class="ux-box">' + html + '<button class="ux-x" aria-label="Close">×</button></div>'; m.addEventListener('click', function (e) { if (e.target === m || e.target.classList.contains('ux-x')) closeM(); }); document.body.appendChild(m); return m; }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeM(); });
  function simpleAdd(pid) { var b = document.createElement('button'); b.setAttribute('data-action', 'quick-add'); b.setAttribute('data-pid', pid); b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); }

  /* 1. Gallery lightbox: tap to open, swipe, pinch / wheel / double-tap zoom */
  function lightbox(srcs, i) {
    var z = 1, d0 = 0, sx = 0, m = modal('<img class="lb-img" alt=""><button class="lb-n lb-p" aria-label="Previous">‹</button><button class="lb-n lb-nx" aria-label="Next">›</button>', 'lb'), im = $('.lb-img', m);
    function zoom(v) { z = Math.min(4, Math.max(1, v)); im.style.transform = 'scale(' + z + ')'; }
    function show(k) { i = (k + srcs.length) % srcs.length; zoom(1); im.src = srcs[i]; }
    function dist(e) { return Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); }
    show(i);
    m.addEventListener('click', function (e) { if (e.target.classList.contains('lb-p')) show(i - 1); if (e.target.classList.contains('lb-nx')) show(i + 1); });
    im.addEventListener('dblclick', function () { zoom(z > 1 ? 1 : 2.5); });
    m.addEventListener('wheel', function (e) { e.preventDefault(); zoom(z - e.deltaY / 300); }, { passive: false });
    m.addEventListener('touchstart', function (e) { if (e.touches.length === 2) d0 = dist(e); else sx = e.touches[0].clientX; }, { passive: true });
    m.addEventListener('touchmove', function (e) { if (e.touches.length === 2 && d0) { var d = dist(e); zoom(z * d / d0); d0 = d; } }, { passive: true });
    m.addEventListener('touchend', function (e) { if (!d0 && z <= 1 && e.changedTouches.length === 1) { var dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) show(i + (dx < 0 ? 1 : -1)); } if (!e.touches.length) d0 = 0; });
    document.addEventListener('keydown', function k(e) { if (!$('.lb')) return document.removeEventListener('keydown', k); if (e.key === 'ArrowLeft') show(i - 1); if (e.key === 'ArrowRight') show(i + 1); });
  }
  document.addEventListener('click', function (e) {
    var g = e.target.closest && e.target.closest('.gmain img');
    if (g) { var s = $$('.thumbs img').map(function (x) { return x.src; }); if (!s.length) s = [g.src]; var on = $$('.thumbs button').map(function (b) { return b.classList.contains('on'); }).indexOf(true); lightbox(s, Math.max(on, 0)); }
    /* 2. Quick view */
    var q = e.target.closest && e.target.closest('.qv-btn');
    if (q) { e.preventDefault(); e.stopPropagation(); quick(prod(q.getAttribute('data-slug'))); }
    /* 7. Size guide */
    if (e.target.classList && e.target.classList.contains('ux-sg')) { e.preventDefault(); sizeGuide(e.target.getAttribute('data-k')); }
    /* 12. Fly to cart + haptic */
    var a = e.target.closest && e.target.closest('[data-action="quick-add"],[data-action="add"]');
    if (a && !a.disabled) { try { navigator.vibrate && navigator.vibrate(15); } catch (x) {} fly(a); }
    if (a && $('.qv')) setTimeout(closeM, 150);
  }, true);
  function quick(p) {
    if (!p) return; var st = stock(p), multi = nsizes(p) > 1;
    modal('<div class="qv"><img src="' + p.images[0] + '" alt="' + esc(p.name) + '"><div><small>' + esc(p.brand || '') + '</small><h3>' + esc(p.name) + '</h3><div class="price"><b>' + money(unit(p)) + '</b>' + (unit(p) < p.price ? ' <s>' + money(p.price) + '</s>' : '') + '</div><p>' + esc((p.desc || '').slice(0, 170)) + '…</p>' +
      (st === 0 ? '<button class="btn btn-teal" disabled>Sold out</button>' : multi ? '<a class="btn btn-teal" href="#/product/' + p.slug + '">Select options</a>' : '<button class="btn btn-teal" data-action="quick-add" data-pid="' + p.id + '">Add to Cart</button>') +
      '<a class="btn btn-ghost" style="margin-top:8px;width:100%;justify-content:center" href="#/product/' + p.slug + '">Full details</a></div></div>');
    $('.ux-modal').addEventListener('click', function (e) { if (e.target.closest('a')) closeM(); });
  }
  function fly(a) {
    var src = a.closest('.pcard,.qv,.pdp'), img = src && $('img', src), cart = $$('[data-action="open-cart"]').filter(function (b) { return b.offsetParent; })[0];
    if (!img || !cart) return; var r = img.getBoundingClientRect(), c = cart.getBoundingClientRect(), f = document.createElement('img');
    f.src = img.src; f.className = 'ux-fly'; f.style.left = (r.left + r.width / 2 - 35) + 'px'; f.style.top = (r.top + r.height / 2 - 35) + 'px'; document.body.appendChild(f);
    requestAnimationFrame(function () { f.style.transform = 'translate(' + (c.left + c.width / 2 - r.left - r.width / 2) + 'px,' + (c.top - r.top - r.height / 2) + 'px) scale(.2)'; f.style.opacity = '.2'; });
    setTimeout(function () { f.remove(); }, 750);
  }

  /* 3. Skeleton loader before the first render */
  var mn = $('#main'); if (mn && !mn.children.length) mn.innerHTML = '<div class="skel-grid">' + '<i class="skel"></i>'.repeat(8) + '</div>';

  /* 4. Light / dark theme */
  var tb = document.createElement('button'); tb.className = 'icon-btn ux-theme'; tb.setAttribute('aria-label', 'Toggle light / dark theme');
  function theme(t) { document.documentElement.setAttribute('data-theme', t); try { localStorage.setItem('ndio_theme', t); } catch (e) {} var m = $('meta[name=theme-color]'); if (m) m.setAttribute('content', t === 'light' ? '#f4f8fb' : '#0b0f10'); tb.innerHTML = ic(t === 'light' ? 'moon' : 'sun'); }
  var saved = 'dark'; try { saved = localStorage.getItem('ndio_theme') || 'dark'; } catch (e) {}
  theme(saved); tb.onclick = function () { theme(document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light'); };
  var ha = $('.header-actions'); if (ha) ha.insertBefore(tb, ha.firstChild);

  /* 9. Voice search */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SR) $$('#search-form,#search-form-m').forEach(function (f) {
    var inp = $('input', f), b = document.createElement('button'); b.type = 'button'; b.className = 'ux-mic'; b.innerHTML = ic('mic'); b.setAttribute('aria-label', 'Search by voice'); f.style.position = 'relative'; f.appendChild(b);
    b.onclick = function () { var r = new SR(); r.lang = document.documentElement.lang === 'sw' ? 'sw-TZ' : 'en-US'; b.classList.add('on'); r.onresult = function (e) { inp.value = e.results[0][0].transcript; inp.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); }; r.onend = r.onerror = function () { b.classList.remove('on'); }; r.start(); };
  });

  /* 10. Back to top */
  var up = document.createElement('button'); up.className = 'ux-top'; up.innerHTML = ic('up'); up.setAttribute('aria-label', 'Back to top'); up.onclick = function () { scrollTo({ top: 0, behavior: 'smooth' }); }; document.body.appendChild(up);
  addEventListener('scroll', function () { up.classList.toggle('on', scrollY > 600); }, { passive: true });
  var hd = $('.site-header'); if (hd) document.documentElement.style.setProperty('--hh', hd.offsetHeight + 'px');

  /* 7. Size guide */
  function sizeGuide(k) {
    var shoe = k === 'shoe';
    modal('<h3>Size guide</h3>' + (shoe ? '<table class="ux-table"><tr><th>EU</th><th>UK</th><th>US</th><th>Foot (cm)</th></tr>' + [[38, 5, 6, 24], [39, 6, 7, 24.6], [40, 6.5, 7.5, 25.3], [41, 7, 8, 26], [42, 8, 9, 26.6], [43, 9, 10, 27.3], [44, 10, 11, 28]].map(function (r) { return '<tr><td>' + r.join('</td><td>') + '</td></tr>'; }).join('') :
      '<table class="ux-table"><tr><th>Size</th><th>Chest (cm)</th><th>Waist (cm)</th></tr>' + [['S', '86–91', '71–76'], ['M', '96–101', '81–86'], ['L', '106–111', '91–96'], ['XL', '116–121', '101–106'], ['XXL', '126–131', '111–116']].map(function (r) { return '<tr><td>' + r.join('</td><td>') + '</td></tr>'; }).join('')) + '</table><p style="color:var(--mute);font-size:13px">Between sizes? Choose the larger one. Measurements are a general guide.</p>');
  }

  /* 11. Social proof (uses the real "sold" counts from your catalogue) */
  var shown = 0;
  function proof() {
    if (shown >= 4 || /checkout|cart|admin/.test(location.hash) || $('.ux-sp')) return;
    var l = PRODUCTS.filter(function (p) { return p.sold >= 10 && stock(p) > 0; }); if (!l.length) return; var p = l[Math.floor(Math.random() * l.length)]; shown++;
    var d = document.createElement('div'); d.className = 'ux-sp'; d.innerHTML = ic('cart') + ' <b>' + p.sold + '</b> people bought <a href="#/product/' + p.slug + '">' + esc(p.name) + '</a><button aria-label="Dismiss">×</button>';
    d.querySelector('button').onclick = function () { d.remove(); }; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 6000);
  }
  setTimeout(function () { proof(); setInterval(proof, 28000); }, 9000);

  /* After every page render */
  N.afterRender.push(function () {
    var r = rt(), main = $('#main'); if (!main) return;
    var shop = /^(shop|flash-deals|new-arrivals)$/.test(r.p);
    /* 2. Quick view buttons */
    $$('.pcard', main).forEach(function (c) { if ($('.qv-btn', c)) return; var a = $('.pname', c), s = a && a.getAttribute('href').split('/').pop(); if (!s) return; var b = document.createElement('button'); b.className = 'qv-btn'; b.textContent = 'Quick view'; b.setAttribute('data-slug', s); c.appendChild(b); });
    /* 10. Category chips */
    if ((r.p === '' || shop) && !$('.ux-chips', main) && window.CATEGORIES) main.insertAdjacentHTML('afterbegin', '<nav class="ux-chips" aria-label="Categories">' + CATEGORIES.map(function (c) { return '<a href="#/shop?category=' + c.slug + '">' + esc(c.name) + '</a>'; }).join('') + '</nav>');
    /* 10. Grid / list toggle */
    var tools = $('.tools', main); if (shop && tools && !$('.ux-vt', tools)) { var v = document.createElement('button'); v.className = 'ux-vt'; v.innerHTML = ic('list') + ' List'; v.onclick = function () { var g = $('.grid', main); if (!g) return; var on = g.classList.toggle('list-view'); v.innerHTML = on ? ic('grid') + ' Grid' : ic('list') + ' List'; }; tools.appendChild(v); }
    if (r.p === '') {
      /* 5. Hero slider */
      var hero = $('.hero', main);
      if (hero && !$('.ux-slider', main)) {
        var code = CFG.promoCodes && Object.keys(CFG.promoCodes)[0], hot = PRODUCTS.filter(function (p) { return p.flashDays; }).length;
        var sl = [(hot ? ['flame|Flash deals', hot + ' limited-time offers. Grab them before they end.', '#/flash-deals', 'See deals'] : null), ['spark|New arrivals', 'Fresh products added to the store.', '#/new-arrivals', 'Shop new'], (code ? ['gift|Promo code ' + code, 'Enter it at checkout to save.', '#/shop', 'Start shopping'] : null), ['truck|Fast delivery', 'Across Tanzania, with pickup points too.', '#/help/delivery', 'Delivery info']].filter(Boolean);
        hero.insertAdjacentHTML('afterend', '<div class="ux-slider"><div class="ux-track">' + sl.map(function (s) { return '<div class="ux-slide"><b>' + ic(s[0].split('|')[0]) + ' ' + esc(s[0].split('|')[1]) + '</b><span>' + esc(s[1]) + '</span><a class="btn" href="' + s[2] + '">' + s[3] + '</a></div>'; }).join('') + '</div><div class="ux-dots">' + sl.map(function (_, i) { return '<i class="' + (i ? '' : 'on') + '"></i>'; }).join('') + '</div></div>');
        var tr = $('.ux-slider .ux-track'), dots = $$('.ux-dots i'), idx = 0;
        tr.addEventListener('scroll', function () { idx = Math.round(tr.scrollLeft / tr.clientWidth); dots.forEach(function (d, i) { d.classList.toggle('on', i === idx); }); }, { passive: true });
        var t = setInterval(function () { if (!document.body.contains(tr)) return clearInterval(t); tr.scrollTo({ left: ((idx + 1) % sl.length) * tr.clientWidth, behavior: 'smooth' }); }, 5000);
      }
      /* 6. Swipeable rails */
      $$('.section .grid', main).forEach(function (g) {
        if (g.classList.contains('rail')) return; g.classList.add('rail'); var w = document.createElement('div'); w.className = 'rail-wrap'; g.parentNode.insertBefore(w, g); w.appendChild(g);
        ['l', 'r'].forEach(function (s) { var b = document.createElement('button'); b.className = 'rail-a ' + s; b.textContent = s === 'l' ? '‹' : '›'; b.onclick = function () { g.scrollBy({ left: (s === 'l' ? -1 : 1) * g.clientWidth * .8, behavior: 'smooth' }); }; w.appendChild(b); });
      });
    }
    if (r.p === 'product') {
      var p = prod(r.a), row = $('.pdp .size-row');
      /* 7. Size guide link */
      if (row && !$('.ux-sg', main)) { var lb = row.previousElementSibling, shoe = p && p.variants.some(function (v) { return /^\d/.test(v.size || ''); }); if (lb) lb.insertAdjacentHTML('beforeend', '<a href="#" class="ux-sg" data-k="' + (shoe ? 'shoe' : 'cloth') + '">Size guide</a>'); }
      /* 8. Frequently bought together */
      var pdp = $('.pdp', main);
      if (p && pdp && !$('.ux-bundle', main) && stock(p) > 0) {
        var o = PRODUCTS.filter(function (x) { return x.id !== p.id && stock(x) > 0 && nsizes(x) <= 1; }).sort(function (a, b) { return (b.category === p.category) - (a.category === p.category) || b.rating - a.rating; }).slice(0, 2);
        if (o.length) {
          pdp.insertAdjacentHTML('afterend', '<section class="ux-bundle"><h3>Frequently bought together</h3>' + o.map(function (x) { return '<label class="ux-bi"><input type="checkbox" checked data-pid="' + x.id + '" data-pr="' + unit(x) + '"><img src="' + x.images[0] + '" alt=""><span>' + esc(x.name) + '</span><b>' + money(unit(x)) + '</b></label>'; }).join('') + '<div class="ux-bt"><span>Total with this item: <b id="ux-bsum"></b></span><button class="btn btn-teal" id="ux-badd">Add all to cart</button></div></section>');
          var bd = $('.ux-bundle', main); function sum() { var t = unit(p); $$('input:checked', bd).forEach(function (c) { t += +c.getAttribute('data-pr'); }); $('#ux-bsum').textContent = money(t); }
          sum(); bd.addEventListener('change', sum);
          $('#ux-badd').onclick = function () { var main1 = $('.pdp [data-action="add"]'); if (main1) main1.click(); $$('input:checked', bd).forEach(function (c) { simpleAdd(c.getAttribute('data-pid')); }); };
        }
      }
    }
  });
})();
