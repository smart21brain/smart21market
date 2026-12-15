/* NDIO orders & accounts: live catalogue + stock, order sync, tracking page, status timeline, online payment, customer accounts. */
(function () {
  'use strict';
  var N = window.NDIO;
  function esc(s) { return N.esc(s); }
  function money(n) { return N.money(n); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function sw(el) { if (N.lang && N.lang() === 'sw' && el) N.i18n.apply(el); }
  var LABEL = { pending: 'Awaiting confirmation', confirmed: 'Confirmed', packed: 'Packed', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' };

  /* ---------- 17 (client side). Live catalogue + stock from the admin panel ---------- */
  var CK = 's21_catalog';
  function applyCatalog(d) {
    if (!d || !Array.isArray(d.products) || !d.products.length) return false;
    var okShape = d.products.every(function (p) { return p && typeof p.id === 'number' && p.slug && Array.isArray(p.variants) && p.variants.length && Array.isArray(p.images); });
    if (!okShape) return false;
    var before = JSON.stringify(N.PRODUCTS.map(function (p) { return [p.id, p.price, p.sale, p.variants.map(function (v) { return v.stock; })]; }));
    N.PRODUCTS.length = 0; d.products.forEach(function (p) { p.reviewList = p.reviewList || []; p.specs = p.specs || {}; N.PRODUCTS.push(p); });
    if (Array.isArray(d.categories) && d.categories.length) { N.CATEGORIES.length = 0; d.categories.forEach(function (c) { N.CATEGORIES.push(c); }); }
    if (N.invalidateSearch) N.invalidateSearch();
    return before !== JSON.stringify(N.PRODUCTS.map(function (p) { return [p.id, p.price, p.sale, p.variants.map(function (v) { return v.stock; })]; }));
  }
  function syncCatalog() {
    N.api.get('/catalog').then(function (d) {
      if (!d.products) { N.store.set(CK, null); return; }
      N.store.set(CK, { at: Date.now(), d: d });
      if (applyCatalog(d)) { N.render(); N.renderDrawer(); N.updateBadges(); }
      if (N.checkWatches) N.checkWatches();
    }).catch(function () { /* keep static / cached */ });
  }

  /* ---------- status timeline ---------- */
  function stage(o) {
    var s = o.serverStatus || 'pending', pay = o.payStatus === 'paid';
    var idx = { pending: 0, confirmed: 1, packed: 3, shipped: 4, delivered: 5 }[s] || 0;
    return { cancelled: s === 'cancelled', steps: [['Order received', true], ['Confirmed', ['confirmed', 'packed', 'shipped', 'delivered'].indexOf(s) >= 0], ['Paid', pay], ['Packed', idx >= 3], ['Shipped', idx >= 4], ['Delivered', idx >= 5]] };
  }
  function timelineHtml(o) {
    var st = stage(o); if (st.cancelled) return '<div class="warn-box" style="border-color:rgba(239,68,68,.4);background:rgba(239,68,68,.1);color:#fecaca">' + N.icon('info') + '<p><b>Cancelled</b></p></div>';
    var cur = -1; st.steps.forEach(function (x, i) { if (x[1]) cur = i; });
    return '<ol class="tl">' + st.steps.map(function (x, i) { return '<li class="' + (x[1] ? 'done' : i === cur + 1 ? 'next' : '') + '"><i>' + (x[1] ? '✓' : '') + '</i><span>' + x[0] + '</span></li>'; }).join('') + '</ol>';
  }
  function historyHtml(o) {
    if (!o.history || !o.history.length) return '';
    return '<ul class="tl-hist">' + o.history.slice().reverse().map(function (h) { return '<li><b>' + esc(LABEL[h.status] || h.status) + '</b><small>' + esc(new Date(h.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) + '</small>' + (h.note ? '<p class="mute">' + esc(h.note) + '</p>' : '') + '</li>'; }).join('') + '</ul>';
  }
  function mergeServer(local, s) {
    local.serverStatus = s.status; local.payStatus = s.payStatus; local.status = LABEL[s.status] || local.status; local.history = s.history || []; if (s.total != null && s.total !== local.total) local.total = s.total; local.payUrl = s.payUrl || local.payUrl;
    return local;
  }
  function refreshLocal(o) {
    if (!N.api.isUp()) return Promise.resolve(null);
    return N.api.get('/track?id=' + encodeURIComponent(o.id) + '&phone=' + encodeURIComponent(o.customer.phone)).then(function (j) { mergeServer(o, j.order); N.setOrders(N.getOrders()); return o; }).catch(function () { return null; });
  }

  /* ---------- order page / orders list decoration ---------- */
  function decorateOrder(r) {
    var o = N.getOrders().filter(function (x) { return x.id === r.arg; })[0]; if (!o) return;
    var host = $('.page-narrow .card.box'); if (!host || $('.tl-wrap')) return;
    var w = document.createElement('div'); w.className = 'tl-wrap card box'; w.style.marginTop = '14px'; w.innerHTML = '<h2>Track your order</h2><div id="tl-body">' + timelineHtml(o) + historyHtml(o) + '</div><div id="pay-box"></div>';
    host.parentNode.insertBefore(w, host.nextSibling); sw(w);
    var paid = N.route().q.get('paid');
    var paint = function () { $('#tl-body').innerHTML = timelineHtml(o) + historyHtml(o); payBox(o); sw($('.tl-wrap')); };
    payBox(o);
    if (N.api.isUp()) {
      if (paid) $('#pay-box').innerHTML = '<p class="mute">Checking payment…</p>';
      refreshLocal(o).then(function () { if ($('#tl-body')) paint(); });
    }
  }
  function payBox(o) {
    var b = $('#pay-box'); if (!b) return; var method = (N.CFG.paymentMethods || []).filter(function (m) { return m.id === o.pay; })[0];
    var online = method && method.online;
    if (o.payStatus === 'paid') b.innerHTML = '<p class="alert-on" style="margin-top:12px">' + N.icon('check') + ' <span>Payment received</span></p>';
    else if (online && o.serverStatus !== 'cancelled') b.innerHTML = '<p class="mute" style="margin:12px 0 8px;font-size:13px">' + (N.route().q.get('paid') === '0' ? 'Payment failed' : 'Payment pending') + '</p><button class="btn btn-teal" data-action="o-pay" data-v="' + esc(o.id) + '">Pay now</button>';
    else b.innerHTML = '';
    sw(b);
  }
  function decorateOrders() {
    var note = $('.page-narrow > p.mute'); if (note && N.api.isUp()) note.textContent = 'Sign in to see your orders on any device. Orders from this device are listed below.';
    N.getOrders().slice(0, 10).forEach(function (o) { if (N.api.isUp() && o.serverStatus !== 'delivered' && o.serverStatus !== 'cancelled') refreshLocal(o).then(function (x) { if (x && N.route().path === 'orders') { var pill = $('a.ord[href="#/order/' + o.id + '"] .pill'); if (pill) { pill.textContent = x.status; sw(pill.parentNode); } } }); });
  }

  /* ---------- 11. Track page ---------- */
  var trackRes = null, trackErr = '';
  function pageTrack(r) {
    var id = r.arg || '', last = N.getOrders()[0];
    var res = '';
    if (trackErr) res = '<p class="err">' + esc(trackErr) + '</p>';
    else if (trackRes) res = '<div class="card box" style="margin-top:16px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><code style="color:var(--teal);font-weight:700">' + esc(trackRes.id) + '</code><b>' + money(trackRes.total) + '</b></div>' + timelineHtml(trackRes) + historyHtml(trackRes) +
      (trackRes.items ? '<div style="display:grid;gap:10px;margin-top:14px">' + trackRes.items.map(function (i) { return '<div class="sumline">' + (i.image ? '<img src="' + esc(i.image) + '" alt="">' : '') + '<div>' + esc(i.name) + '<small>' + esc(i.variant || '') + ' × ' + i.qty + '</small></div><b style="font-size:14px">' + money(i.total) + '</b></div>'; }).join('') + '</div>' : '') + '</div>';
    return { title: 'Track your order — ' + N.CFG.storeName, html: '<div class="wrap page page-narrow"><h1 class="title" style="margin-bottom:6px">Track your order</h1><p class="mute" style="font-size:14px;margin-bottom:18px">Enter the order number from your confirmation and the phone number used on the order.</p>' +
      '<form id="track-form" class="card box" style="display:grid;gap:14px"><div><label class="lbl" for="tr-id">Order number</label><input class="input" id="tr-id" required maxlength="24" placeholder="S21-261214-AB3CD" value="' + esc(id || (last ? last.id : '')) + '" style="text-transform:uppercase"></div><div><label class="lbl" for="tr-ph">Phone number used on the order</label><input class="input" id="tr-ph" type="tel" required maxlength="20" placeholder="+255 7XX XXX XXX" value="' + esc(last ? last.customer.phone : (N.getCo() || {}).phone || '') + '"></div><button class="btn btn-teal">Track</button></form>' + res + '</div>' };
  }
  function doTrack(form) {
    var id = $('#tr-id').value.trim().toUpperCase(), ph = $('#tr-ph').value.trim(); trackRes = null; trackErr = '';
    var local = N.getOrders().filter(function (o) { return o.id === id; })[0];
    var finish = function () { N.render(); };
    if (!N.api.isUp()) {
      if (local && N.digits(local.customer.phone).slice(-9) === N.digits(ph).slice(-9)) trackRes = { id: local.id, total: local.total, serverStatus: 'pending', payStatus: 'unpaid', items: local.items, history: [{ status: 'pending', at: local.date, note: 'Waiting for the store to confirm on WhatsApp.' }] };
      else trackErr = 'We could not find that order on this device. Message us on WhatsApp with your order number.';
      finish(); return;
    }
    N.api.get('/track?id=' + encodeURIComponent(id) + '&phone=' + encodeURIComponent(ph)).then(function (j) { var s = j.order; trackRes = { id: s.id, total: s.total, serverStatus: s.status, payStatus: s.payStatus, items: s.items, history: s.history }; if (local) { mergeServer(local, s); N.setOrders(N.getOrders()); } finish(); })
      .catch(function (e) { trackErr = e.status === 404 ? 'We could not find an order with that number and phone.' : e.status === 429 ? 'Too many attempts. Please wait a minute.' : 'Could not reach the store. Try again soon.'; finish(); });
  }

  /* ---------- 18. Online payment ---------- */
  function orderPayload(o) {
    return { id: o.id, items: o.items.map(function (i) { return { pid: i.pid, vi: i.vi, qty: i.qty }; }), customer: o.customer, delivery: o.delivery || 'standard', pay: o.pay, promo: o.promo || '', ref: o.ref || '', pickup: o.pickup || '', clientTotal: o.total, lang: N.lang ? N.lang() : 'en', date: o.date };
  }
  function overlay(msg) { var d = $('#pay-overlay'); if (!d) { d = document.createElement('div'); d.id = 'pay-overlay'; d.className = 'x-modal'; d.innerHTML = '<div class="x-bg"></div><div class="x-panel" style="text-align:center"><div class="spinner"></div><p id="pay-msg" style="margin-top:14px"></p></div>'; document.body.appendChild(d); } $('#pay-msg').textContent = N.t ? N.t(msg) : msg; }
  function closeOverlay() { var d = $('#pay-overlay'); if (d) d.remove(); }
  function startPay(o) {
    overlay('Preparing secure payment…');
    N.api.post('/orders', orderPayload(o)).then(function (j) { mergeServer(o, j.order); return N.api.post('/pay', { id: o.id, phone: o.customer.phone }); })
      .then(function (j) { if (j.link) { window.location.href = j.link; } else throw new Error('no link'); })
      .catch(function (e) { closeOverlay(); N.toast(e.status === 409 ? (e.message || 'Some items are no longer in stock.') : 'Could not start online payment. You can retry from your order page.', true); location.hash = '#/order/' + o.id; });
  }
  N.startOnlinePayment = function (o) { if (!N.api.isUp()) { N.toast('Online payment is not available right now.', true); window.open(N.waLink(o), '_blank', 'noopener'); location.hash = '#/order/' + o.id; return; } startPay(o); };
  function payAgain(id) {
    var o = N.getOrders().filter(function (x) { return x.id === id; })[0]; if (!o) return; overlay('Preparing secure payment…');
    N.api.post('/pay', { id: o.id, phone: o.customer.phone }).then(function (j) { if (j.link) window.location.href = j.link; else throw new Error('x'); }).catch(function () { closeOverlay(); N.toast('Could not start online payment.', true); });
  }

  /* ---------- order submit to server (manual-payment orders) ---------- */
  N.afterOrder.push(function (o) {
    if (!N.api.isUp()) { /* queue it so the store still receives it later */ var m = (N.CFG.paymentMethods || []).filter(function (x) { return x.id === o.pay; })[0]; if (m && m.online) return; N.api.send('/orders', orderPayload(o)).catch(function () { /* queued */ }); return; }
    var m2 = (N.CFG.paymentMethods || []).filter(function (x) { return x.id === o.pay; })[0]; if (m2 && m2.online) return;
    N.api.send('/orders', orderPayload(o)).then(function (j) {
      mergeServer(o, j.order); N.setOrders(N.getOrders()); if (j.notice) N.toast(j.notice, true);
    }).catch(function (e) { if (e.status === 409) { o.status = 'Stock issue — we will contact you'; N.setOrders(N.getOrders()); N.toast(e.message || 'Some items changed in stock. We will contact you on WhatsApp.', true); } });
  });

  /* ---------- 19. Accounts ---------- */
  var me = null, meLoaded = false, authMode = 'in', authErr = '', myOrders = null, lastWish = '';
  function loadMe() {
    if (!N.api.token()) { me = null; meLoaded = true; return Promise.resolve(null); }
    return N.api.get('/me').then(function (j) { me = j.customer; meLoaded = true; prefill(); syncWishDown(j.wishlist || []); return me; }).catch(function (e) { if (e.status === 401) N.api.setToken(''); me = null; meLoaded = true; return null; });
  }
  function prefill() {
    if (!me) return; var co = N.getCo(); if (!co.name) co.name = me.name || ''; if (!co.phone) co.phone = me.phone || ''; if (!co.email) co.email = me.email || '';
    var a = (me.addresses || [])[0]; if (a && !co.line1) { co.line1 = a.line1; co.city = a.city; co.region = a.region || co.region; }
  }
  function syncWishDown(serverWish) {
    var local = N.getWish(), merged = local.slice(); serverWish.forEach(function (id) { if (merged.indexOf(id) < 0 && N.byId(id)) merged.push(id); });
    if (merged.length !== local.length) N.setWish(merged); lastWish = JSON.stringify(merged); if (JSON.stringify(local) !== lastWish || JSON.stringify(serverWish) !== lastWish) syncWishUp();
  }
  function syncWishUp() { if (!me) return; var w = N.getWish(); lastWish = JSON.stringify(w); N.api.put('/me/wishlist', { ids: w }).catch(function () { /* later */ }); }
  function pageAccount() {
    var html;
    if (!N.api.isUp()) html = '<div class="wrap page page-narrow"><div class="card empty"><div class="emoji">👤</div><h3>My account</h3><p>Accounts are not available on this store yet. Your orders are saved on this device.</p><a class="btn btn-teal" href="#/orders">My orders</a></div></div>';
    else if (!meLoaded) html = '<div class="wrap page page-narrow"><p class="mute">…</p></div>';
    else if (!me) html = '<div class="wrap page page-narrow"><h1 class="title" style="margin-bottom:18px">My account</h1><div class="card box"><div class="tabs" style="margin-top:0"><button class="' + (authMode === 'in' ? 'on' : '') + '" data-action="o-auth-mode" data-v="in">Sign in</button><button class="' + (authMode === 'up' ? 'on' : '') + '" data-action="o-auth-mode" data-v="up">Create account</button></div>' +
      '<form id="auth-form" style="display:grid;gap:14px;margin-top:16px">' + (authMode === 'up' ? '<div><label class="lbl" for="au-n">Full name</label><input class="input" id="au-n" required maxlength="60" autocomplete="name"></div>' : '') + '<div><label class="lbl" for="au-p">Phone / WhatsApp</label><input class="input" id="au-p" type="tel" required maxlength="20" autocomplete="tel" placeholder="+255 7XX XXX XXX"></div>' +
      '<div><label class="lbl" for="au-w">Password</label><input class="input" id="au-w" type="password" required minlength="6" maxlength="100" autocomplete="' + (authMode === 'up' ? 'new-password' : 'current-password') + '"></div><p class="err" id="au-err">' + esc(authErr) + '</p><button class="btn btn-teal btn-block">' + (authMode === 'up' ? 'Create account' : 'Sign in') + '</button>' + (authMode === 'in' ? '<p class="mute" style="font-size:12px">Forgot your password? Message us on WhatsApp and we will reset it.</p>' : '') + '</form></div></div>';
    else {
      var addrs = me.addresses || [], orders = myOrders;
      html = '<div class="wrap page page-narrow"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:18px"><div><h1 class="title">My account</h1><p class="mute" style="font-size:14px">' + esc(me.name) + ' · ' + esc(me.phone) + '</p></div><button class="btn btn-ghost" data-action="o-signout">Sign out</button></div>' +
        '<section class="card box"><h2>Saved addresses</h2>' + (addrs.length ? '<div style="display:grid;gap:10px">' + addrs.map(function (a, i) { return '<div class="glass" style="padding:12px 14px;border-radius:12px;display:flex;justify-content:space-between;gap:10px;align-items:center;font-size:14px"><span>' + esc(a.line1) + ', ' + esc(a.city) + ', ' + esc(a.region) + '</span><button class="btn btn-ghost" data-action="o-addr-del" data-v="' + i + '">Remove</button></div>'; }).join('') + '</div>' : '<p class="mute" style="font-size:14px">No saved addresses yet. Fill in checkout once and save it here.</p>') + '<button class="btn btn-ghost" style="margin-top:12px" data-action="o-addr-save">Save current address</button></section>' +
        '<section class="card box" style="margin-top:14px"><h2>My orders</h2>' + (orders === null ? '<p class="mute">…</p>' : orders.length ? orders.map(function (o) { return '<a class="card ord" href="#/track/' + esc(o.id) + '"><div class="m"><code>' + esc(o.id) + '</code><div class="mute" style="font-size:12px">' + new Date(o.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + '</div><span class="pill warn" style="margin-top:6px;display:inline-block">' + esc(LABEL[o.status] || o.status) + '</span></div><b>' + money(o.total) + '</b></a>'; }).join('') : '<p class="mute" style="font-size:14px">No orders yet.</p>') + '</section>' + (N.referralCard ? '<div style="margin-top:14px">' + N.referralCard() + '</div>' : '') + '</div>';
    }
    return { title: 'My account — ' + N.CFG.storeName, html: html };
  }
  function doAuth(form) {
    authErr = ''; var body = { phone: $('#au-p').value.trim(), password: $('#au-w').value }; if (authMode === 'up') body.name = $('#au-n').value.trim();
    N.api.post(authMode === 'up' ? '/auth/register' : '/auth/login', body).then(function (j) { N.api.setToken(j.token); me = j.customer; meLoaded = true; prefill(); syncWishDown(j.wishlist || []); N.toast('Welcome, ' + (me.name || '').split(' ')[0] + '!'); N.render(); loadOrders(); })
      .catch(function (e) { authErr = e.status === 429 ? 'Too many attempts. Please wait a minute.' : (e.message || 'Could not sign in'); var el = $('#au-err'); if (el) { el.textContent = authErr; sw(el.parentNode); } });
  }
  function loadOrders() { if (!me) return; N.api.get('/me/orders').then(function (j) { myOrders = j.orders || []; if (N.route().path === 'account') N.render(); }).catch(function () { myOrders = []; }); }
  function saveMe(patch) { return N.api.put('/me', patch).then(function (j) { me = j.customer; N.render(); }); }
  function decorateCheckoutAccount() {
    var co = N.getCo(); if (!me || co.step !== 2 || $('#x-saved') || !(me.addresses || []).length) return;
    var h2 = $('section.card.box h2'); if (!h2) return;
    var d = document.createElement('div'); d.id = 'x-saved'; d.style.marginBottom = '14px';
    d.innerHTML = '<label class="lbl" for="x-saved-s">Saved addresses</label><select class="input" id="x-saved-s" data-action="o-use-addr"><option value="">—</option>' + me.addresses.map(function (a, i) { return '<option value="' + i + '">' + esc(a.line1 + ', ' + a.city + ', ' + a.region) + '</option>'; }).join('') + '</select>';
    h2.insertAdjacentElement('afterend', d); sw(d);
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]'); if (!el) return; var a = el.getAttribute('data-action'), v = el.getAttribute('data-v'); if (a.indexOf('o-') !== 0) return;
    if (a === 'o-pay') payAgain(v);
    else if (a === 'o-auth-mode') { authMode = v; authErr = ''; N.render(); }
    else if (a === 'o-signout') { N.api.setToken(''); me = null; myOrders = null; N.toast('Signed out'); N.render(); }
    else if (a === 'o-addr-save') { var co = N.getCo(); if (!co.line1 || !co.city) { N.toast('Fill in your address at checkout first.', true); return; } var list = (me.addresses || []).concat([{ line1: co.line1, city: co.city, region: co.region }]).slice(-5); saveMe({ addresses: list }); }
    else if (a === 'o-addr-del') { var l2 = (me.addresses || []).slice(); l2.splice(+v, 1); saveMe({ addresses: l2 }); }
  });
  document.addEventListener('change', function (e) {
    var el = e.target.closest('[data-action="o-use-addr"]'); if (!el || el.value === '') return; var a = me.addresses[+el.value], co = N.getCo(); co.line1 = a.line1; co.city = a.city; co.region = a.region; N.render();
  });
  document.addEventListener('submit', function (e) {
    if (e.target.id === 'track-form') { e.preventDefault(); doTrack(e.target); }
    else if (e.target.id === 'auth-form') { e.preventDefault(); doAuth(e.target); }
  });

  N.routes.track = pageTrack; N.routes.account = pageAccount;
  N.afterRender.push(function (r) {
    if (r.path === 'order') decorateOrder(r);
    else if (r.path === 'orders') decorateOrders();
    else if (r.path === 'checkout') decorateCheckoutAccount();
    if (r.path === 'track' && r.arg && !trackRes && !trackErr) { /* prefilled from link; user presses Track */ }
    if (me && JSON.stringify(N.getWish()) !== lastWish) syncWishUp();
    if (r.path !== 'track') { trackRes = null; trackErr = ''; }
    if (r.path === 'account' && N.api.isUp() && !meLoaded) loadMe().then(function () { N.render(); loadOrders(); });
    else if (r.path === 'account' && me && myOrders === null) loadOrders();
  });
  N.beforeOrder.push(function (o) { /* nothing to add; account link happens through the Authorization header */ });

  N.init(function () {
    // apply the last known catalogue before the first render so stock/prices are right straight away
    var c = N.store.get(CK, null); if (c && c.d && Date.now() - c.at < 7 * 864e5) applyCatalog(c.d);
    // online payment is hidden until the API confirms a payment provider is configured
    var online = N.CFG.paymentMethods.filter(function (m) { return m.online; })[0];
    N.CFG.paymentMethods = N.CFG.paymentMethods.filter(function (m) { return !m.online; });
    N.api.onUp(function (info) {
      syncCatalog(); loadMe().then(function () { if (N.route().path === 'account') { N.render(); loadOrders(); } });
      $$('a[href="#/orders"]').forEach(function (a) { if (a.closest('.header-actions') || a.closest('.bottom-nav')) a.setAttribute('href', '#/account'); });
      if (info.payments && online && !N.CFG.paymentMethods.some(function (m) { return m.online; })) {
        N.CFG.paymentMethods.splice(Math.max(0, N.CFG.paymentMethods.length - 1), 0, online);
        if (N.route().path === 'checkout') N.render();
      }
    });
  });
})();
