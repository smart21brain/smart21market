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

  // Payment options shown at checkout. The customer pays using YOUR details below and you confirm on WhatsApp.
  // Replace the placeholder numbers/accounts with your real ones. Remove any method you don't offer.
  paymentMethods: [
    { id: 'mpesa', label: 'M-Pesa', group: 'Mobile money', info: 'Lipa Namba: 000000 (NDIO)' },
    { id: 'tigopesa', label: 'Tigo Pesa', group: 'Mobile money', info: 'Lipa Namba: 000000 (NDIO)' },
    { id: 'airtel', label: 'Airtel Money', group: 'Mobile money', info: 'Business number: 000000' },
    { id: 'halopesa', label: 'HaloPesa', group: 'Mobile money', info: 'Business number: 000000' },
    { id: 'bank', label: 'Bank transfer', group: 'Bank', info: 'Bank: YOUR BANK · Account name: NDIO · Account no: 0000000000' },
    { id: 'cod', label: 'Cash on delivery', group: 'Cash', info: 'Pay in cash when your order arrives.' },
  ],
};
