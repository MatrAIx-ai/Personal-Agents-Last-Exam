#!/usr/bin/env node
'use strict';
// Builds fixtures/binding.json, fixtures/minimal.json and the three seed users
// (fixtures/seed-frequent.json, seed-family.json, seed-credit.json).
// Each user's history is replayed through the App's own operations at past
// virtual times on derived history flights, so fares, miles, travel credit and
// the ledger follow the App rules exactly. Run `npm run history` first (the npm
// script `seeds` does both). Usage: node scripts/build-seeds.cjs [--check]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const plugin = require('../plugin.cjs');
const K = require('../src/catalog.cjs');
const { addLedger, newYorkIso, newYorkInstant, hhmm } = require('../src/common.cjs');
const APP = 'heronwing';
const SEED_TIME = require('../fixtures/clock.json').initial_time;
const PROVENANCE = { kind: 'synthetic', generator: 'heronwing-seed-users', version: '1.0.0', seed: 'heronwing-seed-users-1' };
const CARD = { card_number: '4111 1111 1111 1111', card_expiry: '09/29', card_cvv: '123' };

const USERS = {
  minimal: { person_id: 'person-casey', name: 'Casey Rivera', account_id: 'heronwing-miles' },
  frequent: { person_id: 'person-morgan', name: 'Morgan Ellis', account_id: 'hwa-user-frequent' },
  family: { person_id: 'person-alex', name: 'Alex Moreno', account_id: 'hwa-user-family' },
  credit: { person_id: 'person-sam', name: 'Sam Whitfield', account_id: 'hwa-user-credit' },
};
const binding = {
  people: Object.values(USERS).map(u => ({ person_id: u.person_id, name: u.name })),
  accounts: Object.values(USERS).map(u => ({ app_id: APP, account_id: u.account_id, owner_person_id: u.person_id })),
  objects: { bookings: [] },
};

const addDays = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const weekday = date => new Date(date + 'T12:00:00Z').getUTCDay();

function start(user, { member, email, opened, travelers, preferences, openingMiles = 0 }) {
  const data = {
    schema: 'heronwing.seed.v1', account_id: user.account_id, owner_person_id: user.person_id, provenance: { ...PROVENANCE },
    account: { name: user.name, member_number: member, email, opened_at: opened, miles_balance: 0, travel_credit_cents: 0 },
    travelers, preferences, bookings: [], ledger: [], flight_updates: [], fare_changes: [], event_records: [],
  };
  addLedger({ virtual_now: opened }, data, 'opening_balance', { miles: openingMiles }, 'Opening Heronwing Miles balance', null);
  return data;
}
function call(data, at, name, args) {
  const ctx = { app_id: APP, role: 'agent', virtual_now: at, binding };
  return plugin.handleTool(ctx, structuredClone(data), name, { expected_version: { epoch: 1, revision: 0 }, request_id: 'seed-' + at, ...args });
}
// The first flight on the route and date departing inside [from, to) whose cabin is open.
function pick(fromCode, toCode, date, product, from, to, test = () => true) {
  for (const f of K.routeFlights(fromCode, toCode, date)) {
    if (hhmm(f.depart_local) < hhmm(from) || hhmm(f.depart_local) >= hhmm(to)) continue;
    const cell = f.fares.find(x => x.product_id === product);
    if (cell && cell.total_cents != null && test(f, cell)) return f;
  }
  return null;
}
const leg = (f, product) => ({ from_code: f.from_code, to_code: f.to_code, date: f.date, flight_number: f.flight_number, fare_product_id: product });
const passenger = (t, type) => ({ pax_type: type, first_name: t.first_name, last_name: t.last_name, dob: t.dob, gender: t.gender, loyalty_number: t.loyalty_number });

function book(data, bookedOn, hour, args) {
  const out = call(data, newYorkIso(bookedOn, hour * 60), 'heronwing.bookings.create', args);
  return { data: out.data, booking: out.result.booking };
}
function finish(data) {
  const now = Date.parse(SEED_TIME);
  for (const b of data.bookings) {
    if (b.status === 'active' && b.segments.every(s => newYorkInstant(s.date, s.depart_local) < now)) b.status = 'completed';
  }
  plugin.validateSeed({ app_id: APP, binding, virtual_now: SEED_TIME }, data);
  return data;
}

