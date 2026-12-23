'use strict';
// The paid plan as a monthly or yearly Razorpay subscription. The owner pays on Razorpay's own page (card or UPI details
// never reach this app). Razorpay then tells us by a signed webhook; "I have paid" also asks Razorpay directly.
// Switched on by: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_PLAN_MONTHLY and/or RAZORPAY_PLAN_YEARLY, RAZORPAY_WEBHOOK_SECRET.
const crypto = require('crypto');
const config = require('./config');

const GRACE_MS = 3 * 86400000; // a late renewal does not switch the menu off at midnight
const b = () => config.billing;
const periods = () => [b().planMonthly && 'monthly', b().planYearly && 'yearly'].filter(Boolean);
const enabled = () => !!(b().keyId && b().keySecret && periods().length);

// Paid up? paidThrough only moves when Razorpay says the subscription is active, so a failed renewal cannot extend it.
const isActive = (sub, now = Date.now()) => !!(sub && sub.paidThrough && now < sub.paidThrough + GRACE_MS);

// The subscription as Razorpay describes it -> what is stored on the menu. `at` is when Razorpay said it (ms).
function apply(current, entity, at = Date.now()) {
  const same = current && current.id === entity.id;
  const stale = same && at < (current.eventAt || 0);
  const next = {
    id: entity.id,
    period: (entity.notes && entity.notes.period) || (same && current.period) || 'monthly',
    status: stale ? current.status : entity.status,
    paidThrough: (current && current.paidThrough) || 0,
    eventAt: Math.max(at, same ? current.eventAt || 0 : 0),
    url: entity.short_url || (same && current.url) || '',
    cancelAtEnd: !!(same && current.cancelAtEnd)
  };
  if (entity.status === 'active' && entity.current_end) next.paidThrough = Math.max(next.paidThrough, entity.current_end * 1000);
  return next;
}

async function call(method, path, body) {
  const res = await fetch('https://api.razorpay.com/v1' + path, {
    method,
    headers: { Authorization: 'Basic ' + Buffer.from(b().keyId + ':' + b().keySecret).toString('base64'), 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error('Razorpay ' + res.status + ': ' + ((data.error && data.error.description) || 'request failed'));
  return data;
}

const create = (storeId, period) => call('POST', '/subscriptions', {
  plan_id: period === 'yearly' ? b().planYearly : b().planMonthly,
  total_count: period === 'yearly' ? 10 : 120, // ten years; the owner can stop at any time
  customer_notify: true,
  notes: { storeId, period }
});
const fetchOne = (id) => call('GET', '/subscriptions/' + encodeURIComponent(id));
const cancel = (id, atCycleEnd) => call('POST', '/subscriptions/' + encodeURIComponent(id) + '/cancel', { cancel_at_cycle_end: !!atCycleEnd });

// X-Razorpay-Signature: HMAC-SHA256 (hex) of the exact body, keyed with the webhook secret.
function verifyWebhook(raw, signature) {
  if (!b().webhookSecret || !Buffer.isBuffer(raw)) return false;
  const want = Buffer.from(crypto.createHmac('sha256', b().webhookSecret).update(raw).digest('hex'));
  const got = Buffer.from(String(signature || ''));
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

module.exports = { enabled, periods, isActive, apply, create, fetchOne, cancel, verifyWebhook };
