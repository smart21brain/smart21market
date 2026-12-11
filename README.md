# SMART21MARKET — THE FUTURE OF SHOPPING.

A multi-vendor marketplace built for Cloudflare: **React + Vite + TypeScript + Tailwind + Framer Motion** on Pages, a **Hono API on Workers**, **D1** for all business data and **R2** for images.

```
web/        React storefront + customer / seller / admin dashboards   → Cloudflare Pages
worker/     Hono API (auth, catalogue, cart, orders, payments, seller, admin, uploads, SEO) → Cloudflare Worker
migrations/ D1 schema (0001_init.sql) and generated sample seed (seed/seed.sql)
scripts/    seed generator, API smoke test, browser E2E test, screenshot tool
docs/       environment variables, deployment, image-search architecture
```

## Run it locally (5 minutes)

Requires Node 20+.

```bash
npm install
cp worker/.dev.vars.example worker/.dev.vars   # then set JWT_SECRET to a long random string
npm run db:reset:local                         # creates the local D1 database + sample data
npm run dev:worker                             # API on http://127.0.0.1:8787   (terminal 1)
npm run dev:web                                # site on http://localhost:5173  (terminal 2)
```

Local D1 and R2 are simulated by `wrangler dev --local`; nothing touches the internet.

### Demo accounts (seeded, local/sandbox only)

| Role | Email | Password |
|---|---|---|
| Admin | `admin@smart21market.test` | `Admin@12345` |
| Seller (electronics) | `seller1@smart21market.test` | `Seller@12345` |
| Seller (fashion) | `seller2@smart21market.test` | `Seller@12345` |
| Seller (home & sport) | `seller3@smart21market.test` | `Seller@12345` |
| Customer | `customer@smart21market.test` | `Customer@12345` |

Promo codes: `WELCOME10` (10% off over TSh 50,000), `SMART5000` (TSh 5,000 off over TSh 40,000).

> **Never load the seed file into production.** It contains these known passwords. For production, create your own admin (see `docs/DEPLOYMENT.md`).

The 25 products are clearly marked **SAMPLE** (`products.is_sample = 1`, "Sample" badge in the UI, fictional brands, original generated artwork).

## Testing

```bash
node scripts/smoke-test.mjs      # 56 API checks: auth, cart, orders, seller isolation, payments, uploads, rate limiting
node scripts/e2e-ui.mjs          # 31 browser checks: full customer journey, seller + admin dashboards, mobile shell
npm run typecheck && npm run build
```
(Run with the worker and web dev servers up. The smoke test intentionally trips the login rate limiter; clear it with
`wrangler d1 execute smart21market-db --local --persist-to .wrangler/state --command "DELETE FROM rate_limits"` before the browser test.)

## How the important parts work

- **Data**: everything persistent lives in D1 (21 tables + banners/settings/delivery/newsletter/rate-limit tables). The browser only keeps two opaque tokens: the sign-in token and an anonymous cart token. Carts are stored server-side, so they persist across reloads and merge into your account on sign-in.
- **Auth**: PBKDF2-SHA256 (100k iterations, per-user salt) and HS256 JWTs. Role, seller and store ids are re-read from D1 on every request, never trusted from the token. Changing a password or suspending a user revokes sessions immediately (`token_version`).
- **Authorisation**: enforced in the API. Sellers are scoped by the store id of their session; other sellers' resources return 404. Admin routes require the admin role. Customers only ever read their own orders.
- **Prices**: the server recomputes subtotal, discount, delivery fee and total at checkout. Inventory is decremented atomically in the same D1 batch as the order (a `CHECK (quantity >= 0)` constraint prevents overselling).
- **Payments**: see below. A payment is only marked paid by a signature-verified provider webhook, or by an admin verifying a bank transfer / cash payment. The frontend can never mark anything paid.
- **Uploads**: seller/admin only, JPEG/PNG/WebP only (checked by magic bytes, not by the filename or content-type the client sends), max 5 MB, stored in R2 under random keys, served with `nosniff` and a locked-down CSP.
- **Rate limiting**: D1-backed fixed windows on login, registration, uploads, orders, reviews, newsletter. For heavy traffic add Cloudflare WAF rate-limiting rules in front.
- **SEO**: per-page titles/meta/Open Graph, Product JSON-LD, `/sitemap.xml` and `/robots.txt` generated from D1.

## Payments: what is real and what is not

| Method | Status in this build |
|---|---|
| Cash on delivery | Works. Marked paid automatically when the order is delivered. |
| Bank transfer | Works. Order stays PENDING until an admin verifies the transfer reference. |
| Visa / Mastercard | **Stripe Checkout integration is implemented**, including signed-webhook verification and amount matching. Needs your Stripe keys. Verify the TZS currency exponent for your Stripe account before going live. |
| M-Pesa, Tigo Pesa, Airtel Money, HaloPesa | **Adapter interface, order/payment records, phone capture and a signed webhook endpoint are in place; the operator API calls are not implemented**, because each Tanzanian operator gates its API behind merchant onboarding and issues its own credentials and callback format. Until then these methods create a PENDING payment clearly labelled sandbox. Implement `initiate()` in `worker/src/lib/payments.ts` once you have credentials. |

With `PAYMENT_MODE=sandbox` (the default) **no payment is ever simulated as successful**: orders are saved with payment `PENDING` and the UI says so.

## Not included / next steps

- Mobile-money operator integrations (above) and a transactional email/SMS provider (notifications are in-app only).
- AI image search: endpoint and UI button exist and return a clear "not enabled" message. See `docs/IMAGE_SEARCH.md`.
- Third-party courier integrations: `delivery_methods.provider` and the tracking tables (`carrier`, `tracking_ref`) are ready for an adapter.
- Seller payout workflow (commission ledger and `paid_out` status exist; there is no payout UI).
- Legal pages are templates and must be reviewed by a lawyer.
