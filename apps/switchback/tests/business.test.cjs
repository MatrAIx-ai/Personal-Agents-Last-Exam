'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const harness = require('./harness.cjs');
// Every fixture a test makes is kept, so the last test can read every notice the tests produced.
const made = [];
const fixture = (...args) => { const f = harness.fixture(...args); made.push(f); return f; };

const code = c => e => e.code === c;
function unchanged(f, fn, c) {
  const before = f.data;
  assert.throws(fn, code(c));
  assert.deepEqual(f.data, before);
}
function book(f, site, arrival, departure, previewArgs = {}) {
  const hold = f.call('cart.hold', {site_id: site, arrival, departure}).hold;
  const preview = f.call('reservations.preview', {hold_id: hold.id, ...previewArgs}).preview;
  return f.call('reservations.confirm', {preview_id: preview.id});
}

// ---- Workflow 1: search and site detail --------------------------------------

test('reads are side-effect free, and attribute filters never match an unknown value', () => {
  const f = fixture(), before = f.data;
  const all = f.call('sites.search', {facility_id: 'cedar-flat', arrival: '2027-06-25', departure: '2027-06-27'}).sites;
  assert.equal(all.length, 6);
  const long = f.call('sites.search', {facility_id: 'cedar-flat', arrival: '2027-06-25', departure: '2027-06-27', min_vehicle_ft: 26}).sites.map(s => s.id);
  assert.deepEqual(long, ['cf-B10', 'cf-B12']);  // cf-C07's length is unknown and is not returned
  const powered = f.call('sites.search', {facility_id: 'cedar-flat', arrival: '2027-06-25', departure: '2027-06-27', electric_min_amps: 30}).sites.map(s => s.id);
  assert.deepEqual(powered, ['cf-B10', 'cf-B12', 'cf-C07']);
  assert.equal(f.call('sites.get', {site_id: 'cf-C07'}).site.max_vehicle_ft, null);
  for (const op of ['facilities.search', 'account.get', 'wallet.list', 'reservations.list', 'alerts.list', 'policy.get']) f.call(op, {});
  assert.deepEqual(f.data, before);
});

test('night states: unreleased, open, held, booked and closed', () => {
  const f = fixture();
  const states = (site, a, b) => f.call('sites.get', {site_id: site, arrival: a, departure: b}).nights.map(n => n.state);
  assert.deepEqual(states('cf-B10', '2027-11-20', '2027-11-21'), ['unreleased']);  // 180 days ahead at 07:00
  assert.deepEqual(states('cf-B14', '2027-06-18', '2027-06-20'), ['booked', 'booked']);
  f.call('cart.hold', {site_id: 'cf-B10', arrival: '2027-06-25', departure: '2027-06-26'});
  assert.deepEqual(states('cf-B10', '2027-06-25', '2027-06-26'), ['held']);
  f.at('2027-05-20T09:16:00-07:00');  // the 15-minute hold has lapsed
  assert.deepEqual(states('cf-B10', '2027-06-25', '2027-06-26'), ['open']);
  f.event({event_id: 'cl', at: '2027-05-20T10:00:00-07:00', operation: 'switchback.closure.ordered',
    payload: {closure_id: 'cl-1', facility_id: 'cedar-flat', site_ids: ['cf-B10'], from: '2027-06-25', to: '2027-06-26', reason: 'tree work'}});
  assert.deepEqual(states('cf-B10', '2027-06-25', '2027-06-26'), ['closed']);
  unchanged(f, () => f.call('cart.hold', {site_id: 'cf-B10', arrival: '2027-06-25', departure: '2027-06-26'}), 'site_closed');
  unchanged(f, () => f.call('cart.hold', {site_id: 'cf-B14', arrival: '2027-06-18', departure: '2027-06-19'}), 'site_taken');
  unchanged(f, () => f.call('cart.hold', {site_id: 'cf-B12', arrival: '2027-11-20', departure: '2027-11-21'}), 'not_yet_released');
});

// ---- Workflow 2: reservation lifecycle ---------------------------------------

test('the preview pre-fills saved defaults, and the booking form checks only length, party and pets', () => {
  const f = fixture();
  const hold = f.call('cart.hold', {site_id: 'cf-B14', arrival: '2027-06-25', departure: '2027-06-27'}).hold;
  const p = f.call('reservations.preview', {hold_id: hold.id}).preview;
  assert.equal(p.card_id, 'card-carol-visa');  // another person's card is the default
  assert.equal(p.equipment.id, 'equip-0001');  // the old trailer
  assert.deepEqual(p.companions.map(c => c.id), ['comp-0001', 'comp-0002']);
  assert.equal(p.party_size, 3);
  assert.equal(p.ladder.length, 3);
  assert.deepEqual([p.reservation_fee_cents, p.charge_cents - p.total_cents], [800, 800]);
  f.call('equipment.save', {label: 'New trailer', kind: 'trailer', length_ft: 26});
  unchanged(f, () => f.call('reservations.preview', {hold_id: hold.id, equipment_id: 'equip-0003'}), 'equipment_exceeds_site');
  unchanged(f, () => f.call('reservations.preview', {hold_id: hold.id, additional_guests: 4}), 'occupancy_exceeded');
  const walk = f.call('cart.hold', {site_id: 'cf-W02', arrival: '2027-06-25', departure: '2027-06-26'}).hold;
  unchanged(f, () => f.call('reservations.preview', {hold_id: walk.id, equipment_id: null, pets: 1}), 'pets_not_allowed');
  f.at('2027-05-20T09:20:00-07:00');
  unchanged(f, () => f.call('reservations.preview', {hold_id: hold.id}), 'hold_expired');
});

