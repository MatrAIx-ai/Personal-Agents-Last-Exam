'use strict';
// Coverage report (proposal §4 check): scheduled bookings, actual activity and staged events are separate columns, and the report fails
// (main exits non-zero) on an activity record dated after the clock. Runs on the minimal fixture; never regenerates the dataset.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const minimal = require('../fixtures/minimal.json');
const {report, main} = require('../scripts/coverage-report.cjs');

const CLOCK = '2026-11-18T09:00:00-08:00';
const held = {event_id:'evt-cov-held', at:'2026-12-03T10:05:00-06:00', operation:'quorumble.meeting.held', payload:{meeting_id:'mtg-halvorsen-review'}};
const run = (json, events = []) => report({seeds:[{label:'t', scope:'test', clock:CLOCK, seed:{path:'minimal', sha256:'-', bytes:0, json}, schedule:{path:'s', sha256:'-', json:{events}}}]});

test('coverage report counts the booked client review as scheduled, held meetings and chat as activity, and the staged event apart', () => {
  const r = run(minimal, [held]), s = r.seeds[0], type = (name, column) => s.types.find(t => t.type === name && t.column === column);
  assert.equal(r.passed, true);
  assert.deepEqual([s.per_month['2026-12'].scheduled > 0, s.per_month['2026-12'].activity, s.per_month['2026-12'].staged], [true, 0, 1]);
  assert.ok(type('meeting_hosted', 'scheduled').after_clock > 0, 'bookings may follow the clock');
  assert.ok(type('held_hosted', 'activity').entries === 7 && type('chat_line', 'activity').entries > 0 && type('held_hosted', 'activity').after_clock === 0);
  assert.equal(s.checks.activity_not_after_clock.passed, true);
});

test('coverage report exits non-zero when a chat line is dated after the clock', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qb-coverage-'));
  try {
    const late = structuredClone(minimal), inst = late.instances.find(i => i.chat.length);
    inst.chat[0].at = '2026-11-20T10:00:00-06:00';
    const file = path.join(dir, 'late.json');
    fs.writeFileSync(file, JSON.stringify(late));
    assert.equal(main(['--seed', file, '--clock', CLOCK, '--out', dir]), 1);
    const r = JSON.parse(fs.readFileSync(path.join(dir, 'coverage.json'), 'utf8'));
    assert.deepEqual(r.seeds[0].checks.activity_not_after_clock.violations.map(v => v.record_id), [inst.instance_id + '#chat0']);
  } finally {fs.rmSync(dir, {recursive:true, force:true});}
});
