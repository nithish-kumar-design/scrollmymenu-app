'use strict';
// The safeguards that stop a wrong decision from costing the owner their menu.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const sharp = require('sharp');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'smm-robust-'));
const config = require('../lib/config');
const ocr = require('../lib/ocr');
const extract = require('../lib/extract');
const { verify } = require('../lib/verify');
const Layout = require('../public/layout');

const tool = (input, stop) => ({ ok: true, status: 200, json: async () => ({ stop_reason: stop || 'tool_use', content: [{ type: 'tool_use', name: 'save_menu', input }] }) });
const withReal = async (fn) => {
  const sE = { ...config.extract }, sO = { ...config.ocr }, real = global.fetch;
  config.extract.provider = 'claude'; config.extract.apiKey = 'k'; config.ocr.provider = 'google'; config.ocr.apiKey = 'k';
  try { await fn(); } finally { global.fetch = real; Object.assign(config.extract, sE); Object.assign(config.ocr, sO); }
};
const photo = () => sharp({ create: { width: 60, height: 60, channels: 3, background: '#fff' } }).png().toBuffer();
const vision = (text, words) => ({ ok: true, status: 200, json: async () => ({ responses: [{ fullTextAnnotation: { text, pages: words ? [{ blocks: [{ paragraphs: [{ words }] }] }] : [] } }] }) });
const W = (t, x0, y0) => ({ symbols: [...t].map((c) => ({ text: c })), boundingBox: { vertices: [{ x: x0, y: y0 }, { x: x0 + t.length * 8, y: y0 }, { x: x0 + t.length * 8, y: y0 + 12 }, { x: x0, y: y0 + 12 }] } });

test('verify: finds lost prices and lines, removes invented prices, flags invented names', () => {
  const src = 'STARTERS\nPaneer Tikka | 220\nVeg Spring Roll 180/-\nChilli Gobi 150\nHalf 100 Full 180\nSMOKY LAMB SEEKH KEBAB';
  const menu = { name: '', categories: [{ name: 'Starters', items: [
    { title: 'Paneer Tikka', price: '₹220', subtext: '' },
    { title: 'Veg Spring Roll', price: '₹180', subtext: '' },
    { title: 'Pizza Margherita', price: '₹999', subtext: '' } ] }] };
  const v = verify(src, menu);
  assert.ok(v.missed.includes('Chilli Gobi 150'), 'a lost item is reported');
  assert.ok(v.missed.some((l) => /SMOKY LAMB/.test(l)), 'a lost line without a price is reported');
  assert.equal(menu.categories[0].items[2].price, '', 'a price that is not in the source is removed');
  assert.ok(v.doubtful.some((d) => d.title === 'Pizza Margherita'));
  assert.ok(v.coverage < 0.9);
});

test('verify: a complete menu passes cleanly, and equal prices are counted per item', () => {
  const src = 'Soups\nTomato Soup 100\nCorn Soup 100\nSweet Corn 100';
  const menu = { name: '', categories: [{ name: 'Soups', items: [{ title: 'Tomato Soup', price: '₹100' }, { title: 'Corn Soup', price: '₹100' }] }] };
  const v = verify(src, menu);
  assert.ok(v.missed.includes('Sweet Corn 100'), 'three prices of 100 but only two items: one line is reported');
  const full = { name: '', categories: [{ name: 'Soups', items: [{ title: 'Tomato Soup', price: '100' }, { title: 'Corn Soup', price: '100' }, { title: 'Sweet Corn', price: '100' }] }] };
  const v2 = verify(src, full);
  assert.equal(v2.missed.length, 0); assert.equal(v2.coverage, 1);
});

test('verify works for other scripts and currencies', () => {
  const src = 'ஆரம்பம்\nஇட்லி ₹40\nदाल मखनी 1,299.50\n宫保鸡丁 28元';
  const menu = { name: '', categories: [{ name: 'ஆரம்பம்', items: [{ title: 'இட்லி', price: '₹40' }, { title: 'दाल मखनी', price: '₹1,299.50' }, { title: '宫保鸡丁', price: '28' }] }] };
  const v = verify(src, menu);
  assert.equal(v.doubtful.length, 0, JSON.stringify(v));
  assert.equal(v.missed.length, 0, JSON.stringify(v));
});

