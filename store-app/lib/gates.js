'use strict';
// Plain-code protections. These NEVER decide whether a page is a menu (that is the AI's job, see lib/extract.js).
//   maskSensitive(text)   privacy shield: replaces clear ID / card / bank number patterns with [removed] before the AI sees the text.
//                         It does not block anything and a wrong match only hides one number.
//   estimateItems(text)   abuse limit: a rough item count so an absurdly long list is turned away before any AI is paid for.
const { priceNumbers } = require('./verify');

const luhn = (digits) => {
  let sum = 0, alt = false;
  for (let i = digits.length - 1; i >= 0; i--) { let n = +digits[i]; if (alt) { n *= 2; if (n > 9) n -= 9; } sum += n; alt = !alt; }
  return sum % 10 === 0;
};

const AADHAAR_CONTEXT = /aadhaar|aadhar|uidai|unique identification|government of india|\bvid\b|आधार|ఆధార్|ஆதார்|ಆಧಾರ್|ആധാർ/i;
const CARD_CONTEXT = /valid thru|valid upto|valid till|\bexpiry\b|\bcvv\b|card (no|number)|debit card|credit card/i;
const R = '[removed]';

// returns { text, types } where types lists the KINDS of thing masked (never the values)
function maskSensitive(input) {
  const types = new Set();
  let text = String(input || '');
  const sub = (re, type, test) => { text = text.replace(re, (m, ...a) => { if (test && !test(m, ...a)) return m; types.add(type); return R; }); };
  // PAN card number: five letters, four digits, one letter (very distinctive)
  sub(/\b[A-Z]{5}\d{4}[A-Z]\b/g, 'PAN number');
  // bank IFSC code: four letters, a zero, six letters or digits
  sub(/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, 'bank details');
  // bank account number written after "account no" / "a/c no": the label stays, the number goes
  text = text.replace(/((?:account|a\/c)\s*(?:no|number|#)?\.?\s*[:\-]?\s*)(\d[\d ]{7,22}\d)/gi, (m, label) => { types.add('bank details'); return label + R; });
  // Aadhaar: a 12-digit number (written 4-4-4 or unbroken) when the page carries Aadhaar / identity wording; a 16-digit VID likewise
  if (AADHAAR_CONTEXT.test(text)) {
    sub(/(?<![\d+])[2-9]\d{3}[ -]?\d{4}[ -]?\d{4}(?![\d])/g, 'Aadhaar number');
    sub(/(?<![\d+])\d{4}[ -]\d{4}[ -]\d{4}[ -]\d{4}(?![\d])/g, 'Aadhaar number');
  }
  // payment card: an unbroken 15-16 digit number with a valid checksum, or a 4-4-4-4 number with card wording on the page
  // (a run of prices such as "1200 1800 2400 3000" is not touched unless the page also talks about cards)
  const cardWords = CARD_CONTEXT.test(text);
  sub(/(?<![\d.,])\d{15,16}(?![\d])/g, 'card number', (m) => luhn(m));
  if (cardWords) sub(/(?<![\d.,])\d{4}[ -]\d{4}[ -]\d{4}[ -]\d{4}(?![\d])/g, 'card number', (m) => luhn(m.replace(/\D/g, '')));
  return { text, types: [...types] };
}

// A rough count of the items in a text, before any AI is paid for: lines that carry a price (each item has one), or, for a list
// with no prices, about half of the lines (a name plus a description).
function estimateItems(text) {
  const lines = String(text || '').split('\n').map((l) => l.trim()).filter((l) => l && !/^---\s/.test(l));
  const priced = lines.filter((l) => priceNumbers(l).length).length;
  return priced >= 10 ? priced : Math.round(lines.length / 2);
}

module.exports = { maskSensitive, estimateItems, luhn };
