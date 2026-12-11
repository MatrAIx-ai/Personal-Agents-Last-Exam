'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {daysLate, lateDeduction} = require('../src/dates.cjs');

test('days late count 24-hour steps across the 2025-11-02 and 2026-03-08 clock changes', () => {
  const at = iso => Date.parse(iso), policy = {percent_per_day:10, cap_percent:50};
  assert.equal(daysLate(at('2025-11-02T23:59:00-07:00'), '2025-11-01T23:59:00-06:00'), 2);
  assert.equal(daysLate(at('2026-03-08T23:59:00-06:00'), '2026-03-07T23:59:00-07:00'), 1);
  assert.equal(daysLate(at('2026-03-07T23:59:00-07:00'), '2026-03-07T23:59:00-07:00'), 0);
  assert.equal(lateDeduction(20, 2, policy, false), 4);
});
