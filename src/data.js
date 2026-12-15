// Single source of truth: the Worker bundles the same files the website loads (public/js/config.js and products.js).
import './shim.js';
import '../public/js/config.js';
import '../public/js/products.js';
export const CFG = globalThis.CONFIG;
export const STATIC_PRODUCTS = globalThis.PRODUCTS;
export const STATIC_CATEGORIES = globalThis.CATEGORIES;
