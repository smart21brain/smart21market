// Online payments. Flutterwave is implemented (card + mobile money in Tanzania). To add Selcom, Pesapal or DPO, add another entry to `providers`
// with the same three functions (create, verify, webhookOk) and set PAY_PROVIDER.
import { CFG } from './data.js';
import { HttpError, phone9, json, now } from './util.js';
import { markPaid, getOrder } from './orders.js';

const FLW = 'https://api.flutterwave.com/v3';
const providers = {
  flutterwave: {
    enabled: (env) => !!env.FLW_SECRET_KEY,
    async create(env, order, origin, txRef) {
      const r = await fetch(FLW + '/payments', { method: 'POST', headers: { Authorization: 'Bearer ' + env.FLW_SECRET_KEY, 'content-type': 'application/json' }, body: JSON.stringify({
        tx_ref: txRef, amount: order.total, currency: 'TZS', redirect_url: origin + '/api/pay/return',
        customer: { email: order.email || phone9(order.phone) + '@customers.invalid', phonenumber: order.phone, name: order.name },
        customizations: { title: CFG.storeName, description: 'Order ' + order.id }, meta: { order_id: order.id } }) });
      const j = await r.json().catch(() => ({})); if (!r.ok || j.status !== 'success' || !j.data || !j.data.link) { console.warn('flw create', r.status, JSON.stringify(j).slice(0, 200)); throw new HttpError(502, 'Payment provider error'); }
      return j.data.link;
    },
    async verifyById(env, id) { const r = await fetch(FLW + '/transactions/' + encodeURIComponent(id) + '/verify', { headers: { Authorization: 'Bearer ' + env.FLW_SECRET_KEY } }); const j = await r.json().catch(() => ({})); return r.ok && j.data ? j.data : null; },
    async verifyByRef(env, ref) { const r = await fetch(FLW + '/transactions/verify_by_reference?tx_ref=' + encodeURIComponent(ref), { headers: { Authorization: 'Bearer ' + env.FLW_SECRET_KEY } }); const j = await r.json().catch(() => ({})); return r.ok && j.data ? j.data : null; },
  },
};
const provider = (env) => providers[env.PAY_PROVIDER || 'flutterwave'];
export const paymentsEnabled = (env) => { const p = provider(env); return !!(p && p.enabled(env)); };

function okTx(tx, order) { return tx && tx.status === 'successful' && tx.currency === 'TZS' && Number(tx.amount) >= order.total && String(tx.tx_ref).indexOf(order.id + '-') === 0; }

export async function createPayment(env, ctx, origin, body) {
  if (!paymentsEnabled(env)) throw new HttpError(503, 'Online payment is not set up');
  const order = await getOrder(env, String(body.id || '')); if (!order || phone9(order.phone) !== phone9(body.phone)) throw new HttpError(404, 'Order not found');
  if (order.pay_method !== 'online') throw new HttpError(400, 'This order is not an online-payment order');
  if (order.pay_status === 'paid') throw new HttpError(409, 'Already paid');
  if (order.status === 'cancelled') throw new HttpError(409, 'Order was cancelled');
  const txRef = order.id + '-' + now().toString(36);
  const link = await provider(env).create(env, order, origin, txRef);
  await env.DB.prepare('UPDATE orders SET pay_ref=?, updated_at=? WHERE id=?').bind(txRef, now(), order.id).run();
  return json({ ok: true, link });
}
export async function payReturn(env, ctx, url) {
  const ref = url.searchParams.get('tx_ref') || '', tid = url.searchParams.get('transaction_id') || '';
  const id = ref.replace(/-[a-z0-9]+$/, ''); let paid = false;
  try {
    const order = await getOrder(env, id);
    if (order && tid && paymentsEnabled(env)) { const tx = await provider(env).verifyById(env, tid); if (okTx(tx, order)) { await markPaid(env, ctx, order, url.origin); paid = true; } }
  } catch (e) { console.warn('payReturn', e && e.message); }
  return Response.redirect(url.origin + '/#/order/' + encodeURIComponent(id) + '?paid=' + (paid ? '1' : '0'), 302);
}
export async function webhook(env, ctx, req, url) {
  if (!env.FLW_WEBHOOK_HASH || req.headers.get('verif-hash') !== env.FLW_WEBHOOK_HASH) return new Response('forbidden', { status: 401 });
  const j = await req.json().catch(() => ({})), ref = j && j.data && j.data.tx_ref; if (!ref) return new Response('ok');
  const order = await getOrder(env, String(ref).replace(/-[a-z0-9]+$/, ''));
  if (order) { const tx = await provider(env).verifyByRef(env, ref); if (okTx(tx, order)) await markPaid(env, ctx, order, url.origin); }
  return new Response('ok');
}
