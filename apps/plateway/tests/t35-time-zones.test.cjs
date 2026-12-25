'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./harness.cjs');
const { baseSeed, manySeed, week } = require('./seeds.cjs');
const { placed, ev, order, stored, checkout, NOW } = require('./flows.cjs');
const plugin = require('../plugin.cjs');
const binding = require('../fixtures/binding.json');

const PACIFIC = 'America/Los_Angeles';
const HOURS = week([['10:00', '21:00']]);
const coasts = (change = () => {}) => {
  const seed = baseSeed();
  seed.zones.push({ id: 'z-3', name: 'Los Angeles', city: 'Los Angeles', state: 'CA', tax_percent: 8, time_zone: PACIFIC });
  seed.addresses.push({ id: 'a-4', label: 'Coast', line1: '5 Dune Walk', zone_id: 'z-3' });
  seed.restaurants[0].hours = HOURS;
  seed.restaurants.push({ ...structuredClone(seed.restaurants[0]), id: 'r-3', name: 'Basil Row West', city: 'Los Angeles', state: 'CA', prep_minutes: 15, zones: [{ zone_id: 'z-3', travel_minutes: 10 }] });
  seed.dishes.push({ id: 'mi-9', restaurant_id: 'r-3', name: 'Rice Bowl', section: 'Popular items', price_cents: 1500 });
  change(seed);
  return seed;
};
const status = (f, restaurant_id) => f.call('plateway.restaurants.get', { restaurant_id }).restaurant.status;
const open = (f, city) => f.call('plateway.restaurants.search', { city, open_now: true }).restaurants.map(r => r.id);
const west = iso => checkout({ address_id: 'a-4', ...(iso ? { when: { mode: 'scheduled', delivery_at: iso } } : {}) });

test('T35 two stores with the same hours on two coasts: at 11:30 in New York one is open and the other is not', () => {
  const f = fixture({ seed: coasts(), now: NOW });
  assert.deepEqual([status(f, 'r-1'), status(f, 'r-3')], ['open', 'closed']);
  assert.deepEqual([open(f, 'New York'), open(f, 'Los Angeles')], [['r-1'], []]);
  assert.deepEqual(['r-1', 'r-3'].map(id => f.call('plateway.restaurants.get', { restaurant_id: id }).restaurant.time_zone), ['America/New_York', PACIFIC]);
  f.setNow('2026-12-04T23:30:00-05:00');
  assert.deepEqual([status(f, 'r-1'), status(f, 'r-3')], ['closed', 'open']);
  assert.deepEqual([open(f, 'New York'), open(f, 'Los Angeles')], [['r-2'], ['r-3']]);
});

test('T35 ordering and scheduling follow the store\'s own clock', () => {
  const f = fixture({ seed: coasts(), now: NOW });
  f.call('plateway.cart.add_item', { item_id: 'mi-9', option_ids: [], quantity: 1 });
  assert.equal(f.call('plateway.checkout.preview', west()).status, 'restaurant_closed');
  assert.equal(f.call('plateway.checkout.preview', west('2026-12-04T13:15:00-05:00')).status, 'delivery_time_unavailable', 'the kitchen would start at 9:50 there');
  assert.equal(f.call('plateway.checkout.preview', west('2026-12-04T13:30:00-05:00')).status, 'ok', 'the kitchen starts at 10:05 there');
  assert.equal(f.call('plateway.checkout.preview', west('2026-12-04T23:45:00-05:00')).status, 'ok', 'late in New York is evening there');
  f.setNow('2026-12-04T13:00:00-05:00');
  assert.equal(f.call('plateway.checkout.preview', west()).status, 'ok');
});

test('T35 a scheduled order is released by the store\'s clock, and its own times stay in the account\'s time zone', () => {
  const make = () => {
    const f = fixture({ seed: coasts(), now: NOW }), args = west('2026-12-04T23:45:00-05:00');
    f.call('plateway.cart.add_item', { item_id: 'mi-9', option_ids: [], quantity: 1 });
    f.orderId = f.call('plateway.orders.place', { ...args, token: f.call('plateway.checkout.preview', args).token }).order_id;
    return f;
  };
  const f = make(), o = order(f);
  assert.deepEqual([o.status, o.delivery_at, o.release_at], ['scheduled', '2026-12-04T23:45:00-05:00', '2026-12-04T23:20:00-05:00']);
  assert.match(f.data().notices[0].body, /placed at 11:30 AM for delivery at 11:45 PM\./);
  f.event(ev('menu_item.price_changed', '2026-12-04T23:21:00-05:00', { item_id: 'mi-1', price_cents: 700 }));
  assert.deepEqual([stored(f).status, stored(f).submitted_at], ['submitted', '2026-12-04T23:20:00-05:00']);
  const g = make();
  g.event(ev('restaurant.hours_changed', '2026-12-04T12:00:00-05:00', { restaurant_id: 'r-3', hours: week([['10:00', '20:15']]) }));
  g.event(ev('menu_item.price_changed', '2026-12-04T23:21:00-05:00', { item_id: 'mi-1', price_cents: 700 }));
  assert.deepEqual([stored(g).status, stored(g).cancellation.reason], ['cancelled', 'closed_at_release']);
});

test('T35 one restaurant has one time zone, and every zone names a known one', () => {
  const ctx = { app_id: 'plateway', virtual_now: NOW, binding };
  const invalid = (change, message) => assert.throws(() => plugin.validateSeed(ctx, coasts(change)), e => e.code === 'invalid_seed' && message.test(e.message));
  plugin.validateSeed(ctx, coasts());
  invalid(s => { s.restaurants[0].zones.push({ zone_id: 'z-3', travel_minutes: 60 }); }, /r-1 .*time zone/);
  invalid(s => { s.zones[0].time_zone = 'Mars/Phobos'; }, /Unknown time zone/);
  plugin.validateSeed(ctx, coasts(s => { s.zones[0].time_zone = 'America/New_York'; }));
});

test('T35 a search over 2,000 restaurants in four time zones takes under 100 ms and tells open from closed in each', () => {
  const data = manySeed({ restaurants: 2000, dishes: 9000, cities: 13, hours: 1 }), ctx = { app_id: 'plateway', virtual_now: NOW, binding };
  assert.equal(new Set(data.zones.map(z => z.time_zone || data.time_zone)).size, 4);
  const find = args => plugin.handleTool(ctx, data, 'plateway.restaurants.search', args).result;
  let best = Infinity;
  for (let i = 0; i < 5; i += 1) { const start = process.hrtime.bigint(); find({ city: 'New York', text: 'chicken', open_now: true, facets: true }); best = Math.min(best, Number(process.hrtime.bigint() - start) / 1e6); }
  assert.ok(best < 100, 'took ' + best.toFixed(1) + ' ms');
  assert.ok(find({ city: 'New York', open_now: true }).total > 0);
  assert.equal(find({ city: 'Los Angeles', open_now: true }).total, 0, 'at 8:30 there nothing opens before 11');
});
