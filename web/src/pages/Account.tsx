import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, Navigate, useNavigate } from 'react-router-dom';
import { User as UserIcon, Package, Heart, MapPin, History, Bell, ShieldCheck, Store, Shield, LogOut, Trash2, Plus } from 'lucide-react';
import { useApp } from '@/state/AppState';
import { get, post, put, del, errMsg, tokenStore } from '@/lib/api';
import { Empty, Skeleton, Spinner } from '@/components/ui';
import { ProductCard } from '@/components/ProductCard';
import { dateTime, dateFmt, money } from '@/lib/format';
import { useSeo } from '@/lib/seo';
import type { ProductCardData } from '@/lib/types';

const LINKS = [['/account', 'Profile', UserIcon, true], ['/account/orders', 'My orders', Package], ['/account/wishlist', 'Wishlist', Heart], ['/account/addresses', 'Saved addresses', MapPin], ['/account/history', 'Shopping history', History], ['/account/notifications', 'Notifications', Bell], ['/account/security', 'Account security', ShieldCheck]] as const;

export function AccountLayout() {
  const { user, authReady, logout, unread } = useApp();
  const nav = useNavigate();
  useSeo({ title: 'My account — SMART21MARKET' });
  if (!authReady) return <div className="mx-auto max-w-6xl p-8"><Skeleton className="h-96" /></div>;
  if (!user) return <Navigate to="/" replace />;
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-teal-grad text-lg font-bold text-ink-950 shadow-glow">{user.full_name[0]}</span><div><h1 className="font-display text-xl font-bold">{user.full_name}</h1><p className="text-sm text-white/50">{user.email}</p></div></div>
        <div className="flex gap-2">{user.role === 'seller' && <Link to="/seller" className="btn-ghost"><Store size={15} /> Seller dashboard</Link>}{user.role === 'admin' && <Link to="/admin" className="btn-ghost"><Shield size={15} /> Admin</Link>}</div>
      </div>
      <div className="grid gap-6 md:grid-cols-[230px_1fr]">
        <nav aria-label="Account" className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:block md:space-y-1 md:px-0">
          {LINKS.map(([to, label, I, end]) => <NavLink key={to} to={to} end={!!end} className={({ isActive }) => `relative flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${isActive ? 'bg-teal-400/12 text-teal-300 ring-1 ring-teal-400/30' : 'text-white/65 hover:bg-white/5 hover:text-white'}`}><I size={16} />{label}{label === 'Notifications' && unread > 0 && <span className="ml-auto rounded-full bg-teal-400 px-1.5 text-[10px] font-bold text-ink-950">{unread}</span>}</NavLink>)}
          <button onClick={() => { logout(); nav('/'); }} className="flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-red-300 hover:bg-red-500/10 md:w-full"><LogOut size={16} /> Sign out</button>
        </nav>
        <div className="min-w-0"><Outlet /></div>
      </div>
    </div>
  );
}

export function Profile() {
  const { user, toast } = useApp();
  const [name, setName] = useState(user?.full_name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [busy, setBusy] = useState(false);
  const save = async (e: FormEvent) => { e.preventDefault(); setBusy(true); try { await put('/api/account/profile', { full_name: name, phone: phone || null }); toast('Profile updated — changes show after your next sign-in'); } catch (er) { toast(errMsg(er), 'err'); } setBusy(false); };
  return (
    <form onSubmit={save} className="card-dark max-w-xl space-y-4 p-5 sm:p-6"><h2 className="font-display text-lg font-bold">Profile</h2>
      <div><label className="label" htmlFor="pn">Full name</label><input id="pn" className="input" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} /></div>
      <div><label className="label" htmlFor="pe">Email</label><input id="pe" className="input opacity-60" disabled value={user?.email} /></div>
      <div><label className="label" htmlFor="pp">Phone</label><input id="pp" className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+255 7XX XXX XXX" /></div>
      <button disabled={busy} className="btn-teal">{busy ? <Spinner /> : 'Save changes'}</button></form>
  );
}

