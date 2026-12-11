// Browser end-to-end check of the real UI. Needs worker :8787 + vite :5173 and a freshly seeded DB.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require(require.resolve('playwright', { paths: [execSync('npm root -g').toString().trim()] }));
const out = process.argv[2] || '/tmp/claude-0/e2e';
mkdirSync(out, { recursive: true });
const BASE = 'http://127.0.0.1:5173';
let pass = 0, fail = 0;
const check = (n, c, x = '') => { c ? (pass++, console.log('  ok   ', n)) : (fail++, console.log('  FAIL ', n, x)); };
const errors = [];

const browser = await chromium.launch();
async function newPage(opts = { viewport: { width: 1440, height: 900 } }) {
  const ctx = await browser.newContext(opts); const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_TUNNEL|favicon|status of (401|404|403|400|409)/.test(m.text())) errors.push('console: ' + m.text().slice(0, 160)); });
  return { ctx, page };
}
const settle = (p) => p.waitForLoadState('networkidle').then(() => p.waitForTimeout(900));
async function signIn(page, email, pw) {
  await page.getByRole('button', { name: /account/i }).first().click();
  const dlg = page.getByRole('dialog');
  await dlg.getByPlaceholder('Email address').fill(email);
  await dlg.getByPlaceholder('Password').fill(pw);
  await dlg.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForTimeout(1200);
}

// ---------------- customer journey
{
  const { ctx, page } = await newPage();
  await page.goto(BASE + '/'); await settle(page);
  check('home renders hero headline', await page.getByText('DISCOVER THE', { exact: false }).first().isVisible());
  check('home lists real products from D1', (await page.locator('article').count()) >= 8);

  // search returns real DB rows
  await page.getByPlaceholder(/Search products/).first().fill('chronograph'); await page.keyboard.press('Enter'); await settle(page);
  check('search shows matching product', await page.getByRole('link', { name: 'Obsidian Chronograph' }).first().isVisible());

  // guest cart persists across reload
  await page.getByRole('link', { name: 'Obsidian Chronograph' }).first().click(); await settle(page);
  await page.getByRole('button', { name: /Add to Cart/ }).first().click(); await page.waitForTimeout(900);
  await page.reload(); await settle(page);
  await page.getByRole('button', { name: /Open cart/ }).click(); await page.waitForTimeout(600);
  check('guest cart persisted after reload', await page.getByText('Obsidian Chronograph').first().isVisible());
  await page.screenshot({ path: `${out}/cart-drawer.png` });
  await page.keyboard.press('Escape'); await page.locator('button[aria-label="Close cart"]').click().catch(() => {});

  // login merges cart, then checkout
  await signIn(page, 'customer@smart21market.test', 'Customer@12345');
  check('signed in (account menu visible)', await page.getByRole('button', { name: /Demo/ }).first().isVisible());
  await page.goto(BASE + '/cart'); await settle(page);
  await page.getByPlaceholder('Promo code').fill('welcome10'); await page.getByRole('button', { name: 'Apply' }).click(); await page.waitForTimeout(900);
  check('promo code applied in cart', await page.getByText('WELCOME10 applied', { exact: true }).isVisible());
  await page.screenshot({ path: `${out}/cart.png`, fullPage: true });
  await page.getByRole('button', { name: /Proceed to checkout/ }).click(); await settle(page);
  check('checkout step 2 shows saved address prefilled', (await page.locator('#c-l1').inputValue()).length > 3);
  await page.screenshot({ path: `${out}/checkout-1.png`, fullPage: true });
  await page.getByRole('button', { name: /Continue to payment/ }).click();
  check('sandbox warning visible on payment step', await page.getByText('Sandbox mode.').isVisible());
  await page.getByRole('button', { name: /Cash on delivery/ }).click();
  await page.screenshot({ path: `${out}/checkout-2.png`, fullPage: true });
  await page.getByRole('button', { name: /Review order/ }).click();
  await page.getByRole('button', { name: /Place order/ }).click();
  await page.waitForURL(/\/order\/S21-/, { timeout: 15000 }).catch(() => {});
  check('order confirmation page reached', /\/order\/S21-/.test(page.url()), page.url());
  await page.getByText('Payment status: PENDING').waitFor({ timeout: 10000 }).catch(() => {});
  check('payment shown as PENDING (not faked)', await page.getByText('Payment status: PENDING').isVisible());
  await page.screenshot({ path: `${out}/confirmation.png`, fullPage: true });
  await page.getByRole('link', { name: 'Track this order' }).click(); await settle(page);
  check('tracking timeline visible', await page.getByText('Order confirmed').first().isVisible());
  await page.goto(BASE + '/account/orders'); await settle(page);
  check('order appears in My orders', (await page.locator('a[href^="/account/orders/"]').count()) >= 1);
  await ctx.close();
}

// ---------------- seller dashboard
{
  const { ctx, page } = await newPage();
  await page.goto(BASE + '/'); await settle(page);
  await signIn(page, 'seller2@smart21market.test', 'Seller@12345'); await settle(page);
  check('seller lands on dashboard', page.url().endsWith('/seller'), page.url());
  check('seller overview shows real revenue stat', await page.getByText('Revenue').first().isVisible());
  await page.screenshot({ path: `${out}/seller.png`, fullPage: true });
  await page.goto(BASE + '/seller/products'); await settle(page);
  check('seller products table lists own products', (await page.locator('tbody tr').count()) >= 5);
  await page.goto(BASE + '/seller/orders'); await settle(page);
  check('seller sees the new order', await page.getByText(/S21-/).first().isVisible());
  await page.goto(BASE + '/seller/products/new'); await settle(page);
  check('product form renders', await page.getByText('Variants & stock').isVisible());
  await page.goto(BASE + '/admin'); await settle(page);
  check('seller is kept out of /admin', !page.url().includes('/admin') || (await page.getByText('Platform overview').count()) === 0);
  await ctx.close();
}

// ---------------- admin dashboard
{
  const { ctx, page } = await newPage();
  await page.goto(BASE + '/'); await settle(page);
  await signIn(page, 'admin@smart21market.test', 'Admin@12345'); await settle(page);
  check('admin lands on dashboard', page.url().endsWith('/admin'), page.url());
  check('admin overview shows live totals', await page.getByText('Total sales').isVisible());
  await page.screenshot({ path: `${out}/admin.png`, fullPage: true });
  for (const [path, text] of [['sellers', 'Seller management'], ['products', 'Product approval'], ['orders', 'Order management'], ['payments', 'Payment monitoring'], ['discounts', 'Discount management'], ['reports', 'Reports'], ['delivery', 'Delivery fees by location'], ['settings', 'Platform settings']]) {
    await page.goto(`${BASE}/admin/${path}`); await settle(page);
    check(`admin/${path} renders`, await page.getByText(text, { exact: false }).first().isVisible());
  }
  await ctx.close();
}

// ---------------- mobile checkout + shell
{
  const { ctx, page } = await newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(BASE + '/'); await settle(page);
  check('mobile bottom navigation visible', await page.getByRole('navigation', { name: 'Primary' }).isVisible());
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  check('no horizontal scroll on mobile home', !overflow);
  await page.goto(BASE + '/shop'); await settle(page);
  await page.getByRole('button', { name: /Filters/ }).click();
  check('mobile filter drawer opens', await page.getByRole('dialog', { name: 'Filters' }).isVisible());
  await page.screenshot({ path: `${out}/m-filters.png` });
  await ctx.close();
}

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
if (errors.length) console.log('Browser errors:\n' + [...new Set(errors)].join('\n'));
process.exit(fail ? 1 : 0);
