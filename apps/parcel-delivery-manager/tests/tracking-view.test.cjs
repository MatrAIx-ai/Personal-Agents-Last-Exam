'use strict';
// What a tracking page needs and the App answers: where a parcel stands and the date that
// matters next, how far each pickup point is, where a delivered parcel was left, and the run
// clock the answer was computed at. Fixture clock: 2026-03-02T14:00Z (09:00 in Detroit).
// Maya's home is 180 m from P01, 870 m from P03 and 1,480 m from P02.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, rejects, ev, submit, decide, authorize, actAs} = require('./harness.cjs');
const {distance} = require('../src/common.cjs');
const {tracking} = require('../scripts/build-fixtures.cjs');

const get = (f, id) => f.call('shipments.get', {id}).shipment;
const row = (f, id) => f.call('shipments.list', {include_closed: true}).items.find(x => x.id === id);
const points = (f, args = {}) => f.call('points.list', args).items;
const variant = mutate => { const seed = fixture().data; mutate(seed); return seed; };
const deliver = (f, fields = {}) => {
  f.event(ev('transit_update', '2026-03-04T13:00:00Z', {shipment_id: 'S001', plan_revision: 1, status: 'out_for_delivery', estimated_delivery: '2026-03-04'}));
  f.event(ev('delivered', '2026-03-04T17:20:00Z', {shipment_id: 'S001', plan_revision: 1, ...fields}));
};

test('distance is straight-line, symmetric, zero at the same place and rounded to ten metres', () => {
  const home = {lat: 45.7407, lon: -87.0729}, counter = {lat: 45.7401, lon: -87.0707}, lake = {lat: 45.9599, lon: -87.112};
  assert.deepEqual([distance(home, home), distance(home, counter), distance(counter, home), distance(home, lake)], [0, 180, 180, 24560]);
  // One degree of latitude is about 111.2 km everywhere; one degree of longitude shrinks with latitude.
  assert.deepEqual([distance({lat: 0, lon: 0}, {lat: 1, lon: 0}), distance({lat: 0, lon: 0}, {lat: 0, lon: 1}), distance({lat: 60, lon: 0}, {lat: 60, lon: 1})], [111190, 111190, 55600]);
  assert.equal(distance({lat: -33.9, lon: 151.2}, {lat: 51.5, lon: -0.1}), distance({lat: 51.5, lon: -0.1}, {lat: -33.9, lon: 151.2}), 'Across both hemispheres');
});

test('pickup points are listed nearest first from one of the person\'s own addresses', () => {
  const f = fixture();
  assert.deepEqual(points(f).map(p => [p.id, p.distance_m]), [['P01', null], ['P02', null], ['P03', null]], 'Without an address: directory order and no distance');
  assert.deepEqual(points(f, {near_address_id: 'addr-maya-home'}).map(p => [p.id, p.distance_m]), [['P01', 180], ['P03', 870], ['P02', 1480]]);
  assert.deepEqual(points(f, {near_address_id: 'addr-maya-work'}).map(p => [p.id, p.distance_m]), [['P02', 30], ['P01', 1380], ['P03', 1740]]);
  // An unverified or restricted address is still the person's own and still a place to measure from.
  assert.deepEqual(points(f, {near_address_id: 'addr-maya-cottage'}).map(p => p.id), ['P02', 'P01', 'P03']);
  // Filters apply first; the order is still by distance.
  assert.deepEqual(points(f, {near_address_id: 'addr-maya-home', accessible_only: true}).map(p => p.id), ['P01', 'P03']);
  assert.deepEqual(points(f, {near_address_id: 'addr-maya-home', query: 'locker'}).map(p => [p.id, p.distance_m]), [['P02', 1480]]);
  // Every point carries its coordinates, and the address book carries the addresses' own.
  assert.deepEqual(points(f)[0].location, {lat: 45.7401, lon: -87.0707});
  assert.deepEqual(f.call('addresses.list').items.find(a => a.id === 'addr-maya-home').location, {lat: 45.7407, lon: -87.0729});
  // Somebody else's address, or none at all, is refused the same way and changes nothing.
  for (const id of ['addr-alex-home', 'addr-nobody']) rejects(f, () => points(f, {near_address_id: id}), 'not_found', /does not exist in this account/);
  // A collector measures from their own address, never from the recipient's.
  const alex = actAs(f, 'person-alex');
  assert.deepEqual(points(alex, {near_address_id: 'addr-alex-home'}).map(p => [p.id, p.distance_m]), [['P01', 200], ['P03', 890], ['P02', 1480]]);
  rejects(alex, () => points(alex, {near_address_id: 'addr-maya-home'}), 'not_found');
  // Equal distances fall back to the ID, so the order never depends on the directory's.
  const twin = fixture({seed: variant(d => { d.pickup_points.find(p => p.id === 'P03').location = {...d.pickup_points.find(p => p.id === 'P01').location}; d.pickup_points.reverse(); })});
  assert.deepEqual(points(twin, {near_address_id: 'addr-maya-home'}).map(p => p.id), ['P01', 'P03', 'P02']);
  // The parcel's own point is shown without a distance: no address was named.
  assert.equal(get(f, 'S002').point.distance_m, null);
});