test('layout: two views of a page; wide gaps become " | "', () => {
  const w = (t, x0, y) => ({ x0, x1: x0 + t.length * 8, y0: y, y1: y + 12, t });
  const rows = Layout.rowsText([w('Paneer', 10, 100), w('Tikka', 60, 100), w('220', 400, 100), w('Veg', 10, 130), w('Roll', 45, 130), w('180', 400, 130)]);
  assert.equal(rows, 'Paneer Tikka | 220\nVeg Roll | 180');
});

test('photo reading keeps both views from the text reader\'s word positions', async () => {
  await withReal(async () => {
    global.fetch = async () => vision('Paneer Tikka\n220', [W('Paneer', 10, 100), W('Tikka', 60, 100), W('220', 400, 100)]);
    const r = await ocr.readFiles([{ mime: 'image/png', buffer: await photo(), name: 'a.png' }]);
    assert.match(r.flow, /Paneer Tikka/);
    assert.match(r.rows, /Paneer Tikka \| 220/);
  });
});

test('one unreadable photo does not lose the others; it is reported', async () => {
  await withReal(async () => {
    let n = 0;
    global.fetch = async () => (++n === 2 ? vision('', null) : vision('Masala Dosa 90\nIdli 40', null));
    const r = await ocr.readFiles([{ mime: 'image/png', buffer: await photo(), name: 'a.png' }, { mime: 'image/png', buffer: await photo(), name: 'b.png' }]);
    assert.match(r.flow, /Masala Dosa/);
    assert.equal(r.warnings.length, 1);
    assert.equal(r.warnings[0].code, 'no_text');
  });
});

test('a short outage of the text reader is retried; a long one gives a retryable message', async () => {
  await withReal(async () => {
    let n = 0;
    global.fetch = async () => (++n < 3 ? { ok: false, status: 503, json: async () => ({}) } : vision('Tea 20 coffee 30', null));
    const r = await ocr.readFiles([{ mime: 'image/png', buffer: await photo(), name: 'a.png' }]);
    assert.equal(n, 3);
    assert.match(r.flow, /Tea 20/);
  });
});

test('AI answer cut short is redone in smaller parts, so no item is lost', async () => {
  await withReal(async () => {
    const nm = (i) => 'Dish ' + String.fromCharCode(97 + (i % 26)) + String.fromCharCode(97 + Math.floor(i / 26)) + 'x';
    const lines = Array.from({ length: 60 }, (_, i) => `${nm(i)} ${100 + i}`);
    const text = lines.join('\n');
    let calls = 0;
    global.fetch = async (url, opts) => {
      calls += 1;
      const sent = JSON.parse(opts.body).messages[0].content[0].text;
      const got = (sent.match(/Dish [a-z]{2}x \d+/g) || []);
      const items = got.map((l) => { const m = /(Dish [a-z]{2}x) (\d+)/.exec(l); return { title: m[1], price: m[2] }; });
      // pretend the reply is too long for a request holding more than 20 dishes
      return got.length > 20 ? tool({ categories: [{ name: 'Mains', items: items.slice(0, 10) }] }, 'max_tokens') : tool({ categories: [{ name: 'Mains', items }] });
    };
    const reps = { flow: text, rows: '', warnings: [] };
    const r = await extract.organiseReps(reps);
    const titles = r.categories.flatMap((c) => c.items.map((i) => i.title));
    assert.equal(titles.length, 60, 'all 60 dishes survived: ' + titles.length);
    assert.ok(calls > 1);
    assert.equal(r.review.missed.length, 0);
  });
});

test('if the first reading order loses items, the second view is tried and the better one kept', async () => {
  await withReal(async () => {
    const flow = 'Left column\nPaneer Tikka\nVeg Roll\n220\n180';           // prices detached from their names
    const rows = 'Paneer Tikka | 220\nVeg Roll | 180';
    global.fetch = async (url, opts) => {
      const sent = JSON.parse(opts.body).messages[0].content[0].text;
      return sent.includes('Paneer Tikka | 220')
        ? tool({ categories: [{ name: 'Menu', items: [{ title: 'Paneer Tikka', price: '220' }, { title: 'Veg Roll', price: '180' }] }] })
        : tool({ categories: [{ name: 'Menu', items: [{ title: 'Paneer Tikka', price: '' }, { title: 'Veg Roll', price: '' }] }] });
    };
    const r = await extract.organiseReps({ flow, rows, warnings: [] });
    assert.deepEqual(r.categories[0].items.map((i) => i.price), ['220', '180']);
  });
});

