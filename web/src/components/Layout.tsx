import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Home, LayoutGrid, Search, ShoppingBag, User as UserIcon, Heart, X, Minus, Plus, Trash2, Tag, Menu, Bell, Store, Shield, LogOut, Facebook, Instagram, Twitter, Youtube, Mail, MapPin, Phone, ArrowRight } from 'lucide-react';
import { useApp } from '@/state/AppState';
import { Logo, Spinner } from './ui';
import { money } from '@/lib/format';
import { mediaUrl, post, errMsg } from '@/lib/api';
import AuthModal from './AuthModal';

const NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/shop', label: 'Shop' },
  { to: '/categories', label: 'Categories' },
  { to: '/flash-deals', label: 'Flash Deals' },
  { to: '/new-arrivals', label: 'New Arrivals' },
  { to: '/brands', label: 'Brands' },
];

function SearchBox({ className = '', onDone }: { className?: string; onDone?: () => void }) {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const submit = (e: FormEvent) => { e.preventDefault(); nav(q.trim() ? `/shop?q=${encodeURIComponent(q.trim())}` : '/shop'); onDone?.(); };
  return (
    <form onSubmit={submit} role="search" className={`glass flex items-center gap-2 rounded-xl px-3.5 py-2 transition focus-within:border-teal-400/60 ${className}`}>
      <Search size={16} className="shrink-0 text-white/50" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products, brands, categories…" aria-label="Search products" className="w-full bg-transparent text-sm text-white outline-none placeholder:text-white/35" />
    </form>
  );
}

function AccountMenu({ onNeedLogin }: { onNeedLogin: () => void }) {
  const { user, logout } = useApp();
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  useEffect(() => { const c = () => setOpen(false); window.addEventListener('click', c); return () => window.removeEventListener('click', c); }, []);
  if (!user) return <button onClick={onNeedLogin} className="glass flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium hover:border-teal-400/50"><UserIcon size={16} /> <span className="hidden xl:inline">Account</span></button>;
  return (
    <div className="relative" onClick={(e) => e.stopPropagation()}>
      <button onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open} className="glass flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium hover:border-teal-400/50">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-teal-grad text-xs font-bold text-ink-950">{user.full_name[0]?.toUpperCase()}</span>
        <span className="hidden max-w-[90px] truncate xl:inline">{user.full_name.split(' ')[0]}</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} role="menu" className="glass-strong absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-2xl p-1.5 shadow-2xl">
            <div className="border-b border-white/10 px-3 py-2.5"><div className="truncate text-sm font-semibold">{user.full_name}</div><div className="truncate text-xs text-white/50">{user.email}</div></div>
            <MenuLink to="/account" icon={<UserIcon size={15} />} onClick={() => setOpen(false)}>My account</MenuLink>
            <MenuLink to="/account/orders" icon={<ShoppingBag size={15} />} onClick={() => setOpen(false)}>My orders</MenuLink>
            {user.role === 'seller' && <MenuLink to="/seller" icon={<Store size={15} />} onClick={() => setOpen(false)}>Seller dashboard</MenuLink>}
            {user.role === 'admin' && <MenuLink to="/admin" icon={<Shield size={15} />} onClick={() => setOpen(false)}>Admin dashboard</MenuLink>}
            <button role="menuitem" onClick={() => { logout(); setOpen(false); nav('/'); }} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-red-300 hover:bg-red-500/10"><LogOut size={15} /> Sign out</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
const MenuLink = ({ to, icon, children, onClick }: { to: string; icon: React.ReactNode; children: React.ReactNode; onClick: () => void }) => (
  <Link to={to} role="menuitem" onClick={onClick} className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-white/85 hover:bg-white/10">{icon}{children}</Link>
);

