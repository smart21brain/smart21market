import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, ShoppingBag, Zap, Minus, Plus, Truck, ShieldCheck, RotateCcw, ChevronLeft, ChevronRight, Check, Store } from 'lucide-react';
import { get, post, errMsg, mediaUrl } from '@/lib/api';
import type { ProductCardData } from '@/lib/types';
import { ProductCard } from '@/components/ProductCard';
import { Skeleton, Stars, Countdown, SectionHeader, Spinner } from '@/components/ui';
import { money, discountPct, dateFmt } from '@/lib/format';
import { useApp } from '@/state/AppState';
import { useSeo } from '@/lib/seo';

interface Variant { id: number; sku: string; color: string | null; color_hex: string | null; size: string | null; price_delta: number; stock: number }
interface Detail {
  product: { id: number; slug: string; name: string; description: string; sku: string; price: number; sale_price: number | null; brand: string | null; brand_slug: string | null; category: string; category_slug: string; store: { id: number; name: string; slug: string }; rating: number; rating_count: number; sold: number; flash_sale_ends_at: string | null; is_sample: boolean; specs: Record<string, string> };
  images: { url: string; alt: string }[]; variants: Variant[];
  reviews: { id: number; rating: number; title: string | null; body: string | null; verified_purchase: number; created_at: string; author: string }[];
  rating_distribution: Record<string, number>; related: ProductCardData[];
}

