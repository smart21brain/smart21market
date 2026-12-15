# NDIO: setup and deploy

The shop works in two modes. You can start with the first and add the second later without changing anything on the site.

| | **Simple mode** (no backend) | **Full mode** (Worker + database) |
|---|---|---|
| Orders | Sent to you on WhatsApp, saved on the customer's phone | Also saved in your admin panel, with SMS / Telegram alerts |
| Stock | Edited in `products.js` | Edited in the admin panel, reduces automatically when orders arrive |
| Accounts, order tracking on any device, reviews, alerts, online payment | Not available | Available |
| Cost | Free | Free tier is enough to start (Cloudflare D1) |

## 1. Edit your store details
`public/js/config.js`: WhatsApp number, payment numbers, delivery fees, pickup locations, instalment plans, promo codes, referral reward. Set your public address in `site.url` once you have a domain.
`public/js/products.js`: your products (or manage them in the admin panel in full mode).

Language: Swahili text lives in `public/js/i18n.js` (English on the left, Kiswahili on the right). Please have a Swahili speaker check it.

## 2. Simple mode deploy
```
npm install
npx wrangler login
npx wrangler deploy
```
(Without a database the Worker serves the site and the extra features fall back to WhatsApp / this device.)

## 3. Full mode (about 10 minutes)
```
npm install
npx wrangler login
npx wrangler d1 create ndio-db          # copy the database_id it prints into wrangler.jsonc
npm run db:init                          # creates the tables
npx wrangler secret put ADMIN_PASSWORD   # your admin panel password (long, unique)
npx wrangler secret put SESSION_SECRET   # any long random text (used to sign logins)
npx wrangler deploy
```
Open `https://<your-site>/admin/` and sign in.

Optional: product photo uploads. Run `npx wrangler r2 bucket create ndio-images`, remove the `//` in front of the `r2_buckets` line in `wrangler.jsonc`, deploy again. Without it, paste image addresses or put photos in `public/images/`.

### Notifications (all optional; set the ones you want with `npx wrangler secret put NAME`)
| Secret | Does |
|---|---|
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | New orders and payments pushed to your Telegram (free, easiest) |
| `AT_USERNAME`, `AT_API_KEY`, `AT_SENDER_ID` (optional), `OWNER_PHONE` | SMS to you and to customers through Africa's Talking (use username `sandbox` to test) |
| `RESEND_API_KEY`, `MAIL_FROM`, `OWNER_EMAIL` | Email to you and to customers who gave an email |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID` | WhatsApp Cloud API. Free-form messages only reach people who messaged you in the last 24 hours, otherwise you need approved templates |

### Online payment (card + mobile money)
Uses Flutterwave. Create an account, then:
```
npx wrangler secret put FLW_SECRET_KEY
npx wrangler secret put FLW_WEBHOOK_HASH     # any secret text; enter the same text in Flutterwave > Settings > Webhooks
```
Set the webhook URL to `https://<your-site>/api/pay/webhook`. The "Pay online" option appears at checkout only when the key is set. Test with Flutterwave test keys first. The payment code is written against Flutterwave's documented API but could not be run against their live service here, so do a real small test payment before launch. To use Selcom, Pesapal or DPO instead, add a provider next to `flutterwave` in `src/pay.js`.

### How stock works
When an order is placed the items are reserved. If it is cancelled (by you, or automatically after `HOLD_HOURS` (default 72) with no confirmation or payment) they go back on sale. A daily job also sends back-in-stock and price-drop alerts.

### Referral rewards
Friends who use a code get the discount automatically (once per phone number). The "Customers" tab lists each use. Rewarding the referrer is manual: give them their reward when the friend's order is delivered.

## 4. Test it
```
npm run dev                      # local copy at http://localhost:8787
npm run db:init:local            # once, for the local database
```
Create a file `.dev.vars` with `ADMIN_PASSWORD=...` and `SESSION_SECRET=...`, then run `ADMIN_PASSWORD=... node scripts/smoke.mjs http://localhost:8787` for an automatic check of orders, stock, admin, accounts and SEO.

## 5. After each change
Bump `VERSION` in `public/sw.js` so phones fetch the new files, then `npx wrangler deploy`.

## Good to know
- Keep `config.js` free of secrets: it is public. All secrets go through `wrangler secret`.
- Admin sign-in is rate-limited, orders are re-priced and stock-checked on the server, and customer passwords are hashed.
- Custom domain: Workers & Pages -> ndio -> Settings -> Domains & Routes.
- Add a Cloudflare rate-limiting rule on `/api/*` for extra protection against bots.
- Have the Terms, Privacy and Refund text reviewed by a lawyer. Accounts and order data are personal data.
