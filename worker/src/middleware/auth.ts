import type { MiddlewareHandler } from 'hono';
import type { AppEnv, AuthUser, Role } from '../types';
import { verifyJwt } from '../lib/crypto';
import { forbidden, unauthorized } from '../lib/http';

/** Loads the user (if a valid bearer token is present) and attaches it to the context.
 *  Authorisation data (role, seller/store ids) is ALWAYS re-read from D1 — never trusted from the token. */
export const loadUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  c.set('user', null);
  const header = c.req.header('Authorization');
  if (header?.startsWith('Bearer ')) {
    const payload = await verifyJwt(header.slice(7), c.env.JWT_SECRET);
    if (payload) {
      const row = await c.env.DB.prepare(
        `SELECT u.id, u.email, u.full_name, u.status, u.token_version, r.name AS role,
                s.id AS seller_id, st.id AS store_id
         FROM users u
         JOIN roles r ON r.id = u.role_id
         LEFT JOIN sellers s ON s.user_id = u.id
         LEFT JOIN stores st ON st.seller_id = s.id
         WHERE u.id = ?`,
      )
        .bind(payload.sub)
        .first<{ id: number; email: string; full_name: string; status: string; token_version: number; role: Role; seller_id: number | null; store_id: number | null }>();
      if (row && row.status === 'active' && row.token_version === payload.tv) {
        const user: AuthUser = {
          id: row.id,
          email: row.email,
          full_name: row.full_name,
          role: row.role,
          sellerId: row.seller_id ?? undefined,
          storeId: row.store_id ?? undefined,
        };
        c.set('user', user);
      }
    }
  }
  await next();
};

export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!c.get('user')) throw unauthorized();
  await next();
};

export const requireRole = (...roles: Role[]): MiddlewareHandler<AppEnv> => async (c, next) => {
  const user = c.get('user');
  if (!user) throw unauthorized();
  if (!roles.includes(user.role)) throw forbidden();
  await next();
};

/** Seller routes: must be a seller with a store. Verification state is checked where it matters (publishing). */
export const requireSeller: MiddlewareHandler<AppEnv> = async (c, next) => {
  const user = c.get('user');
  if (!user) throw unauthorized();
  if (user.role !== 'seller' || !user.sellerId || !user.storeId) throw forbidden('Seller account required');
  await next();
};
