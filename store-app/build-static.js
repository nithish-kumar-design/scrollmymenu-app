'use strict';
// Builds dist-static/: a browser-only demo of the owner portal that can be hosted on GitHub Pages (no server).
// Run: node build-static.js
const fs = require('fs');
const path = require('path');
const root = __dirname;
const out = path.join(root, 'dist-static');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const put = (name, data) => fs.writeFileSync(path.join(out, name), data);
const copy = (from, to) => fs.copyFileSync(path.join(root, from), path.join(out, to));
const must = (s, a, b) => { if (!s.includes(a)) throw new Error('build anchor missing: ' + a.slice(0, 60)); return s.replace(a, () => b); };

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

const ICON = '<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 64 64\'%3E%3Crect width=\'64\' height=\'64\' rx=\'14\' fill=\'%230F0E0C\'/%3E%3Cpath d=\'M22 14h20v38l-10-8-10 8z\' fill=\'%23FFD24A\'/%3E%3C/svg%3E">';

// 1. the portal
let index = read('public/index.html');
index = must(index, '<title>ScrollMyMenu: your menu as a reel, in one minute</title>', '<title>ScrollMyMenu: your menu as a reel, in one minute</title>' + ICON);
// the tabbed owner app needs the server, so the demo leaves it out
for (const tag of ['<link rel="stylesheet" href="studio.css">', '<script src="studio.js"></script>']) index = must(index, tag, '');
index = must(index, '<script src="app.js"></script>', ['static-config.js', 'fflate.js', 'demo-shared.js', 'menu-logic.js', 'mock-api.js', 'app.js'].map((f) => `<script src="${f}"></script>`).join('\n'));
put('index.html', index);
copy('public/app.css', 'app.css');
copy('public/app.js', 'app.js');
copy('demo/static-config.js', 'static-config.js');
copy('demo/demo-shared.js', 'demo-shared.js');
copy('demo/mock-api.js', 'mock-api.js');
copy('node_modules/fflate/umd/index.js', 'fflate.js');
['qrcode', 'sign', 'icons', 'brands', 'phone', 'layout', 'files', 'keyboard', 'saver', 'editor'].forEach((n) => copy(`public/${n}.js`, `${n}.js`));
copy('lib/menu.js', 'menu-logic.js');

// 2. the menu page the QR code opens: the finished menu page, filled from the link instead of from a server
const boot = "try{var h=location.hash.slice(1);if(h){window.CRAVELY_STORE=SMDemo.unpackStore(h);document.addEventListener('DOMContentLoaded',function(){document.title=window.CRAVELY_STORE.name;});}}catch(e){}";
let menu = read('public/diner-template.html');
menu = must(menu, '<head>', '<head><script src="fflate.js"></script><script src="demo-shared.js"></script><script>' + boot + '</script>');
menu = must(menu, '<title>ScrollMyMenu</title>', '<title>Menu</title>');
put('menu.html', menu);

put('.nojekyll', '');
put('README.md', `# ScrollMyMenu: portal demo

A clickable, browser-only demo of the store-owner portal: log in with a mobile number, upload a menu, get a reel-style menu page and a QR code.

**It is a demo.** There is no server behind it: the login code is shown on screen, the menu is a sample café menu (your file is not read), and the photos are drawn illustrations. Everything stays in your browser. The real app reads your menu with AI, makes real photos and keeps your menu on a server.
`);
console.log('dist-static built:', fs.readdirSync(out).join(', '));
