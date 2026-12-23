'use strict';
// What a public launch needs: the database, MSG91, the subscription and its signed notices, deleting an account,
// typing a menu without a photo, and the legal pages.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'smm-launch-'));
process.env.RAZORPAY_KEY_ID = 'rzp_test_x';
process.env.RAZORPAY_KEY_SECRET = 'secret';
process.env.RAZORPAY_PLAN_MONTHLY = 'plan_month';
process.env.RAZORPAY_PLAN_YEARLY = 'plan_year';
process.env.RAZORPAY_WEBHOOK_SECRET = 'whsec';
const config = require('../lib/config');
const persist = require('../lib/persist');
const billing = require('../lib/billing');
const shop = require('../lib/shop');
const db = require('../lib/db');
const { createApp } = require('../server');

let server, base;
const realFetch = global.fetch;
const rzp = []; // what was asked of Razorpay
let rzpFails = false;
test.before(async () => {
  global.fetch = async (url, opts) => {
    if (!String(url).startsWith('https://api.razorpay.com')) return realFetch(url, opts);
    rzp.push({ method: opts.method, path: String(url).replace('https://api.razorpay.com/v1', ''), body: opts.body && JSON.parse(opts.body), auth: opts.headers.Authorization });
    if (rzpFails) return { ok: false, status: 500, json: async () => ({ error: { description: 'down' } }) };
    const body = opts.body ? JSON.parse(opts.body) : {};
    return { ok: true, status: 200, json: async () => ({ id: 'sub_1', status: opts.method === 'POST' && !String(url).endsWith('/cancel') ? 'created' : 'active', short_url: 'https://rzp.io/i/abc', current_end: Math.floor(Date.now() / 1000) + 30 * 86400, notes: body.notes }) };
  };
  server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = 'http://127.0.0.1:' + server.address().port;
});
test.after(() => { server.close(); global.fetch = realFetch; });

