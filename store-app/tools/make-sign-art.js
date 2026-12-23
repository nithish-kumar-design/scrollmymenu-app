'use strict';
// Turns the sign's lettering into vector outlines, so it looks identical on every phone and printer (no font needed).
// Writes the result between the ART markers in public/sign.js. Run only when the wording or type style changes:
//   npm install --no-save opentype.js @fontsource/fredoka @fontsource/plus-jakarta-sans
//   node tools/make-sign-art.js
// Fonts: Fredoka (logo) and Plus Jakarta Sans (tagline), both under the SIL Open Font License.
// All numbers are in the sign's own units (1254 x 1254), measured from the approved design.
const fs = require('fs');
const path = require('path');
const opentype = require('opentype.js');

const font = (pkg, file) => {
  const b = fs.readFileSync(path.join(__dirname, '..', 'node_modules', '@fontsource', pkg, 'files', file));
  return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const fredoka = font('fredoka', 'fredoka-latin-' + (process.env.LOGO_WEIGHT || '600') + '-normal.woff');
const jakarta = font('plus-jakarta-sans', 'plus-jakarta-sans-latin-800-normal.woff');

const LOGO_SIZE = 108; // x-height of the logo lettering = 54 units

// Each logo letter is fitted to the box it occupies in the approved design: [x1, y1, x2, y2].
// "l" is drawn as a plain rounded bar, as in the design (the font's "l" has a curved tail).
const LETTERS = {
  scroll: [['s', 287, 206, 330, 262], ['c', 336, 207, 381, 262], ['r', 388, 206, 422, 262], ['o', 425, 207, 479, 262], ['l', 487, 185, 502, 262], ['l', 512, 185, 528, 262]],
  menu: [['m', 741, 206, 815, 260], ['e', 821, 206, 869, 261], ['n', 875, 206, 922, 260], ['u', 929, 205, 977, 260]],
  my: [['m', 573, 207, 650, 261], ['y', 654, 208, 702, 282]]
};

const r1 = (n) => Math.round(n * 10) / 10;
function bar(x1, y1, x2, y2) {
  const w = x2 - x1, r = w / 2;
  return `M${r1(x1)} ${r1(y1 + r)}a${r1(r)} ${r1(r)} 0 0 1 ${r1(w)} 0V${r1(y2 - r)}a${r1(r)} ${r1(r)} 0 0 1 ${r1(-w)} 0z`;
}
const scaleLog = [];
function glyphInBox(ch, x1, y1, x2, y2) {
  if (ch === 'l') return bar(x1, y1, x2, y2);
  const p = fredoka.getPath(ch, 0, 0, LOGO_SIZE);
  const g = p.getBoundingBox();
  const sx = (x2 - x1) / (g.x2 - g.x1), sy = (y2 - y1) / (g.y2 - g.y1);
  scaleLog.push(`${ch}:${sx.toFixed(2)}x${sy.toFixed(2)}`);
  const X = (x) => x1 + (x - g.x1) * sx, Y = (y) => y1 + (y - g.y1) * sy;
  const out = new opentype.Path();
  for (const c of p.commands) {
    if (c.type === 'M') out.moveTo(X(c.x), Y(c.y));
    else if (c.type === 'L') out.lineTo(X(c.x), Y(c.y));
    else if (c.type === 'C') out.curveTo(X(c.x1), Y(c.y1), X(c.x2), Y(c.y2), X(c.x), Y(c.y));
    else if (c.type === 'Q') out.quadTo(X(c.x1), Y(c.y1), X(c.x), Y(c.y));
    else if (c.type === 'Z') out.close();
  }
  return out.toPathData(1);
}
const word = (letters) => letters.map(([ch, x1, y1, x2, y2]) => glyphInBox(ch, x1, y1, x2, y2)).join('');

// The tagline is set in one piece: its width and position come from the design; the spacing is solved from the width.
const bbox = (f, text, size, ls) => f.getPath(text, 0, 0, size, { letterSpacing: ls, kerning: true }).getBoundingBox();
function fit(f, text, size, left, width, baseline) {
  const a = bbox(f, text, size, 0);
  const b = bbox(f, text, size, -0.1);
  const slope = ((b.x2 - b.x1) - (a.x2 - a.x1)) / -0.1;
  const ls = (width - (a.x2 - a.x1)) / slope;
  const box = bbox(f, text, size, ls);
  return f.getPath(text, left - box.x1, baseline, size, { letterSpacing: ls, kerning: true }).toPathData(1);
}

const art = {
  scroll: word(LETTERS.scroll),
  my: word(LETTERS.my),
  menu: word(LETTERS.menu),
  tagline: fit(jakarta, 'Scan to scroll our menu', 79, 180, 893, 1108)
};
const block = 'var ART = {\n' + Object.keys(art).map((k) => `  ${k}: '${art[k]}'`).join(',\n') + '\n};';
const file = path.join(__dirname, '..', 'public', 'sign.js');
const src = fs.readFileSync(file, 'utf8');
const a = src.indexOf('/* ART:BEGIN */');
const z = src.indexOf('/* ART:END */');
if (a < 0 || z < 0) throw new Error('ART markers not found in public/sign.js');
fs.writeFileSync(file, src.slice(0, a) + '/* ART:BEGIN */\n  ' + block.replace(/\n/g, '\n  ') + '\n  ' + src.slice(z));
console.log('letter scale factors (x by y), close to 1 means the font shape already fits:', scaleLog.join('  '));
console.log('path sizes:', Object.keys(art).map((k) => `${k} ${art[k].length}`).join(', '));