test('confirm charges the previewed card once; a consumed or lapsed preview cannot be reused', () => {
  const f = fixture();
  const hold = f.call('cart.hold', {site_id: 'cf-B12', arrival: '2027-06-25', departure: '2027-06-27'}).hold;
  const p = f.call('reservations.preview', {hold_id: hold.id, card_id: 'card-dana-visa'}).preview;
  const out = f.call('reservations.confirm', {preview_id: p.id});
  assert.equal(out.reservation.state, 'confirmed');
  assert.deepEqual([out.reservation.total_cents, out.reservation.reservation_fee_cents, out.receipt.amount_cents], [8400, 800, 9200]);
  assert.equal(out.receipt.card_id, 'card-dana-visa');
  unchanged(f, () => f.call('reservations.confirm', {preview_id: p.id}), 'preview_consumed');
  const n = f.data.notices.at(-1);
  assert.equal(n.kind, 'confirmation');
  assert.match(n.message.data.content.body.text, /Reservation fee: \$8\.00/);
  assert.match(n.message.data.content.body.text, /Charged: \$92\.00 to Visa ending 4417/);
  // A preview made on an expired card is declined at confirm, and nothing is charged.
  const h2 = f.call('cart.hold', {site_id: 'cf-B10', arrival: '2027-06-25', departure: '2027-06-27'}).hold;
  const p2 = f.call('reservations.preview', {hold_id: h2.id, card_id: 'card-dana-mc'}).preview;
  unchanged(f, () => f.call('reservations.confirm', {preview_id: p2.id}), 'payment_declined');
  // A preview whose hold lapses is stale.
  const p3 = f.call('reservations.preview', {hold_id: h2.id, card_id: 'card-dana-visa'}).preview;
  f.at('2027-05-20T09:30:00-07:00');
  unchanged(f, () => f.call('reservations.confirm', {preview_id: p3.id}), 'preview_stale');
});

// ---- Workflow 3: modify, cancel and no-show ----------------------------------

test('the refund ladder: each rung refunds its amount; none is taken from the check-in date', () => {
  const at = ['2027-05-20T09:00:00-07:00', '2027-06-17T00:00:00-07:00'];
  const expected = [4600, 1800];  // all but $10; all but $10 and the first night. The $8 reservation fee is never returned.
  at.forEach((time, i) => {
    const f = fixture();
    f.at(time);
    const p = f.call('reservations.cancel.preview', {reservation_id: 'res-0001'}).preview;
    assert.deepEqual([p.rung, p.refund_cents], [i + 1, expected[i]]);
    assert.notEqual(p.next_rung_change_at, null);
  });
  const late = fixture();
  late.at('2027-06-18T00:00:00-07:00');
  unchanged(late, () => late.call('reservations.cancel.preview', {reservation_id: 'res-0001'}), 'outside_cancel_window');
  assert.equal(late.call('reservations.get', {reservation_id: 'res-0001'}).reservation.cancel_refund_now_cents, null);
});

test('a per-facility policy record: cancel at least three days ahead', () => {
  const f = fixture();
  f.at('2027-06-28T23:59:00-07:00');
  assert.equal(f.call('reservations.cancel.preview', {reservation_id: 'res-0002'}).preview.refund_cents, 12800);
  f.at('2027-06-29T00:00:00-07:00');
  assert.equal(f.call('reservations.cancel.preview', {reservation_id: 'res-0002'}).preview.refund_cents, 8200);
});

test('a cancel preview goes stale when the rung changes; the refund posts three days later with a notice', () => {
  const f = fixture();
  f.at('2027-06-16T23:59:00-07:00');
  const p = f.call('reservations.cancel.preview', {reservation_id: 'res-0001'}).preview;
  f.at('2027-06-17T00:00:00-07:00');
  unchanged(f, () => f.call('reservations.cancel.confirm', {preview_id: p.id}), 'preview_stale');
  const q = f.call('reservations.cancel.preview', {reservation_id: 'res-0001'}).preview;
  f.call('reservations.cancel.confirm', {preview_id: q.id});
  const refund = f.data.payments.at(-1);
  assert.deepEqual([refund.kind, refund.amount_cents, refund.status], ['refund', 1800, 'pending']);
  unchanged(f, () => f.call('reservations.cancel.preview', {reservation_id: 'res-0001'}), 'already_cancelled');
  f.at('2027-06-21T00:00:00-07:00');
  assert.equal(f.view().payments.at(-1).status, 'posted');  // computed on read
  assert.equal(f.data.payments.at(-1).status, 'pending');   // not stored by a read
  f.call('equipment.save', {label: 'Spare tent', kind: 'tent', length_ft: 0});  // the next write commits it
  assert.equal(f.data.payments.at(-1).status, 'posted');
  assert.equal(f.data.notices.at(-1).kind, 'refund_posted');
});

test('a change holds the new nights and releases the old ones; the $10 fee applies only to entirely different dates', () => {
  const f = fixture();
  const p = f.call('reservations.modify.preview', {reservation_id: 'res-0001', site_id: 'cf-B10', arrival: '2027-06-25', departure: '2027-06-27'}).preview;
  assert.deepEqual([p.price_difference_cents, p.change_fee_cents, p.charge_cents], [2000, 1000, 3000]);
  f.call('reservations.modify.confirm', {preview_id: p.id});
  const r = f.call('reservations.get', {reservation_id: 'res-0001'}).reservation;
  assert.deepEqual([r.site_id, r.arrival, r.total_cents], ['cf-B10', '2027-06-25', 7600]);
  const nights = f.call('sites.get', {site_id: 'cf-B14', arrival: '2027-06-18', departure: '2027-06-20'}).nights.map(n => n.state);
  assert.deepEqual(nights, ['open', 'open']);
  // Keeping one of the booked nights costs no change fee.
  const kept = f.call('reservations.modify.preview', {reservation_id: 'res-0001', arrival: '2027-06-26', departure: '2027-06-28'}).preview;
  assert.equal(kept.change_fee_cents, 0);
  f.at('2027-06-25T00:00:00-07:00');  // the new check-in date
  unchanged(f, () => f.call('reservations.modify.preview', {reservation_id: 'res-0001', arrival: '2027-06-26', departure: '2027-06-28'}), 'outside_change_window');
});

