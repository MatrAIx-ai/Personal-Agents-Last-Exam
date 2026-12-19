'use strict';
// The slow checks of the evaluation data: they run the whole history again, about twenty seconds
// a time, so they are kept out of `npm test`. Run with `npm run test:evaluation`.
//   - a fresh build gives the committed files, byte for byte, and --check says the same;
//   - the same history stopped half way gives seeds that are valid, hold nothing later than the
//     stop, and are the first part of what was delivered.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {compile} = require('./schema-validator.cjs');
const plugin = require('../plugin.cjs');
const S = require('../dev/evaluation-seed.cjs');
const G = require('../dev/generate-evaluation.cjs');

const pkg = path.resolve(__dirname, '..');
const APP = require('../app.json').app_id;
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(pkg, 'schemas'));

test('evaluation: the committed files are exactly what the generator builds, and --check is clean', () => {
  const {files, seeds, bindings} = G.build();
  const names = Object.keys(files).sort();
  assert.equal(names.length, 20);
  for (const name of names) assert.equal(fs.readFileSync(path.join(S.DIR, name), 'utf8'), files[name], `${name} differs from the generator's output`);
  assert.deepEqual(G.strays(files), [], 'no file in editions/, accounts/ or bindings/ that the generator does not write');
  // What the assembler gives from the delivered files is the seed the generator held in memory.
  for (const key of S.names()) assert.deepEqual([S.seedOf(key), S.bindingOf(key)], [seeds[key], bindings[key]], key);
  const run = spawnSync(process.execPath, [path.join(pkg, 'dev', 'generate-evaluation.cjs'), '--check'], {cwd: pkg, encoding: 'utf8'});
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stderr, '');
  assert.match(run.stdout, /^checked 20 files: 6 editions, 2400 papers, \d+ sessions, 5 accounts, \d+ dated records on \d+ distinct dates \(2025-01-01 to 2026-12-\d\d\), 24 of 24 months\n$/);
});

test('evaluation: the history stopped at a time gives valid seeds that hold nothing later and are the first part of the delivered ones', () => {
  // 20 November 2026: Hearthside 2026 is three weeks ahead, its last revision and its review run have not happened.
  const at = '2026-11-20T15:00:00Z', stop = Date.parse(at);
  const {seeds, bindings, editionFiles, events} = G.build(stop);
  assert.deepEqual(Object.keys(editionFiles).sort(), S.editionIds(), 'all six editions had opened by then');
  for (const key of S.names()) {
    const seed = seeds[key], full = S.seedOf(key);
    assert.ok(seedValid(seed), `${key}: seed schema`);
    plugin.validateSeed({app_id: APP, role: 'infra', virtual_now: at, binding: bindings[key]}, structuredClone(seed));
    const stamps = JSON.stringify(seed).match(/"(?:at|[a-z_]+_at)":"[^"]+"/g).filter(stamp => !stamp.startsWith('"effective_at"'));
    for (const stamp of stamps) assert.ok(Date.parse(stamp.split('":"')[1].slice(0, -1)) <= stop, `${key}: ${stamp}`);
    // The same history: receipts and notices are the first part of the delivered lists.
    assert.ok(seed.activity.length > 0 && seed.activity.length <= full.activity.length);
    assert.deepEqual(seed.activity, full.activity.slice(0, seed.activity.length), key);
    assert.deepEqual(seed.notices, full.notices.slice(0, seed.notices.length), key);
    assert.deepEqual(seed.papers.map(p => p.id), full.papers.map(p => p.id), key);
  }
  // What had not happened yet is not there.
  const h26 = editionFiles['hearthside-2026'], delivered = S.edition('hearthside-2026');
  assert.ok(h26.revisions.length < delivered.revisions.length && h26.announcements.length < delivered.announcements.length);
  assert.ok(seeds.dara.activity.length < S.seedOf('dara').activity.length);
  assert.deepEqual(seeds.tamsin.activity, S.seedOf('tamsin').activity, 'an account whose editions were over by then has its whole history');
  assert.ok(events.every(row => Date.parse(row.event.at) <= stop));
  // Before an edition opens it is absent, and so is everything about it.
  const early = G.build(Date.parse('2025-06-01T00:00:00Z'));
  assert.deepEqual(Object.keys(early.editionFiles).sort(), ['lemma-2025', 'solstice-2025']);
  assert.deepEqual([early.accountFiles.henrik.edition_ids, early.accountFiles.priyanka.edition_ids], [['lemma-2025'], ['solstice-2025']]);
  assert.deepEqual(early.accountFiles.dara.edition_ids, []);
  assert.deepEqual(early.accountFiles.dara.activity, []);
  for (const key of ['tamsin', 'henrik', 'priyanka', 'marcus']) {
    assert.ok(seedValid(early.seeds[key]), key);
    plugin.validateSeed({app_id: APP, role: 'infra', virtual_now: '2025-06-01T00:00:00+00:00', binding: early.bindings[key]}, structuredClone(early.seeds[key]));
  }
});
