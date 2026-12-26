'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./harness.cjs');
const { baseSeed, deliveredOrder } = require('./seeds.cjs');
const { placed, ev, order, checkout, NOW } = require('./flows.cjs');
const { totals, taxOn, servicePercent, SERVICE_PERCENT, SERVICE_PERCENT_FROM, SERVICE_MINIMUM } = require('../src/pricing.cjs');
const plugin = require('../plugin.cjs');
const binding = require('../fixtures/binding.json');

const line = subtotal_cents => ({ subtotal_cents });
const NEW_YORK = { tax_percent: 0, service_fee_percent: 17 }, BOSTON = { tax_percent: 0 };
const CHANGE = '2026-09-19T06:00:00-04:00', JUST_BEFORE = '2026-09-19T05:59:59-04:00';
const wide = (rates = {}) => { const seed = baseSeed(); for (const z of seed.zones) if (rates[z.id] !== undefined) z.tax_percent = rates[z.id]; seed.restaurants[0].zones.push({ zone_id: 'z-9', travel_minutes: 40 }); return seed; };
const twoCities = () => { const seed = baseSeed(), boston = seed.zones[1]; Object.assign(boston, { name: 'Boston', city: 'Boston', state: 'MA' }); delete boston.service_fee_percent; return seed; };

test('T34 the saved checkout of a $5.29 dish: service fee $2.55, estimated tax $0.59 at 7.5% of both, $10.92 with its fee and tip, and no small-order fee', () => {
  assert.deepEqual(totals([line(529)], 49, 200, NOW, { tax_percent: 7.5 }), { subtotal_cents: 529, tax_cents: 59, service_cents: 255, delivery_cents: 49, tip_cents: 200, total_cents: 1092 });
});

test('T34 the service fee is the rate that the pages of the address\'s city publish at that date, of the subtotal and at least $2.55', () => {
  assert.deepEqual([SERVICE_MINIMUM, SERVICE_PERCENT, SERVICE_PERCENT_FROM], [255, 15, CHANGE]);
  for (const [at, zone, percent, last] of [['2025-06-01T12:00:00-04:00', NEW_YORK, 15, 1703], [JUST_BEFORE, NEW_YORK, 15, 1703], [CHANGE, NEW_YORK, 17, 1502], [NOW, NEW_YORK, 17, 1502], ['2025-06-01T12:00:00-04:00', BOSTON, 15, 1703], [NOW, BOSTON, 15, 1703], [NOW, { tax_percent: 0, service_fee_percent: 12 }, 12, 2129]]) {
    assert.equal(servicePercent(at, zone), percent);
    assert.deepEqual([1, last, last + 1, 4000].map(s => totals([line(s)], 0, 0, at, zone).service_cents), [255, 255, 256, 40 * percent], at);
  }
  assert.throws(() => totals([line(4000)], 0, 0, NOW), /need the zone/);
});

test('T34 the same cart at the same time costs 17% for an address in New York and 15% for one in Boston', () => {
  const f = fixture({ seed: twoCities(), now: NOW });
  assert.deepEqual(f.call('plateway.restaurants.get', { restaurant_id: 'r-1' }).restaurant.zones, [{ zone_id: 'z-1', travel_minutes: 15, service_fee_percent: 17, service_fee_published: true }, { zone_id: 'z-2', travel_minutes: 25, service_fee_percent: 15, service_fee_published: false }]);
  f.call('plateway.cart.add_item', { item_id: 'mi-2', option_ids: [], quantity: 2 });
  const charged = ['a-1', 'a-2'].map(address_id => f.call('plateway.checkout.preview', checkout({ address_id }))).map(p => [p.fees.service_cents, p.tax_cents, p.total_cents]);
  assert.deepEqual(charged, [[425, 234, 2500 + 299 + 425 + 234 + 200], [375, 230, 2500 + 299 + 375 + 230 + 200]]);
  const args = checkout({ address_id: 'a-2' }), done = f.call('plateway.orders.place', { ...args, token: f.call('plateway.checkout.preview', args).token });
  assert.deepEqual([done.status, order(f, done.order_id).fees.service_cents, /Service Fee \$3\.75/.test(f.data().notices[0].body)], ['committed', 375, true]);
  plugin.validateSeed({ app_id: 'plateway', virtual_now: NOW, binding }, f.data());
});

test('T34 an order in New York pays 15% before the change of the rate and 17% from it on, and an address in Boston 15% on both sides', () => {
  const pay = (now, address_id) => {
    const seed = twoCities(), args = checkout({ address_id });
    delete seed.restaurants[0].hours;
    const f = fixture({ seed, now });
    f.call('plateway.cart.add_item', { item_id: 'mi-2', option_ids: [], quantity: 2 });
    const { order_id } = f.call('plateway.orders.place', { ...args, token: f.call('plateway.checkout.preview', args).token });
    return order(f, order_id).fees.service_cents;
  };
  assert.deepEqual([JUST_BEFORE, CHANGE].map(now => ['a-1', 'a-2'].map(id => pay(now, id))), [[375, 375], [425, 375]]);
});

