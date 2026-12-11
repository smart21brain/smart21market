import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { api, errMsg, guestCart, post, tokenStore, del, get } from '@/lib/api';
import type { CartData, User } from '@/lib/types';

const EMPTY_CART: CartData = { items: [], count: 0, subtotal: 0, discount: 0, delivery_fee: 0, total: 0, coupon: null };

interface Toast { id: number; kind: 'ok' | 'err'; text: string }

interface Ctx {
  user: User | null;
  authReady: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (data: { full_name: string; email: string; password: string; phone?: string }) => Promise<User>;
  registerSeller: (data: Record<string, unknown>) => Promise<User>;
  logout: () => void;
  cart: CartData;
  cartOpen: boolean;
  setCartOpen: (v: boolean) => void;
  refreshCart: () => Promise<void>;
  addToCart: (variantId: number, qty?: number) => Promise<boolean>;
  setQty: (itemId: number, qty: number) => Promise<void>;
  removeItem: (itemId: number) => Promise<void>;
  applyCoupon: (code: string) => Promise<boolean>;
  removeCoupon: () => Promise<void>;
  wishlist: Set<number>;
  toggleWishlist: (productId: number) => Promise<void>;
  unread: number;
  refreshUnread: () => Promise<void>;
  toast: (text: string, kind?: 'ok' | 'err') => void;
}

const AppCtx = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(AppCtx);

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cart, setCart] = useState<CartData>(EMPTY_CART);
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlist, setWishlist] = useState<Set<number>>(new Set());
  const [unread, setUnread] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((text: string, kind: 'ok' | 'err' = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const applyCartResponse = useCallback((c: CartData) => {
    if (c.guest_token) guestCart.set(c.guest_token);
    setCart(c);
  }, []);

  const refreshCart = useCallback(async () => {
    try { applyCartResponse(await get<CartData>('/api/cart')); } catch { /* keep previous */ }
  }, [applyCartResponse]);

  const refreshWishlist = useCallback(async () => {
    if (!tokenStore.get()) { setWishlist(new Set()); return; }
    try { setWishlist(new Set((await get<{ ids: number[] }>('/api/account/wishlist/ids')).ids)); } catch { /* ignore */ }
  }, []);

  const refreshUnread = useCallback(async () => {
    if (!tokenStore.get()) { setUnread(0); return; }
    try { setUnread((await get<{ unread: number }>('/api/account/notifications')).unread); } catch { /* ignore */ }
  }, []);

  // boot: restore session, load cart + wishlist
  useEffect(() => {
    (async () => {
      if (tokenStore.get()) {
        try { setUser((await get<{ user: User }>('/api/auth/me')).user); } catch { tokenStore.clear(); }
      }
      await Promise.all([refreshCart(), refreshWishlist(), refreshUnread()]);
      setAuthReady(true);
    })();
    const out = () => { setUser(null); setWishlist(new Set()); setUnread(0); refreshCart(); };
    window.addEventListener('s21:signed-out', out);
    return () => window.removeEventListener('s21:signed-out', out);
  }, [refreshCart, refreshWishlist, refreshUnread]);

  const afterAuth = useCallback(async (res: { token: string; user: User }) => {
    tokenStore.set(res.token);
    guestCart.clear(); // server merged the guest cart into the account cart
    setUser(res.user);
    await Promise.all([refreshCart(), refreshWishlist(), refreshUnread()]);
    return res.user;
  }, [refreshCart, refreshWishlist, refreshUnread]);

  const login = useCallback(async (email: string, password: string) => afterAuth(await post('/api/auth/login', { email, password })), [afterAuth]);
  const register = useCallback(async (data: any) => afterAuth(await post('/api/auth/register', data)), [afterAuth]);
  const registerSeller = useCallback(async (data: any) => afterAuth(await post('/api/auth/register-seller', data)), [afterAuth]);

  const logout = useCallback(() => {
    tokenStore.clear();
    guestCart.clear();
    setUser(null); setWishlist(new Set()); setUnread(0); setCart(EMPTY_CART);
  }, []);

  const addToCart = useCallback(async (variantId: number, qty = 1) => {
    try {
      applyCartResponse(await post<CartData>('/api/cart/items', { variant_id: variantId, quantity: qty }));
      return true;
    } catch (e) { toast(errMsg(e), 'err'); return false; }
  }, [applyCartResponse, toast]);

  const setQty = useCallback(async (itemId: number, quantity: number) => {
    try { applyCartResponse(await api<CartData>(`/api/cart/items/${itemId}`, { method: 'PATCH', json: { quantity } })); }
    catch (e) { toast(errMsg(e), 'err'); }
  }, [applyCartResponse, toast]);

  const removeItem = useCallback(async (itemId: number) => {
    try { applyCartResponse(await del<CartData>(`/api/cart/items/${itemId}`)); } catch (e) { toast(errMsg(e), 'err'); }
  }, [applyCartResponse, toast]);

  const applyCoupon = useCallback(async (code: string) => {
    try { applyCartResponse(await post<CartData>('/api/cart/coupon', { code })); toast(`Promo code ${code.toUpperCase()} applied`); return true; }
    catch (e) { toast(errMsg(e), 'err'); return false; }
  }, [applyCartResponse, toast]);

  const removeCoupon = useCallback(async () => {
    try { applyCartResponse(await del<CartData>('/api/cart/coupon')); } catch { /* ignore */ }
  }, [applyCartResponse]);

  const toggleWishlist = useCallback(async (productId: number) => {
    if (!tokenStore.get()) { toast('Sign in to save items to your wishlist', 'err'); window.dispatchEvent(new CustomEvent('s21:need-login')); return; }
    const has = wishlist.has(productId);
    setWishlist((s) => { const n = new Set(s); has ? n.delete(productId) : n.add(productId); return n; }); // optimistic
    try {
      if (has) await del(`/api/account/wishlist/${productId}`); else await post(`/api/account/wishlist/${productId}`);
      toast(has ? 'Removed from wishlist' : 'Added to wishlist');
    } catch (e) { await refreshWishlist(); toast(errMsg(e), 'err'); }
  }, [wishlist, toast, refreshWishlist]);

  const value = useMemo<Ctx>(() => ({
    user, authReady, login, register, registerSeller, logout, cart, cartOpen, setCartOpen, refreshCart, addToCart, setQty, removeItem,
    applyCoupon, removeCoupon, wishlist, toggleWishlist, unread, refreshUnread, toast,
  }), [user, authReady, login, register, registerSeller, logout, cart, cartOpen, refreshCart, addToCart, setQty, removeItem, applyCoupon, removeCoupon, wishlist, toggleWishlist, unread, refreshUnread, toast]);

  return (
    <AppCtx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-2 px-4" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div key={t.id} initial={{ opacity: 0, y: -16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10 }}
              className={`pointer-events-auto flex max-w-sm items-center gap-2.5 rounded-xl border px-4 py-3 text-sm shadow-2xl backdrop-blur-xl ${t.kind === 'ok' ? 'border-teal-400/40 bg-ink-800/90 text-white' : 'border-red-500/40 bg-ink-800/90 text-red-200'}`}>
              {t.kind === 'ok' ? <CheckCircle2 size={18} className="shrink-0 text-teal-400" /> : <AlertCircle size={18} className="shrink-0 text-red-400" />}
              <span>{t.text}</span>
              <button onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} aria-label="Dismiss" className="ml-1 text-white/40 hover:text-white"><X size={14} /></button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </AppCtx.Provider>
  );
}