function minimal() {
  const u = USERS.minimal;
  return finish(start(u, {
    member: 'HW-2026-0001', email: 'casey.rivera@example.com', opened: '2026-11-01T10:00:00-04:00', openingMiles: 60000,
    travelers: [{ profile_id: 'traveler-casey', first_name: 'Casey', last_name: 'Rivera', dob: '1990-04-12', gender: 'Female', passenger_type: 'adult', account_holder: true, loyalty_number: 'HW-2026-0001' }],
    preferences: { cabin: null, departure_window: null, payment_order: ['card'] },
  }));
}

// (a) Frequent ATL to JFK flyer: 12 trips out and back (24 one-way trips) from
// January 2025 to November 2026. Out on the Monday of the second week on the
// first morning nonstop in Main Cabin, back on the Wednesday of the same week on
// the first late-afternoon nonstop in Main Cabin (JFK to ATL flies on Wednesdays
// only). All by card except two award trips paid with miles.
function frequent(openingMiles) {
  const u = USERS.frequent;
  const me = { first_name: 'Morgan', last_name: 'Ellis', dob: '1984-02-20', gender: 'Male', loyalty_number: 'HW-2024-3107' };
  let data = start(u, {
    member: 'HW-2024-3107', email: 'morgan.ellis@example.com', opened: '2024-11-15T10:00:00-05:00', openingMiles,
    travelers: [{ profile_id: 'traveler-morgan', ...me, passenger_type: 'adult', account_holder: true }],
    preferences: { cabin: 'main', departure_window: { start: '07:00', end: '10:00' }, payment_order: ['card', 'miles'] },
  });
  const months = ['2025-01', '2025-03', '2025-05', '2025-07', '2025-09', '2025-11', '2026-01', '2026-03', '2026-05', '2026-07', '2026-09', '2026-11'];
  const awards = new Set(['2025-09|return', '2026-07|outbound']);
  for (const month of months) {
    let monday = month + '-08';
    while (weekday(monday) !== 1) monday = addDays(monday, 1);
    const wednesday = addDays(monday, 2);
    const out = pick('ATL', 'JFK', monday, 'main', '07:00', '10:00', f => f.stops === 0);
    const back = pick('JFK', 'ATL', wednesday, 'main', '16:00', '22:00', f => f.stops === 0);
    assert.ok(out && back, 'no frequent flyer flights in ' + month);
    for (const [direction, f] of [['outbound', out], ['return', back]]) {
      const pay = awards.has(month + '|' + direction) ? { payment_method: 'miles' } : { payment_method: 'card', ...CARD, card_name: u.name };
      ({ data } = book(data, addDays(monday, -14), 20, {
        trip_type: 'oneway', outbound: leg(f, 'main'), return_leg: null, adults: 1, children: 0, passengers: [passenger(me, 'adult')],
        contact_email: 'morgan.ellis@example.com', contact_phone: '404-555-0142', ...pay,
      }));
    }
  }
  return finish(data);
}

// (b) Family of two adults and two children: 3 round trips ATL to JFK on a
// Saturday, back on the Wednesday after, Main Cabin, by card; children pay 85%.
function family() {
  const u = USERS.family;
  const people = [
    { profile_id: 'traveler-alex', first_name: 'Alex', last_name: 'Moreno', dob: '1985-07-09', gender: 'Female', passenger_type: 'adult', account_holder: true, loyalty_number: 'HW-2025-0917' },
    { profile_id: 'traveler-jordan', first_name: 'Jordan', last_name: 'Moreno', dob: '1983-11-30', gender: 'Male', passenger_type: 'adult', account_holder: false, loyalty_number: null },
    { profile_id: 'traveler-sofia', first_name: 'Sofia', last_name: 'Moreno', dob: '2016-05-14', gender: 'Female', passenger_type: 'child', account_holder: false, loyalty_number: null },
    { profile_id: 'traveler-leo', first_name: 'Leo', last_name: 'Moreno', dob: '2019-09-02', gender: 'Male', passenger_type: 'child', account_holder: false, loyalty_number: null },
  ];
  let data = start(u, {
    member: 'HW-2025-0917', email: 'alex.moreno@example.com', opened: '2025-01-20T10:00:00-05:00',
    travelers: people, preferences: { cabin: 'main', departure_window: { start: '09:00', end: '13:00' }, payment_order: ['card'] },
  });
  for (const saturday of ['2025-04-12', '2025-07-05', '2026-06-27']) {
    const wednesday = addDays(saturday, 4);
    const out = pick('ATL', 'JFK', saturday, 'main', '09:00', '13:00', f => f.stops === 0);
    const back = pick('JFK', 'ATL', wednesday, 'main', '09:00', '15:00', f => f.stops === 0);
    assert.ok(out && back, 'no family flights for ' + saturday);
    ({ data } = book(data, addDays(saturday, -30), 21, {
      trip_type: 'roundtrip', outbound: leg(out, 'main'), return_leg: leg(back, 'main'), adults: 2, children: 2,
      passengers: people.map(p => passenger(p, p.passenger_type)), contact_email: 'alex.moreno@example.com', contact_phone: '678-555-0123',
      payment_method: 'card', ...CARD, card_name: u.name,
    }));
  }
  return finish(data);
}

