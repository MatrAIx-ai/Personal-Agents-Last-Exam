'use strict';
// Generator patterns in the reference fixture (scripts/pattern-audit.cjs): exact-minute times, one
// clock time repeated across a family, the same time of day on consecutive records, equal-interval
// runs. The audit must pass on the committed fixture and must catch each pattern when it is put back.
const test = require('node:test');
const assert = require('node:assert/strict');
const {audit, failures} = require('../scripts/pattern-audit.cjs');
const reference = require('../fixtures/reference.json');
const clock = require('../fixtures/clock.json').initial_time;

test('the reference fixture shows no generator pattern over the audit limits', () => {
  const m = audit(reference, clock);
  assert.deepEqual(failures(m), [], JSON.stringify(failures(m)));
  assert.ok(m.event_times > 700, 'the audit reads the event times of every family');
});

test('the audit catches exact-minute times, a repeated lunch time and equal-interval runs', () => {
  const data = structuredClone(reference);
  // Every purchase back at 11:55:00, as a fixed-time generator would write it.
  for (const t of data.lunch_transactions.filter(x => x.kind === 'purchase')) t.at = t.at.slice(0, 11) + '11:55:00' + t.at.slice(19);
  const m = audit(data, clock), bad = failures(m).join(' ');
  assert.match(bad, /top_clock_share/);
  assert.match(bad, /same_time_day_gap_share/);
  const minute = structuredClone(reference);
  const strip = v => typeof v === 'string' && /T\d\d:\d\d:\d\d[+-]/.test(v) ? v.slice(0, 17) + '00' + v.slice(19) : v;
  for (const n of minute.notifications) n.at = strip(n.at);
  for (const a of minute.attendance) a.marked_at = strip(a.marked_at);
  for (const t of minute.lunch_transactions) t.at = strip(t.at);
  assert.match(failures(audit(minute, clock)).join(' '), /zero_second_share/);
  const runs = structuredClone(reference), dcs = runs.dismissal_changes.filter(d => d.child_id === 'child-theo').slice(0, 3);
  dcs.forEach((d, i) => { d.created_at = new Date(Date.parse('2025-03-03T20:10:00-08:00') + i * 26 * 3600000 + 600000 * i).toISOString().replace('.000Z', '+00:00'); });
  assert.ok(audit(runs, clock).arithmetic_runs >= 1, 'three changes an equal, non-whole-day interval apart form a run');
});
