'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { reader, READS } = require('./reads.cjs');
const { placed } = require('./flows.cjs');
const { ms, toIso } = require('../src/time.cjs');
const { hasDueTimers, dueTimers } = require('../src/timers.cjs');
const tools = require('../tools.json');
const { lighter, shorter } = require('./seeds.cjs');
const { listed, onSale, groupsOf, popularId } = require('../src/catalog.cjs');
const minimal = shorter(lighter(require('../fixtures/minimal.json')));
const { initial_time: NOW } = require('../fixtures/clock.json');

const shift = (iso, milliseconds) => toIso(ms(iso) + milliseconds, minimal.time_zone);
const CHECKOUT = { address_id: 'a-1', card_id: 'c-1', when: { mode: 'asap' }, tip_cents: 200 };
function everyRead(data) {
  const dishes = [...new Set([...[data.dishes.find(listed), data.dishes.find(d => !listed(d)), data.dishes.find(d => groupsOf(d).length), data.dishes.find(d => !onSale(d))].filter(Boolean).map(d => d.id), ...data.restaurants.filter(r => r.popular).slice(0, 1).map(r => popularId(r, 0))])];
  return [
    ['plateway.account.get', {}], ['plateway.cart.get', {}], ['plateway.checkout.preview', CHECKOUT],
    ...data.addresses.flatMap(a => [['plateway.restaurants.search', { address_id: a.id }], ['plateway.restaurants.search', { address_id: a.id, text: 'rice' }]]),
    ...data.restaurants.map(r => ['plateway.restaurants.get', { restaurant_id: r.id }]),
    ...dishes.map(id => ['plateway.menu_items.get', { item_id: id }]),
    ['plateway.orders.list', {}], ['plateway.orders.list', { status: 'submitted' }],
    ...data.orders.filter((o, i, all) => !['delivered', 'cancelled'].includes(o.status) || i === all.length - 1).flatMap(o => [['plateway.orders.get', { order_id: o.id }], ['plateway.orders.cancel.preview', { order_id: o.id }]]),
    ['plateway.orders.get', { order_id: 'o-none' }],
  ];
}

test('Reads of the fixture leave the stored state as it was and equal a read of a full copy, before, at and after every timer', () => {
  const { seen, read } = reader();
  const data = structuredClone(minimal);
  const scheduled = data.orders.filter(o => o.status === 'scheduled');
  assert.ok(scheduled.length > 0, 'the fixture has a scheduled order');
  const moments = [NOW, ...scheduled.flatMap(o => [shift(o.release_at, -1), o.release_at, shift(o.release_at, 1), shift(o.release_at, 21 * 60000)])];
  for (const now of moments) for (const [name, args] of everyRead(data)) read(data, now, name, args);
  assert.deepEqual([...seen.names].sort(), Object.keys(READS).sort());
  assert.deepEqual(Object.keys(READS).sort(), tools.filter(t => t.read_only).map(t => t.name).sort());
  const each = everyRead(data).length;
  assert.deepEqual([seen.reads, seen.not_due, seen.due], [each * moments.length, each * (moments.length - 3 * scheduled.length), each * 3 * scheduled.length]);
});

test('Reads of an order waiting for the restaurant or for its release agree with the full copy on both sides of the limit', () => {
  const { seen, read } = reader('unit');
  for (const when of [undefined, { mode: 'scheduled', delivery_at: '2026-12-04T13:00:00-05:00' }]) {
    const f = placed({ when }), data = f.data(), order = data.orders.find(o => o.id === f.orderId);
    const limit = order.release_at || order.accept_by;
    assert.deepEqual([hasDueTimers(data, shift(limit, -1)), hasDueTimers(data, limit)], [false, true]);
    assert.deepEqual(dueTimers(data, limit).map(t => [t.kind, t.order.id, t.at]), [[order.release_at ? 'release' : 'accept_limit', order.id, limit]]);
    const status = now => read(data, now, 'plateway.orders.get', { order_id: order.id }).result.order.status;
    assert.deepEqual([status(shift(limit, -1)), status(limit)], order.release_at ? ['scheduled', 'submitted'] : ['submitted', 'cancelled']);
    for (const [name, args] of everyRead(data)) for (const now of [shift(limit, -1), limit, shift(limit, 1)]) read(data, now, name, args);
  }
  assert.ok(seen.due > 0 && seen.not_due > 0);
});
