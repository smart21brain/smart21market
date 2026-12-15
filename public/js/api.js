/* NDIO API client. The shop works without a backend; when the Worker API is present this lights up
   accounts, synced orders, online payment, reviews, alerts, live catalogue and stock. */
(function () {
  'use strict';
  var N = window.NDIO, state = { up: null, info: {} }, healthP = null, upCbs = [];
  function tok() { try { return localStorage.getItem('s21_token') || ''; } catch (e) { return ''; } }
  function setTok(t) { try { if (t) localStorage.setItem('s21_token', t); else localStorage.removeItem('s21_token'); } catch (e) { /* ignore */ } }
  function req(method, path, body) {
    var h = { Accept: 'application/json' }; if (body !== undefined) h['Content-Type'] = 'application/json';
    var t = tok(); if (t) h.Authorization = 'Bearer ' + t;
    return fetch('/api' + path, { method: method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined, credentials: 'same-origin' }).then(function (r) {
      var ct = r.headers.get('content-type') || '';
      if (ct.indexOf('json') < 0) throw new Error('no-api');
      return r.json().then(function (j) { if (!r.ok) { var e = new Error(j.error || ('HTTP ' + r.status)); e.status = r.status; e.data = j; throw e; } return j; });
    });
  }
  var api = {
    get: function (p) { return req('GET', p); }, post: function (p, b) { return req('POST', p, b || {}); }, put: function (p, b) { return req('PUT', p, b || {}); }, del: function (p) { return req('DELETE', p); },
    token: tok, setToken: setTok, info: function () { return state.info; }, isUp: function () { return state.up === true; },
    health: function () {
      if (healthP) return healthP;
      if (location.protocol === 'file:') { state.up = false; return (healthP = Promise.resolve(null)); }
      healthP = req('GET', '/health').then(function (h) { state.up = !!(h && h.ok); state.info = h || {}; return h; }).catch(function () { state.up = false; return null; });
      healthP.then(function (h) { if (h) upCbs.forEach(function (f) { try { f(h); } catch (e) { /* ignore */ } }); });
      return healthP;
    },
    onUp: function (f) { upCbs.push(f); if (state.up) f(state.info); },
  };
  N.api = api;

  /* Orders that could not be sent (offline / API down) are retried on the next visit. */
  var QK = 's21_queue';
  function queue() { return N.store.get(QK, []); }
  api.send = function (path, body) {
    return api.post(path, body).catch(function (e) {
      if (e.status && e.status < 500) throw e;           // validation error: do not retry
      var q = queue(); q.push({ path: path, body: body, t: Date.now() }); N.store.set(QK, q.slice(-30)); throw e;
    });
  };
  function flush() {
    var q = queue(); if (!q.length) return; N.store.set(QK, []);
    q.forEach(function (j) { if (Date.now() - j.t > 7 * 864e5) return; api.send(j.path, j.body).catch(function () { /* requeued by send */ }); });
  }
  N.init(function () { api.health(); api.onUp(flush); });
})();
