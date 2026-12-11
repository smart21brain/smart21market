import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Store, BadgeCheck, TrendingUp, Wallet, Truck, RotateCcw, Mail } from 'lucide-react';
import { get } from '@/lib/api';
import { Skeleton, Spinner } from '@/components/ui';
import { mediaUrl, errMsg } from '@/lib/api';
import { useApp } from '@/state/AppState';
import { useSeo } from '@/lib/seo';

export function Categories() {
  const [cats, setCats] = useState<any[] | null>(null);
  useSeo({ title: 'Categories — SMART21MARKET', description: 'Browse all product categories.' });
  useEffect(() => { get('/api/catalog/home').then((r) => setCats(r.categories)).catch(() => setCats([])); }, []);
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="mb-6 font-display text-3xl font-bold">All categories</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
        {(cats ?? Array.from({ length: 15 }, () => null)).map((c, i) => c ? (
          <Link key={c.id} to={`/shop?category=${c.slug}`} className="group card-dark relative block aspect-[4/3] overflow-hidden hover:border-teal-400/50 hover:shadow-glow">
            <img src={mediaUrl(c.image_url)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-55 transition duration-500 group-hover:scale-110" /><div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/30 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-3.5"><div className="font-semibold">{c.name}</div><div className="text-xs text-white/50">{c.count} products</div></div></Link>) : <Skeleton key={i} className="aspect-[4/3]" />)}
      </div>
    </div>
  );
}

export function Brands() {
  const [b, setB] = useState<any[] | null>(null);
  useSeo({ title: 'Brands — SMART21MARKET' });
  useEffect(() => { get('/api/catalog/facets').then((r) => setB(r.brands)).catch(() => setB([])); }, []);
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6"><h1 className="mb-6 font-display text-3xl font-bold">Brands</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{(b ?? Array.from({ length: 8 }, () => null)).map((x, i) => x ? <Link key={x.id} to={`/shop?brand=${x.slug}`} className="card-dark group px-4 py-8 text-center hover:border-teal-400/50 hover:shadow-glow"><div className="font-display text-xl font-bold text-white/85 transition group-hover:text-teal-300">{x.name}</div><div className="mt-1 text-xs text-white/40">{x.count} products</div></Link> : <Skeleton key={i} className="h-28" />)}</div></div>
  );
}

export function Sell() {
  const { registerSeller, user, toast } = useApp();
  const nav = useNavigate();
  useSeo({ title: 'Sell on SMART21MARKET', description: 'Open your store and reach customers across East Africa.' });
  const [f, setF] = useState({ full_name: '', email: '', password: '', business_name: '', contact_phone: '', business_description: '' });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: FormEvent) => { e.preventDefault(); setBusy(true); setErr(''); try { await registerSeller({ ...f, business_description: f.business_description || undefined }); toast('Store created! An administrator will verify it before products go live.'); nav('/seller'); } catch (er) { setErr(errMsg(er)); } setBusy(false); };
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-2">
      <div><span className="badge-teal">Become a seller</span><h1 className="mt-3 font-display text-4xl font-extrabold leading-tight">Open your store on <span className="bg-teal-grad bg-clip-text text-transparent">SMART21MARKET</span></h1>
        <p className="mt-4 text-white/60">Reach shoppers across Tanzania and beyond. We handle the storefront, checkout and payments — you manage your products and orders.</p>
        <ul className="mt-8 space-y-4">{([[TrendingUp, 'Your own dashboard', 'Sales, inventory, orders and reports in one place.'], [Wallet, 'Transparent commission', 'See exactly what you earn on every order.'], [BadgeCheck, 'Verified marketplace', 'Stores and products are reviewed before going live.']] as const).map(([I, t, s]) => <li key={t} className="flex gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal-400/10 text-teal-300"><I size={19} /></span><div><div className="font-semibold">{t}</div><div className="text-sm text-white/50">{s}</div></div></li>)}</ul></div>
      {user?.role === 'seller' ? <div className="card-dark grid place-items-center p-8 text-center"><div><Store size={34} className="mx-auto mb-3 text-teal-300" /><p className="font-semibold">You already have a seller account.</p><Link to="/seller" className="btn-teal mt-4">Open dashboard</Link></div></div> :
        <form onSubmit={submit} className="card-dark space-y-3.5 p-5 sm:p-7"><h2 className="font-display text-xl font-bold">Seller registration</h2>
          <div><label className="label">Business name</label><input className="input" required minLength={2} value={f.business_name} onChange={set('business_name')} /></div>
          <div className="grid gap-3.5 sm:grid-cols-2"><div><label className="label">Owner full name</label><input className="input" required minLength={2} value={f.full_name} onChange={set('full_name')} /></div><div><label className="label">Contact phone</label><input className="input" type="tel" required placeholder="+255 7XX XXX XXX" value={f.contact_phone} onChange={set('contact_phone')} /></div></div>
          <div><label className="label">Email (your login)</label><input className="input" type="email" required value={f.email} onChange={set('email')} /></div>
          <div><label className="label">Password</label><input className="input" type="password" required minLength={8} autoComplete="new-password" value={f.password} onChange={set('password')} /></div>
          <div><label className="label">Business description</label><textarea className="input min-h-[80px]" maxLength={1000} value={f.business_description} onChange={set('business_description')} /></div>
          <p className="text-xs text-white/40">You can upload your store logo from the dashboard after registering. Your account starts as “pending verification”.</p>
          {err && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{err}</p>}
          <button disabled={busy} className="btn-teal w-full !py-3">{busy ? <Spinner /> : 'Create my store'}</button></form>}
    </div>
  );
}