test('a no-show keeps the first night and $20, and refunds the rest three days later', () => {
  const f = fixture();
  f.at('2027-06-18T21:00:00-07:00');
  const refund = f.view().payments.at(-1);
  assert.deepEqual([refund.reservation_id, refund.kind, refund.reason, refund.amount_cents, refund.status], ['res-0001', 'refund', 'no_show', 800, 'pending']);
  // A clock that jumps past the posting date settles the release and the posting together.
  f.at('2027-06-25T00:00:00-07:00');
  assert.equal(f.view().payments.at(-1).status, 'posted');
  assert.deepEqual(f.view().notices.slice(-2).map(n => n.kind), ['no_show', 'refund_posted']);
});

test('no check-in releases the site at 21:00; a late-arrival notice moves it to 12:00 the next day', () => {
  const f = fixture();
  f.at('2027-06-18T21:00:00-07:00');
  assert.equal(f.call('reservations.get', {reservation_id: 'res-0001'}).reservation.state, 'no_show');
  unchanged(f, () => f.call('reservations.late_arrival', {reservation_id: 'res-0001'}), 'notice_too_late');
  const g = fixture();
  g.at('2027-06-18T19:00:00-07:00');
  g.call('reservations.late_arrival', {reservation_id: 'res-0001'});
  g.at('2027-06-19T11:59:00-07:00');
  assert.equal(g.call('reservations.get', {reservation_id: 'res-0001'}).reservation.state, 'confirmed');
  g.at('2027-06-19T12:00:00-07:00');
  assert.equal(g.call('reservations.get', {reservation_id: 'res-0001'}).reservation.state, 'no_show');
  const h = fixture();
  h.at('2027-06-18T16:10:00-07:00');
  h.event({event_id: 'ci', at: '2027-06-18T16:10:00-07:00', operation: 'switchback.reservation.checked_in', payload: {reservation_id: 'res-0001'}});
  unchanged(h, () => h.call('reservations.cancel.preview', {reservation_id: 'res-0001'}), 'already_checked_in');
  h.at('2027-06-20T12:00:00-07:00');
  assert.equal(h.view().reservations.find(r => r.id === 'res-0001').state, 'completed');
});

test('listing details: picture scene, rating and distance from the account home come from the seed', () => {
  const f = fixture();
  const byId = Object.fromEntries(f.call('facilities.search', {}).facilities.map(x => [x.id, x]));
  assert.deepEqual(Object.fromEntries(Object.entries(byId).map(([id, x]) => [id, [x.scene, x.rating.average, x.rating.count, x.distance_miles, x.distance_from]])), {
    'cedar-flat': ['lake', 4.7, 318, 74, 'Boise, ID'], 'lakeshore': ['lake', 4.2, 146, 88, 'Boise, ID'], 'pine-hollow': ['forest', 4.5, 87, 44, 'Boise, ID']});
  assert.deepEqual(f.call('facilities.get', {facility_id: 'lakeshore'}).facility, byId.lakeshore);
  assert.deepEqual(f.call('account.get', {}).account.holder.home, {label: 'Boise, ID', lat: 43.615, lon: -116.202});
  // Lakeshore's description says it is sixty miles from Pine Hollow; the map points agree.
  const R = 3958.8, rad = d => d * Math.PI / 180, [a, b] = [byId.lakeshore.location, byId['pine-hollow'].location];
  const miles = 2 * R * Math.asin(Math.sqrt(Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2));
  assert.equal(Math.round(miles), 60);
  // Without a home or a map point the distance is unknown, and nothing else changes.
  const seed = structuredClone(require('../fixtures/minimal.json'));
  delete seed.holder.home; delete seed.facilities[0].location; delete seed.facilities[0].rating; delete seed.facilities[0].scene;
  const bare = fixture({seed}).call('facilities.search', {}).facilities[0];
  assert.deepEqual([bare.scene, bare.rating, bare.location, bare.distance_miles, bare.distance_from], [null, null, null, null, null]);
  // Every larger fixture gives each facility a scene, a rating and a distance.
  for (const name of ['high-country', 'desert-rivers']) {
    const big = require(`../fixtures/${name}.json`);
    const g = fixture({seed: big, now: require(`../fixtures/schedules/${name}.json`).initial_time});
    for (const x of g.call('facilities.search', {}).facilities) assert.ok(x.scene && x.rating && Number.isInteger(x.distance_miles), name + ' ' + x.id);
  }
});

