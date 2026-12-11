import type { MiddlewareHandler } from 'hono';
import type { AppEnv } from '../types';
import { HttpError } from '../lib/http';

/** Fixed-window rate limiter backed by D1. Keyed by client IP + bucket name.
 *  For very high traffic, swap this for Cloudflare's Rate Limiting rules / a Durable Object. */
export const rateLimit = (bucket: string, limit: number, windowSeconds: number): MiddlewareHandler<AppEnv> => async (c, next) => {
  const ip = c.req.header('CF-Connecting-IP') ?? c.req.header('X-Forwarded-For')?.split(',')[0]?.trim() ?? 'local';
  const windowStart = Math.floor(Date.now() / 1000 / windowSeconds);
  const key = `${bucket}:${ip}`;
  const row = await c.env.DB.prepare(
    `INSERT INTO rate_limits (bucket, window, count) VALUES (?, ?, 1)
     ON CONFLICT(bucket, window) DO UPDATE SET count = count + 1
     RETURNING count`,
  )
    .bind(key, windowStart)
    .first<{ count: number }>();
  if (row && row.count > limit) {
    c.header('Retry-After', String(windowSeconds));
    throw new HttpError(429, 'Too many requests. Please slow down and try again shortly.');
  }
  // opportunistic cleanup of old windows
  if (Math.random() < 0.01) {
    c.executionCtx.waitUntil(c.env.DB.prepare('DELETE FROM rate_limits WHERE window < ?').bind(windowStart - 5).run());
  }
  await next();
};
