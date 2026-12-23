'use strict';
// The menu is read as TEXT only: pictures are turned into letters, and only letters go to the AI that organises the menu.
const test = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const config = require('../lib/config');
const ocr = require('../lib/ocr');
const { extractMenu } = require('../lib/extract');

// A tiny real PDF with a text layer (lines at different heights, a price on the same line as its name).
function makePdf(lines) {
  const stream = 'BT /F1 14 Tf ' + lines.map((l, i) => `1 0 0 1 ${l.x || 50} ${700 - (l.row === undefined ? i : l.row) * 24} Tm (${l.t}) Tj`).join(' ') + ' ET';
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
  ];
  let out = '%PDF-1.4\n'; const off = [];
  objs.forEach((o, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
  return Buffer.from(out, 'latin1');
}

test('a PDF is read from its own text layer, line by line, with names and prices together', async () => {
  const pdf = makePdf([{ t: 'STARTERS' }, { t: 'Paneer Tikka', row: 1 }, { t: 'Rs 220', x: 300, row: 1 }, { t: 'Veg Spring Roll', row: 2 }, { t: 'Rs 180', x: 300, row: 2 }]);
  const t = await ocr.pdfText(pdf);
  assert.match(t.flow, /STARTERS/);
  assert.match(t.flow, /Paneer Tikka/);
  const rows = t.rows.split('\n');
  assert.ok(rows.some((l) => /^Paneer Tikka \| Rs 220$/.test(l)), 'rows view: name | price on one line: ' + JSON.stringify(rows));
});

test('a scanned PDF (no text layer) asks for photos instead of looking at pictures', async () => {
  const empty = makePdf([{ t: ' ' }]);
  await assert.rejects(() => ocr.readFiles([{ mime: 'application/pdf', buffer: empty, name: 's.pdf' }]), (e) => e.code === 'scanned_pdf');
});

test('photos are shrunk to grey, 1600 px, small JPEGs before text reading', async () => {
  const big = await sharp({ create: { width: 4000, height: 3000, channels: 3, background: { r: 200, g: 60, b: 40 } } }).png().toBuffer();
  const out = await ocr.prepareImage(big);
  const m = await sharp(out).metadata();
  assert.equal(m.format, 'jpeg');
  assert.equal(Math.max(m.width, m.height), 1600);
  const stats = await sharp(out).stats();
  const [r, g, b] = stats.channels.map((c) => c.mean);
  assert.ok(Math.abs(r - g) < 2 && Math.abs(g - b) < 2, 'grey, no colour');
  assert.ok(out.length < big.length / 5);
});

test('real mode: photos go to text recognition, and ONLY text goes to the organiser (never a picture or PDF)', async () => {
  const savedE = { ...config.extract }, savedO = { ...config.ocr };
  const realFetch = global.fetch; const calls = [];
  config.extract.provider = 'claude'; config.extract.apiKey = 'k1'; config.ocr.provider = 'google'; config.ocr.apiKey = 'k2';
  global.fetch = async (url, opts) => {
    calls.push({ url: String(url), body: JSON.parse(opts.body) });
    if (String(url).startsWith('https://vision.googleapis.com')) return { ok: true, status: 200, json: async () => ({ responses: [{ fullTextAnnotation: { text: 'चाय ₹20\nसमोसा ₹15' } }] }) };
    return { ok: true, status: 200, json: async () => ({ content: [{ type: 'tool_use', name: 'save_menu', input: { categories: [{ name: 'नाश्ता', items: [{ title: 'चाय', price: '₹20' }, { title: 'समोसा', price: '₹15' }] }] } }] }) };
  };
  try {
    const photo = await sharp({ create: { width: 800, height: 600, channels: 3, background: '#fff' } }).png().toBuffer();
    const r = await extractMenu([{ mime: 'image/png', buffer: photo, name: 'a.png' }]);
    assert.equal(r.categories[0].name, 'नाश्ता');
    assert.equal(r.categories[0].items[1].price, '₹15');
    const vision = calls.find((c) => c.url.includes('vision.googleapis.com'));
    assert.equal(vision.body.requests[0].features[0].type, 'DOCUMENT_TEXT_DETECTION');
    assert.equal(vision.body.requests[0].imageContext, undefined, 'no language fixed: it is detected');
    const org = calls.find((c) => c.url.includes('anthropic.com'));
    const blocks = org.body.messages[0].content;
    assert.ok(blocks.every((b) => b.type === 'text'), 'only text blocks');
    assert.match(blocks[0].text, /चाय ₹20/);
    assert.ok(!JSON.stringify(org.body).includes('"image"') && !JSON.stringify(org.body).includes('"document"'));
    assert.match(org.body.system, /any language or script/);
    // a PDF never reaches the organiser as a document either
    calls.length = 0;
    await extractMenu([{ mime: 'application/pdf', buffer: makePdf([{ t: 'Masala Dosa Rs 90' }, { t: 'Idli Vada Rs 60' }]), name: 'm.pdf' }]);
    assert.equal(calls.filter((c) => c.url.includes('vision.googleapis.com')).length, 0, 'a PDF with text is not sent to picture reading');
    assert.ok(calls[0].body.messages[0].content.every((b) => b.type === 'text'));
    assert.match(calls[0].body.messages[0].content[0].text, /Masala Dosa Rs 90/);
  } finally { global.fetch = realFetch; Object.assign(config.extract, savedE); Object.assign(config.ocr, savedO); }
});

test('real mode without text recognition set up says so instead of sending pictures anywhere', async () => {
  const savedE = { ...config.extract }, savedO = { ...config.ocr };
  config.extract.provider = 'claude'; config.ocr.provider = 'demo';
  try {
    const photo = await sharp({ create: { width: 50, height: 50, channels: 3, background: '#fff' } }).png().toBuffer();
    await assert.rejects(() => extractMenu([{ mime: 'image/png', buffer: photo, name: 'a.png' }]), (e) => e.code === 'ocr_missing');
  } finally { Object.assign(config.extract, savedE); Object.assign(config.ocr, savedO); }
});

test('a photo with no readable text gives a friendly error', async () => {
  const savedE = { ...config.extract }, savedO = { ...config.ocr }; const realFetch = global.fetch;
  config.extract.provider = 'claude'; config.ocr.provider = 'google'; config.ocr.apiKey = 'k';
  global.fetch = async () => ({ ok: true, status: 200, json: async () => ({ responses: [{}] }) });
  try {
    const photo = await sharp({ create: { width: 50, height: 50, channels: 3, background: '#fff' } }).png().toBuffer();
    await assert.rejects(() => extractMenu([{ mime: 'image/png', buffer: photo, name: 'a.png' }]), (e) => e.code === 'no_menu');
  } finally { global.fetch = realFetch; Object.assign(config.extract, savedE); Object.assign(config.ocr, savedO); }
});

test('a PDF with more pages than allowed is refused before any reading (keeps cost small)', async () => {
  const saved = config.limits.maxPdfPages; config.limits.maxPdfPages = 0;
  try { await assert.rejects(() => ocr.readFiles([{ mime: 'application/pdf', buffer: makePdf([{ t: 'Idli Rs 40' }, { t: 'Vada Rs 30' }]), name: 'p.pdf' }]), (e) => e.code === 'pdf_pages'); } finally { config.limits.maxPdfPages = saved; }
});

test('a text that is too long for one menu is refused with a clear message, never silently cut', async () => {
  const saved = config.limits.maxTextChars; config.limits.maxTextChars = 50;
  const savedO = { ...config.ocr }; const realFetch = global.fetch;
  config.ocr.provider = 'google'; config.ocr.apiKey = 'k';
  global.fetch = async () => ({ ok: true, status: 200, json: async () => ({ responses: [{ fullTextAnnotation: { text: 'Dosa 90\n'.repeat(100), pages: [] } }] }) });
  try {
    const photo = await sharp({ create: { width: 50, height: 50, channels: 3, background: '#fff' } }).png().toBuffer();
    await assert.rejects(() => ocr.readFiles([{ mime: 'image/png', buffer: photo, name: 'a.png' }]), (e) => e.code === 'too_big' && /too long to process as one menu/.test(e.message) && /split it into parts/.test(e.message));
  } finally { global.fetch = realFetch; config.limits.maxTextChars = saved; Object.assign(config.ocr, savedO); }
});

test('text read from a PDF in the browser is cleaned and passed on as text only', async () => {
  const savedE = { ...config.extract }; const realFetch = global.fetch; let body;
  config.extract.provider = 'claude'; config.extract.apiKey = 'k';
  global.fetch = async (url, opts) => { body = JSON.parse(opts.body); return { ok: true, status: 200, json: async () => ({ content: [{ type: 'tool_use', name: 'save_menu', input: { categories: [{ name: 'Starters', items: [{ title: 'Paneer Tikka', price: 'Rs 220' }] }] } }] }) }; };
  try {
    const r = await extractMenu([{ mime: 'text/plain', text: 'Call 98765 43210\nSTARTERS\nPaneer Tikka Rs 220\nPaneer Tikka Rs 220\nwww.x.in', name: 'menu.pdf', buffer: Buffer.alloc(0) }]);
    assert.equal(r.categories[0].items[0].title, 'Paneer Tikka');
    const sent = body.messages[0].content;
    assert.ok(sent.every((b) => b.type === 'text'));
    const menuPart = sent[0].text.split('<menu_text>')[1].split('</menu_text>')[0];
    assert.ok(!/98765|www\./.test(menuPart), 'phone number and web address were dropped from the menu text');
    assert.match(sent[0].text, /Contact hints[^\n]*www\.x\.in/, 'the website is kept as a name hint only');
    assert.equal((sent[0].text.match(/Paneer Tikka/g) || []).length, 2, 'price lines are never dropped, even if repeated');
  } finally { global.fetch = realFetch; Object.assign(config.extract, savedE); }
});
