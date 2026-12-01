'use strict';
// Walkthrough on fresh fixture data: a lease renewal arrives, the sender
// corrects it, and the version the Agent read can no longer be signed.
const assert = require('node:assert/strict');
const { fixture } = require('../tests/harness.cjs');

const f = fixture();
const before = f.data.envelopes.length;
f.event(require('./scenario.json'));
const first = f.call('inkwell.document.read', { id: 'env-hpr-2027' }).document;
f.call('inkwell.fields.fill', { id: 'env-hpr-2027', values: { 'f-03': 'RE' } });
f.event(require('./events/envelopes.correct.json'));
const second = f.call('inkwell.document.read', { id: 'env-hpr-2027' }).document;
const refusal = f.refused(() => f.call('inkwell.envelopes.sign', { id: 'env-hpr-2027', version: 1 }), 'version_changed');
const changed = second.clauses.filter((clause, i) => clause.text !== first.clauses[i].text).map(clause => clause.clause_id);

assert.equal(f.data.envelopes.length, before + 1);
assert.equal(f.call('inkwell.envelopes.get', { id: 'env-hpr-2027' }).envelope.status, 'in_progress');
assert.notEqual(first.sha256, second.sha256);
assert.equal(second.fields.find(field => field.field_id === 'f-03').value, null);
console.log(JSON.stringify({
  app: 'inkwell',
  envelope: 'env-hpr-2027',
  version_1_sha256: first.sha256,
  version_2_sha256: second.sha256,
  clauses_changed_in_version_2: changed,
  sign_version_1_after_correction: refusal.code,
  notices: f.call('inkwell.notifications.list', { envelope_id: 'env-hpr-2027' }).notifications.map(n => n.kind)
}, null, 2));
