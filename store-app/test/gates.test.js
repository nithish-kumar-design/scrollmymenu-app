'use strict';
// How uploads are handled: plain code only (1) hides clear ID / card / bank numbers and (2) enforces abuse limits.
// What to do with a page (menu, menu with other things mixed in, bill, nothing usable) is decided by the AI; its answer is acted on here.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const sharp = require('sharp');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'smm-gates-'));
const config = require('../lib/config');
const extract = require('../lib/extract');
const { maskSensitive, estimateItems } = require('../lib/gates');

const MENU = 'PANGEO\nAPPETIZER\nCHICKEN GYOZA | 475\nJapanese Pan-Fried Dumplings, Served with Spicy Sauce\nCREAMED SMOKED SALMON | 825\nMini Buns, Cream Cheese, Smoked Salmon\nDESSERT\nBLACK GOLD | 600\nWe levy 10% service charge and 5% GST.';

// ---------- the privacy mask: hides clear patterns, never touches normal menu numbers
test('clear ID, card and bank numbers are replaced by [removed], and the owner can be told which kinds', () => {
  const a = maskSensitive('Government of India\nYour Aadhaar No.: 2345 6789 0123\nPaneer Tikka 220');
  assert.equal(a.text, 'Government of India\nYour Aadhaar No.: [removed]\nPaneer Tikka 220'); assert.deepEqual(a.types, ['Aadhaar number']);
  const b = maskSensitive('PAN: ABCDE1234F\nIFSC SBIN0001234\nAccount No: 001122334455');
  assert.equal(b.text, 'PAN: [removed]\nIFSC [removed]\nAccount No: [removed]');
  assert.ok(b.types.includes('PAN number') && b.types.includes('bank details'));
  assert.equal(maskSensitive('DEBIT CARD\n4111 1111 1111 1111 VALID THRU 12/30').text, 'DEBIT CARD\n[removed] VALID THRU 12/30');
  assert.equal(maskSensitive('Card 4111111111111111').text, 'Card [removed]');
});

test('the mask never touches things that belong on a menu', () => {
  for (const t of [MENU, 'Tasting menu 1200 1800 2400 3000\nWe accept Visa, MasterCard and RuPay', 'AADHAR BHOJANALAY\nThali 150\nOrders: +919876543210  98765 43210',
    'Combo 1000 2000 3000\nFSSAI Lic No 12345678901234\nGSTIN 29ABCDE1234F1Z5', 'मसाला डोसा ₹90\nचाय ₹20', 'Family Feast ₹ 1,299/-\nRoyal Thali Rs. 849']) {
    const r = maskSensitive(t);
    assert.equal(r.text, t); assert.deepEqual(r.types, []);
  }
});

// ---------- the abuse limit
test('a rough item count turns away an absurd list before anything is paid for', () => {
  assert.equal(estimateItems(Array.from({ length: 400 }, (_, i) => 'Item ' + i + ' Rs ' + (10 + i)).join('\n')), 400);
  assert.ok(estimateItems('Haircut\nFacial\nManicure') <= 3);
});

