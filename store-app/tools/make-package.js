// Builds the upload package for a tagged release, so UAT and production get exactly the same files.
//   node tools/make-package.js v1.2      (writes ../_deploy/scrollmymenu-v1.2.zip)
// Only what is committed under that tag goes in: never keys, store data or uncommitted edits.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { zipSync } = require('fflate');

const tag = process.argv[2];
if (!/^v\d+(\.\d+)*$/.test(tag || '')) throw new Error('Give a release tag, for example: node tools/make-package.js v1.2');
const root = path.join(__dirname, '..', '..');
const git = (...args) => execFileSync('git', args, { cwd: root, maxBuffer: 64 * 1024 * 1024 });

// not needed to run the app on a server
const SKIP = /^(test|demo|tools)\/|^build-static\.js$|\.bat$|^\.gitignore$/;
const files = {};
for (const full of git('ls-tree', '-r', '--name-only', `refs/tags/${tag}`, 'store-app').toString().split('\n').filter(Boolean)) {
  const name = full.slice('store-app/'.length);
  if (SKIP.test(name)) continue;
  let data = git('show', `refs/tags/${tag}:${full}`);
  if (name === 'package.json') {
    const p = JSON.parse(data.toString());
    delete p.scripts['build:static']; // the host would take it for a build step
    data = Buffer.from(JSON.stringify(p, null, 2) + '\n');
  }
  files[name] = new Uint8Array(data);
}
const out = path.join(root, '_deploy', `scrollmymenu-${tag}.zip`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, zipSync(files));
console.log(`${Object.keys(files).length} files -> ${out}`);