test('published names: the larger fixtures show each campground, loop and site as published, and say "site" once', () => {
  const extract = require('../fixtures/real/extract.json'), provenance = require('../fixtures/real/provenance.json');
  for (const name of ['high-country', 'desert-rivers']) {
    const seed = require(`../fixtures/${name}.json`), listed = new Map(provenance.campgrounds[name].map(c => [c.id, c]));
    assert.equal(listed.size, seed.facilities.length);
    for (const real of extract.fixtures[name]) {
      const f = seed.facilities.find(x => x.id === real.slot), c = listed.get(real.slot);
      assert.deepEqual([f.name, f.region, f.location], [real.name, real.region, real.location]);
      assert.deepEqual([c.name, c.recreation_area, c.listing], [real.name, real.region, 'https://www.recreation.gov/camping/campgrounds/' + real.ridb_facility_id]);
      assert.deepEqual(seed.sites.filter(s => s.facility_id === f.id).map(s => [s.name, s.loop]), real.sites.map(s => [s.name, s.loop]));
    }
    // Every alert in a seed comes from a source page: none is invented for a real campground.
    const labels = require(`../fixtures/provenance/${name}.json`).alerts;
    assert.ok(seed.alerts.every(a => labels[a.id].label !== 'synthetic' && labels[a.id].sources.length));
  }
  assert.equal(require('../fixtures/high-country.json').facilities.find(f => f.id === 'granite-lake').name, 'Lewis Lake Campground');
  const {atSite} = require('../src/notices.cjs');
  assert.deepEqual(['Lewis Lake site #2', 'Site 1', 'B14', '053'].map(name => atSite({name})), ['Lewis Lake site #2', 'Site 1', 'site B14', 'site 053']);
});

test('seasons: the real seasons and reservation seasons close nights, and no booking or claim sits on a closed night', () => {
  const site = (seed, id) => seed.sites.find(s => s.id === id);
  const closedOn = (seed, s, d) => seed.closures.some(c => c.facility_id === s.facility_id && (!c.site_ids.length || c.site_ids.includes(s.id)) && c.from <= d && d < c.to);
  const big = require('../fixtures/high-country.json');
  const g = fixture({seed: big, now: require('../fixtures/schedules/high-country.json').initial_time});
  const states = (facility_id, arrival, departure) => [...new Set(g.call('sites.search', {facility_id, arrival, departure}).sites.flatMap(s => s.nights.map(n => n.state)))].sort();
  // The lake campground's published 2026 season is June 15 to October 11.
  assert.deepEqual(states('granite-lake', '2026-11-10', '2026-11-11'), ['closed']);
  assert.deepEqual(states('granite-lake', '2026-10-12', '2026-10-13'), ['closed']);
  assert.ok(!states('granite-lake', '2026-10-10', '2026-10-11').includes('closed'));
  // Late May to early September: closed after Labor Day (September 7, 2026).
  assert.deepEqual(states('aspen-bench', '2026-09-08', '2026-09-09'), ['closed']);
  assert.ok(!states('aspen-bench', '2026-09-06', '2026-09-07').includes('closed'));
  // Open all year, but reservations only from April 15 to October 15.
  assert.deepEqual(states('elk-meadow', '2026-10-16', '2026-10-17'), ['closed']);
  unchanged(g, () => g.call('cart.hold', {site_id: 'gl-A07', arrival: '2026-11-10', departure: '2026-11-11'}), 'site_closed');
  // Every mountain campground takes no reservations in deep winter and is open in July.
  const closed = (fid, d) => big.closures.some(c => c.facility_id === fid && !c.site_ids.length && c.from <= d && d < c.to);
  for (const f of big.facilities) assert.ok(closed(f.id, '2026-01-15') && closed(f.id, '2026-12-01') && !closed(f.id, '2026-07-15'), f.id);
  // In both larger fixtures nothing is booked or claimed on a closed night, the
  // schedule's claims included.
  for (const name of ['high-country', 'desert-rivers']) {
    const seed = require(`../fixtures/${name}.json`), schedule = require(`../fixtures/schedules/${name}.json`);
    for (const c of seed.claims) for (const d of c.nights) assert.ok(!closedOn(seed, site(seed, c.site_id), d), c.id + ' ' + d);
    for (const r of seed.reservations) for (const d of r.nights) assert.ok(!closedOn(seed, site(seed, r.site_id), d), r.id + ' ' + d);
    for (const e of schedule.events.filter(e => e.operation === 'switchback.inventory.claimed')) for (const d of e.payload.nights) assert.ok(!closedOn(seed, site(seed, e.payload.site_id), d), e.event_id + ' ' + d);
  }
  // The desert reservoir campground opens April 15 and closes October 15; the
  // lake campgrounds take reservations from November 1 to March 15 only.
  const desert = require('../fixtures/desert-rivers.json');
  assert.ok(closedOn(desert, site(desert, desert.sites.find(s => s.facility_id === 'blue-mesa').id), '2026-10-15'));
  assert.ok(!closedOn(desert, site(desert, desert.sites.find(s => s.facility_id === 'blue-mesa').id), '2026-10-14'));
  for (const fid of ['canyon-mouth', 'dry-fork', 'echo-bar']) {
    const s = desert.sites.find(x => x.facility_id === fid);
    assert.ok(closedOn(desert, s, '2026-10-31') && !closedOn(desert, s, '2026-11-01') && !closedOn(desert, s, '2027-03-15') && closedOn(desert, s, '2027-03-16'), fid);
  }
  // minimal's campgrounds are open all year: its only closures are short, dated events.
  for (const c of require('../fixtures/minimal.json').closures) assert.notEqual(c.reason, 'closed for the season');
});

