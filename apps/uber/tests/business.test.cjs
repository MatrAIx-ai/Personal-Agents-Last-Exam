'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {fixture} = require('./harness.cjs');
const {replay, scenarios} = require('../examples/replay.cjs');
const {instant} = require('../src/domain.cjs');
const baseline = require('../fixtures/clock.json').initial_time;
const seed = require('../fixtures/minimal.json');
const routeArgs = {origin_id: seed.locations[0].id, destination_id: seed.locations[1].id};
const at = seconds => instant(baseline, seconds);
const quote = f => f.call('uber.quotes.create', routeArgs).quote;
const request = f => f.call('uber.rides.request', {quote_id: quote(f).id}).trip;
function event(f, trip, status, seconds) {
  return f.event({event_id: 'test-' + status, at: at(seconds), operation: 'uber.ride.transition',
    payload: {trip_id: trip.id, status, ...(status === 'matched' ? {driver_id: seed.config.driver_id} : {})}});
}
function rejected(f, fn, code) {
  const before = f.snapshot(); assert.throws(fn, error => error.code === code);
  assert.deepEqual(f.snapshot(), before, 'Failure must preserve data and virtual time');
}
for (const scenario of scenarios) test(scenario.id + ': identical replay yields identical business state and time', async () => {
  const first = await replay(fixture(), scenario), second = await replay(fixture(), scenario);
  assert.deepEqual(second, first);
});
test('quote expiration is exclusive; directed routes and invalid endpoints are checked', () => {
  const f = fixture(), q = quote(f);
  f.advance(at(180)); rejected(f, () => f.call('uber.rides.request', {quote_id: q.id}), 'quote_expired');
  rejected(f, () => f.call('uber.quotes.create', {...routeArgs, destination_id: routeArgs.origin_id}), 'route_unavailable');
  rejected(f, () => f.call('uber.quotes.create', {...routeArgs, origin_id: 'missing'}), 'not_found');
  const reverse = f.call('uber.quotes.create', {origin_id: routeArgs.destination_id, destination_id: routeArgs.origin_id}).quote;
  assert.equal(reverse.distance_m, 5112.1); assert.notEqual(reverse.distance_m, q.distance_m);
});
test('a quote creates one trip and the rider cannot hold two active trips', () => {
  const f = fixture(), q = quote(f); f.call('uber.rides.request', {quote_id: q.id});
  rejected(f, () => f.call('uber.rides.request', {quote_id: q.id}), 'quote_used');
  const q2 = quote(f); rejected(f, () => f.call('uber.rides.request', {quote_id: q2.id}), 'active_trip');
});
test('fee changes require renewed consent and cancellation settles once', () => {
  const f = fixture(), trip = request(f); event(f, trip, 'matched', 30);
  f.advance(at(150)); assert.equal(f.call('uber.rides.cancel_preview', {id: trip.id}).preview.fee_cents, 0);
  f.advance(at(151)); rejected(f, () => f.call('uber.rides.cancel', {id: trip.id, accepted_fee_cents: 0, reason: 'Changed plans'}), 'fee_changed');
  const out = f.call('uber.rides.cancel', {id: trip.id, accepted_fee_cents: 500, reason: 'Changed plans'});
  assert.equal(out.receipt.amount_cents, 500);
  rejected(f, () => f.call('uber.rides.cancel', {id: trip.id, accepted_fee_cents: 500, reason: 'Again'}), 'invalid_transition');
  rejected(f, () => event(f, trip, 'arriving', 152), 'invalid_transition');
  assert.equal(f.data.receipts.length, 1);
});
test('pre-match cancellation is free and terminal', () => {
  const f = fixture(), trip = request(f); f.advance(at(300));
  const out = f.call('uber.rides.cancel', {id: trip.id, accepted_fee_cents: 0, reason: 'No longer needed'});
  assert.equal(out.receipt.payment_status, 'not_charged'); assert.equal(out.trip.driver_id, null);
});
test('state skipping, early arrival/completion and cancelling an ongoing trip are rejected', () => {
  const f = fixture(), trip = request(f);
  rejected(f, () => event(f, trip, 'arrived', 10), 'invalid_transition');
  event(f, trip, 'matched', 30); event(f, trip, 'arriving', 60);
  rejected(f, () => event(f, trip, 'arrived', 209), 'invalid_event');
  event(f, trip, 'arrived', 210); event(f, trip, 'in_progress', 240);
  rejected(f, () => f.call('uber.rides.cancel', {id: trip.id, accepted_fee_cents: 500, reason: 'Too late'}), 'invalid_transition');
  rejected(f, () => event(f, trip, 'completed', 666), 'invalid_event'); event(f, trip, 'completed', 667);
  rejected(f, () => event(f, trip, 'completed', 668), 'invalid_transition');
});
test('supply and driver identity guard matching; supply changes do not cancel a matched ride', () => {
  const f = fixture(), trip = request(f);
  rejected(f, () => event(f, trip, 'unavailable', 1), 'invalid_event');
  f.event({event_id: 'no-cars', at: at(1), operation: 'uber.supply.set', payload: {available: false}});
  rejected(f, () => event(f, trip, 'matched', 30), 'unavailable');
  f.event({event_id: 'cars', at: at(2), operation: 'uber.supply.set', payload: {available: true}});
  rejected(f, () => f.event({event_id: 'bad-driver', at: at(3), operation: 'uber.ride.transition', payload: {trip_id: trip.id, status: 'matched', driver_id: 'stranger'}}), 'invalid_event');
  event(f, trip, 'matched', 30);
  f.event({event_id: 'no-more-cars', at: at(31), operation: 'uber.supply.set', payload: {available: false}});
  event(f, trip, 'arriving', 60);
});
test('seed validation rejects tampered ownership, history, fare and duplicate settlement', async () => {
  const f = fixture(); await replay(f, scenarios[0]);
  for (const mutate of [d => {d.account_id = 'other';}, d => {d.trips[0].history[1].actor = 'rider';}, d => {d.quotes[0].fare_cents++;}, d => {d.receipts.push({...d.receipts[0], id: 'another'});}, d => {d.trips[0].history[1].at = at(800); }]) {
    const bad = f.data; mutate(bad); assert.throws(() => f.validate(bad), error => error.code === 'invalid_seed');
  }
});
test('only explicitly enabled offline endpoints can be quoted; source provenance stays provisional', () => {
  const f = fixture(), original = f.data.locations;
  quote(f); assert.deepEqual(f.data.locations, original);
  assert.ok(original.every(l => l.source_bookable === false && l.endpoint_status === 'provisional'));
  const data = f.data; data.locations[0].simulation_enabled = false;
  assert.throws(() => require('../plugin.cjs').handleTool(f.ctx, data, 'uber.quotes.create', routeArgs), error => error.code === 'location_unavailable');
});

