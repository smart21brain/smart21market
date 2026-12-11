import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, Trash2, Tag, ShoppingBag, X, ArrowRight } from 'lucide-react';
import { useApp } from '@/state/AppState';
import { Empty, Spinner } from '@/components/ui';
import { Row } from '@/components/Layout';
import { money } from '@/lib/format';
import { mediaUrl } from '@/lib/api';
import { useSeo } from '@/lib/seo';

export function CheckoutSteps({ step }: { step: 1 | 2 | 3 | 4 }) {
  const steps = ['Cart', 'Shipping', 'Payment', 'Confirm'];
  return (
    <ol className="mb-8 flex items-center justify-between gap-1 sm:gap-3" aria-label="Checkout progress">
      {steps.map((s, i) => { const n = i + 1; const on = n === step, done = n < step; return (
        <li key={s} className="flex flex-1 items-center gap-2 last:flex-none" aria-current={on ? 'step' : undefined}>
          <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border text-xs font-bold transition ${on ? 'border-teal-400 bg-teal-grad text-ink-950 shadow-glow' : done ? 'border-teal-400/60 bg-teal-400/20 text-teal-200' : 'border-white/15 text-white/40'}`}>{done ? '✓' : n}</span>
          <span className={`hidden text-xs sm:block ${on ? 'font-semibold text-white' : 'text-white/45'}`}><span className="block text-[10px] uppercase tracking-widest text-white/35">Step {n}</span>{s}</span>
          {n < 4 && <span className={`mx-1 h-px flex-1 ${done ? 'bg-teal-400/60' : 'bg-white/10'}`} />}
        </li>); })}
    </ol>
  );
}

export default function Cart() {
  const { cart, setQty, removeItem, applyCoupon, removeCoupon, user } = useApp();
  const nav = useNavigate();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  useSeo({ title: 'Shopping cart — SMART21MARKET' });

  const apply = async () => { if (!code.trim()) return; setBusy(true); if (await applyCoupon(code.trim())) setCode(''); setBusy(false); };
  const checkout = () => { if (!user) window.dispatchEvent(new CustomEvent('s21:need-login')); else nav('/checkout'); };

  if (cart.items.length === 0) return <div className="mx-auto max-w-3xl px-4 py-16"><Empty icon={<ShoppingBag size={30} />} title="Your cart is empty" text="Looks like you haven't added anything yet." action={<Link to="/shop" className="btn-teal">Start shopping</Link>} /></div>;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <CheckoutSteps step={1} />
      <h1 className="mb-6 font-display text-2xl font-bold sm:text-3xl">Shopping cart</h1>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <ul className="space-y-3">
          {cart.items.map((l) => (
            <li key={l.item_id} className="card-dark flex gap-4 p-3 sm:p-4">
              <Link to={`/product/${l.slug}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-black sm:h-28 sm:w-28">{l.image_url && <img src={mediaUrl(l.image_url)} alt={l.name} className="h-full w-full object-cover" />}</Link>
              <div className="flex min-w-0 flex-1 flex-col justify-between">
                <div className="flex justify-between gap-3"><div><Link to={`/product/${l.slug}`} className="font-semibold hover:text-teal-200">{l.name}</Link>{(l.color || l.size) && <div className="mt-0.5 text-xs text-white/50">{[l.color, l.size].filter(Boolean).join(' · ')}</div>}
                  <div className="mt-1 text-sm text-white/60">{money(l.unit_price)}{l.unit_price < l.original_price && <span className="ml-2 text-xs text-white/35 line-through">{money(l.original_price)}</span>}</div></div>
                  <button onClick={() => removeItem(l.item_id)} aria-label={`Remove ${l.name}`} className="h-fit text-white/40 hover:text-red-400"><Trash2 size={17} /></button></div>
                <div className="flex items-center justify-between">
                  <div className="glass flex items-center rounded-lg"><button onClick={() => (l.quantity > 1 ? setQty(l.item_id, l.quantity - 1) : removeItem(l.item_id))} aria-label="Decrease" className="p-2 hover:text-teal-300"><Minus size={14} /></button><span className="w-9 text-center text-sm tabular-nums">{l.quantity}</span><button onClick={() => setQty(l.item_id, l.quantity + 1)} disabled={l.quantity >= l.stock} aria-label="Increase" className="p-2 hover:text-teal-300 disabled:opacity-30"><Plus size={14} /></button></div>
                  <span className="font-display text-lg font-bold">{money(l.line_total)}</span></div>
                {l.quantity >= l.stock && <p className="mt-1 text-xs text-amber-300">Maximum available quantity</p>}
              </div>
            </li>))}
        </ul>

        <aside className="card-dark h-fit space-y-4 p-5 lg:sticky lg:top-24" aria-label="Order summary">
          <h2 className="font-display text-lg font-bold">Order summary</h2>
          {cart.coupon ? (
            <div className="flex items-center justify-between rounded-xl border border-teal-400/30 bg-teal-400/10 px-3 py-2.5 text-sm"><span className="flex items-center gap-2 text-teal-200"><Tag size={15} /> {cart.coupon.code} applied</span><button onClick={removeCoupon} aria-label="Remove promo code" className="text-white/50 hover:text-white"><X size={15} /></button></div>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); apply(); }} className="flex gap-2"><input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Promo code" aria-label="Promo code" className="input uppercase placeholder:normal-case" /><button disabled={busy || !code.trim()} className="btn-ghost shrink-0">{busy ? <Spinner /> : 'Apply'}</button></form>)}
          {cart.coupon_error && <p className="text-xs text-amber-300">{cart.coupon_error}</p>}
          <div className="space-y-2.5 border-t border-white/10 pt-4">
            <Row label={`Subtotal (${cart.count} item${cart.count === 1 ? '' : 's'})`} value={money(cart.subtotal)} />
            {cart.discount > 0 && <Row label="Discount" value={`- ${money(cart.discount)}`} accent />}
            <Row label="Delivery" value="Calculated at checkout" />
            <div className="border-t border-white/10 pt-3"><Row label="Estimated total" value={money(cart.subtotal - cart.discount)} bold /></div>
          </div>
          <button onClick={checkout} className="btn-teal w-full !py-3.5">{user ? 'Proceed to checkout' : 'Sign in to checkout'} <ArrowRight size={16} /></button>
          <Link to="/shop" className="block text-center text-sm text-white/55 hover:text-teal-300">Continue shopping</Link>
          <p className="text-center text-[11px] text-white/35">Try <span className="font-mono text-white/55">WELCOME10</span> for 10% off orders over TSh 50,000.</p>
        </aside>
      </div>
    </div>
  );
}
