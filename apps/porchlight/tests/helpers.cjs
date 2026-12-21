'use strict';
// Shared test helpers: fixtures, event builders and the "rejected and nothing changed" assertion.
const assert = require('node:assert/strict');
const {fixture} = require('./harness.cjs');
const time = require('../src/time.cjs');

const ZONE = 'America/Chicago';
const SEED = require('../fixtures/smoke/steady/seed.json');
const BINDING = require('../fixtures/smoke/steady/binding.json');
const CLOCK = require('../fixtures/smoke/steady/clock.json').initial_time;
const seedCopy = () => structuredClone(SEED);
const at = (date, hhmm) => time.format(ZONE, time.atLocal(ZONE, date, hhmm));
let counter = 0;
const ev = (when, operation, payload) => ({event_id: 'test-evt-' + (++counter), at: when, operation: 'porchlight.' + operation, payload});

// The steady smoke seed (fixtures/smoke/steady/: steady weeks, clock Monday Jun 7 2027 08:00 Chicago), optionally changed first.
function steady({role, now, change} = {}) {
  const seed = seedCopy();
  if (role) seed.account.role = role;
  if (change) change(seed);
  return fixture({seed, binding: BINDING, now: now || CLOCK});
}
// The default account with no visits or other history: for time cases built from events.
function empty({now, weeklyHours = 20, from = '2027-01-04', role} = {}) {
  const seed = seedCopy();
  Object.assign(seed, {visits: [], changes: [], offers: [], records: [], disputes: [], notices: []});
  seed.authorization.periods = [{id: 'au-1', weekly_minutes: weeklyHours * 60, from, until: null, created_at: '2026-12-20T09:00:00-06:00'}];
  seed.counters = {visit: 0, change: 0, offer: 0, record: 0, dispute: 0, authorization: 1};
  if (role) seed.account.role = role;
  return fixture({seed, binding: BINDING, now: now || '2027-01-04T08:00:00-06:00'});
}
// The agency publishes a visit.
function publish(f, id, start, end, caregiver = 'cg-1', when = f.now) {
  return f.event(ev(when, 'agency.visit_changed', {action: 'create', visit_id: id, start, end, caregiver_id: caregiver}));
}
// The call must fail with exactly this code and leave business data and the clock untouched.
function rejects(f, fn, code) {
  const before = JSON.stringify(f.data), now = f.now, version = JSON.stringify(f.version);
  assert.throws(fn, error => { assert.equal(error.code, code, error.message); return true; });
  assert.equal(JSON.stringify(f.data), before, 'business data changed by a rejected ' + code);
  assert.equal(f.now, now, 'clock changed by a rejected ' + code);
  assert.equal(JSON.stringify(f.version), version, 'version changed by a rejected ' + code);
}
// A read must succeed and change nothing.
function reads(f, name, args = {}) {
  const before = JSON.stringify(f.data), version = JSON.stringify(f.version);
  const result = f.call(name, args);
  assert.equal(JSON.stringify(f.data), before);
  assert.equal(JSON.stringify(f.version), version);
  return result;
}

module.exports = {ZONE, SEED, BINDING, CLOCK, seedCopy, at, ev, steady, empty, publish, rejects, reads};