test('lost lines reach the owner as a check list, and nothing invented gets through', async () => {
  await withReal(async () => {
    global.fetch = async () => tool({ categories: [{ name: 'Menu', items: [{ title: 'Paneer Tikka', price: '220' }, { title: 'Golden Pizza', price: '777' }] }] });
    const r = await extract.organiseReps({ flow: 'Menu\nPaneer Tikka 220\nChilli Gobi 150', rows: '', warnings: [{ name: 'b.png', message: 'No readable text was found in this photo.' }] });
    assert.ok(r.review.missed.includes('Chilli Gobi 150'));
    assert.ok(r.review.doubtful.some((d) => d.title === 'Golden Pizza'));
    assert.equal(r.categories[0].items.find((i) => i.title === 'Golden Pizza').price, '');
    assert.ok(r.review.notes.some((n) => /b\.png/.test(n)));
  });
});

test('more items than one menu holds are reported, not silently cut', async () => {
  const saved = config.limits.maxItems; config.limits.maxItems = 3;
  try {
    const m = extract.normalize({ categories: [{ name: 'A', items: Array.from({ length: 5 }, (_, i) => ({ title: 'Item ' + i, price: '1' })) }] });
    assert.equal(m.categories[0].items.length, 3);
    assert.equal(m.overflow, 2);
  } finally { config.limits.maxItems = saved; }
});

test('a garbled PDF text layer is treated like a scan, not trusted', async () => {
  const bad = '\uFFFD\uE001\uE002 '.repeat(60) + 'Menu';
  assert.equal(ocr.garbled(bad), true);
  await assert.rejects(() => ocr.readFiles([{ mime: 'text/plain', text: bad, name: 'menu.pdf', buffer: Buffer.alloc(0) }]), (e) => e.code === 'scanned_pdf');
});

test('the database: an unreadable file is set aside, never overwritten as if empty, and the backup is used', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'smm-db-'));
  fs.writeFileSync(path.join(dir, 'db.json'), '{ this is not json');
  fs.writeFileSync(path.join(dir, 'db.json.bak'), JSON.stringify({ owners: { o1: { id: 'o1', phone: '+911' } }, stores: { s1: { id: 's1', ownerId: 'o1', categories: [] } } }));
  const { execFileSync } = require('child_process');
  const out = execFileSync(process.execPath, ['-e', "const db=require('./lib/db'); db.flush(); console.log(JSON.stringify([!!db.owner('o1'), !!db.store('s1')]))"], { cwd: path.join(__dirname, '..'), env: { ...process.env, DATA_DIR: dir } }).toString().trim();
  assert.equal(out, '[true,true]');
  assert.ok(fs.readdirSync(dir).some((f) => f.startsWith('db.json.corrupt-')), 'the bad file was kept for inspection');
});

