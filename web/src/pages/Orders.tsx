import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Circle, Package, Truck, XCircle, Info, ArrowLeft } from 'lucide-react';
import { get, post, errMsg, mediaUrl } from '@/lib/api';
import { Empty, Skeleton, StatusBadge, Spinner } from '@/components/ui';
import { Row } from '@/components/Layout';
import { money, dateTime, dateFmt, STATUS_FLOW, STATUS_LABEL, titleCase } from '@/lib/format';
import { useApp } from '@/state/AppState';
import { useSeo } from '@/lib/seo';

export function Timeline({ tracking, status }: { tracking: { status: string; note?: string | null; location?: string | null; carrier?: string | null; tracking_ref?: string | null; created_at: string }[]; status: string }) {
  const reached = new Set(tracking.map((t) => t.status));
  const terminal = status === 'cancelled' || status === 'returned';
  return (
    <div>
      <ol className="relative space-y-0">
        {STATUS_FLOW.map((s, i) => {
          const ev = [...tracking].reverse().find((t) => t.status === s);
          const done = reached.has(s);
          const current = status === s;
          return (
            <li key={s} className="relative flex gap-4 pb-6 last:pb-0">
              {i < STATUS_FLOW.length - 1 && <span className={`absolute left-[13px] top-7 h-[calc(100%-1.75rem)] w-px ${done && reached.has(STATUS_FLOW[i + 1]) ? 'bg-teal-400/70' : 'bg-white/10'}`} />}
              <span className={`relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full ${done ? 'bg-teal-grad text-ink-950' : 'border border-white/15 text-white/25'} ${current ? 'shadow-glow ring-4 ring-teal-400/20' : ''}`}>{done ? <CheckCircle2 size={16} /> : <Circle size={12} />}</span>
              <div className="-mt-0.5"><div className={`text-sm font-semibold ${done ? 'text-white' : 'text-white/35'}`}>{STATUS_LABEL[s]}</div>
                {ev && <div className="text-xs text-white/50">{dateTime(ev.created_at)}{ev.location ? ` · ${ev.location}` : ''}</div>}
                {ev?.note && <div className="mt-0.5 text-xs text-white/65">{ev.note}</div>}
                {ev?.carrier && <div className="mt-0.5 text-xs text-teal-300">Carrier: {ev.carrier}{ev.tracking_ref ? ` · ${ev.tracking_ref}` : ''}</div>}</div>
            </li>);
        })}
      </ol>
      {terminal && <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200"><XCircle size={17} /> This order was {status}.</div>}
    </div>
  );
}

/** /order/:number — confirmation page shown after checkout (and reachable by link later). */
export function OrderConfirmation() {
  const { number } = useParams();
  const { state } = useLocation() as { state: { message?: string; mode?: string } | null };
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState(false);
  useSeo({ title: `Order ${number} — SMART21MARKET` });
  useEffect(() => { get(`/api/orders/number/${number}`).then(setD).catch(() => setErr(true)); }, [number]);
  if (err) return <div className="mx-auto max-w-xl px-4 py-24"><Empty title="Order not found" text="Sign in with the account used for this order." action={<Link to="/account/orders" className="btn-teal">My orders</Link>} /></div>;
  if (!d) return <div className="mx-auto max-w-3xl space-y-4 px-4 py-10"><Skeleton className="h-32" /><Skeleton className="h-64" /></div>;
  const o = d.order;
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="card-dark relative overflow-hidden p-6 text-center sm:p-10">
        <div className="pointer-events-none absolute -top-24 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-teal-400/25 blur-[80px]" />
        <div className="relative"><div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-teal-grad text-ink-950 shadow-glow-lg"><CheckCircle2 size={34} /></div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Order confirmed</h1>
          <p className="mt-1 text-white/60">Thank you, {o.contact_name.split(' ')[0]}! Your order number is</p>
          <p className="mt-2 font-mono text-xl font-bold text-teal-300">{o.order_number}</p></div>
      </div>
      {(state?.message || o.payment_status === 'pending') && (
        <div className="mt-4 flex gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-100"><Info size={20} className="mt-0.5 shrink-0" />
          <div><b>Payment status: {o.payment_status.toUpperCase()}</b><p className="mt-0.5 text-amber-100/80">{state?.message ?? 'We are waiting for your payment to be confirmed.'}</p>
            {d.payments[0]?.provider === 'bank_transfer' && <p className="mt-1">Use <b>{o.order_number}</b> as your transfer reference.</p>}</div></div>)}
      <div className="card-dark mt-4 p-5">
        <h2 className="mb-4 font-display text-lg font-bold">Items</h2>
        <ul className="space-y-3">{d.items.map((i: any) => <li key={i.id} className="flex items-center gap-3"><div className="h-14 w-14 overflow-hidden rounded-lg bg-black">{i.image_url && <img src={mediaUrl(i.image_url)} alt="" className="h-full w-full object-cover" />}</div><div className="flex-1 text-sm"><div className="font-medium">{i.product_name}</div><div className="text-xs text-white/45">{i.variant_label} · Qty {i.quantity}</div></div><span className="text-sm font-semibold">{money(i.line_total)}</span></li>)}</ul>
        <div className="mt-4 space-y-2 border-t border-white/10 pt-4"><Row label="Subtotal" value={money(o.subtotal)} />{o.discount_total > 0 && <Row label="Discount" value={`- ${money(o.discount_total)}`} accent />}<Row label="Delivery" value={o.delivery_fee ? money(o.delivery_fee) : 'Free'} /><Row label="Total" value={money(o.total)} bold /></div>
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-3"><Link to={`/account/orders/${o.id}`} className="btn-teal">Track this order</Link><Link to="/shop" className="btn-ghost">Continue shopping</Link></div>
    </div>
  );
}

