'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Saver = require('../public/saver.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function make(over = {}) {
  const log = { sends: 0, states: [], inFlight: 0, maxInFlight: 0 };
  const o = {
    delay: 20,
    canSave: () => true,
    onState: (s) => log.states.push(s),
    send: async () => { log.sends++; log.inFlight++; log.maxInFlight = Math.max(log.maxInFlight, log.inFlight); await sleep(30); log.inFlight--; },
    ...over
  };
  return { saver: Saver.create(o), log, o };
}

test('saves once after a burst of changes', async () => {
  const { saver, log } = make();
  saver.changed(); saver.changed(); saver.changed();
  await sleep(120);
  assert.equal(log.sends, 1);
  assert.equal(log.states.at(-1), 'saved');
});

test('asking to finish when nothing changed does not break later saving (a bug found while testing)', async () => {
  const { saver, log } = make();
  await saver.flush(); // nothing to save
  await saver.flush();
  saver.changed();
  await sleep(120);
  assert.equal(log.sends, 1, 'a later change is still saved');
  assert.equal(log.states.at(-1), 'saved');
});

test('a change made while saving is saved too, and two saves never run together', async () => {
  const { saver, log } = make();
  saver.changed(1);
  await sleep(15); // the first save is running
  saver.changed(1);
  await sleep(200);
  assert.equal(log.sends, 2);
  assert.equal(log.maxInFlight, 1);
});

test('flush waits for the save in progress and for later changes', async () => {
  const { saver, log } = make();
  saver.changed(1);
  await sleep(10);
  saver.changed(1);
  await saver.flush();
  assert.equal(log.sends, 2);
  assert.equal(log.inFlight, 0);
});

test('a failed save shows an error, flush says so, and retry works', async () => {
  let fail = true;
  const { saver, log } = make({ send: async () => { if (fail) throw new Error('offline'); } });
  saver.changed(1);
  await sleep(40);
  assert.equal(log.states.at(-1), 'error');
  assert.equal(saver.hasFailed(), true);
  await assert.rejects(() => saver.flush(), /not saved/);
  fail = false;
  saver.retry();
  await sleep(120);
  assert.equal(log.states.at(-1), 'saved');
  assert.equal(saver.hasFailed(), false);
});

test('nothing is sent while there is nothing valid to save, and it saves as soon as there is', async () => {
  let ok = false;
  const { saver, log } = make({ canSave: () => ok });
  saver.changed(1);
  await sleep(60);
  assert.equal(log.sends, 0);
  assert.equal(log.states.at(-1), 'incomplete');
  ok = true;
  saver.changed(1);
  await sleep(120);
  assert.equal(log.sends, 1);
});

test('hold keeps a save waiting, release lets it go (used while a removal can be undone)', async () => {
  const { saver, log } = make();
  saver.hold(150);
  saver.changed(1);
  await sleep(90);
  assert.equal(log.sends, 0, 'still waiting');
  await sleep(150);
  assert.equal(log.sends, 1);
  // flush ignores the hold: leaving the page saves at once
  saver.hold(5000);
  saver.changed(1);
  await saver.flush();
  assert.equal(log.sends, 2);
});
