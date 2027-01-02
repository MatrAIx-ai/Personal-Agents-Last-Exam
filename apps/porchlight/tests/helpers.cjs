'use strict';
// Shared test helpers: fixtures, event builders and the "rejected and nothing changed" assertion.
const assert = require('node:assert/strict');
const {fixture, seedFiles, root} = require('./harness.cjs');
const path = require('node:path');
const time = require('../src/time.cjs');

const ZONE = 'America/Chicago';
const SEED = require('../fixtures/smoke/steady/seed.json');
const BINDING = require('../fixtures/smoke/steady/binding.json');
const CLOCK = require('../fixtures/smoke/steady/clock.json').initial_time;
const seedCopy = () => structuredClone(SEED);
const at = (date, hhmm) => time.format(ZONE, time.atLocal(ZONE, date, hhmm));
let counter = 0;
const ev = (when, operation, payload) => ({event_id: 'test-evt-' + (++counter), at: when, operation: 'porchlight.' + operation, payload});

// The steady seed's files (the care plan doc-1 and the photo of note nt-1), as Core holds them after the load.
const STEADY_FILES = () => seedFiles(path.join(root, 'fixtures/smoke/steady'));
// The steady smoke seed (fixtures/smoke/steady/: steady weeks, clock Monday Jun 7 2027 08:00 Chicago), optionally changed
// first. files: 'denied' makes Core's asset reader refuse, as it does when the task policy does not allow the bytes.
function steady({role, now, change, files} = {}) {
  const seed = seedCopy();
  if (role) seed.family[0].role = role;
  if (change) change(seed);
  return fixture({seed, binding: BINDING, now: now || CLOCK, files: files || STEADY_FILES()});
}
// The default account with no visits or other history: for time cases built from events.
function empty({now, weeklyHours = 20, from = '2027-01-04', role} = {}) {
  const seed = seedCopy();
  Object.assign(seed, {series: [], visits: [], changes: [], plan_changes: [], offers: [], records: [], notes: [], documents: [], messages: [], message_reads: [], disputes: [], notices: []});
  seed.authorization.periods = [{id: 'au-1', weekly_minutes: weeklyHours * 60, from, until: null, created_at: '2026-12-20T09:00:00-06:00'}];
  seed.counters = {visit: 0, change: 0, plan_change: 0, offer: 0, record: 0, note: 0, document: 0, message: 0, dispute: 0, authorization: 1};
  if (role) seed.family[0].role = role;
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

module.exports = {STEADY_FILES, ZONE, SEED, BINDING, CLOCK, seedCopy, at, ev, steady, empty, publish, rejects, reads};