test('verify catches the kinds of slips seen on a real menu: wrong price digit, wrong words, cut-off descriptions', () => {
  const src = [
    'APPETIZER', 'CHICKEN GYOZA | 475', 'Japanese Pan-Fried Dumplings, Served with Spicy Sauce',
    'CREAMED SMOKED SALMON | 825', 'Mini Buns, Cream Cheese, Smoked Salmon, Pesto Sauce and Balsamic Olive Oil',
    'BOCCONCINI BRUSCHETTA | 525', 'Toasted Baguette, Cream Cheese, Basil Pesto, Bocconcini and Cherry Tomatoes',
    'CREAM CHEESE KABAB | 425', 'Beetroot Seekh Kebab, Cream Cheese, Chatpata Pomegranate Chaas',
    'LAMB ROGU | 700', 'Lamb Mince in a rich Tomato and Rosemary Sauce'
  ].join('\n');
  const menu = { name: '', categories: [{ name: 'Appetizer', items: [
    { title: 'Chicken Gyoza', price: '175', subtext: 'Japanese Pan-Fried Dumplings with Spicy Sauce' },
    { title: 'Creamed Smoked Salmon', price: '825', subtext: 'Mini Buns, Cream Cheese, Smoked Salmon, Pesto, Bolsomia Olive Oil' },
    { title: 'Bocconcini Bruschetta', price: '525', subtext: 'Baguette, Cream Cheese, Basil P..., Bocconcini' },
    { title: 'Cream Cheese Kabab', price: '425', subtext: 'Beetroot Scone Kabab, Cream Cheese, Chatpata Pomegranate Cheese' },
    { title: 'Lamb Rogu', price: '700', subtext: 'Lamb Mince in a rich Tomato and Rosemary Sauce' } ] }] };
  const v = verify(src, menu);
  const by = (t) => v.doubtful.find((d) => d.title === t);
  assert.equal(menu.categories[0].items[0].price, '', 'the wrong price (175 for 475) is removed');
  assert.match(by('Chicken Gyoza').reason, /price was not found/);
  assert.ok(v.missed.some((l) => /475/.test(l)), 'and the real price 475 is reported as missing');
  assert.match(by('Creamed Smoked Salmon').reason, /bolsomia/);
  assert.match(by('Bocconcini Bruschetta').reason, /cut short/);
  assert.match(by('Cream Cheese Kabab').reason, /scone/);
  assert.equal(by('Lamb Rogu'), undefined, 'an item copied exactly (even with an odd spelling) is not flagged');
});

test('a one-letter difference in a word is let through, so harmless corrections do not flood the check list', () => {
  const v = verify('Smoke Salmon Spaghetti 895', { name: '', categories: [{ name: 'Mains', items: [{ title: 'Smoked Salmon Spaghetti', price: '895', subtext: '' }] }] });
  assert.equal(v.doubtful.length, 0);
});

test('the model is locked to Claude Haiku 5.5: no setting can change it, and every request names it', async () => {
  const { execFileSync } = require('child_process');
  const out = execFileSync(process.execPath, ['-e', "console.log(require('./lib/config').extract.model)"], { cwd: path.join(__dirname, '..'), env: { ...process.env, EXTRACT_MODEL: 'claude-sonnet-5-5', ANTHROPIC_MODEL: 'claude-opus-5-5' } }).toString().trim();
  assert.equal(out, 'claude-haiku-5-5', 'an environment variable cannot change it');
  await withReal(async () => {
    let sent = null;
    global.fetch = async (url, opts) => { sent = JSON.parse(opts.body); return tool({ categories: [{ name: 'A', items: [{ title: 'Dosa', price: '90' }] }] }); };
    await extract.organiseReps({ flow: 'A\nDosa 90', rows: '', warnings: [] });
    assert.equal(sent.model, 'claude-haiku-5-5');
    assert.equal(sent.output_config.effort, 'medium');
    assert.deepEqual(sent.tool_choice, { type: 'tool', name: 'save_menu' });
    // even if something in the program tampered with the setting, no request is sent
    const saved = config.extract.model; config.extract.model = 'claude-sonnet-5-5'; sent = null;
    try { await assert.rejects(() => extract.organiseReps({ flow: 'A\nDosa 90', rows: '', warnings: [] }), /Only claude-haiku-5-5/); assert.equal(sent, null, 'nothing was sent'); } finally { config.extract.model = saved; }
  });
});

test('production safety: it refuses to start with demo login or a non-https address', () => {
  const { execFileSync } = require('child_process');
  const start = (env) => { try { execFileSync(process.execPath, ['-e', "require('./lib/config')"], { cwd: path.join(__dirname, '..'), env: { PATH: process.env.PATH, ...env }, stdio: 'pipe' }); return 'started'; } catch (e) { return 'refused'; } };
  assert.equal(start({ NODE_ENV: 'production', SESSION_SECRET: 'x', BASE_URL: 'https://a.com' }), 'refused', 'demo SMS would show login codes on screen');
  assert.equal(start({ NODE_ENV: 'production', SESSION_SECRET: 'x', BASE_URL: 'http://a.com', TWILIO_ACCOUNT_SID: 's' }), 'refused', 'http address');
  assert.equal(start({ NODE_ENV: 'production', SESSION_SECRET: 'x', BASE_URL: 'https://a.com', TWILIO_ACCOUNT_SID: 's' }), 'started');
});

