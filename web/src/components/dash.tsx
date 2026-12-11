import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, Navigate, Outlet } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useApp } from '@/state/AppState';
import { Skeleton } from './ui';
import { shortMoney } from '@/lib/format';
import type { Role } from '@/lib/types';
import { Logo } from './ui';
import { Link } from 'react-router-dom';
import { Home } from 'lucide-react';

export function DashLayout({ role, links, title }: { role: Role; links: { to: string; label: string; icon: any; end?: boolean }[]; title: string }) {
  const { user, authReady } = useApp();
  if (!authReady) return <div className="p-8"><Skeleton className="h-96" /></div>;
  if (!user || user.role !== role) return <Navigate to="/" replace />;
  return (
    <div className="min-h-screen md:flex">
      <aside className="glass-strong sticky top-0 z-40 border-b border-white/10 md:h-screen md:w-60 md:shrink-0 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between px-4 py-3 md:block md:py-5"><Link to="/"><Logo size="sm" /></Link><span className="badge-teal md:mt-3 md:inline-block">{title}</span></div>
        <nav aria-label={title} className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-3 md:block md:space-y-1 md:px-3">
          {links.map((l) => <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-teal-400/12 text-teal-300 ring-1 ring-teal-400/30' : 'text-white/60 hover:bg-white/5 hover:text-white'}`}><l.icon size={16} />{l.label}</NavLink>)}
          <Link to="/" className="flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium text-white/50 hover:text-white md:mt-4"><Home size={16} /> Back to store</Link>
        </nav>
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8"><Outlet /></main>
    </div>
  );
}

export function PageHead({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><h1 className="font-display text-2xl font-bold sm:text-3xl">{title}</h1>{sub && <p className="mt-0.5 text-sm text-white/50">{sub}</p>}</div>{action}</div>;
}

export function Stat({ label, value, hint, accent }: { label: string; value: string | number; hint?: string; accent?: boolean }) {
  return <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className={`card-dark p-4 ${accent ? 'border-teal-400/30 shadow-glow' : ''}`}><div className="text-[11px] font-semibold uppercase tracking-widest text-white/45">{label}</div><div className="mt-1.5 font-display text-2xl font-bold text-white">{value}</div>{hint && <div className="mt-0.5 text-xs text-white/40">{hint}</div>}</motion.div>;
}

export function Panel({ title, children, className = '', action }: { title?: string; children: ReactNode; className?: string; action?: ReactNode }) {
  return <section className={`card-dark p-4 sm:p-5 ${className}`}>{(title || action) && <div className="mb-4 flex items-center justify-between gap-3">{title && <h2 className="font-display text-base font-bold">{title}</h2>}{action}</div>}{children}</section>;
}

export function Table({ head, children, empty }: { head: string[]; children: ReactNode; empty?: string }) {
  return <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left"><thead className="border-b border-white/10"><tr>{head.map((h) => <th key={h} className="th">{h}</th>)}</tr></thead><tbody className="divide-y divide-white/[0.06]">{children}</tbody></table>{empty && <p className="py-10 text-center text-sm text-white/45">{empty}</p>}</div>;
}

/** Real-data bar chart (inline SVG, no library). Hover/focus shows exact value. */
export function BarChart({ data, valueKey, labelKey, format = (n: number) => String(n), height = 180, color = '#29a6ee' }: { data: any[]; valueKey: string; labelKey: string; format?: (n: number) => string; height?: number; color?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  if (!data.length) return <div className="grid place-items-center text-sm text-white/40" style={{ height }}>No data for this period yet</div>;
  const max = Math.max(1, ...data.map((d) => d[valueKey]));
  const w = Math.max(data.length * 34, 280);
  const pad = 22;
  const bw = Math.min(26, (w / data.length) * 0.62);
  return (
    <div className="relative overflow-x-auto" role="img" aria-label={`Bar chart of ${valueKey} by ${labelKey}`}>
      <svg viewBox={`0 0 ${w} ${height}`} className="w-full" style={{ minWidth: Math.min(w, 520), maxHeight: height }}>
        <defs><linearGradient id="bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} /><stop offset="1" stopColor={color} stopOpacity=".25" /></linearGradient></defs>
        {[0.25, 0.5, 0.75, 1].map((t) => <line key={t} x1="0" x2={w} y1={height - pad - (height - pad * 2) * t} y2={height - pad - (height - pad * 2) * t} stroke="rgba(255,255,255,.06)" />)}
        {data.map((d, i) => {
          const h = Math.max(2, ((height - pad * 2) * d[valueKey]) / max);
          const x = (w / data.length) * i + (w / data.length - bw) / 2;
          return <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0} aria-label={`${d[labelKey]}: ${format(d[valueKey])}`}>
            <rect x={x - 4} y={0} width={bw + 8} height={height} fill="transparent" />
            <rect x={x} y={height - pad - h} width={bw} height={h} rx={4} fill="url(#bar)" opacity={hover === null || hover === i ? 1 : 0.45} />
            {(data.length <= 14 || i % Math.ceil(data.length / 10) === 0) && <text x={x + bw / 2} y={height - 6} textAnchor="middle" fontSize="9" fill="rgba(255,255,255,.4)">{String(d[labelKey]).slice(5)}</text>}
          </g>;
        })}
      </svg>
      {hover !== null && <div className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 rounded-lg border border-teal-400/30 bg-ink-800 px-2.5 py-1 text-xs shadow-glow"><span className="text-white/50">{data[hover][labelKey]}</span> <b className="text-teal-300">{format(data[hover][valueKey])}</b></div>}
      <div className="mt-1 flex justify-between text-[10px] text-white/30"><span>0</span><span>max {format(max)}</span></div>
    </div>
  );
}

export function HBars({ data, valueKey, labelKey, format = shortMoney }: { data: any[]; valueKey: string; labelKey: string; format?: (n: number) => string }) {
  if (!data.length) return <p className="py-6 text-center text-sm text-white/40">No data yet</p>;
  const max = Math.max(1, ...data.map((d) => d[valueKey]));
  return <ul className="space-y-3">{data.map((d, i) => <li key={i}><div className="mb-1 flex justify-between gap-3 text-xs"><span className="truncate text-white/75">{d[labelKey]}</span><span className="shrink-0 font-semibold text-white">{format(d[valueKey])}</span></div><div className="h-1.5 overflow-hidden rounded-full bg-white/10"><motion.div initial={{ width: 0 }} animate={{ width: `${(d[valueKey] / max) * 100}%` }} transition={{ duration: 0.7, delay: i * 0.05 }} className="h-full rounded-full bg-teal-grad" /></div></li>)}</ul>;
}

export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  useEffect(() => { let on = true; setError(''); fn().then((d) => on && setData(d)).catch((e) => on && setError(e?.message ?? 'Failed to load')); return () => { on = false; }; }, [...deps, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  return { data, error, reload: () => setTick((t) => t + 1), loading: !data && !error };
}
