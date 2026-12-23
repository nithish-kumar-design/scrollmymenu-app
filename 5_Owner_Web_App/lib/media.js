'use strict';
// The pictures of a menu (items and logo): on disk, and also in the database when there is one.
const fs = require('fs');
const path = require('path');
const config = require('./config');
const persist = require('./persist');

const DIR = path.join(config.dataDir, 'media');
const REL = /^[a-z0-9]{1,20}\/[a-z0-9]{1,24}\.jpg$/i;

async function save(rel, bytes) {
  fs.mkdirSync(path.join(DIR, path.dirname(rel)), { recursive: true });
  await fs.promises.writeFile(path.join(DIR, rel), bytes);
  persist.putFile(rel, bytes);
}
async function remove(rel) {
  await fs.promises.rm(path.join(DIR, rel), { force: true });
  persist.deleteFile(rel);
}
async function removeStore(storeId) {
  await fs.promises.rm(path.join(DIR, storeId), { recursive: true, force: true });
  persist.deleteFolder(storeId);
}
// A picture that is not on this server's disk (new server, new deployment) is fetched back from the database.
async function restore(req, res, next) {
  try {
    const rel = req.path.slice(1);
    if (persist.active() && REL.test(rel) && !fs.existsSync(path.join(DIR, rel))) {
      const bytes = await persist.getFile(rel);
      if (bytes) { fs.mkdirSync(path.join(DIR, path.dirname(rel)), { recursive: true }); fs.writeFileSync(path.join(DIR, rel), bytes); }
    }
  } catch (e) { console.error('picture not restored:', e.message); }
  next();
}

module.exports = { DIR, save, remove, removeStore, restore };
