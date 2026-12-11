const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export const money = (n: number | null | undefined, currency = 'TZS') => `${currency === 'TZS' ? 'TSh' : currency} ${nf.format(n ?? 0)}`;
export const num = (n: number | null | undefined) => nf.format(n ?? 0);
export const shortMoney = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}K` : String(n));
export const dateFmt = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const dateTime = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
export const discountPct = (price: number, sale?: number | null) => (sale && sale < price ? Math.round(((price - sale) / price) * 100) : 0);
export const titleCase = (s: string) => s.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());
export const STATUS_LABEL: Record<string, string> = {
  confirmed: 'Order confirmed', processing: 'Processing', packed: 'Packed', dispatched: 'Dispatched',
  out_for_delivery: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled', returned: 'Returned',
};
export const STATUS_FLOW = ['confirmed', 'processing', 'packed', 'dispatched', 'out_for_delivery', 'delivered'];
