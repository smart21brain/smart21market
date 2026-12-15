// ============================================================
//  NDIO — EDIT THIS FILE to configure your store.
//  No build step: save the file and re-upload the folder.
// ============================================================
window.CONFIG = {
  storeName: 'NDIO',
  tagline: 'THE FUTURE OF SHOPPING.',

  // Orders are sent to you on WhatsApp. Put your number with country code, digits only (no + or spaces).
  // Example Tanzania: 255712345678
  whatsappNumber: '255700000000',

  supportEmail: 'support@ndio.example',
  supportPhone: '+255 700 000 000',
  address: 'Dar es Salaam, Tanzania',

  currencyLabel: 'TSh',

  // Delivery fee by region (TSh). "freeOver" = free standard delivery when the order is at least this much.
  deliveryZones: [
    { region: 'Dar es Salaam', fee: 5000, freeOver: 150000, eta: '1-2 days' },
    { region: 'Pwani', fee: 8000, freeOver: 200000, eta: '2-3 days' },
    { region: 'Arusha', fee: 12000, freeOver: 250000, eta: '2-4 days' },
    { region: 'Dodoma', fee: 12000, freeOver: 250000, eta: '2-4 days' },
    { region: 'Mwanza', fee: 14000, freeOver: 300000, eta: '3-5 days' },
    { region: 'Mbeya', fee: 14000, freeOver: 300000, eta: '3-5 days' },
    { region: 'Zanzibar', fee: 15000, freeOver: 300000, eta: '2-4 days' },
    { region: 'Other regions', fee: 18000, freeOver: 350000, eta: '4-7 days' },
  ],
  // Express costs fee x multiplier + extra. Pickup is free.
  express: { multiplier: 1.6, extra: 3000 },

  // Promo codes. type: 'percent' or 'fixed'.
  promoCodes: {
    WELCOME10: { type: 'percent', value: 10, minSubtotal: 50000 },
    SMART5000: { type: 'fixed', value: 5000, minSubtotal: 40000 },
  },

  // ---- Extra features (all optional; set enabled:false to hide any of them) ----
  site: { url: '' },   // your public address, e.g. 'https://ndio.example.com' (used for share links, sitemap). Blank = current address.
  languages: { default: 'en', available: ['en', 'sw'] },
  // Floating WhatsApp button + "Ask about this product" button
  whatsappChat: { enabled: true, greeting: 'Hello NDIO, I have a question.' },
  // Instalment estimate shown on expensive products. rate = total extra % added for that plan (set 0 for interest-free).
  installments: { enabled: true, minPrice: 300000, plans: [{ months: 3, rate: 0 }, { months: 6, rate: 5 }, { months: 12, rate: 12 }], depositPercent: 30 },
  // Places customers can collect orders. mapQuery is what Google Maps will search for.
  pickupLocations: [
    { id: 'kariakoo', name: 'NDIO Kariakoo Shop', address: 'Kariakoo, Dar es Salaam', hours: 'Mon-Sat 9:00-18:00', phone: '+255 700 000 000', mapQuery: 'Kariakoo, Dar es Salaam', lat: -6.8235, lng: 39.2695 },
    { id: 'mlimani', name: 'NDIO Mlimani City Pickup Desk', address: 'Mlimani City Mall, Dar es Salaam', hours: 'Daily 10:00-20:00', phone: '+255 700 000 000', mapQuery: 'Mlimani City, Dar es Salaam', lat: -6.7733, lng: 39.2186 },
  ],
  // Coupons & growth
  freeDeliveryBar: { enabled: true },
  welcomePopup: { enabled: true, code: 'WELCOME10', delaySeconds: 8 },
  // Referral: each shopper gets a code (REF-XXXXX). A friend who uses it gets the discount below. Reward the referrer manually or in the admin panel.
  referral: { enabled: true, prefix: 'REF-', friendDiscount: { type: 'fixed', value: 5000, minSubtotal: 40000 }, referrerReward: 'TSh 5,000 off your next order' },
  // Online card / mobile-money payment (needs the backend + a payment provider key, see DEPLOY.md). Hidden automatically if unavailable.
  // Order alerts, accounts, admin panel and stock sync also need the backend. Without it the shop still works on WhatsApp.

  // Payment options shown at checkout. The customer pays using YOUR details below and you confirm on WhatsApp.
  // Replace the placeholder numbers/accounts with your real ones. Remove any method you don't offer.
  paymentMethods: [
    { id: 'mpesa', label: 'M-Pesa', group: 'Mobile money', info: 'Lipa Namba: 000000 (NDIO)' },
    { id: 'tigopesa', label: 'Tigo Pesa', group: 'Mobile money', info: 'Lipa Namba: 000000 (NDIO)' },
    { id: 'airtel', label: 'Airtel Money', group: 'Mobile money', info: 'Business number: 000000' },
    { id: 'halopesa', label: 'HaloPesa', group: 'Mobile money', info: 'Business number: 000000' },
    { id: 'bank', label: 'Bank transfer', group: 'Bank', info: 'Bank: YOUR BANK · Account name: NDIO · Account no: 0000000000' },
    { id: 'online', label: 'Pay online (card / mobile money)', group: 'Online', online: true, info: 'You will be redirected to a secure payment page.' },
    { id: 'cod', label: 'Cash on delivery', group: 'Cash', info: 'Pay in cash when your order arrives.' },
  ],
};
