// Smoke test for the backend. Usage: ADMIN_PASSWORD=... node scripts/smoke.mjs http://localhost:8787
const base = process.argv[2] || 'http://localhost:8787', pw = process.env.ADMIN_PASSWORD || 'test-pass-123';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const call = async (method, path, body, tok) => { const r = await fetch(base + path, { method, headers: Object.assign({ 'content-type': 'application/json' }, tok ? { authorization: 'Bearer ' + tok } : {}), body: body ? JSON.stringify(body) : undefined }); let j = null; try { j = await r.json(); } catch (e) { /* not json */ } return { s: r.status, j, r }; };
const oid = () => 'S21-261215-' + Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join('');
const cust = (phone) => ({ name: 'Test Buyer', phone, email: '', line1: 'Plot 1 Test Street', city: 'Dar', region: 'Dar es Salaam', notes: '' });

const cat = await call('GET', '/api/catalog'); ok(cat.s === 200 && cat.j.products.length > 10, 'catalog loads (' + (cat.j && cat.j.products.length) + ' products)');
const p = cat.j.products.find((x) => x.variants[0].stock >= 5 && x.variants.length === 1); const price = (p.sale != null ? p.sale : p.price) + p.variants[0].delta, stock0 = p.variants[0].stock;

// order + stock reservation + server-side prices
const id = oid(); let r = await call('POST', '/api/orders', { id, items: [{ pid: p.id, vi: 0, qty: 2 }], customer: cust('0712345678'), delivery: 'standard', pay: 'cod', promo: 'WELCOME10', clientTotal: 1 });
ok(r.s === 200 && r.j.order.id === id, 'order created'); const o = r.j.order;
ok(o.subtotal === price * 2, 'server recomputed subtotal from catalogue (ignores client price)'); ok(!!r.j.notice, 'client told that total differs');
const st1 = (await call('GET', '/api/catalog')).j.products.find((x) => x.id === p.id).variants[0].stock; ok(st1 === stock0 - 2, 'stock reserved: ' + stock0 + ' -> ' + st1);
r = await call('POST', '/api/orders', { id, items: [{ pid: p.id, vi: 0, qty: 2 }], customer: cust('0712345678'), delivery: 'standard', pay: 'cod' }); ok(r.s === 200, 'resending same order is idempotent');
ok((await call('GET', '/api/catalog')).j.products.find((x) => x.id === p.id).variants[0].stock === stock0 - 2, 'idempotent resend did not take stock twice');
r = await call('POST', '/api/orders', { id: oid(), items: [{ pid: p.id, vi: 0, qty: 50 }], customer: cust('0712345678'), delivery: 'standard', pay: 'cod' }); ok(r.s === 409, 'overselling rejected (409)');
r = await call('POST', '/api/orders', { id: oid(), items: [{ pid: 99999, vi: 0, qty: 1 }], customer: cust('0712345678'), delivery: 'standard', pay: 'cod' }); ok(r.s === 409, 'unknown product rejected');
r = await call('POST', '/api/orders', { id: oid(), items: [{ pid: p.id, vi: 0, qty: 1 }], customer: cust('abc'), delivery: 'standard', pay: 'cod' }); ok(r.s === 400, 'bad phone rejected');
r = await call('POST', '/api/orders', { id: oid(), items: [{ pid: p.id, vi: 0, qty: 1 }], customer: cust('0712345678'), delivery: 'standard', pay: 'online' }); ok(r.s === 400, 'online payment refused when no provider configured');

// tracking
r = await call('GET', '/api/track?id=' + id + '&phone=0712345678'); ok(r.s === 200 && r.j.order.status === 'pending', 'track with right phone');
r = await call('GET', '/api/track?id=' + id + '&phone=0799999999'); ok(r.s === 404, 'track with wrong phone is refused');

// admin
r = await call('POST', '/api/admin/login', { password: 'wrong' }); ok(r.s === 401, 'admin wrong password refused');
r = await call('GET', '/api/admin/orders'); ok(r.s === 401, 'admin API needs login');
const tok = (await call('POST', '/api/admin/login', { password: pw })).j.token; ok(!!tok, 'admin login');
r = await call('GET', '/api/admin/orders', null, tok); ok(r.s === 200 && r.j.orders.some((x) => x.id === id), 'admin sees order');
r = await call('PATCH', '/api/admin/orders/' + id, { status: 'confirmed', note: 'ok' }, tok); ok(r.s === 200 && r.j.order.status === 'confirmed', 'admin confirms order');
r = await call('PATCH', '/api/admin/orders/' + id, { status: 'cancelled' }, tok); ok(r.s === 200, 'admin cancels order');
ok((await call('GET', '/api/catalog')).j.products.find((x) => x.id === p.id).variants[0].stock === stock0, 'cancelling put stock back');
r = await call('PATCH', '/api/admin/orders/' + id, { status: 'shipped' }, tok); ok(r.s === 409, 'cancelled order cannot be reopened');
r = await call('GET', '/api/admin/summary', null, tok); ok(r.s === 200 && typeof r.j.pending === 'number', 'admin summary');

