#!/usr/bin/env node
'use strict';
// Builds fixtures/binding.json, fixtures/minimal.json and the three seed users
// (fixtures/seed-commuter.json, seed-family.json, seed-occasional.json).
// Each user's history is replayed through the App's own operations at past
// virtual times on derived history trains, so fares, points, eVoucher and the
// ledger follow the App rules exactly. Run `npm run history` first (the npm
// script `seeds` does both). Usage: node scripts/build-seeds.cjs [--check]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const plugin = require('../plugin.cjs');
const K = require('../src/catalog.cjs');
const { addLedger, newYorkIso } = require('../src/common.cjs');
const APP = 'ironvale';
const SEED_TIME = require('../fixtures/clock.json').initial_time;
const PROVENANCE = { kind: 'synthetic', generator: 'ironvale-seed-users', version: '1.0.0', seed: 'ironvale-seed-users-1' };

const USERS = [
  { key: 'minimal', person_id: 'person-casey', name: 'Casey Rivera', account_id: 'ironvale-rewards' },
  { key: 'commuter', person_id: 'person-jordan', name: 'Jordan Avery', account_id: 'ironvale-rewards-commuter' },
  { key: 'family', person_id: 'person-priya', name: 'Priya Raman', account_id: 'ironvale-rewards-family' },
  { key: 'occasional', person_id: 'person-sam', name: 'Sam Okafor', account_id: 'ironvale-rewards-occasional' },
];
const binding = {
  people: USERS.map(u => ({ person_id: u.person_id, name: u.name })),
  accounts: USERS.map(u => ({ app_id: APP, account_id: u.account_id, owner_person_id: u.person_id })),
  objects: { bookings: [] },
};

const addDays = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const weekday = date => new Date(date + 'T12:00:00Z').getUTCDay();
const hhmm = text => { const [h, m] = text.split(':').map(Number); return h * 60 + m; };

function start(user, { member, email, opened, travelers, preferences, openingPoints = 0 }) {
  const data = {
    schema: 'ironvale.seed.v1', account_id: user.account_id, owner_person_id: user.person_id, provenance: { ...PROVENANCE },
    account: { name: user.name, member_number: member, email, opened_at: opened, points_balance: 0, evoucher_cents: 0 },
    travelers, preferences, bookings: [], ledger: [], train_updates: [], fare_changes: [], event_records: [],
  };
  if (openingPoints) addLedger({ virtual_now: opened }, data, 'points', 'opening_balance', openingPoints, 'Opening points balance of the seed account', null);
  return data;
}
function call(data, at, name, args) {
  const ctx = { app_id: APP, role: 'agent', virtual_now: at, binding };
  return plugin.handleTool(ctx, structuredClone(data), name, { expected_version: { epoch: 1, revision: 0 }, request_id: 'seed-' + at, ...args });
}
// First train on the date departing inside [from, to) with an open fare of the class.
function pick(date, cls, from, to, test = () => true) {
  for (const t of K.searchRoute('NYP', 'WAS', date)) {
    if (t.depart_min < hhmm(from) || t.depart_min >= hhmm(to)) continue;
    const fare = t.fares.find(f => f.label === cls && !f.sold_out);
    if (fare && test(t, fare)) return { train: t, fare };
  }
  return null;
}
function book(data, date, daysBefore, hour, choice, extra) {
  const at = newYorkIso(addDays(date, -daysBefore), hour * 60);
  const out = call(data, at, 'ironvale.bookings.create', { train_key: choice.train.train_key, fare_id: choice.fare.id, contact_phone: '', ...extra });
  return { data: out.data, booking: out.result.booking };
}
function finish(data) {
  const now = Date.parse(SEED_TIME);
  for (const b of data.bookings) {
    const leg = b.legs[0];
    const train = K.getTrain(leg.train_key);
    if (b.status === 'confirmed' && Date.parse(newYorkIso(leg.date, train.depart_min)) < now) b.status = 'completed';
  }
  plugin.validateSeed({ app_id: APP, binding, virtual_now: SEED_TIME }, data);
  return data;
}

function minimal() {
  const u = USERS[0];
  return finish(start(u, {
    member: 'IR-2026-0001', email: 'casey.rivera@example.com', opened: '2026-11-01T10:00:00-04:00', openingPoints: 18450,
    travelers: [{ profile_id: 'traveler-casey', name: u.name, passenger_type: 'adult', account_holder: true }],
    preferences: { fare_class: null, departure_window: null, payment_order: ['card'] },
  }));
}

