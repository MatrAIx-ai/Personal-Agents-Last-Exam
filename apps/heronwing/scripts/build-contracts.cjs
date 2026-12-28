#!/usr/bin/env node
'use strict';
// Writes tools.json, schemas/{seed,state,events}.schema.json, fixtures/policies.json,
// the operation list in contribution/contribution.json and the expected counts in
// contribution/dataset.json from one definition, so they cannot drift apart.
// Usage: node scripts/build-contracts.cjs [--check]
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const APP = 'heronwing';
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
const E = require('../src/events.cjs');

const str = (extra = {}) => ({ type: 'string', ...extra });
const int = (min = 0, extra = {}) => ({ type: 'integer', minimum: min, ...extra });
const anyInt = { type: 'integer' };
const bool = { type: 'boolean' };
const nullable = s => ({ anyOf: [s, { type: 'null' }] });
const arr = (items, extra = {}) => ({ type: 'array', items, ...extra });
const obj = (properties, required = Object.keys(properties), extra = {}) => ({ type: 'object', properties, required, additionalProperties: false, ...extra });
const ID = str({ pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$' });
const TIME = str({ format: 'date-time' });
const DATE = str({ pattern: '^\\d{4}-\\d{2}-\\d{2}$' });
const AIRPORT = str({ pattern: '^[A-Z]{3}$' });
const HHMM = str({ pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' });
const FLIGHT_NUMBER = str({ minLength: 1, maxLength: 40 });
const FLIGHT_KEY = str({ pattern: '^\\d{4}-\\d{2}-\\d{2}\\|[A-Z]{3}-[A-Z]{3}\\|HWA \\d{1,4}( \\+ HWA \\d{1,4})*$' });
const CODE = str({ pattern: '^[A-Z0-9]{6}$' });
const PRODUCT = { enum: ['main', 'extra_legroom', 'first'] };
const RULE = { enum: ['refundable', 'travel_credit'] };
const PAYMENT = { enum: ['card', 'miles', 'travel_credit'] };
const STATUS = { enum: ['active', 'completed', 'cancelled'] };
const SEG_STATUS = { enum: ['active', 'changed', 'cancelled', 'cancelled_by_airline'] };
const FLIGHT_STATUS = { enum: ['scheduled', 'schedule_changed', 'cancelled'] };
const TEXT = (max = 300, min = 0) => str({ minLength: min, maxLength: max });
const VER = obj({ epoch: int(1), revision: int(0) });

const PROVENANCE = { anyOf: [
  obj({ kind: { const: 'real' }, source_id: str(), source_page: str(), collected_from: DATE, collected_to: DATE, method: str() }),
  obj({ kind: { const: 'synthetic' }, generator: str(), version: str(), seed: str(), schedule_from: DATE, fares_from: DATE }),
] };
const FARE_OFFER = obj({
  product_id: PRODUCT, name: TEXT(40, 1), cabin: TEXT(40, 1), rule: RULE, rule_label: TEXT(80, 1),
  adult_total_cents: int(), child_total_cents: int(), party_fare_cents: int(), party_taxes_cents: int(), party_total_cents: int(),
  miles_price: int(), sold_out: bool, seats_left: nullable(int()),
});
const SCHEDULE = {
  flight_number: FLIGHT_NUMBER, from_code: AIRPORT, to_code: AIRPORT, date: DATE, depart_local: HHMM, arrive_local: HHMM,
  arrive_day_offset: int(0, { maximum: 1 }), duration_min: int(), aircraft: nullable(TEXT(40, 1)), stops: int(0, { maximum: 3 }),
  via_code: nullable(AIRPORT), layover_label: nullable(TEXT(20, 1)),
};
const OFFER = obj({
  flight_key: FLIGHT_KEY, ...SCHEDULE, duration_label: TEXT(10, 1), distance_miles: int(), lowest_fare: bool,
  flight_status: FLIGHT_STATUS, original_depart_local: nullable(HHMM), original_arrive_local: nullable(HHMM),
  data_source: { enum: ['real', 'synthetic'] }, provenance: PROVENANCE, fares: arr(FARE_OFFER),
});
const PASSENGER = obj({
  pax_type: { enum: ['adult', 'child'] }, first_name: TEXT(60, 1), last_name: TEXT(60, 1), dob: DATE,
  gender: { enum: ['Female', 'Male', 'Unspecified'] }, loyalty_number: nullable(TEXT(20, 1)),
});
const SEGMENT_FIELDS = {
  id: str({ pattern: '^seg-[12]$' }), direction: { enum: ['outbound', 'return'] }, flight_key: FLIGHT_KEY, ...SCHEDULE,
  fare_product_id: PRODUCT, fare_rule: RULE, adult_total_cents: int(), child_total_cents: int(), status: SEG_STATUS,
  original_depart_local: nullable(HHMM), original_arrive_local: nullable(HHMM), data_source: { enum: ['real', 'synthetic'] },
  disruption: nullable({ enum: ['schedule_change', 'airline_cancellation'] }),
};
const SEGMENT = obj(SEGMENT_FIELDS);
const SEGMENT_VIEW = obj({ ...SEGMENT_FIELDS, duration_label: TEXT(10, 1), fare_product_name: TEXT(40, 1), party_fare_cents: int(), party_taxes_cents: int(), party_total_cents: int() });
const REFUND_LINE = obj({ segment_id: str(), flight_number: FLIGHT_NUMBER, route: TEXT(20, 1), fare_product_name: TEXT(40, 1), outcome: TEXT(200, 1), amount_cents: int(), amount_miles: int() });
const REFUND = obj({
  booking_id: ID, code: CODE, payment_method: PAYMENT, card_last4: nullable(str({ pattern: '^\\d{4}$' })), total_paid_cents: int(),
  refund_basis: { enum: ['fare_rule', 'schedule_change', 'airline_cancellation'] },
  card_refund_cents: int(), travel_credit_restored_cents: int(), travel_credit_issued_cents: int(), miles_returned: int(), miles_clawed_back: int(),
  lines: arr(REFUND_LINE), summary: TEXT(1000, 1),
});
const CHANGE = obj({
  at: TIME, segment_id: str(), from_flight_key: FLIGHT_KEY, to_flight_key: FLIGHT_KEY, difference_cents: anyInt, difference_miles: anyInt,
  settled_by: { enum: ['none', 'card', 'travel_credit', 'miles'] }, free_change: bool,
});
const NOTICE = obj({ event_id: ID, at: TIME, segment_id: str(), kind: { enum: ['schedule_changed', 'cancelled_by_airline'] }, significant: bool, text: TEXT(400, 1) });
const BOOKING_FIELDS = {
  id: ID, code: CODE, account_id: ID, status: STATUS, trip_type: { enum: ['oneway', 'roundtrip'] },
  adults: int(1, { maximum: 9 }), children: int(0, { maximum: 8 }), passengers: arr(PASSENGER, { minItems: 1, maxItems: 9 }),
  contact_email: TEXT(120, 3), contact_phone: TEXT(30), payment_method: PAYMENT, card_last4: nullable(str({ pattern: '^\\d{4}$' })),
  fare_cents: int(), taxes_cents: int(), total_cents: int(), miles_used: int(), miles_earned: int(),
  travel_credit_used_cents: int(), card_charged_cents: int(), changes: arr(CHANGE), notices: arr(NOTICE),
  refund: nullable(REFUND), created_at: TIME, cancelled_at: nullable(TIME),
};
const BOOKING = obj({ ...BOOKING_FIELDS, segments: arr(SEGMENT, { minItems: 1, maxItems: 2 }) });
const BOOKING_VIEW = obj({ ...BOOKING_FIELDS, segments: arr(SEGMENT_VIEW, { minItems: 1, maxItems: 2 }) });
const LEDGER = obj({
  id: ID, account_id: ID,
  kind: { enum: ['opening_balance', 'miles_earned', 'miles_spent', 'miles_returned', 'miles_clawback', 'travel_credit_spent', 'travel_credit_issued', 'travel_credit_restored', 'card_charge', 'card_refund'] },
  miles_change: anyInt, travel_credit_change_cents: anyInt, card_cents: { ...anyInt, description: 'Simulated card movement: positive is a charge, negative a refund.' },
  miles_balance_after: int(), travel_credit_balance_after: int(), description: TEXT(300, 1), booking_code: nullable(CODE), created_at: TIME,
});
const ACCOUNT = obj({ name: TEXT(80, 1), member_number: str({ pattern: '^HW-\\d{4}-\\d{4}$' }), email: TEXT(120, 3), opened_at: TIME, miles_balance: int(), travel_credit_cents: int() });
const TRAVELER = obj({
  profile_id: ID, first_name: TEXT(60, 1), last_name: TEXT(60, 1), dob: DATE, gender: { enum: ['Female', 'Male', 'Unspecified'] },
  passenger_type: { enum: ['adult', 'child'] }, account_holder: bool, loyalty_number: nullable(TEXT(20, 1)),
});
const PREFERENCES = obj({ cabin: nullable(PRODUCT), departure_window: nullable(obj({ start: HHMM, end: HHMM })), payment_order: arr(PAYMENT, { uniqueItems: true }) });
const FLIGHT_UPDATE = obj({
  flight_key: FLIGHT_KEY, flight_number: FLIGHT_NUMBER, service_date: DATE, status: { enum: ['schedule_changed', 'cancelled'] },
  new_depart_local: nullable(HHMM), new_arrive_local: nullable(HHMM), significant: bool, reason: nullable(TEXT(80, 1)), event_id: ID, at: TIME,
});
const FARE_CHANGE = obj({ flight_key: FLIGHT_KEY, product_id: PRODUCT, total_cents: nullable(int()), event_id: ID, at: TIME });
const EVENT_RECORD = obj({
  event_id: ID, operation: str(), at: TIME, flight_number: FLIGHT_NUMBER, service_date: DATE, outcome: { enum: ['applied', 'refused'] },
  refusal_code: nullable(str({ pattern: '^[a-z_]{1,40}$' })), reason: nullable(TEXT(300, 1)), flight_key: nullable(FLIGHT_KEY), affected_booking_ids: arr(ID),
});
const GENERATED = obj({ kind: { const: 'synthetic' }, generator: str(), version: str(), seed: str() });

const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:heronwing:seed:1',
  title: 'Heronwing Airways seed: one Heronwing Miles account with its travelers, preferences, bookings and wallet ledger',
  ...obj({
    schema: { const: 'heronwing.seed.v1' }, account_id: str({ pattern: '^(heronwing-miles|hwa-user-[a-z0-9-]{1,30})$' }), owner_person_id: ID,
    provenance: nullable(GENERATED), account: ACCOUNT, travelers: arr(TRAVELER, { maxItems: 12 }), preferences: PREFERENCES,
    bookings: arr(BOOKING, { maxItems: 2000 }), ledger: arr(LEDGER, { maxItems: 10000 }),
    flight_updates: arr(FLIGHT_UPDATE), fare_changes: arr(FARE_CHANGE), event_records: arr(EVENT_RECORD),
  }),
};

const LEG_IN = obj({ from_code: AIRPORT, to_code: AIRPORT, date: DATE, flight_number: FLIGHT_NUMBER, fare_product_id: PRODUCT });
const CARD_IN = { card_number: TEXT(25), card_expiry: TEXT(5), card_cvv: TEXT(4), card_name: TEXT(80) };
// [suffix, read_only, description, input properties, required inputs, result properties]
const DEFS = [
  ['catalog.get', true, 'The current time of the run (as_of), the airport list, the three fare products (Main Cabin, Extra Legroom, First Class) with their refund rules, baggage and seat fee reference data (not sold), the real snapshot routes and dates, the derived history window, and the pricing rules.',
    {}, [], { as_of: TIME, airports: arr({ type: 'object' }), fare_products: arr({ type: 'object' }), baggage_fees: { type: 'object' }, snapshot: { type: 'object' }, derived: { type: 'object' }, rules: { type: 'object' } }],
  ['flights.search', true, 'Flights from one airport to another on one date that depart after the current time, with each cabin priced for the party in cash (taxes included) and in Heronwing Miles, its refund rule and sold-out state. Children pay 85% of the adult total. Only ATL to JFK (every date 2025-01-01 to 2027-01-03) and JFK to ATL (Wednesdays only, 2025-01-01 to 2026-12-23) have flights; every other route or date returns none. Optional refundable_only keeps First Class only.',
    { from_code: AIRPORT, to_code: AIRPORT, date: DATE, adults: int(1, { maximum: 9 }), children: int(0, { maximum: 8 }), refundable_only: bool }, ['from_code', 'to_code', 'date', 'adults', 'children'],
    { date: DATE, coverage: { enum: ['real', 'synthetic', 'none'] }, flights: arr(OFFER) }],
  ['account.get', true, 'The Heronwing Miles account: miles and travel credit balances, the full wallet ledger newest first (every miles and travel credit movement, card charge and card refund), saved traveler profiles, preferences (cabin, departure window, payment order), past (completed) bookings latest first, and booking counts.',
    {}, [], { account: ACCOUNT, travelers: arr(TRAVELER), preferences: PREFERENCES, ledger: arr(LEDGER), past_bookings: arr(BOOKING_VIEW), counts: obj({ active: int(), completed: int(), cancelled: int() }) }],
  ['bookings.create', false, 'Book a one-way or round trip (two one-way flights) for up to 9 passengers. Payment: card (simulated, no real charge), miles (the miles price of each segment), or travel_credit (the whole travel credit balance up to the total is applied first and the rest is charged to the card, which is then required). Cash and travel credit bookings earn 5 miles per $1 of fare. Refused for an unknown flight (unknown_flight), a departed flight (departed), a cancelled flight (flight_cancelled), a sold-out cabin (sold_out), too few miles (insufficient_miles), no travel credit (no_travel_credit), a missing card (card_required) or a bad card (invalid_card).',
    { trip_type: { enum: ['oneway', 'roundtrip'] }, outbound: LEG_IN, return_leg: nullable(LEG_IN), adults: int(1, { maximum: 9 }), children: int(0, { maximum: 8 }), passengers: arr(PASSENGER, { minItems: 1, maxItems: 9 }), contact_email: TEXT(120, 3), contact_phone: TEXT(30), payment_method: PAYMENT, ...CARD_IN },
    ['trip_type', 'outbound', 'return_leg', 'adults', 'children', 'passengers', 'contact_email', 'payment_method'], { booking: BOOKING_VIEW }],
  ['bookings.list', true, 'All reservations of the account (My Trips), latest travel date first, including completed and cancelled ones. Optional status filter.',
    { status: STATUS }, [], { total: int(), bookings: arr(BOOKING_VIEW) }],
  ['bookings.find', true, 'Find one reservation by its 6-character confirmation code and a passenger last name. Returns null when either does not match.',
    { code: TEXT(10, 1), last_name: TEXT(60, 1) }, ['code', 'last_name'], { booking: nullable(BOOKING_VIEW) }],
  ['bookings.cancel_preview', true, 'The exact refund a cancellation would apply now: First Class to the original form of payment (travel credit restored first, then card), Main Cabin and Extra Legroom as new travel credit on cash bookings, miles returned on award bookings, and miles earned on the booking clawed back. Equal to what bookings.cancel applies.',
    { booking_id: ID }, ['booking_id'], { preview: REFUND }],
  ['bookings.cancel', false, 'Cancel an active reservation and apply the refund shown by bookings.cancel_preview. Refused for cancelled, completed or started trips.',
    { booking_id: ID }, ['booking_id'], { booking: BOOKING_VIEW, preview: REFUND }],
  ['bookings.change_options', true, 'Flights on a new date on the same route and in the same cabin that a segment of an active reservation can move to, each with the exact fare difference in cash (and in miles for award bookings).',
    { booking_id: ID, segment_id: str({ pattern: '^seg-[12]$' }), new_date: DATE }, ['booking_id', 'segment_id', 'new_date'],
    { booking_id: ID, segment_id: str(), fare_product_id: PRODUCT, fare_product_name: TEXT(40, 1), old_total_cents: int(), old_miles_value: int(), payment_method: PAYMENT, free_change: bool, options: arr(obj({ offer: OFFER, new_total_cents: int(), diff_cents: anyInt, diff_miles: anyInt })) }],
  ['bookings.change', false, 'Move one segment of an active reservation to another flight on the same route in the same cabin, under the same confirmation code. A higher fare is charged to a card (required); a lower fare is returned as travel credit. On award bookings the miles difference is spent or returned, and a card pays a miles shortfall at 1 cent per mile.',
    { booking_id: ID, segment_id: str({ pattern: '^seg-[12]$' }), new_date: DATE, new_flight_number: FLIGHT_NUMBER, ...CARD_IN }, ['booking_id', 'segment_id', 'new_date', 'new_flight_number'],
    { booking: BOOKING_VIEW, diff_cents: anyInt, diff_miles: anyInt, settled_by: { enum: ['none', 'card', 'travel_credit', 'miles'] } }],
  ['flights.status', true, 'Schedule facts for a flight number on a date (a connection is found by any of its flight numbers), including schedule changes and cancellations. Terminal, gate and live position are always null: the data hold none.',
    { flight_number: FLIGHT_NUMBER, date: DATE }, ['flight_number', 'date'],
    { found: bool, flight_number: nullable(FLIGHT_NUMBER), from_code: nullable(AIRPORT), to_code: nullable(AIRPORT), date: nullable(DATE), depart_local: nullable(HHMM), arrive_local: nullable(HHMM), arrive_day_offset: nullable(int()), duration_label: nullable(str()), aircraft: nullable(str()), stops: nullable(int()), via_code: nullable(AIRPORT), flight_status: nullable(FLIGHT_STATUS), original_depart_local: nullable(HHMM), original_arrive_local: nullable(HHMM), terminal: { type: 'null' }, gate: { type: 'null' }, position: { type: 'null' } }],
];
const tools = DEFS.map(([suffix, ro, description, props, required, result]) => {
  const name = APP + '.' + suffix;
  const input = ro ? obj(props, required) : obj({ ...props, expected_version: VER, request_id: str({ minLength: 1, maxLength: 200 }) }, [...required, 'expected_version', 'request_id']);
  const output = obj({ status: { const: ro ? 'ok' : 'committed' }, app_id: { const: APP }, version: VER, duplicate: bool, ...result }, ['status', 'app_id', 'version', ...Object.keys(result)]);
  return { name, description, read_only: ro, scope: name, resource_target: /^(catalog|flights)/.test(suffix) ? 'schedule and fares' : 'Heronwing Miles account', inputSchema: input, outputSchema: output };
});

const events = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:heronwing:events:1',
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
