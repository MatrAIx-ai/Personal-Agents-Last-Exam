'use strict';
// Speed report on the package catalog (data/catalog/). Reads only; prints JSON:
//   node tests/perf.cjs [--metro <id>] [--runs 5]
// Without --metro it takes the city with the most clinicians. "first" is a fresh process (nothing loaded, nothing cached), the case
// of the first search in a city; "median" and "max" are the calls after it in one process.
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');
const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : fallback; };
const runs = Number(arg('--runs', 5)), files = path.join(root, 'data', 'catalog');
const ms = fn => { const t = process.hrtime.bigint(); fn(); return +(Number(process.hrtime.bigint() - t) / 1e6).toFixed(1); };

if (process.argv.includes('--one')) {   // child: one call in a fresh process
  const plugin = require('../plugin.cjs'), {name, args, ctx, seed} = JSON.parse(fs.readFileSync(0, 'utf8'));
  process.stdout.write(String(ms(() => plugin.handleTool(ctx, seed, name, args))));
  return;
}

const plugin = require('../plugin.cjs');
const {compile} = require('./schema-validator.cjs');
const {metros} = JSON.parse(fs.readFileSync(path.join(files, 'index.json'), 'utf8'));
const sizes = metros.map(m => ({metro: m.id, file: path.join(files, m.id + '.json')})).map(m => ({metro: m.metro, bytes: fs.statSync(m.file).size, providers: JSON.parse(fs.readFileSync(m.file, 'utf8')).providers.length}))
  .sort((a, b) => b.providers - a.providers);
const metro = arg('--metro', sizes[0].metro), seed = require('../fixtures/minimal.json'), text = JSON.stringify(seed);
const ctx = {app_id: 'visitwise', role: 'agent', virtual_now: require('../fixtures/clock.json').initial_time, binding: require('../fixtures/binding.json')};
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
const median = xs => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const days = {date_from: '2026-12-21', date_to: '2027-01-03'};
const {result: first} = plugin.handleTool(ctx, JSON.parse(text), 'visitwise.search', {metro}), provider = first.results[0].provider.id;
const calls = [
  ['search, whole city, 14 days', 'search', {metro, ...days}],
  ['search, whole city, default 7 days', 'search', {metro}],
  ['search, whole city, 14 days, with later openings', 'search', {metro, ...days, include_later: true}],
  ['search, pediatricians + Aetna PPO, 14 days', 'search', {metro, specialty_id: 'pediatricians', plan_id: 'aetna-ppo', ...days}],
  ['one clinician', 'providers.get', {provider_id: provider}],
  ['one clinician, 14 days of times', 'providers.availability', {provider_id: provider, ...days}],
  ['every city (reads all files)', 'locations.list', {}],
];
const timings = calls.map(([label, tool, args]) => {
  const name = 'visitwise.' + tool, fresh = Number(execFileSync(process.execPath, [__filename, '--one'], {input: JSON.stringify({name, args, ctx, seed})}));
  const times = Array.from({length: runs}, () => { const data = JSON.parse(text); return ms(() => plugin.handleTool(ctx, data, name, args)); });
  return {call: label, first_ms: fresh, median_ms: median(times), max_ms: Math.max(...times)};
});
// What Core adds on each call: the seed schema and validateSeed, on the account's own data.
const each = fn => median(Array.from({length: runs}, () => ms(fn)));
console.log(JSON.stringify({node: process.version, metro, providers: sizes.find(m => m.metro === metro).providers, runs, seed_bytes: text.length,
  seed_schema_ms: each(() => seedValid(seed)), validate_seed_ms: each(() => plugin.validateSeed(ctx, seed)), timings, cities: sizes}, null, 2));
