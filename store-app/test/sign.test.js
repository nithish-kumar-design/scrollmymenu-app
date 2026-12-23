'use strict';
// The QR sign: drawn in code from a link, square, faithful to the approved design, and the code on it really scans.
const path = require('path');
const test = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const jsQR = require('jsqr');
const Sign = require('../public/sign.js');

const REFERENCE = path.join(__dirname, 'fixtures', 'square-sign-reference.webp'); // the approved design (holds a QR for https://example.com/menu)
const raster = (svg, px) => sharp(Buffer.from(svg), { density: 96 }).resize(px, px).flatten({ background: '#fff' });
const decode = async (svg, px = 1400) => { const { data, info } = await raster(svg, px).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const r = jsQR(new Uint8ClampedArray(data), info.width, info.height); return r && r.data; };

test('the sign is a perfect square, with vector lettering (no fonts needed)', () => {
  const svg = Sign.svgFor('https://example.com/menu');
  assert.match(svg, /viewBox="0 0 1254 1254"/);
  assert.ok(!svg.includes('<text'), 'lettering is outlines, so every phone and printer draws it the same');
  assert.ok(!/font-family/.test(svg));
  assert.deepEqual([Sign.SIZE, Sign.PX], [1254, 2000]);
});

test('it looks like the approved design (compared with the reference picture, same link)', async () => {
  const ref = await sharp(REFERENCE).resize(1254, 1254).greyscale().raw().toBuffer();
  const mine = await raster(Sign.svgFor('https://example.com/menu'), 1254).greyscale().raw().toBuffer();
  const diff = (x0, y0, x1, y1) => { let s = 0, n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { s += Math.abs(ref[y * 1254 + x] - mine[y * 1254 + x]); n++; } return s / n / 255 * 100; };
  const d = { whole: diff(0, 0, 1254, 1254), logo: diff(200, 120, 1060, 350), tagline: diff(150, 1030, 1110, 1130), frame: diff(0, 0, 1254, 120) };
  assert.ok(d.whole < 4.5, 'whole sign differs by ' + d.whole.toFixed(2) + '%');
  assert.ok(d.logo < 5.5, 'logo differs by ' + d.logo.toFixed(2) + '%');
  assert.ok(d.tagline < 7, 'tagline differs by ' + d.tagline.toFixed(2) + '%');
  assert.ok(d.frame < 3, 'frame and background differ by ' + d.frame.toFixed(2) + '%');
});

test('the sign scans, for a short real link and for a very long demo link', async () => {
  for (const url of ['http://localhost:3000/m/ab12cd34', 'https://scrollmymenu.in/m/k3j9x2mq', 'https://example.com/menu', 'https://nithish-kumar-design.github.io/ScrollMyMenu/menu.html#' + 'Ab-_9'.repeat(150)]) {
    assert.equal(await decode(Sign.svgFor(url)), url, 'decodes: ' + url.slice(0, 50));
  }
});

test('the approved design scans to the same link as our drawing of it', async () => {
  const { data, info } = await sharp(REFERENCE).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const r = jsQR(new Uint8ClampedArray(data), info.width, info.height);
  assert.equal(r && r.data, 'https://example.com/menu');
  assert.equal(await decode(Sign.svgFor('https://example.com/menu')), 'https://example.com/menu');
});

test('different links give different codes; frame, logo and words never change', () => {
  const a = Sign.svgFor('https://a.example/1'), b = Sign.svgFor('https://b.example/2');
  assert.notEqual(a, b);
  const fixedPart = (s) => s.replace(/<svg x="378"[\s\S]*?<\/svg>/, '');
  assert.equal(fixedPart(a), fixedPart(b));
});

test('file names are safe and readable', () => {
  assert.equal(Sign.fileName('Sample Café'), 'sample-cafe-menu-qr-sign.png');
  assert.equal(Sign.fileName('  <script>alert(1)</script> '), 'script-alert-1-script-menu-qr-sign.png');
  assert.equal(Sign.fileName('抹茶'), 'my-menu-qr-sign.png');
  assert.equal(Sign.fileName(''), 'my-menu-qr-sign.png');
});
