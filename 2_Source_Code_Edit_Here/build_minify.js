// Step 2: _work/standalone.html -> ../3_Latest_Build_Ready_To_Publish/ (minified page + photos + static files, ready to publish).
const fs = require('fs');
const path = require('path');
const { minify } = require('terser');
const CleanCSS = require('clean-css');
const SRC = path.join(__dirname, '_work/standalone.html');
const DIST = path.join(__dirname, '..', '3_Latest_Build_Ready_To_Publish');
const OUT = path.join(DIST, 'index.html');

(async () => {
  let h = fs.readFileSync(SRC, 'utf8');
  const kill = fs.readFileSync(path.join(__dirname, 'kill_sw.js'), 'utf8');
  const icon = fs.readFileSync(path.join(__dirname, 'favicon.txt'), 'utf8').trim();

  // head: real title and icon
  const t = '<title>ScrollMyMenu – local diner preview</title><meta name="theme-color" content="#0F0E0C">';
  if (!h.includes(t)) throw new Error('head anchor missing');
  h = h.replace(t, '<title>ScrollMyMenu</title><meta name="theme-color" content="#0F0E0C"><link rel="icon" href="' + icon + '">');

  // CSS and scripts, minified
  const css = [];
  h = h.replace(/<style>([\s\S]*?)<\/style>/g, (_, c) => { css.push(c); return '@@CSS@@'; });
  const mergedCss = new CleanCSS({ level: 2 }).minify(css.join('\n'));
  if (mergedCss.errors.length) throw new Error(mergedCss.errors.join());
  h = h.replace('@@CSS@@', '<style>' + mergedCss.styles + '</style>').replace(/@@CSS@@/g, '');

  const scripts = [];
  h = h.replace(/<script>([\s\S]*?)<\/script>/g, (_, c) => { scripts.push(c); return '@@JS' + (scripts.length - 1) + '@@'; });
  for (let i = 0; i < scripts.length; i++) {
    const r = await minify(scripts[i], { compress: { passes: 2 }, mangle: true, format: { comments: false } });
    if (r.error) throw r.error;
    h = h.replace('@@JS' + i + '@@', '<script>' + r.code.replace(/<\/script>/gi, '<\\/script>') + '</script>');
  }
  const k = await minify(kill, { compress: true, mangle: true });
  h = h.replace('</head>', '<script>' + k.code + '</script></head>');
  h = h.replace(/>\s*\n\s*</g, '><').replace(/\n+/g, '\n');

  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(path.join(DIST, 'img'), { recursive: true });
  fs.writeFileSync(OUT, h);
  const used = new Set((h.match(/img\/([a-z0-9]+)\.jpg/g) || []).map((x) => x.slice(4)));
  used.forEach((f) => fs.copyFileSync(path.join(__dirname, 'photos', f), path.join(DIST, 'img', f)));
  ['flutter_service_worker.js', '.nojekyll', 'README.md'].forEach((f) => fs.copyFileSync(path.join(__dirname, 'static', f), path.join(DIST, f)));
  const info = ['ScrollMyMenu diner menu build', 'Built: ' + new Date().toISOString().slice(0, 10), 'Files: index.html + img/ (' + used.size + ' photos)', 'Publish: copy these files to the GitHub Pages repo (4_Website_Repo_GitHub_Pages) and push.', ''];
  fs.writeFileSync(path.join(DIST, 'BUILD-INFO.txt'), info.join('\n'));
  console.log('wrote', OUT, h.length, 'bytes (from', fs.statSync(SRC).size + ')');
})().catch((e) => { console.error(e); process.exit(1); });
