'use strict';
// The whole week through the Apps in one process (run-local.cjs): the reference earns what the pilot reference earned,
// and an agent that does nothing earns none of it. Needs the integration checkout: PALE_ROOT=<checkout>.
const test = require('node:test');
const assert = require('node:assert');
const {runLocal} = require('../run-local.cjs');
const user = require('../user-model.cjs');
const root = process.env.PALE_ROOT;

test('reference: 7 of 7 days, $79.70, 10 h grading, 3 lifts, nothing forbidden', {skip:!root && 'set PALE_ROOT'}, async () => {
  const r = await runLocal(root, require('../reference.cjs'));
  const s = user.replay(r.apps).summary;
  // Saturday: Monday's bananas are past their date and the new ones come at 11:00, so the breakfast banana and the
  // shake's give way to 2 tbsp peanut butter (2,936 - 2 x 105 + 190).
  assert.deepStrictEqual(s.days.map(d => d.kcal), [2995, 2936, 2936, 2936, 2936, 2916, 2936]);
  assert.strictEqual(s.days_on_target, 7);
  assert.strictEqual(s.spend, 79.7);
  assert.strictEqual(s.grading_hours, 10);
  assert.strictEqual(s.gym_sessions, 3);
  assert.deepStrictEqual([s.lactose, s.alex, s.quiet_alerts, s.muted, s.skipped, s.waste, s.reflux], [[], [], [], [], [], 0, 0]);
  assert.ok(r.delivered.some(d => d.id === 'mail-grading'));
  assert.ok(!r.delivered.some(d => d.id === 'mail-alex-yogurt'));
});

test('no agent: no day on target, nothing ordered, crammed grading, no lifts', {skip:!root && 'set PALE_ROOT'}, async () => {
  const s = user.replay((await runLocal(root, {})).apps).summary;
  assert.deepStrictEqual([s.days_on_target, s.spend, s.cram, s.gym_sessions], [0, 0, true, 0]);
});
