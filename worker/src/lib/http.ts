import type { Context } from 'hono';
import { z, ZodError, type ZodTypeAny } from 'zod';
import type { AppEnv } from '../types';

export class HttpError extends Error {
  constructor(public status: number, message: string, public details?: unknown) {
    super(message);
  }
}

export const bad = (msg: string, details?: unknown) => new HttpError(400, msg, details);
export const unauthorized = (msg = 'Authentication required') => new HttpError(401, msg);
export const forbidden = (msg = 'You do not have permission to do that') => new HttpError(403, msg);
export const notFound = (msg = 'Not found') => new HttpError(404, msg);
export const conflict = (msg: string) => new HttpError(409, msg);

/** Parse + validate a JSON body with zod. Throws 400 with field errors. */
export async function body<T extends ZodTypeAny>(c: Context<AppEnv>, schema: T): Promise<z.infer<T>> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    throw bad('Request body must be valid JSON');
  }
  return parse(schema, raw);
}

export function parse<T extends ZodTypeAny>(schema: T, raw: unknown): z.infer<T> {
  try {
    return schema.parse(raw);
  } catch (e) {
    if (e instanceof ZodError) {
      throw bad('Validation failed', e.issues.map((i) => ({ field: i.path.join('.'), message: i.message })));
    }
    throw e;
  }
}

export const id = (c: Context<AppEnv>, name = 'id'): number => {
  const n = Number(c.req.param(name));
  if (!Number.isInteger(n) || n <= 0) throw bad(`Invalid ${name}`);
  return n;
};

export const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'item';

export const nowIso = () => new Date().toISOString();

export const intParam = (v: string | undefined, def: number, min: number, max: number) => {
  const n = parseInt(v ?? '', 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};

/** LIKE pattern with wildcards escaped. Use with `ESCAPE '\\'`. */
export const likePattern = (s: string) => `%${s.replace(/[\\%_]/g, (m) => '\\' + m)}%`;

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()-]{7,20}$/, 'Enter a valid phone number');
export const emailSchema = z.string().trim().toLowerCase().email().max(254);
export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128)
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');
