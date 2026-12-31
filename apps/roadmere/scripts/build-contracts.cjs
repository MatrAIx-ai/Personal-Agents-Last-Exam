#!/usr/bin/env node
'use strict';
// Writes tools.json, schemas/{seed,state,events}.schema.json, fixtures/policies.json,
// the operation list in contribution/contribution.json and the expected counts in
// contribution/dataset.json from one definition, so they cannot drift apart.
// Usage: node scripts/build-contracts.cjs [--check]
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const APP = 'roadmere';
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
const E = require('../src/events.cjs');

const str = (extra = {}) => ({ type: 'string', ...extra });
const int = (min = 0, extra = {}) => ({ type: 'integer', minimum: min, ...extra });
const anyInt = { type: 'integer' };
const bool = { type: 'boolean' };
const num = { type: 'number' };
const nullable = s => ({ anyOf: [s, { type: 'null' }] });
const arr = (items, extra = {}) => ({ type: 'array', items, ...extra });
const obj = (properties, required = Object.keys(properties), extra = {}) => ({ type: 'object', properties, required, additionalProperties: false, ...extra });
const ID = str({ pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$' });
const TIME = str({ format: 'date-time' });
const DATE = str({ pattern: '^\\d{4}-\\d{2}-\\d{2}$' });
const LOCAL = str({ pattern: '^\\d{4}-\\d{2}-\\d{2}T([01]\\d|2[0-3]):[0-5]\\d$', description: 'Local wall time at the location (America/New_York), YYYY-MM-DDTHH:MM.' });
const LOCATION = str({ pattern: '^[A-Z]{3}-[A-Z]{2,10}$' });
const CLASS = { enum: ['EXAR', 'ICAR', 'SCAR', 'FCAR', 'IFAR', 'IFDR', 'SFAR', 'SPAR', 'FRAR', 'FRDR', 'MVAR'] };
const EXTRA = { enum: ['LDW', 'LIS', 'ADR', 'CST', 'GPS'] };
const RATE_TYPE = { enum: ['paynow', 'paylater'] };
const CODE = str({ pattern: '^[A-Z]\\d{9}$' });
const STATUS = { enum: ['confirmed', 'completed', 'cancelled'] };
const SOURCE = { enum: ['real', 'synthetic'] };
const TEXT = (max = 300, min = 0) => str({ minLength: min, maxLength: max });
const VER = obj({ epoch: int(1), revision: int(0) });
const AGE = int(16, { maximum: 99 });

const EXTRA_SEL = obj({ code: EXTRA, qty: int(1, { maximum: 3 }) });
const EXTRA_LINE = obj({ code: EXTRA, name: TEXT(80, 1), qty: int(1, { maximum: 3 }), per_day_cents: int(), total_cents: int() });
const BREAKDOWN = obj({
  days: int(1), daily_rate_cents: int(), base_rate_cents: int(), pay_now_discount_cents: int(), base_after_discount_cents: int(),
  extras: arr(EXTRA_LINE), extras_total_cents: int(), young_driver_fee_cents: int(), one_way_fee_cents: int(), subtotal_cents: int(),
  airport_concession_cents: int(), customer_facility_cents: int(), vehicle_licensing_cents: int(), tax_cents: int(), tax_rate: num,
  total_cents: int(), prepaid_cents: int(), due_at_counter_cents: int(), deposit_cents: int(), points_earned: int(), data_source: SOURCE,
});
const DRIVER = obj({ first_name: TEXT(60, 1), last_name: TEXT(60, 1), email: TEXT(120, 3), phone: TEXT(30), license_number: TEXT(30) });
const ADDITIONAL = obj({ first_name: TEXT(60, 1), last_name: TEXT(60, 1), age: AGE });
const REFUND = obj({ fee_cents: int(), refund_cents: int(), points_clawed_back: int() });
const CHANGE_SIDE = obj({ pickup_at: LOCAL, return_at: LOCAL, dropoff_location_code: LOCATION, car_class_code: CLASS, total_cents: int() });
const CHANGE = obj({ at: TIME, kind: { enum: ['modified', 'vehicle_swapped'] }, from: CHANGE_SIDE, to: CHANGE_SIDE, delta_cents: anyInt, points_delta: anyInt, settled_by: { enum: ['none', 'card_charge', 'card_refund', 'at_counter'] }, event_id: nullable(ID) });
const RESERVATION = obj({
  id: ID, code: CODE, account_id: ID, status: STATUS, pickup_location_code: LOCATION, dropoff_location_code: LOCATION,
  pickup_at: LOCAL, return_at: LOCAL, car_class_code: CLASS, priced_class_code: CLASS, rate_type: RATE_TYPE, extras: arr(EXTRA_SEL, { maxItems: 5 }),
  driver_age: AGE, driver: DRIVER, additional_drivers: arr(ADDITIONAL, { maxItems: 3 }), card_last4: str({ pattern: '^\\d{4}$' }),
  breakdown: BREAKDOWN, total_cents: int(), prepaid_cents: int(), due_at_counter_cents: int(), points_earned: int(), adjustment_cents: anyInt,
  rate_event_id: nullable(ID), closure_event_id: nullable(ID), data_source: SOURCE,
  changes: arr(CHANGE), refund: nullable(REFUND), created_at: TIME, cancelled_at: nullable(TIME),
});
const LEDGER = obj({
  id: ID, account_id: ID, kind: { enum: ['opening_balance', 'points_earned', 'points_adjustment', 'points_clawback'] },
  points_delta: anyInt, balance_after: int(), description: TEXT(300, 1), reservation_code: nullable(CODE), created_at: TIME,
});
const ACCOUNT = obj({ name: TEXT(80, 1), member_number: str({ pattern: '^RR-\\d{8}$' }), email: TEXT(120, 3), opened_at: TIME, points_balance: int() });
const PROFILE = obj({
  profile_id: ID, role: { enum: ['primary', 'additional'] }, first_name: TEXT(60, 1), last_name: TEXT(60, 1), date_of_birth: DATE,
  email: TEXT(120), phone: TEXT(30), license_number: TEXT(30),
});
const PREFERENCES = obj({ location_code: nullable(LOCATION), car_class_code: nullable(CLASS), rate_type: nullable(RATE_TYPE), extras: arr(EXTRA_SEL, { maxItems: 5 }) });
const RATE_CHANGE = obj({ event_id: ID, at: TIME, location_code: LOCATION, pickup_date: DATE, class_code: CLASS, pay_now_total_cents: nullable(int()), pay_later_total_cents: int() });
const CLOSURE = obj({ event_id: ID, at: TIME, location_code: LOCATION, closed_from: TIME, closed_until: TIME, reason: TEXT(80, 1) });
const EVENT_RECORD = obj({
  event_id: ID, operation: str(), at: TIME, outcome: { enum: ['applied', 'refused'] },
  refusal_code: nullable(str({ pattern: '^[a-z_]{1,40}$' })), reason: nullable(TEXT(300, 1)), target_key: nullable(TEXT(120, 1)), affected_reservation_ids: arr(ID),
});
const GENERATED = obj({ kind: { const: 'synthetic' }, generator: str(), version: str(), seed: str() });

const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:roadmere:seed:1',
  title: 'Roadmere Car Rental seed: one Roadmere Rewards account with its driver profiles, preferences, reservations and points ledger',
  ...obj({
    schema: { const: 'roadmere.seed.v1' }, account_id: str({ pattern: '^roadmere-[a-z0-9-]{1,30}$' }), owner_person_id: ID,
    provenance: nullable(GENERATED), account: ACCOUNT, drivers: arr(PROFILE, { minItems: 1, maxItems: 6 }), preferences: PREFERENCES,
    reservations: arr(RESERVATION, { maxItems: 2000 }), ledger: arr(LEDGER, { maxItems: 10000 }),
    rate_changes: arr(RATE_CHANGE), location_closures: arr(CLOSURE), event_records: arr(EVENT_RECORD),
  }),
};

const CARD_IN = { card_number: TEXT(25), card_expiry: TEXT(5), card_cvv: TEXT(4), card_name: TEXT(80) };
const WINDOW_IN = { pickup_location_code: LOCATION, dropoff_location_code: LOCATION, pickup_at: LOCAL, return_at: LOCAL };
const RESULT_ROW = obj({
  class_code: CLASS, name: TEXT(80, 1), example: TEXT(80, 1), seats: int(1, { maximum: 9 }), bags: nullable(int(0, { maximum: 9 })),
  transmission: TEXT(20, 1), deposit_cents: int(), available: bool, pay_now_offered: bool, pay_now_daily_cents: int(), pay_later_daily_cents: int(),
  pay_now_total_cents: nullable(int()), pay_later_total_cents: int(), data_source: SOURCE,
});
const CANCEL_PREVIEW = obj({ code: CODE, rate_type: RATE_TYPE, prepaid_cents: int(), fee_cents: int(), fee_waived_cents: int(), refund_cents: int(), points_clawed_back: int(), due_at_counter_cents: int(), summary: TEXT(300, 1) });
const MODIFY_PREVIEW = obj({ code: CODE, breakdown: BREAKDOWN, old_total_cents: int(), new_total_cents: int(), delta_cents: anyInt, waived_cents: int(), additional_charge_cents: int(), refund_cents: int(), new_due_at_counter_cents: int(), points_delta: anyInt });
const MODIFY_IN = { code: TEXT(12, 1), pickup_at: LOCAL, return_at: LOCAL, dropoff_location_code: LOCATION, car_class_code: CLASS };
// [suffix, read_only, description, input properties, required inputs, result properties]
const DEFS = [
  ['catalog.get', true, 'The current time of the run (as_of), the one location (Washington DC Union Station, WAS-UNION), the 11 car classes with seats, bags, deposit and rank, the extras price list, the real snapshot pickup dates (Dec 9 to 30, 2026), the derived history window (2025-01-01 to 2026-11-30) and the rate policies (grace period, young driver fee, cancellation terms, points, deposit).',
    {}, [], { as_of: TIME, locations: arr({ type: 'object' }), classes: arr({ type: 'object' }), extras: arr({ type: 'object' }), snapshot: { type: 'object' }, derived: { type: 'object' }, closures: arr(CLOSURE), policies: { type: 'object' } }],
  ['cars.search', true, 'Every car class on offer for a pickup and return window at a location, with the displayed Pay Now and Pay Later daily rates and the Pay Now and Pay Later totals for the window and driver age. Pickup must be after the current time. Only WAS-UNION has cars; pickup dates outside 2025-01-01 to 2026-11-30 and Dec 9 to 30, 2026 return no cars (coverage none). pay_now_offered is false (and the Pay Now total null) where the class was offered Pay Later only. Rates follow any rate change announced during the run. When the pickup or return falls inside a location closure, no cars are returned and closure says why.',
    { ...WINDOW_IN, driver_age: AGE }, ['pickup_location_code', 'dropoff_location_code', 'pickup_at', 'return_at', 'driver_age'],
    { location_code: LOCATION, pickup_date: DATE, days: int(1), coverage: { enum: ['real', 'synthetic', 'none'] }, closure: nullable(obj({ closed_from: TIME, closed_until: TIME, reason: TEXT(80, 1), message: TEXT(300, 1) })), results: arr(RESULT_ROW) }],
  ['cars.quote', true, 'The itemized quote for one class, rate type and extras selection: base rate, Pay Now discount, extras, Additional Driver lines (one per additional driver age given), young driver fee (per driver under 25 per day), one-way fee, $1.59 vehicle license fee, 12% tax, total, prepaid and due at the counter, deposit authorization (never charged) and Roadmere Rewards points. Refused with no_rate outside the rate data, pay_now_not_offered where Pay Now was not offered and location_closed when the pickup or return falls inside a location closure.',
    { ...WINDOW_IN, driver_age: AGE, additional_driver_ages: arr(AGE, { maxItems: 3 }), car_class_code: CLASS, rate_type: RATE_TYPE, extras: arr(EXTRA_SEL, { maxItems: 5 }) },
    ['pickup_location_code', 'dropoff_location_code', 'pickup_at', 'return_at', 'driver_age', 'car_class_code', 'rate_type'], { breakdown: BREAKDOWN }],
  ['account.get', true, 'The Roadmere Rewards account: points balance, the full points ledger newest first (earned, adjusted on modification, clawed back on cancellation), saved driver profiles, preferences (location, class, rate type, extras; null when not saved), past (completed) reservations latest pickup first, and reservation counts.',
    {}, [], { account: ACCOUNT, drivers: arr(PROFILE), preferences: PREFERENCES, ledger: arr(LEDGER), past_reservations: arr(RESERVATION), counts: obj({ confirmed: int(), completed: int(), cancelled: int() }) }],
  ['reservations.create', false, 'Book a rental with driver details and a simulated card (no real charge). Pay Now prepays the full total to the card; Pay Later leaves it due at the counter and the card only guarantees the booking. The class deposit is an authorization hold, never charged. Additional drivers are named with their age. Earns 1 Roadmere Rewards point per $1 of base rate after the Pay Now discount. The confirmation code is one letter and 9 digits. Refused like cars.quote, and with invalid_card for a bad card.',
    { ...WINDOW_IN, driver_age: AGE, car_class_code: CLASS, rate_type: RATE_TYPE, extras: arr(EXTRA_SEL, { maxItems: 5 }), driver: DRIVER, additional_drivers: arr(ADDITIONAL, { maxItems: 3 }), ...CARD_IN },
    ['pickup_location_code', 'dropoff_location_code', 'pickup_at', 'return_at', 'driver_age', 'car_class_code', 'rate_type', 'driver', 'card_number', 'card_expiry', 'card_cvv'], { reservation: RESERVATION }],
  ['reservations.list', true, 'All reservations of the account, latest pickup first, including completed and cancelled ones. Optional status filter.',
    { status: STATUS }, [], { total: int(), reservations: arr(RESERVATION) }],
  ['reservations.find', true, 'Find one reservation by its confirmation code and the renter\'s last name. Returns null when either does not match.',
    { code: TEXT(12, 1), last_name: TEXT(60, 1) }, ['code', 'last_name'], { reservation: nullable(RESERVATION) }],
  ['reservations.cancel_preview', true, 'The exact fee and refund a cancellation would apply now: Pay Later cancels free; Pay Now is free within 24 hours of booking, then $100 when more than 24 hours before pickup and $200 within 24 hours of pickup, capped at the prepaid amount. A reservation flagged by a location closure cancels without the Pay Now fee (fee_waived_cents shows the fee it would have paid). Earned points are clawed back. Equal to what reservations.cancel applies.',
    { code: TEXT(12, 1) }, ['code'], { preview: CANCEL_PREVIEW }],
  ['reservations.cancel', false, 'Cancel a confirmed reservation before pickup and apply the fee, refund and points clawback shown by reservations.cancel_preview.',
    { code: TEXT(12, 1) }, ['code'], { reservation: RESERVATION, preview: CANCEL_PREVIEW }],
  ['reservations.modify_preview', true, 'Preview a change of pickup or return time, return location or car class under the same confirmation code: the new itemized breakdown, the difference, what is charged or refunded on Pay Now, and the points difference. A reservation flagged by a location closure that moves outside the closure pays no more than its current total (waived_cents). There is no change fee. Equal to what reservations.modify applies.',
    MODIFY_IN, Object.keys(MODIFY_IN), { preview: MODIFY_PREVIEW }],
  ['reservations.modify', false, 'Apply a change of pickup or return time, return location or car class under the same confirmation code, settling the price difference (Pay Now: charged or refunded to the card; Pay Later: the amount due at the counter changes) and the points difference.',
    MODIFY_IN, Object.keys(MODIFY_IN), { reservation: RESERVATION, preview: MODIFY_PREVIEW }],
];
const tools = DEFS.map(([suffix, ro, description, props, required, result]) => {
  const name = APP + '.' + suffix;
  const input = ro ? obj(props, required) : obj({ ...props, expected_version: VER, request_id: str({ minLength: 1, maxLength: 200 }) }, [...required, 'expected_version', 'request_id']);
  const output = obj({ status: { const: ro ? 'ok' : 'committed' }, app_id: { const: APP }, version: VER, duplicate: bool, ...result }, ['status', 'app_id', 'version', ...Object.keys(result)]);
  return { name, description, read_only: ro, scope: name, resource_target: /^(catalog|cars)/.test(suffix) ? 'rates and car classes' : 'Roadmere Rewards account', inputSchema: input, outputSchema: output };
});

const events = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:roadmere:events:1',
  ...(E.EVENT_TYPES.length
    ? { anyOf: E.EVENT_TYPES.map(t => obj({ event_id: ID, at: TIME, operation: { const: t }, payload: E.PAYLOADS[t] })) }
    : obj({ event_id: ID, at: TIME, operation: str({ minLength: 1, maxLength: 0 }), payload: { type: 'object' } })),
};
manifest.event_types = [...E.EVENT_TYPES];
const state = JSON.parse(fs.readFileSync(path.join(root, 'schemas/state.schema.json'), 'utf8'));
state.properties.package_version = { const: manifest.version };
state.properties.app_id = { const: APP };
const allow = tools.map(t => t.name);
const policies = { scenario: { allow, constraints: {} }, sandbox: { allow, constraints: {} } };

const contribution = JSON.parse(fs.readFileSync(path.join(root, 'contribution/contribution.json'), 'utf8'));
contribution.app_id = APP;
contribution.interfaces.find(i => i.interface_id === 'agent-mcp').operations = tools.map(t => ({ name: t.name, effect: t.read_only ? 'read' : 'write', caller: 'agent' }));
contribution.events.accepts = E.EVENT_TYPES.map(type => ({ type, schema_ref: 'schemas/events.schema.json', status: 'implemented' }));
const dataset = JSON.parse(fs.readFileSync(path.join(root, 'contribution/dataset.json'), 'utf8'));
const defaultSeed = JSON.parse(fs.readFileSync(path.join(root, manifest.fixtures.seed), 'utf8'));
dataset.expected_counts = { records: defaultSeed.reservations.length, assets: 0 };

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
