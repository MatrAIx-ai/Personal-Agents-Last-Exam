'use strict';
// Default rule 10, a default where the proposal is silent: the portal accepts the same claim, estimate
// request or message twice. Only a resent request_id is a retry, and Core answers it with the stored receipt.
const test = require('node:test');
const assert = require('node:assert/strict');
const {pages} = require('../harness.cjs');

test('default rule 10: the same claim, estimate request or message sent twice is stored twice; a resent request_id is not', () => {
  const run = pages();
  const claim = {member_id: 'm-0410', provider_id: 'prov-okafor', date_of_service: '2026-11-18',
    lines: [{procedure_id: 'periodic-exam', fee_cents: 7500}]};
  const [c1, c2] = [run.call('claims.submit', claim), run.call('claims.submit', claim)].map(r => r.claim);
  assert.deepEqual([c1.claim_id, c2.claim_id], ['cl-206', 'cl-207']);
  assert.deepEqual({...c2, claim_id: c1.claim_id}, c1);
  // Both carry the same submission time; the later one is listed first.
  assert.deepEqual(run.call('claims.list').claims.slice(0, 3).map(c => c.claim_id), ['cl-207', 'cl-206', 'cl-204']);

  const estimate = {member_id: 'm-0410', provider_id: 'prov-okafor', planned_date: '2026-12-15',
    lines: [{procedure_id: 'crown', tooth: '30', fee_cents: 120000}]};
  const [e1, e2] = [run.call('estimates.request', estimate), run.call('estimates.request', estimate)].map(r => r.estimate);
  assert.deepEqual([e1.estimate_id, e2.estimate_id], ['es-35', 'es-36']);
  assert.deepEqual({...e2, estimate_id: e1.estimate_id}, e1);

  const message = {thread_id: 'th-9', text: 'Is her orthodontic maximum shared with the other office?'};
  run.call('threads.send', message);
  const messages = run.call('threads.send', message).thread.messages;
  assert.equal(messages.length, 3);
  assert.deepEqual(messages[2], messages[1]);

  const retry = {...claim, request_id: 'submit-once', expected_version: run.version};
  const once = run.call('claims.submit', retry), again = run.call('claims.submit', retry);
  assert.equal(again.duplicate, true);
  assert.equal(again.claim.claim_id, once.claim.claim_id);
  assert.equal(run.data.claims.length, 8);
  assert.deepEqual(run.version, {epoch: 1, revision: 7});
});
