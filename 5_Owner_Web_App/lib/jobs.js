'use strict';
// The one-minute pipeline: read the menu -> create the store (QR is ready now) -> make item photos one by one.
// Jobs live in memory; the finished store and its photos are saved to disk.
const fs = require('fs');
const path = require('path');
const config = require('./config');
const db = require('./db');
const { extractMenu, organiseReps } = require('./extract');
const { carryOver } = require('./menu');
const { makeItemImage } = require('./images');

const MEDIA_DIR = path.join(config.dataDir, 'media');
const jobs = new Map();
let running = 0;

const ACTIVE = (j) => j.step !== 'done' && j.step !== 'error';
const set = (job, step, message, percent) => { job.step = step; job.message = message; job.percent = Math.max(job.percent, percent); };

function publicJob(j) {
  return {
    id: j.id, step: j.step, message: j.message, percent: j.percent, storeId: j.storeId || null,
    imagesDone: j.imagesDone, imagesTotal: j.imagesTotal, error: j.error || null, canRetry: !!j.canRetry,
    elapsedMs: (j.endedAt || Date.now()) - j.startedAt, demo: !!j.demo
  };
}

function activeJobOf(ownerId) { return [...jobs.values()].find((j) => j.ownerId === ownerId && ACTIVE(j)) || null; }
function latestJobOf(ownerId) { return [...jobs.values()].filter((j) => j.ownerId === ownerId).sort((a, b) => b.startedAt - a.startedAt)[0] || null; }

// Starts the pipeline. files: [{ mime, buffer, name }]. opts.retry: redo the organising step from the text saved by the
// owner's last upload (after an AI failure), with no new upload.
function startJob(owner, files, opts) {
  if (activeJobOf(owner.id)) return { error: 'busy' };
  if (opts && opts.retry && !db.pending(owner.id)) return { error: 'nothing_to_retry' };
  if (db.uploadsToday(owner.id) >= config.limits.uploadsPerOwnerPerDay) return { error: 'daily_limit' };
  if (running >= config.limits.concurrentJobs) return { error: 'server_busy' };
  db.recordUpload(owner.id);
  const job = { id: db.newId(10), ownerId: owner.id, step: 'reading', message: 'Reading your menu…', percent: 3, startedAt: Date.now(), imagesDone: 0, imagesTotal: 0 };
  jobs.set(job.id, job);
  run(job, owner, files, opts).catch((e) => console.error('job failed unexpectedly', e));
  return { job };
}

const FRIENDLY = new Set(['no_menu', 'nothing_usable', 'too_big', 'too_many_items', 'scanned_pdf', 'pdf_pages', 'ocr_missing', 'ocr_failed']);

async function run(job, owner, files, opts) {
  running += 1;
  try {
    // the text read from the upload is saved before the AI step, so an AI failure never costs the upload
    const pendingNow = opts && opts.retry ? db.pending(owner.id) : null;
    const replaceId = (opts && opts.replaceStoreId) || (pendingNow && pendingNow.replaceStoreId) || '';
    const menu = opts && opts.retry ? await organiseReps(pendingNow) : await extractMenu(files, { onText: (reps) => db.putPending(owner.id, { ...reps, replaceStoreId: (opts && opts.replaceStoreId) || '' }) });
    job.demo = menu.demo;
    set(job, 'organizing', 'Organising categories and prices…', 45);

    // "Upload a new menu": the same store (so the same QR and link) gets the new menu; the old one is kept as a backup, and the
    // new items get fresh ids so no old photo can be overwritten
    const replace = replaceId ? db.store(replaceId) : null;
    const reuse = replace && replace.ownerId === owner.id ? replace : null;
    const prefix = reuse ? 'v' + Date.now().toString(36).slice(-6) : 'i';
    let n = 0;
    const categories = menu.categories.map((c) => ({ name: c.name, items: c.items.map((it) => ({ id: prefix + (++n), title: it.title, price: it.price, subtext: it.subtext, image: '', color: '' })) }));
    let store;
    if (reuse) {
      store = reuse;
      store.history = (store.history || []).concat({ at: Date.now(), name: store.name, categories: store.categories }).slice(-3);
      carryOver(categories, store.categories);
      store.categories = categories;
      store.review = menu.demo ? null : menu.review;
      store.demo = menu.demo;
      if (menu.name && (!store.name || store.name === 'My Store')) store.name = menu.name;
      store.updatedAt = Date.now();
      db.touch();
    } else {
      store = {
        id: db.newId(8), ownerId: owner.id, name: menu.name || 'My Store', businessType: menu.businessType, demo: menu.demo,
        createdAt: Date.now(), updatedAt: Date.now(), review: menu.demo ? null : menu.review, categories
      };
      db.putStore(store);
    }
    db.clearPending(owner.id);
    job.storeId = store.id;

    // The store page and QR code work from this moment; photos arrive afterwards.
    const queue = [];
    store.categories.forEach((c) => c.items.forEach((it) => { if (!it.image && queue.length < config.limits.maxImages) queue.push({ it, category: c.name }); })); // kept pictures are never made again
    job.imagesTotal = queue.length;
    set(job, 'images', 'Making photos for your items…', 55);
    fs.mkdirSync(path.join(MEDIA_DIR, store.id), { recursive: true });

    let next = 0;
    const worker = async () => {
      while (next < queue.length) {
        const { it, category } = queue[next++];
        try {
          const { jpeg, color } = await makeItemImage({ title: it.title, subtext: it.subtext, category, businessType: store.businessType });
          await fs.promises.writeFile(path.join(MEDIA_DIR, store.id, it.id + '.jpg'), jpeg);
          // The owner may be editing meanwhile: look the item up again, and never replace a picture they added.
          const live = db.store(store.id);
          const target = live && live.categories.flatMap((c) => c.items).find((x) => x.id === it.id);
          if (target && !target.userImage) {
            target.image = `/media/${store.id}/${it.id}.jpg?v=${Date.now().toString(36)}`;
            target.color = color;
          }
        } catch (e) { /* this item simply keeps its initials instead of a photo */ }
        job.imagesDone += 1;
        job.percent = Math.max(job.percent, 55 + Math.round((job.imagesDone / Math.max(1, job.imagesTotal)) * 44));
        store.updatedAt = Date.now();
        db.touch();
      }
    };
    await Promise.all(Array.from({ length: Math.min(config.limits.imageConcurrency, queue.length) }, worker));
    set(job, 'done', 'All done', 100);
  } catch (e) {
    job.step = 'error';
    const friendly = e && FRIENDLY.has(e.code);
    job.canRetry = !friendly && !!db.pending(owner.id);
    job.error = friendly ? e.message : (job.canRetry ? 'We could not organise your menu just now. Your menu text is saved: tap Try again.' : 'Something went wrong while reading your menu. Please try again.');
    if (!friendly) console.error('job error:', e && e.message);
    // a failed attempt should not count against the daily limit (a page with nothing usable does: it already cost a reading)
    const o = db.owner(owner.id);
    if (!(e && e.code === 'nothing_usable') && o && o.uploads && o.uploads.length) { o.uploads.pop(); db.touch(); }
  } finally {
    job.endedAt = Date.now();
    running -= 1;
  }
}

setInterval(() => { for (const [k, j] of jobs) if (j.endedAt && Date.now() - j.endedAt > 3600000) jobs.delete(k); }, 600000).unref();

module.exports = { startJob, publicJob, activeJobOf, latestJobOf, job: (id) => jobs.get(id) || null, MEDIA_DIR };
