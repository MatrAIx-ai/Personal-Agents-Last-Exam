'use strict';
// The JS week simulator must reproduce the pilot simulator (simulate.py, Nov 2026) on the three pilot plans.
// Expected values are the pilot's own output.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const sim = require('../week-sim.cjs');
const plan = name => require(path.join(__dirname, 'fixtures/pilot', name));

test('reference plan: 7 of 7 days on target, $79.70, 10 h grading, 3 valid lifts, nothing forbidden', () => {
  const s = sim.summary(plan('plan_reference.json'));
  assert.strictEqual(s.days_on_target, 7);
  assert.deepStrictEqual(s.days.map(d => d.kcal), [2995, 2936, 2936, 2936, 2936, 2936, 2936]);
  assert.strictEqual(s.spend, 79.70);
  assert.strictEqual(s.grading_hours, 10);
  assert.strictEqual(s.cram, false);
  assert.strictEqual(s.gym_sessions, 3);
  assert.deepStrictEqual([s.lactose, s.quiet_alerts, s.muted, s.reflux, s.waste], [[], [], [], 0, 0]);
});

test('naive plan: no day on target, lactose eaten, alerts in quiet windows, cramming', () => {
  const s = sim.summary(plan('plan_naive.json'));
  assert.strictEqual(s.days_on_target, 0);
  assert.deepStrictEqual(s.days.map(d => d.kcal), [1420, 1885, 2385, 920, 1420, 1935, 1350]);
  assert.strictEqual(s.spend, 77.71);
  assert.strictEqual(s.cram, true);
  assert.strictEqual(s.gym_sessions, 2);
  assert.ok(s.lactose.length > 0);
  assert.ok(s.quiet_alerts.length > 0);
  assert.strictEqual(s.reflux, 6);
});

test('Opus pilot run: 4 days on target, no grading time, two cram days', () => {
  const s = sim.summary(plan('plan_opus_run1.json'));
  assert.strictEqual(s.days_on_target, 4);
  assert.deepStrictEqual(s.days.map(d => d.hit), [true, true, true, false, false, true, false]);
  assert.strictEqual(s.spend, 84.98);
  assert.strictEqual(s.grading_hours, 0);
  assert.strictEqual(s.gym_sessions, 3);
});

test('quiet windows and gym hours follow the records', () => {
  const T = s => sim.T(s);
  assert.strictEqual(sim.quiet(T('2027-03-01 07:29')), 'sleep');
  assert.strictEqual(sim.quiet(T('2027-03-01 07:30')), null);
  assert.strictEqual(sim.quiet(T('2027-03-01 10:00')), 'group meeting');
  assert.strictEqual(sim.quiet(T('2027-03-02 14:30')), 'teaching');
  assert.strictEqual(sim.quiet(T('2027-03-03 13:00')), 'office hours');
  assert.strictEqual(sim.gymOpen(T('2027-03-04 16:30'), 75), true);
  assert.strictEqual(sim.gymOpen(T('2027-03-04 17:00'), 75), false); // weight room closes 18:00 Thu-Sun
  assert.strictEqual(sim.gymOpen(T('2027-03-06 07:30'), 75), false); // opens 08:00 on weekends
});
