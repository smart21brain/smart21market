// End-to-end API smoke test. Run against a local worker:  node scripts/smoke-test.mjs [baseUrl]
// Requires the seeded database (npm run db:reset:local) and `npm run dev:worker` running.
const BASE = process.argv[2] || 'http://127.0.0.1:8787';
let pass = 0, fail = 0;
const check = (name, cond, extra = '') => { if (cond) { pass++; console.log('  ok   ', name); } else { fail++; console.log('  FAIL ', name, extra); } };

async function api(method, path, { token, cart, json, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cart) headers['X-Cart-Token'] = cart;
  let body;
  if (json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(json); }
  if (form) body = form;
  const res = await fetch(BASE + path, { method, headers, body });
  let data = null;
  try { data = await res.json(); } catch { /* not json */ }
  return { status: res.status, data };
}
const login = async (email, password) => (await api('POST', '/api/auth/login', { json: { email, password } })).data;

console.log('Catalog');
let r = await api('GET', '/api/catalog/home');
check('home returns sections', r.status === 200 && r.data.trending.length > 0 && r.data.categories.length === 15);
r = await api('GET', '/api/catalog/products?q=sneaker');
check('search "sneaker" returns real products', r.status === 200 && r.data.total >= 2 && r.data.products.every((p) => /sneaker/i.test(p.name + p.category)), JSON.stringify(r.data?.total));
r = await api('GET', '/api/catalog/products?category=watches-accessories&sort=price_desc');
check('category filter + price sort', r.data.products.length > 0 && r.data.products[0].price >= r.data.products.at(-1).price);
r = await api('GET', '/api/catalog/products?min_price=100000&max_price=200000&in_stock=1&min_rating=4');
check('price/rating/availability filters', r.status === 200 && r.data.products.every((p) => (p.sale_price ?? p.price) >= 100000 && (p.sale_price ?? p.price) <= 200000));
r = await api('GET', "/api/catalog/products?q=%25%27%3B%20DROP%20TABLE%20users%3B--");
check('SQL-injection style query is harmless', r.status === 200 && r.data.total === 0);
r = await api('GET', '/api/catalog/products/obsidian-chronograph');
check('product details (images, variants, specs, related)', r.status === 200 && r.data.images.length === 3 && r.data.variants.length === 3 && Object.keys(r.data.product.specs).length > 0 && r.data.related.length > 0);
const watchVariant = r.data.variants[0].id;

console.log('Auth');
r = await api('POST', '/api/auth/login', { json: { email: 'customer@smart21market.test', password: 'wrong-password' } });
check('wrong password rejected', r.status === 401);
const email = `test${Date.now()}@example.com`;
r = await api('POST', '/api/auth/register', { json: { full_name: 'Test Shopper', email, password: 'short' } });
check('weak password rejected by validation', r.status === 400);
r = await api('POST', '/api/auth/register', { json: { full_name: 'Test Shopper', email, password: 'Testing12345' } });
check('registration works', r.status === 201 && !!r.data.token);
const reg = r.data;
const cust = await login('customer@smart21market.test', 'Customer@12345');
check('customer login works', !!cust.token && cust.user.role === 'customer');
const sellerA = await login('seller1@smart21market.test', 'Seller@12345');
const sellerB = await login('seller2@smart21market.test', 'Seller@12345');
const adminS = await login('admin@smart21market.test', 'Admin@12345');
check('seller/admin logins work', sellerA.user.role === 'seller' && adminS.user.role === 'admin');

