import type { Env } from '../types';
import { hmacSha256Hex, timingSafeEqual } from './crypto';

/**
 * Payment architecture
 * --------------------
 * Every provider implements `PaymentProvider`. Checkout calls `initiate()` AFTER the order is stored.
 * A payment is only ever marked `paid` by `markPaymentPaid()`, which is called from:
 *   - a signature-verified provider webhook (routes/payments.ts), or
 *   - an administrator's manual verification (bank transfer / cash on delivery).
 * The frontend can never mark anything paid.
 *
 * PAYMENT_MODE=sandbox  -> no provider is contacted. Payment stays PENDING and is clearly labelled SANDBOX.
 * PAYMENT_MODE=live     -> the provider adapter is used. If its credentials are missing, the payment stays
 *                          PENDING with an explanatory message (never a fake success).
 */

export type ProviderId = 'mpesa' | 'tigopesa' | 'airtelmoney' | 'halopesa' | 'bank_transfer' | 'card' | 'cash_on_delivery';

export interface InitiateInput {
  orderNumber: string;
  amount: number;
  currency: string;
  payerPhone?: string;
  customerEmail: string;
  returnUrl: string;
}
export interface InitiateResult {
  reference: string | null;
  status: 'pending' | 'failed';
  redirectUrl?: string;
  message: string;
  raw?: unknown;
}

export interface PaymentProvider {
  id: ProviderId;
  label: string;
  group: 'Tanzania mobile money' | 'Bank' | 'International' | 'Cash';
  /** names of the env secrets this provider needs in live mode */
  requiredSecrets: (keyof Env)[];
  needsPhone: boolean;
  initiate(env: Env, input: InitiateInput): Promise<InitiateResult>;
}

const notOnboarded = (label: string): InitiateResult => ({
  reference: null,
  status: 'pending',
  message: `${label} is selected but the live adapter has not been completed for this deployment. The order is saved as PENDING PAYMENT; an administrator will confirm payment manually.`,
});

const mobileMoney = (id: ProviderId, label: string, secrets: (keyof Env)[]): PaymentProvider => ({
  id, label, group: 'Tanzania mobile money', requiredSecrets: secrets, needsPhone: true,
  async initiate(env, input) {
    // Each Tanzanian operator exposes its own onboarding-gated API (Vodacom M-Pesa Open API, Tigo, Airtel Money,
    // HaloPesa/Halotel). Implement the operator's "request payment / USSD push" call here once you hold credentials,
    // return its transaction reference, and map the operator callback in routes/payments.ts -> /webhook/:provider.
    void env; void input;
    return notOnboarded(label);
  },
});

const stripeCard: PaymentProvider = {
  id: 'card', label: 'Visa / Mastercard', group: 'International', requiredSecrets: ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'], needsPhone: false,
  async initiate(env, input) {
    if (!env.STRIPE_SECRET_KEY) return notOnboarded('Card payments');
    const form = new URLSearchParams();
    form.set('mode', 'payment');
    form.set('success_url', `${input.returnUrl}?paid=1`);
    form.set('cancel_url', `${input.returnUrl}?cancelled=1`);
    form.set('customer_email', input.customerEmail);
    form.set('client_reference_id', input.orderNumber);
    form.set('metadata[order_number]', input.orderNumber);
    form.set('payment_intent_data[metadata][order_number]', input.orderNumber);
    form.set('line_items[0][quantity]', '1');
    form.set('line_items[0][price_data][currency]', input.currency.toLowerCase());
    form.set('line_items[0][price_data][product_data][name]', `SMART21MARKET order ${input.orderNumber}`);
    // Stripe amounts are in the currency's smallest unit. Verify the TZS exponent for your account in Stripe's docs.
    form.set('line_items[0][price_data][unit_amount]', String(input.amount * 100));
    const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form,
    });
    const json = (await res.json()) as any;
    if (!res.ok) return { reference: null, status: 'failed', message: json?.error?.message ?? 'Card payment could not be started', raw: { status: res.status } };
    return { reference: json.id, status: 'pending', redirectUrl: json.url, message: 'Redirecting to secure card payment…', raw: { id: json.id } };
  },
};

export const PROVIDERS: Record<ProviderId, PaymentProvider> = {
  mpesa: mobileMoney('mpesa', 'M-Pesa', ['MPESA_CONSUMER_KEY', 'MPESA_CONSUMER_SECRET', 'MPESA_SHORTCODE', 'MPESA_PASSKEY']),
  tigopesa: mobileMoney('tigopesa', 'Tigo Pesa', ['TIGO_API_KEY']),
  airtelmoney: mobileMoney('airtelmoney', 'Airtel Money', ['AIRTEL_CLIENT_ID', 'AIRTEL_CLIENT_SECRET']),
  halopesa: mobileMoney('halopesa', 'HaloPesa', ['HALOPESA_API_KEY']),
  bank_transfer: {
    id: 'bank_transfer', label: 'Bank transfer', group: 'Bank', requiredSecrets: [], needsPhone: false,
    async initiate(_env, input) {
      return { reference: `BANK-${input.orderNumber}`, status: 'pending', message: `Transfer ${input.amount.toLocaleString()} ${input.currency} and quote ${input.orderNumber} as the payment reference. Your order ships once the transfer is verified.` };
    },
  },
  card: stripeCard,
  cash_on_delivery: {
    id: 'cash_on_delivery', label: 'Cash on delivery', group: 'Cash', requiredSecrets: [], needsPhone: false,
    async initiate(_env, input) {
      return { reference: `COD-${input.orderNumber}`, status: 'pending', message: 'Pay in cash when your order is delivered.' };
    },
  },
};

export function providerStatus(env: Env) {
  return Object.values(PROVIDERS).map((p) => ({
    id: p.id, label: p.label, group: p.group, needs_phone: p.needsPhone,
    // booleans only — secret values are never sent to the browser
    configured: p.requiredSecrets.every((k) => !!env[k]),
    mode: env.PAYMENT_MODE === 'live' && p.requiredSecrets.every((k) => !!env[k]) ? 'live' : p.requiredSecrets.length === 0 ? 'manual' : 'sandbox',
  }));
}

/** Verify a Stripe-Signature header (t=timestamp,v1=hex). Returns true only for a valid, recent signature. */
export async function verifyStripeSignature(payload: string, header: string | undefined, secret: string): Promise<boolean> {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(',').map((kv) => kv.split('=') as [string, string]));
  const t = parts['t'];
  const v1 = parts['v1'];
  if (!t || !v1) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const expected = await hmacSha256Hex(secret, `${t}.${payload}`);
  const enc = new TextEncoder();
  return timingSafeEqual(enc.encode(expected), enc.encode(v1));
}

export async function verifyGenericSignature(payload: string, signature: string | undefined, secret: string): Promise<boolean> {
  if (!signature) return false;
  const expected = await hmacSha256Hex(secret, payload);
  const enc = new TextEncoder();
  return timingSafeEqual(enc.encode(expected), enc.encode(signature.toLowerCase()));
}
