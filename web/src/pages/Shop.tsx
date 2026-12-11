import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams, useLocation, useParams } from 'react-router-dom';
import { SlidersHorizontal, X, ChevronDown, PackageSearch, Camera } from 'lucide-react';
import { get, api, errMsg } from '@/lib/api';
import type { Facets, ProductCardData } from '@/lib/types';
import { ProductCard } from '@/components/ProductCard';
import { ProductSkeleton, Empty } from '@/components/ui';
import { money } from '@/lib/format';
import { useSeo } from '@/lib/seo';
import { useApp } from '@/state/AppState';

const SORTS = [['popular', 'Popularity'], ['newest', 'Newest'], ['price_asc', 'Price: low to high'], ['price_desc', 'Price: high to low'], ['rating', 'Top rated']];

const Switch = ({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={onChange} className="switch" data-on={on} />
);

/** Sidebar styled after the reference: toggle rows, brand list, dual-handle price slider, size chips, colour dots. */
function Filters({ facets, sp, update }: { facets: Facets | null; sp: URLSearchParams; update: (k: string, v: string | string[] | null) => void }) {
  const [open, setOpen] = useState({ cat: true, brand: true, price: true, size: true, color: true, more: true });
  const toggle = (k: keyof typeof open) => setOpen({ ...open, [k]: !open[k] });
  const list = (k: string) => sp.getAll(k).flatMap((s) => s.split(',')).filter(Boolean);
  const flip = (k: string, v: string) => { const cur = list(k); update(k, cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]); };
  const bounds = facets?.price ?? { min: 0, max: 5_000_000 };
  const lo = Math.max(bounds.min, parseInt(sp.get('min_price') ?? '') || bounds.min);
  const hi = Math.min(bounds.max, parseInt(sp.get('max_price') ?? '') || bounds.max);
  const [range, setRange] = useState<[number, number]>([lo, hi]);
  useEffect(() => setRange([lo, hi]), [lo, hi]);
  const step = Math.max(1000, Math.round((bounds.max - bounds.min) / 200 / 1000) * 1000);
  const pct = (v: number) => ((v - bounds.min) / Math.max(1, bounds.max - bounds.min)) * 100;
  const commit = () => { update('min_price', range[0] > bounds.min ? String(range[0]) : null); update('max_price', range[1] < bounds.max ? String(range[1]) : null); };

  const Group = ({ id, title, children }: { id: keyof typeof open; title: string; children: React.ReactNode }) => (
    <div className="border-b border-white/[0.07] py-4 last:border-0">
      <button onClick={() => toggle(id)} aria-expanded={open[id]} className="flex w-full items-center justify-between text-sm font-semibold"><span>{title}</span><ChevronDown size={16} className={`text-white/50 transition ${open[id] ? 'rotate-180' : ''}`} /></button>
      {open[id] && <div className="mt-3.5">{children}</div>}
    </div>
  );

  return (
    <div>
      <Group id="cat" title="Categories">
        <ul className="space-y-2.5">{(facets?.categories ?? []).map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3"><span className="truncate text-sm text-white/80">{c.name} <span className="text-white/35">({c.count})</span></span>
            <Switch on={list('category').includes(c.slug)} onChange={() => flip('category', c.slug)} label={`Filter by ${c.name}`} /></li>))}</ul>
      </Group>
      <Group id="more" title="Availability & deals">
        <ul className="space-y-2.5">
          {([['in_stock', 'In stock only'], ['on_sale', 'On sale'], ['flash', 'Flash deals']] as const).map(([k, l]) => (
            <li key={k} className="flex items-center justify-between"><span className="text-sm text-white/80">{l}</span><Switch on={sp.get(k) === '1'} onChange={() => update(k, sp.get(k) === '1' ? null : '1')} label={l} /></li>))}
          <li className="pt-1"><span className="mb-2 block text-xs uppercase tracking-wider text-white/45">Minimum rating</span>
            <div className="flex gap-1.5">{[0, 3, 4, 4.5].map((r) => { const on = (parseFloat(sp.get('min_rating') ?? '0') || 0) === r; return <button key={r} onClick={() => update('min_rating', r ? String(r) : null)} aria-pressed={on} className={`rounded-lg border px-2.5 py-1 text-xs transition ${on ? 'border-teal-400 bg-teal-400/15 text-teal-200' : 'border-white/10 text-white/65 hover:border-white/30'}`}>{r ? `${r}★+` : 'Any'}</button>; })}</div></li>
        </ul>
      </Group>
      <Group id="brand" title="Brand">
        <ul className="space-y-2.5">{(facets?.brands ?? []).map((b) => { const on = list('brand').includes(b.slug); return (
          <li key={b.id}><label className="flex cursor-pointer items-center gap-2.5 text-sm text-white/80"><input type="checkbox" checked={on} onChange={() => flip('brand', b.slug)} className="h-4 w-4 rounded accent-teal-400" />{b.name}<span className="ml-auto text-white/35">{b.count}</span></label></li>); })}</ul>
      </Group>
      <Group id="price" title="Price range">
        <div className="range-dual" aria-label="Price range">
          <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-white/10" />
          <div className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-teal-grad shadow-glow" style={{ left: `${pct(range[0])}%`, right: `${100 - pct(range[1])}%` }} />
          <input type="range" aria-label="Minimum price" min={bounds.min} max={bounds.max} step={step} value={range[0]} onChange={(e) => setRange([Math.min(+e.target.value, range[1] - step), range[1]])} onPointerUp={commit} onKeyUp={commit} />
          <input type="range" aria-label="Maximum price" min={bounds.min} max={bounds.max} step={step} value={range[1]} onChange={(e) => setRange([range[0], Math.max(+e.target.value, range[0] + step)])} onPointerUp={commit} onKeyUp={commit} />
        </div>
        <div className="mt-2 flex justify-between text-xs text-white/60"><span>{money(range[0])}</span><span>{money(range[1])}</span></div>
      </Group>
      {(facets?.sizes?.length ?? 0) > 0 && (
        <Group id="size" title="Size"><div className="flex flex-wrap gap-2">{facets!.sizes.map((s) => { const on = list('size').includes(s); return <button key={s} onClick={() => flip('size', s)} aria-pressed={on} className={`min-w-[38px] rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${on ? 'border-teal-400 bg-teal-400/15 text-teal-200 shadow-glow' : 'border-white/12 text-white/70 hover:border-white/35'}`}>{s}</button>; })}</div></Group>
      )}
      {(facets?.colors?.length ?? 0) > 0 && (
        <Group id="color" title="Colour"><div className="flex flex-wrap gap-2.5">{facets!.colors.map((c) => { const on = list('color').includes(c.color); return <button key={c.color} onClick={() => flip('color', c.color)} aria-label={c.color} aria-pressed={on} title={c.color} style={{ background: c.color_hex }} className={`h-7 w-7 rounded-full border-2 transition ${on ? 'scale-110 border-teal-400 shadow-glow' : 'border-white/20 hover:border-white/50'}`} />; })}</div></Group>
      )}
    </div>
  );
}