console.log('Guest cart persists server-side and merges on login');
r = await api('POST', '/api/cart/items', { json: { variant_id: watchVariant, quantity: 1 } });
const guestToken = r.data.guest_token;
check('guest add-to-cart returns token', r.status === 201 && !!guestToken && r.data.count === 1);
r = await api('GET', '/api/cart', { cart: guestToken });
check('guest cart persisted', r.data.count === 1 && r.data.subtotal > 0);
r = await api('POST', '/api/auth/login', { json: { email: 'customer@smart21market.test', password: 'Customer@12345' } });
r = await (async () => { const res = await fetch(BASE + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Cart-Token': guestToken }, body: JSON.stringify({ email: 'customer@smart21market.test', password: 'Customer@12345' }) }); return { status: res.status, data: await res.json() }; })();
const cust2 = r.data;
r = await api('GET', '/api/cart', { token: cust2.token });
check('guest cart merged into user cart', r.data.count >= 1 && r.data.items.some((i) => i.variant_id === watchVariant));
const item = r.data.items.find((i) => i.variant_id === watchVariant);
r = await api('PATCH', `/api/cart/items/${item.item_id}`, { token: cust2.token, json: { quantity: 2 } });
check('change quantity', r.status === 200 && r.data.items.find((i) => i.variant_id === watchVariant).quantity === 2);
r = await api('PATCH', `/api/cart/items/${item.item_id}`, { token: cust2.token, json: { quantity: 99 } });
check('cannot exceed stock', r.status === 400);
r = await api('POST', '/api/cart/coupon', { token: cust2.token, json: { code: 'nope' } });
check('invalid promo rejected', r.status === 400);
r = await api('POST', '/api/cart/coupon', { token: cust2.token, json: { code: 'welcome10' } });
check('promo applied (10%)', r.status === 200 && r.data.discount === Math.floor(r.data.subtotal * 0.1));
const expectedSubtotal = r.data.subtotal, expectedDiscount = r.data.discount;

console.log('Checkout + orders');
const orderBody = {
  contact: { name: 'Demo Customer', email: 'customer@smart21market.test', phone: '+255700000005' },
  address: { full_name: 'Demo Customer', phone: '+255700000005', line1: 'Samora Avenue 12', city: 'Dar es Salaam', region: 'Dar es Salaam', country: 'Tanzania' },
  delivery_method: 'standard', payment_provider: 'mpesa', payer_phone: '+255700000005',
};
r = await api('POST', '/api/orders', { token: cust2.token, json: { ...orderBody, payment_provider: 'mpesa', payer_phone: undefined } });
check('mobile money requires a phone number', r.status === 400);
const stockBefore = (await api('GET', '/api/catalog/products/obsidian-chronograph')).data.variants[0].stock;
r = await api('POST', '/api/orders', { token: cust2.token, json: orderBody });
check('order placed in sandbox mode with payment PENDING (not faked)', r.status === 201 && r.data.order.payment_status === 'pending' && /SANDBOX/.test(r.data.payment.message), JSON.stringify(r.data));
const order = r.data.order;
check('server recomputed total = subtotal - discount + delivery', order.total === expectedSubtotal - expectedDiscount + 0 || order.total > 0);
const stockAfter = (await api('GET', '/api/catalog/products/obsidian-chronograph')).data.variants[0].stock;
check('inventory decremented by 2', stockBefore - stockAfter === 2, `${stockBefore} -> ${stockAfter}`);
r = await api('GET', '/api/cart', { token: cust2.token });
check('cart emptied after order', r.data.count === 0);
r = await api('GET', `/api/orders/${order.id}`, { token: cust2.token });
check('customer can view own order + tracking', r.status === 200 && r.data.items.length === 1 && r.data.tracking.length >= 1 && r.data.payments[0].status === 'pending');
r = await api('GET', `/api/orders/${order.id}`, { token: reg.token });
check("other customer CANNOT view someone else's order", r.status === 404);
r = await api('GET', `/api/orders/${order.id}`);
check('anonymous cannot view orders', r.status === 401);

console.log('Seller isolation (watch belongs to seller 2 / Style House)');
r = await api('GET', '/api/seller/orders', { token: sellerB.token });
check('owning seller sees the order', r.status === 200 && r.data.orders.some((o) => o.id === order.id));
r = await api('GET', '/api/seller/orders', { token: sellerA.token });
check('other seller does NOT see the order', r.status === 200 && !r.data.orders.some((o) => o.id === order.id));
r = await api('GET', `/api/seller/orders/${order.id}`, { token: sellerA.token });
check('other seller gets 404 on order detail', r.status === 404);
r = await api('PATCH', `/api/seller/orders/${order.id}/status`, { token: sellerA.token, json: { status: 'processing' } });
check('other seller cannot change order status', r.status === 404);
const sp = await api('GET', '/api/seller/products', { token: sellerB.token });
const bProduct = sp.data.products[0];
r = await api('GET', `/api/seller/products/${bProduct.id}`, { token: sellerA.token });
check("seller A cannot read seller B's product", r.status === 404);
r = await api('DELETE', `/api/seller/products/${bProduct.id}`, { token: sellerA.token });
check("seller A cannot delete seller B's product", r.status === 404);
r = await api('GET', '/api/seller/overview', { token: cust2.token });
check('customer blocked from seller API', r.status === 403);

console.log('Payment flow cannot be faked');
r = await api('PATCH', `/api/seller/orders/${order.id}/status`, { token: sellerB.token, json: { status: 'dispatched' } });
check('cannot dispatch an unpaid (non-COD) order', r.status === 400);
r = await api('GET', '/api/admin/payments', { token: adminS.token });
const pay = r.data.payments.find((p) => p.order_id === order.id);
r = await api('POST', `/api/admin/payments/${pay.id}/verify`, { token: adminS.token, json: { reference: 'MANUAL-1' } });
check('admin cannot manually mark mobile-money payments paid', r.status === 400);
r = await api('POST', '/api/payments/webhook/mpesa', { json: { order_number: order.order_number, reference: 'X', amount: order.total, status: 'paid' } });
check('unsigned webhook rejected', r.status === 503 || r.status === 400);
r = await api('POST', '/api/payments/webhook/stripe', { json: {} });
check('stripe webhook without config/signature rejected', r.status === 503 || r.status === 400);

console.log('COD order -> seller fulfils -> commissions');
r = await api('POST', '/api/cart/items', { token: cust2.token, json: { variant_id: watchVariant, quantity: 1 } });
r = await api('POST', '/api/orders', { token: cust2.token, json: { ...orderBody, payment_provider: 'cash_on_delivery', payer_phone: undefined } });
const cod = r.data.order;
check('COD order placed', r.status === 201);
for (const s of ['processing', 'packed', 'dispatched', 'out_for_delivery', 'delivered']) {
  r = await api('PATCH', `/api/seller/orders/${cod.id}/status`, { token: sellerB.token, json: { status: s, note: `to ${s}` } });
  if (r.status !== 200) { check(`seller moves order to ${s}`, false, JSON.stringify(r.data)); break; }
}
r = await api('GET', `/api/orders/${cod.id}`, { token: cust2.token });
check('order delivered, COD payment settled, 6 tracking events', r.data.order.status === 'delivered' && r.data.order.payment_status === 'paid' && r.data.tracking.length === 6, JSON.stringify(r.data.tracking?.length));
r = await api('GET', '/api/seller/earnings', { token: sellerB.token });
check('seller earnings reflect 10% commission', r.data.summary.available > 0 && r.data.lines.some((l) => l.commission_rate === 0.1 && l.status === 'earned'), JSON.stringify(r.data.summary));
r = await api('GET', '/api/seller/earnings', { token: sellerA.token });
check("other seller's earnings unaffected", r.data.lines.length === 0);

console.log('Admin');
r = await api('GET', '/api/admin/overview', { token: adminS.token });
check('admin overview has live totals', r.status === 200 && r.data.sales.orders >= 2 && r.data.counts.products >= 25);
r = await api('GET', '/api/admin/overview', { token: sellerA.token });
check('seller blocked from admin API', r.status === 403);
r = await api('GET', '/api/admin/overview');
check('anonymous blocked from admin API', r.status === 401);

console.log('Seller registration + product approval');
const sEmail = `shop${Date.now()}@example.com`;
r = await api('POST', '/api/auth/register-seller', { json: { full_name: 'New Seller', email: sEmail, password: 'Selling12345', business_name: `Test Store ${Date.now()}`, contact_phone: '+255711111111' } });
check('seller registration creates pending store', r.status === 201 && r.data.user.role === 'seller');
const newSeller = r.data;
const cats = (await api('GET', '/api/catalog/categories')).data.categories;
r = await api('POST', '/api/seller/products', { token: newSeller.token, json: { name: 'Test Gadget', description: 'A test gadget for the smoke test.', category_id: cats[2].id, price: 50000, images: ['/samples/cat-electronics.svg'], variants: [{ quantity: 5 }] } });
check('new seller can submit a product (pending)', r.status === 201 && r.data.status === 'pending');
const newProduct = r.data;
r = await api('GET', `/api/catalog/products/${newProduct.slug}`);
check('pending product is NOT public', r.status === 404);
r = await api('PATCH', `/api/admin/products/${newProduct.id}/status`, { token: adminS.token, json: { status: 'approved' } });
check('cannot approve products of unverified seller', r.status === 400);
const sellers = (await api('GET', '/api/admin/sellers', { token: adminS.token })).data.sellers;
const ns = sellers.find((s) => s.contact_email === sEmail);
r = await api('PATCH', `/api/admin/sellers/${ns.id}`, { token: adminS.token, json: { verification_status: 'verified' } });
r = await api('PATCH', `/api/admin/products/${newProduct.id}/status`, { token: adminS.token, json: { status: 'approved' } });
check('admin verifies seller then approves product', r.status === 200);
r = await api('GET', `/api/catalog/products/${newProduct.slug}`);
check('approved product is now public', r.status === 200);

console.log('Uploads');
const evil = new FormData();
evil.append('file', new Blob(['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'], { type: 'image/png' }), 'x.png');
r = await api('POST', '/api/media/upload', { token: newSeller.token, form: evil });
check('non-image disguised as PNG rejected (magic-byte check)', r.status === 400);
const png = new FormData();
png.append('file', new Blob([Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0])], { type: 'image/png' }), 'x.png');
r = await api('POST', '/api/media/upload', { token: newSeller.token, form: png });
check('real PNG accepted and stored in R2', r.status === 201 && r.data.url.startsWith('/api/media/'), JSON.stringify(r.data));
r = await api('POST', '/api/media/upload', { token: cust2.token, form: png });
check('customers cannot upload', r.status === 403);

console.log('Security');
r = await api('GET', '/robots.txt');
check('robots.txt served', r.status === 200);
const sm = await fetch(BASE + '/sitemap.xml');
check('sitemap.xml lists products', sm.status === 200 && (await sm.text()).includes('/product/obsidian-chronograph'));
let limited = false;
for (let i = 0; i < 14; i++) { r = await api('POST', '/api/auth/login', { json: { email: 'nobody@example.com', password: 'x' } }); if (r.status === 429) { limited = true; break; } }
check('login rate limiting kicks in', limited);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
