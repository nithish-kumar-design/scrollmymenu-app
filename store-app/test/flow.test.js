'use strict';
// Runs the whole owner flow against a real server on a temporary folder, in demo mode (no network, no cost).
const os = require('os');
const fs = require('fs');
const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'cravely-test-'));
process.env.MAX_IMAGE_MB = '1';
process.env.MAX_FILES = '3';
process.env.UPLOADS_PER_DAY = '50';
delete process.env.ANTHROPIC_API_KEY;
delete process.env.OPENAI_API_KEY;

const test = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const config = require('../lib/config');
const auth = require('../lib/auth');
const { createApp, sniff } = require('../server');
const { normalize, extractMenu } = require('../lib/extract');

let server, base;
test.before(async () => { server = createApp().listen(0); await new Promise((r) => server.once('listening', r)); base = 'http://127.0.0.1:' + server.address().port; });
test.after(() => { server.close(); require('../lib/db').flush(); });

const call = async (p, { cookie, method, json, form, raw, type: rawType } = {}) => {
  const res = await fetch(base + p, { method: method || (json || form || raw ? 'POST' : 'GET'), headers: { ...(cookie ? { cookie } : {}), ...(json ? { 'content-type': 'application/json' } : {}), ...(raw ? { 'content-type': rawType || 'application/octet-stream' } : {}) }, body: json ? JSON.stringify(json) : (raw || form) });
  const type = res.headers.get('content-type') || '';
  const body = type.includes('json') ? await res.json() : (type.startsWith('text') || type.includes('svg') ? await res.text() : Buffer.from(await res.arrayBuffer()));
  return { status: res.status, body, headers: res.headers };
};
async function login(phone) {
  const r = await call('/api/auth/request', { json: { phone } });
  assert.equal(r.status, 200);
  assert.match(r.body.demoCode, /^\d{6}$/);
  const v = await call('/api/auth/verify', { json: { phone, code: r.body.demoCode } });
  assert.equal(v.status, 200);
  return v.headers.get('set-cookie').split(';')[0];
}
const png = (w = 300, h = 400) => sharp({ create: { width: w, height: h, channels: 3, background: '#d9c9a3' } }).png().toBuffer();
const upload = (cookie, files) => { const fd = new FormData(); files.forEach((f) => fd.append('files', new Blob([f.data], { type: f.type }), f.name)); return call('/api/menu', { cookie, form: fd }); };
async function waitDone(cookie, id) {
  for (let i = 0; i < 100; i++) { const r = await call('/api/jobs/' + id, { cookie }); if (r.body.job.step === 'done' || r.body.job.step === 'error') return r.body; await new Promise((x) => setTimeout(x, 100)); }
  throw new Error('job did not finish');
}

test('phone numbers are normalised', () => {
  assert.equal(auth.normalizePhone('98765 43210'), '+919876543210');
  assert.equal(auth.normalizePhone('09876543210'), '+919876543210');
  assert.equal(auth.normalizePhone('+1 (415) 555-0100'), '+14155550100');
  assert.equal(auth.normalizePhone('12345'), null);
  assert.equal(auth.normalizePhone('abc'), null);
});

test('file type is judged by content, not by name', async () => {
  assert.equal(sniff(await png()), 'image/png');
  assert.equal(sniff(Buffer.from('%PDF-1.7 hello world')), 'application/pdf');
  assert.equal(sniff(Buffer.from('<html>not an image at all</html>')), null);
});

test('login: wrong code, right code, resend cooldown, protected routes', async () => {
  assert.equal((await call('/api/menu', { method: 'POST' })).status, 401);
  assert.equal((await call('/api/me')).body.loggedIn, false);
  const phone = '9000000001';
  const r1 = await call('/api/auth/request', { json: { phone } });
  assert.equal(r1.status, 200);
  assert.equal((await call('/api/auth/request', { json: { phone } })).status, 429); // asked again at once
  const wrong = await call('/api/auth/verify', { json: { phone, code: r1.body.demoCode === '000000' ? '111111' : '000000' } });
  assert.equal(wrong.status, 401);
  const ok = await call('/api/auth/verify', { json: { phone, code: r1.body.demoCode } });
  assert.equal(ok.status, 200);
  assert.match(ok.headers.get('set-cookie'), /HttpOnly/);
  const cookie = ok.headers.get('set-cookie').split(';')[0];
  assert.equal((await call('/api/me', { cookie })).body.loggedIn, true);
  assert.equal((await call('/api/me', { cookie: cookie.slice(0, -3) + 'abc' })).body.loggedIn, false); // tampered cookie
  assert.equal((await call('/api/auth/request', { json: { phone: 'nope' } })).status, 400);
});

