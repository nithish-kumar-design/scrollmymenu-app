'use strict';
// Turns uploaded menu files into plain TEXT. This is the only place a picture is ever looked at, and only to read its letters.
// Nothing downstream (the AI that organises the menu) ever receives a picture or a PDF: it gets text only.
//
//   photo -> made small, grey and sharp (sharp) -> text recognition (Google Cloud Vision "document text", which reads
//            almost every script and finds the language by itself, as Google Lens does) -> text
//   PDF   -> the text that is already inside the PDF (no pictures are opened) -> text
//
// The picture is never stored; it only exists in memory while it is read.
const sharp = require('sharp');
const config = require('./config');
const { tidyText } = require('./textprep');
const Layout = require('../public/layout');


// A menu photo only needs its letters to be readable: grey, high contrast, about 1600 px on the long side.
async function prepareImage(buffer) {
  return sharp(buffer, { failOn: 'none' })
    .rotate()
    .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
    .grayscale()
    .normalise()
    .sharpen()
    .jpeg({ quality: 60 })
    .toBuffer();
}

// What the text reader sends back, as { flow, rows } (see public/layout.js for what those two views are).
function fromVision(r) {
  const flow = (r && r.fullTextAnnotation && r.fullTextAnnotation.text) || '';
  const pages = (r && r.fullTextAnnotation && r.fullTextAnnotation.pages) || [];
  const rows = [];
  for (const pg of pages) {
    const words = [];
    for (const b of pg.blocks || []) for (const p of b.paragraphs || []) for (const w of p.words || []) {
      const v = (w.boundingBox && w.boundingBox.vertices) || [];
      if (v.length < 4) continue;
      const xs = v.map((q) => q.x || 0), ys = v.map((q) => q.y || 0);
      words.push({ x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), t: (w.symbols || []).map((y) => y.text).join('') });
    }
    rows.push(Layout.rowsText(words));
  }
  return { flow, rows: rows.join('\n\n') };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function recogniseImage(buffer) {
  if (config.ocr.provider !== 'google') {
    const e = new Error('Reading photos is not switched on yet.');
    e.code = 'ocr_missing';
    throw e;
  }
  const small = await prepareImage(buffer);
  const body = JSON.stringify({ requests: [{ image: { content: small.toString('base64') }, features: [{ type: 'DOCUMENT_TEXT_DETECTION' }] }] });
  let last;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await sleep(attempt * 1200);
    try {
      const res = await fetch('https://vision.googleapis.com/v1/images:annotate?key=' + encodeURIComponent(config.ocr.apiKey), {
        method: 'POST', headers: { 'content-type': 'application/json' }, body, signal: AbortSignal.timeout(config.ocr.timeoutMs)
      });
      if (res.status === 429 || res.status >= 500) { last = new Error('Text reading is busy (' + res.status + ')'); continue; }
      if (!res.ok) throw new Error('Text reading error ' + res.status);
      const json = await res.json();
      const r = json.responses && json.responses[0];
      if (r && r.error) throw new Error('Text reading error: ' + (r.error.message || r.error.code));
      return fromVision(r);
    } catch (e) {
      last = e;
      if (e.name !== 'TimeoutError' && e.name !== 'AbortError' && !/busy/.test(e.message)) throw e;
    }
  }
  throw last || new Error('Text reading unavailable');
}

// The text inside a PDF. Pictures in the PDF are never opened. Returns { flow, rows }.
async function pdfText(buffer) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer), disableFontFace: true, useSystemFonts: false, isEvalSupported: false, verbosity: 0 }).promise;
  const flow = [], rows = [];
  try {
    if (doc.numPages > config.limits.maxPdfPages) {
      const e = new Error(`This PDF has ${doc.numPages} pages. Please upload a PDF of up to ${config.limits.maxPdfPages} pages, or photos of the menu pages.`);
      e.code = 'pdf_pages';
      throw e;
    }
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const pg = Layout.pdfPage((await page.getTextContent()).items);
      const mark = doc.numPages > 1 ? `--- page ${n} of ${doc.numPages} ---\n` : '';
      flow.push(mark + pg.flow); rows.push(mark + pg.rows);
    }
  } finally { await doc.destroy(); }
  return { flow: flow.join('\n\n'), rows: rows.join('\n\n') };
}

