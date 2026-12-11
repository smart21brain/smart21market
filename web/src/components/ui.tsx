import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Star, ShoppingBag } from 'lucide-react';
import { motion } from 'framer-motion';

export function Logo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const s = size === 'lg' ? 'text-3xl' : size === 'sm' ? 'text-base' : 'text-xl';
  return (
    <span className={`inline-flex items-center gap-2 font-display font-extrabold tracking-tight ${s}`}>
      <span className="relative grid h-[1.35em] w-[1.35em] place-items-center rounded-lg bg-teal-grad text-ink-950 shadow-glow">
        <ShoppingBag size={size === 'lg' ? 22 : 16} strokeWidth={2.6} />
      </span>
      <span className="leading-none">
        <span className="text-white">SMART</span>
        <span className="bg-teal-grad bg-clip-text text-transparent">21</span>
        <span className="text-white">MARKET</span>
      </span>
    </span>
  );
}

export function Stars({ value, count, size = 13 }: { value: number; count?: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-1" aria-label={`${value} out of 5 stars`}>
      <span className="inline-flex">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} size={size} className={i <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'text-white/20'} />
        ))}
      </span>
      {count !== undefined && <span className="text-[11px] text-white/50">({count})</span>}
    </span>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} />;
}

export function ProductSkeleton() {
  return (
    <div className="card-dark p-3">
      <Skeleton className="aspect-square w-full" />
      <Skeleton className="mt-3 h-4 w-3/4" />
      <Skeleton className="mt-2 h-3 w-1/2" />
      <Skeleton className="mt-3 h-9 w-full" />
    </div>
  );
}

/** Animated loading screen shown while the app boots. */
export function LoadingScreen() {
  return (
    <div className="fixed inset-0 z-[200] grid place-items-center bg-ink-900">
      <div className="flex flex-col items-center gap-6">
        <motion.div animate={{ scale: [1, 1.08, 1], opacity: [0.8, 1, 0.8] }} transition={{ repeat: Infinity, duration: 1.8 }}>
          <Logo size="lg" />
        </motion.div>
        <div className="h-1 w-44 overflow-hidden rounded-full bg-white/10">
          <motion.div className="h-full w-1/2 rounded-full bg-teal-grad" animate={{ x: ['-100%', '220%'] }} transition={{ repeat: Infinity, duration: 1.2, ease: 'easeInOut' }} />
        </div>
        <p className="text-xs uppercase tracking-[0.3em] text-white/40">The future of shopping</p>
      </div>
    </div>
  );
}

export function Empty({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="card-dark flex flex-col items-center px-6 py-14 text-center">
      {icon && <div className="mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-teal-400/10 text-teal-300">{icon}</div>}
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      {text && <p className="mt-1 max-w-sm text-sm text-white/55">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Spinner({ className = '' }: { className?: string }) {
  return <span className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent ${className}`} aria-label="Loading" />;
}

/** Countdown to an ISO date. Renders nothing once expired. */
export function Countdown({ to, compact = false }: { to: string; compact?: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const diff = Math.max(0, new Date(to).getTime() - now);
  if (diff === 0) return <span className="text-xs text-white/40">Ended</span>;
  const d = Math.floor(diff / 86400000), h = Math.floor((diff % 86400000) / 3600000), m = Math.floor((diff % 3600000) / 60000), s = Math.floor((diff % 60000) / 1000);
  const parts = [...(d ? [['d', d]] : []), ['h', h], ['m', m], ['s', s]] as [string, number][];
  if (compact) return <span className="font-mono text-xs tabular-nums text-teal-300">{d ? `${d}d ` : ''}{String(h).padStart(2, '0')}:{String(m).padStart(2, '0')}:{String(s).padStart(2, '0')}</span>;
  return (
    <div className="flex gap-2" role="timer">
      {parts.map(([l, v]) => (
        <div key={l} className="glass min-w-[54px] rounded-xl px-2.5 py-2 text-center">
          <div className="font-display text-xl font-bold tabular-nums text-teal-300">{String(v).padStart(2, '0')}</div>
          <div className="text-[10px] uppercase tracking-widest text-white/45">{l === 'd' ? 'days' : l === 'h' ? 'hrs' : l === 'm' ? 'min' : 'sec'}</div>
        </div>
      ))}
    </div>
  );
}

/** Lightweight canvas particle field. Capped count, paused when the tab is hidden, disabled for reduced-motion. */
export function Particles({ count = 38 }: { count?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let w = 0, h = 0, raf = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => { w = canvas.clientWidth; h = canvas.clientHeight; canvas.width = w * dpr; canvas.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize();
    const n = window.innerWidth < 640 ? Math.floor(count / 2) : count;
    const pts = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.6 + 0.4, vx: (Math.random() - 0.5) * 0.18, vy: -Math.random() * 0.22 - 0.04, a: Math.random() * 0.5 + 0.15 }));
    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      for (const p of pts) {
        p.x += p.vx; p.y += p.vy;
        if (p.y < -5) { p.y = h + 5; p.x = Math.random() * w; }
        if (p.x < -5) p.x = w + 5; if (p.x > w + 5) p.x = -5;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(45,212,191,${p.a})`; ctx.shadowColor = 'rgba(45,212,191,.8)'; ctx.shadowBlur = 8; ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden) raf = requestAnimationFrame(tick); };
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('resize', resize);
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); window.removeEventListener('resize', resize); };
  }, [count]);
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />;
}

export function SectionHeader({ title, subtitle, to, linkText = 'View all' }: { title: string; subtitle?: string; to?: string; linkText?: string }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <div>
        <h2 className="section-title">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-white/50">{subtitle}</p>}
      </div>
      {to && <a href={to} onClick={(e) => { e.preventDefault(); window.history.pushState({}, '', to); window.dispatchEvent(new PopStateEvent('popstate')); }} className="shrink-0 text-sm font-medium text-teal-300 hover:text-teal-200">{linkText} →</a>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide = false }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] grid place-items-end bg-black/70 backdrop-blur-sm sm:place-items-center sm:p-4" onMouseDown={onClose}>
      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} role="dialog" aria-modal="true" aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className={`glass-strong max-h-[92vh] w-full overflow-y-auto rounded-t-3xl p-5 shadow-2xl sm:rounded-3xl sm:p-7 ${wide ? 'sm:max-w-3xl' : 'sm:max-w-md'}`}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-white/50 hover:bg-white/10 hover:text-white">✕</button>
        </div>
        {children}
      </motion.div>
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const good = ['delivered', 'paid', 'verified', 'approved', 'completed', 'active', 'earned'];
  const bad = ['cancelled', 'failed', 'rejected', 'suspended', 'returned', 'reversed'];
  const cls = good.includes(status) ? 'badge-teal' : bad.includes(status) ? 'badge-bad' : status === 'none' ? 'badge-mute' : 'badge-warn';
  return <span className={cls}>{status.replace(/_/g, ' ')}</span>;
}
