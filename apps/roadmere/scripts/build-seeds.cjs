#!/usr/bin/env node
'use strict';
// Builds fixtures/binding.json, fixtures/minimal.json and the three seed users
// (fixtures/seed-frequent.json, seed-household.json, seed-occasional.json).
// Each user's rental history is replayed through the App's own operations at
// past virtual times on derived history rates, so totals, points and the ledger
// follow the App rules exactly. Run `npm run history` first (the npm script
// `seeds` does both). Usage: node scripts/build-seeds.cjs [--check]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const plugin = require('../plugin.cjs');
const K = require('../src/catalog.cjs');
const { addLedger } = require('../src/common.cjs');
const APP = 'roadmere';
const LOC = 'WAS-UNION';
const SEED_TIME = require('../fixtures/clock.json').initial_time;
const PROVENANCE = { kind: 'synthetic', generator: 'roadmere-seed-users', version: '1.0.0', seed: 'roadmere-seed-users-1' };
const CARD = { card_number: '4111 1111 1111 1111', card_expiry: '09/29', card_cvv: '123' };

const USERS = {
  minimal: { person_id: 'person-casey', name: 'Casey Rivera', account_id: 'roadmere-rewards' },
  frequent: { person_id: 'person-jordan', name: 'Jordan Hale', account_id: 'roadmere-frequent' },
  household: { person_id: 'person-dana', name: 'Dana Okafor', account_id: 'roadmere-household' },
  occasional: { person_id: 'person-priya', name: 'Priya Raman', account_id: 'roadmere-occasional' },
};
const binding = {
  people: Object.values(USERS).map(u => ({ person_id: u.person_id, name: u.name })),
  accounts: Object.values(USERS).map(u => ({ app_id: APP, account_id: u.account_id, owner_person_id: u.person_id })),
  objects: { reservations: [] },
};

const addDays = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const weekday = date => new Date(date + 'T12:00:00Z').getUTCDay();
function nthWeekday(month, wd, n) {
  let d = month + '-01';
  while (weekday(d) !== wd) d = addDays(d, 1);
  return addDays(d, 7 * (n - 1));
}
const ageOn = (dob, date) => {
  const [y, m, d] = dob.split('-').map(Number), [Y, M, D] = date.split('-').map(Number);
  return Y - y - (M < m || (M === m && D < d) ? 1 : 0);
};

function start(user, { member, email, opened, drivers, preferences }) {
  const data = {
    schema: 'roadmere.seed.v1', account_id: user.account_id, owner_person_id: user.person_id, provenance: { ...PROVENANCE },
    account: { name: user.name, member_number: member, email, opened_at: opened, points_balance: 0 },
    drivers, preferences, reservations: [], ledger: [], rate_changes: [], location_closures: [], event_records: [],
  };
  addLedger({ virtual_now: opened }, data, 'opening_balance', 0, 'Roadmere Rewards account opened', null);
  return data;
}
let seq = 0;
function call(data, at, name, args) {
  const ctx = { app_id: APP, role: 'agent', virtual_now: at, binding };
  return plugin.handleTool(ctx, structuredClone(data), name, { expected_version: { epoch: 1, revision: 0 }, request_id: 'seed-' + (++seq), ...args });
}
// Book one rental at a past time: `bookedOn` at `hour`:00 local time.
function book(data, bookedOn, hour, primary, rental) {
  const at = K.localIso(`${bookedOn}T${String(hour).padStart(2, '0')}:00`);
  const pickupDate = rental.pickup_at.slice(0, 10);
  const out = call(data, at, 'roadmere.reservations.create', {
    pickup_location_code: LOC, dropoff_location_code: LOC, pickup_at: rental.pickup_at, return_at: rental.return_at,
    driver_age: ageOn(primary.date_of_birth, pickupDate), car_class_code: rental.car_class_code, rate_type: rental.rate_type,
    extras: rental.extras || [],
    driver: { first_name: primary.first_name, last_name: primary.last_name, email: primary.email, phone: primary.phone, license_number: primary.license_number },
    additional_drivers: (rental.additional || []).map(p => ({ first_name: p.first_name, last_name: p.last_name, age: ageOn(p.date_of_birth, pickupDate) })),
    ...CARD, card_name: primary.first_name + ' ' + primary.last_name,
  });
  return { data: out.data, reservation: out.result.reservation };
}
function finish(data) {
  const now = Date.parse(SEED_TIME);
  for (const r of data.reservations) if (r.status === 'confirmed' && K.localInstant(r.return_at) < now) r.status = 'completed';
  plugin.validateSeed({ app_id: APP, binding, virtual_now: SEED_TIME }, data);
  return data;
}
const noPreferences = () => ({ location_code: null, car_class_code: null, rate_type: null, extras: [] });

function minimal() {
  const u = USERS.minimal;
  return finish(start(u, {
    member: 'RR-20260001', email: 'casey.rivera@example.com', opened: '2026-11-01T10:00:00-04:00',
    drivers: [{ profile_id: 'driver-casey', role: 'primary', first_name: 'Casey', last_name: 'Rivera', date_of_birth: '1990-04-12', email: 'casey.rivera@example.com', phone: '202-555-0100', license_number: 'DC-1234567' }],
    preferences: noPreferences(),
  }));
}

