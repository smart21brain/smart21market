import { Fragment, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { LayoutDashboard, Package, Boxes, ClipboardList, Users, BarChart3, Wallet, Settings, Plus, Trash2, Pencil, ImagePlus, X, AlertTriangle } from 'lucide-react';
import { DashLayout, PageHead, Stat, Panel, Table, BarChart, HBars, useLoad } from '@/components/dash';
import { api, get, post, put, patch, del, errMsg, mediaUrl } from '@/lib/api';
import { StatusBadge, Skeleton, Spinner } from '@/components/ui';
import { money, num, dateFmt, dateTime, titleCase, shortMoney } from '@/lib/format';
import { useApp } from '@/state/AppState';

export const SellerLayout = () => <DashLayout role="seller" title="Seller" links={[
  { to: '/seller', label: 'Overview', icon: LayoutDashboard, end: true }, { to: '/seller/products', label: 'Products', icon: Package }, { to: '/seller/inventory', label: 'Inventory', icon: Boxes },
  { to: '/seller/orders', label: 'Orders', icon: ClipboardList }, { to: '/seller/customers', label: 'Customers', icon: Users }, { to: '/seller/reports', label: 'Reports', icon: BarChart3 },
  { to: '/seller/earnings', label: 'Earnings', icon: Wallet }, { to: '/seller/store', label: 'Store profile', icon: Settings }]} />;

const Loading = () => <div className="space-y-4"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>;

export function SellerOverview() {
  const { data: d } = useLoad(() => get('/api/seller/overview'));
  if (!d) return <Loading />;
  const unverified = d.seller?.verification_status !== 'verified';
  return (
    <>
      <PageHead title="Sales overview" sub="Live numbers from your store" />
      {unverified && <div className="mb-5 flex gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-100"><AlertTriangle size={20} className="shrink-0" /><p>Your store is <b>{d.seller?.verification_status}</b>. Products you add stay hidden until an administrator verifies your store and approves them.</p></div>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label="Revenue" value={money(d.totals.revenue)} accent /><Stat label="Orders" value={num(d.totals.orders)} /><Stat label="Units sold" value={num(d.totals.units)} /><Stat label="Available earnings" value={money(d.earnings.available)} hint={`${money(d.earnings.pending)} pending`} /></div>
      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label="Products" value={num(d.products.total)} hint={`${d.products.approved ?? 0} live · ${d.products.pending ?? 0} pending`} /><Stat label="Low stock" value={num(d.low_stock)} hint={d.low_stock ? 'Needs restock' : 'All good'} /><Stat label="Commission rate" value={`${Math.round((d.seller?.commission_rate ?? 0) * 100)}%`} /><Stat label="Commission paid" value={money(d.earnings.commission)} /></div>
      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Panel title="Revenue — last 14 days" className="lg:col-span-2"><BarChart data={d.daily} valueKey="revenue" labelKey="day" format={shortMoney} /></Panel>
        <Panel title="Recent orders">{d.recent_orders.length === 0 ? <p className="py-6 text-center text-sm text-white/40">No orders yet</p> : <ul className="space-y-3">{d.recent_orders.map((o: any) => <li key={o.id}><Link to="/seller/orders" className="flex items-center justify-between gap-2 text-sm"><span><span className="font-mono text-teal-300">{o.order_number}</span><br /><span className="text-xs text-white/45">{dateFmt(o.created_at)}</span></span><span className="text-right font-semibold">{money(o.amount)}<br /><StatusBadge status={o.status} /></span></Link></li>)}</ul>}</Panel>
      </div>
    </>
  );
}

export function SellerProducts() {
  const { data, reload } = useLoad(() => get('/api/seller/products'));
  const { toast } = useApp();
  const remove = async (p: any) => { if (!confirm(`Delete "${p.name}"? Products with past orders are archived instead.`)) return; try { const r = await del<any>(`/api/seller/products/${p.id}`); toast(r.archived ? 'Archived (has order history)' : 'Product deleted'); reload(); } catch (e) { toast(errMsg(e), 'err'); } };
  return (
    <>
      <PageHead title="Products" sub="New and edited products are reviewed by an administrator" action={<Link to="/seller/products/new" className="btn-teal"><Plus size={16} /> Add product</Link>} />
      <Panel>{!data ? <Skeleton className="h-48" /> : <Table head={['Product', 'Price', 'Stock', 'Sold', 'Status', '']} empty={data.products.length ? undefined : 'No products yet. Add your first one!'}>
        {data.products.map((p: any) => <tr key={p.id}><td className="td"><div className="flex items-center gap-3"><div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-black">{p.image && <img src={mediaUrl(p.image)} alt="" className="h-full w-full object-cover" />}</div><div><div className="font-medium">{p.name}</div><div className="text-xs text-white/40">{p.sku} · {p.category}</div></div></div></td>
          <td className="td">{money(p.discount_price ?? p.price)}</td><td className={`td ${p.stock <= 5 ? 'text-amber-300' : ''}`}>{p.stock}</td><td className="td">{p.sold_count}</td><td className="td"><StatusBadge status={p.status} /></td>
          <td className="td"><div className="flex justify-end gap-1"><Link to={`/seller/products/${p.id}`} aria-label={`Edit ${p.name}`} className="rounded-lg p-2 text-white/60 hover:bg-white/10 hover:text-teal-300"><Pencil size={15} /></Link><button onClick={() => remove(p)} aria-label={`Delete ${p.name}`} className="rounded-lg p-2 text-white/60 hover:bg-red-500/10 hover:text-red-400"><Trash2 size={15} /></button></div></td></tr>)}</Table>}</Panel>
    </>
  );
}

interface VarRow { id?: number; color: string; color_hex: string; size: string; price_delta: number; quantity: number }

export function ProductForm() {
  const { id } = useParams();
  const nav = useNavigate();
  const { toast } = useApp();
  const editing = !!id && id !== 'new';
  const [cats, setCats] = useState<any[]>([]); const [brands, setBrands] = useState<any[]>([]);
  const [f, setF] = useState({ name: '', description: '', category_id: 0, brand_id: 0, new_brand: '', price: 0, discount_price: '' as string | number, sku: '', flash: '' });
  const [specs, setSpecs] = useState<[string, string][]>([['', '']]);
  const [images, setImages] = useState<string[]>([]);
  const [variants, setVariants] = useState<VarRow[]>([{ color: '', color_hex: '', size: '', price_delta: 0, quantity: 10 }]);
  const [busy, setBusy] = useState(false); const [up, setUp] = useState(false); const [loaded, setLoaded] = useState(!editing); const [err, setErr] = useState('');

  useEffect(() => {
    get('/api/catalog/facets').then((r) => { setCats(r.categories); setBrands(r.brands); });
    if (editing) get(`/api/seller/products/${id}`).then(({ product: p, images: im, variants: v }) => {
      setF({ name: p.name, description: p.description, category_id: p.category_id, brand_id: p.brand_id ?? 0, new_brand: '', price: p.price, discount_price: p.discount_price ?? '', sku: p.sku, flash: p.flash_sale_ends_at ? p.flash_sale_ends_at.slice(0, 16) : '' });
      const sp = Object.entries(p.specs) as [string, string][]; setSpecs(sp.length ? sp : [['', '']]); setImages(im);
      setVariants(v.map((x: any) => ({ id: x.id, color: x.color ?? '', color_hex: x.color_hex ?? '', size: x.size ?? '', price_delta: x.price_delta, quantity: x.quantity }))); setLoaded(true);
    }).catch(() => { toast('Product not found', 'err'); nav('/seller/products'); });
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const upload = async (files: FileList | null) => {
    if (!files?.length) return; setUp(true);
    for (const file of Array.from(files).slice(0, 8 - images.length)) {
      const fd = new FormData(); fd.append('file', file);
      try { const r = await api<{ url: string }>('/api/media/upload', { method: 'POST', form: fd }); setImages((x) => [...x, r.url]); } catch (e) { toast(`${file.name}: ${errMsg(e)}`, 'err'); }
    }
    setUp(false);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    const payload = {
      name: f.name, description: f.description, category_id: Number(f.category_id), brand_id: f.brand_id ? Number(f.brand_id) : null, new_brand: f.new_brand || undefined, price: Number(f.price),
      discount_price: f.discount_price === '' ? null : Number(f.discount_price), sku: editing ? undefined : f.sku || undefined,
      specs: Object.fromEntries(specs.filter(([k, v]) => k.trim() && v.trim())), images, flash_sale_ends_at: f.flash ? new Date(f.flash).toISOString() : null,
      variants: variants.map((v) => ({ id: v.id, color: v.color || null, color_hex: v.color && /^#[0-9a-f]{6}$/i.test(v.color_hex) ? v.color_hex : null, size: v.size || null, price_delta: Number(v.price_delta) || 0, quantity: Number(v.quantity) || 0 })),
    };
    try { const r = editing ? await put<any>(`/api/seller/products/${id}`, payload) : await post<any>('/api/seller/products', payload); toast(editing ? (r.status === 'pending' ? 'Saved — sent for re-approval' : 'Product updated') : r.message); nav('/seller/products'); }
    catch (er) { setErr(errMsg(er)); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    setBusy(false);
  };
  if (!loaded) return <Loading />;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const setV = (i: number, k: keyof VarRow, v: string | number) => setVariants(variants.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  return (
    <form onSubmit={submit} className="max-w-4xl space-y-5">
      <PageHead title={editing ? 'Edit product' : 'Add product'} />
      {err && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{err}</p>}
      <Panel title="Basics"><div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className="label">Product name</label><input className="input" required minLength={3} value={f.name} onChange={set('name')} /></div>
        <div className="sm:col-span-2"><label className="label">Description</label><textarea className="input min-h-[110px]" required minLength={10} value={f.description} onChange={set('description')} /></div>
        <div><label className="label">Category</label><select className="input" required value={f.category_id} onChange={set('category_id')}><option value="" className="bg-ink-800">Select…</option>{cats.map((c) => <option key={c.id} value={c.id} className="bg-ink-800">{c.name}</option>)}</select></div>
        <div><label className="label">Brand</label><select className="input" value={f.brand_id} onChange={set('brand_id')}><option value={0} className="bg-ink-800">No brand</option>{brands.map((b) => <option key={b.id} value={b.id} className="bg-ink-800">{b.name}</option>)}</select><input className="input mt-2" placeholder="…or type a new brand" value={f.new_brand} onChange={set('new_brand')} /></div>
        <div><label className="label">Price (TSh)</label><input className="input" type="number" min={1} required value={f.price || ''} onChange={set('price')} /></div>
        <div><label className="label">Discount price (optional)</label><input className="input" type="number" min={0} value={f.discount_price} onChange={set('discount_price')} /></div>
        <div><label className="label">SKU {editing && '(fixed)'}</label><input className="input" disabled={editing} placeholder="Auto-generated if empty" value={f.sku} onChange={set('sku')} /></div>
        <div><label className="label">Flash sale ends (optional)</label><input className="input" type="datetime-local" value={f.flash} onChange={set('flash')} /></div>
      </div></Panel>

      <Panel title="Images" action={<span className="text-xs text-white/40">{images.length}/8 · JPEG, PNG or WebP, max 5 MB</span>}>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {images.map((u, i) => <div key={u + i} className="group relative aspect-square overflow-hidden rounded-xl border border-white/10 bg-black"><img src={mediaUrl(u)} alt="" className="h-full w-full object-cover" />{i === 0 && <span className="absolute left-1 top-1 rounded bg-teal-400 px-1.5 text-[9px] font-bold text-ink-950">MAIN</span>}<button type="button" onClick={() => setImages(images.filter((_, j) => j !== i))} aria-label="Remove image" className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/70 text-white opacity-0 transition group-hover:opacity-100 focus:opacity-100"><X size={13} /></button></div>)}
          {images.length < 8 && <label className="grid aspect-square cursor-pointer place-items-center rounded-xl border border-dashed border-white/20 text-white/45 transition hover:border-teal-400/60 hover:text-teal-300">{up ? <Spinner /> : <div className="text-center"><ImagePlus className="mx-auto" size={22} /><span className="text-[11px]">Upload</span></div>}<input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(e) => { upload(e.target.files); e.target.value = ''; }} /></label>}
        </div></Panel>

      <Panel title="Variants & stock" action={<button type="button" onClick={() => setVariants([...variants, { color: '', color_hex: '', size: '', price_delta: 0, quantity: 10 }])} className="btn-ghost !py-1.5 text-xs"><Plus size={14} /> Add variant</button>}>
        <div className="space-y-2.5">{variants.map((v, i) => <div key={i} className="grid grid-cols-2 gap-2 rounded-xl border border-white/[0.07] p-3 sm:grid-cols-[1fr_90px_1fr_1fr_1fr_auto]">
          <input className="input" placeholder="Colour" aria-label="Colour" value={v.color} onChange={(e) => setV(i, 'color', e.target.value)} /><input type="color" aria-label="Colour swatch" className="h-[42px] w-full cursor-pointer rounded-xl border border-white/10 bg-ink-900 p-1" value={/^#[0-9a-f]{6}$/i.test(v.color_hex) ? v.color_hex : '#222222'} onChange={(e) => setV(i, 'color_hex', e.target.value)} />
          <input className="input" placeholder="Size" aria-label="Size" value={v.size} onChange={(e) => setV(i, 'size', e.target.value)} /><input className="input" type="number" placeholder="Price +/-" aria-label="Price adjustment" value={v.price_delta} onChange={(e) => setV(i, 'price_delta', e.target.value)} />
          <input className="input" type="number" min={0} placeholder="Stock" aria-label="Stock quantity" required value={v.quantity} onChange={(e) => setV(i, 'quantity', e.target.value)} /><button type="button" disabled={variants.length === 1} onClick={() => setVariants(variants.filter((_, j) => j !== i))} aria-label="Remove variant" className="rounded-lg p-2 text-white/50 hover:text-red-400 disabled:opacity-20"><Trash2 size={16} /></button></div>)}</div>
        <p className="mt-2 text-xs text-white/40">Leave colour/size empty for a product with a single option.</p></Panel>

      <Panel title="Specifications" action={<button type="button" onClick={() => setSpecs([...specs, ['', '']])} className="btn-ghost !py-1.5 text-xs"><Plus size={14} /> Add row</button>}>
        <div className="space-y-2">{specs.map(([k, v], i) => <div key={i} className="grid grid-cols-[1fr_1.5fr_auto] gap-2"><input className="input" placeholder="e.g. Battery" aria-label="Spec name" value={k} onChange={(e) => setSpecs(specs.map((s, j) => (j === i ? [e.target.value, s[1]] : s)))} /><input className="input" placeholder="e.g. 5000mAh" aria-label="Spec value" value={v} onChange={(e) => setSpecs(specs.map((s, j) => (j === i ? [s[0], e.target.value] : s)))} /><button type="button" onClick={() => setSpecs(specs.filter((_, j) => j !== i))} aria-label="Remove row" className="p-2 text-white/40 hover:text-red-400"><X size={16} /></button></div>)}</div></Panel>

      <div className="flex gap-3"><button disabled={busy || up || images.length === 0} className="btn-teal !px-8">{busy ? <Spinner /> : editing ? 'Save changes' : 'Submit for approval'}</button><Link to="/seller/products" className="btn-ghost">Cancel</Link>{images.length === 0 && <span className="self-center text-xs text-white/40">Add at least one image</span>}</div>
    </form>
  );
}

export function SellerInventory() {
  const { data, reload } = useLoad(() => get('/api/seller/inventory'));
  const { toast } = useApp();
  const [edit, setEdit] = useState<Record<number, string>>({});
  const save = async (it: any) => { const q = Number(edit[it.variant_id]); if (!Number.isInteger(q) || q < 0) return; try { await patch(`/api/seller/inventory/${it.variant_id}`, { quantity: q }); toast('Stock updated'); setEdit(({ [it.variant_id]: _, ...r }) => r); reload(); } catch (e) { toast(errMsg(e), 'err'); } };
  return <><PageHead title="Inventory" sub="Low-stock items are shown first" /><Panel>{!data ? <Skeleton className="h-48" /> : <Table head={['Product', 'Option', 'SKU', 'In stock', 'Update']} empty={data.items.length ? undefined : 'No inventory yet'}>{data.items.map((it: any) => { const low = it.quantity <= it.low_stock_threshold; return <tr key={it.variant_id}><td className="td font-medium">{it.name}</td><td className="td text-white/60">{[it.color, it.size].filter(Boolean).join(' / ') || '—'}</td><td className="td font-mono text-xs text-white/45">{it.sku}</td><td className="td"><span className={low ? 'badge-warn' : ''}>{it.quantity}{low ? ' · low' : ''}</span></td><td className="td"><div className="flex gap-2"><input type="number" min={0} aria-label={`New stock for ${it.name}`} className="input !w-24 !py-1.5" value={edit[it.variant_id] ?? ''} placeholder={String(it.quantity)} onChange={(e) => setEdit({ ...edit, [it.variant_id]: e.target.value })} /><button disabled={edit[it.variant_id] === undefined || edit[it.variant_id] === ''} onClick={() => save(it)} className="btn-ghost !py-1.5 text-xs">Save</button></div></td></tr>; })}</Table>}</Panel></>;
}

const NEXT: Record<string, string[]> = { confirmed: ['processing', 'cancelled'], processing: ['packed', 'cancelled'], packed: ['dispatched', 'cancelled'], dispatched: ['out_for_delivery'], out_for_delivery: ['delivered'], delivered: ['returned'] };

export function SellerOrders() {
  const [status, setStatus] = useState('');
  const { data, reload } = useLoad(() => get(`/api/seller/orders${status ? `?status=${status}` : ''}`), [status]);
  const [open, setOpen] = useState<number | null>(null);
  return (
    <><PageHead title="Orders" sub="Update fulfilment as you pack and ship" action={<select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className="input !w-auto"><option value="" className="bg-ink-800">All statuses</option>{['confirmed', 'processing', 'packed', 'dispatched', 'out_for_delivery', 'delivered', 'cancelled', 'returned'].map((s) => <option key={s} value={s} className="bg-ink-800">{titleCase(s)}</option>)}</select>} />
      <Panel>{!data ? <Skeleton className="h-48" /> : <Table head={['Order', 'Date', 'Ship to', 'Amount', 'Payment', 'Fulfilment', '']} empty={data.orders.length ? undefined : 'No orders yet'}>
        {data.orders.map((o: any) => <Fragment key={o.id}><tr><td className="td font-mono text-teal-300">{o.order_number}</td><td className="td text-white/60">{dateFmt(o.created_at)}</td><td className="td text-white/70">{o.ship_name}<br /><span className="text-xs text-white/40">{o.ship_city}</span></td><td className="td font-semibold">{money(o.amount)}</td><td className="td"><StatusBadge status={o.payment_status} /></td><td className="td">{String(o.statuses).split(',').map((s) => <StatusBadge key={s} status={s} />)}</td><td className="td"><button onClick={() => setOpen(open === o.id ? null : o.id)} className="btn-ghost !py-1.5 text-xs">{open === o.id ? 'Close' : 'Manage'}</button></td></tr>
          {open === o.id && <tr><td colSpan={7} className="bg-white/[0.02] p-4"><OrderManager id={o.id} onChanged={reload} /></td></tr>}</Fragment>)}</Table>}</Panel></>
  );
}

function OrderManager({ id, onChanged }: { id: number; onChanged: () => void }) {
  const { data, reload } = useLoad(() => get(`/api/seller/orders/${id}`));
  const { toast } = useApp();
  const [note, setNote] = useState(''); const [carrier, setCarrier] = useState(''); const [ref, setRef] = useState(''); const [busy, setBusy] = useState('');
  if (!data) return <Skeleton className="h-24" />;
  const cur = data.items[0]?.fulfilment_status as string;
  const move = async (s: string) => { setBusy(s); try { await patch(`/api/seller/orders/${id}/status`, { status: s, note: note || undefined, carrier: carrier || undefined, tracking_ref: ref || undefined }); toast(`Marked ${titleCase(s)}`); setNote(''); reload(); onChanged(); } catch (e) { toast(errMsg(e), 'err'); } setBusy(''); };
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div><h3 className="mb-2 text-sm font-semibold">Your items</h3><ul className="space-y-2 text-sm">{data.items.map((i: any) => <li key={i.id} className="flex justify-between gap-3"><span>{i.product_name} <span className="text-white/45">{i.variant_label} ×{i.quantity}</span></span><StatusBadge status={i.fulfilment_status} /></li>)}</ul>
        <h3 className="mb-1 mt-4 text-sm font-semibold">Deliver to</h3><p className="text-sm text-white/65">{data.order.ship_name} · {data.order.ship_phone}<br />{data.order.ship_line1}, {data.order.ship_city}, {data.order.ship_region}{data.order.notes && <><br /><i>“{data.order.notes}”</i></>}</p></div>
      <div><h3 className="mb-2 text-sm font-semibold">Update status</h3>
        {(NEXT[cur] ?? []).length === 0 ? <p className="text-sm text-white/45">No further actions.</p> : <div className="space-y-2.5"><div className="grid gap-2 sm:grid-cols-3"><input className="input" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} /><input className="input" placeholder="Carrier" value={carrier} onChange={(e) => setCarrier(e.target.value)} /><input className="input" placeholder="Tracking ref" value={ref} onChange={(e) => setRef(e.target.value)} /></div>
          <div className="flex flex-wrap gap-2">{NEXT[cur].map((s) => <button key={s} disabled={!!busy} onClick={() => move(s)} className={s === 'cancelled' || s === 'returned' ? 'btn-danger' : 'btn-teal'}>{busy === s ? <Spinner /> : titleCase(s)}</button>)}</div></div>}
        {data.order.payment_status !== 'paid' && <p className="mt-3 text-xs text-amber-300">Payment is {data.order.payment_status}. Dispatch is blocked until paid (cash on delivery excepted).</p>}</div>
    </div>
  );
}

export function SellerCustomers() {
  const { data } = useLoad(() => get('/api/seller/customers'));
  return <><PageHead title="Customers" sub="People who bought from your store" /><Panel>{!data ? <Skeleton className="h-48" /> : <Table head={['Customer', 'Phone', 'City', 'Orders', 'Total spent', 'Last order']} empty={data.customers.length ? undefined : 'No customers yet'}>{data.customers.map((c: any) => <tr key={c.id}><td className="td font-medium">{c.name}</td><td className="td text-white/60">{c.phone}</td><td className="td text-white/60">{c.city}</td><td className="td">{c.orders}</td><td className="td font-semibold">{money(c.spent)}</td><td className="td text-white/50">{dateFmt(c.last_order)}</td></tr>)}</Table>}</Panel></>;
}

export function SellerReports() {
  const [days, setDays] = useState(30);
  const { data } = useLoad(() => get(`/api/seller/reports?days=${days}`), [days]);
  return (
    <><PageHead title="Sales reports" action={<select aria-label="Period" value={days} onChange={(e) => setDays(+e.target.value)} className="input !w-auto">{[7, 14, 30, 90, 365].map((d) => <option key={d} value={d} className="bg-ink-800">Last {d} days</option>)}</select>} />
      {!data ? <Loading /> : <><div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label="Gross sales" value={money(data.summary.gross)} accent /><Stat label="Commission" value={money(data.summary.commission)} /><Stat label="Net earnings" value={money(data.summary.net)} /><Stat label="Line items" value={num(data.summary.lines)} /></div>
        <div className="mt-5 grid gap-5 lg:grid-cols-3"><Panel title="Daily revenue" className="lg:col-span-2"><BarChart data={data.daily} valueKey="revenue" labelKey="day" format={shortMoney} /></Panel><Panel title="By category"><HBars data={data.by_category} valueKey="revenue" labelKey="name" /></Panel></div>
        <Panel title="Top products" className="mt-5"><Table head={['Product', 'Units', 'Revenue']} empty={data.top_products.length ? undefined : 'No sales in this period'}>{data.top_products.map((p: any) => <tr key={p.name}><td className="td">{p.name}</td><td className="td">{p.units}</td><td className="td font-semibold">{money(p.revenue)}</td></tr>)}</Table></Panel></>}</>
  );
}

export function SellerEarnings() {
  const { data } = useLoad(() => get('/api/seller/earnings'));
  if (!data) return <Loading />;
  return (
    <><PageHead title="Earnings & commission" sub="Commission is deducted per item; earnings become available once an item is delivered" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label="Available" value={money(data.summary.available)} accent /><Stat label="Pending delivery" value={money(data.summary.pending)} /><Stat label="Paid out" value={money(data.summary.paid_out)} /><Stat label="Total commission" value={money(data.summary.commission_total)} /></div>
      <Panel title="Commission ledger" className="mt-5"><Table head={['Order', 'Date', 'Gross', 'Rate', 'Commission', 'You earn', 'Status']} empty={data.lines.length ? undefined : 'No earnings yet'}>{data.lines.map((l: any) => <tr key={l.id}><td className="td font-mono text-teal-300">{l.order_number}</td><td className="td text-white/55">{dateFmt(l.created_at)}</td><td className="td">{money(l.gross_amount)}</td><td className="td">{Math.round(l.commission_rate * 100)}%</td><td className="td text-white/60">{money(l.commission_amount)}</td><td className="td font-semibold">{money(l.net_amount)}</td><td className="td"><StatusBadge status={l.status} /></td></tr>)}</Table></Panel></>
  );
}

export function SellerStore() {
  const { data, reload } = useLoad(() => get('/api/seller/store'));
  const { toast } = useApp();
  const [f, setF] = useState<any>(null); const [busy, setBusy] = useState(false); const [up, setUp] = useState(false);
  useEffect(() => { if (data) setF({ name: data.store.name, description: data.store.description ?? '', logo_key: data.store.logo_key, contact_phone: data.store.contact_phone }); }, [data]);
  if (!data || !f) return <Loading />;
  const s = data.store;
  const logo = async (file?: File) => { if (!file) return; setUp(true); const fd = new FormData(); fd.append('file', file); try { const r = await api<{ key: string }>('/api/media/upload', { method: 'POST', form: fd }); setF({ ...f, logo_key: r.key }); } catch (e) { toast(errMsg(e), 'err'); } setUp(false); };
  const save = async (e: FormEvent) => { e.preventDefault(); setBusy(true); try { await put('/api/seller/store', { name: f.name, description: f.description || undefined, logo_key: f.logo_key ?? null, contact_phone: f.contact_phone }); toast('Store updated'); reload(); } catch (er) { toast(errMsg(er), 'err'); } setBusy(false); };
  return (
    <><PageHead title="Store profile" />
      <form onSubmit={save} className="card-dark max-w-xl space-y-4 p-5 sm:p-6">
        <div className="flex items-center gap-4"><div className="grid h-20 w-20 place-items-center overflow-hidden rounded-2xl border border-white/10 bg-black">{f.logo_key ? <img src={mediaUrl(`/api/media/${f.logo_key}`)} alt="Store logo" className="h-full w-full object-cover" /> : <span className="text-xs text-white/35">No logo</span>}</div>
          <label className="btn-ghost cursor-pointer">{up ? <Spinner /> : 'Upload logo'}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => logo(e.target.files?.[0])} /></label></div>
        <div><label className="label">Store name</label><input className="input" required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
        <div><label className="label">Description</label><textarea className="input min-h-[90px]" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
        <div><label className="label">Contact phone</label><input className="input" value={f.contact_phone} onChange={(e) => setF({ ...f, contact_phone: e.target.value })} /></div>
        <div className="grid grid-cols-2 gap-3 text-sm"><div className="glass rounded-xl p-3"><div className="label">Verification</div><StatusBadge status={s.verification_status} /></div><div className="glass rounded-xl p-3"><div className="label">Commission</div>{Math.round(s.commission_rate * 100)}%</div></div>
        <p className="text-xs text-white/40">Business: {s.business_name} · Owner: {s.owner_name} · {s.contact_email}</p>
        <button disabled={busy} className="btn-teal">{busy ? <Spinner /> : 'Save store'}</button></form></>
  );
}
