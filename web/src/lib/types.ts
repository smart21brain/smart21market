export type Role = 'admin' | 'seller' | 'customer';

export interface User { id: number; email: string; full_name: string; phone?: string | null; role: Role }

export interface ProductCardData {
  id: number; slug: string; name: string; brand: string | null; category: string; category_slug: string; store_name: string;
  price: number; sale_price: number | null; image: string | null; image2: string | null; rating: number; rating_count: number;
  sold: number; in_stock: boolean; stock: number; flash_sale_ends_at: string | null; created_at: string; is_sample: boolean;
  needs_options: boolean; default_variant_id: number | null;
}

export interface CartLine {
  item_id: number; variant_id: number; product_id: number; slug: string; name: string; image_url: string | null;
  color: string | null; size: string | null; quantity: number; stock: number; unit_price: number; original_price: number; line_total: number;
}
export interface CartData {
  guest_token?: string; items: CartLine[]; count: number; subtotal: number; discount: number; delivery_fee: number;
  delivery_eta?: string | null; total: number; coupon: { code: string; type: string; value: number } | null; coupon_error?: string;
}

export interface Facets {
  categories: { id: number; name: string; slug: string; count: number }[];
  brands: { id: number; name: string; slug: string; count: number }[];
  price: { min: number; max: number };
  sizes: string[];
  colors: { color: string; color_hex: string }[];
}
