'use strict';
// Phase 1: plans, paid extras on the menu page, anonymous counting and insights.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'smm-p1-'));
const shop = require('../lib/shop');
const stats = require('../lib/stats');
const { cleanMenu } = require('../lib/menu');
const { publicStore } = require('../server');

const store = (plan) => ({
  id: 'abcd1234', name: 'Test Cafe', plan, shop: { whatsapp: '919876543210', cta: 'Order', offer: 'Free chai', offerUntil: '2099-01-01', hidePowered: true },
  categories: [{ name: 'A', items: [{ id: 'i1', title: 'Tea', price: '20', off: true, label: 'New' }, { id: 'i2', title: 'Coffee', price: '40' }] }]
});

test('a free menu shows none of the paid extras; a paid one does', () => {
  const free = publicStore(store('free')), paid = publicStore(store('paid'));
  assert.equal(free.shop, undefined);
  assert.equal(free.categories[0].items[0].off, undefined);
  assert.deepEqual(paid.shop.offers, [{ text: 'Free chai', until: '2099-01-01' }]);
  assert.equal(paid.categories[0].items[0].off, true);
  assert.equal(paid.categories[0].items[0].label, 'New');
  assert.equal(publicStore({ ...store('paid'), shop: { offers: [{ text: 'Old', until: '2000-01-01' }] } }).shop.offers, undefined, 'an ended offer is not shown');
  assert.equal(shop.cleanShop({ offers: [1, 2, 3, 4].map((n) => ({ text: 'Deal ' + n })).concat({ text: ' ' }) }, {}).shop.offers.length, 3, 'three at most');
});

test('shop settings are tidied and bad values are named', () => {
  const ok = shop.cleanShop({ whatsapp: '98765 43210', directions: 'maps.google.com/x', cta: 'Book' }, {}).shop;
  assert.equal(ok.whatsapp, '919876543210');
  assert.equal(ok.directions, 'https://maps.google.com/x');
  assert.equal(ok.cta, 'Book');
  assert.match(shop.cleanShop({ call: 'abc' }, {}).error.message, /phone number/);
  assert.equal(shop.cleanShop({ review: 'javascript:alert(1)' }, {}).error.error, 'shop');
});

test('sold out and labels survive an edit that does not mention them', () => {
  const cur = store('paid');
  const kept = cleanMenu({ categories: [{ name: 'A', items: [{ id: 'i1', title: 'Tea', price: '25' }] }] }, cur, 150).categories[0].items[0];
  assert.equal(kept.off, true); assert.equal(kept.label, 'New');
  const cleared = cleanMenu({ categories: [{ name: 'A', items: [{ id: 'i1', title: 'Tea', off: false, label: '' }] }] }, cur, 150).categories[0].items[0];
  assert.equal(cleared.off, undefined); assert.equal(cleared.label, undefined);
});

test('counting is anonymous, ignores unknown items and keeps no phone numbers', () => {
  const ids = new Set(['i1', 'i2']);
  stats.record('s1', [{ t: 'open' }, { t: 'view', id: 'i1' }, { t: 'view', id: 'zzz' }, { t: 'save', id: 'i2' }, { t: 'search', q: 'momos 9876543210', n: 0 }, { t: 'search', q: 'tea', n: 1 }, { t: 'act', a: 'call' }, { t: 'act', a: 'hack' }], ids);
  const d = stats.summary('s1', 7, [{ id: 'i1', title: 'Tea' }, { id: 'i2', title: 'Coffee' }]);
  assert.equal(d.opens, 1);
  assert.deepEqual(d.topViewed, [{ name: 'Tea', n: 1 }]);
  assert.deepEqual(d.topSaved, [{ name: 'Coffee', n: 1 }]);
  assert.deepEqual(d.notFound, [{ name: 'momos', n: 1 }]);
  assert.equal(d.searches, 2);
  assert.deepEqual(d.acts, { call: 1 });
});

test('two text labels: paid only, kept through edits, cleaned to 12 characters, never guessed', () => {
  const paid = store('paid'); paid.categories[0].items[0].type = 'Veg';
  const free = store('free'); free.categories[0].items[0].type = 'Veg';
  assert.equal(publicStore(paid).categories[0].items[0].type, 'Veg');
  assert.equal(publicStore(free).categories[0].items[0].type, undefined);
  assert.equal(publicStore(paid).categories[0].items[1].type, undefined);
  const kept = cleanMenu({ categories: [{ name: 'A', items: [{ id: 'i1', title: 'Tea' }, { id: 'i2', title: 'Coffee', type: '<img>Organic', label: 'A very long label word' }] }] }, paid, 150).categories[0].items;
  assert.equal(kept[0].type, 'Veg'); assert.equal(kept[0].label, 'New');
  assert.equal(kept[1].type, 'imgOrganic'); assert.equal(kept[1].label, 'A very long');
  assert.equal(shop.cleanWord('nonveg'), 'Non-veg');
});

test('the label filter is on unless the owner switches it off', () => {
  assert.equal(shop.cleanShop({}, {}).shop.filter, true);
  assert.equal(shop.cleanShop({ filter: false }, {}).shop.filter, false);
  assert.equal(publicStore({ ...store('paid'), shop: { filter: false } }).shop.filter, false);
  assert.equal(publicStore(store('paid')).shop.filter, undefined);
});

