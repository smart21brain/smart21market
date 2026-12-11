// Visual QA: captures key pages (desktop + mobile) and reports console/page errors.
// Usage: node scripts/screenshots.mjs <outDir>   (needs worker :8787 + vite :5173 running)
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium } = require(require.resolve('playwright', { paths: [execSync('npm root -g').toString().trim()] }));
import { mkdirSync } from 'node:fs';

const out = process.argv[2] || '/tmp/shots';
mkdirSync(out, { recursive: true });
const BASE = 'http://127.0.0.1:5173';
const browser = await chromium.launch();
const errors = [];

async function session(name, ctxOpts, steps) {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`[${name}] pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource.*(401|404)/.test(m.text())) errors.push(`[${name}] console: ${m.text().slice(0, 200)}`); });
  await steps(page);
  await ctx.close();
}
const settle = async (page) => { await page.waitForLoadState('networkidle'); await page.waitForTimeout(1100); };
const shot = (page, f, full = false) => page.screenshot({ path: `${out}/${f}.png`, fullPage: full });

await session('desktop', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, async (page) => {
  await page.goto(BASE + '/shop'); await settle(page); await shot(page, 'd-shop');
  await page.goto(BASE + '/'); await settle(page); await shot(page, 'd-home-top'); await shot(page, 'd-home-full', true);
  await page.goto(BASE + '/product/obsidian-chronograph'); await settle(page); await shot(page, 'd-product');
});

await session('mobile', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, async (page) => {
  await page.goto(BASE + '/'); await settle(page); await shot(page, 'm-home');
  await page.goto(BASE + '/shop'); await settle(page); await shot(page, 'm-shop');
  await page.goto(BASE + '/product/obsidian-chronograph'); await settle(page); await shot(page, 'm-product');
});

await browser.close();
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'No console/page errors');
