'use strict';

const assert = require('node:assert/strict');
const app = require('../plugin.cjs');
const data = structuredClone(require('../fixtures/minimal.json'));
const event = require('./scenario.json');
const ctx = {binding: require('../fixtures/binding.json'), virtual_now: event.at};

function reconcile() {
  const id = event.payload.purchaseId;
  const {result} = app.handleTool(ctx, data, 'receiptrecheck.reconcile', {id});
  const {status, eligibleCents, postedCents, claimableCents} = result.value;
  return {id, status, eligibleCents, postedCents, claimableCents};
}

app.validateSeed(ctx, data);
const before = reconcile();
app.applyEvent(ctx, data, event);
app.validateSeed(ctx, data);
const after = reconcile();
assert.equal(before.status, 'processing');
assert.equal(before.claimableCents, 0);
assert.equal(after.status, 'processed');
assert.equal(after.claimableCents, 150);
assert.equal(after.postedCents, 0);
console.log(JSON.stringify({operation: event.operation, before, after}, null, 2));
