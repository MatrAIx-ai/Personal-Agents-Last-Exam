'use strict';
// Standalone event example: applies examples/scenario.json (the proposal's evt-5110) to the minimal fixture with the
// App-only harness and prints the pending eGift it adds.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const f = fixture();
const before = f.call('mochadillo.account.get', {}).account.pending_egifts;
f.event(require('./scenario.json'));
const after = f.call('mochadillo.account.get', {}).account.pending_egifts;
assert.equal(after.length, before.length + 1);
const egift = f.data.egifts.find(e => e.egift_id === 'eg-0003');
console.log(JSON.stringify({app:'mochadillo', event:'evt-5110', pending_before:before.length,
  pending_after:after.map(e => ({egift_id:e.egift_id, from:e.from.name, amount_cents:e.amount_cents, message:e.message, received_at:e.received_at})),
  history:egift.history, sequence_eg:f.data.sequences.eg}, null, 2));