export function Wishlist() {
  const [items, setItems] = useState<ProductCardData[] | null>(null);
  const { wishlist } = useApp();
  const load = useCallback(() => get<{ items: ProductCardData[] }>('/api/account/wishlist').then((r) => setItems(r.items)).catch(() => setItems([])), []);
  useEffect(() => { load(); }, [load, wishlist.size]);
  if (!items) return <Skeleton className="h-64" />;
  if (!items.length) return <Empty icon={<Heart size={30} />} title="Your wishlist is empty" text="Tap the heart on any product to save it here." action={<Link to="/shop" className="btn-teal">Discover products</Link>} />;
  return <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">{items.map((p: any) => <ProductCard key={p.id} p={{ ...p, brand: p.brand ?? null, image2: p.image2 ?? null, store_name: '', category_slug: '', sold: 0, stock: 0, flash_sale_ends_at: null, created_at: '', is_sample: false }} />)}</div>;
}

export function Addresses() {
  const { toast } = useApp();
  const [list, setList] = useState<any[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ label: 'Home', full_name: '', phone: '', line1: '', line2: '', city: '', region: 'Dar es Salaam', country: 'Tanzania', is_default: false });
  const load = useCallback(() => get('/api/account/addresses').then((r) => setList(r.addresses)).catch(() => setList([])), []);
  useEffect(() => { load(); }, [load]);
  const submit = async (e: FormEvent) => { e.preventDefault(); try { await post('/api/account/addresses', { ...f, line2: f.line2 || undefined }); toast('Address saved'); setAdding(false); load(); } catch (er) { toast(errMsg(er), 'err'); } };
  const remove = async (id: number) => { await del(`/api/account/addresses/${id}`); toast('Address removed'); load(); };
  const makeDefault = async (a: any) => { try { await put(`/api/account/addresses/${a.id}`, { ...a, line2: a.line2 ?? undefined, is_default: true }); load(); } catch (er) { toast(errMsg(er), 'err'); } };
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h2 className="font-display text-lg font-bold">Saved addresses</h2><button onClick={() => setAdding(!adding)} className="btn-ghost !py-2"><Plus size={15} /> {adding ? 'Cancel' : 'Add address'}</button></div>
      {adding && <form onSubmit={submit} className="card-dark grid gap-3 p-5 sm:grid-cols-2">
        {([['label', 'Label'], ['full_name', 'Full name'], ['phone', 'Phone'], ['line1', 'Street address'], ['line2', 'Apartment / landmark'], ['city', 'City'], ['region', 'Region'], ['country', 'Country']] as const).map(([k, l]) => <div key={k}><label className="label">{l}</label><input className="input" required={k !== 'line2'} value={(f as any)[k]} onChange={set(k)} /></div>)}
        <label className="flex items-center gap-2 text-sm text-white/70 sm:col-span-2"><input type="checkbox" className="accent-teal-400" checked={f.is_default} onChange={(e) => setF({ ...f, is_default: e.target.checked })} /> Make default</label><button className="btn-teal sm:col-span-2">Save address</button></form>}
      {!list ? <Skeleton className="h-32" /> : list.length === 0 && !adding ? <Empty icon={<MapPin size={30} />} title="No saved addresses" text="Add one to check out faster." /> :
        <div className="grid gap-3 sm:grid-cols-2">{list.map((a) => <div key={a.id} className="card-dark p-4 text-sm"><div className="mb-1 flex items-center justify-between"><span className="font-semibold">{a.label}</span>{a.is_default ? <span className="badge-teal">Default</span> : <button onClick={() => makeDefault(a)} className="text-xs text-teal-300 hover:underline">Make default</button>}</div><p className="text-white/65">{a.full_name} · {a.phone}<br />{a.line1}{a.line2 ? `, ${a.line2}` : ''}<br />{a.city}, {a.region}, {a.country}</p><button onClick={() => remove(a.id)} className="mt-3 inline-flex items-center gap-1 text-xs text-red-300 hover:underline"><Trash2 size={13} /> Remove</button></div>)}</div>}
    </div>
  );
}

