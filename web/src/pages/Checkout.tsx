import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Landmark, CreditCard, Smartphone, Banknote, MapPin, Truck, Store as StoreIcon, ShieldAlert, ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { useApp } from '@/state/AppState';
import { api, get, post, errMsg, mediaUrl } from '@/lib/api';
import { CheckoutSteps } from './Cart';
import { Empty, Spinner } from '@/components/ui';
import { Row } from '@/components/Layout';
import { money } from '@/lib/format';
import { useSeo } from '@/lib/seo';

interface Method { id: string; label: string; group: string; needs_phone: boolean; configured: boolean; mode: string }
interface Quote { subtotal: number; discount: number; delivery_fee: number; delivery_eta: string | null; total: number }
interface Addr { id: number; label: string; full_name: string; phone: string; line1: string; line2: string | null; city: string; region: string; country: string; is_default: number }

const METHOD_ICON: Record<string, any> = { mpesa: Smartphone, tigopesa: Smartphone, airtelmoney: Smartphone, halopesa: Smartphone, bank_transfer: Landmark, card: CreditCard, cash_on_delivery: Banknote };
const DELIVERY = [{ code: 'standard', name: 'Standard delivery', icon: Truck }, { code: 'express', name: 'Express delivery', icon: Truck }, { code: 'pickup', name: 'Store pickup (free)', icon: StoreIcon }];

