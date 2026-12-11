# Deploying to Cloudflare

You need a Cloudflare account (free tier works to start) and Node 20+.

```bash
npm install
npx wrangler login
```

## 1. Create the database and bucket

```bash
cd worker
npx wrangler d1 create smart21market-db        # copy the printed database_id
npx wrangler r2 bucket create smart21market-media
```

Paste the `database_id` into `worker/wrangler.toml` (`[[d1_databases]]`).

## 2. Configure

Edit `worker/wrangler.toml` `[vars]`: set `ALLOWED_ORIGIN` to your site URL. Then set the required secret:

```bash
openssl rand -base64 48 | npx wrangler secret put JWT_SECRET
```

(Payment secrets: see `ENVIRONMENT.md`. You can add them later.)

## 3. Create the production database schema

```bash
npm run db:migrate:remote        # applies migrations/0001_init.sql
```

**Do not run `db:seed:remote` on a real store** — it creates demo accounts with published passwords. Pick one:

- *Staging/demo site*: `npm run db:seed:remote` is fine on a throw-away deployment.
- *Production*: insert your own categories/settings and an admin. Generate a password hash locally:

  ```bash
  node -e "const c=require('crypto');const s=c.randomBytes(16);const h=c.pbkdf2Sync(process.argv[1],s,100000,32,'sha256');console.log('pbkdf2\$100000\$'+s.toString('base64')+'\$'+h.toString('base64'))" 'YourStrongPassword1'
  ```

  then
  ```bash
  npx wrangler d1 execute smart21market-db --remote --command \
   "INSERT INTO users (email,password_hash,full_name,role_id) VALUES ('you@yourdomain.com','<hash from above>','Your Name',1)"
  ```
  Add the 15 categories, delivery zones/methods and settings from `migrations/seed/seed.sql` (copy only those INSERT statements) so the storefront has structure.

## 4. Deploy the API

```bash
npm run deploy:worker            # prints https://smart21market-api.<account>.workers.dev
```

## 5. Deploy the site

```bash
# only if the API is NOT on the same domain:
#   export VITE_API_BASE=https://smart21market-api.<account>.workers.dev
npm run deploy:web               # builds and publishes web/dist to Cloudflare Pages (project "smart21market")
```

## 6. Same-domain routing (recommended)

Attach your custom domain to the Pages project, then in the Cloudflare dashboard (or `wrangler.toml` `routes`) route these paths to the Worker so the site and API share an origin (no CORS, first-party cookies not needed, SEO files work):

```
yourdomain.com/api/*
yourdomain.com/sitemap.xml
yourdomain.com/robots.txt
```
```toml
# worker/wrangler.toml
routes = [
  { pattern = "yourdomain.com/api/*", zone_name = "yourdomain.com" },
  { pattern = "yourdomain.com/sitemap.xml", zone_name = "yourdomain.com" },
  { pattern = "yourdomain.com/robots.txt", zone_name = "yourdomain.com" },
]
```
Set `ALLOWED_ORIGIN = "https://yourdomain.com"` and redeploy the Worker.

## 7. Verify

```bash
curl https://yourdomain.com/api/health        # {"ok":true,...}
node scripts/smoke-test.mjs https://yourdomain.com   # only against a seeded staging site; it creates test users/orders
```

## Going live with payments

1. Set the provider secrets (`ENVIRONMENT.md`).
2. Set `PAYMENT_MODE = "live"` and redeploy the Worker.
3. For cards, add the Stripe webhook and test with Stripe test keys first.
4. For mobile money, implement the operator call in `worker/src/lib/payments.ts` and map the operator callback to `POST /api/payments/webhook/<provider>` (see `routes/payments.ts`).

## Operations notes

- Back up D1 with `wrangler d1 export smart21market-db --remote --output backup.sql`.
- Cloudflare WAF rate-limiting rules on `/api/auth/*` are a good addition to the built-in limiter.
- Product images are served via `/api/media/*` from R2 with long cache headers.
