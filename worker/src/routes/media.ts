import { Hono } from 'hono';
import type { AppEnv } from '../types';
import { HttpError, notFound } from '../lib/http';
import { requireAuth } from '../middleware/auth';
import { rateLimit } from '../middleware/ratelimit';
import { randomToken } from '../lib/crypto';

export const media = new Hono<AppEnv>();

const MAX_BYTES = 5 * 1024 * 1024;

/** Detect the real image type from magic bytes — never trust the client-supplied Content-Type or filename. */
function sniffImage(b: Uint8Array): { ext: string; mime: string } | null {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' };
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { ext: 'png', mime: 'image/png' };
  if (b.length > 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return { ext: 'webp', mime: 'image/webp' };
  return null; // SVG, HTML, scripts, etc. are rejected on purpose (XSS risk)
}

// Upload: any signed-in seller or admin. Files land in R2 under a random key.
media.post('/upload', requireAuth, rateLimit('upload', 40, 600), async (c) => {
  const user = c.get('user')!;
  if (user.role !== 'seller' && user.role !== 'admin') throw new HttpError(403, 'Only sellers and administrators can upload media');
  const form = await c.req.formData();
  const file = form.get('file') as unknown;
  if (!file || typeof file === 'string' || typeof (file as File).arrayBuffer !== 'function') throw new HttpError(400, 'Attach an image in the "file" field');
  const upload = file as File;
  if (upload.size === 0 || upload.size > MAX_BYTES) throw new HttpError(400, 'Images must be between 1 byte and 5 MB');
  const bytes = new Uint8Array(await upload.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) throw new HttpError(400, 'Only JPEG, PNG or WebP images are allowed');
  const key = `u${user.id}/${Date.now().toString(36)}-${randomToken(9)}.${kind.ext}`;
  await c.env.MEDIA.put(key, bytes, { httpMetadata: { contentType: kind.mime, cacheControl: 'public, max-age=31536000, immutable' }, customMetadata: { uploader: String(user.id) } });
  return c.json({ key, url: `${c.env.PUBLIC_MEDIA_BASE}/${key}` }, 201);
});

// Public read of R2 objects (product images, logos).
media.get('/*', async (c) => {
  const key = decodeURIComponent(c.req.path.replace(/^\/api\/media\//, ''));
  if (!key || key.includes('..')) throw notFound();
  const obj = await c.env.MEDIA.get(key);
  if (!obj) throw notFound('Image not found');
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('ETag', obj.httpEtag);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Content-Security-Policy', "default-src 'none'");
  if (!headers.has('Cache-Control')) headers.set('Cache-Control', 'public, max-age=86400');
  return new Response(obj.body, { headers });
});