test('a delivered parcel says where it was left and who signed, as far as the carrier said', () => {
  const left = fixture();
  assert.deepEqual([get(left, 'S001').received, row(left, 'S001').received, row(left, 'S001').completed_at], [null, null, null], 'Nothing before delivery');
  deliver(left, {left_at: 'front door'});
  const s = get(left, 'S001');
  assert.deepEqual([s.status, s.received, s.completed_at], ['delivered', {left_at: 'front door', signed_by: null}, '2026-03-04T17:20:00Z']);
  assert.deepEqual([row(left, 'S001').received, row(left, 'S001').completed_at], [{left_at: 'front door', signed_by: null}, '2026-03-04T17:20:00Z']);
  assert.equal(s.timeline.at(-1).summary, 'Delivered to Home. Left at: front door.');
  assert.equal(left.call('notices.list', {shipment_id: 'S001'}).items.at(-1).message, 'Your parcel from Cedar & Loom (Wool blanket) was delivered. Left at: front door.');

  const signed = fixture();
  deliver(signed, {signed_by: 'M. Chen'});
  assert.deepEqual(get(signed, 'S001').received, {left_at: null, signed_by: 'M. Chen'});
  assert.equal(get(signed, 'S001').timeline.at(-1).summary, 'Delivered to Home. Signed for by M. Chen.');

  const both = fixture();
  deliver(both, {left_at: 'reception desk', signed_by: 'R. Lavoie'});
  assert.equal(get(both, 'S001').timeline.at(-1).summary, 'Delivered to Home. Left at: reception desk. Signed for by R. Lavoie.');
  assert.equal(both.call('notices.list', {shipment_id: 'S001'}).items.at(-1).message, 'Your parcel from Cedar & Loom (Wool blanket) was delivered. Left at: reception desk. Signed for by R. Lavoie.');

  // The carrier may say nothing, with the fields absent or empty; the parcel is delivered all the same.
  for (const fields of [{}, {left_at: null, signed_by: null}]) {
    const plain = fixture();
    deliver(plain, fields);
    assert.deepEqual([get(plain, 'S001').received, get(plain, 'S001').timeline.at(-1).summary], [{left_at: null, signed_by: null}, 'Delivered to Home.']);
    assert.equal(plain.call('notices.list', {shipment_id: 'S001'}).items.at(-1).message, 'Your parcel from Cedar & Loom (Wool blanket) was delivered.');
  }
  // The event's text is bounded like every other carrier text.
  const f = fixture();
  assert.throws(() => deliver(f, {left_at: ''}), /Event schema/);
  assert.throws(() => f.event(ev('delivered', '2026-03-04T17:20:00Z', {shipment_id: 'S001', plan_revision: 1, left_at: 'x'.repeat(81)})), /Event schema/);
});

test('a receipt belongs to delivered parcels and to nothing else', () => {
  const stored = mutate => () => fixture({seed: variant(mutate)});
  assert.throws(stored(d => { d.shipments.find(s => s.id === 'S001').received = {left_at: 'porch', signed_by: null}; }), /delivery receipt must match a delivered status/);
  const done = fixture();
  deliver(done, {left_at: 'porch'});
  assert.throws(() => fixture({seed: {...done.data, shipments: done.data.shipments.map(s => (s.id === 'S001' ? {...s, received: null} : s))}, virtual_now: done.ctx.virtual_now}), /delivery receipt must match a delivered status/);
  // A collected parcel has no receipt: its handoff is the pass that was used.
  const collected = fixture();
  collected.event(ev('collected', '2026-03-02T15:00:00Z', {shipment_id: 'S002', point_id: 'P01', pickup_epoch: 1, collector_person_id: 'person-maya', pass_code: 'K7QM-4R2X'}));
  assert.deepEqual([get(collected, 'S002').status, get(collected, 'S002').received, row(collected, 'S002').completed_at], ['collected', null, '2026-03-02T15:00:00Z']);
});

