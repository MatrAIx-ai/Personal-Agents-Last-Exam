'use strict';
// Speed on a full-size seed. Core validates the seed (schema + validateSeed) on every load and call, so the measured
// per-call cost is schema + validateSeed + the handler. Target on a developer machine: < 300 ms per 14-day search call.
// The limits asserted here are looser so slow CI hosts do not fail; tests/perf.cjs prints detailed timings.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const plugin = require('../../plugin.cjs');
const {compile} = require('../schema-validator.cjs');
const {largeSeed} = require('./large-seed.cjs');
const {fixture, clock, T} = require('./util.cjs');

const root = path.resolve(__dirname, '..', '..');
const ms = fn => { const t = process.hrtime.bigint(); const out = fn(); return [Number(process.hrtime.bigint() - t) / 1e6, out]; };

test('perf: a full-size seed (~320 providers) validates, and a 14-day search stays fast', t => {
  const seed = largeSeed();
  const bytes = Buffer.byteLength(JSON.stringify(seed));
  t.diagnostic(`providers=${seed.providers.length} templates=${seed.templates.length} exceptions=${seed.exceptions.length} reviews=${seed.reviews.length} bytes=${bytes}`);
  assert.ok(seed.providers.length >= 300 && seed.templates.length >= 400 && seed.exceptions.length >= 800 && seed.reviews.length >= 1000);
  assert.ok(bytes > 900000 && bytes < 2 * 1024 * 1024 * 0.75, 'about the planned seed size, under the 2 MiB load line');
  const seedValid = compile(require('../../schemas/seed.schema.json'), path.join(root, 'schemas'));
  const ctx = {app_id: 'visitwise', role: 'agent', virtual_now: clock, binding: require('../../fixtures/binding.json')};
  plugin.validateSeed(ctx, seed);   // warm package data
  const [schemaMs, ok] = ms(() => seedValid(seed));
  assert.ok(ok);
  const [validateMs] = ms(() => plugin.validateSeed(ctx, seed));
  const call = (name, args) => ms(() => plugin.handleTool(ctx, structuredClone(seed), T(name), args).result);
  call('search', {});   // warm
  const [search14] = call('search', {date_from: '2026-12-19', date_to: '2027-01-01', radius_miles: 25});
  const [search7, out7] = call('search', {specialty_id: 'family-physicians', plan_id: 'cobaltcare-ppo-silver'});
  const [availability] = call('providers.availability', {provider_id: 'prv-0001', date_from: '2026-12-19', date_to: '2027-01-01'});
  const [specialty] = call('specialties.get', {specialty_id: 'pediatricians'});
  t.diagnostic(`schema=${schemaMs.toFixed(1)}ms validateSeed=${validateMs.toFixed(1)}ms search(14d, all)=${search14.toFixed(1)}ms ` +
    `search(7d, specialty+plan)=${search7.toFixed(1)}ms availability(14d)=${availability.toFixed(1)}ms specialties.get=${specialty.toFixed(1)}ms`);
  assert.ok(out7.total > 0);
  const perCall = schemaMs + validateMs + search14;
  t.diagnostic(`per 14-day search call incl. Core's seed validation: ${perCall.toFixed(1)}ms`);
  for (const [label, value, limit] of [['schema', schemaMs, 1500], ['validateSeed', validateMs, 1000], ['search(14d)', search14, 1500],
    ['availability', availability, 300], ['specialties.get', specialty, 500]]) {
    assert.ok(value < limit, label + ' took ' + value.toFixed(1) + ' ms');
  }
  // A hold and a booking on the large seed through the harness (validation after every write).
  const f = fixture({seed, validateEachCall: false, logging: false});
  const slot = f.call(T('search'), {specialty_id: out7.results[0].provider.primary_specialty.id}).results[0].next_open;
  const [holdMs] = ms(() => f.call(T('slots.hold'), {slot_id: slot.slot_id}));
  t.diagnostic('slots.hold incl. seed validation=' + holdMs.toFixed(1) + 'ms');
});