test('too many wrong codes locks the code', async () => {
  const phone = '9000000002';
  const r = await call('/api/auth/request', { json: { phone } });
  const bad = r.body.demoCode === '123456' ? '654321' : '123456';
  for (let i = 0; i < 5; i++) assert.equal((await call('/api/auth/verify', { json: { phone, code: bad } })).status, 401);
  const after = await call('/api/auth/verify', { json: { phone, code: r.body.demoCode } });
  assert.equal(after.status, 400); // even the right code no longer works
});

test('upload rules', async () => {
  const cookie = await login('9000000003');
  const img = { name: 'menu.png', type: 'image/png', data: await png() };
  assert.equal((await upload(cookie, [])).status, 400);
  const fake = await upload(cookie, [{ name: 'menu.jpg', type: 'image/jpeg', data: Buffer.from('this is not a picture, just text pretending') }]);
  assert.equal(fake.status, 415);
  const big = await upload(cookie, [{ name: 'big.png', type: 'image/png', data: Buffer.concat([await png(), Buffer.alloc(1.2 * 1048576)]) }]);
  assert.equal(big.status, 413);
  assert.equal((await upload(cookie, [img, img, img, img])).status, 400); // limit is 3 files
  // one PDF OR photos, never both; never two PDFs
  const pdf = { name: 'm.pdf', type: 'application/pdf', data: Buffer.from('%PDF-1.4 fake pdf body 0123456789') };
  assert.equal((await upload(cookie, [img, pdf])).status, 400);
  assert.equal((await upload(cookie, [pdf, pdf])).status, 400);
  // a PDF over its own limit is refused with a PDF-specific message
  const bigPdf = await upload(cookie, [{ name: 'big.pdf', type: 'application/pdf', data: Buffer.concat([Buffer.from('%PDF-1.4 '), Buffer.alloc(5.5 * 1048576)]) }]);
  assert.equal(bigPdf.status, 413);
  assert.match(bigPdf.body.message, /PDF can be up to 5 MB/);
  assert.equal((await upload(await login('9000000013'), [pdf])).status, 202);
  // a PDF read in the browser arrives as plain text, with no file; text plus photos is refused
  const sendText = (c, text, files) => {
    const fd = new FormData();
    if (text !== undefined) fd.append('text', text);
    (files || []).forEach((f) => fd.append('files', new Blob([f.data], { type: f.type }), f.name));
    return fetch(base + '/api/menu', { method: 'POST', headers: { cookie: c }, body: fd }).then(async (r) => ({ status: r.status, body: await r.json() }));
  };
  assert.equal((await sendText(await login('9000000014'), 'STARTERS\nPaneer Tikka Rs 220')).status, 202);
  assert.equal((await sendText(cookie, 'STARTERS\nPaneer Tikka Rs 220', [img])).status, 400);
  assert.equal((await sendText(cookie, 'x'.repeat(170000))).status, 413);
});

