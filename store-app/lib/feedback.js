'use strict';
// Ratings and answers left by diners, per store. No name, phone number or address is asked for or stored;
// long digit runs (a phone number typed into a comment) are removed.
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');
const config = require('./config');
const persist = require('./persist');

const FILE = path.join(config.dataDir, 'feedback.json');
const KEEP = 500; // latest answers kept per store
const PER_CONNECTION = 5; // ratings a day from one internet connection that count; more are set aside (a script, not diners)
let data = {};
if (persist.active()) data = persist.read('feedback');
else try { data = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { try { data = JSON.parse(fs.readFileSync(FILE + '.bak', 'utf8')); } catch (x) { /* start empty */ } }

function save() {
  if (persist.active()) { persist.write('feedback', data); return; }
  try {
    fs.mkdirSync(config.dataDir, { recursive: true });
    fs.writeFileSync(FILE + '.tmp', JSON.stringify(data));
    if (fs.existsSync(FILE)) fs.copyFileSync(FILE, FILE + '.bak');
    fs.renameSync(FILE + '.tmp', FILE);
  } catch (e) { console.error('feedback not saved:', e.message); }
}

const clean = (v, n) => String(v == null ? '' : v).replace(/\d[\d\s-]{6,}\d/g, '').replace(/\s+/g, ' ').trim().slice(0, n);

// questions: what the store asks. Only answers to those questions are kept. Returns false when nothing was said.
// conn: a scrambled code for the internet connection that changes every day (the address itself is never stored).
function add(storeId, body, questions, at = Date.now(), conn = '') {
  const stars = Number.isInteger(body && body.stars) && body.stars >= 1 && body.stars <= 5 ? body.stars : 0;
  const comment = clean(body && body.comment, 300);
  const known = new Set((questions || []).map((x) => x.q));
  const answers = (Array.isArray(body && body.answers) ? body.answers : []).filter((x) => x && known.has(x.q)).slice(0, 3)
    .map((x) => ({ q: x.q, a: clean(x.a, 300) })).filter((x) => x.a);
  if (!stars && !comment && !answers.length) return false;
  // one rating per phone per day (India time): a second one replaces the first. Only a scrambled form of the phone's code is kept.
  const code = String((body && body.pid) || '').slice(0, 40);
  const who = code ? crypto.createHash('sha256').update(storeId + ':' + code).digest('hex').slice(0, 16) : '';
  const day = (t) => new Date(t + 19800000).toISOString().slice(0, 10);
  const others = (data[storeId] || []).filter((f) => !(who && f.who === who && day(f.at) === day(at)));
  const extra = !!conn && others.filter((f) => f.conn === conn && !f.extra && day(f.at) === day(at)).length >= PER_CONNECTION;
  data[storeId] = others.concat({ at, stars, comment, answers, ...(who ? { who } : {}), ...(conn ? { conn } : {}), ...(extra ? { extra: true } : {}) }).slice(-KEEP);
  save();
  return true;
}

function summary(storeId) {
  const all = data[storeId] || [];
  const list = all.filter((f) => !f.extra);
  const byStar = [0, 0, 0, 0, 0];
  const tallies = {};
  list.forEach((f) => {
    if (f.stars) byStar[f.stars - 1] += 1;
    f.answers.forEach((x) => { if (['Great', 'Okay', 'Poor', 'Yes', 'No'].includes(x.a)) { const t = tallies[x.q] || (tallies[x.q] = {}); t[x.a] = (t[x.a] || 0) + 1; } });
  });
  const rated = byStar.reduce((a, b) => a + b, 0);
  return {
    total: list.length, notCounted: all.length - list.length, rated, average: rated ? Math.round((byStar.reduce((a, n, i) => a + n * (i + 1), 0) / rated) * 10) / 10 : 0, byStar, tallies,
    latest: list.slice(-30).reverse().map(({ who, conn, ...f }) => f)
  };
}

const remove = (storeId) => { delete data[storeId]; save(); };

module.exports = { add, summary, remove };