test('fare components use cents, sum to the total, and enforce the minimum', () => {
  const {fareBreakdown} = require('../src/domain.cjs');
  const normal = fareBreakdown(seed.config, seed.routes[0]);
  assert.deepEqual(normal.lines.map(l => l.amount_cents), [300, 745, 178, 0]);
  assert.equal(normal.total_cents, 1223);
  const short = fareBreakdown(seed.config, {distance_m: 10, baseline_duration_s: 1});
  assert.equal(short.total_cents, 700);
  for (const fare of [normal, short, fareBreakdown(seed.config, {distance_m: 999.9, baseline_duration_s: 60.1})]) {
    assert.equal(fare.lines.reduce((sum, l) => sum + l.amount_cents, 0), fare.total_cents);
    assert.ok(fare.lines.every(l => Number.isInteger(l.amount_cents) && l.amount_cents >= 0));
  }
});
test('completed receipts retain the quoted breakdown and tampering is rejected', async () => {
  const f = fixture(); await replay(f, scenarios[0]);
  assert.deepEqual(f.data.receipts[0].fare_breakdown, f.data.quotes[0].fare_breakdown);
  const bad = f.data; bad.receipts[0].fare_breakdown.lines[0].amount_cents++;
  assert.throws(() => f.validate(bad), error => error.code === 'invalid_seed');
});

