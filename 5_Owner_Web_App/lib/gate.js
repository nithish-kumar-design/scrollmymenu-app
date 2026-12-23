'use strict';
// A private-test passcode (ACCESS_CODE). When it is set, nobody can reach the owner app, its files or its API without entering it first.
// The customer menu pages (/m/..), their photos (/media/..) and the host's health check stay public: those are what the QR codes open.
const crypto = require('crypto');
const express = require('express');
const config = require('./config');

const COOKIE = 'smm_gate';
const token = () => crypto.createHmac('sha256', config.sessionSecret).update('gate:' + config.accessCode).digest('hex');
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const cookieOf = (req) => { const m = new RegExp('(?:^|; )' + COOKIE + '=([a-f0-9]+)').exec(req.headers.cookie || ''); return m ? m[1] : ''; };
const isOpen = (p) => p === '/healthz' || p === '/gate' || p.startsWith('/m/') || p.startsWith('/media/');

const PAGE = (msg) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>ScrollMyMenu: private test</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0f0e0c;color:#fff;font-family:system-ui,Segoe UI,Roboto,sans-serif}
main{width:min(92vw,380px)}h1{font-size:24px;margin:0 0 6px}p{color:#b9b5ac;margin:0 0 18px;line-height:1.5}
input{width:100%;box-sizing:border-box;min-height:52px;border-radius:14px;border:1px solid #3a372f;background:#1b1916;color:#fff;font-size:18px;padding:0 16px}
button{margin-top:12px;width:100%;min-height:52px;border-radius:26px;border:0;background:#ffd24a;color:#111;font-size:17px;font-weight:700;cursor:pointer}
.e{color:#ff8a8a;margin:10px 0 0;min-height:20px}</style></head><body><main>
<h1>ScrollMyMenu</h1><p>This is a private test. Please enter the passcode you were given.</p>
<form method="post" action="/gate"><input name="code" type="password" autocomplete="off" autofocus placeholder="Passcode" aria-label="Passcode"><button type="submit">Continue</button></form>
<p class="e">${msg || ''}</p></main></body></html>`;

module.exports = function gate(app) {
  if (!config.accessCode) return;
  const tries = new Map();
  app.post('/gate', express.urlencoded({ extended: false, limit: '2kb' }), (req, res) => {
    const now = Date.now(), t = (tries.get(req.ip) || []).filter((x) => now - x < 60000);
    if (t.length >= 8) return res.status(429).type('html').send(PAGE('Too many tries. Please wait a minute.'));
    t.push(now); tries.set(req.ip, t);
    if (!same(req.body && req.body.code || '', config.accessCode)) return res.status(401).type('html').send(PAGE('That passcode is not right.'));
    res.set('Set-Cookie', `${COOKIE}=${token()}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${config.secureCookie ? '; Secure' : ''}`);
    res.redirect(303, '/');
  });
  app.use((req, res, next) => {
    if (isOpen(req.path) || same(cookieOf(req), token())) return next();
    res.set('Cache-Control', 'no-store');
    if (req.method === 'GET' && !req.path.startsWith('/api/') && /text\/html|\*\/\*/.test(req.headers.accept || '*/*')) return res.status(401).type('html').send(PAGE(''));
    res.status(401).json({ error: 'gate', message: 'Passcode needed.' });
  });
};
