'use strict';
// Checks the organised menu against the text it came from, with plain code (no AI), to catch both kinds of mistake:
//   LOST data     a price or a line of the source text that did not make it into any item  -> listed as "missed"
//   INVENTED data an item name or price that is not in the source text                      -> price removed / item "doubtful"
// Nothing is ever deleted silently: missed lines and doubtful items go to the owner as a short "please check" list.

const NUM = /(?<![\d.,])(\d{1,3}(?:,\d{3})+|\d{1,5})(?:\.(\d{1,2}))?(?![\d])/g;
const UNIT_AFTER = /^\s*(ml|l|ltr|g|gm|gms|kg|pcs?|pieces?|inch(es)?|in\b|cm|oz|cal|kcal|min|mins|%|"|persons?|people|pax|x\b)/i;
const norm = (s) => String(s).toLowerCase();
const num = (intPart, frac) => String(parseFloat(intPart.replace(/,/g, '') + (frac ? '.' + frac : '')));
const tokensOf = (s) => (norm(s).match(/[\p{L}\p{M}]{2,}/gu) || []);

// Numbers in a line that are probably prices: after a currency sign, before "/-", or of 2-5 digits (not a year), or the last
// thing in their part of the line (parts are split at " | "). Never a quantity ("250 ml", "6 pcs") or a list number ("1.").
// Wrongly counting a number only adds a line to the owner's check list; wrongly ignoring one could hide lost data.
function priceNumbers(line) {
  const out = [];
  String(line).split(' | ').forEach((part) => {
    let m;
    NUM.lastIndex = 0;
    const found = [];
    while ((m = NUM.exec(part))) {
      const after = part.slice(m.index + m[0].length);
      const before = part.slice(Math.max(0, m.index - 4), m.index);
      if (UNIT_AFTER.test(after)) continue;
      if (m.index === 0 && /^[.)]/.test(after)) continue; // "1. Dosa"
      const n = num(m[1], m[2]), v = parseFloat(n);
      const cur = /[₹$€£]\s*$|\brs\.?\s*$|\binr\s*$/i.test(before) || /^\s*\/-/.test(after);
      const year = v >= 1900 && v <= 2100 && !m[2] && !m[1].includes(',');
      found.push({ n, cur, big: v >= 10 && !year, lastInPart: !/[\p{L}\d]/u.test(after) });
    }
    // a single digit at the end of a line is a price only when it has a currency sign or stands alone ("SECTION 1", "Combo 2" are headings)
    found.forEach((f) => { if (f.cur || f.big || (f.lastInPart && /^[\s₹$€£.\d]+$/.test(part))) out.push(f.n); });
  });
  return out;
}

// true when two words differ by at most one letter (a swap, a missing or an extra letter)
function near1(a, b) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

const count = (arr) => arr.reduce((m, k) => (m.set(k, (m.get(k) || 0) + 1), m), new Map());

// Lines that are normal to leave out when a page was a bill or had personal details mixed in
const LEFT_OUT_LINE = /\[removed\]|sub ?total|grand total|total|\btax\b|\bgst\b|cgst|sgst|igst|invoice|bill\b|receipt|cashier|payment|\bpaid\b|\bupi\b|change due|customer|order (no|id|number)|\bdate\b|\btime\b|\bname\s*[:\-]|address|\bdob\b|date of birth|aadhaar|\bpan\b|account|ifsc|\bcard\b|mobile|phone|e-?mail|signature|thank you|=|\d\s*[x×]\s*\d/i;