export default function Shop({ mode = 'all' }: { mode?: 'all' | 'flash' | 'new' }) {
  const [sp, setSp] = useSearchParams();
  const { slug } = useParams();
  const { pathname } = useLocation();
  const { toast } = useApp();
  const [facets, setFacets] = useState<Facets | null>(null);
  const [data, setData] = useState<{ products: ProductCardData[]; total: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [drawer, setDrawer] = useState(false);
  const [error, setError] = useState('');

  const effective = useMemo(() => {
    const p = new URLSearchParams(sp);
    if (slug && !p.has('category')) p.set('category', slug);
    if (mode === 'flash') p.set('flash', '1');
    if (mode === 'new' && !p.get('sort')) p.set('sort', 'newest');
    return p;
  }, [sp, mode, slug]);

  useEffect(() => { get<Facets>('/api/catalog/facets').then(setFacets).catch(() => {}); }, []);

  const qs = effective.toString();
  useEffect(() => {
    const ac = new AbortController();
    setLoading(true); setError('');
    get<{ products: ProductCardData[]; total: number }>(`/api/catalog/products?${qs}${effective.get('limit') ? '' : '&limit=12'}`, ac.signal)
      .then((d) => { setData(d); setLoading(false); })
      .catch((e) => { if (e?.name !== 'AbortError') { setError('Could not load products.'); setLoading(false); } });
    return () => ac.abort();
  }, [qs]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = useCallback((k: string, v: string | string[] | null) => {
    const n = new URLSearchParams(sp);
    n.delete(k);
    if (Array.isArray(v)) v.forEach((x) => n.append(k, x)); else if (v) n.set(k, v);
    if (k !== 'page') n.delete('page');
    setSp(n, { replace: true });
  }, [sp, setSp]);

  const title = mode === 'flash' ? 'Flash Deals' : mode === 'new' ? 'New Arrivals' : sp.get('q') ? `Results for “${sp.get('q')}”` : 'Homepage';
  useSeo({ title: `${mode === 'all' && !sp.get('q') ? 'Shop' : title} — SMART21MARKET`, description: 'Browse products from verified sellers on SMART21MARKET.' });

  const page = parseInt(sp.get('page') ?? '1') || 1;
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / 12));
  const activeCount = ['category', 'brand', 'size', 'color', 'min_price', 'max_price', 'min_rating', 'in_stock', 'on_sale'].filter((k) => sp.has(k)).length;

  const imageSearch = async () => { try { await api('/api/catalog/search/image', { method: 'POST', json: {} }); } catch (e) { toast(errMsg(e), 'err'); } };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex gap-7">
        <aside className="glass hidden h-fit w-64 shrink-0 rounded-2xl px-5 py-2 lg:sticky lg:top-24 lg:block" aria-label="Filters"><Filters facets={facets} sp={effective} update={update} /></aside>

        <section className="min-w-0 flex-1" aria-live="polite">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div><h1 className="font-display text-2xl font-bold sm:text-3xl">{title}</h1>
              <p className="mt-0.5 text-sm text-white/50">{loading ? 'Loading…' : `${data?.total ?? 0} product${data?.total === 1 ? '' : 's'}`}</p></div>
            <div className="flex items-center gap-2">
              <button onClick={imageSearch} className="btn-ghost !px-3 !py-2" aria-label="Search by image"><Camera size={15} /><span className="hidden sm:inline">Image search</span></button>
              <button onClick={() => setDrawer(true)} className="btn-ghost !px-3 !py-2 lg:hidden"><SlidersHorizontal size={15} />Filters{activeCount > 0 && <span className="ml-1 rounded-full bg-teal-400 px-1.5 text-[10px] font-bold text-ink-950">{activeCount}</span>}</button>
              <label className="flex items-center gap-2 text-sm text-white/55"><span className="hidden sm:inline">Sort by</span>
                <select value={effective.get('sort') ?? 'popular'} onChange={(e) => update('sort', e.target.value)} aria-label="Sort products" className="glass rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-teal-400/60">
                  {SORTS.map(([v, l]) => <option key={v} value={v} className="bg-ink-800">{l}</option>)}</select></label>
            </div>
          </div>

          {activeCount > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {['category', 'brand', 'size', 'color'].flatMap((k) => sp.getAll(k).flatMap((s) => s.split(',')).map((v) => <button key={k + v} onClick={() => update(k, sp.getAll(k).flatMap((s) => s.split(',')).filter((x) => x !== v))} className="chip gap-1.5 hover:border-teal-400/60">{v.replace(/-/g, ' ')} <X size={12} /></button>))}
              <button onClick={() => setSp(sp.get('q') ? { q: sp.get('q')! } : {}, { replace: true })} className="text-xs text-teal-300 hover:underline">Clear all</button>
            </div>
          )}

          {error ? <Empty title="Something went wrong" text={error} /> :
            loading ? <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <ProductSkeleton key={i} />)}</div> :
            data && data.products.length === 0 ? <Empty icon={<PackageSearch size={30} />} title="No products found" text="Try adjusting your filters or searching for something else." action={<button onClick={() => setSp({}, { replace: true })} className="btn-teal">Reset filters</button>} /> :
            <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">{data!.products.map((p, i) => <ProductCard key={p.id} p={p} highlight={i === 0 && page === 1 && pathname === '/shop' && !sp.toString()} showTimer={mode === 'flash'} />)}</div>}

          {pages > 1 && !loading && (
            <nav className="mt-8 flex items-center justify-center gap-2" aria-label="Pagination">
              <button disabled={page <= 1} onClick={() => update('page', String(page - 1))} className="btn-ghost !py-2">Previous</button>
              <span className="px-3 text-sm text-white/60">Page {page} of {pages}</span>
              <button disabled={page >= pages} onClick={() => update('page', String(page + 1))} className="btn-ghost !py-2">Next</button>
            </nav>
          )}
        </section>
      </div>

      {drawer && (
        <div className="fixed inset-0 z-[90] lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setDrawer(false)} />
          <div className="glass-strong absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-3xl px-5 pb-6 pt-4">
            <div className="mb-1 flex items-center justify-between"><h2 className="font-display text-lg font-bold">Filters</h2><button onClick={() => setDrawer(false)} aria-label="Close filters" className="rounded-lg p-1.5 hover:bg-white/10"><X size={20} /></button></div>
            <Filters facets={facets} sp={effective} update={update} />
            <button onClick={() => setDrawer(false)} className="btn-teal mt-4 w-full">Show {data?.total ?? 0} results</button>
          </div>
        </div>
      )}
    </div>
  );
}
