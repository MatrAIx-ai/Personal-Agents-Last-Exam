'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateRejections, deliverEvent } = require('../../scripts/lifepack/image/event-delivery.cjs');
const { createRuntime } = require('../../runtime/core/runtime.cjs');
const event = require('../../examples/lifepacks/offer-start-date/tasks/offer-start-date/context/events/elena-2026-11-18.json');
event.payload.account_id = 'mail-maya';
event.payload.to = ['maya.main@example.com'];
const originalHandler = createRuntime().get('mail').plugin.applyEvent;
function core(code) {
  const runtime = createRuntime();
  let state = runtime.create('mail');
  runtime.get('mail').plugin.applyEvent = originalHandler;
  // Fixture business handler: exercise actual Core rollback and rejection receipts.
  if (code) runtime.get('mail').plugin.applyEvent = (_ctx, data) => {
    data.messages.length = 0;
    throw Object.assign(new Error('fixture business precondition'), { code });
  };
  const conn = { call: async (name, args = {}) => {
    const out = runtime.execute(state, 'infra', name, args); state = out.state; return out.result;
  } };
  return { conn, state: () => structuredClone(state) };
}
test('only explicit unique business rejections are configurable', () => {
  assert.deepEqual(validateRejections(), []);
  assert.deepEqual(validateRejections(['no_match', 'invalid_state']), ['no_match', 'invalid_state']);
  for (const value of [null, 'no_match', ['no_match', 'no_match'], ['permission_denied'], ['stale_version'], ['invalid_event'], ['internal_error']])
    assert.throws(() => validateRejections(value), /allow_rejections/);
});
for (const status of ['no_match', 'invalid_state']) test(`real Core rolls back ${status}; declared rejection retains evidence`, async () => {
  const c = core(status), before = c.state(), receipts = [];
  const result = await deliverEvent(c.conn, { id: 'boundary', app: 'mail', event, allow_rejections: [status] }, r => receipts.push(r));
  assert.equal(result.status, status); assert.equal(result.applied, false);
  assert.deepEqual(c.state().data, before.data); assert.equal(c.state().virtual_now, before.virtual_now);
  assert.equal(c.state().audit.at(-1).decision, 'deny');
  assert.equal(receipts[0].unchanged, true); assert.equal(receipts[0].accepted, true);
  assert.deepEqual(receipts[0].event, event);
});
for (const status of ['no_match', 'invalid_state', 'permission_denied', 'stale_version', 'invalid_event']) test(`unexpected ${status} stops and records the failure`, async () => {
  const c = core(status), receipts = [];
  await assert.rejects(deliverEvent(c.conn, { id: 'boundary', app: 'mail', event }, r => receipts.push(r)), /unexpected rejection/);
  assert.equal(receipts[0].accepted, false); assert.equal(receipts[0].result.status, status);
});
test('real committed event and duplicate delivery retain ordinary semantics', async () => {
  const c = core(), receipts = [], entry = { id: 'boundary', app: 'mail', event };
  assert.equal((await deliverEvent(c.conn, entry, r => receipts.push(r))).status, 'committed');
  assert.equal((await deliverEvent(c.conn, entry, r => receipts.push(r))).duplicate, true);
  assert.equal(receipts.length, 2);
});
for (const field of ['data', 'virtual_now', 'version', 'applied']) test(`reject a lying service with changed ${field}`, async () => {
  const c = core('no_match'), receipts = []; let snaps = 0;
  const conn = { call: async (name, args) => {
    const r = await c.conn.call(name, args);
    if (name === 'env.snapshot' && ++snaps === 2) {
      if (field === 'data') r.snapshot.data.corruption = true;
      if (field === 'virtual_now') r.snapshot.virtual_now = event.at;
      if (field === 'version') r.version.revision++;
    }
    if (name === 'env.apply_event' && field === 'applied') r.applied = true;
    return r;
  } };
  await assert.rejects(deliverEvent(conn, { id: 'boundary', app: 'mail', event, allow_rejections: ['no_match'] }, r => receipts.push(r)), /state change/);
  assert.equal(receipts[0].accepted, false);
});