test('T34 the tax is rounded once, half up, on the dishes and the service fee, at rates of up to three decimals', () => {
  assert.deepEqual([[400, 8.875], [399, 8.875], [0, 8.875], [1000, 6.25], [1000, 0], [10000, 10.35]].map(([cents, percent]) => taxOn(cents, percent)), [36, 35, 0, 63, 0, 1035]);
  const three = totals([line(607), line(607), line(1250)], 0, 0, NOW, { tax_percent: 8.875, service_fee_percent: 17 });
  assert.deepEqual([three.subtotal_cents, three.service_cents, three.tax_cents], [2464, 419, taxOn(2883, 8.875)]);
});

test('T34 the preview charges the rate of the address\'s own city', () => {
  const f = fixture({ seed: wide({ 'z-1': 8.875, 'z-9': 4 }), now: NOW });
  f.call('plateway.cart.add_item', { item_id: 'mi-2', option_ids: [], quantity: 2 });
  const home = f.call('plateway.checkout.preview', checkout()), cabin = f.call('plateway.checkout.preview', checkout({ address_id: 'a-9' }));
  assert.deepEqual([home.fees, home.tax_cents, home.lines[0].tax_cents], [{ delivery_cents: 299, service_cents: 425 }, 260, 222]);
  assert.deepEqual([cabin.fees, cabin.tax_cents, cabin.lines[0].tax_cents], [{ delivery_cents: 299, service_cents: 375 }, 115, 100]);
  assert.deepEqual([home.total_cents, cabin.total_cents], [2500 + 299 + 425 + 260 + 200, 2500 + 299 + 375 + 115 + 200]);
  assert.notEqual(home.token, cabin.token);
});

test('T34 a refunded dish gives back its price and its own tax; the service fee and its tax come back only with the whole order', () => {
  const f = placed({ items: [['mi-1', ['op-1']], ['mi-2', []]] }), o = order(f);
  assert.deepEqual([o.subtotal_cents, o.fees.service_cents, o.tax_cents, o.lines.map(l => l.tax_cents)], [1857, 316, 174, [49, 100]]);
  f.event(ev('order.item_unavailable', '2026-12-04T11:35:00-05:00', { order_id: 'o-1', line_id: 'ol-1' }));
  assert.equal(order(f).refunded_cents, 607 + 49);
  f.event(ev('order.rejected', '2026-12-04T11:36:00-05:00', { order_id: 'o-1' }));
  assert.equal(order(f).refunded_cents, o.charge.amount_cents);
  const g = placed();
  g.event(ev('order.accepted', '2026-12-04T11:36:00-05:00', { order_id: 'o-1' }));
  assert.deepEqual((({ refund_cents, kept_cents }) => [refund_cents, kept_cents])(g.call('plateway.orders.cancel.preview', { order_id: 'o-1' })), [499, 1587]);
});

test('T34 a stored order must recompute at the tax and service-fee rates of its own address', () => {
  const ctx = { app_id: 'plateway', virtual_now: NOW, binding };
  const booked = (placed_at, percent) => {
    const service_cents = Math.round(2500 * percent / 100), tax_cents = Math.round((2500 + service_cents) * 0.08), total_cents = 2500 + 299 + service_cents + tax_cents + 200;
    const o = deliveredOrder({ fees: { delivery_cents: 299, service_cents }, subtotal_cents: 2500, tax_cents, total_cents });
    const move = iso => iso && placed_at.slice(0, 10) + iso.slice(10, 19) + placed_at.slice(19);
    o.lines = [{ ...o.lines[0], item_id: 'mi-2', name: 'Green Curry', options: [], quantity: 2, unit_price_cents: 1250, subtotal_cents: 2500, tax_cents: 200 }];
    for (const k of ['placed_at', 'submitted_at', 'accept_by', 'estimated_delivery_at', 'delivered_at']) o[k] = move(o[k]);
    o.charge = { ...o.charge, amount_cents: total_cents, at: move(o.charge.at) }; o.timeline = o.timeline.map(t => ({ ...t, at: move(t.at) }));
    return o;
  };
  const load = (o, change = () => {}) => { const seed = baseSeed(); seed.orders.push(o); change(seed); return () => plugin.validateSeed(ctx, seed); };
  const after = '2026-12-03T00:00:00-05:00', before = '2026-06-03T00:00:00-04:00', refused = run => assert.throws(run, e => e.code === 'invalid_seed' && /charge does not equal its recomputed total/.test(e.message));
  load(booked(after, 17))(); load(booked(before, 15))();
  refused(load(booked(after, 15)));
  refused(load(booked(before, 17)));
  refused(load(booked(after, 17), seed => { delete seed.zones[0].service_fee_percent; }));
  load(booked(after, 15), seed => { delete seed.zones[0].service_fee_percent; })();
  refused(load(booked(after, 17), seed => { seed.zones[0].tax_percent = 8.875; }));
});

test('T34 receipts and notices use the words of the source and name no small-order fee', () => {
  const f = placed({ items: [['mi-1', ['op-1']]] }), body = f.data().notices[0].body;
  assert.deepEqual(body.split('\n').slice(-6), ['Subtotal $6.07', 'Delivery Fee $2.99', 'Service Fee $2.55', 'Tax $0.69', 'Tip $2.00', 'Total $14.30']);
  assert.ok(!/small/i.test(body));
  const get = f.call('plateway.restaurants.get', { restaurant_id: 'r-1' }).restaurant;
  assert.deepEqual([get.service_fee_minimum_cents, get.zones.map(z => z.service_fee_percent)], [255, [17, 17]]);
});