function CartDrawer() {
  const { cart, cartOpen, setCartOpen, setQty, removeItem, user } = useApp();
  const nav = useNavigate();
  useEffect(() => { document.body.style.overflow = cartOpen ? 'hidden' : ''; return () => { document.body.style.overflow = ''; }; }, [cartOpen]);
  const go = (to: string) => { setCartOpen(false); nav(to); };
  return (
    <AnimatePresence>
      {cartOpen && (
        <>
          <motion.div key="bd" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setCartOpen(false)} className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm" />
          <motion.aside key="dr" role="dialog" aria-label="Shopping cart" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="glass-strong fixed inset-y-0 right-0 z-[85] flex w-full max-w-md flex-col shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 p-5">
              <h2 className="font-display text-lg font-bold">Your cart <span className="text-sm font-normal text-white/50">({cart.count})</span></h2>
              <button onClick={() => setCartOpen(false)} aria-label="Close cart" className="rounded-lg p-1.5 text-white/60 hover:bg-white/10"><X size={20} /></button>
            </div>
            {cart.items.length === 0 ? (
              <div className="grid flex-1 place-items-center p-8 text-center">
                <div><div className="mx-auto mb-4 grid h-20 w-20 place-items-center rounded-3xl bg-teal-400/10 text-teal-300"><ShoppingBag size={34} /></div>
                  <p className="font-display text-lg font-semibold">Your cart is empty</p><p className="mt-1 text-sm text-white/50">Discover something extraordinary.</p>
                  <button onClick={() => go('/shop')} className="btn-teal mt-5">Explore products</button></div>
              </div>
            ) : (
              <>
                <ul className="flex-1 space-y-3 overflow-y-auto p-5">
                  <AnimatePresence initial={false}>
                    {cart.items.map((l) => (
                      <motion.li layout key={l.item_id} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 60, height: 0, marginBottom: 0 }} className="card-dark flex gap-3 p-2.5">
                        <Link to={`/product/${l.slug}`} onClick={() => setCartOpen(false)} className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-black">{l.image_url && <img src={mediaUrl(l.image_url)} alt={l.name} className="h-full w-full object-cover" />}</Link>
                        <div className="min-w-0 flex-1">
                          <div className="flex justify-between gap-2"><Link to={`/product/${l.slug}`} onClick={() => setCartOpen(false)} className="line-clamp-2 text-sm font-semibold hover:text-teal-200">{l.name}</Link>
                            <button onClick={() => removeItem(l.item_id)} aria-label={`Remove ${l.name}`} className="text-white/40 hover:text-red-400"><Trash2 size={15} /></button></div>
                          {(l.color || l.size) && <div className="mt-0.5 text-xs text-white/50">{[l.color, l.size].filter(Boolean).join(' · ')}</div>}
                          <div className="mt-2 flex items-center justify-between">
                            <div className="glass flex items-center rounded-lg">
                              <button onClick={() => l.quantity > 1 ? setQty(l.item_id, l.quantity - 1) : removeItem(l.item_id)} aria-label="Decrease quantity" className="p-1.5 hover:text-teal-300"><Minus size={13} /></button>
                              <span className="w-7 text-center text-sm tabular-nums">{l.quantity}</span>
                              <button onClick={() => setQty(l.item_id, l.quantity + 1)} disabled={l.quantity >= l.stock} aria-label="Increase quantity" className="p-1.5 hover:text-teal-300 disabled:opacity-30"><Plus size={13} /></button>
                            </div>
                            <span className="font-display text-sm font-bold">{money(l.line_total)}</span>
                          </div>
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
                <div className="space-y-2 border-t border-white/10 p-5">
                  <Row label="Subtotal" value={money(cart.subtotal)} />
                  {cart.discount > 0 && <Row label={`Discount (${cart.coupon?.code})`} value={`- ${money(cart.discount)}`} accent />}
                  <p className="text-xs text-white/45">Delivery calculated at checkout.</p>
                  <button onClick={() => go(user ? '/checkout' : '/cart')} className="btn-teal mt-2 w-full !py-3">Checkout · {money(cart.subtotal - cart.discount)}</button>
                  <button onClick={() => go('/cart')} className="btn-ghost w-full">View full cart</button>
                </div>
              </>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
export const Row = ({ label, value, accent, bold }: { label: string; value: string; accent?: boolean; bold?: boolean }) => (
  <div className={`flex justify-between text-sm ${bold ? 'font-display text-lg font-bold' : ''} ${accent ? 'text-teal-300' : bold ? 'text-white' : 'text-white/70'}`}><span>{label}</span><span>{value}</span></div>
);

function Footer() {
  const { toast } = useApp();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const subscribe = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true);
    try { const r = await post<{ message: string }>('/api/newsletter', { email }); toast(r.message); setEmail(''); } catch (err) { toast(errMsg(err), 'err'); }
    setBusy(false);
  };
  const col = (title: string, links: [string, string][]) => (
    <div><h3 className="mb-4 text-xs font-semibold uppercase tracking-widest text-white/50">{title}</h3>
      <ul className="space-y-2.5 text-sm">{links.map(([l, to]) => <li key={l}><Link to={to} className="text-white/75 transition hover:text-teal-300">{l}</Link></li>)}</ul></div>
  );
  return (
    <footer className="mt-20 border-t border-white/10 bg-ink-950/70 pb-24 md:pb-0">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <section className="glass mb-12 flex flex-col items-start justify-between gap-5 rounded-3xl p-6 md:flex-row md:items-center md:p-8" aria-labelledby="nl">
          <div><h2 id="nl" className="font-display text-xl font-bold md:text-2xl">Join the future of shopping</h2><p className="mt-1 text-sm text-white/55">Exclusive deals and new arrivals, straight to your inbox.</p></div>
          <form onSubmit={subscribe} className="flex w-full gap-2 md:max-w-md">
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email address" aria-label="Email address" className="input" />
            <button disabled={busy} className="btn-teal shrink-0">{busy ? <Spinner /> : 'Subscribe'}</button>
          </form>
        </section>
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Logo />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/55">SMART21MARKET is a premium multi-vendor marketplace. Starting in Tanzania, expanding across East Africa and, one day, the world.</p>
            <div className="mt-5 space-y-2 text-sm text-white/65">
              <div className="flex items-center gap-2"><MapPin size={15} className="text-teal-400" /> Dar es Salaam, Tanzania</div>
              <div className="flex items-center gap-2"><Mail size={15} className="text-teal-400" /> support@smart21market.example</div>
              <div className="flex items-center gap-2"><Phone size={15} className="text-teal-400" /> +255 700 000 000</div>
            </div>
            <div className="mt-5 flex gap-2">{[Facebook, Instagram, Twitter, Youtube].map((I, i) => <a key={i} href="#" onClick={(e) => e.preventDefault()} aria-label={['Facebook', 'Instagram', 'X', 'YouTube'][i]} className="glass grid h-9 w-9 place-items-center rounded-full text-white/70 transition hover:border-teal-400/60 hover:text-teal-300"><I size={16} /></a>)}</div>
          </div>
          {col('Shop', [['All products', '/shop'], ['Categories', '/categories'], ['Flash deals', '/flash-deals'], ['New arrivals', '/new-arrivals'], ['Brands', '/brands']])}
          {col('Support', [['Help centre', '/help'], ['Track my order', '/account/orders'], ['Delivery information', '/help#delivery'], ['Returns & refunds', '/help#returns']])}
          {col('Company', [['Sell on SMART21MARKET', '/sell'], ['Terms of service', '/legal/terms'], ['Privacy policy', '/legal/privacy'], ['Refund policy', '/legal/refunds']])}
        </div>
        <div className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-white/10 pt-6 text-xs text-white/40 sm:flex-row">
          <span>© {new Date().getFullYear()} SMART21MARKET. All rights reserved.</span><span>THE FUTURE OF SHOPPING.</span>
        </div>
      </div>
    </footer>
  );
}

function BottomNav({ onAccount }: { onAccount: () => void }) {
  const { cart, user, setCartOpen } = useApp();
  const nav = useNavigate();
  const item = 'flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-medium transition';
  const active = ({ isActive }: { isActive: boolean }) => `${item} ${isActive ? 'text-teal-300' : 'text-white/55'}`;
  return (
    <nav aria-label="Primary" className="glass-strong safe-bottom fixed inset-x-0 bottom-0 z-[60] flex border-t border-white/10 md:hidden">
      <NavLink to="/" end className={active}><Home size={21} />Home</NavLink>
      <NavLink to="/categories" className={active}><LayoutGrid size={21} />Categories</NavLink>
      <NavLink to="/shop" className={active}><Search size={21} />Search</NavLink>
      <button onClick={() => setCartOpen(true)} className={`${item} relative text-white/55`} aria-label={`Cart, ${cart.count} items`}>
        <ShoppingBag size={21} />Cart{cart.count > 0 && <span className="absolute right-[22%] top-1 grid h-4 min-w-4 place-items-center rounded-full bg-teal-grad px-1 text-[9px] font-bold text-ink-950">{cart.count}</span>}
      </button>
      <button onClick={() => (user ? nav('/account') : onAccount())} className={`${item} text-white/55`}><UserIcon size={21} />Account</button>
    </nav>
  );
}

export default function Layout() {
  const { cart, wishlist, setCartOpen, unread, user } = useApp();
  const [authOpen, setAuthOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [mSearch, setMSearch] = useState(false);
  const { pathname } = useLocation();
  const nav = useNavigate();

  useEffect(() => { window.scrollTo({ top: 0 }); setMenu(false); setMSearch(false); }, [pathname]);
  useEffect(() => { const h = () => setAuthOpen(true); window.addEventListener('s21:need-login', h); return () => window.removeEventListener('s21:need-login', h); }, []);

  const iconBtn = 'glass relative grid h-10 w-10 place-items-center rounded-xl transition hover:border-teal-400/50 hover:text-teal-300';
  const badge = (n: number) => n > 0 && <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-teal-grad px-1 text-[10px] font-bold text-ink-950 shadow-glow">{n}</span>;

  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[300] focus:rounded-lg focus:bg-teal-400 focus:px-3 focus:py-2 focus:text-ink-950">Skip to content</a>
      <header className="glass-strong sticky top-0 z-50 border-b border-white/[0.07]">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
          <button onClick={() => setMenu(!menu)} aria-label="Menu" aria-expanded={menu} className="rounded-lg p-1.5 text-white/80 md:hidden"><Menu size={22} /></button>
          <Link to="/" aria-label="SMART21MARKET home" className="shrink-0"><Logo size="md" /></Link>
          <nav aria-label="Main" className="ml-4 hidden items-center gap-1 lg:flex">
            {NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `relative rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'text-teal-300' : 'text-white/70 hover:text-white'}`}>
              {({ isActive }) => <>{n.label}{isActive && <motion.span layoutId="navline" className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-teal-grad shadow-glow" />}</>}
            </NavLink>)}
          </nav>
          <SearchBox className="ml-auto hidden max-w-sm flex-1 md:flex" />
          <div className="ml-auto flex items-center gap-2 md:ml-0">
            <button onClick={() => setMSearch(!mSearch)} aria-label="Search" className={`${iconBtn} md:hidden`}><Search size={18} /></button>
            {user && <Link to="/account/notifications" aria-label="Notifications" className={`${iconBtn} hidden sm:grid`}><Bell size={18} />{badge(unread)}</Link>}
            <div className="hidden md:block"><AccountMenu onNeedLogin={() => setAuthOpen(true)} /></div>
            <button onClick={() => (user ? nav('/account/wishlist') : setAuthOpen(true))} aria-label="Wishlist" className={`${iconBtn} hidden sm:grid`}><Heart size={18} />{badge(wishlist.size)}</button>
            <button onClick={() => setCartOpen(true)} aria-label={`Open cart, ${cart.count} items`} className={iconBtn}><ShoppingBag size={18} />{badge(cart.count)}</button>
          </div>
        </div>
        <AnimatePresence>
          {mSearch && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden px-4 pb-3 md:hidden"><SearchBox onDone={() => setMSearch(false)} /></motion.div>}
          {menu && (
            <motion.nav initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-white/10 px-4 lg:hidden" aria-label="Mobile">
              <div className="grid gap-1 py-3">{NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `rounded-lg px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-teal-400/10 text-teal-300' : 'text-white/80'}`}>{n.label}</NavLink>)}
                <NavLink to="/account/wishlist" className="rounded-lg px-3 py-2.5 text-sm font-medium text-white/80">Wishlist {wishlist.size > 0 && `(${wishlist.size})`}</NavLink></div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      <main id="main" className="min-h-[70vh]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}>
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>
      <Footer />
      <BottomNav onAccount={() => setAuthOpen(true)} />
      <CartDrawer />
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
export { ArrowRight, Tag };