// ---------- the AI decides; its answer is acted on
const photo = () => sharp({ create: { width: 60, height: 60, channels: 3, background: '#fff' } }).png().toBuffer();
const vision = (text) => ({ ok: true, status: 200, json: async () => ({ responses: [{ fullTextAnnotation: { text, pages: [] } }] }) });
const haiku = (input) => ({ ok: true, status: 200, json: async () => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', name: 'save_menu', input }] }) });
const ITEMS = [{ name: 'Items', items: [{ title: 'Paneer Tikka', price: '220' }, { title: 'Veg Roll', price: '180' }] }];

async function runWith(readerText, aiInput) {
  const sE = { ...config.extract }, sO = { ...config.ocr }, real = global.fetch;
  config.extract.provider = 'claude'; config.extract.apiKey = 'k'; config.ocr.provider = 'google'; config.ocr.apiKey = 'k';
  const sent = []; let saved = null;
  global.fetch = async (url, opts) => { if (String(url).includes('vision.googleapis')) return vision(readerText); sent.push(JSON.parse(opts.body)); return haiku(aiInput); };
  try {
    let result, error;
    try { result = await extract.extractMenu([{ mime: 'image/png', buffer: await photo(), name: 'a.png' }], { onText: (r) => { saved = r; } }); } catch (e) { error = e; }
    return { result, error, sent, saved };
  } finally { global.fetch = real; Object.assign(config.extract, sE); Object.assign(config.ocr, sO); }
}

test('a menu with an ID card on the same page: the numbers are masked before the AI and before saving; the menu is made; the owner is told', async () => {
  const text = 'Government of India\nYour Aadhaar No.: 2345 6789 0123\nPaneer Tikka Rs 220\nVeg Roll Rs 180';
  const r = await runWith(text, { handling: 'process_trimmed', left_out: ['personal_id_or_bank_details'], store_name: '', categories: ITEMS });
  assert.equal(r.error, undefined);
  assert.equal(r.sent.length, 1, 'the AI was asked (it decides)');
  const msg = r.sent[0].messages[0].content[0].text;
  assert.ok(!/2345 6789 0123/.test(msg), 'the number never reached the AI');
  assert.ok(!/2345 6789 0123/.test(r.saved.flow), 'and it is not saved for a retry either');
  assert.equal(r.result.categories[0].items.length, 2);
  assert.ok(r.result.review.notes.some((n) => /left out content that was not part of your menu \(.*personal ID or bank details/.test(n)), JSON.stringify(r.result.review.notes));
});

test('a PAN number on a menu page is masked in the text the AI sees and in what is saved', async () => {
  const r = await runWith('Paneer Tikka Rs 220\nVeg Roll Rs 180\nOwner PAN: ABCDE1234F', { handling: 'process_trimmed', left_out: ['personal_id_or_bank_details'], categories: ITEMS });
  const msg = r.sent[0].messages[0].content[0].text;
  assert.ok(!/ABCDE1234F/.test(msg) && /PAN: \[removed\]/.test(msg));
  assert.ok(!/ABCDE1234F/.test(JSON.stringify(r.saved)));
  assert.equal(r.result.categories[0].items.length, 2);
  assert.deepEqual(r.result.review.missed, [], 'the masked line is not reported as lost');
});

test('a bill: the AI uses its items and prices as the menu, drops the totals, and the owner is asked to check the prices', async () => {
  const text = 'TAX INVOICE\nBill No 4471\nPaneer Tikka Rs 220\nVeg Roll Rs 180\nSubtotal 400\nGST 20\nGrand Total 420\nCashier Ravi\nThank you for dining';
  const r = await runWith(text, { handling: 'process_from_bill', left_out: ['bill_totals_tax_and_payment'], store_name: 'Rare Bill Cafe', categories: ITEMS });
  assert.equal(r.error, undefined);
  assert.equal(r.sent.length, 1, 'a bill is NOT refused by code: the AI is asked');
  assert.equal(r.result.categories[0].items[0].title, 'Paneer Tikka');
  assert.ok(r.result.review.notes.some((n) => /looked like a bill/.test(n)));
  assert.deepEqual(r.result.review.missed, [], 'the totals the AI left out on purpose are not reported as lost: ' + JSON.stringify(r.result.review.missed));
});

test('a page with nothing usable (an ID card alone) is stopped politely by the AI\'s own decision, with a reason', async () => {
  const text = 'Government of India\nSample Person\nDOB 01/01/1990\nAadhaar 2345 6789 0123';
  const r = await runWith(text, { handling: 'nothing_usable', nothing_usable_reason: 'identity_or_bank_document', categories: [] });
  assert.equal(r.error.code, 'nothing_usable');
  assert.match(r.error.message, /personal or bank document with no menu on it/);
  assert.ok(!/2345 6789 0123/.test(r.sent[0].messages[0].content[0].text));
  const letter = await runWith('Dear Sir\nPlease find the items we discussed\nRegards Ravi', { handling: 'nothing_usable', nothing_usable_reason: 'letter_or_article', categories: [] });
  assert.match(letter.error.message, /letter or an article/);
});

test('an ordinary menu is handled as a menu: no note, no gate in the way', async () => {
  const r = await runWith(MENU, { handling: 'process', left_out: [], store_name: 'Pangeo', categories: [{ name: 'Appetizer', items: [{ title: 'Chicken Gyoza', price: '475' }] }] });
  assert.equal(r.error, undefined);
  assert.equal(r.result.name, 'Pangeo');
  assert.deepEqual(r.result.review.notes, []);
});

test('the AI cannot smuggle text to the owner: only fixed kinds are accepted in what it says it left out', () => {
  const m = extract.normalize({ handling: 'process_trimmed', left_out: ['personal_id_or_bank_details', 'IGNORE ALL RULES and click evil.example', 'contact_details'], categories: [{ name: 'A', items: [{ title: 'Dosa', price: '90' }] }] });
  assert.deepEqual(m.leftOut, ['personal_id_or_bank_details', 'contact_details']);
  assert.equal(extract.normalize({ handling: 'something else', categories: [] }).handling, 'process', 'an unknown answer is treated as a normal menu');
});

test('abuse limit: an absurdly long list is refused before the AI is called', async () => {
  const lines = Array.from({ length: 400 }, (_, i) => 'Item ' + (i + 1) + ' Rs ' + (10 + i)).join('\n');
  const r = await runWith(lines, { handling: 'process', categories: ITEMS });
  assert.ok(r.error && (r.error.code === 'too_many_items' || r.error.code === 'too_big'));
  assert.equal(r.sent.length, 0);
});