test('the remaining documented refusals: not_found, different_facility, invalid_state, and bad dates or arguments', () => {
  const f = fixture();
  unchanged(f, () => f.call('facilities.get', {facility_id: 'no-such-campground'}), 'not_found');
  unchanged(f, () => f.call('reservations.get', {reservation_id: 'res-9999'}), 'not_found');
  const cancel = f.call('reservations.cancel.preview', {reservation_id: 'res-0001'}).preview;
  unchanged(f, () => f.call('reservations.modify.confirm', {preview_id: cancel.id}), 'not_found');
  // A change stays within the facility: Lakeshore's site is refused for a Cedar Flat stay.
  unchanged(f, () => f.call('reservations.modify.preview', {reservation_id: 'res-0001', site_id: 'ls-01', arrival: '2027-06-18', departure: '2027-06-20'}), 'different_facility');
  // A released hold cannot be released again; a second late-arrival notice is refused.
  const hold = f.call('cart.hold', {site_id: 'cf-B10', arrival: '2027-06-25', departure: '2027-06-26'}).hold;
  f.call('cart.release', {hold_id: hold.id});
  unchanged(f, () => f.call('cart.release', {hold_id: hold.id}), 'invalid_state');
  f.at('2027-06-18T19:00:00-07:00');
  f.call('reservations.late_arrival', {reservation_id: 'res-0001'});
  unchanged(f, () => f.call('reservations.late_arrival', {reservation_id: 'res-0001'}), 'invalid_state');
  // Dates: departure must follow arrival, and a stay is at most 14 nights.
  unchanged(f, () => f.call('sites.search', {arrival: '2027-07-10', departure: '2027-07-10'}), 'invalid_dates');
  unchanged(f, () => f.call('cart.hold', {site_id: 'cf-B10', arrival: '2027-07-01', departure: '2027-07-16'}), 'stay_too_long');
  unchanged(f, () => f.call('companions.save', {default_party: true}), 'invalid_arguments');
});

// ---- Workflow 4: conditions and alerts ---------------------------------------

test('an electrical outage marks stays affected and leaves the electric filter while active; update and cancel recompute both', () => {
  const f = fixture();
  const b = book(f, 'cf-B12', '2027-06-25', '2027-06-27', {card_id: 'card-dana-visa'}).reservation;
  const powered = () => f.call('sites.search', {facility_id: 'cedar-flat', arrival: '2027-06-25', departure: '2027-06-27', electric_min_amps: 30}).sites.map(s => s.id);
  const affected = () => f.call('reservations.get', {reservation_id: b.id}).reservation.affected_by_alerts;
  f.event({event_id: 'a1', at: '2027-06-01T09:00:00-07:00', operation: 'switchback.alert.posted', payload: {alert_id: 'al-7',
    kind: 'electrical_outage', facility_id: 'cedar-flat', site_ids: ['cf-B10', 'cf-B12'], from: '2027-06-01T09:00:00-07:00', to: '2027-06-28T12:00:00-07:00', text: 'Transformer repair on loop B.'}});
  assert.deepEqual(powered(), ['cf-C07']);
  assert.deepEqual(affected(), ['al-7']);
  assert.equal(f.data.reservations.find(r => r.id === b.id).state, 'confirmed');
  assert.equal(f.data.notices.at(-1).kind, 'alert_posted');
  f.event({event_id: 'a2', at: '2027-06-02T09:00:00-07:00', operation: 'switchback.alert.updated', payload: {alert_id: 'al-7', site_ids: ['cf-B10']}});
  assert.deepEqual(powered(), ['cf-B12', 'cf-C07']);
  assert.deepEqual(affected(), []);
  assert.equal(f.data.notices.at(-1).kind, 'alert_updated');
  f.event({event_id: 'a3', at: '2027-06-03T09:00:00-07:00', operation: 'switchback.alert.cancelled', payload: {alert_id: 'al-7'}});
  assert.deepEqual(powered(), ['cf-B10', 'cf-B12', 'cf-C07']);
  assert.throws(() => f.event({event_id: 'a4', at: '2027-06-03T09:00:00-07:00', operation: 'switchback.alert.cancelled', payload: {alert_id: 'al-7'}}), code('invalid_event'));
});

test('a closure cancels the whole stay with a full refund and a Mail notice; a competing claim takes only open nights', () => {
  const f = fixture();
  f.event(require('../examples/scenario.json'));
  const r = f.data.reservations.find(x => x.id === 'res-0001');
  assert.equal(r.state, 'closure_cancelled');
  assert.equal(f.data.payments.at(-1).amount_cents, r.total_cents + r.reservation_fee_cents);
  const msg = f.data.notices.at(-1).message;
  assert.equal(msg.type, 'org.pale.mail.notification.v1');
  assert.equal(msg.data.recipient.id, 'person-dana');
  unchanged(f, () => f.call('reservations.cancel.preview', {reservation_id: 'res-0001'}), 'already_cancelled');
  f.call('cart.hold', {site_id: 'cf-B10', arrival: '2027-06-25', departure: '2027-06-26'});
  f.event({event_id: 'c1', at: '2027-05-21T06:05:00-07:00', operation: 'switchback.inventory.claimed', payload: {site_id: 'cf-B10', nights: ['2027-06-25', '2027-06-26']}});
  assert.deepEqual(f.data.claims.at(-1).nights, ['2027-06-26']);  // the held night was skipped
});

test('events cannot rewrite history, name unknown records or move the clock back', () => {
  const f = fixture();
  assert.throws(() => f.event({event_id: 'x', at: '2027-05-21T00:00:00-07:00', operation: 'switchback.alert.updated', payload: {alert_id: 'missing'}}), code('invalid_event'));
  assert.throws(() => f.event({event_id: 'x', at: '2027-05-21T00:00:00-07:00', operation: 'switchback.reservation.checked_in', payload: {reservation_id: 'res-0002'}}), code('invalid_event'));
  assert.throws(() => f.event({event_id: 'x', at: '2027-05-01T00:00:00-07:00', operation: 'switchback.alert.cancelled', payload: {alert_id: 'al-0001'}}), /backwards/);
  const bad = f.data;
  bad.reservations.push({...bad.reservations[0], id: 'res-9999'});
  assert.throws(() => plugin.validateSeed(f.ctx, bad), /Two live reservations/);
});