export default function Product() {
  const { slug } = useParams();
  const nav = useNavigate();
  const { addToCart, wishlist, toggleWishlist, toast, user } = useApp();
  const [d, setD] = useState<Detail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [img, setImg] = useState(0);
  const [color, setColor] = useState<string | null>(null);
  const [size, setSize] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState<'cart' | 'buy' | null>(null);
  const [tab, setTab] = useState<'description' | 'specs' | 'reviews'>('description');
  const [zoom, setZoom] = useState(false);

  useEffect(() => {
    setD(null); setNotFound(false); setImg(0); setQty(1);
    get<Detail>(`/api/catalog/products/${slug}`).then((r) => {
      setD(r);
      const first = r.variants.find((v) => v.stock > 0) ?? r.variants[0];
      setColor(first?.color ?? null); setSize(first?.size ?? null);
    }).catch(() => setNotFound(true));
  }, [slug]);

  const colors = useMemo(() => [...new Map((d?.variants ?? []).filter((v) => v.color).map((v) => [v.color, v.color_hex])).entries()], [d]);
  const sizes = useMemo(() => [...new Set((d?.variants ?? []).map((v) => v.size).filter(Boolean))] as string[], [d]);
  const variant = useMemo(() => d?.variants.find((v) => (v.color ?? null) === color && (v.size ?? null) === size), [d, color, size]);
  const sizeAvailable = (s: string) => d?.variants.some((v) => v.size === s && (v.color ?? null) === color && v.stock > 0);

  const p = d?.product;
  const unit = p && variant ? (p.sale_price ?? p.price) + variant.price_delta : p ? (p.sale_price ?? p.price) : 0;
  const orig = p && variant ? p.price + variant.price_delta : p?.price ?? 0;
  const pct = p ? discountPct(p.price, p.sale_price) : 0;
  const stock = variant?.stock ?? 0;

  useSeo({
    title: p ? `${p.name} — SMART21MARKET` : 'Product — SMART21MARKET',
    description: p ? p.description.slice(0, 155) : undefined,
    image: d?.images[0]?.url ? mediaUrl(d.images[0].url) : undefined,
    type: 'product',
    jsonLd: p && d ? {
      '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.description, sku: p.sku,
      image: d.images.map((i) => window.location.origin + mediaUrl(i.url)), brand: p.brand ? { '@type': 'Brand', name: p.brand } : undefined,
      ...(p.rating_count > 0 ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: p.rating, reviewCount: p.rating_count } } : {}),
      offers: { '@type': 'Offer', priceCurrency: 'TZS', price: p.sale_price ?? p.price, availability: d.variants.some((v) => v.stock > 0) ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', url: window.location.href },
    } : null,
  });

  if (notFound) return <div className="mx-auto max-w-xl px-4 py-24 text-center"><h1 className="font-display text-3xl font-bold">Product not found</h1><p className="mt-2 text-white/55">It may have been removed or is not available yet.</p><Link to="/shop" className="btn-teal mt-6">Back to shop</Link></div>;
  if (!d || !p) return <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-2"><Skeleton className="aspect-square" /><div className="space-y-4"><Skeleton className="h-8 w-3/4" /><Skeleton className="h-5 w-1/3" /><Skeleton className="h-24" /><Skeleton className="h-12" /></div></div>;

  const act = async (kind: 'cart' | 'buy') => {
    if (!variant) { toast('Please choose your options', 'err'); return; }
    setBusy(kind);
    const ok = await addToCart(variant.id, qty);
    setBusy(null);
    if (!ok) return;
    if (kind === 'buy') nav(user ? '/checkout' : '/cart'); else toast(`${p.name} added to cart`);
  };

  const review = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try { await post(`/api/catalog/products/${p.id}/reviews`, { rating: Number(f.get('rating')), title: String(f.get('title') || '') || undefined, body: String(f.get('body') || '') || undefined }); toast('Thanks for your review!'); const r = await get<Detail>(`/api/catalog/products/${slug}`); setD(r); (e.target as HTMLFormElement).reset(); }
    catch (err) { toast(errMsg(err), 'err'); }
  };

  const total = Object.values(d.rating_distribution).reduce((a, b) => a + b, 0);
  const prev = () => setImg((i) => (i - 1 + d.images.length) % d.images.length);
  const next = () => setImg((i) => (i + 1) % d.images.length);

  return (
    <div className="mx-auto max-w-7xl px-4 py-5 pb-28 sm:px-6 sm:py-8 md:pb-8">
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-white/50">
        <Link to="/" className="hover:text-teal-300">Home</Link>/<Link to={`/shop?category=${p.category_slug}`} className="hover:text-teal-300">{p.category}</Link>/<span className="text-white/80">{p.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
        {/* gallery */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <div className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-black">
            <AnimatePresence mode="wait">
              <motion.img key={img} src={mediaUrl(d.images[img]?.url)} alt={d.images[img]?.alt || p.name} initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}
                onClick={() => setZoom(!zoom)} className={`aspect-square w-full cursor-zoom-in object-cover transition-transform duration-500 ${zoom ? 'scale-150 cursor-zoom-out' : ''}`} {...({ fetchpriority: 'high' } as object)} />
            </AnimatePresence>
            {pct > 0 && <span className="absolute left-4 top-4 rounded-lg bg-teal-grad px-3 py-1 text-sm font-bold text-ink-950 shadow-glow">-{pct}%</span>}
            <button onClick={() => toggleWishlist(p.id)} aria-label="Toggle wishlist" aria-pressed={wishlist.has(p.id)} className="glass absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full"><Heart size={18} className={wishlist.has(p.id) ? 'fill-teal-400 text-teal-400' : ''} /></button>
            {d.images.length > 1 && <>
              <button onClick={prev} aria-label="Previous image" className="glass absolute left-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full"><ChevronLeft size={18} /></button>
              <button onClick={next} aria-label="Next image" className="glass absolute right-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full"><ChevronRight size={18} /></button>
              <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5">{d.images.map((_, i) => <button key={i} onClick={() => setImg(i)} aria-label={`Image ${i + 1}`} className={`h-1.5 rounded-full transition-all ${i === img ? 'w-6 bg-teal-400 shadow-glow' : 'w-1.5 bg-white/40'}`} />)}</div></>}
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2.5">{d.images.map((im, i) => <button key={i} onClick={() => setImg(i)} aria-label={`View image ${i + 1}`} className={`overflow-hidden rounded-xl border-2 bg-black transition ${i === img ? 'border-teal-400 shadow-glow' : 'border-transparent opacity-60 hover:opacity-100'}`}><img src={mediaUrl(im.url)} alt="" loading="lazy" className="aspect-square w-full object-cover" /></button>)}</div>
        </div>

        {/* info */}
        <div>
          {p.brand && <Link to={`/shop?brand=${p.brand_slug}`} className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-300 hover:underline">{p.brand}</Link>}
          <h1 className="mt-1 font-display text-2xl font-bold leading-tight sm:text-4xl">{p.name}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm"><Stars value={p.rating} count={p.rating_count} size={16} /><span className="text-white/35">|</span><span className="text-white/55">{p.sold} sold</span><span className="text-white/35">|</span><span className="text-white/55">SKU {variant?.sku ?? p.sku}</span></div>
          {p.is_sample && <p className="mt-3 rounded-lg border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">Sample product — demonstration data, not a real item for sale.</p>}

          <div className="mt-5 flex flex-wrap items-baseline gap-3"><span className="font-display text-3xl font-extrabold text-white sm:text-4xl">{money(unit)}</span>
            {unit < orig && <><span className="text-lg text-white/40 line-through">{money(orig)}</span><span className="badge-teal">Save {money(orig - unit)}</span></>}</div>
          {p.flash_sale_ends_at && new Date(p.flash_sale_ends_at) > new Date() && <div className="mt-4 flex flex-wrap items-center gap-3"><span className="badge-warn">Flash sale ends in</span><Countdown to={p.flash_sale_ends_at} compact /></div>}

          {colors.length > 0 && <div className="mt-6"><div className="label">Colour: <span className="normal-case tracking-normal text-white">{color}</span></div>
            <div className="flex flex-wrap gap-3">{colors.map(([c, hex]) => <button key={c} onClick={() => { setColor(c); if (size && !d.variants.some((v) => v.color === c && v.size === size && v.stock > 0)) setSize(d.variants.find((v) => v.color === c && v.stock > 0)?.size ?? size); }} aria-label={c!} aria-pressed={color === c} title={c!}
              style={{ background: hex ?? '#222' }} className={`relative h-9 w-9 rounded-full border-2 transition ${color === c ? 'scale-110 border-teal-400 shadow-glow' : 'border-white/20 hover:border-white/50'}`}>{color === c && <Check size={14} className="absolute inset-0 m-auto text-white mix-blend-difference" />}</button>)}</div></div>}

          {sizes.length > 0 && <div className="mt-5"><div className="label">Size</div>
            <div className="flex flex-wrap gap-2">{sizes.map((s) => { const ok = sizeAvailable(s); return <button key={s} disabled={!ok} onClick={() => setSize(s)} aria-pressed={size === s} className={`min-w-[48px] rounded-xl border px-3.5 py-2 text-sm font-medium transition ${size === s ? 'border-teal-400 bg-teal-400/15 text-teal-200 shadow-glow' : 'border-white/12 text-white/75 hover:border-white/40'} ${!ok ? 'cursor-not-allowed line-through opacity-30' : ''}`}>{s}</button>; })}</div></div>}

          <div className="mt-6 flex items-center gap-4">
            <div className="glass flex items-center rounded-xl"><button onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Decrease quantity" className="p-3 hover:text-teal-300"><Minus size={15} /></button><span className="w-10 text-center font-semibold tabular-nums" aria-live="polite">{qty}</span><button onClick={() => setQty(Math.min(stock || 1, qty + 1))} aria-label="Increase quantity" className="p-3 hover:text-teal-300"><Plus size={15} /></button></div>
            <span className={`text-sm font-medium ${stock === 0 ? 'text-red-300' : stock <= 5 ? 'text-amber-300' : 'text-teal-300'}`}>{!variant ? 'Select options' : stock === 0 ? 'Out of stock' : stock <= 5 ? `Only ${stock} left!` : `In stock (${stock} available)`}</span>
          </div>

          <div className="mt-6 hidden gap-3 sm:flex">
            <button onClick={() => act('cart')} disabled={!!busy || stock === 0} className="btn-ghost flex-1 !py-3.5">{busy === 'cart' ? <Spinner /> : <><ShoppingBag size={17} /> Add to Cart</>}</button>
            <button onClick={() => act('buy')} disabled={!!busy || stock === 0} className="btn-teal flex-1 !py-3.5 tracking-wide">{busy === 'buy' ? <Spinner /> : <><Zap size={17} /> BUY NOW</>}</button>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">{[[Truck, 'Fast delivery', 'Configurable by region'], [ShieldCheck, 'Secure checkout', 'Server-verified payment'], [RotateCcw, 'Easy returns', 'Request after delivery']].map(([I, t, s]: any) => <div key={t} className="glass flex items-center gap-2.5 rounded-xl p-3"><I size={18} className="shrink-0 text-teal-300" /><div><div className="text-xs font-semibold">{t}</div><div className="text-[11px] text-white/45">{s}</div></div></div>)}</div>
          <Link to={`/shop?store=${p.store.slug}`} className="mt-4 inline-flex items-center gap-2 text-sm text-white/60 hover:text-teal-300"><Store size={15} /> Sold by <span className="font-semibold text-white/85">{p.store.name}</span></Link>
        </div>
      </div>

      {/* tabs */}
      <section className="mt-14" aria-label="Product information">
        <div role="tablist" className="mb-6 flex gap-1 border-b border-white/10">{(['description', 'specs', 'reviews'] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`relative px-5 py-3 text-sm font-semibold capitalize transition ${tab === t ? 'text-teal-300' : 'text-white/55 hover:text-white'}`}>{t === 'specs' ? 'Specifications' : t === 'reviews' ? `Reviews (${p.rating_count})` : t}{tab === t && <motion.span layoutId="ptab" className="absolute inset-x-0 -bottom-px h-0.5 bg-teal-grad shadow-glow" />}</button>)}</div>
        {tab === 'description' && <p className="max-w-3xl whitespace-pre-line leading-relaxed text-white/75">{p.description}</p>}
        {tab === 'specs' && <dl className="card-dark max-w-2xl divide-y divide-white/[0.06] overflow-hidden">{Object.entries(p.specs).length === 0 ? <p className="p-5 text-white/50">No specifications provided.</p> : Object.entries(p.specs).map(([k, v]) => <div key={k} className="grid grid-cols-3 gap-4 px-5 py-3 text-sm"><dt className="text-white/50">{k}</dt><dd className="col-span-2 font-medium">{v}</dd></div>)}</dl>}
        {tab === 'reviews' && (
          <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
            <div><div className="font-display text-5xl font-extrabold">{p.rating_count ? p.rating.toFixed(1) : '—'}</div><Stars value={p.rating} size={18} /><p className="mt-1 text-sm text-white/50">{p.rating_count} review{p.rating_count === 1 ? '' : 's'}</p>
              <div className="mt-4 space-y-1.5">{[5, 4, 3, 2, 1].map((r) => <div key={r} className="flex items-center gap-2 text-xs text-white/60"><span className="w-3">{r}</span><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-teal-grad" style={{ width: total ? `${(d.rating_distribution[r] / total) * 100}%` : 0 }} /></div><span className="w-5 text-right">{d.rating_distribution[r]}</span></div>)}</div></div>
            <div className="space-y-4">
              {user ? <form onSubmit={review} className="card-dark space-y-3 p-4"><div className="text-sm font-semibold">Write a review</div>
                <div className="flex gap-3 text-sm">{[5, 4, 3, 2, 1].map((r) => <label key={r} className="flex items-center gap-1 text-white/70"><input type="radio" name="rating" value={r} required defaultChecked={r === 5} className="accent-teal-400" />{r}★</label>)}</div>
                <input name="title" className="input" placeholder="Title (optional)" maxLength={100} /><textarea name="body" className="input min-h-[80px]" placeholder="Share your experience" maxLength={2000} /><button className="btn-teal">Submit review</button></form>
                : <p className="card-dark p-4 text-sm text-white/60">Sign in to write a review.</p>}
              {d.reviews.map((r) => <article key={r.id} className="card-dark p-4"><div className="flex items-center justify-between"><Stars value={r.rating} /><span className="text-xs text-white/40">{dateFmt(r.created_at)}</span></div>
                {r.title && <h3 className="mt-2 font-semibold">{r.title}</h3>}{r.body && <p className="mt-1 text-sm text-white/70">{r.body}</p>}
                <div className="mt-2 flex items-center gap-2 text-xs text-white/45">{r.author}{r.verified_purchase ? <span className="badge-teal">Verified purchase</span> : null}</div></article>)}
              {d.reviews.length === 0 && <p className="text-sm text-white/50">No reviews yet. Be the first!</p>}
            </div>
          </div>)}
      </section>

      {d.related.length > 0 && <section className="mt-16" aria-label="Related products"><SectionHeader title="You may also like" /><div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">{d.related.map((r) => <ProductCard key={r.id} p={r} />)}</div></section>}

      {/* mobile sticky action bar — mirrors the reference's phone screen with the big teal BUY NOW */}
      <div className="safe-bottom fixed inset-x-0 bottom-[58px] z-[55] bg-ink-900/95 backdrop-blur-xl flex items-center gap-2.5 border-t border-white/10 p-3 sm:hidden">
        <button onClick={() => act('cart')} disabled={!!busy || stock === 0} aria-label="Add to cart" className="btn-ghost !px-4 !py-3">{busy === 'cart' ? <Spinner /> : <ShoppingBag size={19} />}</button>
        <button onClick={() => act('buy')} disabled={!!busy || stock === 0} className="btn-teal flex-1 !py-3.5 text-base tracking-wide">{busy === 'buy' ? <Spinner /> : `BUY NOW · ${money(unit * qty)}`}</button>
      </div>
    </div>
  );
}
