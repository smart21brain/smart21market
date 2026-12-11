// Thin fetch wrapper. All business data lives in D1 behind the Worker API.
// Only two opaque session tokens are kept in the browser: the sign-in token and the guest-cart token.

const BASE: string = (import.meta.env.VITE_API_BASE as string | undefined) ?? '';
const TOKEN_KEY = 's21_token';
const CART_KEY = 's21_cart';

const safe = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
  del: (k: string) => { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

export const tokenStore = {
  get: () => safe.get(TOKEN_KEY),
  set: (t: string) => safe.set(TOKEN_KEY, t),
  clear: () => safe.del(TOKEN_KEY),
};
export const guestCart = {
  get: () => safe.get(CART_KEY),
  set: (t: string) => safe.set(CART_KEY, t),
  clear: () => safe.del(CART_KEY),
};

export class ApiError extends Error {
  constructor(public status: number, message: string, public details?: { field: string; message: string }[]) {
    super(message);
  }
}

type Opts = { method?: string; json?: unknown; form?: FormData; signal?: AbortSignal };

export async function api<T = any>(path: string, opts: Opts = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  const cart = guestCart.get();
  if (cart) headers['X-Cart-Token'] = cart;
  let body: BodyInit | undefined;
  if (opts.json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(opts.json); }
  if (opts.form) body = opts.form;
  let res: Response;
  try {
    res = await fetch(BASE + path, { method: opts.method ?? (body ? 'POST' : 'GET'), headers, body, signal: opts.signal });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }
  let data: any = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) {
    if (res.status === 401 && token && !path.startsWith('/api/auth/login')) {
      tokenStore.clear();
      window.dispatchEvent(new Event('s21:signed-out'));
    }
    throw new ApiError(res.status, data?.error ?? `Request failed (${res.status})`, data?.details);
  }
  return data as T;
}

export const get = <T = any>(path: string, signal?: AbortSignal) => api<T>(path, { signal });
export const post = <T = any>(path: string, json?: unknown) => api<T>(path, { method: 'POST', json: json ?? {} });
export const put = <T = any>(path: string, json?: unknown) => api<T>(path, { method: 'PUT', json: json ?? {} });
export const patch = <T = any>(path: string, json?: unknown) => api<T>(path, { method: 'PATCH', json: json ?? {} });
export const del = <T = any>(path: string) => api<T>(path, { method: 'DELETE' });

export const errMsg = (e: unknown) => (e instanceof ApiError ? (e.details?.[0] ? `${e.details[0].message}` : e.message) : 'Something went wrong');

export const mediaUrl = (u: string | null | undefined) => (!u ? '' : u.startsWith('/api/') ? BASE + u : u);