// (c) Travel credit user: 6 completed trips, the last on HWA 2420 ATL to JFK in
// Main Cabin on Wednesday, Nov 18, 2026, and a Main Cabin trip on Oct 27, 2026
// that was cancelled on Oct 12, 2026, leaving its travel credit unspent.
function credit() {
  const u = USERS.credit;
  const me = { first_name: 'Sam', last_name: 'Whitfield', dob: '1979-03-03', gender: 'Male', loyalty_number: 'HW-2023-5581' };
  let data = start(u, {
    member: 'HW-2023-5581', email: 'sam.whitfield@example.com', opened: '2025-12-01T10:00:00-05:00',
    travelers: [{ profile_id: 'traveler-sam', ...me, passenger_type: 'adult', account_holder: true }],
    preferences: { cabin: 'main', departure_window: { start: '07:00', end: '10:00' }, payment_order: ['travel_credit', 'card'] },
  });
  const trip = (from, to, date, product, flight) => {
    const f = K.getFlight(from, to, date, flight);
    assert.ok(f && f.fares.find(x => x.product_id === product).total_cents != null, `no ${product} on ${flight} ${date}`);
    return f;
  };
  const plan = [
    ['ATL', 'JFK', '2026-03-11', 'extra_legroom', 'HWA 2378'], ['JFK', 'ATL', '2026-03-18', 'main', 'HWA 2342'],
    ['ATL', 'JFK', '2026-06-10', 'main', 'HWA 2380'], ['ATL', 'JFK', '2026-08-19', 'first', 'HWA 2398'],
    ['JFK', 'ATL', '2026-09-16', 'main', 'HWA 2293'], ['ATL', 'JFK', '2026-11-18', 'main', 'HWA 2420'],
  ];
  const args = (f, product) => ({
    trip_type: 'oneway', outbound: leg(f, product), return_leg: null, adults: 1, children: 0, passengers: [passenger(me, 'adult')],
    contact_email: 'sam.whitfield@example.com', contact_phone: '470-555-0177', payment_method: 'card', ...CARD, card_name: u.name,
  });
  for (const [from, to, date, product, flight] of plan) {
    if (date === '2026-11-18') {
      // The cancelled October trip comes first in time.
      let cancelled;
      ({ data, booking: cancelled } = book(data, '2026-10-01', 19, args(trip('ATL', 'JFK', '2026-10-27', 'main', 'HWA 2398'), 'main')));
      data = call(data, '2026-10-12T12:00:00-04:00', 'heronwing.bookings.cancel', { booking_id: cancelled.id }).data;
    }
    ({ data } = book(data, addDays(date, -21), 19, args(trip(from, to, date, product, flight), product)));
  }
  return finish(data);
}

// The frequent flyer's opening balance is what the two award trips need beyond
// the miles earned before them, plus a small remainder.
const probe = frequent(1000000);
let low = Infinity;
for (const e of probe.ledger) low = Math.min(low, e.miles_balance_after);
const opening = Math.ceil((1000000 - low + 2500) / 1000) * 1000;
const outputs = {
  'fixtures/binding.json': binding, 'fixtures/minimal.json': minimal(), 'fixtures/seed-frequent.json': frequent(opening),
  'fixtures/seed-family.json': family(), 'fixtures/seed-credit.json': credit(),
};
const stale = [];
for (const [file, value] of Object.entries(outputs)) {
  const text = JSON.stringify(value, null, 2) + '\n', full = path.join(root, file);
  assert.ok(Buffer.byteLength(text) < 2 * 1024 * 1024, file + ' must stay under the 2 MiB env.load_seed cap');
  if (process.argv.includes('--check')) { if (!fs.existsSync(full) || fs.readFileSync(full, 'utf8') !== text) stale.push(file); }
  else fs.writeFileSync(full, text);
}
if (stale.length) { console.error('Out of date: ' + stale.join(', ')); process.exit(1); }
console.log(process.argv.includes('--check') ? 'Seeds are up to date.' : 'Wrote ' + Object.keys(outputs).join(', '));
