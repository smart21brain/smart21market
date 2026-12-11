import { Fragment, useState, type FormEvent } from 'react';
import { LayoutDashboard, Store, Users, PackageCheck, Tags, ClipboardList, RotateCcw, CreditCard, Percent, Image, Settings, BarChart3, Truck } from 'lucide-react';
import { DashLayout, PageHead, Stat, Panel, Table, BarChart, HBars, useLoad } from '@/components/dash';
import { get, post, put, patch, del, errMsg, mediaUrl } from '@/lib/api';
import { StatusBadge, Skeleton, Spinner } from '@/components/ui';
import { money, num, dateFmt, dateTime, titleCase, shortMoney, STATUS_FLOW } from '@/lib/format';
import { useApp } from '@/state/AppState';

export const AdminLayout = () => <DashLayout role="admin" title="Admin" links={[
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true }, { to: '/admin/sellers', label: 'Sellers', icon: Store }, { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/products', label: 'Product approval', icon: PackageCheck }, { to: '/admin/categories', label: 'Categories', icon: Tags }, { to: '/admin/orders', label: 'Orders', icon: ClipboardList },
  { to: '/admin/refunds', label: 'Refunds', icon: RotateCcw }, { to: '/admin/payments', label: 'Payments', icon: CreditCard }, { to: '/admin/discounts', label: 'Discounts', icon: Percent },
  { to: '/admin/banners', label: 'Banners', icon: Image }, { to: '/admin/delivery', label: 'Delivery fees', icon: Truck }, { to: '/admin/reports', label: 'Reports', icon: BarChart3 }, { to: '/admin/settings', label: 'Settings', icon: Settings }]} />;

const Loading = () => <div className="space-y-4"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>;
const useAct = () => { const { toast } = useApp(); return async (fn: () => Promise<any>, ok: string, after?: () => void) => { try { await fn(); toast(ok); after?.(); } catch (e) { toast(errMsg(e), 'err'); } }; };

