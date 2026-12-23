'use strict';
// One compressed square photo per menu item (480 px JPEG, about 30-40 KB) plus its dominant colour.
// "openai": generates a real picture with an image model. "demo": draws a simple illustration (free).
const sharp = require('sharp');
const crypto = require('crypto');
const config = require('./config');

const hash = (s) => parseInt(crypto.createHash('md5').update(String(s)).digest('hex').slice(0, 8), 16);

function demoSvg(title, category) {
  const h = hash(category) % 360;
  const r = (n, i) => ((hash(title + ':' + n + ':' + i) % 1000) / 1000);
  let dots = '';
  const count = 6 + (hash(title) % 5);
  for (let i = 0; i < count; i++) {
    const a = r('a', i) * Math.PI * 2, d = Math.sqrt(r('d', i)) * 150, size = 14 + r('s', i) * 34;
    const hue = (h + 20 + r('h', i) * 70) % 360;
    dots += `<circle cx="${(250 + Math.cos(a) * d).toFixed(1)}" cy="${(250 + Math.sin(a) * d).toFixed(1)}" r="${size.toFixed(1)}" fill="hsl(${hue.toFixed(0)},60%,${(40 + r('l', i) * 25).toFixed(0)}%)" opacity=".92"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="500" viewBox="0 0 500 500">
<defs><radialGradient id="g" cx="50%" cy="42%" r="75%"><stop offset="0" stop-color="hsl(${h},42%,34%)"/><stop offset="1" stop-color="hsl(${h},48%,12%)"/></radialGradient></defs>
<rect width="500" height="500" fill="url(#g)"/>
<circle cx="250" cy="262" r="205" fill="#000" opacity=".25"/>
<circle cx="250" cy="250" r="200" fill="#f4efe6"/><circle cx="250" cy="250" r="168" fill="#e6dfd1"/><circle cx="250" cy="250" r="160" fill="#f9f6ef"/>
${dots}</svg>`;
}

async function openaiImage(prompt) {
  const o = config.images.openai;
  const res = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + o.apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: o.model, prompt, size: '1024x1024', n: 1, quality: o.quality }),
    signal: AbortSignal.timeout(config.limits.imageTimeoutMs)
  });
  if (!res.ok) throw new Error('image service error ' + res.status);
  const json = await res.json();
  const item = json.data && json.data[0];
  if (item && item.b64_json) return Buffer.from(item.b64_json, 'base64');
  if (item && item.url) {
    const img = await fetch(item.url, { signal: AbortSignal.timeout(config.limits.imageTimeoutMs) });
    return Buffer.from(await img.arrayBuffer());
  }
  throw new Error('image service returned nothing');
}

const SUBJECT = {
  food: 'Appetizing overhead photo of the dish',
  beauty: 'Clean, calm, appealing photo representing the beauty service',
  retail: 'Clean product photo of the item on a simple background',
  service: 'Clean, friendly photo representing the service',
  other: 'Clean, appealing photo representing the item'
};

function promptFor({ title, subtext, businessType }) {
  const what = subtext ? `${title} (${subtext})` : title;
  return `${SUBJECT[businessType] || SUBJECT.other}: ${what}. Natural light, simple uncluttered background, square composition, no text, no logos, no people's faces.`;
}

// Returns { jpeg: Buffer, color: '#rrggbb' }
async function makeItemImage(item) {
  if (config.images.provider !== 'openai' && config.demoDelayMs) await new Promise((r) => setTimeout(r, config.demoDelayMs / 6 * (0.5 + Math.random())));
  const raw = config.images.provider === 'openai'
    ? await openaiImage(promptFor(item))
    : Buffer.from(demoSvg(item.title, item.category));
  return finish(raw);
}

// One compressed square picture (480 px) and its main colour, from any photo.
async function finish(raw) {
  const jpeg = await sharp(raw, { failOn: 'none' }).rotate().resize(480, 480, { fit: 'cover' }).jpeg({ quality: 70, progressive: true, mozjpeg: true }).toBuffer();
  const { dominant } = await sharp(jpeg).stats();
  const hex = '#' + [dominant.r, dominant.g, dominant.b].map((v) => v.toString(16).padStart(2, '0')).join('');
  return { jpeg, color: hex };
}

module.exports = { makeItemImage, processUpload: finish, promptFor, demoSvg };
