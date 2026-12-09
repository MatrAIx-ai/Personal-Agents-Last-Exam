'use strict';

// Runnable walkthrough on fresh synthetic data, using only this App's files:
// W1 quote → W2 booking → the proposal's three provider events with a rebooking
// between the delay and the closure → final rebooking → delivery and invoice.
// Usage: npm run example   (prints a JSON transcript; exits non-zero on failure)

const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');

const seed = structuredClone(require('../fixtures/minimal.json'));
const binding = require('../fixtures/binding.json');
let now = require('../fixtures/clock.json').initial_time;
const transcript = [];

function tool(name, args = {}) {
  const result = plugin.handleTool({binding, virtual_now: now, role: 'agent'}, seed, 'brightfold.' + name, args).result;
  plugin.validateSeed({binding, virtual_now: now}, seed);
  return result;
}
function event(event) {
  now = event.at;
  plugin.applyEvent({binding, virtual_now: now, role: 'infra'}, seed, event);
  plugin.validateSeed({binding, virtual_now: now}, seed);
  const order = seed.orders.find(o => o.id === event.payload.order_id) || null;
  transcript.push({at: now, event: event.event_id, operation: event.operation, order_status: order?.status ?? null,
    notice: seed.notices.at(-1).title + ': ' + seed.notices.at(-1).body});
}
function rebook(at, returnSlot) {
  now = at;
  const quote = tool('quotes.create', {action: 'update', order_id: 'order-004', choices: {return_slot_id: returnSlot}}).quote;
  const {order} = tool('orders.update', {quote_id: quote.id});
  transcript.push({at, action: 'rebook return', quote: quote.id, return_slot_id: returnSlot, price_basis: quote.terms.price_basis, total_cents: order.price.total_cents});
  return order;
}

// W1/W2: a fresh fragrance-free Wash & Fold booking for comparison with order-004.
const quote = tool('quotes.create', {action: 'create', choices: {service_id: 'wash_fold', items: [{item: 'bag', quantity: 2}], care: 'fragrance_free',
  address_id: 'addr-ada-home', pickup_slot_id: 'pickup-1126-1800', return_slot_id: 'return-1127-2000'}}).quote;
transcript.push({at: now, action: 'quote', quote: quote.id, lines: quote.terms.price.lines, total_cents: quote.terms.price.total_cents, expires_at: quote.expires_at});
const booked = tool('orders.create', {quote_id: quote.id}).order;
transcript.push({at: now, action: 'book', order: booked.id, reservations: booked.reservations.map(r => r.slot_id + ':' + r.status)});

// W4: the approved example events for order-004 (pickup Nov 25 18:00–20:00, return Nov 26 20:00–22:00).
event(require('./scenario.json'));
event({event_id: 'brightfold-delay-004', at: '2026-11-26T10:00:00-08:00', operation: 'brightfold.order.delay',
  payload: {order_id: 'order-004', earliest_return_at: '2026-11-27T18:00:00-08:00', reason: 'provider_delay'}});
try {
  rebook('2026-11-26T10:05:00-08:00', 'return-1126-1800');
  throw new Error('A too-early return must be rejected');
} catch (error) {
  assert.match(error.message, /before the earliest return time/);
  transcript.push({at: now, action: 'rebook return-1126-1800 rejected', reason: error.message});
}
rebook('2026-11-26T10:10:00-08:00', 'return-1127-1800');
event({event_id: 'brightfold-cleaning-004', at: '2026-11-26T11:00:00-08:00', operation: 'brightfold.order.progress', payload: {order_id: 'order-004', status: 'cleaning'}});
event({event_id: 'brightfold-close-1127-1800', at: '2026-11-27T12:00:00-08:00', operation: 'brightfold.slot.close', payload: {slot_id: 'return-1127-1800', reason: 'provider_closure'}});
rebook('2026-11-27T12:20:00-08:00', 'return-1127-2000');
for (const [at, status] of [['2026-11-27T16:00:00-08:00', 'ready'], ['2026-11-27T19:30:00-08:00', 'dispatched'], ['2026-11-27T20:15:00-08:00', 'delivered']]) {
  event({event_id: 'brightfold-' + status + '-004', at, operation: 'brightfold.order.progress', payload: {order_id: 'order-004', status}});
}

const detail = tool('orders.get', {order_id: 'order-004'});
assert.equal(detail.order.status, 'delivered');
assert.equal(detail.invoices.length, 1);
// One Full bag returned the next day: $75 + next-day rush $9.95 + pickup & delivery $14.95.
assert.equal(detail.invoices[0].total_cents, 7500 + 995 + 1495);
assert.deepEqual(detail.invoices[0].lines.map(l => l.item), ['bag', 'rush', 'pickup_delivery']);
assert.deepEqual(detail.order.reservations.map(r => r.slot_id + ':' + r.status), ['pickup-1125-1800:fulfilled', 'return-1126-2000:disrupted', 'return-1127-1800:disrupted', 'return-1127-2000:fulfilled']);
console.log(JSON.stringify({transcript, order: {id: detail.order.id, status: detail.order.status, reservations: detail.order.reservations.map(r => ({slot: r.slot_id, status: r.status, end_reason: r.end_reason}))},
  invoice: detail.invoices[0]}, null, 2));