test('a section heading is never used as the business name; a missing name is flagged for the owner', async () => {
  assert.equal(extract.normalize({ store_name: 'PUFF PIZZA', categories: [{ name: 'Puff Pizza', items: [{ title: 'Goat Cheese', price: '450' }] }] }).name, '', 'the first heading was mistaken for the store name');
  assert.equal(extract.normalize({ store_name: 'Pangeo', categories: [{ name: 'Puff Pizza', items: [{ title: 'Goat Cheese', price: '450' }] }] }).name, 'Pangeo');
  await withReal(async () => {
    global.fetch = async () => tool({ store_name: 'DESSERT', categories: [{ name: 'Dessert', items: [{ title: 'Black Gold', price: '600' }] }] });
    const r = await extract.organiseReps({ flow: 'DESSERT\nBlack Gold 600', rows: '', warnings: [] });
    assert.equal(r.name, '');
    assert.ok(r.review.notes.some((n) => /business name/.test(n)));
  });
});

test('prices are paired from the row view when the model separates them from their names', () => {
  const rows = 'APPETIZER\nCHICKEN GYOZA | 475\nCREAMED SMOKED SALMON | 825\nMARGHERITA | Small 199 Medium 299 Large 399\nTEA | Rs 20';
  const menu = { name: '', categories: [{ name: 'Appetizer', items: [
    { title: 'Chicken Gyoza', price: '', subtext: '' },
    { title: 'Creamed Smoked Salmon', price: '475 / 825', subtext: '' },
    { title: 'Margherita', price: 'Small 199 / Medium 299 / Large 399', subtext: '' },
    { title: 'Tea', price: 'Rs 20', subtext: '' } ] }] };
  const n = extract.repairPricesFromRows(menu, rows);
  const p = menu.categories[0].items.map((i) => i.price);
  assert.equal(n, 2);
  assert.deepEqual([p[0], p[1], p[3]], ['475', '825', 'Rs 20']);
  assert.equal(p[2], 'Small 199 / Medium 299 / Large 399', 'a list of sizes is never overwritten');
  assert.equal(extract.repairPricesFromRows({ categories: [{ name: 'A', items: [{ title: 'Dosa', price: '90' }] }] }, 'Dosa | 90'), 0, 'nothing to repair when it already agrees');
  assert.equal(extract.repairPricesFromRows(menu, ''), 0);
});

test('check list: size words and filler words are not reported as lost lines', () => {
  const v = verify('PIZZAS\nMargherita\nSmall 199 Medium 299 Large 399\nJalebi 40 per plate', { name: '', categories: [{ name: 'Pizzas', items: [{ title: 'Margherita', price: 'Small 199 / Medium 299 / Large 399', subtext: '' }, { title: 'Jalebi', price: '40', subtext: '' }] }] });
  assert.deepEqual(v.missed, []);
});

// ---- context, raw lists, and the 150-item limit
const itemsInput = (n) => ({ is_menu: true, store_name: 'Big Menu', categories: [{ name: 'All', items: Array.from({ length: n }, (_, i) => ({ title: 'Dish ' + String.fromCharCode(97 + (i % 26)) + String.fromCharCode(97 + Math.floor(i / 26) % 26) + 'q', price: String(10 + i) })) }] });

test('Haiku is told where the text came from, with markers and name hints kept out of the menu text', async () => {
  await withReal(async () => {
    let sent = null;
    let visionCalls = 0;
    global.fetch = async (url, opts) => { if (String(url).includes('vision.googleapis')) { const t = ++visionCalls === 1 ? 'OAK & IVY FURNITURE\nSofa 12000\nVisit www.oakandivy.in @oakandivy' : 'Bed 20000\nDining Table 15000'; return { ok: true, status: 200, json: async () => ({ responses: [{ fullTextAnnotation: { text: t, pages: [] } }] }) }; } sent = JSON.parse(opts.body); return tool({ is_menu: true, store_name: 'Oak & Ivy', categories: [{ name: 'Sofas', items: [{ title: 'Sofa', price: '12000' }] }, { name: 'Beds', items: [{ title: 'Bed', price: '20000' }] }, { name: 'Tables', items: [{ title: 'Dining Table', price: '15000' }] }] }); };
    const p = await photo();
    const r = await extract.extractMenu([{ mime: 'image/png', buffer: p, name: 'a.png' }, { mime: 'image/png', buffer: p, name: 'b.png' }]);
    const msg = sent.messages[0].content[0].text;
    assert.match(msg, /Source: this text was read by a machine from 2 photos of one menu, in order\./);
    assert.match(msg, /--- photo 2 of 2 ---/);
    assert.match(msg, /Contact hints[^\n]*www\.oakandivy\.in[^\n]*@oakandivy/);
    const menuPart = msg.split('<menu_text>')[1].split('</menu_text>')[0];
    assert.ok(!/oakandivy/.test(menuPart), 'the website is a hint only, not menu text');
    assert.match(menuPart, /--- photo 1 of 2 ---/);
    assert.equal(r.name, 'Oak & Ivy');
    assert.equal(r.review.missed.length, 0, 'marker lines are not reported as lost lines: ' + JSON.stringify(r.review));
  });
});

