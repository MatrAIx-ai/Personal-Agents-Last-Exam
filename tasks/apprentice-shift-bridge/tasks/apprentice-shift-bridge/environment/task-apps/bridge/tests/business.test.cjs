'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { handleTool, applyEvent, validateSeed } = require('../plugin.cjs');
const seed = require('../fixtures/minimal.json');
const binding = require('../fixtures/binding.json');
const ctx = { virtual_now: '2025-11-30T09:00:00-05:00', binding };
test('hold and cancellation do not alter confirmed work', () => {
  let data = structuredClone(seed);
  const held = handleTool(ctx, data, 'bridge.work.hold', { offer_id: 'sample-trade', offer_revision: 1, reason: 'availability' });
  assert.equal(held.result.request.status, 'held');
  data = handleTool(ctx, held.data, 'bridge.work.cancel', { id: held.result.request.id }).data;
  validateSeed(ctx, data); assert.deepEqual(data.shifts, seed.shifts);
});
test('strict business validation rejects dangling enrollment and duplicate identities', () => {
  const data = structuredClone(seed); data.enrollments[0].lab_id = 'unknown';
  assert.throws(() => validateSeed(ctx, data), /unknown lab/);
  const duplicate = structuredClone(seed); duplicate.shifts.push(structuredClone(duplicate.shifts[0]));
  assert.throws(() => validateSeed(ctx, duplicate), /Duplicate shifts/);
});
test('lab closure records facts rather than an injected success claim', () => {
  const at = '2025-12-02T12:00:00-05:00';
  const data = applyEvent({ ...ctx, virtual_now: at }, structuredClone(seed), { event_id: 'close', at, operation: 'bridge.lab.close', payload: { lab_id: 'sample-lab-one' } });
  validateSeed(ctx, data);
  assert.equal(data.attendance[0].attended, false);
  assert.deepEqual(data.attendance[0].conflicting_shift_ids, ['sample-shift-12-02']);
});
