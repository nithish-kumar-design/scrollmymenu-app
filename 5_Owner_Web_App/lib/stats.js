'use strict';
// Anonymous menu counts, per store and per day (India time): opens, item views and saves, searches that found nothing,
// button taps. No diner is identified: no cookie, no phone number, no IP address is stored.
const fs = require('fs');
const path = require('path');
const config = require('./config');
const persist = require('./persist');

const FILE = path.join(config.dataDir, 'stats.json');
const KEEP_DAYS = 60;
let data = {};
if (persist.active()) data = persist.read('stats');
else try { data = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { try { data = JSON.parse(fs.readFileSync(FILE + '.bak', 'utf8')); } catch (x) { /* start empty */ } }

let timer = null;
function flush() {
  if (!timer) return;
  clearTimeout(timer); timer = null;
  if (persist.active()) { persist.write('stats', data); return; }
  try {
    fs.mkdirSync(config.dataDir, { recursive: true });
    fs.writeFileSync(FILE + '.tmp', JSON.stringify(data));
    if (fs.existsSync(FILE)) fs.copyFileSync(FILE, FILE + '.bak');
    fs.renameSync(FILE + '.tmp', FILE);
  } catch (e) { console.error('stats not saved:', e.message); }
}
const later = () => { if (!timer) { timer = setTimeout(flush, 2000); timer.unref(); } };
process.on('exit', flush);

const ist = (at) => new Date(at + 19800000);
const dayKey = (at) => ist(at).toISOString().slice(0, 10);
const bump = (o, k) => { o[k] = (o[k] || 0) + 1; };

const PER_ITEM = 3; // saves of one item a day from one connection that count towards "most saved"
const seen = new Map();
let seenDay = '';
function record(storeId, events, itemIds, at = Date.now(), conn = '') {
  if (dayKey(at) !== seenDay || seen.size > 50000) { seen.clear(); seenDay = dayKey(at); }
  const store = data[storeId] || (data[storeId] = {});
  const k = dayKey(at);
  if (!store[k]) {
    store[k] = { opens: 0, hours: {}, views: {}, saves: {}, none: {}, searches: 0, acts: {} };
    Object.keys(store).sort().slice(0, -KEEP_DAYS).forEach((old) => delete store[old]);
  }
  const d = store[k];
  for (const e of (Array.isArray(events) ? events : []).slice(0, 40)) {
    if (!e) continue;
    if (e.t === 'open') { d.opens += 1; bump(d.hours, ist(at).getUTCHours()); }
    else if ((e.t === 'view' || e.t === 'save') && itemIds.has(e.id)) {
      if (e.t === 'save' && conn) {
        const k = storeId + '|' + conn + '|' + e.id;
        seen.set(k, (seen.get(k) || 0) + 1);
        if (seen.get(k) > PER_ITEM) continue;
      }
      bump(e.t === 'view' ? d.views : d.saves, e.id);
    }
    else if (e.t === 'search') {
      // long digit runs (a phone number typed by mistake) are never kept
      const q = String(e.q || '').toLowerCase().replace(/\d{5,}/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
      if (q.length < 2) continue;
      d.searches += 1;
      if (e.n === 0 && (d.none[q] || Object.keys(d.none).length < 200)) bump(d.none, q);
    } else if (e.t === 'act' && ['call', 'whatsapp', 'directions', 'review', 'share', 'offer'].includes(e.a)) bump(d.acts, e.a);
  }
  later();
}

// Totals for the last `days` days, plus the number of opens in the period before (to show the change).
function summary(storeId, days, items, now = Date.now()) {
  const store = data[storeId] || {};
  const out = { days, opens: 0, prevOpens: 0, searches: 0, views: {}, saves: {}, none: {}, hours: {}, acts: {} };
  const add = (to, from) => Object.entries(from || {}).forEach(([k, n]) => { to[k] = (to[k] || 0) + n; });
  for (let i = 0; i < days * 2; i++) {
    const d = store[dayKey(now - i * 86400000)];
    if (!d) continue;
    if (i >= days) { out.prevOpens += d.opens; continue; }
    out.opens += d.opens; out.searches += d.searches;
    ['views', 'saves', 'none', 'hours', 'acts'].forEach((f) => add(out[f], d[f]));
  }
  const title = new Map(items.map((it) => [it.id, it.title]));
  const top = (o, n, name) => Object.entries(o).map(([k, v]) => ({ name: name(k), n: v })).filter((x) => x.name).sort((a, b) => b.n - a.n).slice(0, n);
  return {
    days, opens: out.opens, prevOpens: out.prevOpens, searches: out.searches, acts: out.acts,
    topViewed: top(out.views, 5, (id) => title.get(id)),
    topSaved: top(out.saves, 5, (id) => title.get(id)),
    notFound: top(out.none, 8, (q) => q),
    busyHours: top(out.hours, 3, (h) => h).map((x) => ({ hour: Number(x.name), n: x.n }))
  };
}

// The items saved at least `min` times in the last `days` days, most saved first, `top` at most.
function popular(storeId, { min, days = 30, top = 5 }, now = Date.now()) {
  const store = data[storeId] || {};
  const saves = {};
  for (let i = 0; i < days; i++) {
    const d = store[dayKey(now - i * 86400000)];
    if (d) Object.entries(d.saves).forEach(([id, n]) => { saves[id] = (saves[id] || 0) + n; });
  }
  return new Set(Object.entries(saves).filter(([, n]) => n >= min).sort((a, b) => b[1] - a[1]).slice(0, top).map(([id]) => id));
}

const remove = (storeId) => { delete data[storeId]; later(); };

module.exports = { record, summary, popular, remove, flush };
