/* NDIO core: tiny registry so optional feature modules can plug into app.js without editing it. Loaded first. */
window.NDIO = { inits: [], afterRender: [], afterDrawer: [], beforeOrder: [], afterOrder: [], routes: {}, resolvePromo: null, startOnlinePayment: null, onSubscribe: null,
  init: function (fn) { this.inits.push(fn); } };
