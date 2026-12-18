'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const z = require('../src/zones.cjs');

// UTC offsets in minutes at noon UTC the day before and the day after each 2026 transition (US 03-08 and 11-01, EU 03-29 and 10-25).
const DAYS = ['2026-03-07', '2026-03-09', '2026-03-28', '2026-03-30', '2026-10-24', '2026-10-26', '2026-10-31', '2026-11-02'];
const CASES = [
  ['America/Chicago', [-360, -300, -300, -300, -300, -300, -300, -360]],
  ['America/Toronto', [-300, -240, -240, -240, -240, -240, -240, -300]],
  ['America/Los_Angeles', [-480, -420, -420, -420, -420, -420, -420, -480]],
  ['Europe/Lisbon', [0, 0, 0, 60, 60, 0, 0, 0]],
  ['Asia/Singapore', [480, 480, 480, 480, 480, 480, 480, 480]]
];
for (const [zone, offsets] of CASES) {
  test(zone + ' offsets around 2026-03-08, 03-29, 10-25 and 11-01', () => {
    assert.deepEqual(DAYS.map(d => z.offsetAt(Date.parse(d + 'T12:00:00Z'), zone)), offsets);
  });
}

test('Chicago wall times: the spring-forward gap is nonexistent, the fall-back overlap ambiguous, others resolve', () => {
  assert.throws(() => z.toInstant('2027-03-14T02:30', 'America/Chicago'), e => e.code === 'nonexistent_local_time');
  assert.throws(() => z.toInstant('2026-11-01T01:30', 'America/Chicago'), e => e.code === 'ambiguous_local_time');
  assert.equal(z.toInstant('2026-12-03T09:00', 'America/Chicago'), Date.parse('2026-12-03T15:00:00Z'));
  assert.equal(z.longDate(Date.parse('2026-12-03T15:00:00Z'), 'America/Chicago'), 'Thursday, December 3, 2026, 9:00 AM Central Time');
});