export function HistoryPage() {
  const [items, setItems] = useState<any[] | null>(null);
  useEffect(() => { get('/api/account/history').then((r) => setItems(r.items)).catch(() => setItems([])); }, []);
  if (!items) return <Skeleton className="h-48" />;
  if (!items.length) return <Empty icon={<History size={30} />} title="No shopping history yet" text="Products you buy will appear here so you can buy them again." />;
  return <ul className="space-y-3">{items.map((i) => <li key={i.id}><Link to={`/product/${i.slug}`} className="card-dark flex items-center gap-4 p-3 hover:border-teal-400/40"><div className="h-16 w-16 overflow-hidden rounded-xl bg-black">{i.image && <img src={i.image} alt="" className="h-full w-full object-cover" />}</div><div className="flex-1"><div className="font-semibold">{i.name}</div><div className="text-xs text-white/50">Last bought {dateFmt(i.last_purchased)} · {i.times_bought}×</div></div><span className="text-sm font-semibold">{money(i.unit_price)}</span><span className="btn-ghost !py-1.5 text-xs">Buy again</span></Link></li>)}</ul>;
}

export function Notifications() {
  const { refreshUnread } = useApp();
  const [list, setList] = useState<any[] | null>(null);
  useEffect(() => { get('/api/account/notifications').then(async (r) => { setList(r.notifications); if (r.unread) { await post('/api/account/notifications/read'); refreshUnread(); } }).catch(() => setList([])); }, [refreshUnread]);
  if (!list) return <Skeleton className="h-48" />;
  if (!list.length) return <Empty icon={<Bell size={30} />} title="You're all caught up" text="Order and payment updates appear here." />;
  return <ul className="space-y-2.5">{list.map((n) => { const body = <><div className="flex items-start justify-between gap-3"><span className="font-semibold">{n.title}</span><span className="shrink-0 text-xs text-white/40">{dateTime(n.created_at)}</span></div>{n.body && <p className="mt-0.5 text-sm text-white/60">{n.body}</p>}</>; return <li key={n.id} className={`card-dark p-4 ${n.is_read ? '' : 'border-teal-400/40'}`}>{n.link ? <Link to={n.link}>{body}</Link> : body}</li>; })}</ul>;
}

export function Security() {
  const { toast, logout } = useApp();
  const nav = useNavigate();
  const [cur, setCur] = useState(''); const [nw, setNw] = useState(''); const [busy, setBusy] = useState(false);
  const change = async (e: FormEvent) => { e.preventDefault(); setBusy(true); try { const r = await put<{ token: string }>('/api/account/password', { current_password: cur, new_password: nw }); tokenStore.set(r.token); toast('Password changed. Other devices were signed out.'); setCur(''); setNw(''); } catch (er) { toast(errMsg(er), 'err'); } setBusy(false); };
  const all = async () => { await post('/api/account/logout-all'); logout(); nav('/'); toast('Signed out of all devices'); };
  return (
    <div className="max-w-xl space-y-5">
      <form onSubmit={change} className="card-dark space-y-4 p-5 sm:p-6"><h2 className="font-display text-lg font-bold">Change password</h2>
        <div><label className="label" htmlFor="cp">Current password</label><input id="cp" type="password" autoComplete="current-password" required className="input" value={cur} onChange={(e) => setCur(e.target.value)} /></div>
        <div><label className="label" htmlFor="np">New password</label><input id="np" type="password" autoComplete="new-password" required minLength={8} className="input" value={nw} onChange={(e) => setNw(e.target.value)} /><p className="mt-1 text-xs text-white/40">At least 8 characters with a letter and a number.</p></div>
        <button disabled={busy} className="btn-teal">{busy ? <Spinner /> : 'Update password'}</button></form>
      <div className="card-dark p-5 sm:p-6"><h2 className="font-display text-lg font-bold">Sessions</h2><p className="mt-1 text-sm text-white/55">Sign out everywhere, including this device.</p><button onClick={all} className="btn-danger mt-3">Sign out of all devices</button></div>
    </div>
  );
}
