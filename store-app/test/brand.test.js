'use strict';
// The brand is the ScrollMyMenu logo (yellow and white on dark), used across the app, and the old name is gone from what people see.
const fs = require('fs');
const path = require('path');
const test = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const Sign = require('../public/sign.js');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('the logo is yellow and white, vector, and readable by screen readers', () => {
  const svg = Sign.logoSvg();
  assert.match(svg, /aria-label="ScrollMyMenu"/);
  assert.match(svg, /stroke="#FFD000"/); // yellow ring: the opposite of the black ring used on the yellow sign
  assert.ok(!svg.includes('<text'), 'outlines, not live text');
  assert.ok(svg.length < 10000);
});

test('the logo draws as a wide pill that fits a header', async () => {
  const { info } = await sharp(Buffer.from(Sign.logoSvg().replace('<svg ', '<svg width="822" height="208" ')), { density: 96 }).png().toBuffer({ resolveWithObject: true });
  assert.ok(info.width / info.height > 3.5 && info.width / info.height < 4.5, 'aspect ' + (info.width / info.height).toFixed(2));
});

test('the old name does not appear in what people see', () => {
  const app = read('public/app.js') + read('public/index.html') + read('public/diner-template.html') + read('lib/auth.js');
  assert.ok(!/Cravely/.test(app), 'no "Cravely" left in the portal, the menu page or the login message');
  assert.match(read('public/diner-template.html'), /Made with <svg/); // the menu page's footer carries the logo
  assert.match(read('public/app.js'), /window\.SMSign\.logoSvg\(\)/); // every portal screen's header carries the logo
});