// (a) Weekly commuter: 45 weekday-morning trips from the week of Jan 5, 2026,
// on train 2103 in Business except every eleventh week (another morning train
// in Business); one Coach trip booked for Nov 24, 2026 and cancelled, which
// leaves its eVoucher credit unspent.
function commuter() {
  const u = USERS[1];
  let data = start(u, {
    member: 'IR-2025-4182', email: 'jordan.avery@example.com', opened: '2025-12-15T10:00:00-05:00',
    travelers: [{ profile_id: 'traveler-jordan', name: u.name, passenger_type: 'adult', account_holder: true }],
    preferences: { fare_class: 'Business', departure_window: { start: '06:00', end: '08:00' }, payment_order: ['evoucher', 'card'] },
  });
  const person = { adults: 1, children: 0, passenger_names: [u.name], contact_email: 'jordan.avery@example.com', payment_method: 'card', card_number: '4111111111111111' };
  const DAYS = [2, 3, 4, 1, 5]; // Tue, Wed, Thu, Mon, Fri rotation
  let trips = 0;
  for (let week = 0; trips < 45; week++) {
    const monday = addDays('2026-01-05', week * 7);
    const other = week % 11 === 5;
    let choice = null, date = null;
    for (let k = 0; k < 5 && !choice; k++) {
      date = addDays(monday, DAYS[(week + k) % 5] - 1);
      choice = other ? pick(date, 'Business', '06:00', '08:00', t => t.train_number !== 2103) : pick(date, 'Business', '06:00', '06:30', t => t.train_number === 2103);
    }
    assert.ok(choice, 'no commuter train in week of ' + monday);
    ({ data } = book(data, date, 3, 20, choice, person));
    trips++;
  }
  const coach = pick('2026-11-24', 'Coach', '06:00', '08:00', (t, f) => f.price_cents >= 7800);
  assert.ok(coach, 'no Coach trip for the cancelled booking');
  let booking;
  ({ data, booking } = book(data, '2026-11-24', 8, 20, coach, person));
  data = call(data, '2026-11-20T12:00:00-05:00', 'ironvale.bookings.cancel', { booking_id: booking.id }).data;
  return finish(data);
}

// (b) Family: 6 trips for two adults and two children, all paid with points, midday Coach.
function family(openingPoints) {
  const u = USERS[2];
  let data = start(u, {
    member: 'IR-2025-0917', email: 'priya.raman@example.com', opened: '2025-01-10T10:00:00-05:00', openingPoints,
    travelers: [
      { profile_id: 'traveler-priya', name: 'Priya Raman', passenger_type: 'adult', account_holder: true },
      { profile_id: 'traveler-dev', name: 'Dev Raman', passenger_type: 'adult', account_holder: false },
      { profile_id: 'traveler-asha', name: 'Asha Raman', passenger_type: 'child', account_holder: false },
      { profile_id: 'traveler-kiran', name: 'Kiran Raman', passenger_type: 'child', account_holder: false },
    ],
    preferences: { fare_class: 'Coach', departure_window: { start: '09:00', end: '13:00' }, payment_order: ['points', 'card'] },
  });
  for (const date of ['2025-03-15', '2025-05-24', '2025-07-04', '2025-11-28', '2026-04-04', '2026-08-15']) {
    const choice = pick(date, 'Coach', '09:00', '13:00');
    assert.ok(choice, 'no family train on ' + date);
    ({ data } = book(data, date, 21, 19, choice, {
      adults: 2, children: 2, passenger_names: ['Priya Raman', 'Dev Raman', 'Asha Raman', 'Kiran Raman'],
      contact_email: 'priya.raman@example.com', payment_method: 'points',
    }));
  }
  return finish(data);
}

// (c) Occasional traveler: 5 trips by card, two of them with the saved companion.
function occasional() {
  const u = USERS[3];
  let data = start(u, {
    member: 'IR-2025-2650', email: 'sam.okafor@example.com', opened: '2025-02-01T10:00:00-05:00',
    travelers: [
      { profile_id: 'traveler-sam', name: 'Sam Okafor', passenger_type: 'adult', account_holder: true },
      { profile_id: 'traveler-lena', name: 'Lena Okafor', passenger_type: 'adult', account_holder: false },
    ],
    preferences: { fare_class: null, departure_window: null, payment_order: ['card'] },
  });
  const plan = [
    ['2025-04-17', 'Business', '08:00', '11:00', 1], ['2025-09-12', 'Coach', '14:00', '18:00', 2], ['2026-02-14', 'Coach', '10:00', '14:00', 2],
    ['2026-06-03', 'Business', '07:00', '10:00', 1], ['2026-10-09', 'First', '15:00', '19:00', 1],
  ];
  for (const [date, cls, from, to, adults] of plan) {
    const choice = pick(date, cls, from, to);
    assert.ok(choice, 'no occasional train on ' + date);
    ({ data } = book(data, date, 10, 21, choice, {
      adults, children: 0, passenger_names: adults === 2 ? ['Sam Okafor', 'Lena Okafor'] : ['Sam Okafor'],
      contact_email: 'sam.okafor@example.com', payment_method: 'card', card_number: '5555555555554444',
    }));
  }
  return finish(data);
}

const familyNeed = family(1000000).ledger.filter(e => e.movement === 'redemption').reduce((n, e) => n - e.delta, 0);
const outputs = {
  'fixtures/binding.json': binding, 'fixtures/minimal.json': minimal(), 'fixtures/seed-commuter.json': commuter(),
  'fixtures/seed-family.json': family(familyNeed + 14250), 'fixtures/seed-occasional.json': occasional(),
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