export function OrdersList() {
  const [orders, setOrders] = useState<any[] | null>(null);
  useEffect(() => { get('/api/orders').then((r) => setOrders(r.orders)).catch(() => setOrders([])); }, []);
  if (!orders) return <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />)}</div>;
  if (!orders.length) return <Empty icon={<Package size={30} />} title="No orders yet" text="When you place an order it will show up here." action={<Link to="/shop" className="btn-teal">Start shopping</Link>} />;
  return (
    <ul className="space-y-3">{orders.map((o) => (
      <li key={o.id}><Link to={`/account/orders/${o.id}`} className="card-dark flex items-center gap-4 p-4 hover:border-teal-400/40 hover:shadow-glow">
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-black">{o.image && <img src={mediaUrl(o.image)} alt="" className="h-full w-full object-cover" />}</div>
        <div className="min-w-0 flex-1"><div className="font-mono text-sm font-semibold text-teal-300">{o.order_number}</div><div className="text-xs text-white/50">{dateFmt(o.created_at)} · {o.item_count} item{o.item_count === 1 ? '' : 's'}</div><div className="mt-1.5 flex gap-1.5"><StatusBadge status={o.status} /><StatusBadge status={`pay ${o.payment_status}`.replace('pay ', '')} /></div></div>
        <div className="text-right font-display font-bold">{money(o.total)}</div></Link></li>))}</ul>
  );
}

