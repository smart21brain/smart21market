import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, ShieldCheck, Truck, Zap, Headphones, Smartphone, Laptop, Cpu, Shirt, Footprints, Watch, Sofa, Sparkles, Router, Gamepad2, Dumbbell, Car, Camera, Printer, Package, Flame } from 'lucide-react';
import { get } from '@/lib/api';
import type { ProductCardData } from '@/lib/types';
import { ProductCard } from '@/components/ProductCard';
import { ProductSkeleton, SectionHeader, Particles, Countdown, Skeleton } from '@/components/ui';
import { mediaUrl } from '@/lib/api';
import { useSeo } from '@/lib/seo';

const ICONS: Record<string, any> = { smartphone: Smartphone, laptop: Laptop, cpu: Cpu, shirt: Shirt, footprints: Footprints, watch: Watch, sofa: Sofa, sparkles: Sparkles, router: Router, 'gamepad-2': Gamepad2, dumbbell: Dumbbell, car: Car, camera: Camera, printer: Printer, package: Package };

interface HomeData {
  trending: ProductCardData[]; best_sellers: ProductCardData[]; new_arrivals: ProductCardData[]; flash_deals: ProductCardData[]; recommended: ProductCardData[];
  categories: { id: number; name: string; slug: string; icon: string; image_url: string; count: number }[];
  brands: { id: number; name: string; slug: string; count: number }[];
}

const grid = 'grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4';

