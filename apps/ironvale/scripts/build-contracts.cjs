#!/usr/bin/env node
'use strict';
// Writes tools.json, schemas/{seed,state,events}.schema.json, fixtures/policies.json,
// the operation list in contribution/contribution.json and the expected counts in
// contribution/dataset.json from one definition, so they cannot drift apart.
// Usage: node scripts/build-contracts.cjs [--check]
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const APP = 'ironvale';
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
const E = require('../src/events.cjs');

const str = (extra = {}) => ({ type: 'string', ...extra });
const int = (min = 0, extra = {}) => ({ type: 'integer', minimum: min, ...extra });
const nullable = s => ({ anyOf: [s, { type: 'null' }] });
const obj = (properties, required = Object.keys(properties), extra = {}) => ({ type: 'object', properties, required, additionalProperties: false, ...extra });
const ID = str({ pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$' });
const TIME = str({ format: 'date-time' });
const DATE = str({ pattern: '^\\d{4}-\\d{2}-\\d{2}$' });
const STATION = str({ pattern: '^[A-Z]{3}$' });
const TRAIN_KEY = str({ pattern: '^\\d{4}-\\d{2}-\\d{2}\\.\\d{1,5}\\.\\d{1,4}$' });
const FARE_ID = { enum: ['coach', 'business', 'first', 'private'] };
const CLASS = { enum: ['Coach', 'Business', 'First', 'Private Rooms'] };
const POLICY = { enum: ['original', 'evoucher', 'none'] };
const PAYMENT = { enum: ['card', 'points', 'evoucher'] };
const STATUS = { enum: ['confirmed', 'completed', 'cancelled'] };
const HHMM = str({ pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' });
const TEXT = (max = 300, min = 0) => str({ minLength: min, maxLength: max });
const VER = obj({ epoch: int(1), revision: int(0) });

const PROVENANCE = { anyOf: [
  obj({ kind: { const: 'real' }, source_id: str(), source_page: str(), collected_on: DATE, method: str() }),
  obj({ kind: { const: 'synthetic' }, generator: str(), version: str(), seed: str(), timetable_from: DATE, fares_from: DATE }),
] };
const FARE_VIEW = obj({ id: FARE_ID, label: CLASS, class_name: TEXT(40, 1), policy: POLICY, policy_label: TEXT(200, 1), price_cents: int(), points: int(), seats_left: nullable(int()), sold_out: { type: 'boolean' }, changed_by_event: nullable(ID) });
const DELAY = obj({ delay_minutes: int(1, { maximum: 1440 }), estimated_departure: HHMM, estimated_arrival: HHMM, reason: TEXT(80, 1) });
const TRAIN_VIEW = obj({
  train_key: TRAIN_KEY, train_number: int(), train_name: TEXT(80, 1), from_code: STATION, to_code: STATION, date: DATE,
  depart_time: TEXT(20, 1), arrive_time: TEXT(20, 1), depart_min: int(), duration_min: int(), miles: int(), lowest_cents: nullable(int()),
  data_source: { enum: ['real', 'synthetic'] }, provenance: PROVENANCE, fares: { type: 'array', items: FARE_VIEW },
  service_status: { enum: ['scheduled', 'delayed', 'cancelled'] }, delay: nullable(DELAY), cancellation_reason: nullable(TEXT(80, 1)),
});
const LEG = obj({
  direction: { const: 'outbound' }, train_key: TRAIN_KEY, train_number: int(), train_name: TEXT(80, 1), from_code: STATION, to_code: STATION, date: DATE,
  depart_time: TEXT(20, 1), arrive_time: TEXT(20, 1), duration_min: int(), fare_id: FARE_ID, fare_label: CLASS, class_name: TEXT(40, 1), policy: POLICY,
  price_cents: int(), points: int(), data_source: { enum: ['real', 'synthetic'] }, leg_total_cents: int(), leg_points: int(),
  service_status: { enum: ['scheduled', 'delayed', 'cancelled_by_operator'] }, delay: nullable(DELAY), operator_rebooking: { type: 'boolean' },
});
const REFUND = obj({
  card_refund_cents: int(), points_refunded: int(), evoucher_credit_cents: int(), evoucher_refunded_cents: int(),
  forfeited_cents: int(), forfeited_points: int(), points_clawed_back: int(), operator_cancelled: { type: 'boolean' }, summary: TEXT(1000, 1),
});
const CHANGE = obj({ at: TIME, from_train_key: TRAIN_KEY, from_fare_id: FARE_ID, to_train_key: TRAIN_KEY, to_fare_id: FARE_ID, difference_cents: { type: 'integer' }, difference_points: { type: 'integer' }, note: TEXT(300, 1) });
const BOOKING = obj({
  id: ID, code: str({ pattern: '^[A-Z0-9]{6}$' }), account_id: ID, status: STATUS, trip_type: { const: 'oneway' },
  from_code: STATION, to_code: STATION, from_label: TEXT(120, 1), to_label: TEXT(120, 1), depart_date: DATE,
  passengers: int(1, { maximum: 16 }), adults: int(1, { maximum: 8 }), children: int(0, { maximum: 8 }),
  passenger_names: { type: 'array', items: TEXT(80, 1), minItems: 1, maxItems: 16 }, contact_email: TEXT(120, 3), contact_phone: TEXT(30),
  payment_method: PAYMENT, card_last4: nullable(str({ pattern: '^\\d{4}$' })), coupon_code: nullable(TEXT(40, 1)),
  total_cents: int(), points_used: int(), points_earned: int(), evoucher_used_cents: int(), seat_preference: TEXT(30),
  legs: { type: 'array', items: LEG, minItems: 1, maxItems: 1 }, refund: nullable(REFUND), changes: { type: 'array', items: CHANGE },
  created_at: TIME, cancelled_at: nullable(TIME),
});
const LEDGER = obj({
  id: ID, account_id: ID, kind: { enum: ['points', 'evoucher'] },
  movement: { enum: ['opening_balance', 'redemption', 'earning', 'refund', 'clawback', 'evoucher_issued', 'evoucher_applied', 'change_settlement'] },
  delta: { type: 'integer' }, balance_after: int(), description: TEXT(300, 1), booking_code: nullable(str({ pattern: '^[A-Z0-9]{6}$' })), created_at: TIME,
});
const ACCOUNT = obj({ name: TEXT(80, 1), member_number: str({ pattern: '^IR-\\d{4}-\\d{4}$' }), email: TEXT(120, 3), opened_at: TIME, points_balance: int(), evoucher_cents: int() });
const TRAVELER = obj({ profile_id: ID, name: TEXT(80, 1), passenger_type: { enum: ['adult', 'child'] }, account_holder: { type: 'boolean' } });
const PREFERENCES = obj({ fare_class: nullable(CLASS), departure_window: nullable(obj({ start: HHMM, end: HHMM })), payment_order: { type: 'array', items: PAYMENT, uniqueItems: true } });
const TRAIN_UPDATE = obj({ train_key: TRAIN_KEY, status: { enum: ['delayed', 'cancelled'] }, delay_minutes: nullable(int(1, { maximum: 1440 })), estimated_departure: nullable(HHMM), estimated_arrival: nullable(HHMM), reason: TEXT(80, 1), event_id: ID, at: TIME });
const FARE_CHANGE = obj({ train_key: TRAIN_KEY, fare_id: FARE_ID, class_name: CLASS, price_cents: int(), sold_out: { type: 'boolean' }, event_id: ID, at: TIME });
const EVENT_RECORD = obj({
  event_id: ID, operation: { enum: E.EVENT_TYPES }, at: TIME, train_number: int(), service_date: DATE, outcome: { enum: ['applied', 'refused'] },
  refusal_code: nullable({ enum: ['train_number_zero', 'no_matching_train', 'multiple_matching_trains', 'train_already_cancelled', 'train_departed', 'class_not_offered'] }),
  reason: nullable(TEXT(300, 1)), train_key: nullable(TRAIN_KEY), affected_booking_ids: { type: 'array', items: ID },
});
const GENERATED = obj({ kind: { const: 'synthetic' }, generator: str(), version: str(), seed: str() });

const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:ironvale:seed:1',
  title: 'Ironvale Rail seed: one Ironvale Rewards account with its travelers, preferences, bookings and ledger',
  ...obj({
    schema: { const: 'ironvale.seed.v1' }, account_id: str({ pattern: '^ironvale-rewards(-[a-z0-9]{1,30})?$' }), owner_person_id: ID,
    provenance: nullable(GENERATED), account: ACCOUNT, travelers: { type: 'array', items: TRAVELER, maxItems: 12 }, preferences: PREFERENCES,
    bookings: { type: 'array', items: BOOKING, maxItems: 2000 }, ledger: { type: 'array', items: LEDGER, maxItems: 10000 },
    train_updates: { type: 'array', items: TRAIN_UPDATE }, fare_changes: { type: 'array', items: FARE_CHANGE }, event_records: { type: 'array', items: EVENT_RECORD },
  }),
};

// [suffix, read_only, description, input properties, required inputs, result properties]
const BOOK_IN = {
  train_key: TRAIN_KEY, fare_id: FARE_ID, adults: int(1, { maximum: 8 }), children: int(0, { maximum: 8 }),
  passenger_names: { type: 'array', items: TEXT(80, 1), minItems: 1, maxItems: 16 }, contact_email: TEXT(120, 3), contact_phone: TEXT(30),
  payment_method: PAYMENT, card_number: TEXT(25), card_name: TEXT(80), coupon_code: TEXT(40), seat_preference: TEXT(30),
};
const DEFS = [
  ['catalog.get', true, 'The current time of the run (as_of), the station list, the services that appear in the data, the one bookable route (NYP to WAS), the real snapshot dates and the derived history window, and the points rules.',
    {}, [], { as_of: TIME, stations: { type: 'array' }, services: { type: 'array', items: str() }, route: obj({ from_code: STATION, to_code: STATION }), snapshot: { type: 'object' }, derived: { type: 'object' }, points_per_dollar: int(), earn_points_per_dollar: int() }],
  ['trains.search', true, 'Trains from one station to another on one date with every fare class, its price in dollars and in points, its fare rule and its sold-out status. Only New York Penn Station (NYP) to Washington Union Station (WAS) has trains: real December 2026 snapshot dates and derived history dates 2025-01-01 to 2026-11-30 (each train carries its provenance). Every other route, direction or date returns no trains. Optional class filter.',
    { from: STATION, to: STATION, date: DATE, class_name: CLASS }, ['from', 'to', 'date'], { date: DATE, coverage: { enum: ['real', 'synthetic', 'none'] }, trains: { type: 'array', items: TRAIN_VIEW } }],
  ['account.get', true, 'The Ironvale Rewards account: points and eVoucher balances, the full ledger newest first (every redemption, earning, refund, clawback and change settlement), saved traveler profiles, preferences (fare class, departure window, payment order) and booking counts.',
    {}, [], { account: ACCOUNT, travelers: { type: 'array', items: TRAVELER }, preferences: PREFERENCES, ledger: { type: 'array', items: LEDGER }, counts: obj({ confirmed: int(), completed: int(), cancelled: int() }) }],
  ['bookings.create', false, 'Book one train and fare class for one or more passengers (adults first, then children; children pay half fare) with a simulated card, Ironvale Rewards points (36 points per $1) or eVoucher. Card and eVoucher bookings earn 2 points per $1. The fare is read from the timetable; refused for an unknown train (unknown_train), a fare the train does not offer (unknown_fare), a sold-out fare (sold_out), a departed train (departed), too few points (insufficient_points), too little eVoucher (insufficient_evoucher) or a bad card number (invalid_card).',
    BOOK_IN, ['train_key', 'fare_id', 'adults', 'children', 'passenger_names', 'contact_email', 'payment_method'], { booking: BOOKING }],
  ['bookings.list', true, 'All reservations of the account (My Trips), latest travel date first, including completed and cancelled ones. Optional status filter.',
    { status: STATUS }, [], { total: int(), bookings: { type: 'array', items: BOOKING } }],
  ['bookings.find', true, 'Find one reservation by its 6-character reservation number and a passenger last name. Returns null when either does not match.',
    { code: TEXT(10, 1), last_name: TEXT(80, 1) }, ['code', 'last_name'], { booking: nullable(BOOKING) }],
  ['bookings.cancel_preview', true, 'The exact refund a cancellation would apply now, by fare rule and payment method, including points clawed back. Equal to what bookings.cancel applies.',
    { booking_id: ID }, ['booking_id'], { booking_id: ID, code: str(), refund: REFUND }],
  ['bookings.cancel', false, 'Cancel a confirmed reservation and apply the refund by fare rule: to the original payment method, as eVoucher credit only, or forfeited. Points earned on the booking are clawed back. Refused for cancelled or completed trips.',
    { booking_id: ID }, ['booking_id'], { booking: BOOKING, refund: REFUND }],
  ['bookings.change', false, 'Change a confirmed reservation to another train or fare class under the same reservation number. The fare or points difference is settled in the original payment method (card charge or refund simulated, points or eVoucher balance), and points earning is adjusted.',
    { booking_id: ID, train_key: TRAIN_KEY, fare_id: FARE_ID, seat_preference: TEXT(30) }, ['booking_id', 'train_key', 'fare_id'],
    { booking: BOOKING, difference_cents: { type: 'integer' }, difference_points: { type: 'integer' }, note: TEXT(300, 1) }],
];
const tools = DEFS.map(([suffix, ro, description, props, required, result]) => {
  const name = APP + '.' + suffix;
  const input = ro ? obj(props, required) : obj({ ...props, expected_version: VER, request_id: str({ minLength: 1, maxLength: 200 }) }, [...required, 'expected_version', 'request_id']);
  const output = obj({ status: { const: ro ? 'ok' : 'committed' }, app_id: { const: APP }, version: VER, duplicate: { type: 'boolean' }, ...result }, ['status', 'app_id', 'version', ...Object.keys(result)]);
  return { name, description, read_only: ro, scope: name, resource_target: suffix.startsWith('catalog') || suffix.startsWith('trains') ? 'timetable and fares' : 'Ironvale Rewards account', inputSchema: input, outputSchema: output };
});

const TRAIN_REF = { train_number: int(0, { maximum: 99999 }), service_date: DATE };
const PAYLOADS = {
  'ironvale.train.delayed': obj({ ...TRAIN_REF, delay_minutes: int(1, { maximum: 1440 }), estimated_departure: HHMM, estimated_arrival: HHMM, reason: TEXT(80, 1) }),
  'ironvale.train.cancelled': obj({ ...TRAIN_REF, reason: TEXT(80, 1) }),
  'ironvale.fare.changed': obj({ ...TRAIN_REF, class_name: CLASS, price_cents: int(0, { maximum: 1000000 }), sold_out: { type: 'boolean' } }),
};
const events = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:ironvale:events:1',
  anyOf: E.EVENT_TYPES.map(t => obj({ event_id: ID, at: TIME, operation: { const: t }, payload: PAYLOADS[t] })),
};
manifest.event_types = [...E.EVENT_TYPES];
const state = JSON.parse(fs.readFileSync(path.join(root, 'schemas/state.schema.json'), 'utf8'));
state.properties.package_version = { const: manifest.version };
state.properties.app_id = { const: APP };
const allow = tools.map(t => t.name);
const policies = { scenario: { allow, constraints: {} }, sandbox: { allow, constraints: {} } };

const contribution = JSON.parse(fs.readFileSync(path.join(root, 'contribution/contribution.json'), 'utf8'));
contribution.interfaces.find(i => i.interface_id === 'agent-mcp').operations = tools.map(t => ({ name: t.name, effect: t.read_only ? 'read' : 'write', caller: 'agent' }));
contribution.events.accepts = E.EVENT_TYPES.map(type => ({ type, schema_ref: 'schemas/events.schema.json', status: 'implemented' }));
const dataset = JSON.parse(fs.readFileSync(path.join(root, 'contribution/dataset.json'), 'utf8'));
const defaultSeed = JSON.parse(fs.readFileSync(path.join(root, manifest.fixtures.seed), 'utf8'));
dataset.expected_counts = { records: defaultSeed.bookings.length, assets: 0 };

const outputs = {
  'app.json': manifest, 'tools.json': tools, 'schemas/seed.schema.json': seed, 'schemas/state.schema.json': state, 'schemas/events.schema.json': events,
  'fixtures/policies.json': policies, 'contribution/contribution.json': contribution, 'contribution/dataset.json': dataset,
};
const stale = [];
for (const [file, value] of Object.entries(outputs)) {
  const text = JSON.stringify(value, null, 2) + '\n', full = path.join(root, file);
  if (process.argv.includes('--check')) { if (!fs.existsSync(full) || fs.readFileSync(full, 'utf8') !== text) stale.push(file); }
  else fs.writeFileSync(full, text);
}
if (stale.length) { console.error('Out of date: ' + stale.join(', ')); process.exit(1); }
console.log(process.argv.includes('--check') ? 'Contracts are up to date.' : 'Wrote ' + Object.keys(outputs).join(', '));
