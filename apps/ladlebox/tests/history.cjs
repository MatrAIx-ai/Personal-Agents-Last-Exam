#!/usr/bin/env node
'use strict';
// History loading (plan, delivery checks): each household's history, cut at three
// dates, loads, is actionable and rejects a clock earlier than its data. Also checks
// that the committed fixtures are exactly what the generator writes.
//   node apps/ladlebox/tests/history.cjs        (households run side by side)
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {Worker, isMainThread, workerData, parentPort} = require('node:worker_threads');
const DATES = ['2025-09-15T09:00:00-07:00', '2026-06-15T09:00:00-07:00', '2026-11-20T09:00:00-08:00'];
if (isMainThread) {
  // Dish photos: every picture a recipe names exists, is credited and freely licensed, and no two recipes share one.
  const root = path.join(__dirname, '..'), photos = JSON.parse(fs.readFileSync(path.join(root, 'data/photos.json'), 'utf8'));
  const recipes = require('../scripts/build-catalog.cjs').buildCatalog().recipes, files = fs.readdirSync(path.join(root, 'public/photos')).sort();
  assert.deepEqual(files, Object.values(photos).map(p => p.file).sort(), 'public/photos and data/photos.json list the same files');
  assert.equal(new Set(Object.values(photos).map(p => p.source)).size, files.length, 'no photo is used twice');
  for (const [id, p] of Object.entries(photos)) {
    assert.ok(p.title && p.author && /^(CC0 1\.0|Public domain)$/.test(p.license) && p.source.startsWith('https://commons.wikimedia.org/'), `${id} is credited`);
    assert.equal(recipes.find(r => r.recipe_id === id)?.image, '/photos/' + p.file, `${id} is a recipe and shows its photo`);
  }
  console.log(`✔ photos: ${files.length} of ${recipes.length} recipes have one, each credited and used once`);
  // Cooking steps: full directions, written for each recipe.
  for (const r of recipes) assert.ok(r.steps.length >= 5 && r.steps.join(' ').length >= 400, `${r.title} has at least five steps with enough detail to follow`);
  assert.equal(new Set(recipes.map(r => r.steps.join())).size, recipes.length, 'no two recipes share their steps');
  console.log(`✔ steps: all ${recipes.length} recipes have at least five, written for that recipe`);
  Promise.all(['hh1', 'hh2', 'hh3'].map(h => new Promise((ok, no) => { const w = new Worker(__filename, {workerData: h}); w.once('message', ok); w.once('error', no); })))
    .then(all => { const lines = all.flat(); console.log(lines.map(l => '✔ ' + l).join('\n')); console.log(`PASS: ${lines.length + 2} history, photo and recipe checks.`); })
    .catch(e => { console.error(e.message); process.exitCode = 1; });
} else {
  const {generate} = require('../scripts/generate.cjs'), {buildCatalog} = require('../scripts/build-catalog.cjs'), {open, plugin} = require('./harness.cjs');
  const hh = workerData, catalog = buildCatalog(), out = [];
  const fixture = fs.readFileSync(path.join(__dirname, `../fixtures/lb-${hh}.json`), 'utf8');
  assert.equal(JSON.stringify(generate({catalog, household: hh, until: '2026-11-18T09:00:00-08:00'}).data) + '\n', fixture, `lb-${hh}.json differs from the generator's output`);
  out.push(`${hh}: the committed fixture is the generator's output`);
  for (const until of DATES) {
    const {data, binding} = generate({catalog, household: hh, until});
    const h = open({seed: data, clock: until, binding});
    const box = h.ok('boxes.list').boxes.find(b => b.status === 'open' && Date.parse(b.cutoff_at) > Date.parse(until));
    assert.ok(box, `${hh} at ${until} has an open box`);
    assert.equal(h.ok('box.skip', {box_id: box.box_id}).status, 'committed');
    assert.throws(() => plugin.validateSeed({virtual_now: '2025-02-01T00:00:00-08:00', binding, policy: {}, app_id: 'ladlebox'}, data), e => e.code === 'invalid_seed');
    out.push(`${hh} at ${until.slice(0, 10)}: loads, a box can be skipped, an earlier clock is rejected`);
  }
  parentPort.postMessage(out);
}