test('the instructions ask the model to categorise a raw list itself and to find the name of any kind of business', () => {
  assert.match(extract.SYSTEM, /YOU decide the categories/);
  assert.match(extract.SYSTEM, /furniture or clothing shop/);
  assert.match(extract.SYSTEM, /Never skip, merge or rename sections/);
  assert.match(extract.SYSTEM, /clear, short category names[^.]*3 to 10 categories/);
});

test('limit: a menu with up to the maximum number of items is created; one more is refused with the number found', async () => {
  const saved = config.limits.maxItems; config.limits.maxItems = 150;
  try {
    await withReal(async () => {
      global.fetch = async () => tool(itemsInput(150));
      const ok150 = await extract.organiseReps({ flow: 'x', rows: '', warnings: [] });
      assert.equal(ok150.categories[0].items.length, 150);
      global.fetch = async () => tool(itemsInput(151));
      await assert.rejects(() => extract.organiseReps({ flow: 'x', rows: '', warnings: [] }), (e) => e.code === 'too_many_items' && /about 151 items/.test(e.message) && /up to 150 items/.test(e.message) && /split it into parts/.test(e.message));
    });
  } finally { config.limits.maxItems = saved; }
});

test('limit: an absurdly long list is turned away before the AI is called, so it costs nothing', async () => {
  await withReal(async () => {
    const lines = Array.from({ length: 1200 }, (_, i) => 'Item ' + (i + 1) + ' Rs ' + (10 + i)).join('\n');
    let aiCalls = 0;
    global.fetch = async (url) => { if (String(url).includes('vision.googleapis')) return { ok: true, status: 200, json: async () => ({ responses: [{ fullTextAnnotation: { text: lines, pages: [] } }] }) }; aiCalls++; return tool(itemsInput(5)); };
    const p = await photo();
    await assert.rejects(() => extract.extractMenu([{ mime: 'image/png', buffer: p, name: 'a.png' }]), (e) => (e.code === 'too_many_items' || e.code === 'too_big') && /split it into parts/.test(e.message));
    assert.equal(aiCalls, 0);
  });
});

test('limit: the editor refuses more than the maximum number of items too', () => {
  const { cleanMenu } = require('../lib/menu');
  const body = { categories: [{ name: 'A', items: Array.from({ length: 151 }, (_, i) => ({ id: 'n' + i, title: 'T' + i })) }] };
  const r = cleanMenu(body, { name: 'x', categories: [] }, 150);
  assert.equal(r.error.error, 'too_many');
  assert.match(r.error.message, /up to 150 items/);
});

test('a heading that ends in a single digit is not mistaken for a price', () => {
  const { priceNumbers } = require('../lib/verify');
  assert.deepEqual(priceNumbers('SECTION 1'), []);
  assert.deepEqual(priceNumbers('Combo 2'), []);
  assert.deepEqual(priceNumbers('Tea ₹5'), ['5']);
  assert.deepEqual(priceNumbers('5'), ['5']);
  assert.deepEqual(priceNumbers('Dosa 90'), ['90']);
});

test('a number inside a dish name ("Chicken 65") is not reported as a lost price', () => {
  const v = verify('STARTERS\nChicken 65 280\nGobi 65 220', { name: '', categories: [{ name: 'Starters', items: [{ title: 'Chicken 65', price: '280', subtext: '' }, { title: 'Gobi 65', price: '220', subtext: '' }] }] });
  assert.deepEqual(v.missed, []);
});