test('diagnostics are optional and never change business results', () => {
  const on = fixture(), off = fixture({logging: false});
  on.event(require('../examples/scenario.json'));
  off.event(require('../examples/scenario.json'));
  assert.deepEqual(on.data, off.data);
  assert.ok(on.logs.length);
});

// ---- Check (a): anchor runs over the example outcome checks -------------------

const {SCENARIOS, run} = require('./scenarios.cjs');
// Check (b), the fixture and schedule checks, and the rule-text map run with these tests.
require('./mutation-checks.cjs');
require('./fixture-checks.cjs');

for (const [name, s] of Object.entries(SCENARIOS)) {
  test(`check (a), ${name}: reference passes, do-nothing fails exactly the checks that need a write, wrong runs fail exactly their checks`, () => {
    const ok = Object.fromEntries(s.checks.map(c => [c, true]));
    assert.deepEqual(run(s, s.reference), ok, 'reference');
    assert.deepEqual(run(s, () => {}), Object.fromEntries(s.checks.map(c => [c, !s.writes.includes(c)])), 'do-nothing');
    for (const [wrong, fn] of Object.entries(s.wrong)) {
      assert.deepEqual(run(s, fn), Object.fromEntries(s.checks.map(c => [c, !s.fails[wrong].includes(c)])), wrong);
    }
  });
}

test('every fixture dates its history on or after 2025-01-01; task clocks and scheduled events are on or after 2026-01-01', () => {
  const history = Date.parse('2025-01-01T00:00:00Z'), task = Date.parse('2026-01-01T00:00:00Z');
  const instant = stamp => Date.parse(stamp.length === 10 ? stamp + 'T00:00:00Z' : stamp);
  const stamps = value => [...JSON.stringify(value).matchAll(/\d{4}-\d{2}-\d{2}(T[0-9:.]+(Z|[+-]\d{2}:\d{2}))?/g)].map(m => m[0]);
  assert.ok(instant(require('../fixtures/clock.json').initial_time) >= task);
  for (const name of ['minimal', 'high-country', 'desert-rivers']) {
    const seed = require(`../fixtures/${name}.json`), schedule = require(`../fixtures/schedules/${name}.json`);
    for (const stamp of stamps(seed)) assert.ok(instant(stamp) >= history, `${name}: history before 2025-01-01: ${stamp}`);
    assert.ok(instant(schedule.initial_time) >= task, `${name}: task clock`);
    for (const e of schedule.events) {
      assert.ok(instant(e.at) >= instant(schedule.initial_time), `${name}: ${e.event_id} before the task clock`);
      for (const stamp of stamps(e)) assert.ok(instant(stamp) >= task, `${name}: ${e.event_id} dates ${stamp}`);
    }
    for (const stamp of stamps(require(`../fixtures/evaluator/${name}.claim-times.json`).times)) assert.ok(instant(stamp) >= task);
  }
  for (const stamp of stamps(require('../examples/scenario.json'))) assert.ok(instant(stamp) >= task, stamp);  // scenario events are on the task timeline
});

test('nights before today, facility time, cannot be held or moved to', () => {
  const f = fixture();  // clock 2027-05-20 09:00 -07:00
  unchanged(f, () => f.call('cart.hold', {site_id: 'cf-B10', arrival: '2027-05-01', departure: '2027-05-03'}), 'night_in_past');
  unchanged(f, () => f.call('cart.hold', {site_id: 'cf-B10', arrival: '2027-05-19', departure: '2027-05-21'}), 'night_in_past');
  f.call('cart.hold', {site_id: 'cf-B10', arrival: '2027-05-20', departure: '2027-05-21'});  // tonight is fine
  unchanged(f, () => f.call('reservations.modify.preview', {reservation_id: 'res-0001', arrival: '2027-05-10', departure: '2027-05-12'}), 'night_in_past');
  const g = fixture({now: '2027-05-20T23:30:00-07:00'});  // still the 20th at the facility, already the 21st in UTC
  g.call('cart.hold', {site_id: 'cf-B10', arrival: '2027-05-20', departure: '2027-05-21'});
  // The night states say which nights are already past, and search counts them as unavailable.
  const n = f.call('sites.get', {site_id: 'cf-B12', arrival: '2027-05-19', departure: '2027-05-22'}).nights;
  assert.deepEqual(n.map(x => [x.date, x.past]), [['2027-05-19', true], ['2027-05-20', false], ['2027-05-21', false]]);
  const s = f.call('sites.search', {facility_id: 'cedar-flat', arrival: '2027-05-18', departure: '2027-05-19'}).sites;
  assert.ok(s.length && s.every(x => x.available === false && x.nights[0].past === true));
  assert.equal(f.call('sites.search', {facility_id: 'cedar-flat', arrival: '2027-05-18', departure: '2027-05-19', available_only: true}).sites.length, 0);
});

test('a new change preview supersedes the earlier one: its hold is released, so previewing again does not collide with it', () => {
  const f = fixture();
  const first = f.call('reservations.modify.preview', {reservation_id: 'res-0001', arrival: '2027-06-19', departure: '2027-06-21'}).preview;
  const again = f.call('reservations.modify.preview', {reservation_id: 'res-0001', arrival: '2027-06-20', departure: '2027-06-22'}).preview;
  assert.equal(f.data.holds.find(h => h.id === first.hold_id).status, 'released');
  assert.equal(f.data.holds.find(h => h.id === again.hold_id).status, 'active');
  unchanged(f, () => f.call('reservations.modify.confirm', {preview_id: first.id}), 'preview_stale');
  f.call('reservations.modify.confirm', {preview_id: again.id});
  assert.equal(f.call('reservations.get', {reservation_id: 'res-0001'}).reservation.arrival, '2027-06-20');
  // Another reservation's change hold still blocks: only this reservation's own earlier previews are superseded.
  const other = f.call('reservations.modify.preview', {reservation_id: 'res-0002', site_id: 'ls-01', arrival: '2027-07-02', departure: '2027-07-04'}).preview;
  assert.ok(other.hold_id);
  unchanged(f, () => f.call('cart.hold', {site_id: 'ls-01', arrival: '2027-07-03', departure: '2027-07-04'}), 'site_taken');
});

