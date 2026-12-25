// Makes the 15-second vertical promo video from screens of the real app.
//   node --experimental-websocket promo/make-promo.js
// It starts its own copy of the store app with the sample menu in a temporary folder, takes the screens in Edge,
// draws the animation and records it. Your own menus are not touched.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const soundtrack = require('./sound');

const ROOT = path.join(__dirname, '..');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 3230, DEBUG = 9333, BASE = `http://localhost:${PORT}`;
const SAMPLE_LINK = 'https://nithish-kumar-design.github.io/hellomenu/'; // what the QR in the video opens
const PHONE = '+919000000555'; // exists only in the temporary copy
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'smm-promo-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function seed() {
  const src = path.join(ROOT, 'customer-menu');
  const html = fs.readFileSync(path.join(src, 'Main.dc.html'), 'utf8');
  const mark = 'window.CRAVELY_STORE) || ';
  let i = html.indexOf(mark) + mark.length, depth = 0, str = false;
  const start = i;
  for (; i < html.length; i += 1) {
    const c = html[i];
    if (str) { if (c === '\\') i += 1; else if (c === '"') str = false; } else if (c === '"') str = true; else if (c === '{') depth += 1; else if (c === '}' && !--depth) break;
  }
  const sample = JSON.parse(html.slice(start, i + 1));
  const photos = new Map(fs.readFileSync(path.join(src, 'menu_photos_map/blobs.txt'), 'utf8').split('\n').filter((l) => l.trim()).map((l) => l.trim().split(/\s+/).reverse()));
  const data = path.join(work, 'data'), media = path.join(data, 'media', 'promo001');
  fs.mkdirSync(media, { recursive: true });
  let n = 0;
  const categories = sample.categories.map((c) => ({ name: c.name, items: c.items.map((it) => {
    const id = 'p' + String(++n).padStart(3, '0');
    const file = photos.get(String(it.image || '').split('/_blob/')[1]);
    if (file) fs.copyFileSync(path.join(src, 'photos', file + '.jpg'), path.join(media, id + '.jpg'));
    const out = { id, title: it.title, price: it.price || '', subtext: it.subtext || '', image: file ? `/media/promo001/${id}.jpg` : '', color: it.color || '' };
    if (it.title === 'Paneer Tikka') Object.assign(out, { type: 'Veg', label: 'Bestseller' });
    return out;
  }) }));
  const now = Date.now();
  fs.writeFileSync(path.join(data, 'db.json'), JSON.stringify({ owners: { o1: { id: 'o1', phone: PHONE, createdAt: now, uploads: [] } }, pending: {},
    stores: { promo001: { id: 'promo001', ownerId: 'o1', name: sample.name, createdAt: now, updatedAt: now, plan: 'paid', categories, shop: { offers: [{ text: 'Free dessert with any main course today', until: '' }] } } } }));
  return { data, categories };
}

async function connect() {
  let target;
  for (let t = 0; t < 60 && !target; t += 1) {
    await sleep(250);
    try { target = (await (await fetch(`http://127.0.0.1:${DEBUG}/json/list`)).json()).find((x) => x.type === 'page'); } catch (e) { /* not up yet */ }
  }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); const w = waiting.get(d.id); if (w) { waiting.delete(d.id); d.error ? w[1](new Error(d.error.message)) : w[0](d.result); } };
  const send = (method, params) => new Promise((r, j) => { waiting.set(++id, [r, j]); ws.send(JSON.stringify({ id, method, params: params || {} })); });
  const run = async (code) => { const r = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description); return r.result.value; };
  return { send, run, close: () => ws.close() };
}

