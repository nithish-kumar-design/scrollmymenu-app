'use strict';
// `node server.js` starts exactly as the host does (start.js): the database is opened before anything reads data.
if (require.main === module) { require('./start'); return; }
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const multer = require('multer');
const config = require('./lib/config');
const db = require('./lib/db');
const auth = require('./lib/auth');
const jobs = require('./lib/jobs');
const { cleanMenu, ID_RE, clip } = require('./lib/menu');
const { processUpload } = require('./lib/images');
const shop = require('./lib/shop');
const stats = require('./lib/stats');
const feedback = require('./lib/feedback');
const billing = require('./lib/billing');
const legal = require('./lib/legal');
const media = require('./lib/media');
const persist = require('./lib/persist');

const PUBLIC = path.join(__dirname, 'public');
const STORE_ID_RE = /^[a-z0-9]{6,12}$/;

// What the file really is, judged by its first bytes (not by the name or the type the browser claims).
function sniff(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  if (buf.subarray(0, 5).toString() === '%PDF-') return 'application/pdf';
  return null;
}

// "Popular" is added by itself to the most saved items (paid stores, unless switched off). It never replaces
// a label the owner chose, and never marks an item that is not available. No counts are ever shown to diners.
const publicStore = (s) => {
  const hot = shop.isPaid(s) && !(s.shop && s.shop.autoPopular === false) ? stats.popular(s.id, { min: config.popularMin }) : new Set();
  return {
  sid: s.id,
  name: s.name,
  shop: shop.publicShop(s) || undefined,
  categories: s.categories.map((c) => ({
    name: c.name,
    items: c.items.map((it) => {
      const o = { key: it.id, title: it.title };
      if (shop.isPaid(s) && it.off) o.off = true;
      if (shop.isPaid(s) && it.type) o.type = shop.cleanWord(it.type);
      if (shop.isPaid(s) && it.label) o.label = shop.cleanWord(it.label);
      else if (hot.has(it.id) && !it.off && shop.cleanWord(it.type) !== 'Popular') o.label = 'Popular';
      if (it.price) o.price = it.price;
      if (it.subtext) o.subtext = it.subtext;
      if (it.image) o.image = it.image;
      if (it.color) o.color = it.color;
      return o;
    })
  }))
};
};

// the public address: fixed by BASE_URL, or taken from the request when the host assigns the address
const baseOf = (req) => (config.baseUrlFixed || !req ? config.baseUrl : `${req.protocol}://${req.get('host')}`);
const billingOf = (s) => {
  const sub = s.sub || null;
  return {
    enabled: billing.enabled(), periods: billing.periods(), priceMonthly: config.billing.priceMonthly, priceYearly: config.billing.priceYearly,
    status: sub ? sub.status : '', period: sub ? sub.period : '', active: billing.isActive(sub), paidThrough: sub ? sub.paidThrough : 0,
    cancelAtEnd: !!(sub && sub.cancelAtEnd), payUrl: sub && sub.status === 'created' ? sub.url : ''
  };
};
const ownerStore = (s, req) => ({ id: s.id, name: s.name, demo: !!s.demo, url: `${baseOf(req)}/m/${s.id}`, categories: s.categories, review: s.review || null, updatedAt: s.updatedAt, plan: shop.planOf(s), canSwitchPlan: shop.testing(), shop: s.shop || {}, labels: shop.LABELS, billing: billingOf(s) });

