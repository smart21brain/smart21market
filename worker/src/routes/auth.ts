import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../types';
import { body, conflict, emailSchema, passwordSchema, phoneSchema, slugify, unauthorized, HttpError } from '../lib/http';
import { hashPassword, signJwt, verifyPassword } from '../lib/crypto';
import { rateLimit } from '../middleware/ratelimit';
import { requireAuth } from '../middleware/auth';
import { mergeGuestCart } from '../lib/cart';

export const auth = new Hono<AppEnv>();

const DUMMY_HASH = 'pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';

async function sessionFor(c: any, userId: number) {
  const u = await c.env.DB.prepare(
    `SELECT u.id, u.email, u.full_name, u.phone, u.token_version, r.name AS role
     FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?`,
  ).bind(userId).first();
  const token = await signJwt({ sub: u.id, tv: u.token_version }, c.env.JWT_SECRET);
  return { token, user: { id: u.id, email: u.email, full_name: u.full_name, phone: u.phone, role: u.role } };
}

const registerSchema = z.object({
  full_name: z.string().trim().min(2).max(100),
  email: emailSchema,
  phone: phoneSchema.optional(),
  password: passwordSchema,
});

auth.post('/register', rateLimit('register', 10, 3600), async (c) => {
  const data = await body(c, registerSchema);
  const exists = await c.env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(data.email).first();
  if (exists) throw conflict('An account with this email already exists');
  const hash = await hashPassword(data.password);
  const res = await c.env.DB.prepare(
    `INSERT INTO users (email, password_hash, full_name, phone, role_id) VALUES (?, ?, ?, ?, 3)`,
  ).bind(data.email, hash, data.full_name, data.phone ?? null).run();
  const userId = res.meta.last_row_id as number;
  await c.env.DB.prepare(`INSERT INTO notifications (user_id, type, title, body) VALUES (?, 'info', 'Welcome to SMART21MARKET', 'Your account is ready. Start exploring the future of shopping.')`).bind(userId).run();
  await mergeGuestCart(c.env.DB, userId, c.req.header('X-Cart-Token'));
  return c.json(await sessionFor(c, userId), 201);
});

const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) });

auth.post('/login', rateLimit('login', 10, 600), async (c) => {
  const data = await body(c, loginSchema);
  const row = await c.env.DB.prepare('SELECT id, password_hash, status FROM users WHERE email = ?').bind(data.email).first<{ id: number; password_hash: string; status: string }>();
  // Always run a hash comparison so response time does not reveal whether the email exists.
  const ok = await verifyPassword(data.password, row?.password_hash ?? DUMMY_HASH);
  if (!row || !ok) throw unauthorized('Incorrect email or password');
  if (row.status !== 'active') throw new HttpError(403, 'This account has been suspended');
  await mergeGuestCart(c.env.DB, row.id, c.req.header('X-Cart-Token'));
  return c.json(await sessionFor(c, row.id));
});

auth.get('/me', requireAuth, async (c) => {
  const user = c.get('user')!;
  const full = await c.env.DB.prepare('SELECT id, email, full_name, phone, created_at FROM users WHERE id = ?').bind(user.id).first();
  let seller = null;
  if (user.sellerId) {
    seller = await c.env.DB.prepare(
      `SELECT s.id, s.business_name, s.verification_status, st.id AS store_id, st.name AS store_name, st.slug AS store_slug, st.logo_key
       FROM sellers s LEFT JOIN stores st ON st.seller_id = s.id WHERE s.id = ?`,
    ).bind(user.sellerId).first();
  }
  return c.json({ user: { ...full, role: user.role }, seller });
});

// Seller self-registration: creates a seller user + store, pending verification.
const sellerRegisterSchema = z.object({
  full_name: z.string().trim().min(2).max(100),
  email: emailSchema,
  password: passwordSchema,
  business_name: z.string().trim().min(2).max(120),
  contact_phone: phoneSchema,
  contact_email: emailSchema.optional(),
  business_description: z.string().trim().max(1000).optional(),
});

auth.post('/register-seller', rateLimit('register-seller', 5, 3600), async (c) => {
  const data = await body(c, sellerRegisterSchema);
  const exists = await c.env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(data.email).first();
  if (exists) throw conflict('An account with this email already exists');
  const hash = await hashPassword(data.password);
  const userRes = await c.env.DB.prepare(
    `INSERT INTO users (email, password_hash, full_name, phone, role_id) VALUES (?, ?, ?, ?, 2)`,
  ).bind(data.email, hash, data.full_name, data.contact_phone).run();
  const userId = userRes.meta.last_row_id as number;
  const commission = parseFloat(c.env.DEFAULT_COMMISSION_RATE) || 0.1;
  const sellerRes = await c.env.DB.prepare(
    `INSERT INTO sellers (user_id, business_name, owner_name, contact_email, contact_phone, business_description, commission_rate)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).bind(userId, data.business_name, data.full_name, data.contact_email ?? data.email, data.contact_phone, data.business_description ?? null, commission).run();
  const sellerId = sellerRes.meta.last_row_id as number;
  let slug = slugify(data.business_name);
  const clash = await c.env.DB.prepare('SELECT 1 FROM stores WHERE slug = ?').bind(slug).first();
  if (clash) slug = `${slug}-${sellerId}`;
  await c.env.DB.prepare(`INSERT INTO stores (seller_id, name, slug, description) VALUES (?, ?, ?, ?)`).bind(sellerId, data.business_name, slug, data.business_description ?? null).run();
  return c.json(await sessionFor(c, userId), 201);
});
