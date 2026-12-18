'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture} = require('./harness.cjs');
const {validateSeed} = require('../src/model.cjs');

test('generated contracts match scripts/contracts.cjs (16 reads, 17 writes, 10 events, the proposal examples valid)', () => {
  assert.doesNotThrow(() => require('../scripts/build.cjs').build({check:true}));
});

test('validateSeed accepts the minimal fixture and rejects a tampered line tax', () => {
  const f = fixture(), tampered = f.data;
  assert.doesNotThrow(() => validateSeed(f.ctx(), f.data));
  tampered.orders.find(o => o.order_id === 'ord-0418').lines[1].tax_cents = 50;
  assert.throws(() => validateSeed(f.ctx(), tampered), e => e.code === 'invalid_seed' && /ord-0418-2/.test(e.message));
});
