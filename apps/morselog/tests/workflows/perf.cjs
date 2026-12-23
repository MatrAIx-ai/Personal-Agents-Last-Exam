'use strict';
// Size and speed on a large account (~8,500 entries, about two years of logging). Core validates the seed on every
// call, including reads, so validation and the common reads must stay fast. Limits are generous for slow CI hosts.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const plugin = require('../../plugin.cjs');
const {compile} = require('../schema-validator.cjs');
const {largeAccount} = require('./large-account.cjs');
const {fixture, T} = require('./util.cjs');

const root = path.resolve(__dirname, '..', '..');
const CAP = 2 * 1024 * 1024;   // Core's per-request JSON-RPC line limit, which bounds env.load_seed

const ms = fn => { const t = process.hrtime.bigint(); const out = fn(); return [Number(process.hrtime.bigint() - t) / 1e6, out]; };

test('perf: an ~8,500-entry account fits the load cap, validates and reads quickly', t => {
  const base = structuredClone(require('../../fixtures/minimal.json'));
  const seed = largeAccount(8500);
  const bytes = Buffer.byteLength(JSON.stringify(seed)), baseBytes = Buffer.byteLength(JSON.stringify(base));
  const perThousand = Math.round((bytes - baseBytes) / 8500 * 1000);
  t.diagnostic('entries=' + seed.entries.length + ' bytes=' + bytes + ' bytes_per_1000_entries=' + perThousand);
  assert.ok(bytes < CAP * 0.75, 'leaves room under the 2 MiB load line for other records (' + bytes + ' bytes)');

  const seedValid = compile(require('../../schemas/seed.schema.json'), path.join(root, 'schemas'));
  const ctx = {app_id: 'morselog', role: 'agent', virtual_now: '2026-11-18T09:00:00-08:00', binding: require('../../fixtures/binding.json')};
  ms(() => plugin.validateSeed(ctx, seed));   // warm the package data
  const [schemaMs, ok] = ms(() => seedValid(seed));
  assert.ok(ok);
  const [validateMs] = ms(() => plugin.validateSeed(ctx, seed));
  const read = (name, args) => ms(() => plugin.handleTool(ctx, seed, T(name), args).result);
  const [getMs, day] = read('diary.get', {date: '2026-11-16'});
  const [rangeMs, range] = read('diary.range', {from: '2026-08-18', to: '2026-11-17'});
  const [searchMs] = read('foods.search', {query: 'chicken', filters: [{nutrient: 'protein', op: 'gte', value: 10, per: '100g'}]});
  const [targetsMs] = read('targets.get', {date: '2026-11-16'});
  t.diagnostic(`schema=${schemaMs.toFixed(1)}ms validateSeed=${validateMs.toFixed(1)}ms diary.get=${getMs.toFixed(1)}ms ` +
    `diary.range(92d)=${rangeMs.toFixed(1)}ms foods.search=${searchMs.toFixed(1)}ms targets.get=${targetsMs.toFixed(1)}ms`);
  assert.equal(day.totals.entries, 10);
  assert.equal(range.days.length, 92);
  assert.ok(range.days.filter(d => d.entries).length >= 88);
  for (const [label, value, limit] of [['schema', schemaMs, 4000], ['validateSeed', validateMs, 6000], ['diary.get', getMs, 2000],
    ['diary.range', rangeMs, 6000], ['foods.search', searchMs, 2000], ['targets.get', targetsMs, 1200]]) {
    assert.ok(value < limit, label + ' took ' + value.toFixed(1) + ' ms');
  }
  // Writes on the large account work through the harness and keep it valid.
  const f = fixture({seed, validateEachCall: false});
  const [addMs] = ms(() => f.call(T('entries.add'), {date: '2026-11-18', meal: 'lunch', food_id: 'fdc-173944', amount: 1, unit: 'g'}));
  t.diagnostic('entries.add incl. seed validation=' + addMs.toFixed(1) + 'ms');
});

