# Deploy NDIO to Cloudflare Workers

## Option A — Command line (recommended)
1. Install Node.js (https://nodejs.org), then open a terminal in this folder.
2. Log in:        npx wrangler login
3. Deploy:        npx wrangler deploy
4. Live at:       https://ndio.<your-subdomain>.workers.dev

To update: edit files in `public/`, then run `npx wrangler deploy` again.

## Option B — Dashboard + GitHub
1. Push this folder to a GitHub repo.
2. Cloudflare dashboard -> Workers & Pages -> Create -> Import a repository.
3. Deploy command: `npx wrangler deploy` (build command: leave empty).

## Custom domain
Workers & Pages -> ndio -> Settings -> Domains & Routes -> Add -> Custom domain.

## Edit your store
- public/js/config.js   (WhatsApp number, payment details, delivery fees)
- public/js/products.js (products)