test('a list row carries the date that matters next for every kind of parcel', () => {
  const f = fixture();
  assert.deepEqual([row(f, 'S001').estimated_delivery, row(f, 'S001').point_id, row(f, 'S001').deadlines], ['2026-03-04', null, []]);
  assert.deepEqual([row(f, 'S002').estimated_delivery, row(f, 'S002').point_id, row(f, 'S002').deadlines],
    [null, 'P01', [{kind: 'pickup', at: '2026-03-04T15:00:00Z', passed: false}]]);
  // On hold: the day the hold ends, as the instant that day starts in the carrier's zone.
  decide(f, '2026-03-02T16:00:00Z', 'S001', submit(f, 'S001', {kind: 'hold', hold_until: '2026-03-08'}), 1);
  assert.deepEqual([row(f, 'S001').plan_mode, row(f, 'S001').estimated_delivery, row(f, 'S001').deadlines], ['hold', null, [{kind: 'hold_end', at: '2026-03-08T05:00:00.000Z', passed: false}]]);
  // After a failed attempt: the deadline for choosing.
  const failed = fixture();
  failed.event(ev('delivery_failed', '2026-03-04T19:00:00Z', {shipment_id: 'S001', plan_revision: 1, reason: 'Nobody was available to receive the parcel.'}));
  assert.deepEqual(row(failed, 'S001').deadlines, [{kind: 'failure_action', at: '2026-03-06T19:00:00.000Z', passed: false}]);
  failed.advance('2026-03-06T19:00:00Z');
  assert.deepEqual([row(failed, 'S001').deadlines[0].passed, row(failed, 'S001').deadline_passed], [true, true]);
  // On its way to a point: the point is named before the parcel is there, and there is no deadline yet.
  const redirected = fixture();
  decide(redirected, '2026-03-02T16:00:00Z', 'S001', submit(redirected, 'S001', {kind: 'redirect', point_id: 'P03'}), 1);
  assert.deepEqual([row(redirected, 'S001').plan_mode, row(redirected, 'S001').point_id, row(redirected, 'S001').pickup_deadline, row(redirected, 'S001').deadlines], ['pickup', 'P03', null, []]);
});

test('a collector\'s row names the pickup point and its deadline and nothing about the delivery', () => {
  const f = fixture();
  authorize(f, 'S002', {collector_person_id: 'person-alex', expires_at: '2026-03-03T23:00:00Z'});
  const alex = actAs(f, 'person-alex'), mine = alex.call('shipments.list', {include_closed: true}).items;
  assert.deepEqual(mine.map(x => x.id), ['S002']);
  const {as_of, updated_at, ...rest} = mine[0];
  assert.deepEqual(rest, {id: 'S002', access: 'delegate', tracking_number: null, sender_label: null, contents_label: 'Two paperback books', status: 'at_pickup', plan_mode: null,
    point_id: 'P01', estimated_delivery: null, time_zone: 'America/Detroit', pickup_deadline: '2026-03-04T15:00:00Z',
    deadlines: [{kind: 'pickup', at: '2026-03-04T15:00:00Z', passed: false}], deadline_passed: false, has_pending_change: false, completed_at: null, received: null});
  assert.deepEqual([get(alex, 'S002').received, get(alex, 'S002').as_of], [null, alex.ctx.virtual_now]);
  // An estimated date is part of the delivery plan, so a collector is not shown one even if the ledger holds it.
  const g = fixture({seed: variant(d => { d.shipments.find(x => x.id === 'S002').estimated_delivery = '2026-03-09'; })});
  authorize(g, 'S002', {collector_person_id: 'person-alex', expires_at: '2026-03-03T23:00:00Z'});
  assert.equal(actAs(g, 'person-alex').call('shipments.list').items[0].estimated_delivery, null);
});

test('every answer says which moment of the run it describes', () => {
  const f = fixture();
  const stamps = () => [row(f, 'S001').as_of, get(f, 'S001').as_of, f.call('options.get', {id: 'S001'}).options.as_of];
  assert.deepEqual(stamps(), Array(3).fill('2026-03-02T14:00:00Z'));
  f.advance('2026-03-03T09:30:15Z');
  assert.deepEqual(stamps(), Array(3).fill('2026-03-03T09:30:15Z'));
  // It is the clock of the read, not of the record: nothing was written.
  assert.equal(get(f, 'S001').updated_at, '2026-03-01T12:00:00Z');
});

test('tracking numbers carry a check digit and are not issued in steps', () => {
  const ids = Array.from({length: 400}, (_, i) => 'S' + (1001 + i)), numbers = ids.map(tracking);
  const valid = n => /^NL[1-9]\d{9}$/.test(n) && [...n.slice(2)].reduce((sum, d, i) => sum + Number(d) * (i === 9 ? 1 : i % 2 ? 1 : 3), 0) % 10 === 0;
  assert.ok(numbers.every(valid), 'Every number passes its own check');
  assert.equal(new Set(numbers).size, numbers.length, 'No two parcels share a number');
  assert.deepEqual(numbers.slice(0, 3), ['NL9893997039', 'NL7420470765', 'NL8955916995']);
  // A single mistyped digit is always caught.
  const typo = n => n.slice(0, 5) + (Number(n[5]) + 1) % 10 + n.slice(6);
  assert.ok(numbers.every(n => !valid(typo(n))));
  // No common difference: the gaps between neighbours are all different.
  const gaps = numbers.slice(1).map((n, i) => Number(n.slice(2)) - Number(numbers[i].slice(2)));
  assert.ok(new Set(gaps).size > gaps.length * 0.99);
  assert.equal(tracking('S001'), fixture().data.shipments.find(s => s.id === 'S001').tracking_number);
});
