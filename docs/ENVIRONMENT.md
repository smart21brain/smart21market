# Environment variables and secrets

Nothing secret is stored in the repository or the frontend. Secrets are Cloudflare Worker secrets (`wrangler secret put NAME`); locally they live in `worker/.dev.vars` (git-ignored).

## Plain variables (`worker/wrangler.toml` → `[vars]`)

| Name | Purpose | Example |
|---|---|---|
| `ALLOWED_ORIGIN` | Exact origin of your storefront. Used for CORS, sitemap/robots and payment return URLs. | `https://smart21market.com` |
| `PAYMENT_MODE` | `sandbox` (default, nothing is charged or faked) or `live`. | `sandbox` |
| `DEFAULT_CURRENCY` | Currency code for orders. | `TZS` |
| `DEFAULT_COMMISSION_RATE` | Rate given to newly registered sellers (admin can change per seller). | `0.10` |
| `PUBLIC_MEDIA_BASE` | Path that serves R2 images. Keep as is. | `/api/media` |

## Required secret

| Name | How to create |
|---|---|
| `JWT_SECRET` | `openssl rand -base64 48` then `wrangler secret put JWT_SECRET`. Changing it signs everyone out. |

## Payment provider secrets (only for the methods you enable; only used when `PAYMENT_MODE=live`)

| Provider | Secrets | Where to get them |
|---|---|---|
| Cards (Stripe) | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe Dashboard → Developers → API keys / Webhooks. Webhook URL: `https://<your-domain>/api/payments/webhook/stripe`, event `checkout.session.completed`. |
| M-Pesa (Vodacom) | `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_SHORTCODE`, `MPESA_PASSKEY` | Vodacom Tanzania M-Pesa Open API portal / your account manager (merchant onboarding required). |
| Tigo Pesa | `TIGO_API_KEY` | Tigo Pesa merchant/partner onboarding. |
| Airtel Money | `AIRTEL_CLIENT_ID`, `AIRTEL_CLIENT_SECRET` | Airtel Africa Open API developer portal (merchant onboarding). |
| HaloPesa | `HALOPESA_API_KEY` | Halotel merchant onboarding. |
| Webhook signing for mobile-money callbacks | `WEBHOOK_SECRET_MPESA`, `WEBHOOK_SECRET_TIGOPESA`, `WEBHOOK_SECRET_AIRTELMONEY`, `WEBHOOK_SECRET_HALOPESA` | You choose these; the operator-callback mapper signs the translated body with HMAC-SHA256 and sends it as `X-Signature`. |

Bank transfer and cash on delivery need no credentials.

## Frontend build variable

| Name | Purpose |
|---|---|
| `VITE_API_BASE` | Leave **empty** when the Worker is routed on the same domain as the site (recommended). Otherwise set it to the Worker URL, e.g. `https://smart21market-api.<account>.workers.dev`, and set `ALLOWED_ORIGIN` to the Pages URL. |

## Bindings (not variables)

`DB` → D1 database `smart21market-db`; `MEDIA` → R2 bucket `smart21market-media`. Both are declared in `worker/wrangler.toml`.