test('"Popular" comes from saves: only past the threshold, never over an owner label, never on unavailable items, and can be switched off', () => {
  const config = require('../lib/config');
  const s = { id: 'hot12345', name: 'Cafe', plan: 'paid', categories: [{ name: 'A', items: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B', label: 'New' }, { id: 'c', title: 'C', off: true }, { id: 'd', title: 'D' }] }] };
  const ids = new Set(['a', 'b', 'c', 'd']);
  for (let i = 0; i < config.popularMin; i++) stats.record(s.id, ['a', 'b', 'c'].map((id) => ({ t: 'save', id })), ids);
  stats.record(s.id, [{ t: 'save', id: 'd' }], ids);
  const labels = (st) => publicStore(st).categories[0].items.map((i) => i.label || '');
  assert.deepEqual(labels(s), ['Popular', 'New', '', '']);
  assert.deepEqual(labels({ ...s, shop: { autoPopular: false } }), ['', 'New', '', '']);
  assert.deepEqual(labels({ ...s, plan: 'free' }), ['', '', '', '']);
  assert.ok(!JSON.stringify(publicStore(s)).includes('saves'), 'no counts reach diners');
});

test('ratings: anonymous, only real answers to the store\'s questions, numbers removed, paid stores only', () => {
  const feedback = require('../lib/feedback');
  const qs = [{ q: 'How was your experience?', a: 'mood' }];
  assert.equal(feedback.add('fb1', {}, qs), false, 'an empty form stores nothing');
  assert.equal(feedback.add('fb1', { stars: 9, comment: '', answers: [{ q: 'Made up', a: 'x' }] }, qs), false);
  assert.equal(feedback.add('fb1', { stars: 5, comment: 'Lovely, call me on 98765 43210', answers: [{ q: qs[0].q, a: 'Great' }] }, qs), true);
  feedback.add('fb1', { stars: 2 }, qs);
  const f = feedback.summary('fb1');
  assert.equal(f.average, 3.5); assert.deepEqual(f.byStar, [0, 1, 0, 0, 1]);
  assert.deepEqual(f.tallies[qs[0].q], { Great: 1 });
  assert.ok(!/98765|43210/.test(JSON.stringify(f)));
  assert.equal(shop.publicShop(store('free')), null);
  assert.deepEqual(shop.publicShop({ id: 'x', plan: 'paid' }).rate.questions, shop.DEFAULT_QUESTIONS);
  assert.equal(shop.publicShop({ plan: 'paid', shop: { askRating: false } }).rate, undefined);
  assert.equal(shop.cleanShop({ questions: [1, 2, 3, 4].map((n) => ({ q: 'Q' + n, a: 'bad' })) }, {}).shop.questions.length, 3);
});

test('one rating per phone per day: a change replaces it, another day or another phone counts', () => {
  const feedback = require('../lib/feedback');
  const at = Date.parse('2026-12-24T06:00:00Z');
  feedback.add('fb2', { stars: 5, pid: 'phoneA' }, [], at);
  feedback.add('fb2', { stars: 1, pid: 'phoneA' }, [], at + 3600000);
  assert.equal(feedback.summary('fb2').total, 1); assert.equal(feedback.summary('fb2').average, 1);
  feedback.add('fb2', { stars: 5, pid: 'phoneB' }, [], at);
  feedback.add('fb2', { stars: 5, pid: 'phoneA' }, [], at + 86400000);
  assert.equal(feedback.summary('fb2').total, 3);
  const out = JSON.stringify(feedback.summary('fb2'));
  assert.ok(!/phoneA|"who"/.test(out), 'the owner never sees who');
});

test('a new upload keeps labels, availability, pictures and ids of items still on the menu', () => {
  const { carryOver } = require('../lib/menu');
  const old = [{ name: 'Drinks', items: [{ id: 'a', title: 'Masala Chai', label: 'Popular', type: 'Veg', off: true, image: '/media/x/a.jpg', userImage: true }, { id: 'b', title: 'Old only' }] }];
  const fresh = [{ name: 'Beverages', items: [{ id: 'v1', title: 'masala chai ', price: '30' }, { id: 'v2', title: 'Masala Chai' }, { id: 'v3', title: 'New dish' }] }];
  assert.equal(carryOver(fresh, old), 1);
  assert.deepEqual(fresh[0].items[0], { id: 'a', title: 'masala chai ', price: '30', label: 'Popular', type: 'Veg', off: true, image: '/media/x/a.jpg', userImage: true });
  assert.deepEqual(fresh[0].items.slice(1).map((i) => i.id), ['v2', 'v3'], 'an old item is used once only');
});

test('a script cannot swing the rating or fake "Popular" from one connection', () => {
  const feedback = require('../lib/feedback');
  feedback.add('fb3', { stars: 5, pid: 'real' }, [], Date.now(), 'cafe');
  for (let i = 0; i < 60; i++) feedback.add('fb3', { stars: 1, pid: 'bot' + i }, [], Date.now(), 'bot');
  const f = feedback.summary('fb3');
  assert.equal(f.rated, 6); assert.equal(f.notCounted, 55);
  assert.ok(!/"conn"|"who"/.test(JSON.stringify(f)));
  for (let i = 0; i < 40; i++) stats.record('hot2', [{ t: 'save', id: 'a' }], new Set(['a']), Date.now(), 'bot');
  assert.equal(stats.popular('hot2', { min: 4 }).size, 0, 'only 3 of the 40 count');
  stats.record('hot2', [{ t: 'save', id: 'a' }], new Set(['a']), Date.now(), 'other');
  assert.equal(stats.popular('hot2', { min: 4 }).size, 1);
});