export function OrderDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { toast } = useApp();
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState('');
  const load = useCallback(() => get(`/api/orders/${id}`).then(setD).catch(() => setErr(true)), [id]);
  useEffect(() => { load(); }, [load]);
  if (err) return <Empty title="Order not found" action={<button onClick={() => nav('/account/orders')} className="btn-teal">My orders</button>} />;
  if (!d) return <Skeleton className="h-96" />;
  const o = d.order;
  const cancel = async () => { if (!confirm('Cancel this order?')) return; setBusy(true); try { await post(`/api/orders/${o.id}/cancel`); toast('Order cancelled'); await load(); } catch (e) { toast(errMsg(e), 'err'); } setBusy(false); };
  const refund = async () => { setBusy(true); try { await post(`/api/orders/${o.id}/refund-request`, { reason }); toast('Refund requested'); setReason(''); await load(); } catch (e) { toast(errMsg(e), 'err'); } setBusy(false); };
  return (
    <div className="space-y-5">
      <button onClick={() => nav('/account/orders')} className="inline-flex items-center gap-1.5 text-sm text-white/55 hover:text-teal-300"><ArrowLeft size={15} /> All orders</button>
      <div className="card-dark flex flex-wrap items-center justify-between gap-3 p-5"><div><div className="font-mono text-lg font-bold text-teal-300">{o.order_number}</div><div className="text-sm text-white/50">Placed {dateTime(o.created_at)}</div></div><div className="flex gap-2"><StatusBadge status={o.status} /><StatusBadge status={o.payment_status} /></div></div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card-dark p-5"><h2 className="mb-4 flex items-center gap-2 font-display text-lg font-bold"><Truck size={18} className="text-teal-300" /> Order tracking</h2><Timeline tracking={d.tracking} status={o.status} /></div>
        <div className="space-y-5">
          <div className="card-dark p-5"><h2 className="mb-3 font-display text-lg font-bold">Items</h2><ul className="space-y-3">{d.items.map((i: any) => <li key={i.id} className="flex items-center gap-3"><Link to={`/product/${i.slug}`} className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-black">{i.image_url && <img src={mediaUrl(i.image_url)} alt="" className="h-full w-full object-cover" />}</Link><div className="min-w-0 flex-1 text-sm"><div className="truncate font-medium">{i.product_name}</div><div className="text-xs text-white/45">{i.variant_label} · Qty {i.quantity} · {i.store_name}</div></div><div className="text-right"><div className="text-sm font-semibold">{money(i.line_total)}</div><StatusBadge status={i.fulfilment_status} /></div></li>)}</ul>
            <div className="mt-4 space-y-2 border-t border-white/10 pt-4"><Row label="Subtotal" value={money(o.subtotal)} />{o.discount_total > 0 && <Row label={`Discount ${o.coupon_code ?? ''}`} value={`- ${money(o.discount_total)}`} accent />}<Row label="Delivery" value={o.delivery_fee ? money(o.delivery_fee) : 'Free'} /><Row label="Total" value={money(o.total)} bold /></div></div>
          <div className="card-dark p-5 text-sm"><h2 className="mb-2 font-display text-lg font-bold">Delivery & payment</h2><p className="text-white/70">{o.ship_name} · {o.ship_phone}<br />{o.ship_line1}{o.ship_line2 ? `, ${o.ship_line2}` : ''}, {o.ship_city}, {o.ship_region}</p>
            {d.payments.map((p: any, i: number) => <p key={i} className="mt-3 text-white/70">{titleCase(p.provider)} · <StatusBadge status={p.status} />{p.mode === 'sandbox' && <span className="ml-2 text-xs text-amber-300">sandbox</span>}</p>)}</div>
          {['confirmed', 'processing'].includes(o.status) && <button onClick={cancel} disabled={busy} className="btn-danger w-full">{busy ? <Spinner /> : 'Cancel order'}</button>}
          {['delivered', 'returned'].includes(o.status) && (o.refund_status === 'none'
            ? <div className="card-dark space-y-2 p-5"><h2 className="font-display text-lg font-bold">Request a refund</h2><textarea className="input min-h-[70px]" placeholder="Tell us what went wrong (min 5 characters)" value={reason} onChange={(e) => setReason(e.target.value)} /><button disabled={busy || reason.trim().length < 5} onClick={refund} className="btn-ghost">Submit request</button></div>
            : <div className="card-dark p-4 text-sm">Refund: <StatusBadge status={o.refund_status} /></div>)}
        </div>
      </div>
    </div>
  );
}
