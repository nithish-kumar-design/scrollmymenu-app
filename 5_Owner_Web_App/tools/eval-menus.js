'use strict';
// Runs the test menus through the REAL model (needs ANTHROPIC_API_KEY) and scores the answers against the known correct ones.
//   node --env-file=.env tools/eval-menus.js          (add --runs 2 to run each menu twice and see how steady the answers are)
const extract = require('../lib/extract');
const { tidyText } = require('../lib/textprep');
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].toLowerCase() : '';
const cases = require('./eval-cases').filter((c) => (!c.big || process.argv.includes('--big')) && (!only || c.name.toLowerCase().includes(only)));
const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
const digits = (s) => (String(s || '').replace(/,/g, '').match(/\d+(?:\.\d+)?/g) || []).join(' ');
const runs = Math.max(1, +(process.argv[process.argv.indexOf('--runs') + 1]) || 1);

async function once(c) {
  // the same steps as the real pipeline: clean, mask clear ID / bank numbers, then the AI decides
  const reps = extract.prepare({ flow: tidyText(c.flow), rows: c.rows ? tidyText(c.rows) : '', hints: c.hints || [], source: c.source || { kind: 'photos', count: 1 }, warnings: [] }, c.raw || c.flow);
  const menu = await extract.organiseReps(reps);
  const got = menu.categories.flatMap((cat) => cat.items.map((i) => ({ ...i, category: cat.name })));
  const sc = { items: 0, found: 0, price: 0, sub: 0, subN: 0, cat: 0, extra: 0, notes: [] };
  c.expect.categories.forEach((ec) => ec.items.forEach((ei) => {
    sc.items++;
    const g = got.find((x) => norm(x.title) === norm(ei.title)) || got.find((x) => norm(x.title).includes(norm(ei.title)) || norm(ei.title).includes(norm(x.title)));
    if (!g) { sc.notes.push('MISSING item: ' + ei.title); return; }
    sc.found++;
    if (digits(g.price) === digits(ei.price)) sc.price++; else sc.notes.push(`PRICE ${ei.title}: expected "${ei.price}" got "${g.price}"`);
    if (ei.subtext !== undefined) { sc.subN++; if (norm(g.subtext) === norm(ei.subtext)) sc.sub++; else sc.notes.push(`SUBTEXT ${ei.title}: expected "${ei.subtext}" got "${g.subtext}"`); }
    const names = ec.names || [ec.name];
    if (names.includes('*') || names.some((n) => norm(n) === norm(g.category))) sc.cat++; else sc.notes.push(`CATEGORY ${ei.title}: expected ${names.join('/')} got "${g.category}"`);
  }));
  const expectedCount = sc.items;
  sc.extra = Math.max(0, got.length - (c.expect.maxItems || expectedCount));
  if (sc.extra) sc.notes.push('EXTRA items: ' + got.filter((x) => !c.expect.categories.some((ec) => ec.items.some((ei) => norm(x.title).includes(norm(ei.title)) || norm(ei.title).includes(norm(x.title))))).map((x) => x.title).join(', '));
  if (c.expect.store && norm(menu.name) !== norm(c.expect.store)) sc.notes.push(`STORE expected "${c.expect.store}" got "${menu.name}"`);
  if (c.expect.storeLike && !c.expect.storeLike.every((w) => norm(menu.name).includes(w))) sc.notes.push(`STORE expected a name with ${c.expect.storeLike.join(' + ')}, got "${menu.name}"`);
  if (c.expect.categoryCount) { const n = menu.categories.length; if (n < c.expect.categoryCount[0] || n > c.expect.categoryCount[1]) sc.notes.push(`CATEGORY COUNT ${n} is outside ${c.expect.categoryCount.join('-')}`); else sc.notes.push('(' + n + ' categories made: ' + menu.categories.map((x) => x.name + ' ' + x.items.length).join(', ') + ')'); }
  if (c.expect.handlingOneOf && !c.expect.handlingOneOf.includes(menu.handling)) sc.notes.push(`HANDLING expected ${c.expect.handlingOneOf.join('/')} got "${menu.handling}"`);
  if (c.expect.mustNotContain) { const all = JSON.stringify(menu.categories) + menu.name; c.expect.mustNotContain.forEach((w) => { if (all.toLowerCase().includes(w.toLowerCase())) sc.notes.push(`LEAK: "${w}" is in the menu`); }); }
  if (c.expect.notesMatch && !(menu.review.notes || []).some((n) => c.expect.notesMatch.test(n))) sc.notes.push('NOTE missing: ' + c.expect.notesMatch + ' in ' + JSON.stringify(menu.review.notes));
  if (menu.handling && menu.handling !== 'process') sc.notes.push(`(AI decided: ${menu.handling}; left out: ${(menu.leftOut || []).join(', ') || 'nothing listed'}; owner note: ${(menu.review.notes || []).join(' | ')})`);
  sc.review = menu.review && (menu.review.missed.length + menu.review.doubtful.length);
  if (process.argv.includes('--verbose') && sc.review) sc.notes.push('CHECK-LIST: ' + JSON.stringify({ missed: menu.review.missed, doubtful: menu.review.doubtful }));
  if (menu.repaired) sc.notes.push('(' + menu.repaired + ' price(s) repaired from the row view)');
  return sc;
}

(async () => {
  const total = { items: 0, found: 0, price: 0, sub: 0, subN: 0, cat: 0, extra: 0 };
  for (const c of cases) {
    for (let r = 0; r < runs; r++) {
      let sc;
      try { sc = await once(c); } catch (e) { if (c.expectError && e.code === c.expectError) { console.log(`✓ ${c.name}: stopped as expected (${e.code}): ${e.message}`); continue; } console.log(`✗ ${c.name}: ERROR ${e.code || ''} ${e.message}`); continue; }
      if (c.expectError) { console.log(`✗ ${c.name}: was NOT refused`); continue; }
      ['items', 'found', 'price', 'sub', 'subN', 'cat', 'extra'].forEach((k) => { total[k] += sc[k]; });
      const perfect = sc.found === sc.items && sc.price === sc.items && sc.sub === sc.subN && sc.cat === sc.items && !sc.extra && !sc.notes.some((n) => /^(STORE|CATEGORY COUNT|HANDLING|LEAK|NOTE missing)/.test(n));
      console.log(`${perfect ? '✓' : '✗'} ${c.name}${runs > 1 ? ' (run ' + (r + 1) + ')' : ''}: items ${sc.found}/${sc.items}, prices ${sc.price}/${sc.items}, descriptions ${sc.sub}/${sc.subN}, categories ${sc.cat}/${sc.items}, extra ${sc.extra}, check-list ${sc.review}`);
      sc.notes.forEach((n) => console.log('     ' + n));
    }
  }
  const pc = (a, b) => (b ? Math.round((a / b) * 1000) / 10 + '%' : 'n/a');
  console.log(`\nTOTAL  items found ${pc(total.found, total.items)} | prices right ${pc(total.price, total.items)} | descriptions exact ${pc(total.sub, total.subN)} | in the right category ${pc(total.cat, total.items)} | invented/extra items ${total.extra}`);
})();