// admin edits a product and adds a new one
r = await call('PUT', '/api/admin/stock', { pid: p.id, vi: 0, qty: 7 }, tok); ok(r.s === 200, 'admin sets stock');
ok((await call('GET', '/api/catalog')).j.products.find((x) => x.id === p.id).variants[0].stock === 7, 'stock edit is live');
r = await call('POST', '/api/admin/products', { name: 'Smoke Test Gadget', price: 100000, sale: 90000, category: cat.j.categories[0].slug, brand: 'Test', desc: 'Test', images: ['images/iphone-17-front.jpg'], variants: [{ color: 'Black', hex: '#000000', stock: 4, delta: 0 }] }, tok); ok(r.s === 200, 'admin adds product'); const np = r.j.product;
ok((await call('GET', '/api/catalog')).j.products.some((x) => x.id === np.id), 'new product appears in shop catalogue');
r = await call('POST', '/api/admin/products', { name: 'Bad', price: 10, category: 'nope', images: ['images/x.jpg'] }, tok); ok(r.s === 400, 'invalid product rejected');
r = await call('POST', '/api/admin/products', { name: 'Bad img', price: 10, category: cat.j.categories[0].slug, images: ['javascript:alert(1)'] }, tok); ok(r.s === 400, 'unsafe image address rejected');
r = await call('DELETE', '/api/admin/products/' + np.id, null, tok); ok(r.s === 200, 'admin hides product'); ok(!(await call('GET', '/api/catalog')).j.products.some((x) => x.id === np.id), 'hidden product leaves the shop');

// reviews, alerts, subscribe, referral
r = await call('POST', '/api/reviews', { pid: p.id, rating: 5, name: 'Amina', title: 'Great', body: 'Works well, fast delivery', photos: [] }); ok(r.s === 200, 'review submitted');
ok((await call('GET', '/api/reviews?pid=' + p.id)).j.reviews.length === 0, 'pending review is hidden');
const rv = (await call('GET', '/api/admin/reviews?status=pending', null, tok)).j.reviews[0]; await call('PATCH', '/api/admin/reviews/' + rv.id, { status: 'approved' }, tok);
ok((await call('GET', '/api/reviews?pid=' + p.id)).j.reviews.length === 1, 'approved review is public');
r = await call('POST', '/api/reviews', { pid: p.id, rating: 5, name: 'X', body: 'hi there friend', photos: ['data:text/html;base64,AAAA'] }); ok(r.s === 400, 'non-image review photo rejected');
r = await call('POST', '/api/alerts', { pid: p.id, kind: 'stock', contact: '0712345678' }); ok(r.s === 200, 'alert saved');
r = await call('POST', '/api/subscribe', { email: 'a@b.co' }); ok(r.s === 200, 'newsletter subscribe');
r = await call('POST', '/api/referral/register', { code: 'REF-ABCDE' }); ok(r.s === 200, 'referral code registered');
const rph = '07' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0'); const rid = oid(); r = await call('POST', '/api/orders', { id: rid, items: [{ pid: p.id, vi: 0, qty: 1 }], customer: cust(rph), delivery: 'pickup', pay: 'cod', promo: 'REF-ABCDE', clientTotal: 0 }); ok(r.s === 200 && r.j.order.discount === 5000, 'referral discount applied (or below minimum)');
r = await call('POST', '/api/orders', { id: oid(), items: [{ pid: p.id, vi: 0, qty: 1 }], customer: cust(rph), delivery: 'pickup', pay: 'cod', promo: 'REF-ABCDE' }); ok(r.s === 200 && r.j.order.discount === 0, 'referral discount cannot be reused by same phone');

// accounts
const ph = '07' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0');
r = await call('POST', '/api/auth/register', { name: 'Neema Test', phone: ph, password: 'secret12' }); ok(r.s === 200 && r.j.token, 'register account'); const ct = r.j.token;
r = await call('POST', '/api/auth/register', { name: 'Neema Test', phone: ph, password: 'secret12' }); ok(r.s === 409, 'duplicate account refused');
r = await call('POST', '/api/auth/login', { phone: ph, password: 'badpass' }); ok(r.s === 401, 'wrong password refused');
r = await call('POST', '/api/auth/login', { phone: ph, password: 'secret12' }); ok(r.s === 200, 'login');
r = await call('PUT', '/api/me', { addresses: [{ line1: 'Mikocheni B', city: 'Dar', region: 'Dar es Salaam' }] }, ct); ok(r.s === 200 && r.j.customer.addresses.length === 1, 'save address');
r = await call('PUT', '/api/me/wishlist', { ids: [1, 2] }, ct); ok(r.s === 200, 'sync wishlist');
const aid = oid(); await call('POST', '/api/orders', { id: aid, items: [{ pid: p.id, vi: 0, qty: 1 }], customer: cust(ph), delivery: 'standard', pay: 'cod' }, ct);
r = await call('GET', '/api/me/orders', null, ct); ok(r.s === 200 && r.j.orders.some((x) => x.id === aid), 'account order history');
r = await call('GET', '/api/me'); ok(r.s === 401, '/me needs sign in');

// SEO
r = await fetch(base + '/p/' + p.slug); const html = await r.text(); ok(r.status === 200 && html.includes('og:title') && html.includes(p.name.replace(/&/g, '&amp;')) && html.includes('application/ld+json'), 'product page has title, share tags and structured data');
r = await fetch(base + '/sitemap.xml'); ok((await r.text()).includes('/p/' + p.slug), 'sitemap lists products');
r = await fetch(base + '/robots.txt'); ok((await r.text()).includes('Disallow: /admin/'), 'robots.txt hides admin');
r = await fetch(base + '/'); ok(r.status === 200 && (await r.text()).includes('NDIO'), 'home page still served');
console.log(fails ? '\n' + fails + ' FAILED' : '\nAll checks passed'); process.exit(fails ? 1 : 0);