export default function Checkout() {
  const { user, cart, refreshCart, toast, authReady } = useApp();
  const nav = useNavigate();
  useSeo({ title: 'Checkout — SMART21MARKET' });
  const [step, setStep] = useState<2 | 3 | 4>(2);
  const [zones, setZones] = useState<{ region: string; fee: number; free_over: number | null; eta_days: string }[]>([]);
  const [methods, setMethods] = useState<Method[]>([]);
  const [mode, setMode] = useState('sandbox');
  const [saved, setSaved] = useState<Addr[]>([]);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [placing, setPlacing] = useState(false);
  const [err, setErr] = useState('');
  const [f, setF] = useState({ name: user?.full_name ?? '', email: user?.email ?? '', phone: user?.phone ?? '', line1: '', line2: '', city: '', region: 'Dar es Salaam', country: 'Tanzania', notes: '', save: false });
  const [delivery, setDelivery] = useState('standard');
  const [pay, setPay] = useState('');
  const [payPhone, setPayPhone] = useState('');
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  useEffect(() => { if (authReady && !user) nav('/cart', { replace: true }); }, [authReady, user, nav]);
  useEffect(() => { setF((x) => ({ ...x, name: x.name || user?.full_name || '', email: x.email || user?.email || '', phone: x.phone || user?.phone || '' })); }, [user]);
  useEffect(() => {
    if (!user) return;
    get<{ zones: any[] }>('/api/catalog/delivery/zones').then((r) => setZones(r.zones)).catch(() => {});
    get<{ methods: Method[]; mode: string }>('/api/orders/payment-methods').then((r) => { setMethods(r.methods); setMode(r.mode); }).catch(() => {});
    get<{ addresses: Addr[] }>('/api/account/addresses').then((r) => {
      setSaved(r.addresses);
      const d = r.addresses.find((a) => a.is_default) ?? r.addresses[0];
      if (d) useAddress(d);
    }).catch(() => {});
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  const useAddress = (a: Addr) => setF((x) => ({ ...x, name: a.full_name, phone: a.phone, line1: a.line1, line2: a.line2 ?? '', city: a.city, region: a.region, country: a.country }));

  useEffect(() => {
    if (!cart.items.length) return;
    api<Quote>('/api/orders/quote', { method: 'POST', json: { region: f.region, delivery_method: delivery } }).then(setQuote).catch(() => {});
  }, [f.region, delivery, cart.subtotal, cart.discount, cart.items.length]);

  const regionList = useMemo(() => [...new Set([...zones.map((z) => z.region).filter((r) => r !== 'Other regions'), 'Other regions'])], [zones]);
  const method = methods.find((m) => m.id === pay);

  const validShipping = f.name.trim().length >= 2 && /^\S+@\S+\.\S+$/.test(f.email) && /^\+?[0-9 ()-]{7,20}$/.test(f.phone) && f.line1.trim().length >= 3 && f.city.trim().length >= 2;
  const validPay = !!pay && (!method?.needs_phone || /^\+?[0-9 ()-]{7,20}$/.test(payPhone));

  const place = async () => {
    setPlacing(true); setErr('');
    try {
      const r = await post<{ order: { id: number; order_number: string }; payment: { message: string; redirect_url?: string; mode: string; status: string } }>('/api/orders', {
        contact: { name: f.name, email: f.email, phone: f.phone },
        address: { full_name: f.name, phone: f.phone, line1: f.line1, line2: f.line2 || undefined, city: f.city, region: f.region, country: f.country },
        delivery_method: delivery, payment_provider: pay, payer_phone: method?.needs_phone ? payPhone : undefined, notes: f.notes || undefined, save_address: f.save,
      });
      await refreshCart();
      if (r.payment.redirect_url) { window.location.href = r.payment.redirect_url; return; }
      nav(`/order/${r.order.order_number}`, { state: { message: r.payment.message, mode: r.payment.mode }, replace: true });
    } catch (e) { setErr(errMsg(e)); toast(errMsg(e), 'err'); await refreshCart(); }
    setPlacing(false);
  };

  if (!cart.items.length && !placing) return <div className="mx-auto max-w-3xl px-4 py-16"><Empty title="Nothing to check out" text="Your cart is empty." action={<Link to="/shop" className="btn-teal">Browse products</Link>} /></div>;
  const grouped = methods.reduce<Record<string, Method[]>>((a, m) => ((a[m.group] ??= []).push(m), a), {});

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <CheckoutSteps step={step} />
      <h1 className="mb-6 font-display text-2xl font-bold sm:text-3xl">Streamlined checkout</h1>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div>
          {step === 2 && (
            <section className="card-dark space-y-5 p-5 sm:p-6" aria-label="Shipping">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold"><MapPin size={18} className="text-teal-300" /> Customer information & delivery address</h2>
              {saved.length > 0 && <div><div className="label">Saved addresses</div><div className="flex flex-wrap gap-2">{saved.map((a) => <button key={a.id} onClick={() => useAddress(a)} className="chip hover:border-teal-400/60">{a.label} · {a.city}</button>)}</div></div>}
              <div className="grid gap-4 sm:grid-cols-2">
                <div><label className="label" htmlFor="c-name">Full name</label><input id="c-name" className="input" autoComplete="name" value={f.name} onChange={set('name')} /></div>
                <div><label className="label" htmlFor="c-phone">Phone</label><input id="c-phone" className="input" type="tel" autoComplete="tel" placeholder="+255 7XX XXX XXX" value={f.phone} onChange={set('phone')} /></div>
                <div className="sm:col-span-2"><label className="label" htmlFor="c-email">Email</label><input id="c-email" className="input" type="email" autoComplete="email" value={f.email} onChange={set('email')} /></div>
                <div className="sm:col-span-2"><label className="label" htmlFor="c-l1">Street address</label><input id="c-l1" className="input" autoComplete="address-line1" value={f.line1} onChange={set('line1')} /></div>
                <div className="sm:col-span-2"><label className="label" htmlFor="c-l2">Apartment, landmark (optional)</label><input id="c-l2" className="input" autoComplete="address-line2" value={f.line2} onChange={set('line2')} /></div>
                <div><label className="label" htmlFor="c-city">City / town</label><input id="c-city" className="input" autoComplete="address-level2" value={f.city} onChange={set('city')} /></div>
                <div><label className="label" htmlFor="c-region">Region</label><select id="c-region" className="input" value={f.region} onChange={set('region')}>{regionList.map((r) => <option key={r} className="bg-ink-800">{r}</option>)}</select></div>
              </div>
              <div><div className="label">Delivery method</div>
                <div className="grid gap-2.5 sm:grid-cols-3">{DELIVERY.map((d) => <button key={d.code} onClick={() => setDelivery(d.code)} aria-pressed={delivery === d.code} className={`flex items-center gap-2.5 rounded-xl border p-3 text-left text-sm transition ${delivery === d.code ? 'border-teal-400 bg-teal-400/10 shadow-glow' : 'border-white/10 hover:border-white/30'}`}><d.icon size={18} className="text-teal-300" /><span className="font-medium">{d.name}</span></button>)}</div>
                {quote && <p className="mt-2 text-xs text-white/50">{quote.delivery_fee === 0 ? 'Free delivery' : `Delivery ${money(quote.delivery_fee)}`}{quote.delivery_eta ? ` · estimated ${quote.delivery_eta}` : ''}</p>}</div>
              <div><label className="label" htmlFor="c-notes">Order notes (optional)</label><textarea id="c-notes" className="input min-h-[64px]" maxLength={500} value={f.notes} onChange={set('notes')} /></div>
              <label className="flex items-center gap-2 text-sm text-white/70"><input type="checkbox" checked={f.save} onChange={(e) => setF({ ...f, save: e.target.checked })} className="accent-teal-400" /> Save this address for next time</label>
              <div className="flex justify-between"><Link to="/cart" className="btn-ghost"><ArrowLeft size={16} /> Cart</Link><button disabled={!validShipping} onClick={() => setStep(3)} className="btn-teal">Continue to payment <ArrowRight size={16} /></button></div>
              {!validShipping && <p className="text-xs text-white/40">Fill in your name, a valid email and phone, street address and city to continue.</p>}
            </section>)}

          {step === 3 && (
            <section className="card-dark space-y-5 p-5 sm:p-6" aria-label="Payment">
              <h2 className="font-display text-lg font-bold">Payment method</h2>
              {mode !== 'live' && <div className="flex gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3.5 text-sm text-amber-100"><ShieldAlert size={20} className="mt-0.5 shrink-0" /><p><b>Sandbox mode.</b> No real money moves and no payment is simulated as successful. Your order will be saved with payment <b>PENDING</b> until a provider or administrator confirms it.</p></div>}
              {Object.entries(grouped).map(([g, list]) => (
                <div key={g}><div className="label">{g}</div>
                  <div className="grid gap-2.5 sm:grid-cols-2">{list.map((m) => { const I = METHOD_ICON[m.id] ?? CreditCard; return (
                    <button key={m.id} onClick={() => setPay(m.id)} aria-pressed={pay === m.id} className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition ${pay === m.id ? 'border-teal-400 bg-teal-400/10 shadow-glow' : 'border-white/10 hover:border-white/30'}`}>
                      <span className="grid h-10 w-10 place-items-center rounded-lg bg-white/[0.06] text-teal-300"><I size={19} /></span>
                      <span className="flex-1"><span className="block text-sm font-semibold">{m.label}</span><span className="text-[11px] text-white/45">{m.mode === 'live' ? 'Live' : m.mode === 'manual' ? 'Manual confirmation' : 'Sandbox (credentials not set)'}</span></span>
                      {pay === m.id && <Check size={17} className="text-teal-300" />}</button>); })}</div></div>))}
              {method?.needs_phone && <div><label className="label" htmlFor="pp">{method.label} phone number</label><input id="pp" className="input" type="tel" placeholder="+255 7XX XXX XXX" value={payPhone} onChange={(e) => setPayPhone(e.target.value)} /></div>}
              <div className="flex justify-between"><button onClick={() => setStep(2)} className="btn-ghost"><ArrowLeft size={16} /> Shipping</button><button disabled={!validPay} onClick={() => setStep(4)} className="btn-teal">Review order <ArrowRight size={16} /></button></div>
            </section>)}

          {step === 4 && (
            <section className="card-dark space-y-5 p-5 sm:p-6" aria-label="Confirm order">
              <h2 className="font-display text-lg font-bold">Review & confirm</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="glass rounded-xl p-4 text-sm"><div className="label">Deliver to</div><div className="font-semibold">{f.name}</div><div className="text-white/65">{f.line1}{f.line2 ? `, ${f.line2}` : ''}<br />{f.city}, {f.region}<br />{f.phone}</div><button onClick={() => setStep(2)} className="mt-2 text-xs text-teal-300 hover:underline">Edit</button></div>
                <div className="glass rounded-xl p-4 text-sm"><div className="label">Payment & delivery</div><div className="font-semibold">{method?.label}</div><div className="text-white/65">{DELIVERY.find((d) => d.code === delivery)?.name}{quote?.delivery_eta ? ` · ${quote.delivery_eta}` : ''}</div>{method?.needs_phone && <div className="text-white/65">{payPhone}</div>}<button onClick={() => setStep(3)} className="mt-2 text-xs text-teal-300 hover:underline">Edit</button></div>
              </div>
              {mode !== 'live' && <p className="rounded-xl border border-amber-400/25 bg-amber-400/10 p-3 text-xs text-amber-100">Sandbox: your order will be created with payment status PENDING. Nothing is charged.</p>}
              {err && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{err}</p>}
              <div className="flex justify-between"><button onClick={() => setStep(3)} className="btn-ghost"><ArrowLeft size={16} /> Back</button><button disabled={placing} onClick={place} className="btn-teal !px-8 !py-3.5">{placing ? <Spinner /> : `Place order · ${money(quote?.total ?? cart.total)}`}</button></div>
            </section>)}
        </div>

        <aside className="card-dark h-fit space-y-4 p-5 lg:sticky lg:top-24" aria-label="Order summary">
          <h2 className="font-display text-lg font-bold">Order summary</h2>
          <ul className="max-h-60 space-y-3 overflow-y-auto pr-1">{cart.items.map((l) => <li key={l.item_id} className="flex items-center gap-3"><div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-black">{l.image_url && <img src={mediaUrl(l.image_url)} alt="" className="h-full w-full object-cover" />}<span className="absolute -right-0 -top-0 grid h-5 min-w-5 place-items-center rounded-bl-lg bg-teal-grad px-1 text-[10px] font-bold text-ink-950">{l.quantity}</span></div><div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{l.name}</div><div className="text-xs text-white/45">{[l.color, l.size].filter(Boolean).join(' · ')}</div></div><span className="text-sm font-semibold">{money(l.line_total)}</span></li>)}</ul>
          <div className="space-y-2.5 border-t border-white/10 pt-4">
            <Row label="Subtotal" value={money(quote?.subtotal ?? cart.subtotal)} />
            {(quote?.discount ?? cart.discount) > 0 && <Row label={`Discount${cart.coupon ? ` (${cart.coupon.code})` : ''}`} value={`- ${money(quote?.discount ?? cart.discount)}`} accent />}
            <Row label="Delivery" value={quote ? (quote.delivery_fee === 0 ? 'Free' : money(quote.delivery_fee)) : '…'} />
            <div className="border-t border-white/10 pt-3"><Row label="Total" value={money(quote?.total ?? cart.total)} bold /></div>
          </div>
        </aside>
      </div>
    </div>
  );
}