const POLICIES: Record<string, { title: string; body: string[] }> = {
  terms: { title: 'Terms of service', body: ['SMART21MARKET is a marketplace connecting customers with independent sellers. By using the site you agree to provide accurate information and to use it lawfully.', 'Sellers are responsible for the accuracy of their listings and for fulfilling orders. Prices are shown in Tanzanian shillings (TSh).', 'This text is a starting template. Have it reviewed by a qualified lawyer before launch.'] },
  privacy: { title: 'Privacy policy', body: ['We collect the information needed to run your account and orders: name, email, phone, delivery addresses and order history. Passwords are stored only as salted hashes.', 'We do not store card numbers or mobile-money PINs; payments are handled by the payment providers.', 'This text is a starting template. Have it reviewed by a qualified lawyer before launch.'] },
  refunds: { title: 'Refund policy', body: ['You can request a refund from your order page once an order is delivered. An administrator reviews each request.', 'Approved refunds are returned through the original payment method or bank transfer.', 'This text is a starting template. Have it reviewed by a qualified lawyer before launch.'] },
};

export function Legal() {
  const { kind = 'terms' } = useParams();
  const p = POLICIES[kind] ?? POLICIES.terms;
  useSeo({ title: `${p.title} — SMART21MARKET` });
  return <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6"><h1 className="font-display text-3xl font-bold">{p.title}</h1><div className="mt-5 space-y-4 leading-relaxed text-white/70">{p.body.map((t, i) => <p key={i}>{t}</p>)}</div></div>;
}

export function Help() {
  useSeo({ title: 'Help centre — SMART21MARKET' });
  const qa = [[Truck, 'delivery', 'How does delivery work?', 'Delivery fees depend on your region and the delivery method you pick at checkout. Orders over a regional threshold ship free with standard delivery. You can follow every step on your order page.'], [Wallet, 'payments', 'Which payments do you accept?', 'M-Pesa, Tigo Pesa, Airtel Money, HaloPesa, bank transfer, cards and cash on delivery. Payments are confirmed on our servers — never in your browser.'], [RotateCcw, 'returns', 'How do returns and refunds work?', 'Once an order is delivered you can request a refund from the order page. We review it and update you by notification.'], [Mail, 'contact', 'How do I contact support?', 'Email support@smart21market.example or call +255 700 000 000.']] as const;
  return <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6"><h1 className="font-display text-3xl font-bold">Help centre</h1><div className="mt-6 space-y-4">{qa.map(([I, id, q, a]) => <section id={id} key={id} className="card-dark flex gap-4 p-5"><I size={22} className="mt-0.5 shrink-0 text-teal-300" /><div><h2 className="font-semibold">{q}</h2><p className="mt-1 text-sm text-white/65">{a}</p></div></section>)}</div></div>;
}

export function NotFound() {
  useSeo({ title: 'Page not found — SMART21MARKET' });
  return <div className="mx-auto max-w-xl px-4 py-28 text-center"><div className="font-display text-7xl font-extrabold text-teal-300">404</div><h1 className="mt-2 font-display text-2xl font-bold">Page not found</h1><p className="mt-2 text-white/55">The page you're looking for doesn't exist.</p><Link to="/" className="btn-teal mt-6">Back to home</Link></div>;
}
