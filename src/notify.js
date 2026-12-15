// Order notifications. Every channel is optional: set its secrets and it switches on, leave them out and it is skipped.
import { CFG } from './data.js';
import { e164, money } from './util.js';

async function post(url, init) { try { const r = await fetch(url, init); if (!r.ok) console.warn('notify failed', url.split('?')[0], r.status); return r.ok; } catch (e) { console.warn('notify error', e && e.message); return false; } }

async function sms(env, to, text) {
  if (!env.AT_API_KEY || !env.AT_USERNAME) return false;
  const base = env.AT_USERNAME === 'sandbox' ? 'https://api.sandbox.africastalking.com' : 'https://api.africastalking.com';
  const form = new URLSearchParams({ username: env.AT_USERNAME, to: e164(to), message: text.slice(0, 600) }); if (env.AT_SENDER_ID) form.set('from', env.AT_SENDER_ID);
  return post(base + '/version1/messaging', { method: 'POST', headers: { apiKey: env.AT_API_KEY, Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' }, body: form });
}
async function telegram(env, text) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return false;
  return post('https://api.telegram.org/bot' + env.TELEGRAM_BOT_TOKEN + '/sendMessage', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text }) });
}
async function whatsapp(env, to, text) {   // WhatsApp Cloud API. Free-form text only reaches people who messaged you in the last 24h; otherwise use an approved template.
  if (!env.WHATSAPP_TOKEN || !env.WHATSAPP_PHONE_ID) return false;
  return post('https://graph.facebook.com/v21.0/' + env.WHATSAPP_PHONE_ID + '/messages', { method: 'POST', headers: { Authorization: 'Bearer ' + env.WHATSAPP_TOKEN, 'content-type': 'application/json' }, body: JSON.stringify({ messaging_product: 'whatsapp', to: e164(to).slice(1), type: 'text', text: { body: text } }) });
}
export async function email(env, to, subject, text) {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM || !to) return false;
  return post('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text }) });
}
export const smsTo = sms;

export async function notifyOwner(env, text) {
  const jobs = [telegram(env, text)];
  if (env.OWNER_PHONE) { jobs.push(sms(env, env.OWNER_PHONE, text)); jobs.push(whatsapp(env, env.OWNER_PHONE, text)); }
  if (env.OWNER_EMAIL) jobs.push(email(env, env.OWNER_EMAIL, 'NDIO: ' + text.split('\n')[0], text));
  await Promise.allSettled(jobs);
}
export async function notifyCustomer(env, order, text) {
  const jobs = [sms(env, order.phone, text)]; if (order.email) jobs.push(email(env, order.email, CFG.storeName + ' — order ' + order.id, text));
  await Promise.allSettled(jobs);
}

const TXT = {
  en: { confirmed: (o, u) => CFG.storeName + ': order ' + o.id + ' is confirmed. Total ' + money(o.total, CFG) + '. Track: ' + u, packed: (o, u) => CFG.storeName + ': order ' + o.id + ' is packed and getting ready. ' + u, shipped: (o, u) => CFG.storeName + ': order ' + o.id + ' is on its way! ' + u, delivered: (o) => CFG.storeName + ': order ' + o.id + ' was delivered. Thank you for shopping with us!', cancelled: (o) => CFG.storeName + ': order ' + o.id + ' was cancelled. Message us if you have questions.', paid: (o) => CFG.storeName + ': we received your payment for order ' + o.id + '. Thank you!', placed: (o, u) => CFG.storeName + ': we received order ' + o.id + ' (' + money(o.total, CFG) + '). We will confirm shortly. Track: ' + u },
  sw: { confirmed: (o, u) => CFG.storeName + ': oda ' + o.id + ' imethibitishwa. Jumla ' + money(o.total, CFG) + '. Fuatilia: ' + u, packed: (o, u) => CFG.storeName + ': oda ' + o.id + ' imefungashwa. ' + u, shipped: (o, u) => CFG.storeName + ': oda ' + o.id + ' iko njiani! ' + u, delivered: (o) => CFG.storeName + ': oda ' + o.id + ' imewasilishwa. Asante kwa kununua nasi!', cancelled: (o) => CFG.storeName + ': oda ' + o.id + ' imeghairiwa. Tuulize ukiwa na swali.', paid: (o) => CFG.storeName + ': tumepokea malipo ya oda ' + o.id + '. Asante!', placed: (o, u) => CFG.storeName + ': tumepokea oda ' + o.id + ' (' + money(o.total, CFG) + '). Tutathibitisha hivi karibuni. Fuatilia: ' + u },
};
export function customerText(order, kind, origin) { const l = TXT[order.lang === 'sw' ? 'sw' : 'en'], f = l[kind]; return f ? f(order, origin + '/#/track/' + order.id) : ''; }