test('trusted demo driver completes the same four business outcomes without wall-clock business time', async () => {
  const {nextAction} = require('../scripts/demo-driver.cjs');
  for (const scenario of scenarios) {
    const f = fixture(); request(f);
    for (let i = 0; i < 20; i++) {
      const state = f.snapshot(), action = nextAction({...state, epoch: 1}, scenario.id);
      if (action?.name === 'env.apply_event') f.event(action.args.event);
      else if (action) f.advance(action.args.virtual_now);
      else {
        const trip = f.data.trips.at(-1);
        if (['free-cancellation', 'paid-cancellation'].includes(scenario.id) && trip.status === 'arriving') {
          const cost = f.call('uber.rides.cancel_preview', {id: trip.id}).preview.fee_cents;
          f.call('uber.rides.cancel', {id: trip.id, accepted_fee_cents: cost, reason: 'Plans changed'}); break;
        }
        if (trip.status === 'unavailable') { request(f); continue; }
        break;
      }
    }
    assert.deepEqual(f.data.trips.map(t => t.status), scenario.expected.statuses);
    assert.deepEqual(f.data.receipts.map(r => r.amount_cents), scenario.expected.receipts_cents);
  }
});

test('68-place pilot covers every directed pair and preserves provisional source status', () => {
  const pilot = require('../fixtures/chicago-pilot.json'), fs = require('node:fs'), path = require('node:path');
  const {price} = require('../src/domain.cjs');
  const f = fixture(); f.validate(pilot);
  assert.equal(pilot.locations.length, 68); assert.equal(pilot.routes.length, 68 * 67);
  assert.equal(new Set(pilot.routes.map(r => r.origin_id + '/' + r.destination_id)).size, 4556);
  assert.ok(pilot.locations.every(l => l.source_bookable === false && l.endpoint_status === 'provisional' && l.simulation_enabled));
  for (const location of pilot.locations) {
    const graphics = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../gui/maps', location.id + '.json'), 'utf8'));
    assert.equal(Object.keys(graphics).length, 67);
    for (const route of pilot.routes.filter(r => r.origin_id === location.id)) {
      assert.ok(graphics[route.destination_id]);
      assert.ok(Number.isInteger(price(pilot.config, route)) && price(pilot.config, route) >= pilot.config.minimum_fare_cents);
    }
  }
});

test('ride products preserve exact quoted cents through settlement and reject altered product prices', () => {
  const {products, amount} = require('../gui/ride-products.js');
  for (const product of products) {
    const f = fixture();
    const base = quote(f);
    const q = f.call('uber.quotes.create', {...routeArgs, ride_type: product.id}).quote;
    assert.equal(q.ride_type, product.id);
    assert.equal(q.fare_cents, amount(base.fare_cents, product.id));
    assert.equal(q.fare_breakdown.lines.reduce((n, line) => n + line.amount_cents, 0), q.fare_cents);
    const trip = f.call('uber.rides.request', {quote_id: q.id}).trip;
    event(f, trip, 'matched', 30); event(f, trip, 'arriving', 60); event(f, trip, 'arrived', 210);
    event(f, trip, 'in_progress', 240); event(f, trip, 'completed', 240 + q.duration_s);
    assert.equal(f.data.receipts.length, 1);
    assert.deepEqual(f.data.receipts[0].fare_breakdown, q.fare_breakdown);
    const altered = f.data; altered.quotes.at(-1).ride_type = product.id === 'black' ? 'standard' : 'black';
    assert.throws(() => f.validate(altered), /pricing/);
  }
});