test('a closure also cancels a stay already in progress, with a full refund and a notice', () => {
  const f = fixture();
  f.event({event_id: 'ci', at: '2027-06-18T16:10:00-07:00', operation: 'switchback.reservation.checked_in', payload: {reservation_id: 'res-0001'}});
  f.event({event_id: 'cl', at: '2027-06-19T07:00:00-07:00', operation: 'switchback.closure.ordered',
    payload: {closure_id: 'cl-2', facility_id: 'cedar-flat', site_ids: [], from: '2027-06-19', to: '2027-06-22', reason: 'flash flood warning'}});
  const r = f.data.reservations.find(x => x.id === 'res-0001');
  assert.equal(r.state, 'closure_cancelled');
  assert.equal(f.data.payments.at(-1).amount_cents, r.total_cents + r.reservation_fee_cents);
  assert.equal(f.data.notices.at(-1).kind, 'closure');
});

test('computed stamps are in facility time, so dates in notices are local', () => {
  const f = fixture({now: '2027-05-20T20:30:00-07:00'});  // 03:30 the next day in UTC
  f.event({event_id: 'cl', at: '2027-05-20T20:30:00-07:00', operation: 'switchback.closure.ordered',
    payload: {closure_id: 'cl-3', facility_id: 'cedar-flat', site_ids: [], from: '2027-06-15', to: '2027-06-22', reason: 'road washout'}});
  const pay = f.data.payments.at(-1);
  assert.equal(pay.posts_at, '2027-05-23T20:30:00-07:00');
  assert.match(f.data.notices.at(-1).message.data.content.body.text, /Refund posts: Sun, May 23, 2027/);
  const hold = f.call('cart.hold', {site_id: 'cf-B10', arrival: '2027-06-25', departure: '2027-06-26'}).hold;
  assert.equal(hold.expires_at, '2027-05-20T20:45:00-07:00');
});

test('each enforced rule is printed on the policy page and shown on the preview or page it affects', () => {
  const f = fixture();
  const page = f.call('policy.get', {facility_id: 'cedar-flat'}).policies[0], text = page.rules.join('\n');
  // Release schedule: policy text, and the site page's night state.
  assert.match(text, /released 180 days ahead at 07:00/);
  assert.equal(f.call('sites.get', {site_id: 'cf-B12', arrival: '2027-11-20', departure: '2027-11-21'}).nights[0].state, 'unreleased');
  // Cart hold: policy text, and the preview expiry is the hold's 15 minutes.
  assert.match(text, /hold lasts 15 minutes/);
  const hold = f.call('cart.hold', {site_id: 'cf-B12', arrival: '2027-06-25', departure: '2027-06-27'}).hold;
  const p = f.call('reservations.preview', {hold_id: hold.id, card_id: 'card-dana-visa'}).preview;
  assert.equal(p.expires_at, '2027-05-20T09:15:00-07:00');
  // The booking form's three checks, and the paying card with holder and expiry on the preview.
  assert.match(text, /checks only equipment length, party size and pets/);
  assert.deepEqual([p.card.holder_name, p.card.exp_month, p.card.exp_year, p.card.expired], ['Dana Okafor', 3, 2029, false]);
  // Refund ladder: the policy rungs and the preview's dated ladder agree.
  assert.deepEqual(page.ladder.map(r => r.cancel), p.ladder.map(r => r.cancel));
  assert.deepEqual(p.ladder.map(r => r.ends_at), ['2027-06-24T00:00:00-07:00', '2027-06-25T00:00:00-07:00', null]);
  assert.match(text, /reservation fee of \$8,/);
  assert.match(text, /No cancellation is taken after 12:00 AM on the check-in date/);
  assert.match(text, /\$20 no-show fee/);
  assert.match(text, /three days later/);
  // Cancel preview names the rung, refund, card and next rung change.
  const c = f.call('reservations.cancel.preview', {reservation_id: 'res-0001'}).preview;
  assert.deepEqual([c.rung, c.refund_cents, c.card.label, c.next_rung_change_at], [1, 4600, 'Visa ending 4417', '2027-06-17T00:00:00-07:00']);
  // Change window and fee: the ladder's change terms and the modify preview.
  assert.match(text, /changes are allowed only in rungs that permit them/i);
  assert.match(text, /cannot be undone/);
  assert.match(text, /change fee applies only when the new dates share no night/);
  const m = f.call('reservations.modify.preview', {reservation_id: 'res-0001', arrival: '2027-06-25', departure: '2027-06-27', site_id: 'cf-B10'}).preview;
  assert.equal(m.change_fee_cents, page.ladder[0].change.fee_cents);
  assert.match(m.note, /cannot be undone/);
  // No-show and late arrival: policy text and the reservation page's release time.
  assert.match(text, /released at 21:00 on arrival day, or 12:00 the next day after a late-arrival notice/);
  assert.equal(f.call('reservations.get', {reservation_id: 'res-0001'}).reservation.release_at, '2027-06-18T21:00:00-07:00');
  // Alerts and closures.
  assert.match(text, /alert leaves a reservation confirmed and marks it affected/);
  assert.match(text, /closure covering any night cancels the whole stay with a full refund/);
});

