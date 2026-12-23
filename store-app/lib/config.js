'use strict';
// All settings come from environment variables (see .env.example). With none set, the app runs in
// DEMO mode: no SMS is sent, no AI service is called, nothing costs money.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const e = process.env;
const num = (v, d) => (v === undefined || v === '' || Number.isNaN(Number(v)) ? d : Number(v));
const production = e.NODE_ENV === 'production';
const port = num(e.PORT, 3000);
const baseUrl = (e.BASE_URL || `http://localhost:${port}`).replace(/\/$/, '');

// In demo mode the login code is shown on screen instead of being texted, so anyone could log in as any number. Never in production.
const smsProvider = e.SMS_PROVIDER || (e.MSG91_AUTH_KEY ? 'msg91' : e.TWILIO_ACCOUNT_SID ? 'twilio' : 'demo');
// ACCESS_CODE = a private test: only people who know the passcode can reach the app at all, so the on-screen login code is acceptable.
const accessCode = e.ACCESS_CODE || '';
if (production && smsProvider === 'demo' && !accessCode && e.ALLOW_DEMO_SMS !== '1') throw new Error('Set up real SMS (MSG91_AUTH_KEY and MSG91_TEMPLATE_ID, or the TWILIO_ settings) when NODE_ENV=production: the demo login shows the code on screen.');
// Private test mode: every login starts at a clean upload screen and every menu has the paid features. On with a passcode; TEST_MODE=0 turns it off.
const testMode = e.TEST_MODE === '0' ? false : !!accessCode || e.TEST_MODE === '1';
const baseUrlFixed = !!e.BASE_URL; // without BASE_URL the address is taken from each request (needed when the host assigns the address)
if (production && baseUrlFixed && !baseUrl.startsWith('https://')) throw new Error('BASE_URL must be an https address when NODE_ENV=production (QR codes and phone sharing need it).');

// Where the database and photos live. In production the default is OUTSIDE the app folder, so a new deployment never wipes the menus.
function pickDataDir() {
  if (e.DATA_DIR) return e.DATA_DIR;
  if (production) {
    const home = path.join(os.homedir(), 'scrollmymenu-data');
    try { fs.mkdirSync(home, { recursive: true }); fs.accessSync(home, fs.constants.W_OK); return home; } catch (x) { /* fall back below */ }
  }
  return path.join(__dirname, '..', 'data');
}
const dataDir = pickDataDir();
// Login cookies are signed with a secret. In production it is made once and kept in the data folder, so nothing has to be typed in.
function pickSecret() {
  if (e.SESSION_SECRET) return e.SESSION_SECRET;
  if (!production) return crypto.randomBytes(32).toString('hex'); // demo: sessions end when the app restarts
  const file = path.join(dataDir, 'session.secret');
  try { fs.mkdirSync(dataDir, { recursive: true }); } catch (x) { /* ignore */ }
  try { const s = fs.readFileSync(file, 'utf8').trim(); if (s.length >= 32) return s; } catch (x) { /* make one */ }
  const s = crypto.randomBytes(32).toString('hex');
  try { fs.writeFileSync(file, s, { mode: 0o600 }); } catch (x) { /* kept for this run only */ }
  return s;
}

