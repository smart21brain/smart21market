import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { AppEnv } from './types';
import { HttpError } from './lib/http';
import { loadUser } from './middleware/auth';
import { auth } from './routes/auth';
import { catalog } from './routes/catalog';
import { cart } from './routes/cart';
import { orders } from './routes/orders';
import { payments } from './routes/payments';
import { account } from './routes/account';
import { seller } from './routes/seller';
import { admin } from './routes/admin';
import { media } from './routes/media';
import { misc, seo } from './routes/misc';

const app = new Hono<AppEnv>();

// ---- security headers on every response
app.use('*', async (c, next) => {
  await next();
  c.res.headers.set('X-Content-Type-Options', 'nosniff');
  c.res.headers.set('X-Frame-Options', 'DENY');
  c.res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.res.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  if (c.req.path.startsWith('/api/') && !c.req.path.startsWith('/api/media/') && !c.res.headers.has('Cache-Control')) c.res.headers.set('Cache-Control', 'no-store');
});

// ---- CORS: only the configured storefront origin (and localhost in sandbox/dev) may call the API from a browser
app.use('/api/*', cors({
  origin: (origin, c) => {
    const allowed = c.env.ALLOWED_ORIGIN;
    if (origin === allowed) return origin;
    if (c.env.PAYMENT_MODE === 'sandbox' && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) return origin;
    return '';
  },
  allowHeaders: ['Content-Type', 'Authorization', 'X-Cart-Token'],
  allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  maxAge: 600,
}));

app.use('/api/*', loadUser);

app.get('/api/health', async (c) => {
  const row = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM products').first<{ n: number }>();
  return c.json({ ok: true, name: c.env.APP_NAME, payment_mode: c.env.PAYMENT_MODE, products: row?.n ?? 0 });
});

app.route('/api/auth', auth);
app.route('/api/catalog', catalog);
app.route('/api/cart', cart);
app.route('/api/orders', orders);
app.route('/api/payments', payments);
app.route('/api/account', account);
app.route('/api/seller', seller);
app.route('/api/admin', admin);
app.route('/api/media', media);
app.route('/api', misc);
app.route('/', seo);

app.notFound((c) => c.json({ error: 'Not found' }, 404));

app.onError((err, c) => {
  if (err instanceof HttpError) {
    return c.json({ error: err.message, details: err.details }, err.status as 400);
  }
  // never leak internals to clients
  console.error('Unhandled error', err);
  return c.json({ error: 'Something went wrong. Please try again.' }, 500);
});

export default app;
