// Reads Git and releases.json and writes release-board.html (open it in a browser) and data.json.
//   node release-board/build.js
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const here = __dirname, root = path.join(here, '..');
const git = (...a) => { try { return execFileSync('git', a, { cwd: root, maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch (e) { return ''; } };
const lines = (s) => s.split('\n').filter(Boolean);
git('fetch', '-q', '--tags', 'origin');

const commits = lines(git('log', '--all', '--date-order', '--pretty=%h%x09%p%x09%cI%x09%s')).map((l) => {
  const [hash, parents, date, subject] = l.split('\t');
  const body = git('show', '-s', '--pretty=%b', hash).split('\n').filter((x) => x.trim() && !/^Co-Authored-By/i.test(x));
  const files = lines(git('show', '--numstat', '--format=', '-M', hash)).map((f) => { const [a, d, ...p] = f.split('\t'); return { add: +a || 0, del: +d || 0, path: p.join(' ') }; });
  const areas = {};
  files.forEach((f) => { const k = f.path.replace(/^\{?/, '').split(/[/ ]/)[0] || 'root'; areas[k] = (areas[k] || 0) + 1; });
  return { hash, parents: parents ? parents.split(' ') : [], date, subject, body, count: files.length, add: files.reduce((n, f) => n + f.add, 0), del: files.reduce((n, f) => n + f.del, 0),
    areas, files: files.slice().sort((a, b) => b.add + b.del - a.add - a.del).slice(0, 25) };
});
const refs = (ns) => lines(git('for-each-ref', '--format=%(refname:short)%09%(objectname:short)%09%(*objectname:short)', ns)).map((l) => { const [name, h, deref] = l.split('\t'); return { name, hash: deref || h }; });
const branches = refs('refs/heads').map((b) => {
  const [behind, ahead] = (git('rev-list', '--left-right', '--count', `main...${b.name}`).trim() || '0\t0').split('\t').map(Number);
  return { ...b, ahead, behind };
});
const prs = lines(git('ls-remote', 'origin', 'refs/pull/*/head')).map((l) => { const [hash, ref] = l.split('\t'); return { number: +ref.split('/')[2], hash: hash.slice(0, 7) }; });
const [behind, ahead] = (git('rev-list', '--left-right', '--count', 'origin/main...HEAD').trim() || '0\t0').split(/\s+/).map(Number);
const remote = git('remote', 'get-url', 'origin').trim().replace(/\.git$/, '').replace(/\/\/[^@/]+@/, '//');

const t = spawnSync(process.execPath, ['--test', 'test/'], { cwd: path.join(root, 'store-app'), encoding: 'utf8', timeout: 120000 });
if (t.error) console.log('Tests did not finish within 2 minutes. Run this again. The board will show them as not passed.');
const pick = (k) => +((t.stdout || '').match(new RegExp(`^# ${k} (\\d+)`, 'm')) || [0, 0])[1];
const deploy = path.join(root, '_deploy');
const packages = fs.existsSync(deploy) ? fs.readdirSync(deploy).filter((f) => /^scrollmymenu-v.*\.zip$/.test(f)).map((f) => ({ name: f, kb: Math.round(fs.statSync(path.join(deploy, f)).size / 1024) })) : [];

const data = {
  made: new Date().toISOString(), remote,
  head: git('rev-parse', '--short', 'HEAD').trim(), uncommitted: lines(git('status', '--porcelain')).length, dirty: lines(git('status', '--porcelain')).map((l) => l.slice(3)).slice(0, 40), ahead, behind,
  tests: { pass: pick('pass'), fail: pick('fail') }, packages, commits, branches, tags: refs('refs/tags'), prs,
  ...JSON.parse(fs.readFileSync(path.join(here, 'releases.json'), 'utf8'))
};
fs.writeFileSync(path.join(here, 'data.json'), JSON.stringify(data));
const safe = JSON.stringify(data).replace(/</g, '\\u003c');
fs.writeFileSync(path.join(here, 'release-board.html'), fs.readFileSync(path.join(here, 'template.html'), 'utf8').replace('/*DATA*/null', () => safe));
console.log(`release-board.html: ${commits.length} changes, ${branches.length} branch(es), ${prs.length} pull request(s), tests ${data.tests.pass} passed ${data.tests.fail} failed`);
