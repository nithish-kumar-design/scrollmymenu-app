'use strict';
// Where the data is kept.
//  - Without DATABASE_URL: JSON files in the data folder (db.js, stats.js and feedback.js do that themselves).
//  - With DATABASE_URL (Postgres: Neon, Supabase, ...): every owner, store, day-count and rating list is one row, and only
//    what changed is written. Pictures are kept there too, with the disk as a cache, so a new server loses nothing.
// Data is held in memory while the app runs, so run ONE copy of the app against one database.
const fs = require('fs');
const path = require('path');

const DEPTH = { db: 2, stats: 1, feedback: 1 }; // db = {owners:{id}, stores:{id}, pending:{id}}; the others = {storeId}
let run = null; // (sql, params) -> Promise<{ rows }>
let pool = null;
const loaded = {};
const written = new Map(); // row key -> the text last stored
const latest = {}; // name -> the live object, for retrying
let chain = Promise.resolve();
let failing = 0;

const rowsOf = (name, data) => {
  const out = new Map();
  if (DEPTH[name] === 2) Object.entries(data).forEach(([group, items]) => Object.entries(items || {}).forEach(([id, v]) => out.set(`${name}/${group}/${id}`, JSON.stringify(v))));
  else Object.entries(data).forEach(([id, v]) => out.set(`${name}/${id}`, JSON.stringify(v)));
  return out;
};

// Chains database work so writes happen in order; a failure is reported and never stops later writes.
const queue = (job) => {
  chain = chain.then(job).then(() => { failing = 0; }).catch((e) => { failing += 1; console.error('database write failed:', e.message); });
  return chain;
};

function write(name, data) {
  latest[name] = data;
  const rows = rowsOf(name, data);
  const upserts = [...rows].filter(([k, v]) => written.get(k) !== v);
  const gone = [...written.keys()].filter((k) => k.startsWith(name + '/') && !rows.has(k));
  if (!upserts.length && !gone.length) return chain;
  upserts.forEach(([k, v]) => written.set(k, v));
  gone.forEach((k) => written.delete(k));
  return queue(async () => {
    try {
      for (const [k, v] of upserts) await run('INSERT INTO smm_docs (k, v) VALUES ($1, $2) ON CONFLICT (k) DO UPDATE SET v = $2, updated_at = now()', [k, v]);
      for (const k of gone) await run('DELETE FROM smm_docs WHERE k = $1', [k]);
    } catch (e) {
      // forget that they were written, and try again shortly
      upserts.forEach(([k]) => written.delete(k));
      gone.forEach((k) => written.set(k, ''));
      setTimeout(() => write(name, latest[name]), 5000).unref();
      throw e;
    }
  });
}

const read = (name) => loaded[name] || {};

// ---- pictures -------------------------------------------------------------------------------------
const putFile = (rel, bytes) => run && queue(() => run('INSERT INTO smm_files (path, bytes) VALUES ($1, $2) ON CONFLICT (path) DO UPDATE SET bytes = $2, updated_at = now()', [rel, bytes]));
const deleteFile = (rel) => run && queue(() => run('DELETE FROM smm_files WHERE path = $1', [rel]));
const deleteFolder = (prefix) => run && queue(() => run('DELETE FROM smm_files WHERE path LIKE $1', [prefix.replace(/[%_\\]/g, '\\$&') + '/%']));
async function getFile(rel) {
  if (!run) return null;
  await chain; // a picture saved a moment ago
  const r = await run('SELECT bytes FROM smm_files WHERE path = $1', [rel]);
  return r.rows.length ? Buffer.from(r.rows[0].bytes) : null;
}

// ---- start and stop -------------------------------------------------------------------------------
// The first time a database is used, what is already in the data folder is copied in, so switching loses nothing.
async function importFiles(dataDir) {
  if (!dataDir) return 0;
  let n = 0;
  for (const name of Object.keys(DEPTH)) {
    const file = path.join(dataDir, name + '.json');
    if (!fs.existsSync(file)) continue;
    const data = JSON.parse(fs.readFileSync(file, 'utf8')); // unreadable: stop here rather than start empty
    loaded[name] = data;
    await write(name, data);
    n += 1;
  }
  const media = path.join(dataDir, 'media');
  if (fs.existsSync(media)) {
    for (const store of fs.readdirSync(media)) {
      for (const f of fs.readdirSync(path.join(media, store))) await putFile(store + '/' + f, fs.readFileSync(path.join(media, store, f)));
    }
  }
  if (failing) throw new Error('the existing data could not be copied into the database');
  return n;
}

// options: { url, query (for tests), dataDir }. Returns true when a database is in use.
async function init(options = {}) {
  const url = options.url !== undefined ? options.url : process.env.DATABASE_URL;
  if (!options.query && !url) return false;
  if (options.query) run = options.query;
  else {
    const { Pool } = require('pg');
    pool = new Pool({ connectionString: url, max: 4, connectionTimeoutMillis: 15000, idleTimeoutMillis: 30000, ...(process.env.DATABASE_CA ? { ssl: { ca: process.env.DATABASE_CA } } : {}) });
    pool.on('error', (e) => console.error('database connection error:', e.message));
    run = (text, params) => pool.query(text, params);
  }
  await run('CREATE TABLE IF NOT EXISTS smm_docs (k text PRIMARY KEY, v text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())');
  await run('CREATE TABLE IF NOT EXISTS smm_files (path text PRIMARY KEY, bytes bytea NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())');
  const { rows } = await run('SELECT k, v FROM smm_docs');
  if (!rows.length) {
    const n = await importFiles(options.dataDir);
    if (n) console.log(`copied ${n} existing data file(s) into the database`);
  }
  for (const { k, v } of rows) {
    const [name, a, b] = k.split('/');
    if (!DEPTH[name]) continue;
    loaded[name] = loaded[name] || {};
    if (DEPTH[name] === 2) { loaded[name][a] = loaded[name][a] || {}; loaded[name][a][b] = JSON.parse(v); } else loaded[name][a] = JSON.parse(v);
    written.set(k, v);
  }
  return true;
}

const active = () => !!run;
const drain = () => chain;
async function healthy() { if (!run) return true; try { await run('SELECT 1'); return failing < 3; } catch (e) { return false; } }
async function close() { await chain; if (pool) await pool.end(); }
// for tests
function reset() { run = null; pool = null; written.clear(); Object.keys(loaded).forEach((k) => delete loaded[k]); chain = Promise.resolve(); failing = 0; }

module.exports = { init, active, read, write, putFile, getFile, deleteFile, deleteFolder, drain, healthy, close, reset };