// The owner's current menu. A sample menu made in demo mode is not a real menu: once real reading is switched on it is ignored,
// so the owner starts at the upload screen instead of landing on a sample QR.
const currentStore = (ownerId) => {
  const s = db.storeOfOwner(ownerId);
  if (!s || (s.demo && config.extract.provider === 'claude')) return null;
  const o = db.owner(ownerId);
  return o && o.freshFrom && s.createdAt < o.freshFrom ? null : s; // test mode: a new login starts clean
};

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', 1);

  app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN' });
    next();
  });
  if (config.production) app.use((req, res, next) => { res.set('Strict-Transport-Security', 'max-age=15552000'); next(); });

  // Public, even during a private test: the legal pages (Razorpay checks them) and Razorpay's signed notices.
  app.get(legal.kinds.map((k) => '/' + k), (req, res) => res.type('html').send(legal.page(req.path.slice(1))));
  app.post('/webhooks/razorpay', express.raw({ type: () => true, limit: '64kb' }), (req, res) => {
    if (!billing.verifyWebhook(req.body, req.get('x-razorpay-signature'))) return res.status(400).json({ error: 'signature' });
    let ev = null;
    try { ev = JSON.parse(req.body.toString('utf8')); } catch (e) { return res.status(400).json({ error: 'bad_json' }); }
    const entity = ev && ev.payload && ev.payload.subscription && ev.payload.subscription.entity;
    const s = entity && entity.notes && entity.notes.storeId && db.store(String(entity.notes.storeId));
    // a notice about another (old or unused) subscription only counts when that one is the one now paying
    if (s && (!s.sub || s.sub.id === entity.id || (entity.status === 'active' && s.sub.status !== 'active'))) {
      s.sub = billing.apply(s.sub, entity, (Number(ev.created_at) || Math.floor(Date.now() / 1000)) * 1000);
      db.touch();
    } else if (s && entity.status === 'active') console.warn(`store ${s.id} has a second active subscription ${entity.id}: check it in Razorpay`);
    res.json({ ok: true });
  });

  require('./lib/gate')(app); // private-test passcode (only when ACCESS_CODE is set)
  app.use(express.json({ limit: '200kb' }));

  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: Math.max(config.limits.maxPdfBytes, config.limits.maxImageBytes), files: config.limits.maxFiles } });
  const mb = (n) => Math.round((n / 1048576) * 10) / 10;

  // for the hosting service's health check and your uptime monitor
  app.get('/healthz', async (req, res) => { const ok = await persist.healthy(); res.status(ok ? 200 : 503).json({ ok }); });

  // ---- public config -------------------------------------------------------------------------
  app.get('/api/config', (req, res) => res.json({
    demo: { sms: config.sms.provider === 'demo', extract: config.extract.provider === 'demo', images: config.images.provider === 'demo' },
    instagram: config.instagram.enabled,
    limits: { maxPdfMB: mb(config.limits.maxPdfBytes), maxPdfPages: config.limits.maxPdfPages, maxImageMB: mb(config.limits.maxImageBytes), maxImagePickMB: mb(config.limits.maxImagePickBytes), maxTotalMB: mb(config.limits.maxTotalBytes), maxFiles: config.limits.maxFiles },
    defaultCountryCode: config.defaultCountryCode
  }));

  // ---- login ---------------------------------------------------------------------------------
  app.post('/api/auth/request', async (req, res) => {
    const phone = auth.normalizePhone(req.body && req.body.phone);
    if (!phone) return res.status(400).json({ error: 'phone', message: 'Please enter a valid mobile number.' });
    try {
      const r = await auth.requestOtp(phone, req.ip);
      if (r.error) return res.status(429).json(r);
      res.json({ ok: true, phone: auth.maskPhone(phone), demoCode: r.demoCode });
    } catch (e) {
      console.error('otp send failed:', e.message);
      res.status(502).json({ error: 'sms', message: 'We could not send the code. Please try again.' });
    }
  });

  app.post('/api/auth/verify', (req, res) => {
    const phone = auth.normalizePhone(req.body && req.body.phone);
    if (!phone) return res.status(400).json({ error: 'phone', message: 'Please enter a valid mobile number.' });
    const r = auth.verifyOtp(phone, req.body.code);
    if (r.error) return res.status(r.error === 'wrong' ? 401 : 400).json(r);
    if (config.testMode) { r.owner.freshFrom = Date.now(); db.clearPending(r.owner.id); db.touch(); } // private test: every login is a fresh start
    res.set('Set-Cookie', auth.sessionCookie(r.owner.id)).json({ ok: true });
  });

  app.post('/api/auth/logout', (req, res) => res.set('Set-Cookie', auth.clearCookie()).json({ ok: true }));

  app.get('/api/me', (req, res) => {
    const owner = auth.readSession(req);
    if (!owner) return res.json({ loggedIn: false });
    const store = currentStore(owner.id);
    const job = jobs.activeJobOf(owner.id) || jobs.latestJobOf(owner.id);
    res.json({
      loggedIn: true, phone: auth.maskPhone(owner.phone),
      store: store ? ownerStore(store, req) : null,
      canRetry: !store && !!db.pending(owner.id),
      job: job && (job.step !== 'done' && job.step !== 'error' || (store && job.storeId === store.id)) ? jobs.publicJob(job) : null
    });
  });

  // ---- upload and processing -----------------------------------------------------------------
  app.post('/api/menu', auth.requireAuth, (req, res, next) => upload.array('files')(req, res, (err) => (err ? next(err) : handleUpload(req, res))));

  function handleUpload(req, res) {
    const files = req.files || [];
    // A PDF is read in the browser and only its text is sent (about 10 KB instead of up to 5 MB).
    const pdfText = typeof (req.body && req.body.text) === 'string' ? req.body.text : '';
    if (!files.length && !pdfText) return res.status(400).json({ error: 'no_file', message: 'Please choose a photo or PDF of your menu.' });
    if (pdfText && files.length) return res.status(400).json({ error: 'mixed', message: 'Please upload either one PDF or up to ' + config.limits.maxFiles + ' photos, not both.' });
    if (pdfText.length > config.limits.maxTextChars * 4) return res.status(413).json({ error: 'size', message: `This is too long to process as one menu. One menu can have up to ${config.limits.maxItems} items. Please upload a shorter menu, or split it into parts (for example the food menu first, then the drinks).` });
    const checked = [];
    let total = 0;
    const pdfRows = typeof (req.body && req.body.rows) === 'string' ? req.body.rows.slice(0, config.limits.maxTextChars * 4) : '';
    if (pdfText) checked.push({ mime: 'text/plain', text: pdfText, rows: pdfRows, name: 'menu.pdf', buffer: Buffer.alloc(0) });
    for (const f of files) {
      const mime = sniff(f.buffer);
      if (!mime) return res.status(415).json({ error: 'type', message: 'We can read JPG, PNG or WebP photos and PDF files only.' });
      if (mime === 'application/pdf' && f.buffer.length > config.limits.maxPdfBytes) return res.status(413).json({ error: 'size', message: `A PDF can be up to ${mb(config.limits.maxPdfBytes)} MB. Please upload a smaller PDF or photos of the menu.` });
      if (mime !== 'application/pdf' && f.buffer.length > config.limits.maxImageBytes) return res.status(413).json({ error: 'size', message: `A photo can be up to ${mb(config.limits.maxImageBytes)} MB once shrunk. Please choose a smaller photo.` });
      total += f.buffer.length;
      checked.push({ mime, buffer: f.buffer, name: f.originalname });
    }
    const pdfs = checked.filter((f) => f.mime === 'application/pdf').length;
    if (pdfs > 1 || (pdfs === 1 && checked.length > 1)) return res.status(400).json({ error: 'mixed', message: 'Please upload either one PDF or up to ' + config.limits.maxFiles + ' photos, not both.' });
    if (total > config.limits.maxTotalBytes) return res.status(413).json({ error: 'size', message: `Files are too large together (limit ${mb(config.limits.maxTotalBytes)} MB).` });
    // "Upload a new menu": replaces the menu inside the same QR (the old menu is kept as a backup)
    const cur = req.body && req.body.replace === '1' ? currentStore(req.owner.id) : null;
    const r = jobs.startJob(req.owner, checked, cur ? { replaceStoreId: cur.id } : undefined);
    if (r.error === 'busy') return res.status(409).json({ error: 'busy', message: 'We are already creating your menu.' });
    if (r.error === 'daily_limit') return res.status(429).json({ error: 'daily_limit', message: 'You have reached today\'s limit of menu uploads. Please try again tomorrow.' });
    if (r.error) return res.status(503).json({ error: 'server_busy', message: 'We are very busy right now. Please try again in a minute.' });
    res.status(202).json({ job: jobs.publicJob(r.job) });
  }

  // "Try again" after the AI step failed: uses the text saved from the last upload, no new upload needed
  app.post('/api/menu/retry', auth.requireAuth, (req, res) => {
    const r = jobs.startJob(req.owner, null, { retry: true });
    if (r.error === 'busy') return res.status(409).json({ error: 'busy', message: 'We are already creating your menu.' });
    if (r.error === 'nothing_to_retry') return res.status(404).json({ error: 'nothing_to_retry', message: 'Please upload your menu again.' });
    if (r.error) return res.status(503).json({ error: 'server_busy', message: 'We are very busy right now. Please try again in a minute.' });
    res.status(202).json({ job: jobs.publicJob(r.job) });
  });

  app.get('/api/jobs/:id', auth.requireAuth, (req, res) => {
    const j = jobs.job(req.params.id);
    if (!j || j.ownerId !== req.owner.id) return res.status(404).json({ error: 'not_found' });
    const store = j.storeId && db.store(j.storeId);
    res.json({ job: jobs.publicJob(j), store: store ? ownerStore(store, req) : null });
  });

  // ---- the owner's store ---------------------------------------------------------------------
  const mine = (req, res) => {
    const s = STORE_ID_RE.test(req.params.id) && db.store(req.params.id);
    if (!s || s.ownerId !== req.owner.id) { res.status(404).json({ error: 'not_found' }); return null; }
    return s;
  };

  // The editor saves the whole menu each time; see lib/menu.js for what is checked.
  app.put('/api/store/:id/menu', auth.requireAuth, (req, res) => {
    const s = mine(req, res);
    if (!s) return;
    const r = cleanMenu(req.body, s, config.limits.maxItems);
    if (r.error) return res.status(400).json(r.error);
    s.name = r.name;
    s.categories = r.categories;
    s.updatedAt = Date.now();
    db.touch();
    r.removedIds.forEach((id) => media.remove(s.id + '/' + id + '.jpg').catch(() => {}));
    res.json({ store: ownerStore(s, req) });
  });

  // The "please check" list shrinks as the owner adds or dismisses lines. Only what was already listed can stay listed.
  app.put('/api/store/:id/review', auth.requireAuth, (req, res) => {
    const s = mine(req, res);
    if (!s) return;
    const cur = s.review || { missed: [], doubtful: [], notes: [] };
    const keepMissed = new Set(Array.isArray(req.body && req.body.missed) ? req.body.missed.map(String) : []);
    const keepDoubtful = new Set(Array.isArray(req.body && req.body.doubtful) ? req.body.doubtful.map(String) : []);
    const keepNotes = req.body && req.body.notes === true;
    s.review = { missed: cur.missed.filter((l) => keepMissed.has(l)), doubtful: cur.doubtful.filter((d) => keepDoubtful.has(d.title)), notes: keepNotes ? cur.notes : [] };
    db.touch();
    res.json({ store: ownerStore(s, req) });
  });

  const findItem = (s, id) => s.categories.flatMap((c) => c.items).find((x) => x.id === id);

  // A picture the owner adds for one item (the editor sends a square JPEG; anything readable is accepted and tidied).
  app.post('/api/store/:id/items/:itemId/image', auth.requireAuth, express.raw({ type: () => true, limit: '4mb' }), async (req, res) => {
    const s = mine(req, res);
    if (!s) return;
    const it = ID_RE.test(req.params.itemId) && findItem(s, req.params.itemId);
    if (!it) return res.status(404).json({ error: 'not_found', message: 'That item is not in your menu yet.' });
    const buf = req.body;
    if (!Buffer.isBuffer(buf) || !['image/jpeg', 'image/png', 'image/webp'].includes(sniff(buf))) return res.status(415).json({ error: 'type', message: 'Please choose a JPG, PNG or WebP picture.' });
    let out;
    try { out = await processUpload(buf); } catch (e) { return res.status(422).json({ error: 'unreadable', message: 'We could not read that picture. Please try another one.' }); }
    await media.save(s.id + '/' + it.id + '.jpg', out.jpeg);
    it.image = `/media/${s.id}/${it.id}.jpg?v=${Date.now().toString(36)}`;
    it.color = out.color;
    it.userImage = true;
    s.updatedAt = Date.now();
    db.touch();
    res.json({ image: it.image, color: it.color });
  });

  app.delete('/api/store/:id/items/:itemId/image', auth.requireAuth, async (req, res) => {
    const s = mine(req, res);
    if (!s) return;
    const it = ID_RE.test(req.params.itemId) && findItem(s, req.params.itemId);
    if (!it) return res.status(404).json({ error: 'not_found' });
    it.image = ''; it.color = ''; delete it.userImage;
    await media.remove(s.id + '/' + it.id + '.jpg');
    s.updatedAt = Date.now();
    db.touch();
    res.json({ ok: true });
  });

  // "I will type my menu myself": an empty menu, with its QR code, to fill in.
  app.post('/api/store/blank', auth.requireAuth, (req, res) => {
    let s = currentStore(req.owner.id);
    if (!s) {
      s = { id: db.newId(8), ownerId: req.owner.id, name: clip(req.body && req.body.name, 60) || 'My Store', businessType: '', demo: false, createdAt: Date.now(), updatedAt: Date.now(), review: null, categories: [] };
      db.putStore(s);
      db.clearPending(req.owner.id);
    }
    res.json({ store: ownerStore(s, req) });
  });

  app.delete('/api/store/:id/logo', auth.requireAuth, async (req, res) => {
    const s = mine(req, res);
    if (!s) return;
    if (s.shop) delete s.shop.logo;
    await media.remove(s.id + '/logo.jpg');
    db.touch();
    res.json({ store: ownerStore(s, req) });
  });

  // ---- the subscription ------------------------------------------------------------------------
  const billingReady = (req, res) => {
    if (!billing.enabled()) { res.status(503).json({ error: 'billing_off', message: 'Online payment is not switched on yet.' }); return false; }
    if (!auth.allow('bill:' + req.owner.id, 30, 3600000)) { res.status(429).json({ error: 'too_many', message: 'Please wait a little and try again.' }); return false; }
    return true;
  };
  const providerFailed = (res, e) => { console.error('billing:', e.message); res.status(502).json({ error: 'billing', message: 'The payment service did not answer. Please try again.' }); };

  app.post('/api/store/:id/subscribe', auth.requireAuth, async (req, res) => {
    const s = mine(req, res);
    if (!s || !billingReady(req, res)) return;
    const period = req.body && req.body.period === 'yearly' ? 'yearly' : 'monthly';
    if (!billing.periods().includes(period)) return res.status(400).json({ error: 'period', message: 'That plan is not offered.' });
    if (s.sub && s.sub.status === 'active' && !s.sub.cancelAtEnd && billing.isActive(s.sub)) return res.status(409).json({ error: 'already', message: 'You already have an active subscription.' });
    if (s.sub && s.sub.status === 'created' && s.sub.period === period && s.sub.url) return res.json({ url: s.sub.url, store: ownerStore(s, req) }); // do not make a second one
    try {
      const entity = await billing.create(s.id, period);
      s.sub = { ...billing.apply(s.sub, entity, Date.now()), period };
      db.touch();
      res.json({ url: entity.short_url, store: ownerStore(s, req) });
    } catch (e) { providerFailed(res, e); }
  });

  app.post('/api/store/:id/subscription/refresh', auth.requireAuth, async (req, res) => {
    const s = mine(req, res);
    if (!s) return;
    if (!s.sub || !billing.enabled()) return res.json({ store: ownerStore(s, req) });
    if (!billingReady(req, res)) return;
    try {
      const entity = await billing.fetchOne(s.sub.id);
      s.sub = billing.apply(s.sub, entity, Date.now());
      db.touch();
      res.json({ store: ownerStore(s, req) });
    } catch (e) { providerFailed(res, e); }
  });

  app.post('/api/store/:id/subscription/cancel', auth.requireAuth, async (req, res) => {
    const s = mine(req, res);
    if (!s || !billingReady(req, res)) return;
    if (!s.sub) return res.status(404).json({ error: 'none', message: 'There is no subscription to cancel.' });
    try {
      const atEnd = billing.isActive(s.sub); // paid up: it runs to the end of what was paid. Not paid yet: cancel now.
      const entity = await billing.cancel(s.sub.id, atEnd);
      s.sub = { ...billing.apply(s.sub, entity, Date.now()), cancelAtEnd: atEnd };
      db.touch();
      res.json({ store: ownerStore(s, req) });
    } catch (e) { providerFailed(res, e); }
  });

  // ---- delete the account ----------------------------------------------------------------------
  app.delete('/api/account', auth.requireAuth, async (req, res) => {
    if (!req.body || req.body.confirm !== 'DELETE') return res.status(400).json({ error: 'confirm', message: 'Type DELETE to confirm.' });
    const stores = db.storesOfOwner(req.owner.id);
    // stop the money first: an account must never be gone while it is still being charged
    for (const s of stores) {
      if (!s.sub || ['cancelled', 'completed', 'expired'].includes(s.sub.status) || !billing.enabled()) continue;
      try { await billing.cancel(s.sub.id, false); } catch (e) {
        if (s.sub.status !== 'created') { console.error('cancel before delete:', e.message); return res.status(502).json({ error: 'billing', message: 'We could not cancel your subscription, so nothing was deleted. Please try again or contact us.' }); }
      }
    }
    for (const s of stores) { stats.remove(s.id); feedback.remove(s.id); await media.removeStore(s.id); }
    db.deleteOwner(req.owner.id);
    res.set('Set-Cookie', auth.clearCookie()).json({ ok: true });
  });

  // ---- paid extras, plan and insights ----------------------------------------------------------
  app.put('/api/store/:id/shop', auth.requireAuth, (req, res) => {
    const s = mine(req, res);
    if (!s) return;
    const b = req.body || {};
    if (shop.testing() && (b.plan === 'free' || b.plan === 'paid')) s.plan = b.plan;
    if (typeof b.name === 'string') { const name = clip(b.name, 60); if (!name) return res.status(400).json({ error: 'name', message: 'Please enter a store name.' }); s.name = name; }
    const r = shop.cleanShop(b, s.shop);
    if (r.error) return res.status(400).json(r.error);
    if (shop.isPaid(s)) s.shop = r.shop;
    s.updatedAt = Date.now();
    db.touch();
    res.json({ store: ownerStore(s, req) });
  });

  app.post('/api/store/:id/logo', auth.requireAuth, express.raw({ type: () => true, limit: '4mb' }), async (req, res) => {
    const s = mine(req, res);
    if (!s) return;
    if (!shop.isPaid(s)) return res.status(402).json({ error: 'paid', message: 'Your own logo is part of the paid plan.' });
    if (!Buffer.isBuffer(req.body) || !['image/jpeg', 'image/png', 'image/webp'].includes(sniff(req.body))) return res.status(415).json({ error: 'type', message: 'Please choose a JPG, PNG or WebP picture.' });
    let out;
    try { out = await processUpload(req.body); } catch (e) { return res.status(422).json({ error: 'unreadable', message: 'We could not read that picture. Please try another one.' }); }
    await media.save(s.id + '/logo.jpg', out.jpeg);
    s.shop = { ...(s.shop || {}), logo: `/media/${s.id}/logo.jpg?v=${Date.now().toString(36)}` };
    db.touch();
    res.json({ store: ownerStore(s, req) });
  });

  // An admin (you) switches a shop to paid after they pay: POST /api/admin/plan with the ADMIN_CODE header.
  app.post('/api/admin/plan', (req, res) => {
    const code = process.env.ADMIN_CODE;
    if (!code || req.get('x-admin-code') !== code) return res.status(404).json({ error: 'not_found' });
    const s = db.store(String((req.body && req.body.storeId) || ''));
    if (!s || !['free', 'paid'].includes(req.body.plan)) return res.status(400).json({ error: 'bad' });
    s.plan = req.body.plan; db.touch();
    res.json({ ok: true, storeId: s.id, plan: s.plan });
  });

  app.get('/api/store/:id/insights', auth.requireAuth, (req, res) => {
    const s = mine(req, res);
    if (!s) return;
    const full = stats.summary(s.id, req.query.days === '30' ? 30 : 7, s.categories.flatMap((c) => c.items));
    res.json(shop.isPaid(s) ? { plan: 'paid', ...full } : { plan: 'free', days: full.days, opens: full.opens });
  });

  // A scrambled code for the visitor's connection, different every day. The address itself is never stored.
  const connOf = (req) => crypto.createHmac('sha256', config.sessionSecret).update(new Date().toISOString().slice(0, 10) + '|' + req.ip).digest('hex').slice(0, 12);

  // Counting from the menu page. Public, anonymous and limited per visitor address (which is not stored).
  const hits = new Map();
  app.post('/m/:id/e', express.text({ type: () => true, limit: '4kb' }), (req, res) => {
    const s = STORE_ID_RE.test(req.params.id) && db.store(req.params.id);
    const now = Date.now();
    let h = hits.get(req.ip);
    if (!h || now - h.at > 60000) { if (hits.size > 5000) hits.clear(); h = { at: now, n: 0 }; hits.set(req.ip, h); }
    if (s && ++h.n <= 120) {
      let events = null;
      try { events = JSON.parse(req.body); } catch (e) { /* ignored */ }
      if (events) stats.record(s.id, events, new Set(s.categories.flatMap((c) => c.items.map((it) => it.id))), Date.now(), connOf(req));
    }
    res.status(204).end();
  });

  // Ratings from the menu page. Public and anonymous; 60 an hour per connection, so a full café on one Wi-Fi is not blocked.
  const rates = new Map();
  app.post('/m/:id/f', express.text({ type: () => true, limit: '6kb' }), (req, res) => {
    const s = STORE_ID_RE.test(req.params.id) && db.store(req.params.id);
    const ask = s && (shop.publicShop(s) || {}).rate;
    if (!ask) return res.status(404).json({ error: 'not_found' });
    const now = Date.now();
    let h = rates.get(req.ip);
    if (!h || now - h.at > 3600000) { if (rates.size > 5000) rates.clear(); h = { at: now, n: 0 }; rates.set(req.ip, h); }
    if (++h.n > 60) return res.status(429).json({ error: 'too_many' });
    let body = null;
    try { body = JSON.parse(req.body); } catch (e) { /* ignored */ }
    if (body) feedback.add(s.id, body, ask.questions, Date.now(), connOf(req));
    res.status(204).end();
  });

  app.get('/api/store/:id/feedback', auth.requireAuth, (req, res) => {
    const s = mine(req, res);
    if (!s) return;
    res.json(shop.isPaid(s) ? { plan: 'paid', ...feedback.summary(s.id) } : { plan: 'free' });
  });

  // ---- the customer-facing menu (what the QR code opens) -----------------------------------------
  let template = null;
  const dinerTemplate = () => (template = template || fs.readFileSync(path.join(PUBLIC, 'diner-template.html'), 'utf8'));
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  app.get('/m/:id', (req, res) => {
    const s = STORE_ID_RE.test(req.params.id) && db.store(req.params.id);
    if (!s) return res.status(404).type('html').send('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:system-ui;background:#0F0E0C;color:#fff;display:grid;place-items:center;height:100vh;margin:0;text-align:center"><div><h2>Menu not found</h2><p>This link may be old or mistyped.</p></div>');
    if (!s.categories.some((c) => c.items.length)) return res.set('Cache-Control', 'no-cache').type('html').send(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(s.name)}</title><body style="font-family:system-ui;background:#0F0E0C;color:#fff;display:grid;place-items:center;height:100vh;margin:0;text-align:center"><div><h2>${esc(s.name)}</h2><p>Our menu is coming soon.</p></div>`);
    const json = JSON.stringify(publicStore(s)).replace(/</g, '\\u003c').split(String.fromCharCode(0x2028)).join('').split(String.fromCharCode(0x2029)).join('');
    const html = dinerTemplate()
      // function replacers: a price such as "$$" or "$&" must not be read as a replacement pattern
      .replace('<head>', () => `<head><script>window.CRAVELY_STORE=${json}</script>`)
      .replace('<title>ScrollMyMenu</title>', () => `<title>${esc(s.name)}</title>`);
    res.set({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }).send(html);
  });

  app.use('/media', media.restore, express.static(jobs.MEDIA_DIR, { maxAge: '1d', index: false, dotfiles: 'ignore' }));
  app.use(express.static(PUBLIC, { index: 'index.html', maxAge: 0 }));

  // ---- errors ----------------------------------------------------------------------------------
  app.use('/api', (req, res) => res.status(404).json({ error: 'not_found' }));
  app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
    if (err instanceof multer.MulterError) {
      const msg = { LIMIT_FILE_SIZE: `That file is too large. A PDF can be up to ${mb(config.limits.maxPdfBytes)} MB and a photo up to ${mb(config.limits.maxImageBytes)} MB.`, LIMIT_FILE_COUNT: `Please upload at most ${config.limits.maxFiles} files.`, LIMIT_UNEXPECTED_FILE: 'Unexpected file.' }[err.code] || 'The upload could not be read.';
      return res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: 'upload', message: msg });
    }
    if (err && err.type === 'entity.too.large') return res.status(413).json({ error: 'size', message: 'That picture is too large. Please choose a smaller one.' });
    if (err && err.type === 'entity.parse.failed') return res.status(400).json({ error: 'bad_json', message: 'Bad request.' });
    console.error(err);
    res.status(500).json({ error: 'server', message: 'Something went wrong. Please try again.' });
  });
  return app;
}

module.exports = { createApp, sniff, publicStore };

