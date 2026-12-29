'use strict';
const assert = require('node:assert/strict');
const f = require('../tests/harness.cjs').fixture(),
  event = require('./scenario.json');
const before = f.call('draft.validate', { draft_id: 'D1' });
assert.equal(before.valid, true);
f.event(event);
f.event(event);
const after = f.call('draft.validate', { draft_id: 'D1' });
assert.equal(after.valid, false);
const notices = f.call('outbound.list').items;
assert.equal(notices.length, 1);
const fee = f.call('fee.list').items.find((x) => x.fee_id === 'F1');
f.call('fee.decide', {
  fee_id: fee.fee_id,
  action: 'authorize',
  confirmed_amount_usd: fee.quote.amount_usd,
  confirmed_deadline: fee.quote.deadline,
});
console.log({
  before: before.valid,
  after: after.diagnostics,
  notices,
  commitments: f.call('budget.summary').budget,
});
