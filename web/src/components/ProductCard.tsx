import { memo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Heart, ShoppingBag, Check } from 'lucide-react';
import type { ProductCardData } from '@/lib/types';
import { money, discountPct } from '@/lib/format';
import { mediaUrl } from '@/lib/api';
import { useApp } from '@/state/AppState';
import { Stars, Countdown, Spinner } from './ui';

/** Product card modelled on the reference: dark card, square photo, heart top-right, name, stars, price, full-width teal "Add to Cart". */
function ProductCardBase({ p, highlight = false, showTimer = false }: { p: ProductCardData; highlight?: boolean; showTimer?: boolean }) {
  const { addToCart, wishlist, toggleWishlist, toast } = useApp();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const pct = discountPct(p.price, p.sale_price);
  const liked = wishlist.has(p.id);

  const add = async (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (p.needs_options || !p.default_variant_id) { nav(`/product/${p.slug}`); toast('Choose your options first'); return; }
    setBusy(true);
    const ok = await addToCart(p.default_variant_id, 1);
    setBusy(false);
    if (ok) { setDone(true); toast(`${p.name} added to cart`); setTimeout(() => setDone(false), 1400); }
  };

  return (
    <motion.article layout initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.4 }}
      whileHover={{ y: -4 }}
      className={`group card-dark relative overflow-hidden p-2.5 sm:p-3 ${highlight ? 'border-teal-400/60 shadow-glow' : 'hover:border-teal-400/40 hover:shadow-glow'}`}>
      <Link to={`/product/${p.slug}`} className="block" aria-label={p.name}>
        <div className="relative aspect-square overflow-hidden rounded-xl bg-black">
          {p.image && <img src={mediaUrl(p.image)} alt={p.name} loading="lazy" decoding="async" width={600} height={600}
            className={`absolute inset-0 h-full w-full object-cover transition-all duration-500 ${p.image2 ? 'group-hover:opacity-0' : 'group-hover:scale-105'}`} />}
          {p.image2 && <img src={mediaUrl(p.image2)} alt="" loading="lazy" decoding="async" aria-hidden="true" className="absolute inset-0 h-full w-full scale-105 object-cover opacity-0 transition-all duration-500 group-hover:scale-100 group-hover:opacity-100" />}
          <div className="absolute left-2 top-2 flex flex-col gap-1">
            {pct > 0 && <span className="rounded-md bg-teal-grad px-2 py-0.5 text-[11px] font-bold text-ink-950">-{pct}%</span>}
            {!p.in_stock && <span className="rounded-md bg-red-500/90 px-2 py-0.5 text-[11px] font-bold">Sold out</span>}
          </div>
          {p.is_sample && <span className="absolute bottom-2 left-2 rounded bg-black/60 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white/60 backdrop-blur">Sample</span>}
        </div>
      </Link>
      <button onClick={(e) => { e.preventDefault(); toggleWishlist(p.id); }} aria-label={liked ? 'Remove from wishlist' : 'Add to wishlist'} aria-pressed={liked}
        className="glass absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full transition hover:scale-110 hover:border-teal-400/60">
        <Heart size={15} className={liked ? 'fill-teal-400 text-teal-400' : 'text-white/80'} />
      </button>

      <div className="px-0.5 pt-3">
        {p.brand && <div className="mb-0.5 text-[10px] font-semibold uppercase tracking-widest text-teal-300/80">{p.brand}</div>}
        <Link to={`/product/${p.slug}`} className="line-clamp-1 text-sm font-semibold text-white hover:text-teal-200">{p.name}</Link>
        <div className="mt-1"><Stars value={p.rating} count={p.rating_count} size={12} /></div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="font-display text-base font-bold text-white">{money(p.sale_price ?? p.price)}</span>
          {p.sale_price != null && p.sale_price < p.price && <span className="text-xs text-white/40 line-through">{money(p.price)}</span>}
        </div>
        {showTimer && p.flash_sale_ends_at && <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-white/50">Ends in <Countdown to={p.flash_sale_ends_at} compact /></div>}
        <button onClick={add} disabled={busy || !p.in_stock} className="btn-teal mt-3 w-full !py-2 text-[13px]">
          {busy ? <Spinner /> : done ? <><Check size={15} /> Added</> : !p.in_stock ? 'Sold out' : p.needs_options ? 'Select options' : <><ShoppingBag size={14} /> Add to Cart</>}
        </button>
      </div>
    </motion.article>
  );
}
export const ProductCard = memo(ProductCardBase);
