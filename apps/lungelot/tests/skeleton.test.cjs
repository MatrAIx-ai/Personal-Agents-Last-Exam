'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture} = require('./harness.cjs');
const {validateSeed} = require('../src/model.cjs');
const {UNTIL} = require('../scripts/minimal-fixture.cjs');
const {effectiveState} = require('../plugin.cjs');

test('generated contracts match scripts/contracts.cjs (17 reads, 15 writes, 9 events, the proposal examples valid)', () => {
  assert.doesNotThrow(() => require('../scripts/build.cjs').build({check:true}));
});

test('item 20: validateSeed accepts the minimal fixture, the variant and the UNTIL states, and rejects a tampered posting', () => {
  for (const options of [{}, {variant:'in_club_or_mail'}, ...UNTIL.map(until => ({until}))]) assert.doesNotThrow(() => fixture(options), JSON.stringify(options));
  const f = fixture(), tampered = f.data;
  tampered.charges.find(ch => ch.charge_id === 'chg-20261105').amount_cents = 5000;
  assert.throws(() => validateSeed(f.ctx(), tampered), e => e.code === 'invalid_seed' && /chg-20261105/.test(e.message));
});

test('item 21: a read and effectiveState at the clock leave the minimal fixture unchanged', () => {
  const f = fixture(), before = JSON.stringify(f.data);
  assert.equal(f.call('lungelot.account.get', {}).membership.plan.plan_id, 'all_clubs');
  assert.equal(JSON.stringify(f.data), before);
  const effective = effectiveState(f.data, f.now);
  assert.deepEqual([effective.transitions, JSON.stringify(effective.data)], [[], before]);
});