function verify(source, menu, opts) {
  const lenient = !!(opts && opts.lenient);
  const lines0 = String(source).split('\n').map((l) => l.trim()).filter((l) => l && !/^---\s/.test(l) && !/\[removed\]/.test(l) && !(lenient && LEFT_OUT_LINE.test(l))); // marker lines are not menu content; neither are lines the AI left out on purpose
  const srcNorm = norm(source);
  const allNums = new Set(); // every number anywhere in the source
  let m;
  NUM.lastIndex = 0;
  while ((m = NUM.exec(source))) allNums.add(num(m[1], m[2]));

  const headings = new Set(menu.categories.map((c) => norm(c.name).replace(/\s+/g, ' ').trim()));
  const lines = lines0.filter((l) => !headings.has(norm(l).replace(/\s+/g, ' ').trim())); // a line that is one of the menu's own headings ("SECTION 10") is not a lost price
  const items = [];
  menu.categories.forEach((c) => c.items.forEach((it) => items.push({ c, it })));

  // one entry per doubtful item, with all of its reasons
  const doubtful = [];
  const flag = (it, reason) => { if (it._d) { it._d.reason += ' ' + reason; } else { it._d = { title: it.title, reason }; doubtful.push(it._d); } };

  // 1) invented prices: a price with a number that is not in the source is removed (never guess numbers)
  items.forEach(({ it }) => {
    const nums = [];
    NUM.lastIndex = 0;
    let q;
    while ((q = NUM.exec(it.price || ''))) nums.push(num(q[1], q[2]));
    if (nums.length && nums.some((n) => !allNums.has(n))) { flag(it, 'The price was not found in your menu, so it was left empty.'); it.price = ''; }
  });
  // 2) invented names: most of the name's words must appear in the source
  items.forEach(({ it }) => {
    const t = tokensOf(it.title);
    if (!t.length) return;
    const hit = t.filter((w) => srcNorm.includes(w)).length;
    if (hit / t.length < 0.5) flag(it, 'This name was not clearly found in your menu.');
  });
  // 2b) words in a name or description that are not in the source (a model's slip such as "Bolsomia" for "Balsamic"),
  //     and descriptions that were cut short with "..." (a word one letter off from a word in the source is let through)
  const srcTokens = [...new Set(tokensOf(source))];
  const byLen = new Map();
  srcTokens.forEach((t) => { const k = t.length; (byLen.get(k) || byLen.set(k, []).get(k)).push(t); });
  const inSource = (w) => srcNorm.includes(w) || [w.length - 1, w.length, w.length + 1].some((k) => (byLen.get(k) || []).some((t) => near1(w, t)));
  items.forEach(({ it }) => {
    const words = tokensOf(it.title + ' ' + (it.subtext || '')).filter((w) => w.length >= 4);
    const unknown = [...new Set(words.filter((w) => !inSource(w)))];
    if (unknown.length) flag(it, 'These words are not in your menu: ' + unknown.slice(0, 4).join(', ') + '.');
    if (/(\.\.\.|…)/.test(it.title + ' ' + (it.subtext || ''))) flag(it, 'The description looks cut short.');
  });

  // 3) lost prices: every price-looking number in the source should be in some item (counted, so repeats matter)
  const srcPrice = [];
  lines.forEach((line) => priceNumbers(line).forEach((n) => srcPrice.push({ n, line })));
  const menuPrice = [];
  items.forEach(({ it }) => { NUM.lastIndex = 0; let q; while ((q = NUM.exec(it.price || ''))) menuPrice.push(num(q[1], q[2])); });
  // a number that is part of a dish name ("Chicken 65", "Combo 2") is accounted for by the name, not a lost price
  items.forEach(({ it }) => { NUM.lastIndex = 0; let q; while ((q = NUM.exec(it.title || ''))) menuPrice.push(num(q[1], q[2])); });
  const have = count(menuPrice);
  const missedSet = new Set();
  let missedPrices = 0;
  srcPrice.forEach(({ n, line }) => {
    const left = have.get(n) || 0;
    if (left > 0) have.set(n, left - 1); else { missedPrices += 1; missedSet.add(line); }
  });

  // 4) lost lines: a line of several words whose words mostly appear nowhere in the organised menu
  // the price text counts too ("Small 199 / Medium 299"), so size words in it are not reported as lost
  const menuNorm = norm([menu.name || ''].concat(menu.categories.map((c) => c.name + ' ' + c.items.map((i) => i.title + ' ' + (i.subtext || '') + ' ' + (i.price || '')).join(' '))).join(' '));
  const FILLER = new Set(['per', 'plate', 'each', 'only', 'with', 'and', 'the', 'for', 'extra', 'piece', 'pieces', 'pcs', 'serves', 'serve', 'onwards']);
  let multi = 0, lostLines = 0;
  lines.forEach((line) => {
    const t = tokensOf(line).filter((w) => !FILLER.has(w));
    if (t.length < 2) return;
    multi += 1;
    if (t.filter((w) => menuNorm.includes(w)).length / t.length < 0.5) { lostLines += 1; missedSet.add(line); }
  });

  const denom = srcPrice.length + multi;
  const coverage = denom ? Math.max(0, 1 - (missedPrices + lostLines) / denom) : 1;
  items.forEach(({ it }) => { delete it._d; });
  return { coverage, missed: [...missedSet].slice(0, 25), doubtful: doubtful.slice(0, 25), counts: { sourcePrices: srcPrice.length, missedPrices, lostLines } };
}

module.exports = { verify, priceNumbers, tokensOf };
