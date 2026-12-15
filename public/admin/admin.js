/* NDIO admin panel. Plain JS. All text is inserted with textContent (never innerHTML) so customer input cannot inject code. */
(function () {
  'use strict';
  var app = document.getElementById('app'), token = '', tab = 'dashboard', cache = {};
  try { token = sessionStorage.getItem('ndio_admin') || ''; } catch (e) { /* ignore */ }
  var money = function (n) { return 'TSh ' + Math.round(n || 0).toLocaleString('en-US'); };
  var when = function (t) { return new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };

  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { var v = attrs[k]; if (v == null || v === false) return; if (k === 'class') el.className = v; else if (k === 'on') Object.keys(v).forEach(function (ev) { el.addEventListener(ev, v[ev]); }); else if (k === 'value') el.value = v; else el.setAttribute(k, v === true ? '' : v); });
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, c) { if (c == null || c === false) return; if (Array.isArray(c)) c.forEach(function (x) { add(el, x); }); else el.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c))); }
  function toast(msg) { var t = h('div', { class: 'toast' }, msg); document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2600); }
  function api(method, path, body, raw) {
    var headers = { Authorization: 'Bearer ' + token }; if (body !== undefined && !raw) headers['Content-Type'] = 'application/json';
    if (raw) headers['Content-Type'] = raw;
    return fetch('/api/admin' + path, { method: method, headers: headers, body: raw ? body : body !== undefined ? JSON.stringify(body) : undefined }).then(function (r) {
      if (r.status === 401 && path !== '/login') { token = ''; try { sessionStorage.removeItem('ndio_admin'); } catch (e) { /* ignore */ } draw(); throw new Error('Signed out'); }
      var ct = r.headers.get('content-type') || ''; if (ct.indexOf('json') < 0) return r;
      return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'Error ' + r.status); return j; });
    });
  }
  function download(path, name) { api('GET', path).then(function (r) { return r.blob(); }).then(function (b) { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); URL.revokeObjectURL(a.href); }).catch(function (e) { toast(e.message); }); }
  function fail(e) { toast(e.message || 'Something went wrong'); }

  function draw() {
    app.textContent = '';
    if (!token) return login();
    var tabs = [['dashboard', 'Dashboard'], ['orders', 'Orders'], ['products', 'Products'], ['reviews', 'Reviews'], ['alerts', 'Alerts'], ['people', 'Customers']];
    app.appendChild(h('div', { class: 'top' }, h('b', null, 'NDIO'), tabs.map(function (t) { return h('button', { class: t[0] === tab ? 'on' : '', on: { click: function () { tab = t[0]; draw(); } } }, t[1]); }), h('span', { class: 'sp' }), h('a', { href: '/', class: 'btn' }, 'View shop'), h('button', { on: { click: function () { token = ''; try { sessionStorage.removeItem('ndio_admin'); } catch (e) { /* ignore */ } draw(); } } }, 'Sign out')));
    var main = h('main'); app.appendChild(main);
    ({ dashboard: dashboard, orders: orders, products: products, reviews: reviews, alerts: alerts, people: people })[tab](main);
  }

  function login() {
    var err = h('p', { class: 'err' }), pw = h('input', { type: 'password', autocomplete: 'current-password', 'aria-label': 'Password' });
    var f = h('form', { class: 'login card', on: { submit: function (e) { e.preventDefault(); api('POST', '/login', { password: pw.value }).then(function (j) { token = j.token; try { sessionStorage.setItem('ndio_admin', token); } catch (x) { /* ignore */ } draw(); }).catch(function (x) { err.textContent = x.message; }); } } }, h('h2', null, 'NDIO admin'), h('label', null, 'Password'), pw, err, h('button', { class: 'btn pri', style: 'width:100%;margin-top:8px' }, 'Sign in'));
    app.appendChild(f); pw.focus();
  }

  function dashboard(main) {
    main.appendChild(h('p', { class: 'mute' }, 'Loading…'));
    api('GET', '/summary').then(function (s) {
      main.textContent = '';
      var stat = function (n, l) { return h('div', { class: 'card stat' }, h('b', null, n), h('span', null, l)); };
      main.appendChild(h('div', { class: 'grid g4' }, stat(s.pending, 'Orders to confirm'), stat(s.today.n + ' · ' + money(s.today.s), 'Last 24 hours'), stat(s.week.n + ' · ' + money(s.week.s), 'Last 7 days'), stat(s.pendingReviews, 'Reviews to approve'), stat(s.openAlerts, 'Open alerts'), stat(s.customers, 'Customers'), stat(s.subscribers, 'Subscribers')));
      main.appendChild(h('div', { class: 'card' }, h('h3', null, 'Low stock (3 or fewer)'), s.low.length ? h('table', null, s.low.map(function (l) { return h('tr', null, h('td', null, l.name), h('td', { class: 'mute' }, l.variant), h('td', null, h('span', { class: 'pill ' + (l.stock ? 'pending' : 'cancelled') }, l.stock + ' left'))); })) : h('p', { class: 'mute' }, 'Everything is well stocked.')));
    }).catch(fail);
  }

  var STATUS = ['pending', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled'];
  function orders(main) {
    var st = cache.ostatus || '', q = cache.oq || '', list = h('div');
    main.appendChild(h('div', { class: 'row card' },
      h('select', { class: 'grow', on: { change: function (e) { cache.ostatus = e.target.value; draw(); } } }, h('option', { value: '' }, 'All statuses'), STATUS.map(function (s) { return h('option', { value: s, selected: s === st }, s); })),
      h('input', { class: 'grow', placeholder: 'Search order, name or phone', value: q, on: { keydown: function (e) { if (e.key === 'Enter') { cache.oq = e.target.value; draw(); } } } }),
      h('button', { class: 'btn', on: { click: function () { download('/export/orders.csv', 'orders.csv'); } } }, 'Export CSV'))); main.appendChild(list);
    api('GET', '/orders?status=' + encodeURIComponent(st) + '&q=' + encodeURIComponent(q)).then(function (j) {
      list.appendChild(h('div', { class: 'card scroll' }, j.orders.length ? h('table', null, h('tr', null, ['Order', 'When', 'Customer', 'Total', 'Status', 'Payment'].map(function (x) { return h('th', null, x); })), j.orders.map(function (o) {
        return h('tr', { class: 'click', on: { click: function () { orderDetail(o.id); } } }, h('td', null, o.id), h('td', { class: 'mute' }, when(o.createdAt)), h('td', null, o.customer.name, h('div', { class: 'mute' }, o.customer.phone)), h('td', null, money(o.total)), h('td', null, h('span', { class: 'pill ' + o.status }, o.status)), h('td', null, h('span', { class: 'pill ' + o.payStatus }, o.payStatus), ' ', h('span', { class: 'mute' }, o.payMethod)));
      })) : h('p', { class: 'mute' }, 'No orders found.')));
    }).catch(fail);
  }
  function orderDetail(id) {
    api('GET', '/orders/' + id).then(function (j) {
      var o = j.order, c = o.customer, note = h('input', { placeholder: 'Message shown in the order history (optional)' }), adm = h('textarea', { rows: 2, placeholder: 'Private note' }, o.adminNote || '');
      var wa = 'https://wa.me/' + String(c.phone).replace(/\D/g, '') + '?text=' + encodeURIComponent('Hello ' + c.name + ', about your order ' + o.id + ': ');
      var push = function (patch) { api('PATCH', '/orders/' + id, patch).then(function () { toast('Saved'); orderDetail(id); }).catch(fail); };
      var panel = h('div', { class: 'card' }, h('div', { class: 'row' }, h('h2', { class: 'grow' }, o.id), h('button', { class: 'btn', on: { click: function () { draw(); } } }, '← Back')),
        h('p', null, h('span', { class: 'pill ' + o.status }, o.status), ' ', h('span', { class: 'pill ' + o.payStatus }, o.payStatus), ' ', h('span', { class: 'mute' }, o.payMethod + ' · ' + when(o.createdAt))),
        h('div', { class: 'grid g2' }, h('div', null, h('label', null, 'Customer'), c.name, h('br'), c.phone, c.email ? h('div', null, c.email) : null, h('div', null, [c.line1, c.city, c.region].join(', ')), c.notes ? h('div', { class: 'mute' }, 'Note: ' + c.notes) : null, h('div', { class: 'mute' }, o.delivery || ''), o.pickup ? h('div', null, 'Pickup: ' + o.pickup) : null, h('p', null, h('a', { href: wa, target: '_blank', rel: 'noopener' }, 'Message on WhatsApp'))),
          h('div', null, h('label', null, 'Items'), o.items.map(function (i) { return h('div', null, i.name + (i.variant ? ' (' + i.variant + ')' : '') + ' × ' + i.qty + ' — ' + money(i.total)); }), h('div', { class: 'mute' }, 'Subtotal ' + money(o.subtotal) + (o.discount ? ' · discount ' + money(o.discount) + (o.promo ? ' (' + o.promo + ')' : '') : '') + ' · delivery ' + money(o.fee)), h('b', null, 'Total ' + money(o.total)), o.ref ? h('div', { class: 'mute' }, 'Referral code used: ' + o.ref) : null)),
        h('label', null, 'Update status'), h('div', { class: 'row' }, STATUS.map(function (s) { return h('button', { class: 'btn' + (s === 'cancelled' ? ' bad' : ''), disabled: s === o.status, on: { click: function () { if (s === 'cancelled' && !confirm('Cancel this order and put the items back in stock?')) return; push({ status: s, note: note.value }); } } }, s); })), note,
        h('label', null, 'Payment'), h('div', { class: 'row' }, ['unpaid', 'paid', 'failed', 'refunded'].map(function (s) { return h('button', { class: 'btn', disabled: s === o.payStatus, on: { click: function () { push({ payStatus: s }); } } }, 'Mark ' + s); })),
        h('label', null, 'Private note'), adm, h('button', { class: 'btn', style: 'margin-top:8px', on: { click: function () { push({ adminNote: adm.value }); } } }, 'Save note'),
        h('label', null, 'History'), j.history.slice().reverse().map(function (e) { return h('div', null, h('b', null, e.status), ' ', h('span', { class: 'mute' }, when(e.at) + (e.note ? ' — ' + e.note : ''))); }));
      app.querySelector('main').textContent = ''; app.querySelector('main').appendChild(panel);
    }).catch(fail);
  }

  function products(main) {
    api('GET', '/products').then(function (j) {
      cache.cats = j.categories; var q = h('input', { placeholder: 'Search products', value: cache.pq || '' }), tbody = h('tbody');
      var paint = function () {
        tbody.textContent = ''; var t = (q.value || '').toLowerCase(); cache.pq = q.value;
        j.products.filter(function (p) { return !t || p.name.toLowerCase().indexOf(t) >= 0; }).forEach(function (p) {
          var stock = p.variants.reduce(function (s, v) { return s + v.stock; }, 0);
          tbody.appendChild(h('tr', { class: 'click', on: { click: function () { editProduct(p, j.categories); } } }, h('td', null, h('img', { class: 'thumb', src: '/' + String(p.images[0]).replace(/^\//, ''), alt: '' }), p.name), h('td', null, money(p.sale != null ? p.sale : p.price)), h('td', null, h('span', { class: 'pill ' + (stock ? '' : 'cancelled') }, stock + ' in stock')), h('td', { class: 'mute' }, p.active ? p.source : 'hidden')));
        });
      };
      q.addEventListener('input', paint);
      main.appendChild(h('div', { class: 'row card' }, h('span', { class: 'grow' }, q), h('button', { class: 'btn pri', on: { click: function () { editProduct(null, j.categories); } } }, '+ Add product')));
      main.appendChild(h('div', { class: 'card scroll' }, h('table', null, h('thead', null, h('tr', null, ['Product', 'Price', 'Stock', 'Source'].map(function (x) { return h('th', null, x); }))), tbody))); paint();
    }).catch(fail);
  }
  function editProduct(p, cats) {
    var isNew = !p; p = p || { name: '', price: 0, sale: null, category: cats[0].slug, brand: '', desc: '', images: [], variants: [{ color: '', hex: '#888888', size: '', delta: 0, stock: 0 }], specs: {}, flashDays: 0, active: true };
    var f = {}; var inp = function (k, v, type) { f[k] = h('input', { type: type || 'text', value: v == null ? '' : v }); return f[k]; };
    var vrows = h('div'), imgs = h('textarea', { rows: 3 }, (p.images || []).join('\n')), specs = h('textarea', { rows: 4 }, Object.keys(p.specs || {}).map(function (k) { return k + ': ' + p.specs[k]; }).join('\n')), desc = h('textarea', { rows: 4 }, p.desc || '');
    var cat = h('select', null, cats.map(function (c) { return h('option', { value: c.slug, selected: c.slug === p.category }, c.name); }));
    function vrow(v) { var r = h('div', { class: 'vrow' }, h('input', { placeholder: 'Colour', value: v.color || '' }), h('input', { placeholder: 'Size', value: v.size || '' }), h('input', { type: 'color', value: v.hex || '#888888', 'aria-label': 'Colour swatch' }), h('input', { type: 'number', placeholder: 'Price +/-', value: v.delta || 0 }), h('input', { type: 'number', min: 0, placeholder: 'Stock', value: v.stock || 0 }), h('button', { class: 'btn bad', type: 'button', on: { click: function () { r.remove(); } } }, '✕')); vrows.appendChild(r); }
    (p.variants || []).forEach(vrow);
    var upload = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', on: { change: function (e) { var file = e.target.files[0]; if (!file) return; api('POST', '/upload', file, file.type).then(function (r) { imgs.value = (imgs.value ? imgs.value + '\n' : '') + r.url; toast('Uploaded'); }).catch(fail); } } });
    var err = h('p', { class: 'err' });
    var save = function () {
      var specObj = {}; specs.value.split('\n').forEach(function (l) { var i = l.indexOf(':'); if (i > 0) specObj[l.slice(0, i).trim()] = l.slice(i + 1).trim(); });
      var body = { name: f.name.value, brand: f.brand.value, category: cat.value, price: Number(f.price.value), sale: f.sale.value === '' ? null : Number(f.sale.value), flashDays: Number(f.flash.value || 0), desc: desc.value, images: imgs.value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean), specs: specObj,
        variants: Array.prototype.map.call(vrows.children, function (r) { var i = r.querySelectorAll('input'); return { color: i[0].value.trim() || null, size: i[1].value.trim() || null, hex: i[2].value, delta: Number(i[3].value || 0), stock: Number(i[4].value || 0) }; }) };
      (isNew ? api('POST', '/products', body) : api('PUT', '/products/' + p.id, body)).then(function () { toast('Saved'); draw(); }).catch(function (e) { err.textContent = e.message; });
    };
    var m = app.querySelector('main'); m.textContent = '';
    m.appendChild(h('div', { class: 'card' }, h('div', { class: 'row' }, h('h2', { class: 'grow' }, isNew ? 'New product' : 'Edit product'), h('button', { class: 'btn', on: { click: function () { draw(); } } }, '← Back')),
      h('label', null, 'Name'), inp('name', p.name), h('div', { class: 'grid g2' }, h('div', null, h('label', null, 'Category'), cat), h('div', null, h('label', null, 'Brand'), inp('brand', p.brand)), h('div', null, h('label', null, 'Price (TSh)'), inp('price', p.price, 'number')), h('div', null, h('label', null, 'Sale price (optional)'), inp('sale', p.sale, 'number')), h('div', null, h('label', null, 'Flash sale days (0 = none)'), inp('flash', p.flashDays, 'number'))),
      h('label', null, 'Description'), desc, h('label', null, 'Images (one address per line, e.g. images/phone.jpg)'), imgs, h('div', { class: 'mute' }, 'Upload a photo (needs R2): '), upload,
      h('label', null, 'Specifications (Name: value, one per line)'), specs, h('label', null, 'Options & stock — colour, size, swatch, price difference, stock'), vrows, h('button', { class: 'btn', type: 'button', on: { click: function () { vrow({ stock: 0, delta: 0, hex: '#888888' }); } } }, '+ Add option'), err,
      h('div', { class: 'row', style: 'margin-top:14px' }, h('button', { class: 'btn pri', on: { click: save } }, 'Save product'),
        !isNew && p.active ? h('button', { class: 'btn bad', on: { click: function () { if (confirm('Hide this product from the shop?')) api('DELETE', '/products/' + p.id).then(function () { toast('Hidden'); draw(); }).catch(fail); } } }, 'Hide from shop') : null,
        !isNew && !p.active ? h('button', { class: 'btn', on: { click: function () { api('POST', '/products/' + p.id + '?restore=1', {}).then(function () { toast('Restored'); draw(); }).catch(fail); } } }, 'Show in shop') : null)));
  }

  function reviews(main) {
    var st = cache.rstatus || 'pending';
    main.appendChild(h('div', { class: 'row card' }, ['pending', 'approved', 'rejected'].map(function (s) { return h('button', { class: 'btn' + (s === st ? ' pri' : ''), on: { click: function () { cache.rstatus = s; draw(); } } }, s); })));
    api('GET', '/reviews?status=' + st).then(function (j) {
      if (!j.reviews.length) main.appendChild(h('p', { class: 'mute' }, 'Nothing here.'));
      j.reviews.forEach(function (r) {
        var set = function (s) { api('PATCH', '/reviews/' + r.id, { status: s }).then(function () { draw(); }).catch(fail); };
        main.appendChild(h('div', { class: 'card' }, h('div', { class: 'row' }, h('b', null, '★'.repeat(r.rating) + ' ' + (r.title || '')), r.verified ? h('span', { class: 'pill' }, 'verified buyer') : null, h('span', { class: 'mute' }, 'Product #' + r.pid + ' · ' + r.name + ' · ' + when(r.createdAt))), h('p', null, r.body),
          r.photos.length ? h('div', null, r.photos.map(function (u) { return /^data:image\/jpeg;base64,/.test(u) ? h('img', { class: 'thumb', src: u, alt: '' }) : null; })) : null,
          h('div', { class: 'row' }, st !== 'approved' ? h('button', { class: 'btn pri', on: { click: function () { set('approved'); } } }, 'Approve') : null, st !== 'rejected' ? h('button', { class: 'btn', on: { click: function () { set('rejected'); } } }, 'Reject') : null, h('button', { class: 'btn bad', on: { click: function () { if (confirm('Delete permanently?')) api('DELETE', '/reviews/' + r.id).then(draw).catch(fail); } } }, 'Delete'))));
      });
    }).catch(fail);
  }
  function alerts(main) {
    api('GET', '/alerts').then(function (j) {
      main.appendChild(h('div', { class: 'card scroll' }, h('h3', null, 'Customers waiting for stock or a price drop'), j.alerts.length ? h('table', null, h('tr', null, ['When', 'Product #', 'Type', 'Contact', 'Status', ''].map(function (x) { return h('th', null, x); })), j.alerts.map(function (a) { return h('tr', null, h('td', { class: 'mute' }, when(a.created_at)), h('td', null, a.pid), h('td', null, a.kind), h('td', null, a.contact), h('td', null, a.notified_at ? 'notified' : 'waiting'), h('td', null, h('button', { class: 'btn bad', on: { click: function () { api('DELETE', '/alerts/' + a.id).then(draw).catch(fail); } } }, '✕'))); })) : h('p', { class: 'mute' }, 'None yet.')));
    }).catch(fail);
  }
  function people(main) {
    Promise.all([api('GET', '/customers'), api('GET', '/subscribers'), api('GET', '/referrals')]).then(function (r) {
      main.appendChild(h('div', { class: 'card scroll' }, h('h3', null, 'Customers (' + r[0].customers.length + ')'), h('table', null, r[0].customers.map(function (c) { return h('tr', null, h('td', null, c.name), h('td', null, c.phone), h('td', { class: 'mute' }, c.email || ''), h('td', null, h('button', { class: 'btn', on: { click: function () { var pw = prompt('New password for ' + c.name + ' (min 6 characters):'); if (pw) api('POST', '/customers/' + c.id + '/reset-password', { password: pw }).then(function () { toast('Password changed'); }).catch(fail); } } }, 'Reset password'))); }))));
      main.appendChild(h('div', { class: 'card' }, h('div', { class: 'row' }, h('h3', { class: 'grow' }, 'Newsletter subscribers (' + r[1].subscribers.length + ')'), h('button', { class: 'btn', on: { click: function () { download('/subscribers?format=csv', 'subscribers.csv'); } } }, 'Download CSV'))));
      main.appendChild(h('div', { class: 'card scroll' }, h('h3', null, 'Referral discounts used'), r[2].uses.length ? h('table', null, r[2].uses.map(function (u) { return h('tr', null, h('td', null, u.code), h('td', null, u.order_id), h('td', null, u.total != null ? money(u.total) : ''), h('td', { class: 'mute' }, u.status || '')); })) : h('p', { class: 'mute' }, 'None yet. Give the referrer their reward when a friend’s order is delivered.')));
    }).catch(fail);
  }

  draw();
})();
