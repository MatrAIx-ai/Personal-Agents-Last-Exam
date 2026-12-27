'use strict';
// Standalone event example: applies examples/scenario.json (nomnibus.order.status, the proposal's evt-7104) to the minimal fixture
// with the App-only harness. Phonetta delivers ord-2026-12-02 at 12:41, after the Harbor window (11:45-12:15), so it is late.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const event = require('./scenario.json');
const f = fixture();
const before = f.call('nomnibus.orders.get', {id:event.payload.order_id}).order;
f.event(event);
const after = f.call('nomnibus.orders.get', {id:event.payload.order_id}).order;
assert.deepEqual([before.status, after.status, after.delivered_at, after.late], ['ordered', 'delivered', event.at, true]);
console.log(JSON.stringify({app:'nomnibus', event:event.event_id, order:after.order_id, before:{status:before.status, late:before.late},
  after:{status:after.status, delivered_at:after.delivered_at, late:after.late, window:after.window, report_closes_at:after.report_closes_at}, history:after.history.at(-1)}, null, 2));
