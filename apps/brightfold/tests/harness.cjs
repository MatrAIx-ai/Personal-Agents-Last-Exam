'use strict';

// App-only test context. It calls the real App hooks without the shared runtime.
// Handlers receive the live data object (not a copy) so a rejected call that left a
// partial mutation behind is detected by rejects(); Core additionally works on copies.

const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');

const FIXTURES = {
  minimal: {seed: require('../fixtures/minimal.json'), binding: require('../fixtures/binding.json')},
  delay: {seed: require('../fixtures/delay.json'), binding: require('../fixtures/delay.binding.json')},
  boundary: {seed: require('../fixtures/boundary.json'), binding: require('../fixtures/boundary.binding.json')},
  newCustomer: {seed: require('../fixtures/new-customer.json'), binding: require('../fixtures/new-customer.binding.json')}
};
// The smoke fixtures' clock (the default seed, data/evaluation.json, has its own: fixtures/clock.json).
const CLOCK = require('../data/generate.cjs').FIXTURE_CLOCK;
const READS = ['account.get', 'catalog.get', 'slots.list', 'orders.list', 'orders.get', 'notices.list', 'session.get'];

function session(name = 'minimal', {clock = CLOCK, seed, binding} = {}) {
  const data = structuredClone(seed || FIXTURES[name].seed);
  const bound = structuredClone(binding || FIXTURES[name].binding);
  let now = clock;
  let events = 0;
  const ctx = () => ({binding: bound, virtual_now: now, role: 'agent'});
  const validate = () => plugin.validateSeed(ctx(), data);

  function call(tool, args = {}) {
    const before = READS.includes(tool) ? JSON.stringify(data) : null;
    const out = plugin.handleTool(ctx(), data, 'brightfold.' + tool, structuredClone(args));
    if (before !== null) assert.equal(JSON.stringify(data), before, tool + ' must not change business data');
    validate();
    return structuredClone(out.result);
  }
  const quote = (action, choices, orderId) => call('quotes.create', {action, ...(choices ? {choices} : {}), ...(orderId ? {order_id: orderId} : {})}).quote;
  const confirm = (q, action = q.action) => call('orders.' + action, {quote_id: q.id});
  const change = (orderId, choices) => confirm(quote('update', choices, orderId)).order;
  const cancel = orderId => confirm(quote('cancel', undefined, orderId));
  function event(at, operation, payload, eventId) {
    plugin.applyEvent({binding: bound, virtual_now: at, role: 'infra'}, data,
      {event_id: eventId || 'test-event-' + (++events), at, operation: 'brightfold.' + operation, payload});
    now = at;
    validate();
  }
  function rejects(fn, pattern) {
    const before = structuredClone(data);
    assert.throws(fn, pattern);
    assert.deepEqual(data, before, 'a rejected operation must leave business data unchanged');
  }
  const order = id => data.orders.find(o => o.id === id);
  const slot = id => data.slots.find(s => s.id === id);
  const remaining = id => call('slots.list').slots.find(s => s.id === id)?.remaining;
  return {data, binding: bound, call, quote, confirm, change, cancel, event, rejects, order, slot, remaining, validate,
    get now() { return now; }, clock: value => { now = value; }};
}

const local = (day, hm) => '2026-11-' + String(day).padStart(2, '0') + 'T' + hm + (hm.length === 5 ? ':00' : '') + '-08:00';
const wf = (bags, care, pickup, ret, address = 'addr-ada-home') => ({service_id: 'wash_fold', items: [{item: 'bag', quantity: bags}], care,
  address_id: address, pickup_slot_id: pickup, return_slot_id: ret});
const dc = (items, pickup, ret, address = 'addr-ada-home') => ({service_id: 'dry_clean', care: null, address_id: address,
  items: Object.entries(items).map(([item, quantity]) => ({item, quantity})), pickup_slot_id: pickup, return_slot_id: ret});

module.exports = {session, FIXTURES, CLOCK, local, wf, dc, plugin};
