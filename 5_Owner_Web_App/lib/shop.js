'use strict';
// Plans and the paid "shop" extras of a menu: action buttons, offer, logo, item labels and sold-out.
const config = require('./config');
const billing = require('./billing');

// Two optional text labels per item (paid). The owner picks from this list or types a word of up to 12 characters.
// three words that suit any kind of store; an owner can also type their own
const LABELS = ['Bestseller', 'New', 'Recommended'];
const OLD = { veg: 'Veg', nonveg: 'Non-veg', egg: 'Egg' }; // saved by an earlier local version
const cleanWord = (v) => { const w = String(v == null ? '' : v).replace(/[^\p{L}\p{M}\p{N} '&-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12).trim(); return OLD[w] || w; };
const CTAS = ['Order', 'Book', 'Enquire'];
// While testing (private test mode or on your own computer) every menu starts as paid, and the owner screen can switch it.
const testing = () => config.testMode || !config.production;
// a paid subscription always counts; s.plan is a plan given by hand (by you, or the test switch)
const planOf = (s) => (billing.isActive(s.sub) ? 'paid' : s.plan || (testing() ? 'paid' : 'free'));
const isPaid = (s) => planOf(s) === 'paid';

const text = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
const phone = (v) => { const d = text(v, 30).replace(/\D/g, ''); return d.length === 10 ? config.defaultCountryCode + d : d.length >= 8 && d.length <= 15 ? d : ''; };
const link = (v) => { let t = text(v, 500); if (!t) return ''; if (!/^https?:\/\//i.test(t)) t = 'https://' + t; try { const u = new URL(t); return u.hostname.includes('.') ? u.href.replace(/^http:/, 'https:') : ''; } catch (e) { return ''; } };

// Up to 3 offers, each a short message with an optional last day. (A single offer saved earlier still counts.)
const offersOf = (x) => (Array.isArray(x && x.offers) ? x.offers : x && x.offer ? [{ text: x.offer, until: x.offerUntil }] : [])
  .map((o) => ({ text: text(o && o.text, 80), until: o && /^\d{4}-\d{2}-\d{2}$/.test(o.until) ? o.until : '' }))
  .filter((o) => o.text).slice(0, 3);

// The feedback form: up to 3 questions. Answer kinds: mood (Great/Okay/Poor), yesno, text.
const ANSWERS = ['mood', 'yesno', 'text'];
const DEFAULT_QUESTIONS = [{ q: 'How was your experience?', a: 'mood' }];
const questionsOf = (list) => (Array.isArray(list) ? list : []).map((x) => ({ q: text(x && x.q, 60), a: ANSWERS.includes(x && x.a) ? x.a : 'mood' })).filter((x) => x.q).slice(0, 3);

// What the owner typed -> what is stored. A value that is not usable is reported by name, never silently dropped.
function cleanShop(body, current) {
  const b = body || {}, cur = current || {}, bad = [];
  const pick = (key, clean, label) => { if (b[key] === undefined) return cur[key] || ''; const v = clean(b[key]); if (text(b[key], 500) && !v) bad.push(label); return v; };
  const shop = {
    call: pick('call', phone, 'phone number'),
    whatsapp: pick('whatsapp', phone, 'WhatsApp number'),
    directions: pick('directions', link, 'directions link'),
    review: pick('review', link, 'Google review link'),
    cta: b.cta === undefined ? cur.cta || 'Order' : CTAS.includes(b.cta) ? b.cta : 'Order',
    offers: b.offers === undefined ? offersOf(cur) : offersOf({ offers: b.offers }),
    hidePowered: b.hidePowered === undefined ? !!cur.hidePowered : b.hidePowered === true,
    logo: cur.logo || '',
    filter: b.filter === undefined ? cur.filter !== false : b.filter === true,
    autoPopular: b.autoPopular === undefined ? cur.autoPopular !== false : b.autoPopular === true,
    askRating: b.askRating === undefined ? cur.askRating !== false : b.askRating === true,
    questions: b.questions === undefined ? cur.questions : questionsOf(b.questions)
  };
  return bad.length ? { error: { error: 'shop', message: 'Please check the ' + bad.join(' and the ') + '.' } } : { shop };
}

const today = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10); // India date

// What a diner's page gets. Free menus get none of it.
function publicShop(s) {
  if (!isPaid(s)) return null;
  const x = s.shop || {}, o = {};
  if (x.askRating !== false) o.rate = { questions: x.questions === undefined ? DEFAULT_QUESTIONS : x.questions };
  ['call', 'whatsapp', 'directions', 'review', 'logo'].forEach((k) => { if (x[k]) o[k] = x[k]; });
  o.cta = x.cta || 'Order';
  const live = offersOf(x).filter((f) => !f.until || f.until >= today()); // ended offers are not shown
  if (live.length) o.offers = live;
  if (x.hidePowered) o.hidePowered = true;
  if (x.filter === false) o.filter = false; // the owner switched the label filter off
  return o;
}

module.exports = { DEFAULT_QUESTIONS, offersOf, LABELS, cleanWord, CTAS, testing, planOf, isPaid, cleanShop, publicShop, today };
