'use strict';
// Cleans menu text before it is sent to the AI, so we pay only for words that matter. Deliberately careful: a menu line is
// never dropped just because it mentions a word like "whatsapp". Only lines that are clearly not menu content go.
//   always dropped (strong): web addresses, e-mails, phone numbers, FSSAI / GST / CIN numbers, decoration, blank lines
//   dropped only when the line has no price on it (weak): "follow us", "scan me", social-media names, "call", taxes and
//   service-charge notes, legal footers
//   repeated lines are dropped only if they have no digits (page headers and footers); "Half 100" under many dishes stays.
const PHONE_LIKE = /(?:\+?\d[\d\s\-().]{8,}\d)/;
const CURRENCY = /[₹$€£]|\brs\.?\b|\binr\b/i;
const STRONG = /(https?:\/\/|\bwww\.|[a-z0-9._-]+@[a-z0-9.-]+\.[a-z]{2,}|\bfssai\b|\bgstin\b|\bgst\s*(no|number|#)|\bcin\s*[:#])/i;
const WEAK = /(\bfollow us\b|\bscan (to|me)\b|\binstagram\b|\bfacebook\b|\bwhatsapp\b|\bcall (us|now)\b|\border (now|online|on)\b|\bph(one)?\s*[:.]|\btel\s*[:.]|\ball rights reserved\b|\bterms (and|&) conditions\b|taxes (are )?(extra|as applicable)|\bservice charge\b|\bprices? (are )?(inclusive|exclusive|subject)\b)/i;
const PRICE_ON_LINE = /(?:[₹$€£]\s*\d|\brs\.?\s*\d|\binr\s*\d|\d\s*\/-|\d{1,5}(?:[.,]\d{1,2})?\s*$)/i;

// opts.dropped: an array that receives every line that was removed (kept for audit)
function tidyText(text, maxChars, opts) {
  const dropped = opts && opts.dropped;
  const seen = new Set();
  const out = [];
  const drop = (line, why) => { if (dropped) dropped.push({ line, why }); };
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.replace(/[ \t\u00a0]+/g, ' ').trim();
    if (!line) continue;
    if (!/[\p{L}\p{N}]/u.test(line)) continue; // decoration only (lines, dots, symbols)
    const digits = (line.match(/\d/g) || []).length;
    if (digits >= 10 && PHONE_LIKE.test(line) && !CURRENCY.test(line)) { drop(line, 'phone'); continue; }
    if (STRONG.test(line)) { drop(line, 'contact or licence'); continue; }
    if (WEAK.test(line) && !PRICE_ON_LINE.test(line) && !CURRENCY.test(line)) { drop(line, 'not menu'); continue; }
    if (!digits) { const key = line.toLowerCase(); if (seen.has(key)) { drop(line, 'repeated'); continue; } seen.add(key); }
    out.push(line);
  }
  const all = out.join('\n');
  return maxChars ? all.slice(0, maxChars) : all;
}

module.exports = { tidyText };
