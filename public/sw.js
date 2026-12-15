/* NDIO service worker: instant repeat visits, works on weak connections, offline fallback.
   Bump VERSION whenever you deploy to make every phone fetch fresh files. */
var VERSION = 'ndio-v4';
var SHELL = ['/', '/index.html', '/css/style.css', '/css/extras.css', '/css/ui.css', '/js/ui.js', '/js/core.js', '/js/api.js', '/js/i18n.js', '/js/features.js', '/js/growth.js', '/js/orders.js', '/js/app.js', '/js/config.js', '/js/products.js', '/manifest.webmanifest', '/favicon-192.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return Promise.all(SHELL.map(function (u) { return c.add(u).catch(function () { /* missing file is not fatal */ }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) { return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (/^\/(api|admin|p)\b/.test(url.pathname) || url.pathname === '/sw.js') return;       // never cache API, admin or share pages
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(function (r) { var cp = r.clone(); caches.open(VERSION).then(function (c) { c.put('/index.html', cp); }); return r; }).catch(function () { return caches.match('/index.html'); }));
    return;
  }
  if (/\/images\//.test(url.pathname)) {                                                   // images: cache first
    e.respondWith(caches.match(req).then(function (hit) { return hit || fetch(req).then(function (r) { if (r.ok) { var cp = r.clone(); caches.open(VERSION).then(function (c) { c.put(req, cp); }); } return r; }); }));
    return;
  }
  e.respondWith(caches.match(req).then(function (hit) {                                    // css/js: stale-while-revalidate
    var net = fetch(req).then(function (r) { if (r.ok) { var cp = r.clone(); caches.open(VERSION).then(function (c) { c.put(req, cp); }); } return r; }).catch(function () { return hit; });
    return hit || net;
  }));
});