function Hero({ data }: { data: HomeData | null }) {
  const pick = (data?.trending ?? []).filter((p) => p.image).slice(0, 3);
  const floaters = [
    { cls: 'left-0 top-8 w-44 sm:w-52 rotate-[-6deg]', delay: 0 },
    { cls: 'right-0 top-0 w-48 sm:w-56 rotate-[5deg]', delay: 0.6 },
    { cls: 'left-[22%] bottom-0 w-48 sm:w-56 rotate-[2deg]', delay: 1.2 },
  ];
  return (
    <section className="relative isolate overflow-hidden" aria-labelledby="hero-title">
      <Particles />
      <div className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-teal-500/20 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 left-1/4 h-[420px] w-[420px] rounded-full bg-emerald-500/15 blur-[120px]" />
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 md:py-20 lg:grid-cols-2 lg:py-24">
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
          <span className="chip mb-5 gap-2 border-teal-400/30 bg-teal-400/10 text-teal-200"><Zap size={13} /> THE FUTURE OF SHOPPING.</span>
          <h1 id="hero-title" className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
            DISCOVER THE <span className="bg-teal-grad bg-clip-text text-transparent">FUTURE</span> OF SHOPPING.
          </h1>
          <p className="mt-5 max-w-lg text-base text-white/65 sm:text-lg">Everything you need. One extraordinary marketplace.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/shop" className="btn-teal !px-7 !py-3.5 text-sm tracking-wide">EXPLORE PRODUCTS <ArrowRight size={16} /></Link>
            <Link to="/flash-deals" className="btn-ghost !px-7 !py-3.5 text-sm tracking-wide">DISCOVER DEALS</Link>
          </div>
          <dl className="mt-10 grid max-w-md grid-cols-3 gap-4">
            {[['15', 'Categories'], ['Verified', 'Sellers'], ['Secure', 'Payments']].map(([a, b]) => <div key={b}><dt className="font-display text-xl font-bold text-teal-300">{a}</dt><dd className="text-xs text-white/50">{b}</dd></div>)}
          </dl>
        </motion.div>

        <div className="relative mx-auto h-[360px] w-full max-w-[520px] sm:h-[440px]" aria-hidden="true">
          <div className="absolute inset-6 rounded-[2.5rem] border border-teal-400/15 bg-gradient-to-br from-teal-400/10 to-transparent" />
          {floaters.map((f, i) => {
            const p = pick[i];
            return (
              <motion.div key={i} className={`absolute ${f.cls}`} initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1, y: [0, -12, 0] }} transition={{ opacity: { delay: 0.2 + i * 0.15 }, scale: { delay: 0.2 + i * 0.15 }, y: { repeat: Infinity, duration: 6, delay: f.delay, ease: 'easeInOut' } }}>
                <div className="glass overflow-hidden rounded-2xl p-2 shadow-glow">
                  {p?.image ? <img src={mediaUrl(p.image)} alt="" className="aspect-square w-full rounded-xl object-cover" {...(i === 0 ? ({ fetchpriority: 'high' } as object) : {})} /> : <Skeleton className="aspect-square w-full" />}
                  <div className="px-1 pb-1 pt-2"><div className="truncate text-xs font-semibold">{p?.name ?? '…'}</div><div className="text-[11px] text-teal-300">{p ? `TSh ${(p.sale_price ?? p.price).toLocaleString()}` : ''}</div></div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function Perks() {
  const items = [[Truck, 'Fast delivery', 'Across Tanzania'], [ShieldCheck, 'Secure payments', 'Verified server-side'], [Headphones, 'Real support', 'We are here to help'], [Zap, 'Flash deals', 'New offers every week']] as const;
  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6" aria-label="Why shop with us">
      <div className="glass grid grid-cols-2 gap-4 rounded-2xl p-4 md:grid-cols-4 md:p-5">
        {items.map(([I, t, s]) => <div key={t} className="flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal-400/10 text-teal-300"><I size={19} /></span><div><div className="text-sm font-semibold">{t}</div><div className="text-xs text-white/50">{s}</div></div></div>)}
      </div>
    </section>
  );
}

function Row({ title, subtitle, to, items, timer = false }: { title: string; subtitle?: string; to: string; items: ProductCardData[] | null; timer?: boolean }) {
  return (
    <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6" aria-label={title}>
      <SectionHeader title={title} subtitle={subtitle} to={to} />
      <div className={grid}>{items ? items.slice(0, 8).map((p) => <ProductCard key={p.id} p={p} showTimer={timer} />) : Array.from({ length: 4 }, (_, i) => <ProductSkeleton key={i} />)}</div>
    </section>
  );
}

export default function Home() {
  const [data, setData] = useState<HomeData | null>(null);
  const [error, setError] = useState('');
  useSeo({ title: 'SMART21MARKET — THE FUTURE OF SHOPPING.', description: 'Everything you need. One extraordinary marketplace.' });
  useEffect(() => { get<HomeData>('/api/catalog/home').then(setData).catch(() => setError('We could not load the store right now. Please refresh.')); }, []);

  return (
    <>
      <Hero data={data} />
      <Perks />
      {error && <p role="alert" className="mx-auto mt-8 max-w-7xl px-6 text-center text-red-300">{error}</p>}

      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6" aria-label="Shop by category">
        <SectionHeader title="Shop by category" subtitle="Everything you need, in one place" to="/categories" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
          {(data?.categories ?? Array.from({ length: 15 }, () => null)).map((c, i) => {
            if (!c) return <Skeleton key={i} className="aspect-[4/3]" />;
            const I = ICONS[c.icon] ?? Package;
            return (
              <motion.div key={c.id} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: (i % 5) * 0.05 }}>
                <Link to={`/shop?category=${c.slug}`} className="group card-dark relative block aspect-[4/3] overflow-hidden hover:border-teal-400/50 hover:shadow-glow">
                  <img src={mediaUrl(c.image_url)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-50 transition duration-500 group-hover:scale-110 group-hover:opacity-70" />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/40 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-3.5"><span className="glass mb-2 grid h-8 w-8 place-items-center rounded-lg text-teal-300"><I size={16} /></span>
                    <div className="text-sm font-semibold leading-tight">{c.name}</div><div className="text-[11px] text-white/50">{c.count} product{c.count === 1 ? '' : 's'}</div></div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </section>

      <Row title="Trending now" subtitle="What everyone is looking at" to="/shop?sort=popular" items={data?.trending ?? null} />

      {(data?.flash_deals?.length ?? 0) > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6" aria-label="Flash sales">
          <div className="relative overflow-hidden rounded-3xl border border-teal-400/25 bg-gradient-to-br from-teal-500/15 via-ink-850 to-ink-900 p-5 sm:p-8">
            <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-teal-400/20 blur-[90px]" />
            <div className="relative mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div><span className="badge-teal mb-2 inline-flex items-center gap-1"><Flame size={12} /> Limited time</span><h2 className="section-title">Flash sales</h2><p className="mt-1 text-sm text-white/55">Grab them before the clock runs out.</p></div>
              {data!.flash_deals[0].flash_sale_ends_at && <div><div className="mb-1.5 text-xs uppercase tracking-widest text-white/45 md:text-right">Next deal ends in</div><Countdown to={data!.flash_deals[0].flash_sale_ends_at} /></div>}
            </div>
            <div className="relative grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">{data!.flash_deals.map((p) => <ProductCard key={p.id} p={p} showTimer />)}</div>
          </div>
        </section>
      )}

      <Row title="Best sellers" subtitle="Loved by our customers" to="/shop?sort=popular" items={data?.best_sellers ?? null} />
      <Row title="New arrivals" subtitle="Fresh from our sellers" to="/new-arrivals" items={data?.new_arrivals ?? null} />

      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6" aria-label="Featured brands">
        <SectionHeader title="Featured brands" to="/brands" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {(data?.brands ?? []).slice(0, 12).map((b) => (
            <Link key={b.id} to={`/shop?brand=${b.slug}`} className="card-dark group grid place-items-center px-3 py-6 text-center hover:border-teal-400/50 hover:shadow-glow">
              <span className="font-display text-lg font-bold tracking-tight text-white/80 transition group-hover:text-teal-300">{b.name}</span>
              <span className="mt-1 text-[11px] text-white/40">{b.count} product{b.count === 1 ? '' : 's'}</span>
            </Link>
          ))}
        </div>
      </section>

      <Row title="Recommended for you" subtitle="Top rated by shoppers" to="/shop?sort=rating" items={data?.recommended ?? null} />
    </>
  );
}