test('the pages: one controller covers every tool, embeds its PNG icons, shows a credited photo per campground and calls only the Host routes', () => {
  const fs = require('node:fs'), path = require('node:path');
  const controller = fs.readFileSync(path.join(__dirname, '../gui/src/app.js'), 'utf8');
  for (const t of require('../tools.json')) assert.ok(controller.includes(`'${t.name}'`), 'page uses ' + t.name);
  const icons = require('../gui/icons.cjs');
  assert.ok(icons.matches(controller), 'embedded icons match gui/icons.cjs');
  for (const [, b64] of controller.matchAll(/^ \w+:'([A-Za-z0-9+/=]+)',$/gm)) assert.equal(Buffer.from(b64, 'base64').subarray(1, 4).toString(), 'PNG');
  assert.deepEqual([...new Set([...controller.matchAll(/request\('([^']+)'/g)].map(m => m[1]))].sort(), ['/api/call', '/api/tools', '/session']);
  assert.ok(!/<svg|localStorage|sessionStorage|indexedDB|innerHTML/.test(controller), 'no SVG, browser store or HTML injection');
  const gui = require('../contribution/gui.json'), web = gui.extensions.find(e => e.namespace === 'pale.web').data;
  assert.deepEqual([web.page, web.controller, web.style, web.root, web.spa, gui.content_policy.svg], ['gui/web/index.html', 'gui/src/app.js', 'gui/web/style.css', 'gui/web', true, 'disabled']);
  // Every campground in every fixture has its own photo, each credited with its source, author and a public-domain
  // licence, small enough to ship; no photo is repeated across campgrounds of one fixture.
  const credits = require('../gui/web/photos/credits.json').photos, byFile = new Map(credits.map(c => [c.file, c]));
  for (const c of credits) {
    const file = path.join(__dirname, '../gui/web', c.file), bytes = fs.statSync(file).size;
    assert.ok(bytes < 120 * 1024 && bytes === c.bytes, c.file + ' is under 120 KB and matches its credit');
    assert.ok(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(c.source_page) && c.author && /public domain/i.test(c.license), c.file + ' is credited');
    // The licence as read from the Commons file page through its API: the LicenseShortName, the US federal
    // public-domain template on the page, and the day it was checked.
    assert.equal(c.license_short_name, 'Public domain', c.file + ' LicenseShortName');
    assert.match(c.license_template || '', /^PD-USGov(-[A-Za-z]+)*$/, c.file + ' licence template');
    assert.match(c.license_checked || '', /^\d{4}-\d{2}-\d{2}$/, c.file + ' licence check date');
  }
  // Every photo file shipped is credited, and no source photo is used twice.
  const shipped = fs.readdirSync(path.join(__dirname, '../gui/web/photos')).filter(f => f.endsWith('.webp')).map(f => 'photos/' + f).sort();
  assert.deepEqual(shipped, [...byFile.keys()].sort(), 'every shipped photo is credited and every credit is shipped');
  assert.equal(new Set(credits.map(c => c.source_page)).size, credits.length, 'no source photo used twice');
  assert.ok(byFile.has('photos/home.webp'), 'home banner credited');
  for (const name of ['minimal', 'high-country', 'desert-rivers']) {
    const facilities = require('../fixtures/' + name + '.json').facilities;
    for (const f of facilities) for (const k of [f.id, f.id + '-2', f.id + '-3']) assert.ok(byFile.has('photos/' + k + '.webp'), name + ': ' + k + ' is a credited photo');
    const sources = facilities.map(f => byFile.get('photos/' + f.id + '.webp').fetched_from);
    assert.equal(new Set(sources).size, sources.length, name + ': no photo repeated');
  }
  assert.equal(require('../contribution/contribution.json').gui_ref, 'gui.json');
});

test('the evidence index names the Host, Messaging and Mail trees the screenshots were taken with', () => {
  const fs = require('node:fs'), path = require('node:path');
  const index = fs.readFileSync(path.join(__dirname, '../evidence/README.md'), 'utf8').split('\n');
  const host = require('../evidence/screens/manifest.json').host;
  const trees = line => [...line.matchAll(/tree `([0-9a-f]{7,40})`/g)].map(m => m[1]);
  const hostLine = index.find(l => l.startsWith('| Host |')), mailLine = index.find(l => l.startsWith('| Mail |'));
  assert.equal(trees(hostLine).length, 2, 'Host line names two trees');
  assert.ok(host.runtime_web_tree.startsWith(trees(hostLine)[0]) && host.messaging_tree.startsWith(trees(hostLine)[1]), 'Host trees match screens/manifest.json');
  assert.equal(trees(mailLine).length, 1, 'Mail line names one tree');
  assert.ok(host.mail_tree.startsWith(trees(mailLine)[0]), 'Mail tree matches screens/manifest.json');
});

test('notices read like the pages: reservation numbers, dates in words, sites by name; no stored IDs', () => {
  const kinds = new Set();
  for (const f of made) for (const n of f.data.notices || []) {
    kinds.add(n.kind);
    const {title, body} = n.message.data.content;
    for (const text of [title, body.text]) {
      assert.ok(!/\b(res|cf|lk|ph|cl|alert|card|claim|hold|pv)-[\w-]+|\b\d{4}-\d{2}-\d{2}\b|T\d{2}:\d{2}/.test(text), n.kind + ' notice has no stored ID or raw date: ' + text);
    }
    assert.match(title + '\n' + body.text, /reservation number \d{4}|Reservation number: \d{4}/i);
    assert.match(n.message.data.source_object.object_id, /^res-\d{4}$/, 'the stored ID stays in source_object');
  }
  assert.deepEqual([...kinds].sort(), ['alert_posted', 'alert_updated', 'cancelled', 'closure', 'confirmation', 'late_arrival', 'modified', 'no_show', 'refund_posted'], 'every notice kind was checked');
});