const call = async (url, o = {}) => {
  const res = await realFetch(base + url, { method: o.method || 'GET', headers: { ...(o.json ? { 'Content-Type': 'application/json' } : {}), ...(o.cookie ? { cookie: o.cookie } : {}), ...(o.headers || {}) }, body: o.json ? JSON.stringify(o.json) : o.body });
  const text = await res.text();
  let body = text;
  try { body = JSON.parse(text); } catch (e) { /* a page */ }
  return { status: res.status, body, headers: res.headers };
};
const login = async (phone) => {
  const a = await call('/api/auth/request', { method: 'POST', json: { phone } });
  const v = await call('/api/auth/verify', { method: 'POST', json: { phone, code: a.body.demoCode } });
  return v.headers.get('set-cookie').split(';')[0];
};
const signed = (event, entity, at, secret = 'whsec') => {
  const raw = JSON.stringify({ entity: 'event', event, created_at: at, payload: { subscription: { entity } } });
  return call('/webhooks/razorpay', { method: 'POST', body: raw, headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': crypto.createHmac('sha256', secret).update(raw).digest('hex') } });
};

test('"type it myself": an empty menu gets a QR link at once, says "coming soon", and fills up from the editor', async () => {
  const cookie = await login('9000000101');
  const r = await call('/api/store/blank', { cookie, method: 'POST', json: {} });
  assert.equal(r.status, 200);
  const id = r.body.store.id;
  assert.equal((await call('/api/store/blank', { cookie, method: 'POST', json: {} })).body.store.id, id, 'never a second one');
  assert.match((await call('/m/' + id)).body, /coming soon/);
  const put = await call(`/api/store/${id}/menu`, { cookie, method: 'PUT', json: { categories: [{ name: 'Tea', items: [{ id: 'na', title: 'Masala chai', price: '20' }] }] } });
  assert.equal(put.status, 200);
  assert.match((await call('/m/' + id)).body, /Masala chai/);
  const named = await call(`/api/store/${id}/shop`, { cookie, method: 'PUT', json: { name: 'Chai Point' } });
  assert.equal(named.body.store.name, 'Chai Point');
  assert.equal((await call(`/api/store/${id}/shop`, { cookie, method: 'PUT', json: { name: '  ' } })).status, 400);
});

test('subscription: made once, switched on only by a correctly signed notice, survives a failed renewal for a few days only', async () => {
  const cookie = await login('9000000102');
  const id = (await call('/api/store/blank', { cookie, method: 'POST', json: {} })).body.store.id;
  db.store(id).plan = 'free';
  const a = await call(`/api/store/${id}/subscribe`, { cookie, method: 'POST', json: { period: 'monthly' } });
  assert.equal(a.body.url, 'https://rzp.io/i/abc');
  assert.equal(a.body.store.billing.status, 'created');
  assert.equal(a.body.store.plan, 'free', 'asking to pay is not paying');
  const made = rzp.filter((x) => x.path === '/subscriptions');
  assert.equal(made.length, 1);
  assert.deepEqual(made[0].body.notes, { storeId: id, period: 'monthly' });
  assert.equal(made[0].body.plan_id, 'plan_month');
  await call(`/api/store/${id}/subscribe`, { cookie, method: 'POST', json: { period: 'monthly' } });
  assert.equal(rzp.filter((x) => x.path === '/subscriptions').length, 1, 'a second tap makes no second subscription');

  const now = Math.floor(Date.now() / 1000);
  const entity = { id: 'sub_1', status: 'active', current_end: now + 30 * 86400, notes: { storeId: id, period: 'monthly' } };
  assert.equal((await signed('subscription.charged', entity, now, 'wrong')).status, 400, 'a forged notice is refused');
  assert.equal(db.store(id).sub.paidThrough, 0);
  assert.equal((await signed('subscription.charged', entity, now)).status, 200);
  assert.equal(shop.planOf(db.store(id)), 'paid');
  const paidThrough = db.store(id).sub.paidThrough;
  await signed('subscription.pending', { ...entity, status: 'pending', current_end: now + 60 * 86400 }, now + 10);
  assert.equal(db.store(id).sub.paidThrough, paidThrough, 'a failed renewal does not extend what was paid');
  await signed('subscription.charged', entity, now - 999);
  assert.equal(db.store(id).sub.status, 'pending', 'an old notice arriving late changes nothing');
  assert.equal(billing.isActive(db.store(id).sub, paidThrough + 2 * 86400000), true, 'three days of grace');
  assert.equal(billing.isActive(db.store(id).sub, paidThrough + 4 * 86400000), false);
});

test('cancel keeps the paid time; another owner can neither see nor cancel it', async () => {
  const owner = await login('9000000103');
  const id = (await call('/api/store/blank', { cookie: owner, method: 'POST', json: {} })).body.store.id;
  db.store(id).sub = { id: 'sub_9', status: 'active', period: 'monthly', paidThrough: Date.now() + 86400000 * 10 };
  const other = await login('9000000104');
  assert.equal((await call(`/api/store/${id}/subscription/cancel`, { cookie: other, method: 'POST', json: {} })).status, 404);
  assert.equal((await call(`/api/store/${id}/subscribe`, { cookie: other, method: 'POST', json: {} })).status, 404);
  const r = await call(`/api/store/${id}/subscription/cancel`, { cookie: owner, method: 'POST', json: {} });
  assert.equal(r.body.store.billing.cancelAtEnd, true);
  assert.equal(r.body.store.billing.active, true);
  assert.deepEqual(rzp.at(-1).body, { cancel_at_cycle_end: true });
});

test('delete account: needs the word, stops the payment first, then removes everything', async () => {
  const cookie = await login('9000000105');
  const id = (await call('/api/store/blank', { cookie, method: 'POST', json: {} })).body.store.id;
  db.store(id).sub = { id: 'sub_7', status: 'active', paidThrough: Date.now() + 86400000 };
  assert.equal((await call('/api/account', { cookie, method: 'DELETE', json: {} })).status, 400);
  rzpFails = true;
  assert.equal((await call('/api/account', { cookie, method: 'DELETE', json: { confirm: 'DELETE' } })).status, 502);
  assert.ok(db.store(id), 'if the payment cannot be stopped, nothing is deleted');
  rzpFails = false;
  assert.equal((await call('/api/account', { cookie, method: 'DELETE', json: { confirm: 'DELETE' } })).status, 200);
  assert.equal(db.store(id), null);
  assert.equal(db.ownerByPhone('+919000000105'), null);
  assert.equal((await call('/api/me', { cookie })).body.loggedIn, false, 'the old cookie no longer opens anything');
});

test('legal pages exist and say when business details are missing', async () => {
  for (const p of ['privacy', 'terms', 'refunds', 'contact']) {
    const r = await call('/' + p);
    assert.equal(r.status, 200);
    assert.match(r.body, /add your (business name|support email)|ScrollMyMenu/);
  }
  assert.match((await call('/privacy')).body, /Google Cloud Vision/);
});

test('MSG91 gets the code and the number; an error answer is an error', async () => {
  const sms = require('../lib/sms');
  const was = { provider: config.sms.provider, msg91: config.sms.msg91 };
  Object.assign(config.sms, { provider: 'msg91', msg91: { authKey: 'k', templateId: 't' } });
  const prev = global.fetch;
  let seen;
  try {
    global.fetch = async (url, opts) => { seen = { url: new URL(url), opts }; return { ok: true, status: 200, json: async () => ({ type: 'success' }) }; };
    await sms.sendSms('+919876543210', 'text', '123456');
    assert.equal(seen.url.searchParams.get('mobile'), '919876543210');
    assert.equal(seen.url.searchParams.get('otp'), '123456');
    assert.equal(seen.url.searchParams.get('template_id'), 't');
    global.fetch = async () => ({ ok: true, status: 200, json: async () => ({ type: 'error', message: 'bad template' }) });
    await assert.rejects(sms.sendSms('+919876543210', 'text', '123456'), /bad template/);
  } finally { global.fetch = prev; Object.assign(config.sms, was); }
});

test('database: existing files are copied in once, only changes are written, a failed write is retried, pictures come back', async () => {
  const { PGlite } = await import('@electric-sql/pglite');
  const pg = new PGlite();
  let fail = false, writes = 0;
  const query = async (text, params) => { if (/^(INSERT|DELETE)/.test(text)) { if (fail) throw new Error('down'); writes += 1; } return pg.query(text, params); };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'smm-pg-'));
  fs.writeFileSync(path.join(dir, 'db.json'), JSON.stringify({ owners: { a: { id: 'a' } }, stores: { s1: { id: 's1', name: 'Old' } }, pending: {} }));
  fs.mkdirSync(path.join(dir, 'media', 's1'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'media', 's1', 'i1.jpg'), Buffer.from([255, 216, 255, 9]));
  persist.reset();
  try {
    assert.equal(await persist.init({ query, dataDir: dir }), true);
    await persist.drain();
    assert.equal((await pg.query('SELECT count(*)::int AS n FROM smm_docs')).rows[0].n, 2);
    assert.deepEqual([...(await persist.getFile('s1/i1.jpg'))], [255, 216, 255, 9]);
    const data = { owners: { a: { id: 'a' } }, stores: { s1: { id: 's1', name: 'New' } }, pending: {} };
    writes = 0;
    await persist.write('db', data);
    assert.equal(writes, 1, 'only the changed store is written');
    fail = true;
    data.stores.s2 = { id: 's2' };
    await persist.write('db', data);
    fail = false;
    await persist.write('db', data);
    delete data.stores.s1;
    await persist.write('db', data);
    await persist.deleteFolder('s1');
    await persist.drain();
    // a restart reads back exactly what was saved
    persist.reset();
    await persist.init({ query, dataDir: dir });
    assert.deepEqual(persist.read('db').stores, { s2: { id: 's2' } });
    assert.equal(await persist.getFile('s1/i1.jpg'), null);
  } finally { persist.reset(); await pg.close(); }
});
