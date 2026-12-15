/* NDIO growth features: free-delivery progress bar, welcome popup, referral codes, back-in-stock / price-drop alerts,
   customer reviews with photos, newsletter sync. Everything degrades to WhatsApp / this device when there is no backend. */
(function () {
  'use strict';
  var N = window.NDIO;
  function esc(s) { return N.esc(s); }
  function money(n) { return N.money(n); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function sw(el) { if (N.lang && N.lang() === 'sw' && el) N.i18n.apply(el); }
  function validContact(c) { return /^\S+@\S+\.\S+$/.test(c) || /^\+?[0-9 ()-]{7,20}$/.test(c); }

  /* ---------- 14a. Free-delivery progress bar ---------- */
  function region() { var co = N.getCo(); return (co && co.region) || N.store.get('s21_region', 'Dar es Salaam'); }
  function freeBar() {
    var c = N.CFG.freeDeliveryBar; if (!c || !c.enabled) return '';
    var lines = N.cartLines(); if (!lines.length) return '';
    var z = (N.CFG.deliveryZones || []).filter(function (x) { return x.region === region(); })[0] || (N.CFG.deliveryZones || [])[0]; if (!z || z.freeOver == null) return '';
    var sub = N.subtotalOf(lines), net = sub - N.promoDiscount(sub).amount, left = z.freeOver - net, pct = Math.max(0, Math.min(100, Math.round(net / z.freeOver * 100)));
    return '<div class="free-bar" role="status"><p>' + (left > 0 ? 'Add <b>' + money(left) + '</b> more for free delivery' : '<b>You have free delivery!</b>') + '</p><div class="fb-track"><i style="width:' + pct + '%"></i></div><small class="mute">' + esc(z.region) + '</small></div>';
  }
  function decorateFreeBar(r) {
    $$('.free-bar').forEach(function (b) { b.remove(); });
    var h = freeBar(); if (!h) return;
    var host = r && (r.path === 'cart' || r.path === 'checkout') ? $('aside.card.box h2') : $('.drawer-foot');
    if (!host) return;
    if (host.tagName === 'H2') host.insertAdjacentHTML('afterend', h); else host.insertAdjacentHTML('afterbegin', h);
    sw($('.free-bar'));
  }

  /* ---------- 14b/c. Referral + welcome popup ---------- */
  function myCode() {
    var r = N.CFG.referral; if (!r || !r.enabled) return ''; var c = N.store.get('s21_mycode', '');
    if (!c) { var s = ''; for (var i = 0; i < 5; i++) s += 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]; c = (r.prefix || 'REF-') + s; N.store.set('s21_mycode', c); }
    if (N.api.isUp() && !N.store.get('s21_mycode_reg', false)) { N.store.set('s21_mycode_reg', true); N.api.post('/referral/register', { code: c }).catch(function () { N.store.set('s21_mycode_reg', false); }); }
    return c;
  }
  function refLink() { return N.siteUrl() + '/?ref=' + encodeURIComponent(myCode()) + '#/'; }
  N.myReferralCode = myCode;
  N.referralCard = function () {
    var r = N.CFG.referral; if (!r || !r.enabled) return ''; var code = myCode(), d = r.friendDiscount || {};
    var text = 'Shop on ' + N.CFG.storeName + ' and get ' + (d.type === 'percent' ? d.value + '%' : money(d.value)) + ' off your first order with my code ' + code + ': ' + refLink();
    return '<section class="card box ref-card"><h2>Invite friends</h2><p class="mute" style="font-size:14px;margin-bottom:12px">Friends get ' + (d.type === 'percent' ? d.value + '%' : money(d.value)) + ' off. You get: ' + esc(r.referrerReward || 'a reward') + '.</p>' +
      '<div class="ref-code"><span>Your referral code</span><b>' + esc(code) + '</b></div><div class="xrow" style="margin-top:12px"><a class="btn btn-teal" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(text) + '">' + N.icon('chat') + ' Share your code</a><button class="btn btn-ghost" data-action="g-copy" data-v="' + esc(code) + '">Copy code</button></div></section>';
  };
  N.resolvePromo = function (code) {
    var r = N.CFG.referral; if (!r || !r.enabled || !code) return null;
    var pre = r.prefix || 'REF-'; if (code.indexOf(pre) !== 0 || !/^[A-Z0-9-]{5,16}$/.test(code)) return null;
    if (code === N.store.get('s21_mycode', '')) return null;       // cannot use your own code
    return r.friendDiscount;
  };
  function captureRef() {
    var m = location.search.match(/[?&]ref=([A-Za-z0-9-]{5,16})/); if (m) { N.store.set('s21_ref', m[1].toUpperCase()); try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* ignore */ } }
  }
  function popup() {
    var w = N.CFG.welcomePopup; if (!w || !w.enabled || N.store.get('s21_welcome', false)) return;
    if (/^(checkout|order|cart|admin)$/.test(N.route().path)) return; if (document.querySelector('.x-modal')) return;
    N.store.set('s21_welcome', true);
    var ref = N.store.get('s21_ref', ''), friend = ref && N.resolvePromo(ref), code = friend ? ref : w.code, promo = friend || N.CFG.promoCodes[w.code]; if (!promo) return;
    var off = promo.type === 'percent' ? promo.value + '%' : money(promo.value);
    var m = document.createElement('div'); m.className = 'x-modal'; m.id = 'welcome';
    m.innerHTML = '<div class="x-bg" data-action="x-close-modal"></div><div class="x-panel" role="dialog" aria-modal="true" aria-label="Welcome"><div style="font-size:42px;text-align:center">🎁</div><h2 style="text-align:center;margin-top:6px">Welcome! Here is a gift</h2><p class="mute" style="text-align:center;margin:8px 0 16px">' + (friend ? 'A friend invited you. ' : '') + 'Get ' + esc(off) + ' off your first order' + (promo.minSubtotal ? ' over ' + money(promo.minSubtotal) : '') + '.</p>' +
      '<div class="ref-code"><b>' + esc(code) + '</b></div><div class="xrow" style="margin-top:14px"><button class="btn btn-teal" data-action="g-use" data-v="' + esc(code) + '">Copy code</button><button class="btn btn-ghost" data-action="x-close-modal">No thanks</button></div></div>';
    document.body.appendChild(m); document.body.style.overflow = 'hidden'; sw(m);
  }

  /* ---------- 15. Alerts ---------- */
  function watches() { return N.store.get('s21_watch', []); }
  function selStock(p) { var vi = N.selVariantIndex(p), v = p.variants[vi]; return v ? v.stock : N.totalStock(p); }
  N.renderAlerts = function (p) {
    var host = $('#x-alerts'); if (!host) return; var out = selStock(p) === 0 || N.totalStock(p) === 0, kind = out ? 'stock' : 'price', w = watches().filter(function (x) { return x.pid === p.id && x.kind === kind; })[0];
    if (w) { host.innerHTML = '<p class="alert-on">' + N.icon('check') + ' <span>' + (kind === 'stock' ? 'We will let you know.' : 'Watching this price') + '</span></p>'; sw(host); return; }
    host.innerHTML = '<details class="x-card glass alert-box"><summary>' + (out ? 'Notify me when back in stock' : 'Alert me if the price drops') + '</summary><form id="alert-form" data-pid="' + p.id + '" data-kind="' + kind + '"><label class="lbl" for="al-c">Your phone or email</label><div class="xrow"><input id="al-c" class="input" required maxlength="80" autocomplete="tel" placeholder="+255 7XX XXX XXX"><button class="btn btn-teal">' + (out ? 'Notify me' : 'Watch price') + '</button></div><p class="err" id="al-err"></p></form></details>';
    sw(host);
  };
  function submitAlert(form) {
    var pid = +form.getAttribute('data-pid'), kind = form.getAttribute('data-kind'), c = $('#al-c').value.trim(), p = N.byId(pid);
    if (!validContact(c)) { $('#al-err').textContent = 'Enter a valid phone number or email.'; return; }
    var rec = { pid: pid, kind: kind, price: N.unit(p), t: Date.now() }, list = watches(); list.push(rec); N.store.set('s21_watch', list.slice(-40));
    var body = { pid: pid, kind: kind, contact: c, price: N.unit(p), name: p.name };
    var done = function () { N.toast(kind === 'stock' ? 'We will let you know.' : 'Watching this price'); N.renderAlerts(p); };
    if (N.api.isUp()) N.api.send('/alerts', body).then(done, function (e) { if (e.status && e.status < 500) { $('#al-err').textContent = e.message; } else done(); });
    else { done(); if (kind === 'stock') window.open(N.waBase('Hello NDIO, please tell me when "' + p.name + '" is back in stock. My contact: ' + c), '_blank', 'noopener'); }
  }
  N.checkWatches = function () {
    var list = watches(), keep = [], hits = [];
    list.forEach(function (w) {
      var p = N.byId(w.pid); if (!p) return;
      if (w.kind === 'price' && N.unit(p) < w.price) { hits.push(p.name + ' is now ' + money(N.unit(p))); return; }
      if (w.kind === 'stock' && N.totalStock(p) > 0) { hits.push(p.name + ' is back in stock'); return; }
      keep.push(w);
    });
    if (hits.length) { N.store.set('s21_watch', keep); hits.slice(0, 3).forEach(function (h, i) { setTimeout(function () { N.toast(h); }, 600 + i * 900); }); }
  };

  /* ---------- 12. Reviews ---------- */
  var starPick = 5, photos = [];
  function shrink(file) {
    return new Promise(function (res, rej) {
      var fr = new FileReader(); fr.onerror = rej; fr.onload = function () {
        var img = new Image(); img.onerror = rej; img.onload = function () {
          var max = 900, k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.72));
        }; img.src = fr.result;
      }; fr.readAsDataURL(file);
    });
  }
  function reviewHtml(r) {
    return '<article class="card review">' + N.starsHtml(r.rating) + (r.verified ? ' <span class="pill">Verified buyer</span>' : '') + (r.title ? '<h4>' + esc(r.title) + '</h4>' : '') + (r.body ? '<p>' + esc(r.body) + '</p>' : '') +
      (r.photos && r.photos.length ? '<div class="rev-photos">' + r.photos.map(function (u) { return /^(data:image\/jpeg;base64,|\/img\/|https:\/\/)/.test(u) ? '<a href="' + esc(u) + '" target="_blank" rel="noopener"><img src="' + esc(u) + '" alt="Customer photo" loading="lazy"></a>' : ''; }).join('') + '</div>' : '') + '<small class="mute">' + esc(r.name || '') + '</small></article>';
  }
  function localOrderFor(pid) { return N.getOrders().filter(function (o) { return o.items.some(function (i) { return i.pid === pid; }); })[0]; }
  function decorateReviews(p) {
    var sel = N.getSel(); if (sel.tab !== 'reviews' || $('#review-form')) return;
    var grid = $('.reviews-grid'); if (!grid) return; var lo = localOrderFor(p.id);
    var box = document.createElement('div'); box.className = 'card box rev-form-box';
    box.innerHTML = '<h2>Write a review</h2><form id="review-form" data-pid="' + p.id + '"><div class="star-pick" role="radiogroup" aria-label="Rating">' + [1, 2, 3, 4, 5].map(function (i) { return '<button type="button" class="' + (i <= starPick ? 'on' : '') + '" data-action="g-star" data-v="' + i + '" role="radio" aria-checked="' + (i === starPick) + '" aria-label="' + i + ' star">★</button>'; }).join('') + '</div>' +
      '<div class="fgrid"><div><label class="lbl" for="rv-n">Your name</label><input class="input" id="rv-n" required maxlength="40" value="' + esc((N.getCo() || {}).name || '') + '"></div><div><label class="lbl" for="rv-t">Title</label><input class="input" id="rv-t" maxlength="80"></div>' +
      '<div class="full"><label class="lbl" for="rv-b">Your review</label><textarea class="input" id="rv-b" rows="3" required minlength="5" maxlength="1000"></textarea></div><div class="full"><label class="lbl" for="rv-p">Add photos</label><input id="rv-p" type="file" accept="image/*" multiple><div class="rev-photos" id="rv-prev">' + photos.map(function (u) { return '<img src="' + u + '" alt="">'; }).join('') + '</div></div></div>' +
      '<p class="mute" style="font-size:12px;margin:8px 0">' + (lo ? 'We found your order ' + esc(lo.id) + ' — your review will be marked Verified buyer.' : 'Bought this from us? Reviews from your own orders are marked Verified buyer.') + '</p><p class="err" id="rv-err"></p><button class="btn btn-teal">Submit review</button></form>';
    grid.parentNode.insertBefore(box, grid.nextSibling); sw(box);
    if (N.api.isUp()) N.api.get('/reviews?pid=' + p.id).then(function (j) { var host = grid.children[1]; if (!host || !j.reviews || !j.reviews.length || $('.rv-live')) return; var d = document.createElement('div'); d.className = 'rv-live'; d.innerHTML = j.reviews.map(reviewHtml).join(''); host.insertBefore(d, host.firstChild); sw(d); }).catch(function () { /* ignore */ });
  }
  function submitReview(form) {
    var pid = +form.getAttribute('data-pid'), p = N.byId(pid), lo = localOrderFor(pid);
    var body = { pid: pid, rating: starPick, name: $('#rv-n').value.trim(), title: $('#rv-t').value.trim(), body: $('#rv-b').value.trim(), photos: photos.slice(0, 3), orderId: lo ? lo.id : '', phone: lo ? lo.customer.phone : '' };
    if (body.body.length < 5 || !body.name) { $('#rv-err').textContent = 'Please add your name and a few words.'; return; }
    var ok = function () { photos = []; N.toast('Thank you! Your review will appear after we check it.'); form.parentNode.innerHTML = '<p class="alert-on">' + N.icon('check') + ' <span>Thank you! Your review will appear after we check it.</span></p>'; };
    if (N.api.isUp()) N.api.send('/reviews', body).then(ok, function (e) { $('#rv-err').textContent = e.status && e.status < 500 ? e.message : 'Could not send. Please try again.'; });
    else { window.open(N.waBase('Review for ' + p.name + ' (' + body.rating + '/5) by ' + body.name + ': ' + (body.title ? body.title + '. ' : '') + body.body), '_blank', 'noopener'); ok(); }
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]'); if (!el) return; var a = el.getAttribute('data-action'), v = el.getAttribute('data-v');
    if (a === 'g-use') { N.copy(v); N.toast('Code copied'); N.setPromoCode(v); N.closeModal(); }
    else if (a === 'g-copy') { N.copy(v); N.toast('Code copied'); }
    else if (a === 'g-star') { starPick = +v; $$('.star-pick button').forEach(function (b, i) { b.classList.toggle('on', i < starPick); b.setAttribute('aria-checked', i + 1 === starPick); }); }
  });
  document.addEventListener('submit', function (e) {
    if (e.target.id === 'alert-form') { e.preventDefault(); submitAlert(e.target); }
    else if (e.target.id === 'review-form') { e.preventDefault(); submitReview(e.target); }
  });
  document.addEventListener('change', function (e) {
    if (e.target.id !== 'rv-p') return; var files = Array.prototype.slice.call(e.target.files || [], 0, 3 - photos.length);
    Promise.all(files.map(shrink)).then(function (urls) { photos = photos.concat(urls).slice(0, 3); var h = $('#rv-prev'); if (h) h.innerHTML = photos.map(function (u) { return '<img src="' + u + '" alt="">'; }).join(''); }).catch(function () { var er = $('#rv-err'); if (er) er.textContent = 'That image could not be read.'; });
  });

  N.afterRender.push(function (r) {
    decorateFreeBar(r);
    if (r.path === 'product') { var p = N.bySlug(r.arg); if (p) decorateReviews(p); }
    if (r.path === 'order') { var host = $('.page-narrow'); if (host && !$('.ref-card') && N.referralCard()) { host.insertAdjacentHTML('beforeend', N.referralCard()); sw($('.ref-card')); } }
  });
  N.afterDrawer.push(function () { decorateFreeBar(null); });
  N.beforeOrder.push(function (o) { var p = N.getPromoCode(); if (p && N.resolvePromo(p)) o.ref = p; else if (N.store.get('s21_ref', '') && N.resolvePromo(N.store.get('s21_ref', ''))) o.ref = N.store.get('s21_ref', ''); });
  N.onSubscribe = function (em) { if (N.api.isUp()) N.api.send('/subscribe', { email: em }).catch(function () { /* queued or invalid */ }); };
  N.init(function () {
    captureRef(); myCode();
    var w = N.CFG.welcomePopup; if (w && w.enabled) setTimeout(popup, (w.delaySeconds || 8) * 1000);
    setTimeout(N.checkWatches, 1500);
    N.api.onUp(function () { myCode(); });
  });
})();