// (a) Frequent renter: 20 completed weekend rentals at WAS-UNION from January
// 2025 to November 2026, Friday 10:00 to Monday 10:00, booked 12 days ahead.
// Medium Sedan (ICAR) on Pay Later with no extras (LDW declined) every time but
// two (Standard 2/4 Door, SCAR). No saved class or rate type preference, so the
// usual choice is known only from the rental history.
function frequent() {
  const u = USERS.frequent;
  const me = { profile_id: 'driver-jordan', role: 'primary', first_name: 'Jordan', last_name: 'Hale', date_of_birth: '1986-03-14', email: 'jordan.hale@example.com', phone: '202-555-0147', license_number: 'DC-5530192' };
  let data = start(u, { member: 'RR-20240317', email: me.email, opened: '2024-11-04T12:00:00-05:00', drivers: [me], preferences: { ...noPreferences(), location_code: LOC } });
  const months = ['2025-01', '2025-02', '2025-03', '2025-04', '2025-05', '2025-06', '2025-07', '2025-09', '2025-10', '2025-11',
    '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-09', '2026-10', '2026-11'];
  const scar = new Set(['2025-06', '2026-04']);
  for (const month of months) {
    const friday = nthWeekday(month, 5, 2);
    ({ data } = book(data, addDays(friday, -12), 19, me, {
      pickup_at: friday + 'T10:00', return_at: addDays(friday, 3) + 'T10:00', car_class_code: scar.has(month) ? 'SCAR' : 'ICAR', rate_type: 'paylater',
    }));
  }
  return finish(data);
}

// (b) Household: a saved profile for the renter and for a 23-year-old additional
// driver (born May 20, 2003). 4 completed rentals with that additional driver,
// so each shows the Additional Driver line and the young driver fee.
function household() {
  const u = USERS.household;
  const dana = { profile_id: 'driver-dana', role: 'primary', first_name: 'Dana', last_name: 'Okafor', date_of_birth: '1978-09-02', email: 'dana.okafor@example.com', phone: '301-555-0186', license_number: 'MD-O21047783' };
  const theo = { profile_id: 'driver-theo', role: 'additional', first_name: 'Theo', last_name: 'Okafor', date_of_birth: '2003-05-20', email: '', phone: '', license_number: 'MD-O21088410' };
  let data = start(u, { member: 'RR-20250214', email: dana.email, opened: '2025-02-14T12:00:00-05:00', drivers: [dana, theo], preferences: { location_code: LOC, car_class_code: 'MVAR', rate_type: null, extras: [{ code: 'CST', qty: 1 }] } });
  const plan = [
    ['2025-06-20', '2025-07-03T09:00', '2025-07-07T09:00', 'MVAR', 'paylater', [{ code: 'CST', qty: 1 }]],
    ['2025-11-05', '2025-11-26T12:00', '2025-11-30T12:00', 'IFAR', 'paynow', []],
    ['2026-03-30', '2026-04-17T09:00', '2026-04-19T18:00', 'SFAR', 'paylater', []],
    ['2026-07-27', '2026-08-14T09:00', '2026-08-18T09:00', 'MVAR', 'paylater', [{ code: 'CST', qty: 1 }]],
  ];
  for (const [bookedOn, pickup_at, return_at, car_class_code, rate_type, extras] of plan) {
    ({ data } = book(data, bookedOn, 20, dana, { pickup_at, return_at, car_class_code, rate_type, extras, additional: [theo] }));
  }
  return finish(data);
}

// (c) Occasional Pay Now renter: 3 rentals, all Pay Now. Two completed; a May
// 2026 rental booked on Apr 20 and cancelled on May 10, more than 24 hours after
// booking and more than 24 hours before pickup, so the $100 fee applied.
function occasional() {
  const u = USERS.occasional;
  const me = { profile_id: 'driver-priya', role: 'primary', first_name: 'Priya', last_name: 'Raman', date_of_birth: '1991-11-08', email: 'priya.raman@example.com', phone: '571-555-0129', license_number: 'VA-R44021967' };
  let data = start(u, { member: 'RR-20250903', email: me.email, opened: '2025-09-03T12:00:00-04:00', drivers: [me], preferences: { ...noPreferences(), rate_type: 'paynow' } });
  ({ data } = book(data, '2025-09-29', 21, me, { pickup_at: '2025-10-17T08:00', return_at: '2025-10-19T20:00', car_class_code: 'SCAR', rate_type: 'paynow' }));
  let cancelled;
  ({ data, reservation: cancelled } = book(data, '2026-04-20', 21, me, { pickup_at: '2026-05-22T09:00', return_at: '2026-05-26T09:00', car_class_code: 'IFDR', rate_type: 'paynow' }));
  data = call(data, K.localIso('2026-05-10T14:00'), 'roadmere.reservations.cancel', { code: cancelled.code }).data;
  ({ data } = book(data, '2026-08-24', 21, me, { pickup_at: '2026-09-11T10:00', return_at: '2026-09-14T10:00', car_class_code: 'SCAR', rate_type: 'paynow', extras: [{ code: 'LDW', qty: 1 }] }));
  const r = data.reservations.find(x => x.code === cancelled.code);
  assert.equal(r.refund.fee_cents, 10000, 'the May 2026 cancellation carries the $100 fee');
  return finish(data);
}

const outputs = {
  'fixtures/binding.json': binding, 'fixtures/minimal.json': minimal(), 'fixtures/seed-frequent.json': frequent(),
  'fixtures/seed-household.json': household(), 'fixtures/seed-occasional.json': occasional(),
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
