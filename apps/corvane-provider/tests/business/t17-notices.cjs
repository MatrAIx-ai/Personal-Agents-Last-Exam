'use strict';
// T17 [W6], notices: the notice.posted event.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture} = require('../harness.cjs');

const posted = (fields = {}) => ({event_id: 'ev-n1', at: '2026-11-18T10:00:00-07:00', operation: 'notice.posted',
  payload: {notice_id: 'nt-2', title: 'New mailing address for paper claims', text: 'Paper claims go to PO Box 4410.', ...fields}});

test('T17 notice.posted adds a notice posted at the event time', () => {
  const run = fixture();
  const r = run.event(posted());
  assert.equal(r.status, 'committed');
  assert.deepEqual(run.data.notices.at(-1), {id: 'nt-2', title: 'New mailing address for paper claims',
    text: 'Paper claims go to PO Box 4410.', posted_at: '2026-11-18T10:00:00-07:00'});
  assert.equal(run.now, '2026-11-18T10:00:00-07:00');
  assert.equal(run.event(posted()).duplicate, true);
  assert.equal(run.data.notices.length, 2);
});

test('T17 the example scenario commits and changes data', () => {
  const run = fixture();
  const before = run.data;
  assert.equal(run.event(require('../../examples/scenario.json')).status, 'committed');
  assert.notDeepEqual(run.data, before);
});

test('T17 a notice ID that exists, or any other record\'s ID, is refused and nothing changes', () => {
  const run = fixture();
  const before = run.data;
  const again = run.event({...posted({notice_id: 'nt-1'}), event_id: 'ev-n2'});
  assert.equal(again.status, 'invalid_input');
  assert.match(again.message, /nt-1 already exists/);
  assert.equal(run.event({...posted({notice_id: 'cl-101'}), event_id: 'ev-n3'}).status, 'invalid_seed');
  assert.deepEqual(run.data, before);
});

test('T17 malformed, undeclared or backdated events are refused', () => {
  const run = fixture();
  const before = run.data;
  const {text, ...noText} = posted().payload;
  assert.equal(run.event({...posted(), payload: noText}).status, 'invalid_arguments');
  assert.equal(run.event({...posted(), operation: 'notice.deleted'}).status, 'invalid_arguments');
  assert.equal(run.event({...posted(), at: '2026-11-18T08:59:59-07:00'}).status, 'invalid_event');
  assert.deepEqual(run.data, before);
  assert.ok(text);
});
