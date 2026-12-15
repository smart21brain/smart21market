export class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
export const bad = (m) => new HttpError(400, m);
export function json(data, status = 200, headers) {
  return new Response(JSON.stringify(data), { status, headers: Object.assign({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }, headers || {}) });
}
export async function readJson(req, max = 400000) {
  const t = await req.text(); if (t.length > max) throw new HttpError(413, 'Request too large');
  try { const j = JSON.parse(t || '{}'); if (j === null || typeof j !== 'object') throw 0; return j; } catch (e) { throw new HttpError(400, 'Invalid JSON'); }
}
export function str(v, max, min = 0) { const s = typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim(); if (s.length > max) throw bad('Text too long'); if (s.length < min) throw bad('Missing required text'); return s; }
export function int(v, min, max, def) { if (v === undefined || v === null || v === '') { if (def !== undefined) return def; throw bad('Missing number'); } const n = Number(v); if (!Number.isInteger(n) || n < min || n > max) throw bad('Number out of range'); return n; }
export const now = () => Date.now();

/* ---- phone numbers (Tanzania-first) ---- */
export function phone9(p) { const d = String(p || '').replace(/\D/g, ''); return d.slice(-9); }
export function validPhone(p) { return /^\+?[0-9 ()-]{7,20}$/.test(String(p || '')) && phone9(p).length >= 7; }
export function e164(p) { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (d.startsWith('0')) d = '255' + d.slice(1); else if (d.length === 9) d = '255' + d; return '+' + d; }

/* ---- crypto: HMAC tokens + PBKDF2 passwords ---- */
const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
function secret(env) { const s = env.SESSION_SECRET || env.ADMIN_PASSWORD; if (!s) throw new HttpError(503, 'Server secret not configured'); return s; }
async function hmacKey(env) { return crypto.subtle.importKey('raw', enc.encode(secret(env)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']); }
export async function signToken(env, payload, ttlSec) {
  const body = b64u(enc.encode(JSON.stringify(Object.assign({}, payload, { exp: Math.floor(Date.now() / 1000) + ttlSec }))));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(env), enc.encode(body)); return body + '.' + b64u(sig);
}
export async function verifyToken(env, token) {
  if (!token || token.indexOf('.') < 0) return null; const [body, sig] = token.split('.');
  try {
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(env), unb64u(sig), enc.encode(body)); if (!ok) return null;
    const p = JSON.parse(new TextDecoder().decode(unb64u(body))); return p.exp > Date.now() / 1000 ? p : null;
  } catch (e) { return null; }
}
export function bearer(req) { const h = req.headers.get('authorization') || ''; return h.startsWith('Bearer ') ? h.slice(7) : ''; }
export function randomHex(n = 16) { return Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join(''); }
export async function hashPassword(pw, saltHex) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(saltHex), iterations: 100000 }, key, 256); return b64u(bits);
}
export function safeEqual(a, b) { a = String(a); b = String(b); let r = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) r |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return r === 0; }

/* ---- rate limiting (stored in D1 so it works across Worker instances) ---- */
export function clientIp(req) { return req.headers.get('cf-connecting-ip') || 'local'; }
export async function rateLimit(env, req, bucket, max, windowSec) {
  const t = Math.floor(Date.now() / 1000), k = bucket + ':' + clientIp(req);
  const row = await env.DB.prepare('INSERT INTO rate(k,n,reset_at) VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN reset_at <= ? THEN 1 ELSE n + 1 END, reset_at = CASE WHEN reset_at <= ? THEN ? ELSE reset_at END RETURNING n')
    .bind(k, t + windowSec, t, t, t + windowSec).first();
  if (row && row.n > max) throw new HttpError(429, 'Too many requests. Please wait a minute.');
}
export const money = (n, cfg) => (cfg ? cfg.currencyLabel : 'TSh') + ' ' + Math.round(n).toLocaleString('en-US');
