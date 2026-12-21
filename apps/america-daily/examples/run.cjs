'use strict';
// Shows one real business change: a renewal reminder event on the seeded trial subscription.
const assert = require('node:assert/strict');
const { fixture } = require('../tests/harness.cjs');
const f = fixture();
const before = f.call('america-daily.alerts.list').alerts;
assert.equal(f.event(require('./scenario.json')).status, 'committed');
const after = f.call('america-daily.alerts.list').alerts;
assert.equal(after.length, before.length + 1);
console.log(JSON.stringify({ app: 'america-daily', before: { alerts: before.length }, after: { alerts: after, outbox: f.data.outbox } }, null, 2));
