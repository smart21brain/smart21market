import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../types';
import { HttpError } from '../lib/http';
import { markPaymentPaid } from '../lib/orders';
import { verifyStripeSignature, verifyGenericSignature } from '../lib/payments';

export const payments = new Hono<AppEnv>();

/**
 * Stripe webhook (cards). The payment is marked paid ONLY if:
 *  1. the Stripe-Signature verifies against STRIPE_WEBHOOK_SECRET, and
 *  2. the event is checkout.session.completed with payment_status 'paid', and
 *  3. the amount equals the order total we stored server-side.
 */
payments.post('/webhook/stripe', async (c) => {
  const secret = c.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) throw new HttpError(503, 'Card webhook is not configured');
  const payload = await c.req.text();
  if (!(await verifyStripeSignature(payload, c.req.header('Stripe-Signature'), secret))) throw new HttpError(400, 'Invalid signature');
  const event = JSON.parse(payload) as any;
  if (event.type !== 'checkout.session.completed') return c.json({ received: true });
  const session = event.data?.object;
  const orderNumber: string | undefined = session?.metadata?.order_number;
  if (!orderNumber || session.payment_status !== 'paid') return c.json({ received: true });
  const row = await c.env.DB.prepare(
    `SELECT p.id AS payment_id, p.amount, o.currency FROM payments p JOIN orders o ON o.id = p.order_id WHERE o.order_number = ? AND p.provider = 'card'`,
  ).bind(orderNumber).first<{ payment_id: number; amount: number; currency: string }>();
  if (!row) return c.json({ received: true });
  const expected = row.amount * 100;
  if (session.amount_total !== expected || String(session.currency).toUpperCase() !== row.currency.toUpperCase()) {
    await c.env.DB.prepare(`UPDATE payments SET status = 'failed', raw_response = ? WHERE id = ?`).bind(JSON.stringify({ reason: 'amount_mismatch', got: session.amount_total, expected }), row.payment_id).run();
    throw new HttpError(400, 'Amount mismatch');
  }
  await markPaymentPaid(c.env.DB, row.payment_id, session.payment_intent ?? session.id, { event: event.id });
  return c.json({ received: true });
});

/**
 * Generic signed callback used by the mobile-money adapters once each operator is onboarded.
 * The operator-specific callback should be translated into this shape by a small mapping function.
 * Header X-Signature = hex HMAC-SHA256(rawBody, PAYMENT_WEBHOOK_SECRET:<provider>)  (set the secret per provider).
 */
const callbackSchema = z.object({ order_number: z.string().max(40), reference: z.string().max(100), amount: z.number().int().positive(), status: z.enum(['paid', 'failed']) });

payments.post('/webhook/:provider', async (c) => {
  const provider = c.req.param('provider');
  const secret = (c.env as unknown as Record<string, string | undefined>)[`WEBHOOK_SECRET_${provider.toUpperCase()}`];
  if (!secret) throw new HttpError(503, 'Webhook is not configured for this provider');
  const payload = await c.req.text();
  if (!(await verifyGenericSignature(payload, c.req.header('X-Signature'), secret))) throw new HttpError(400, 'Invalid signature');
  const data = callbackSchema.parse(JSON.parse(payload));
  const row = await c.env.DB.prepare(
    `SELECT p.id AS payment_id, p.amount FROM payments p JOIN orders o ON o.id = p.order_id WHERE o.order_number = ? AND p.provider = ?`,
  ).bind(data.order_number, provider).first<{ payment_id: number; amount: number }>();
  if (!row) throw new HttpError(404, 'Payment not found');
  if (data.status === 'paid') {
    if (data.amount !== row.amount) throw new HttpError(400, 'Amount mismatch');
    await markPaymentPaid(c.env.DB, row.payment_id, data.reference);
  } else {
    await c.env.DB.prepare(`UPDATE payments SET status = 'failed', provider_reference = ? WHERE id = ? AND status = 'pending'`).bind(data.reference, row.payment_id).run();
  }
  return c.json({ received: true });
});