export function AdminOverview() {
  const [days, setDays] = useState(30);
  const { data: d } = useLoad(() => get('/api/admin/overview?days=' + days), [days]);
  if (!d) return <Loading />;
  const p = d.pending;
  return (
    <>
      <PageHead title="Platform overview" sub="Every figure is calculated live from D1" action={<select aria-label="Period" value={days} onChange={(e) => setDays(+e.target.value)} className="input !w-auto">{[7, 14, 30, 90].map((x) => <option key={x} value={x} className="bg-ink-800">Last {x} days</option>)}</select>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6"><Stat label="Total sales" value={money(d.sales.gross_sales)} hint={`${money(d.sales.paid_sales)} paid`} accent /><Stat label="Orders" value={num(d.sales.orders)} /><Stat label="Customers" value={num(d.counts.customers)} /><Stat label="Sellers" value={num(d.counts.sellers)} /><Stat label="Products" value={num(d.counts.products)} /><Stat label="Commission earned" value={money(d.counts.commission)} /></div>
      {(p.products_pending + p.sellers_pending + p.refunds_pending + p.payments_pending) > 0 && <div className="mt-4 flex flex-wrap gap-2">{[['products_pending', 'products awaiting approval'], ['sellers_pending', 'sellers awaiting verification'], ['refunds_pending', 'refund requests'], ['payments_pending', 'pending payments']].filter(([k]) => p[k] > 0).map(([k, l]) => <span key={k} className="badge-warn !px-3 !py-1.5 !normal-case">{p[k]} {l}</span>)}</div>}
      <div className="mt-5 grid gap-5 lg:grid-cols-3"><Panel title="Revenue analytics" className="lg:col-span-2"><BarChart data={d.daily} valueKey="revenue" labelKey="day" format={shortMoney} /></Panel><Panel title="Orders by status"><HBars data={d.status_mix.map((s: any) => ({ ...s, name: titleCase(s.status) }))} valueKey="n" labelKey="name" format={String} /></Panel></div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2"><Panel title="Top products"><HBars data={d.top_products} valueKey="revenue" labelKey="name" /></Panel><Panel title="Revenue by category"><HBars data={d.by_category} valueKey="revenue" labelKey="name" /></Panel></div>
    </>
  );
}

export function AdminSellers() {
  const { data, reload } = useLoad(() => get('/api/admin/sellers')); const act = useAct();
  const set = (id: number, body: object, ok: string) => act(() => patch(`/api/admin/sellers/${id}`, body), ok, reload);
  const rate = (s: any) => { const v = prompt(`Commission rate for ${s.business_name} (0–50 %)`, String(Math.round(s.commission_rate * 100))); if (v === null) return; const n = Number(v); if (!(n >= 0 && n <= 50)) return alert('Enter a number between 0 and 50'); set(s.id, { commission_rate: n / 100 }, 'Commission updated'); };
  return <><PageHead title="Seller management" /><Panel>{!data ? <Skeleton className="h-48" /> : <Table head={['Business', 'Owner / contact', 'Products', 'Gross sales', 'Commission', 'Status', 'Actions']} empty={data.sellers.length ? undefined : 'No sellers yet'}>{data.sellers.map((s: any) => <tr key={s.id}><td className="td font-medium">{s.business_name}<div className="text-xs text-white/40">Joined {dateFmt(s.created_at)}</div></td><td className="td text-white/65">{s.owner_name}<div className="text-xs text-white/40">{s.contact_email}<br />{s.contact_phone}</div></td><td className="td">{s.products}</td><td className="td">{money(s.gross_sales)}</td><td className="td"><button onClick={() => rate(s)} className="text-teal-300 hover:underline">{Math.round(s.commission_rate * 100)}%</button></td><td className="td"><StatusBadge status={s.verification_status} /></td>
    <td className="td"><div className="flex flex-wrap gap-1.5">{s.verification_status !== 'verified' && <button onClick={() => set(s.id, { verification_status: 'verified' }, 'Seller verified')} className="btn-teal !px-3 !py-1.5 text-xs">Verify</button>}{s.verification_status === 'pending' && <button onClick={() => set(s.id, { verification_status: 'rejected' }, 'Seller rejected')} className="btn-danger !px-3 !py-1.5 text-xs">Reject</button>}{s.verification_status === 'verified' && <button onClick={() => set(s.id, { verification_status: 'suspended' }, 'Seller suspended')} className="btn-danger !px-3 !py-1.5 text-xs">Suspend</button>}</div></td></tr>)}</Table>}</Panel></>;
}

export function AdminCustomers() {
  const [q, setQ] = useState(''); const [applied, setApplied] = useState('');
  const { data, reload } = useLoad(() => get(`/api/admin/customers${applied ? `?q=${encodeURIComponent(applied)}` : ''}`), [applied]); const act = useAct();
  return <><PageHead title="Customer management" action={<form onSubmit={(e) => { e.preventDefault(); setApplied(q); }} className="flex gap-2"><input className="input" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn-ghost">Search</button></form>} />
    <Panel>{!data ? <Skeleton className="h-48" /> : <Table head={['Customer', 'Phone', 'Orders', 'Spent', 'Joined', 'Status', '']} empty={data.customers.length ? undefined : 'No customers found'}>{data.customers.map((c: any) => <tr key={c.id}><td className="td font-medium">{c.full_name}<div className="text-xs text-white/40">{c.email}</div></td><td className="td text-white/60">{c.phone ?? '—'}</td><td className="td">{c.orders}</td><td className="td">{money(c.spent)}</td><td className="td text-white/50">{dateFmt(c.created_at)}</td><td className="td"><StatusBadge status={c.status} /></td><td className="td"><button onClick={() => act(() => patch(`/api/admin/users/${c.id}/status`, { status: c.status === 'active' ? 'suspended' : 'active' }), c.status === 'active' ? 'Customer suspended' : 'Customer reactivated', reload)} className={c.status === 'active' ? 'btn-danger !py-1.5 text-xs' : 'btn-ghost !py-1.5 text-xs'}>{c.status === 'active' ? 'Suspend' : 'Reactivate'}</button></td></tr>)}</Table>}</Panel></>;
}

export function AdminProducts() {
  const [status, setStatus] = useState('pending');
  const { data, reload } = useLoad(() => get(`/api/admin/products?status=${status}`), [status]); const act = useAct();
  const set = (id: number, s: string) => act(() => patch(`/api/admin/products/${id}/status`, { status: s }), `Product ${s}`, reload);
  return <><PageHead title="Product approval" sub="Only approved products from verified sellers appear in the store" action={<div className="flex gap-1.5">{['pending', 'approved', 'rejected'].map((s) => <button key={s} onClick={() => setStatus(s)} aria-pressed={status === s} className={`rounded-xl px-3.5 py-2 text-sm font-medium capitalize ${status === s ? 'bg-teal-400/15 text-teal-300 ring-1 ring-teal-400/40' : 'text-white/55 hover:bg-white/5'}`}>{s}</button>)}</div>} />
    <Panel>{!data ? <Skeleton className="h-48" /> : <Table head={['Product', 'Store', 'Price', 'Submitted', 'Status', 'Actions']} empty={data.products.length ? undefined : `No ${status} products`}>{data.products.map((p: any) => <tr key={p.id}><td className="td"><div className="flex items-center gap-3"><div className="h-11 w-11 overflow-hidden rounded-lg bg-black">{p.image && <img src={mediaUrl(p.image)} alt="" className="h-full w-full object-cover" />}</div><div><div className="font-medium">{p.name}{p.is_sample ? <span className="ml-2 badge-mute">sample</span> : null}</div><div className="text-xs text-white/40">{p.sku} · {p.category}</div></div></div></td><td className="td text-white/65">{p.store}<div className="text-xs"><StatusBadge status={p.verification_status} /></div></td><td className="td">{money(p.discount_price ?? p.price)}</td><td className="td text-white/50">{dateFmt(p.created_at)}</td><td className="td"><StatusBadge status={p.status} /></td>
      <td className="td"><div className="flex flex-wrap gap-1.5">{p.status !== 'approved' && <button onClick={() => set(p.id, 'approved')} className="btn-teal !px-3 !py-1.5 text-xs">Approve</button>}{p.status !== 'rejected' && <button onClick={() => set(p.id, 'rejected')} className="btn-danger !px-3 !py-1.5 text-xs">Reject</button>}</div></td></tr>)}</Table>}</Panel></>;
}

export function AdminCategories() {
  const { data, reload } = useLoad(() => get('/api/admin/categories')); const act = useAct();
  const [name, setName] = useState('');
  const add = (e: FormEvent) => { e.preventDefault(); act(() => post('/api/admin/categories', { name }), 'Category added', () => { setName(''); reload(); }); };
  const rename = (c: any) => { const n = prompt('Category name', c.name); if (n && n.trim().length >= 2) act(() => put(`/api/admin/categories/${c.id}`, { name: n.trim() }), 'Category renamed', reload); };
  return <><PageHead title="Categories" action={<form onSubmit={add} className="flex gap-2"><input className="input" required minLength={2} placeholder="New category name" value={name} onChange={(e) => setName(e.target.value)} /><button className="btn-teal">Add</button></form>} />
    <Panel>{!data ? <Skeleton className="h-48" /> : <Table head={['Category', 'Slug', 'Products', 'Active', 'Actions']}>{data.categories.map((c: any) => <tr key={c.id}><td className="td font-medium">{c.name}</td><td className="td font-mono text-xs text-white/45">{c.slug}</td><td className="td">{c.products}</td><td className="td"><StatusBadge status={c.active ? 'active' : 'suspended'} /></td><td className="td"><div className="flex gap-1.5"><button onClick={() => rename(c)} className="btn-ghost !px-3 !py-1.5 text-xs">Rename</button><button onClick={() => act(() => put(`/api/admin/categories/${c.id}`, { name: c.name, active: !c.active }), c.active ? 'Category hidden' : 'Category shown', reload)} className="btn-ghost !px-3 !py-1.5 text-xs">{c.active ? 'Hide' : 'Show'}</button>{c.products === 0 && <button onClick={() => confirm('Delete this category?') && act(() => del(`/api/admin/categories/${c.id}`), 'Category deleted', reload)} className="btn-danger !px-3 !py-1.5 text-xs">Delete</button>}</div></td></tr>)}</Table>}</Panel></>;
}

export function AdminOrders() {
  const [status, setStatus] = useState('');
  const { data, reload } = useLoad(() => get(`/api/admin/orders${status ? `?status=${status}` : ''}`), [status]);
  const [open, setOpen] = useState<number | null>(null);
  return <><PageHead title="Order management" action={<select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className="input !w-auto"><option value="" className="bg-ink-800">All statuses</option>{[...STATUS_FLOW, 'cancelled', 'returned'].map((s) => <option key={s} value={s} className="bg-ink-800">{titleCase(s)}</option>)}</select>} />
    <Panel>{!data ? <Skeleton className="h-48" /> : <Table head={['Order', 'Customer', 'Date', 'Total', 'Method', 'Payment', 'Status', '']} empty={data.orders.length ? undefined : 'No orders'}>{data.orders.map((o: any) => <Fragment key={o.id}><tr><td className="td font-mono text-teal-300">{o.order_number}</td><td className="td">{o.contact_name}<div className="text-xs text-white/40">{o.ship_region}</div></td><td className="td text-white/55">{dateFmt(o.created_at)}</td><td className="td font-semibold">{money(o.total)}</td><td className="td text-white/60">{titleCase(o.provider ?? '—')}</td><td className="td"><StatusBadge status={o.payment_status} /></td><td className="td"><StatusBadge status={o.status} /></td><td className="td"><button onClick={() => setOpen(open === o.id ? null : o.id)} className="btn-ghost !py-1.5 text-xs">{open === o.id ? 'Close' : 'Open'}</button></td></tr>{open === o.id && <tr><td colSpan={8} className="bg-white/[0.02] p-4"><AdminOrderDetail id={o.id} onChanged={reload} /></td></tr>}</Fragment>)}</Table>}</Panel></>;
}

function AdminOrderDetail({ id, onChanged }: { id: number; onChanged: () => void }) {
  const { data, reload } = useLoad(() => get(`/api/admin/orders/${id}`)); const act = useAct();
  if (!data) return <Skeleton className="h-24" />;
  const o = data.order;
  const next = (['processing', 'packed', 'dispatched', 'out_for_delivery', 'delivered', 'cancelled', 'returned'] as const).filter((s) => !(s === 'cancelled' && !['confirmed', 'processing', 'packed'].includes(o.status)) && !(s === 'returned' && o.status !== 'delivered'));
  return <div className="grid gap-5 lg:grid-cols-3 text-sm">
    <div><h3 className="mb-1.5 font-semibold">Customer & delivery</h3><p className="text-white/65">{o.contact_name} · {o.contact_email} · {o.contact_phone}<br />{o.ship_line1}, {o.ship_city}, {o.ship_region}</p></div>
    <div><h3 className="mb-1.5 font-semibold">Items</h3><ul className="space-y-1">{data.items.map((i: any) => <li key={i.id} className="flex justify-between gap-2"><span>{i.product_name} ×{i.quantity} <span className="text-white/40">({i.store_name})</span></span><StatusBadge status={i.fulfilment_status} /></li>)}</ul></div>
    <div><h3 className="mb-1.5 font-semibold">Set status (all items)</h3><div className="flex flex-wrap gap-1.5">{next.map((s) => <button key={s} onClick={() => act(() => patch(`/api/admin/orders/${id}/status`, { status: s, note: `Updated by administrator` }), `Order ${titleCase(s)}`, () => { reload(); onChanged(); })} className={s === 'cancelled' || s === 'returned' ? 'btn-danger !px-3 !py-1.5 text-xs' : 'btn-ghost !px-3 !py-1.5 text-xs'}>{titleCase(s)}</button>)}</div>
      <h3 className="mb-1 mt-3 font-semibold">Tracking</h3><ul className="space-y-0.5 text-xs text-white/55">{data.tracking.map((t: any, i: number) => <li key={i}>{dateTime(t.created_at)} — {titleCase(t.status)}{t.note ? ` (${t.note})` : ''}</li>)}</ul></div></div>;
}

export function AdminRefunds() {
  const { data, reload } = useLoad(() => get('/api/admin/orders?refund=requested')); const approved = useLoad(() => get('/api/admin/orders?refund=approved')); const act = useAct();
  const decide = (id: number, decision: string) => act(() => patch(`/api/admin/orders/${id}/refund`, { decision }), `Refund ${decision}d`, () => { reload(); approved.reload(); });
  const rows = [...(data?.orders ?? []), ...(approved.data?.orders ?? [])];
  return <><PageHead title="Refund management" sub="Completing a refund records it here — the money itself is returned through your payment provider or bank" /><Panel>{!data ? <Skeleton className="h-40" /> : <Table head={['Order', 'Customer', 'Amount', 'Reason', 'Refund status', 'Actions']} empty={rows.length ? undefined : 'No open refund requests'}>{rows.map((o: any) => <tr key={o.id}><td className="td font-mono text-teal-300">{o.order_number}</td><td className="td">{o.contact_name}<div className="text-xs text-white/40">{o.contact_email}</div></td><td className="td font-semibold">{money(o.total)}</td><td className="td max-w-xs text-white/65">{o.refund_reason}</td><td className="td"><StatusBadge status={o.refund_status} /></td><td className="td"><div className="flex gap-1.5">{o.refund_status === 'requested' && <><button onClick={() => decide(o.id, 'approve')} className="btn-teal !px-3 !py-1.5 text-xs">Approve</button><button onClick={() => decide(o.id, 'reject')} className="btn-danger !px-3 !py-1.5 text-xs">Reject</button></>}{o.refund_status === 'approved' && <button onClick={() => confirm('Confirm the money has been refunded to the customer?') && decide(o.id, 'complete')} className="btn-teal !px-3 !py-1.5 text-xs">Mark refunded</button>}</div></td></tr>)}</Table>}</Panel></>;
}

export function AdminPayments() {
  const [status, setStatus] = useState('');
  const { data, reload } = useLoad(() => get(`/api/admin/payments${status ? `?status=${status}` : ''}`), [status]); const act = useAct();
  const verify = (p: any) => { const ref = prompt(`Enter the bank/cash reference you verified for ${p.order_number}`); if (ref && ref.trim().length >= 3) act(() => post(`/api/admin/payments/${p.id}/verify`, { reference: ref.trim() }), 'Payment verified', reload); };
  return <><PageHead title="Payment monitoring" action={<select aria-label="Filter" value={status} onChange={(e) => setStatus(e.target.value)} className="input !w-auto"><option value="" className="bg-ink-800">All</option>{['pending', 'paid', 'failed', 'refunded'].map((s) => <option key={s} value={s} className="bg-ink-800">{titleCase(s)}</option>)}</select>} />
    {data && <div className="mb-4 grid grid-cols-3 gap-3"><Stat label="Paid" value={money(data.summary.paid)} accent /><Stat label="Pending" value={money(data.summary.pending)} /><Stat label="Failed" value={num(data.summary.failed)} /></div>}
    <Panel>{!data ? <Skeleton className="h-48" /> : <Table head={['Order', 'Provider', 'Mode', 'Amount', 'Reference', 'Date', 'Status', '']} empty={data.payments.length ? undefined : 'No payments'}>{data.payments.map((p: any) => <tr key={p.id}><td className="td font-mono text-teal-300">{p.order_number}</td><td className="td">{titleCase(p.provider)}{p.payer_phone && <div className="text-xs text-white/40">{p.payer_phone}</div>}</td><td className="td">{p.mode === 'sandbox' ? <span className="badge-warn">sandbox</span> : <span className="badge-teal">live</span>}</td><td className="td font-semibold">{money(p.amount)}</td><td className="td font-mono text-xs text-white/45">{p.provider_reference ?? '—'}</td><td className="td text-white/50">{dateTime(p.created_at)}</td><td className="td"><StatusBadge status={p.status} /></td><td className="td">{p.status === 'pending' && ['bank_transfer', 'cash_on_delivery'].includes(p.provider) && <button onClick={() => verify(p)} className="btn-ghost !px-3 !py-1.5 text-xs">Verify</button>}</td></tr>)}</Table>}</Panel>
    <p className="mt-3 text-xs text-white/40">Mobile-money and card payments can only be marked paid by their provider's signed webhook. Only bank transfers and cash can be verified manually.</p></>;
}

export function AdminDiscounts() {
  const { data, reload } = useLoad(() => get('/api/admin/coupons')); const act = useAct();
  const [f, setF] = useState({ code: '', type: 'percent', value: 10, min_subtotal: 0, max_uses: '' });
  const add = (e: FormEvent) => { e.preventDefault(); act(() => post('/api/admin/coupons', { code: f.code, type: f.type, value: Number(f.value), min_subtotal: Number(f.min_subtotal), max_uses: f.max_uses ? Number(f.max_uses) : null }), 'Discount code created', () => { setF({ ...f, code: '' }); reload(); }); };
  return <><PageHead title="Discount management" />
    <Panel title="New promo code"><form onSubmit={add} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6"><input className="input uppercase" required placeholder="CODE" minLength={3} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} aria-label="Code" /><select className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} aria-label="Type"><option value="percent" className="bg-ink-800">Percent %</option><option value="fixed" className="bg-ink-800">Fixed TSh</option></select><input className="input" type="number" min={1} required value={f.value} onChange={(e) => setF({ ...f, value: +e.target.value })} aria-label="Value" /><input className="input" type="number" min={0} placeholder="Min spend" value={f.min_subtotal || ''} onChange={(e) => setF({ ...f, min_subtotal: +e.target.value })} aria-label="Minimum spend" /><input className="input" type="number" min={1} placeholder="Max uses" value={f.max_uses} onChange={(e) => setF({ ...f, max_uses: e.target.value })} aria-label="Max uses" /><button className="btn-teal">Create</button></form></Panel>
    <Panel className="mt-5">{!data ? <Skeleton className="h-32" /> : <Table head={['Code', 'Discount', 'Min spend', 'Used', 'Active', '']} empty={data.coupons.length ? undefined : 'No codes'}>{data.coupons.map((c: any) => <tr key={c.id}><td className="td font-mono font-semibold text-teal-300">{c.code}</td><td className="td">{c.type === 'percent' ? `${c.value}%` : money(c.value)}</td><td className="td">{money(c.min_subtotal)}</td><td className="td">{c.used_count}{c.max_uses ? ` / ${c.max_uses}` : ''}</td><td className="td"><button onClick={() => act(() => patch(`/api/admin/coupons/${c.id}`, { active: !c.active }), 'Updated', reload)} className="switch" data-on={!!c.active} role="switch" aria-checked={!!c.active} aria-label={`Toggle ${c.code}`} /></td><td className="td"><button onClick={() => confirm(`Delete ${c.code}?`) && act(() => del(`/api/admin/coupons/${c.id}`), 'Deleted', reload)} className="btn-danger !px-3 !py-1.5 text-xs">Delete</button></td></tr>)}</Table>}</Panel></>;
}

export function AdminBanners() {
  const { data, reload } = useLoad(() => get('/api/admin/banners')); const act = useAct();
  const [f, setF] = useState({ title: '', subtitle: '', link: '' });
  const add = (e: FormEvent) => { e.preventDefault(); act(() => post('/api/admin/banners', { title: f.title, subtitle: f.subtitle || undefined, link: f.link || undefined }), 'Banner added', () => { setF({ title: '', subtitle: '', link: '' }); reload(); }); };
  return <><PageHead title="Promotional banners" />
    <Panel title="New banner"><form onSubmit={add} className="grid gap-3 sm:grid-cols-4"><input className="input" required minLength={2} placeholder="Title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /><input className="input" placeholder="Subtitle" value={f.subtitle} onChange={(e) => setF({ ...f, subtitle: e.target.value })} /><input className="input" placeholder="Link e.g. /flash-deals" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} /><button className="btn-teal">Add banner</button></form></Panel>
    <Panel className="mt-5">{!data ? <Skeleton className="h-32" /> : <Table head={['Title', 'Subtitle', 'Link', 'Active', '']} empty={data.banners.length ? undefined : 'No banners'}>{data.banners.map((b: any) => <tr key={b.id}><td className="td font-medium">{b.title}</td><td className="td text-white/60">{b.subtitle}</td><td className="td font-mono text-xs">{b.link}</td><td className="td"><button onClick={() => act(() => patch(`/api/admin/banners/${b.id}`, { active: !b.active }), 'Updated', reload)} className="switch" data-on={!!b.active} role="switch" aria-checked={!!b.active} aria-label={`Toggle ${b.title}`} /></td><td className="td"><button onClick={() => act(() => del(`/api/admin/banners/${b.id}`), 'Deleted', reload)} className="btn-danger !px-3 !py-1.5 text-xs">Delete</button></td></tr>)}</Table>}</Panel></>;
}

export function AdminDelivery() {
  const { data, reload } = useLoad(() => get('/api/admin/delivery-zones')); const act = useAct();
  const [f, setF] = useState({ region: '', fee: 10000 });
  const edit = (z: any) => { const fee = prompt(`Delivery fee for ${z.region} (TSh)`, String(z.fee)); if (fee === null) return; const free = prompt('Free delivery above subtotal (TSh, blank = never)', z.free_over ?? ''); if (free === null) return; act(() => put(`/api/admin/delivery-zones/${z.id}`, { fee: Number(fee), free_over: free === '' ? null : Number(free), eta_days: z.eta_days, active: !!z.active }), 'Zone updated', reload); };
  return <><PageHead title="Delivery fees by location" sub="Configure fees per region. Third-party couriers can be plugged in through delivery_methods.provider." />
    <Panel title="Add region"><form onSubmit={(e) => { e.preventDefault(); act(() => post('/api/admin/delivery-zones', { region: f.region, fee: f.fee }), 'Region added', () => { setF({ region: '', fee: 10000 }); reload(); }); }} className="flex flex-wrap gap-3"><input className="input !w-56" required placeholder="Region" value={f.region} onChange={(e) => setF({ ...f, region: e.target.value })} /><input className="input !w-40" type="number" min={0} value={f.fee} onChange={(e) => setF({ ...f, fee: +e.target.value })} aria-label="Fee" /><button className="btn-teal">Add</button></form></Panel>
    <Panel className="mt-5">{!data ? <Skeleton className="h-40" /> : <Table head={['Region', 'Fee', 'Free above', 'ETA', 'Active', '']}>{data.zones.map((z: any) => <tr key={z.id}><td className="td font-medium">{z.region}</td><td className="td">{money(z.fee)}</td><td className="td">{z.free_over ? money(z.free_over) : '—'}</td><td className="td">{z.eta_days} days</td><td className="td"><button onClick={() => act(() => put(`/api/admin/delivery-zones/${z.id}`, { fee: z.fee, free_over: z.free_over, eta_days: z.eta_days, active: !z.active }), 'Updated', reload)} className="switch" data-on={!!z.active} role="switch" aria-checked={!!z.active} aria-label={`Toggle ${z.region}`} /></td><td className="td"><button onClick={() => edit(z)} className="btn-ghost !px-3 !py-1.5 text-xs">Edit fees</button></td></tr>)}</Table>}</Panel></>;
}

export function AdminReports() {
  const [days, setDays] = useState(30);
  const { data } = useLoad(() => get(`/api/admin/reports?days=${days}`), [days]);
  return <><PageHead title="Reports" action={<select aria-label="Period" value={days} onChange={(e) => setDays(+e.target.value)} className="input !w-auto">{[7, 30, 90, 365].map((d) => <option key={d} value={d} className="bg-ink-800">Last {d} days</option>)}</select>} />
    {!data ? <Loading /> : <><div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label="Orders" value={num(data.summary.orders)} /><Stat label="Revenue" value={money(data.summary.revenue)} accent /><Stat label="Discounts given" value={money(data.summary.discounts)} /><Stat label="Delivery fees" value={money(data.summary.delivery)} /></div>
      <Panel title="Daily revenue" className="mt-5"><BarChart data={data.daily} valueKey="revenue" labelKey="day" format={shortMoney} /></Panel>
      <div className="mt-5 grid gap-5 lg:grid-cols-2"><Panel title="Sales by store"><Table head={['Store', 'Units', 'Gross', 'Commission']} empty={data.by_store.length ? undefined : 'No sales'}>{data.by_store.map((s: any) => <tr key={s.store}><td className="td">{s.store}</td><td className="td">{s.units}</td><td className="td">{money(s.gross)}</td><td className="td text-teal-300">{money(s.commission ?? 0)}</td></tr>)}</Table></Panel>
        <Panel title="Payment methods"><Table head={['Method', 'Payments', 'Paid']} empty={data.by_payment_method.length ? undefined : 'No payments'}>{data.by_payment_method.map((m: any) => <tr key={m.provider}><td className="td">{titleCase(m.provider)}</td><td className="td">{m.payments}</td><td className="td">{money(m.paid)}</td></tr>)}</Table></Panel></div></>}</>;
}

export function AdminSettings() {
  const { data } = useLoad(() => get('/api/admin/settings')); const act = useAct(); const { toast } = useApp();
  const [f, setF] = useState<Record<string, string> | null>(null); const [busy, setBusy] = useState(false);
  if (data && !f) setF(data.settings);
  if (!data || !f) return <Loading />;
  const labels: Record<string, string> = { site_name: 'Site name', tagline: 'Tagline', default_commission_rate: 'Default commission rate (0.10 = 10%)', support_email: 'Support email', support_phone: 'Support phone', company_address: 'Company address' };
  const save = async (e: FormEvent) => { e.preventDefault(); setBusy(true); await act(() => put('/api/admin/settings', f), 'Settings saved'); setBusy(false); };
  return <><PageHead title="Platform settings" /><form onSubmit={save} className="card-dark max-w-xl space-y-4 p-5 sm:p-6">{data.editable.map((k: string) => <div key={k}><label className="label">{labels[k] ?? k}</label><input className="input" value={f[k] ?? ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></div>)}<button disabled={busy} className="btn-teal">{busy ? <Spinner /> : 'Save settings'}</button></form>
    <p className="mt-3 max-w-xl text-xs text-white/40" onClick={() => toast('Payment credentials are Cloudflare secrets and are never editable here.')}>Payment credentials are stored as Cloudflare secrets (see docs/ENVIRONMENT.md), never in the database or browser.</p></>;
}