test('full flow: upload -> store -> photos -> QR -> edit -> public menu', async () => {
  const cookie = await login('9000000004');
  const up = await upload(cookie, [{ name: 'menu.png', type: 'image/png', data: await png() }]);
  assert.equal(up.status, 202);
  assert.equal((await upload(cookie, [{ name: 'menu.png', type: 'image/png', data: await png() }])).status, 409); // one at a time
  const done = await waitDone(cookie, up.body.job.id);
  assert.equal(done.job.step, 'done');
  assert.equal(done.job.demo, true);
  const store = done.store;
  const items = store.categories.flatMap((c) => c.items);
  assert.ok(items.length >= 15, 'sample menu has items');
  assert.ok(items.every((i) => /^\/media\//.test(i.image) && /^#[0-9a-f]{6}$/.test(i.color)), 'every item has a photo and a colour');
  const photo = await call(items[0].image);
  assert.equal(photo.status, 200);
  const meta = await sharp(photo.body).metadata();
  assert.deepEqual([meta.width, meta.height, meta.format], [480, 480, 'jpeg']);
  assert.ok(photo.body.length < 60000, 'photo is light (' + photo.body.length + ' bytes)');

  // another owner cannot touch this store
  const other = await login('9000000005');
  assert.equal((await call(`/api/store/${store.id}/menu`, { cookie: other, method: 'PUT', json: { name: 'hacked', categories: store.categories } })).status, 404);
  assert.equal((await call('/api/jobs/' + up.body.job.id, { cookie: other })).status, 404);

  // edits, including a price that looks like a replacement pattern. The editor sends the whole menu.
  const first = items[0];
  const edited = JSON.parse(JSON.stringify(store.categories));
  edited[0].items[0].price = '$$ 30 $& more';
  edited[0].items[0].title = 'New <script>name';
  const removed = edited[0].items.splice(1, 1)[0]; // delete the second item
  const edit = await call(`/api/store/${store.id}/menu`, { cookie, method: 'PUT', json: { name: 'Tom & <b>Jerry</b> Café', categories: edited } });
  assert.equal(edit.status, 200);
  assert.equal(edit.body.store.categories[0].items[0].image, first.image, 'the picture stays with its item');
  assert.equal((await call(`/api/store/${store.id}/menu`, { cookie, method: 'PUT', json: { name: '   ', categories: edited } })).status, 400);
  assert.equal(removed.id.length > 0, true);

  // the page the QR code opens
  const page = await call('/m/' + store.id);
  assert.equal(page.status, 200);
  assert.match(page.body, /window\.CRAVELY_STORE=/);
  assert.match(page.body, /<title>Tom &amp; &lt;b&gt;Jerry&lt;\/b&gt; Café<\/title>/);
  const m = page.body.match(/window\.CRAVELY_STORE=(\{.*?\})<\/script>/s);
  const pub = JSON.parse(m[1]);
  assert.equal(pub.name, 'Tom & <b>Jerry</b> Café');
  const p0 = pub.categories[0].items[0];
  assert.equal(p0.price, '$$ 30 $& more'); // not mangled
  assert.equal(p0.title, 'New <script>name');
  assert.ok(!page.body.slice(0, page.body.indexOf('</script>')).includes('<script>name'), 'data cannot break out of the script tag');
  assert.equal(pub.categories.flatMap((c) => c.items).length, items.length - 1);
  assert.ok(pub.categories[0].items.every((i) => i.title !== removed.title), 'the deleted item is gone from the menu page');
  assert.ok(!('ownerId' in pub), 'public data has no owner details');

  assert.equal((await call('/m/zzzzzzzz')).status, 404);
  assert.equal((await call('/m/../../etc/passwd')).status, 404);
  assert.equal((await call('/media/../db.json')).status, 404);

  // after reloading the app the owner finds the same store
  const me = await call('/api/me', { cookie });
  assert.equal(me.body.store.id, store.id);
});

test('reading the menu: tidying, duplicates, limits', () => {
  const m = normalize({
    store_name: '  The   Spot  ', business_type: 'weird',
    categories: [
      { name: 'Starters', items: [{ title: '  Soup ', price: '₹100', subtext: '' }, { title: 'soup', price: '₹1' }, { title: 'Soup', price: '₹100' }, { title: '', price: '5' }] },
      { name: 'starters', items: [{ title: 'Salad', price: 'Half ₹80 / Full ₹140' }] },
      { name: 'Empty', items: [] },
      { name: 'X'.repeat(80), items: [{ title: 'T'.repeat(200), price: 'P'.repeat(100), subtext: 'S'.repeat(500) }] }
    ]
  });
  assert.equal(m.name, 'The Spot');
  assert.equal(m.businessType, 'other');
  assert.deepEqual(m.categories.map((c) => c.name), ['Starters', 'X'.repeat(30)]);
  assert.deepEqual(m.categories[0].items.map((i) => i.title), ['Soup', 'soup', 'Salad']); // same name + different price is kept (nothing lost); an exact repeat is dropped
  assert.equal(m.categories[0].items[2].price, 'Half ₹80 / Full ₹140');
  const t = m.categories[1].items[0];
  assert.deepEqual([t.title.length, t.price.length, t.subtext.length, m.categories[1].name.length], [80, 40, 140, 30]);
  assert.equal(normalize(null).categories.length, 0);
});

test('the editor: add, rename, reorder, remove, limits', async () => {
  const cookie = await login('9000000006');
  const up = await upload(cookie, [{ name: 'menu.png', type: 'image/png', data: await png() }]);
  const { store } = await waitDone(cookie, up.body.job.id);
  const put = (body, c = cookie) => call(`/api/store/${store.id}/menu`, { cookie: c, method: 'PUT', json: body });
  const cats = JSON.parse(JSON.stringify(store.categories));

  // add a category with two new items, move it first, rename another, one with a blank name is dropped
  const body = { name: store.name, categories: [
    { name: '  Chef   Specials ', items: [{ id: 'newitem01', title: ' Thali ', price: 'RS 250', subtext: 'Dal, sabzi, roti' }, { title: 'No id given', price: '', subtext: '' }, { id: 'blank001', title: '   ', price: '5' }] },
    ...cats
  ] };
  const r = await put(body);
  assert.equal(r.status, 200);
  const out = r.body.store.categories;
  assert.equal(out[0].name, 'Chef Specials');
  assert.deepEqual(out[0].items.map((i) => i.title), ['Thali', 'No id given']); // the blank one is dropped
  assert.equal(out[0].items[0].id, 'newitem01');
  assert.match(out[0].items[1].id, /^i[0-9a-f]{10}$/, 'an item without an id gets one');
  assert.equal(out.length, cats.length + 1);

  // pictures cannot be set from the editor: a made-up image address is ignored
  const sneaky = JSON.parse(JSON.stringify(out)); sneaky[0].items[0].image = 'https://evil.example/x.jpg'; sneaky[0].items[0].userImage = true;
  assert.equal((await put({ categories: sneaky })).body.store.categories[0].items[0].image, '');

  // duplicate category names get a number; a nameless category is called Menu
  const dup = await put({ categories: [{ name: 'Drinks', items: [{ title: 'Tea' }] }, { name: 'drinks', items: [{ title: 'Coffee' }] }, { name: '', items: [{ title: 'Water' }] }] });
  assert.deepEqual(dup.body.store.categories.map((c) => c.name), ['Drinks', 'drinks 2', 'Menu']);

  // checks
  assert.equal((await put({ categories: [{ name: 'Empty', items: [] }, { name: 'Blank', items: [{ title: '  ' }] }] })).status, 400);
  assert.equal((await put({ name: 'x' })).status, 400);
  assert.equal((await put({ categories: 'nope' })).status, 400);
  const many = { categories: [{ name: 'Big', items: Array.from({ length: 201 }, (_, i) => ({ title: 'Item ' + i })) }] };
  const tooMany = await put(many);
  assert.equal(tooMany.status, 400); assert.equal(tooMany.body.error, 'too_many');
  const long = await put({ categories: [{ name: 'N'.repeat(100), items: [{ title: 'T'.repeat(300), price: 'P'.repeat(100), subtext: 'S'.repeat(400) }] }] });
  const li = long.body.store.categories[0];
  assert.deepEqual([li.name.length, li.items[0].title.length, li.items[0].price.length, li.items[0].subtext.length], [30, 80, 40, 140]);
  assert.equal((await put(body, '')).status, 401);
});

test('item pictures: add, replace, remove, and who may do it', async () => {
  const cookie = await login('9000000007');
  const up = await upload(cookie, [{ name: 'menu.png', type: 'image/png', data: await png() }]);
  const { store } = await waitDone(cookie, up.body.job.id);
  const item = store.categories[0].items[0];
  const url = `/api/store/${store.id}/items/${item.id}/image`;
  const send = (body, type, c = cookie, path = url) => call(path, { cookie: c, method: 'POST', raw: body, type });

  // a phone photo, not square, with a colour we can recognise
  const photo = await sharp({ create: { width: 900, height: 600, channels: 3, background: '#1a8f3c' } }).jpeg().toBuffer();
  const ok = await send(photo, 'image/jpeg');
  assert.equal(ok.status, 200);
  assert.match(ok.body.image, new RegExp(`^/media/${store.id}/${item.id}\\.jpg\\?v=`));
  assert.match(ok.body.color, /^#[0-9a-f]{6}$/);
  const file = await call(ok.body.image);
  const meta = await sharp(file.body).metadata();
  assert.deepEqual([meta.width, meta.height, meta.format], [480, 480, 'jpeg']);
  const g = (await sharp(file.body).stats()).dominant; assert.ok(g.g > g.r && g.g > g.b, 'it is the green photo');

  // it is kept when the menu is saved again, and marked as the owner's own
  const me = await call('/api/me', { cookie });
  const kept = await call(`/api/store/${store.id}/menu`, { cookie, method: 'PUT', json: { categories: me.body.store.categories } });
  assert.equal(kept.body.store.categories[0].items[0].image, ok.body.image);

  // wrong things
  assert.equal((await send(Buffer.from('definitely not a picture, just some text'), 'image/jpeg')).status, 415);
  assert.equal((await send(photo, 'image/jpeg', cookie, `/api/store/${store.id}/items/zzzzzz99/image`)).status, 404);
  assert.equal((await send(Buffer.concat([photo, Buffer.alloc(4.5 * 1048576)]), 'image/jpeg')).status, 413);
  const other = await login('9000000008');
  assert.equal((await send(photo, 'image/jpeg', other)).status, 404, 'another owner cannot');
  assert.equal((await send(photo, 'image/jpeg', '')).status, 401);

  // remove
  const del = await call(url, { cookie, method: 'DELETE' });
  assert.equal(del.status, 200);
  assert.equal((await call(ok.body.image)).status, 404);
  const after = await call('/api/me', { cookie });
  assert.equal(after.body.store.categories[0].items[0].image, '');
});

test('worst case: the AI fails after the text was read -> the text is kept, "Try again" needs no new upload, review list is stored', async () => {
  const cookie = await login('9000000021');
  const sE = { ...config.extract }, sO = { ...config.ocr }; const real = global.fetch;
  config.extract.provider = 'claude'; config.extract.apiKey = 'k'; config.ocr.provider = 'google'; config.ocr.apiKey = 'k';
  let aiOk = false, aiCalls = 0;
  global.fetch = async (url, opts) => {
    if (String(url).startsWith(base)) return real(url, opts);
    aiCalls += 1;
    if (!aiOk) return { ok: false, status: 400, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', name: 'save_menu', input: { store_name: 'Spice Route', categories: [{ name: 'Starters', items: [{ title: 'Paneer Tikka', price: '₹220', subtext: 'Smoky' }] }] } }] }) };
  };
  try {
    const fd = new FormData();
    fd.append('text', 'Spice Route\nSTARTERS\nPaneer Tikka Rs 220 Smoky\nChilli Gobi 150');
    const up = await real(base + '/api/menu', { method: 'POST', headers: { cookie }, body: fd });
    assert.equal(up.status, 202);
    const j = await waitDone(cookie, (await up.json()).job.id);
    assert.equal(j.job.step, 'error');
    assert.equal(j.job.canRetry, true, 'the owner can retry without uploading again');
    assert.equal((await call('/api/me', { cookie })).body.canRetry, true, 'and still can after reloading the page');
    assert.equal((await call('/api/me', { cookie })).body.store, null);
    // retry
    aiOk = true;
    const rt = await call('/api/menu/retry', { cookie, method: 'POST', json: {} });
    assert.equal(rt.status, 202);
    const done = await waitDone(cookie, rt.body.job.id);
    assert.equal(done.job.step, 'done');
    assert.equal(done.store.name, 'Spice Route');
    assert.ok(done.store.review.missed.includes('Chilli Gobi 150'), 'the line the AI left out is on the check list');
    assert.equal((await call('/api/me', { cookie })).body.canRetry, false);
    assert.equal((await call('/api/menu/retry', { cookie, method: 'POST', json: {} })).status, 404, 'nothing left to retry');
    // the owner adds the missed line elsewhere and dismisses it; nothing else changes
    const id = done.store.id;
    const rv = await call(`/api/store/${id}/review`, { cookie, method: 'PUT', json: { missed: [], doubtful: [], notes: false } });
    assert.equal(rv.body.store.review.missed.length, 0);
    // the public menu page never carries the review list
    const page = await call('/m/' + id);
    assert.ok(!/"missed"|"doubtful"|Chilli Gobi 150/.test(page.body), 'review data is private to the owner');
  } finally { global.fetch = real; Object.assign(config.extract, sE); Object.assign(config.ocr, sO); }
});

test('the daily upload limit is not used up by failed attempts', async () => {
  const cookie = await login('9000000022');
  const sE = { ...config.extract }; const real = global.fetch;
  config.extract.provider = 'claude'; config.extract.apiKey = 'k';
  global.fetch = async (url, opts) => (String(url).startsWith(base) ? real(url, opts) : { ok: false, status: 400, json: async () => ({}) });
  try {
    for (let i = 0; i < config.limits.uploadsPerOwnerPerDay + 2; i++) {
      const fd = new FormData(); fd.append('text', 'STARTERS\nPaneer Tikka Rs 220\nVeg Roll Rs 180');
      const r = await real(base + '/api/menu', { method: 'POST', headers: { cookie }, body: fd });
      assert.equal(r.status, 202, 'attempt ' + (i + 1));
      await waitDone(cookie, (await r.json()).job.id);
    }
  } finally { global.fetch = real; Object.assign(config.extract, sE); }
});

test('moving an item to another category keeps its photo, price and details', async () => {
  const cookie = await login('9000000023');
  const up = await upload(cookie, [{ name: 'menu.png', type: 'image/png', data: await png() }]);
  const { store } = await waitDone(cookie, up.body.job.id);
  const cats = JSON.parse(JSON.stringify(store.categories));
  const moving = cats[0].items[0];
  assert.ok(moving.image, 'it has a photo to start with');
  const body = { name: store.name, categories: cats.map((c, i) => ({ name: c.name, items: c.items.map((x) => ({ id: x.id, title: x.title, price: x.price, subtext: x.subtext })) })) };
  body.categories[0].items.shift();
  body.categories[1].items.push({ id: moving.id, title: moving.title, price: moving.price, subtext: moving.subtext });
  const r = await call(`/api/store/${store.id}/menu`, { cookie, method: 'PUT', json: body });
  assert.equal(r.status, 200);
  const moved = r.body.store.categories[1].items.find((x) => x.id === moving.id);
  assert.ok(moved, 'it is now in the second category');
  assert.equal(moved.price, moving.price);
  assert.equal(moved.subtext, moving.subtext);
  assert.equal(moved.image.split('?')[0], moving.image.split('?')[0], 'the photo went with it');
  assert.equal(r.body.store.categories.flatMap((c) => c.items).length, cats.flatMap((c) => c.items).length, 'nothing lost or duplicated');
  assert.equal((await call(moved.image.split('?')[0])).status, 200, 'the photo file still exists');
});

test('flow: a sample menu from demo mode is not a real menu once real reading is on', async () => {
  const cookie = await login('9000000024');
  const up = await upload(cookie, [{ name: 'menu.png', type: 'image/png', data: await png() }]);
  await waitDone(cookie, up.body.job.id);
  assert.ok((await call('/api/me', { cookie })).body.store, 'in demo mode the owner has a store');
  const saved = config.extract.provider; config.extract.provider = 'claude';
  try {
    const me = (await call('/api/me', { cookie })).body;
    assert.equal(me.store, null, 'real mode ignores the old sample store: the owner starts at the upload screen');
  } finally { config.extract.provider = saved; }
});

test('flow: "Upload a new menu" keeps the same QR link, keeps a backup, and never overwrites old photos', async () => {
  const cookie = await login('9000000025');
  const up = await upload(cookie, [{ name: 'menu.png', type: 'image/png', data: await png() }]);
  const first = await waitDone(cookie, up.body.job.id);
  const storeId = first.store.id, oldItems = first.store.categories.flatMap((c) => c.items);
  const fd = new FormData();
  fd.append('replace', '1');
  fd.append('files', new Blob([await png()], { type: 'image/png' }), 'menu2.png');
  const r2 = await fetch(base + '/api/menu', { method: 'POST', headers: { cookie }, body: fd });
  assert.equal(r2.status, 202);
  const second = await waitDone(cookie, (await r2.json()).job.id);
  assert.equal(second.store.id, storeId, 'same store, so the same QR and link');
  assert.equal((await call('/api/me', { cookie })).body.store.id, storeId);
  const newItems = second.store.categories.flatMap((c) => c.items);
  // the same dishes are on the new upload, so they keep their ids (and with them labels, pictures and counts)
  assert.deepEqual(newItems.map((i) => i.id), oldItems.map((i) => i.id));
  assert.equal(new Set(newItems.map((i) => i.id)).size, newItems.length, 'no id is used twice');
  // the old menu is kept as a backup in the database
  require('../lib/db').flush(); // saving is delayed by a moment
  const dbText = require('fs').readFileSync(require('path').join(config.dataDir, 'db.json'), 'utf8');
  assert.ok(dbText.includes('"history"'));
  // without the replace flag a second upload would make a different store
  const up3 = await upload(cookie, [{ name: 'menu3.png', type: 'image/png', data: await png() }]);
  const third = await waitDone(cookie, up3.body.job.id);
  assert.notEqual(third.store.id, storeId);
});

test('flow: a bill is turned into a menu with a note, and a page with nothing usable is stopped politely (the AI decides)', async () => {
  const cookie = await login('9000000026');
  const sE = { ...config.extract }, sO = { ...config.ocr }; const real = global.fetch;
  config.extract.provider = 'claude'; config.extract.apiKey = 'k'; config.ocr.provider = 'google'; config.ocr.apiKey = 'k';
  let answer = { handling: 'process_from_bill', left_out: ['bill_totals_tax_and_payment'], store_name: 'Rare Bill Cafe', categories: [{ name: 'Items', items: [{ title: 'Paneer Tikka', price: '220' }] }] };
  global.fetch = async (url, opts) => {
    if (String(url).startsWith(base)) return real(url, opts);
    return { ok: true, status: 200, json: async () => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', name: 'save_menu', input: answer }] }) };
  };
  const send = async (text) => { const fd = new FormData(); fd.append('text', text); return real(base + '/api/menu', { method: 'POST', headers: { cookie }, body: fd }); };
  try {
    // nothing usable: a polite message, nothing created
    answer = { handling: 'nothing_usable', nothing_usable_reason: 'identity_or_bank_document', categories: [] };
    const first = await send('Government of India\nSample Person\nDOB 01/01/1990');
    assert.equal(first.status, 202);
    const stopped = await waitDone(cookie, (await first.json()).job.id);
    assert.equal(stopped.job.step, 'error');
    assert.match(stopped.job.error, /personal or bank document/);
    assert.equal((await call('/api/me', { cookie })).body.store, null, 'nothing was created');
    // a bill: made into a menu, with a note on the check list
    answer = { handling: 'process_from_bill', left_out: ['bill_totals_tax_and_payment'], store_name: 'Rare Bill Cafe', categories: [{ name: 'Items', items: [{ title: 'Paneer Tikka', price: '220' }] }] };
    const second = await send('TAX INVOICE\nBill No 4471\nPaneer Tikka 220\nSubtotal 220\nGrand Total 231\nCashier Ravi');
    const made = await waitDone(cookie, (await second.json()).job.id);
    assert.equal(made.job.step, 'done');
    assert.equal(made.store.name, 'Rare Bill Cafe');
    assert.ok(made.store.review.notes.some((n) => /looked like a bill/.test(n)));
  } finally { global.fetch = real; Object.assign(config.extract, sE); Object.assign(config.ocr, sO); }
});