const usable = (t) => (String(t).match(/[\p{L}\p{N}]/gu) || []).length;
// Text pulled from some PDFs is a jumble (wrong font tables): treat that like a scan instead of trusting it.
const garbled = (t) => { const bad = (String(t).match(/[\uE000-\uF8FF\uFFFD]/g) || []).length; return bad > 8 && bad / Math.max(1, String(t).length) > 0.08; };

const scanned = () => { const e = new Error('This PDF is a scan or its text cannot be read, so we cannot read it as text. Please upload photos of the pages instead.'); e.code = 'scanned_pdf'; return e; };

// One file -> { flow, rows }. Throws with a code the person can act on.
async function readOne(f) {
  if (f.mime === 'text/plain') {
    if (garbled(f.text)) throw scanned();
    return { flow: f.text, rows: f.rows || '' }; // a PDF the browser already read
  }
  if (f.mime === 'application/pdf') {
    let t;
    try { t = await pdfText(f.buffer); } catch (e) { if (e.code === 'pdf_pages') throw e; t = { flow: '', rows: '' }; }
    if (usable(t.flow) < 20 || garbled(t.flow)) throw scanned();
    return t;
  }
  return recogniseImage(f.buffer);
}

// files: [{ mime, buffer, name }] -> { flow, rows, warnings }. One bad photo never loses the others: it is skipped and reported.
async function readFiles(files) {
  const results = new Array(files.length);
  const warnings = [];
  let next = 0;
  const worker = async () => {
    while (next < files.length) {
      const i = next++;
      try { results[i] = await readOne(files[i]); } catch (e) { results[i] = null; warnings.push({ name: files[i].name, code: e.code || 'read', message: e.message, error: e }); }
    }
  };
  await Promise.all(Array.from({ length: Math.min(3, files.length) }, worker));
  const good = results.filter((r) => r && usable(r.flow) >= 3);
  files.forEach((f, i) => { if (results[i] && usable(results[i].flow) < 3 && !warnings.some((w) => w.name === f.name)) warnings.push({ name: f.name, code: 'no_text', message: 'No readable text was found in this photo.' }); });
  if (!good.length) {
    const first = warnings.map((w) => w.error).find(Boolean);
    if (first && (first.code === 'ocr_missing' || first.code === 'pdf_pages' || first.code === 'scanned_pdf')) throw first;
    if (first && !first.code) { const e = new Error('We could not read your menu just now. Please try again in a minute.'); e.code = 'ocr_failed'; throw e; }
    const e = new Error('We could not find any text in that file. Please upload a clearer, well lit photo of your menu.');
    e.code = 'no_menu';
    throw e;
  }
  // photos are told apart by a marker line, so the AI knows where one photo ends and a section may continue on the next
  const mark = (r, i, k) => (good.length > 1 ? `--- photo ${i + 1} of ${good.length} ---\n` : '') + (r[k] || '').trim();
  const join = (k) => tidyText(good.map((r, i) => mark(r, i, k)).filter(Boolean).join('\n\n'));
  const flow = join('flow');
  // far too much text for one menu is refused (not silently cut): the message says what to do
  if (flow.length > config.limits.maxTextChars) {
    const e = new Error(`This is too long to process as one menu (about ${Math.round(flow.length / 6).toLocaleString('en-IN')} words). One menu can have up to ${config.limits.maxItems} items. Please upload a shorter menu, or split it into parts (for example the food menu first, then the drinks).`);
    e.code = 'too_big';
    throw e;
  }
  // the text exactly as read, used ONLY by the document-safety gate (cleaning would hide long numbers); never saved or sent on
  const raw = good.map((r) => r.flow || '').join('\n\n').slice(0, 60000);
  // contact lines are cleaned out of the menu text, but a website or social handle often carries the business name: kept as hints only
  const hints = [...new Set((raw.match(/(?:https?:\/\/)?(?:www\.)[a-z0-9.-]+\.[a-z]{2,}|(?<![\w.])@[a-z0-9_.]{3,30}\b/gi) || []).map((h) => h.replace(/^https?:\/\//i, '').slice(0, 60)))].slice(0, 5);
  const allPdf = files.length === 1 && (files[0].mime === 'application/pdf' || files[0].mime === 'text/plain');
  return { flow, raw, rows: good.every((r) => r.rows) ? join('rows') : '', hints, source: allPdf ? { kind: 'pdf' } : { kind: 'photos', count: good.length }, warnings: warnings.map((w) => ({ name: w.name, code: w.code, message: w.message })) };
}

module.exports = { prepareImage, recogniseImage, pdfText, readFiles, usable, garbled, fromVision };