module.exports = {
  production,
  port,
  baseUrl,
  baseUrlFixed,
  accessCode,
  popularMin: num(e.POPULAR_MIN, 25), // saves in 30 days before a dish is marked "Popular" by itself
  testMode, // every login starts at a clean upload screen (old menus stay online)
  trustProxy: e.TRUST_PROXY === '1' || (production && e.TRUST_PROXY !== '0'),
  dataDir,
  sessionSecret: pickSecret(),
  secureCookie: production || baseUrl.startsWith('https://'),
  defaultCountryCode: e.DEFAULT_COUNTRY_CODE || '91',

  // Demo mode only: pretend the AI is slow, so the progress screens can be seen (milliseconds, 0 = instant).
  demoDelayMs: num(e.DEMO_DELAY_MS, 0),

  limits: {
    // One PDF, OR up to 5 photos: never both. Separate size limits keep the amount of text (and so the AI cost) small.
    maxPdfBytes: num(e.MAX_PDF_MB, 5) * 1024 * 1024,
    maxPdfPages: num(e.MAX_PDF_PAGES, 10),
    maxImageBytes: num(e.MAX_IMAGE_MB, 2) * 1024 * 1024, // what is sent: photos are shrunk to ~0.2 MB in the browser first
    maxImagePickBytes: num(e.MAX_IMAGE_PICK_MB, 25) * 1024 * 1024, // what a person may choose (before shrinking)
    maxTotalBytes: num(e.MAX_TOTAL_MB, 10) * 1024 * 1024,
    maxFiles: num(e.MAX_FILES, 5), // photos
    maxTextChars: num(e.MAX_TEXT_CHARS, 40000), // text passed to the AI (about 7,000 words, room for 150 items with descriptions); longer is refused, never cut
    maxItems: num(e.MAX_ITEMS, 150), // one menu holds at most this many items; more is refused with a clear message
    maxImages: num(e.MAX_IMAGES, 30),
    uploadsPerOwnerPerDay: num(e.UPLOADS_PER_DAY, testMode ? 1000 : 10), // private test mode: retest as often as you like
    concurrentJobs: num(e.MAX_CONCURRENT_JOBS, 4),
    imageConcurrency: num(e.IMAGE_CONCURRENCY, 6),
    imageTimeoutMs: num(e.IMAGE_TIMEOUT_MS, 45000)
  },

  sms: {
    provider: smsProvider,
    perDay: num(e.SMS_PER_DAY, 500), // a ceiling on what login codes can cost in one day
    msg91: { authKey: e.MSG91_AUTH_KEY, templateId: e.MSG91_TEMPLATE_ID },
    twilio: { sid: e.TWILIO_ACCOUNT_SID, token: e.TWILIO_AUTH_TOKEN, from: e.TWILIO_FROM }
  },

  // The paid plan (lib/billing.js). The prices shown must match the plans made in the Razorpay dashboard.
  billing: {
    keyId: e.RAZORPAY_KEY_ID, keySecret: e.RAZORPAY_KEY_SECRET, webhookSecret: e.RAZORPAY_WEBHOOK_SECRET,
    planMonthly: e.RAZORPAY_PLAN_MONTHLY, planYearly: e.RAZORPAY_PLAN_YEARLY,
    priceMonthly: e.PRICE_MONTHLY || '₹299', priceYearly: e.PRICE_YEARLY || '₹2,999'
  },

  // Shown on the privacy, terms, refunds and contact pages.
  business: { name: e.BUSINESS_NAME || '', address: e.BUSINESS_ADDRESS || '', email: e.SUPPORT_EMAIL || '', phone: e.SUPPORT_PHONE || '' },

  // Reading the letters on a photo (the only step that looks at a picture; it keeps the text and discards the picture).
  ocr: {
    provider: e.GOOGLE_VISION_API_KEY ? 'google' : 'demo',
    apiKey: e.GOOGLE_VISION_API_KEY,
    timeoutMs: num(e.OCR_TIMEOUT_MS, 30000)
  },

  // Organising that text into categories, items and prices. It receives text only, never a picture.
  extract: {
    provider: e.ANTHROPIC_API_KEY ? 'claude' : 'demo',
    apiKey: e.ANTHROPIC_API_KEY,
    // A fast, low-cost text model is enough to organise menu text.
    // FIXED on purpose: menus are always organised by Claude Haiku 5.5. There is no setting, environment variable or screen
    // that can change it (a different model is a code change that needs review).
    model: 'claude-haiku-5-5',
    timeoutMs: num(e.EXTRACT_TIMEOUT_MS, 120000)
  },

  images: {
    provider: e.IMAGE_PROVIDER || (e.OPENAI_API_KEY ? 'openai' : 'demo'),
    openai: { apiKey: e.OPENAI_API_KEY, model: e.IMAGE_MODEL || 'gpt-image-1', quality: e.IMAGE_QUALITY || 'low' }
  },

  // "Continue with Instagram" needs a Meta app review before it can be switched on; not built yet.
  instagram: { enabled: false }
};
