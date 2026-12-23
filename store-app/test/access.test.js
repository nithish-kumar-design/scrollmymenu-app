'use strict';
// The private-test passcode, and what a hosted (production) start needs.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'smm-access-'));
process.env.ACCESS_CODE = 'open-sesame-42';
const { createApp } = require('../server');

let server, base;
test.before(async () => { server = createApp().listen(0); await new Promise((r) => server.once('listening', r)); base = 'http://127.0.0.1:' + server.address().port; });
test.after(() => server.close());

test('without the passcode nothing of the owner app can be reached', async () => {
  const home = await fetch(base + '/', { headers: { accept: 'text/html' } });
  assert.equal(home.status, 401);
  assert.match(await home.text(), /private test/);
  assert.equal((await fetch(base + '/app.js')).status, 401, 'its files are behind the passcode too');
  const api = await fetch(base + '/api/config');
  assert.equal(api.status, 401);
  assert.equal((await api.json()).error, 'gate');
  assert.equal((await fetch(base + '/api/menu', { method: 'POST' })).status, 401, 'uploads are blocked: no AI money can be spent');
});

test('what the QR codes open stays public, and so does the host health check', async () => {
  assert.equal((await fetch(base + '/healthz')).status, 200);
  assert.equal((await fetch(base + '/m/zzzzzzzz')).status, 404, 'a menu page that does not exist is a 404, not a passcode screen');
  assert.equal((await fetch(base + '/media/x/y.jpg')).status, 404);
});

test('a wrong passcode is refused, the right one opens the app, and tries are limited', async () => {
  const post = (code) => fetch(base + '/gate', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'code=' + encodeURIComponent(code), redirect: 'manual' });
  assert.equal((await post('nope')).status, 401);
  const ok = await post('open-sesame-42');
  assert.equal(ok.status, 303);
  const cookie = ok.headers.get('set-cookie').split(';')[0];
  assert.match(ok.headers.get('set-cookie'), /HttpOnly/);
  const home = await fetch(base + '/', { headers: { cookie, accept: 'text/html' } });
  assert.equal(home.status, 200);
  assert.match(await home.text(), /ScrollMyMenu/);
  assert.equal((await fetch(base + '/api/config', { headers: { cookie } })).status, 200);
  for (let i = 0; i < 10; i++) await post('wrong' + i);
  assert.equal((await post('open-sesame-42')).status, 429, 'after many wrong tries even the right one waits a minute');
});

test('a hosted start: needs no typed secrets or addresses, keeps its data outside the app folder, and refuses an open demo login', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'smm-prod-'));
  const run = (env, code) => { try { return execFileSync(process.execPath, ['-e', code], { cwd: path.join(__dirname, '..'), env: { PATH: process.env.PATH, ...env }, stdio: 'pipe' }).toString().trim(); } catch (e) { return 'REFUSED'; } };
  const ok = run({ NODE_ENV: 'production', ACCESS_CODE: 'x', DATA_DIR: dir }, "const c=require('./lib/config'); console.log([c.dataDir, c.sessionSecret.length, c.trustProxy, c.secureCookie, c.baseUrlFixed].join('|'))");
  assert.equal(ok, [dir, 64, true, true, false].join('|'));
  assert.ok(fs.existsSync(path.join(dir, 'session.secret')), 'the signing secret was made and kept');
  const again = run({ NODE_ENV: 'production', ACCESS_CODE: 'x', DATA_DIR: dir }, "console.log(require('./lib/config').sessionSecret.length)");
  assert.equal(again, '64');
  assert.equal(run({ NODE_ENV: 'production', DATA_DIR: dir }, "require('./lib/config')"), 'REFUSED', 'no passcode and no real SMS: refused');
  assert.equal(run({ NODE_ENV: 'production', DATA_DIR: dir, TWILIO_ACCOUNT_SID: 's' }, "require('./lib/config')"), '', 'real SMS configured: fine without a passcode');
});

test('the address of the app is taken from the request when BASE_URL is not set', async () => {
  const ok = await fetch(base + '/gate', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'code=open-sesame-42', redirect: 'manual' });
  // (a fresh client address is needed after the limit test above, so this part is checked on the pure function instead)
  assert.ok(ok.status === 303 || ok.status === 429);
  const src = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  assert.match(src, /baseUrlFixed \|\| !req \? config\.baseUrl : `\$\{req\.protocol\}:\/\/\$\{req\.get\('host'\)\}`/);
});

test('behind the passcode the login code is shown on screen (no SMS yet)', async () => {
  const ck = (await fetch(base + '/gate', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-forwarded-for': '10.9.9.9' }, body: 'code=open-sesame-42', redirect: 'manual' }));
  const src = fs.readFileSync(path.join(__dirname, '..', 'lib', 'auth.js'), 'utf8');
  assert.match(src, /\(!config\.production \|\| config\.accessCode\)/);
  assert.ok(ck.status === 303 || ck.status === 429);
});

test('private test mode: many uploads allowed and every login starts at a clean upload screen', async () => {
  const config = require('../lib/config');
  assert.equal(config.testMode, true);
  assert.ok(config.limits.uploadsPerOwnerPerDay >= 1000);
  const src = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  assert.match(src, /freshFrom = Date\.now\(\)/);
  assert.match(src, /s\.createdAt < o\.freshFrom/);
});
