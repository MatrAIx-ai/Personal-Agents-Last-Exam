'use strict';
// Speed report on a generated full-size seed. Writes the seed to /tmp (never committed) and prints timings per call:
//   node tests/perf.cjs [--out /tmp/visitwise-backend-perf/large.json] [--runs 5]
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const {compile} = require('./schema-validator.cjs');
const {largeSeed} = require('./workflows/large-seed.cjs');

const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : fallback; };
const out = arg('--out', '/tmp/visitwise-backend-perf/large.json'), runs = Number(arg('--runs', 5));
const root = path.resolve(__dirname, '..');
const seed = largeSeed();
fs.mkdirSync(path.dirname(out), {recursive: true});
fs.writeFileSync(out, JSON.stringify(seed));
const ctx = {app_id: 'visitwise', role: 'agent', virtual_now: require('../fixtures/clock.json').initial_time, binding: require('../fixtures/binding.json')};
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
const ms = fn => { const t = process.hrtime.bigint(); fn(); return Number(process.hrtime.bigint() - t) / 1e6; };
const median = xs => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
plugin.validateSeed(ctx, seed);
const rows = [];
function measure(label, fn) {
  fn();
  const times = Array.from({length: runs}, () => ms(fn));
  rows.push({label, median_ms: +median(times).toFixed(1), max_ms: +Math.max(...times).toFixed(1)});
}
// What Core does on every call: parse the stored JSON, check the schema, run validateSeed, then the handler.
const text = fs.readFileSync(out, 'utf8');
measure('JSON.parse (state load)', () => JSON.parse(text));
measure('seed schema', () => seedValid(seed));
measure('validateSeed', () => plugin.validateSeed(ctx, seed));
// Core hands each call a fresh copy of the data, so the per-call catalogue index is rebuilt every time: time that too.
const call = (name, args) => {
  const pool = Array.from({length: runs + 1}, () => JSON.parse(text));
  return () => plugin.handleTool(ctx, pool.pop(), 'visitwise.' + name, args);
};
measure('search 14 days, no filters, 25 mi', call('search', {date_from: '2026-12-19', date_to: '2027-01-01', radius_miles: 25}));
measure('search 14 days, family medicine + plan', call('search', {specialty_id: 'family-physicians', plan_id: 'cobaltcare-ppo-silver', date_from: '2026-12-19', date_to: '2027-01-01'}));
measure('search 7 days, default filters', call('search', {}));
measure('providers.availability 14 days', call('providers.availability', {provider_id: 'prv-0001', date_from: '2026-12-19', date_to: '2027-01-01'}));
measure('providers.get', call('providers.get', {provider_id: 'prv-0001'}));
measure('specialties.get', call('specialties.get', {specialty_id: 'pediatricians'}));
measure('reviews.list', call('reviews.list', {provider_id: 'prv-0001'}));
const full = rows.find(r => r.label.startsWith('JSON')).median_ms + rows.find(r => r.label === 'seed schema').median_ms +
  rows.find(r => r.label === 'validateSeed').median_ms + rows.find(r => r.label.startsWith('search 14 days, no')).median_ms;
console.log(JSON.stringify({node: process.version, seed: out, bytes: Buffer.byteLength(text), providers: seed.providers.length,
  templates: seed.templates.length, exceptions: seed.exceptions.length, reviews: seed.reviews.length, runs, timings: rows,
  worst_search_call_including_core_validation_ms: +full.toFixed(1), target_ms: 300}, null, 2));
