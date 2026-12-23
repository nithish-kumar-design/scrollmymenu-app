'use strict';
// A tiny JSON-file database: fine for a prototype and a few thousand stores. Replace with a real
// database (Postgres, Firestore...) before heavy use; everything else only calls these functions.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('./config');
const persist = require('./persist');

const FILE = path.join(config.dataDir, 'db.json');
fs.mkdirSync(config.dataDir, { recursive: true });

// Loading is careful: a file that exists but cannot be read is NEVER treated as "empty" (the next save would overwrite
// every store). It is set aside under a new name and the last good copy (db.json.bak) is used instead.
function load() {
  const empty = { owners: {}, stores: {}, pending: {} };
  if (persist.active()) return { ...empty, ...persist.read('db') };
  for (const f of [FILE, FILE + '.bak']) {
    if (!fs.existsSync(f)) continue;
    try { return { ...empty, ...JSON.parse(fs.readFileSync(f, 'utf8')) }; } catch (e) {
      try { fs.renameSync(f, f + '.corrupt-' + Date.now()); } catch (x) { /* ignore */ }
      console.error('db file unreadable, set aside:', f);
    }
  }
  return empty;
}
let data = load();

let timer = null;
let lastBackup = 0;
function flush() {
  clearTimeout(timer);
  timer = null;
  if (persist.active()) { persist.write('db', data); return; }
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data));
  // keep the previous good file as a backup (at most once a minute), then swap in the new one atomically
  try { if (fs.existsSync(FILE) && Date.now() - lastBackup > 60000) { fs.copyFileSync(FILE, FILE + '.bak'); lastBackup = Date.now(); } } catch (e) { /* ignore */ }
  fs.renameSync(tmp, FILE); // atomic: a crash never leaves a half-written file
}
function save() { if (!timer) timer = setTimeout(flush, 150); }
process.on('exit', () => { if (timer) flush(); });

const id = (n = 9) => crypto.randomBytes(n).toString('base64url').replace(/[-_]/g, 'x').slice(0, n).toLowerCase();

module.exports = {
  flush,
  newId: id,

  ownerByPhone(phone) { return Object.values(data.owners).find((o) => o.phone === phone) || null; },
  owner(ownerId) { return data.owners[ownerId] || null; },
  createOwner(phone) {
    const o = { id: id(10), phone, createdAt: Date.now(), uploads: [] };
    data.owners[o.id] = o;
    save();
    return o;
  },
  recordUpload(ownerId) {
    const o = data.owners[ownerId];
    o.uploads = (o.uploads || []).filter((t) => Date.now() - t < 86400000).concat(Date.now());
    save();
  },
  uploadsToday(ownerId) {
    const o = data.owners[ownerId];
    return ((o && o.uploads) || []).filter((t) => Date.now() - t < 86400000).length;
  },

  store(storeId) { return data.stores[storeId] || null; },
  storeOfOwner(ownerId) {
    return Object.values(data.stores).filter((s) => s.ownerId === ownerId).sort((a, b) => b.createdAt - a.createdAt)[0] || null;
  },
  putStore(store) { data.stores[store.id] = store; save(); return store; },
  touch() { save(); },
  storesOfOwner(ownerId) { return Object.values(data.stores).filter((s) => s.ownerId === ownerId); },
  deleteOwner(ownerId) {
    Object.values(data.stores).filter((s) => s.ownerId === ownerId).forEach((s) => delete data.stores[s.id]);
    delete data.owners[ownerId];
    if (data.pending) delete data.pending[ownerId];
    flush();
  },

  // The text of the owner's last upload, kept until their menu is created, so "Try again" never needs another upload.
  putPending(ownerId, p) { data.pending = data.pending || {}; data.pending[ownerId] = { ...p, at: Date.now() }; save(); },
  pending(ownerId) { const p = data.pending && data.pending[ownerId]; return p && Date.now() - p.at < 86400000 ? p : null; },
  clearPending(ownerId) { if (data.pending && data.pending[ownerId]) { delete data.pending[ownerId]; save(); } }
};