// runs inside the page: draws one moment of the video on the canvas
function player(shots, signUrl, soundtrack) {
  const W = 1080, H = 1920, Y = '#FFD24A', BG = '#0F0E0C';
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  document.body.innerHTML = ''; document.body.appendChild(canvas);
  const g = canvas.getContext('2d');
  const img = (src) => new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = src; });
  const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const S = {};
  const round = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const text = (t, y, size, color, weight) => { g.fillStyle = color; g.font = `${weight || 800} ${size}px 'Bricolage Grotesque','DM Sans',system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, W / 2, y); };
  const caption = (lines, local) => { g.globalAlpha = ease(local / 0.25); lines.forEach((l, n) => text(l, 128 + n * 76 - (lines.length - 1) * 38, lines.length > 1 ? 62 : 70, '#fff')); g.globalAlpha = 1; };

  // a crowded printed menu, drawn (no real shop's menu)
  function paper(x, y, w, angle) {
    const h = w * 1.34;
    g.save(); g.translate(x, y); g.rotate(angle);
    g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 60; g.fillStyle = '#efe6d2'; round(-w / 2, -h / 2, w, h, 14); g.fill(); g.shadowBlur = 0;
    g.fillStyle = '#3a3023'; g.textAlign = 'center'; g.font = `800 ${w * 0.075}px Georgia,serif`; g.fillText('MENU', 0, -h / 2 + w * 0.09);
    const names = ['Paneer Tikka', 'Chicken 65', 'Veg Manchurian', 'Sweet Corn Soup', 'Masala Dosa', 'Dal Makhani', 'Butter Naan', 'Jeera Rice', 'Hakka Noodles', 'Cold Coffee', 'Gulab Jamun', 'Veg Thali', 'French Fries', 'Greek Salad'];
    g.font = `500 ${w * 0.024}px Georgia,serif`;
    for (let col = 0; col < 2; col += 1) for (let r = 0; r < 36; r += 1) {
      const px = -w / 2 + w * 0.06 + col * w * 0.47, py = -h / 2 + w * 0.17 + r * w * 0.032;
      g.textAlign = 'left'; g.fillText(names[(r * 3 + col * 5) % names.length], px, py);
      g.textAlign = 'right'; g.fillText(String(40 + ((r * 37 + col * 53) % 30) * 10), px + w * 0.41, py);
    }
    g.restore();
  }
  const PW = 744, PH = Math.round(PW * 844 / 390), PX = (W - PW) / 2, PY = 236;
  function phone(draw, alpha) {
    g.save(); g.globalAlpha = alpha === undefined ? 1 : alpha;
    g.fillStyle = '#24221e'; round(PX - 14, PY - 14, PW + 28, PH + 28, 70); g.fill();
    round(PX, PY, PW, PH, 58); g.clip();
    g.fillStyle = BG; g.fillRect(PX, PY, PW, PH);
    draw();
    g.restore();
  }
  const screen = (name, dx, dy) => g.drawImage(S[name], PX + (dx || 0), PY + (dy || 0), PW, PH);
  function finger(x, y, a) {
    if (a <= 0) return;
    g.save(); g.globalAlpha = a; g.fillStyle = 'rgba(255,255,255,.55)'; g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 44, 0, 7); g.fill(); g.stroke(); g.restore();
  }
  const qr = (x, y, size) => { g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 50; g.drawImage(S.sign, x - size / 2, y - size / 2, size, size); g.restore(); };
  // one swipe: from screen a to screen b, moving by (mx, my) screens
  const swipe = (a, b, t, mx, my) => { const k = ease(t); screen(a, mx * PW * k, my * PH * k); screen(b, mx * PW * (k - 1), my * PH * (k - 1)); };
  const dragging = (t, x0, y0, x1, y1) => { const k = ease(t); finger(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, t > -0.25 && t < 1.15 ? 0.95 : 0); };

  function frame(t) {
    g.globalAlpha = 1; g.fillStyle = BG; g.fillRect(0, 0, W, H);
    if (t < 3) {
      paper(W / 2, 1060, 900 + t * 45, -0.05 + t * 0.008);
      caption(['Still using this?'], t);
    } else if (t < 5) {
      const l = t - 3;
      qr(W / 2, 980, 640 + ease(l / 1.2) * 110);
      g.strokeStyle = Y; g.lineWidth = 14; g.lineCap = 'round';
      const s = 500 - ease(l / 1.2) * 45, c = 90;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { g.beginPath(); g.moveTo(W / 2 + a * s, 980 + b * (s - c)); g.lineTo(W / 2 + a * s, 980 + b * s); g.lineTo(W / 2 + a * (s - c), 980 + b * s); g.stroke(); });
      caption(['Just scan.'], l);
    } else if (t < 9) {
      const l = t - 5;
      phone(() => {
        if (l < 1) screen('item1'); else if (l < 1.6) swipe('item1', 'item2', (l - 1) / 0.6, 0, -1);
        else if (l < 2.2) screen('item2'); else if (l < 2.8) swipe('item2', 'item3', (l - 2.2) / 0.6, 0, -1);
        else if (l < 3.3) screen('item3'); else swipe('item3', 'soup', (l - 3.3) / 0.6, -1, 0);
      });
      dragging((l - 1) / 0.55, 540, 1350, 540, 850); dragging((l - 2.2) / 0.55, 540, 1350, 540, 850); dragging((l - 3.3) / 0.55, 780, 1100, 300, 1100);
      caption(['Swipe like a reel'], l);
    } else if (t < 11.6) {
      const l = t - 9;
      phone(() => { if (l < 0.8) screen('store'); else if (l < 1.7) screen('storeNew'); else swipe('storeNew', 'itemNew', (l - 1.7) / 0.35, -1, 0); });
      if (l < 1) finger(PX + PW * 0.9, PY + PH * (S.priceY), Math.min(1, l * 4));
      if (l > 1.95) { g.strokeStyle = Y; g.lineWidth = 8; g.globalAlpha = ease((l - 1.95) / 0.25); round(PX + 14, PY + PH * 0.933 - 40, 172, 80, 22); g.stroke(); g.globalAlpha = 1; }
      caption(['Change prices', 'in seconds'], l);
    } else if (t < 13) {
      const l = t - 11.6, k = ease((l - 0.45) / 0.5);
      phone(() => screen('item1'), k);
      if (k < 1) { g.globalAlpha = 1 - k; paper(W / 2, 1060, 760 - k * 320, -0.04); g.globalAlpha = 1; }
      if (l > 0.3 && l < 0.55) { g.fillStyle = `rgba(255,255,255,${0.5 * (1 - Math.abs(l - 0.42) / 0.13)})`; g.fillRect(0, 230, W, H - 230); }
      caption(['Start with a photo', 'of your menu'], l);
    } else {
      const l = t - 13;
      g.globalAlpha = ease(l / 0.3);
      if (S.logo) g.drawImage(S.logo, W / 2 - 300, 190, 600, 600 * S.logo.height / S.logo.width);
      qr(W / 2, 940, 700);
      text('Try it for your store', 1450, 76, '#fff');
      text('Scan to see a sample menu', 1555, 46, Y, 700);
      g.globalAlpha = 1;
    }
  }

  return (async () => {
    for (const k of Object.keys(shots.images)) S[k] = await img(shots.images[k]);
    S.priceY = shots.priceY;
    const svgImg = async (svg, w, h) => img('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace(/<svg /, `<svg width="${w}" height="${h}" `).replace(/(<svg [^>]*?)\s(width|height)="[^"]*"(?=[^>]*\s\2=)/g, '$1')));
    S.sign = await img('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(signUrl.sign));
    S.logo = await img(signUrl.logo).catch(() => null);
    await document.fonts.ready;
    window.frame = frame;
    window.sheet = (times) => { const c = document.createElement('canvas'); c.width = 270 * times.length; c.height = 480; const x = c.getContext('2d'); times.forEach((t, n) => { frame(t); x.drawImage(canvas, n * 270, 0, 270, 480); }); return c.toDataURL('image/jpeg', 0.85); };
    window.record = async () => { const music = await soundtrack(); const live = new AudioContext({ sampleRate: 48000 }); await live.resume(); return new Promise((resolve) => {
      const type = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
      const stream = canvas.captureStream(30);
      const speaker = live.createMediaStreamDestination();
      const source = live.createBufferSource(); source.buffer = music; source.connect(speaker);
      stream.addTrack(speaker.stream.getAudioTracks()[0]);
      const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 9e6, audioBitsPerSecond: 192000 });
      const parts = [];
      rec.ondataavailable = (e) => parts.push(e.data);
      rec.onstop = () => { const f = new FileReader(); f.onload = () => resolve({ type, data: f.result.split(',')[1] }); f.readAsDataURL(new Blob(parts)); };
      frame(0); rec.start(); source.start();
      const t0 = performance.now();
      const tick = () => { const t = (performance.now() - t0) / 1000; frame(Math.min(t, 14.999)); if (t < 15.1) requestAnimationFrame(tick); else rec.stop(); };
      requestAnimationFrame(tick);
    }); };
    return true;
  })();
}

(async () => {
  const { data, categories } = seed();
  const app = spawn(process.execPath, ['server.js'], { cwd: path.join(ROOT, 'store-app'), env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, PORT: String(PORT), DATA_DIR: data, BASE_URL: BASE }, stdio: 'ignore' });
  const edge = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${DEBUG}`, `--user-data-dir=${path.join(work, 'edge')}`, '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank'], { stdio: 'ignore' });
  let page;
  try {
    for (let t = 0; t < 60; t += 1) { try { if ((await fetch(BASE + '/healthz')).ok) break; } catch (e) { /* starting */ } await sleep(250); }
    page = await connect();
    await page.send('Page.enable');
    await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    const go = async (url, ms) => { await page.send('Page.navigate', { url }); await sleep(ms || 2500); };
    const images = {};
    const shot = async (name) => { images[name] = 'data:image/jpeg;base64,' + (await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 })).data; };
    const menu = async (name, item) => { await go(`${BASE}/m/promo001?preview=1&item=${item.id}`, 3500); await shot(name); };
    const starters = categories[0].items;
    await menu('item1', starters[0]); await menu('item2', starters[1]); await menu('item3', starters[3].image ? starters[3] : starters[4]); await menu('soup', categories[1].items[0]);
    await go(BASE + '/');
    await page.run(`(async()=>{const h={'content-type':'application/json'};const q=await (await fetch('/api/auth/request',{method:'POST',headers:h,body:JSON.stringify({phone:'${PHONE}'})})).json();await fetch('/api/auth/verify',{method:'POST',headers:h,body:JSON.stringify({phone:'${PHONE}',code:q.demoCode})});return 1})()`);
    await go(BASE + '/');
    await shot('store');
    const priceY = await page.run(`(()=>{const r=document.querySelector('.st-price').getBoundingClientRect();return (r.top+r.height/2)/innerHeight})()`);
    await page.run(`(async()=>{document.querySelector('.st-price').click();const i=document.querySelector('.st-priceinput');i.value='\\u20b9280';i.dispatchEvent(new Event('input',{bubbles:true}));i.blur();await new Promise(r=>setTimeout(r,1500));return 1})()`);
    await shot('storeNew');
    await menu('itemNew', starters[0]);
    await go(BASE + '/');
    const signs = await page.run(`({sign: SMSign.svgFor('${SAMPLE_LINK}'), logo: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(SMSign.logoSvg().replace('<svg ', '<svg width="600" height="' + Math.round(600 / (SMSign.logoSvg().match(/viewBox="0 0 ([\\d.]+) ([\\d.]+)"/) ? RegExp.$1 / RegExp.$2 : 4)) + '" '))})`);
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1080, height: 1920, deviceScaleFactor: 1, mobile: false });
    await page.run(`(${player.toString()})(${JSON.stringify({ images, priceY })}, ${JSON.stringify(signs)}, ${soundtrack.toString()})`);
    const sheet = await page.run('window.sheet([1.5,4.2,6.3,8.6,9.5,11.3,12.0,14.5])');
    fs.writeFileSync(path.join(__dirname, 'frames.jpg'), Buffer.from(sheet.split(',')[1], 'base64'));
    const video = await page.run('window.record()');
    const out = path.join(__dirname, 'scrollmymenu-15s.' + (video.type.includes('mp4') ? 'mp4' : 'webm'));
    fs.writeFileSync(out, Buffer.from(video.data, 'base64'));
    const check = await page.run(`new Promise(r=>{const v=document.createElement('video');v.onloadedmetadata=()=>{v.currentTime=1e6};v.onseeked=()=>r({seconds:v.duration,w:v.videoWidth,h:v.videoHeight});v.onerror=()=>r('unplayable');v.src='data:${video.type.split(';')[0]};base64,${video.data}'})`);
    const heard = await page.run(`(async()=>{const a=await new AudioContext().decodeAudioData(Uint8Array.from(atob('${video.data}'),c=>c.charCodeAt(0)).buffer);const d=a.getChannelData(0);const part=(x,y)=>{let p=0,s=0;const i=Math.floor(x*a.sampleRate),j=Math.min(d.length,Math.floor(y*a.sampleRate));for(let k=i;k<j;k++){p=Math.max(p,Math.abs(d[k]));s+=d[k]*d[k]}return [+p.toFixed(2),+Math.sqrt(s/(j-i)).toFixed(3)]};const onset=(from,level)=>{for(let k=Math.floor(from*a.sampleRate);k<d.length;k++)if(Math.abs(d[k])>level)return +(k/a.sampleRate).toFixed(3);return null};return {firstSound:onset(0,0.005),scanBeepAt:onset(3.05,0.13),priceChimeAt:onset(9.74,0.15),seconds:+a.duration.toFixed(2),channels:a.numberOfChannels,peakAndLevel:{start:part(0,3),swipe:part(5,9),end:part(13,14.5),last:part(14.9,15)}}})()`);
    console.log('sound', JSON.stringify(heard));
    console.log(out, Math.round(fs.statSync(out).size / 1024) + ' KB', video.type, JSON.stringify(check));
  } finally {
    if (page) { try { await page.send('Browser.close'); } catch (e) { /* closing */ } page.close(); }
    edge.kill(); app.kill();
    await sleep(800);
    try { fs.rmSync(work, { recursive: true, force: true }); } catch (e) { /* Edge may hold a file briefly */ }
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
