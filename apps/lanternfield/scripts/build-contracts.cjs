#!/usr/bin/env node
'use strict';
// Writes tools.json, schemas/{seed,state,events}.schema.json, fixtures/policies.json, contribution/contribution.json,
// contribution/dataset.json, contribution/assets.catalog.json, the event list in app.json and FUNCTIONS.md from one
// definition, so they cannot drift apart, and validates every seed against them.
// Usage: node scripts/build-contracts.cjs [--check]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const APP = 'lanternfield', VERSION = require('../app.json').version;
const { NOT_IMPLEMENTED, handlers, READS } = require('../src/operations.cjs');
const { EVENT_TYPES, OUTCOMES } = require('../src/events.cjs');
const { SORTS, CATEGORIES } = require('../src/catalog.cjs');
const D = require('../src/dataset.cjs');
const model = require('../src/model.cjs');

const str = (extra = {}) => ({ type: 'string', ...extra });
const ID = str({ pattern: '^[A-Za-z0-9][A-Za-z0-9_.:|@-]{0,159}$' });
const TIME = str({ format: 'date-time' });
const DATE = str({ pattern: '^\\d{4}-\\d{2}-\\d{2}$' });
const MONTH = str({ pattern: '^\\d{4}-\\d{2}$' });
const TEXT = (max = 2000, min = 0) => str({ minLength: min, maxLength: max });
const INT = (min = 0, max) => ({ type: 'integer', minimum: min, ...(max != null ? { maximum: max } : {}) });
const nullable = s => ({ anyOf: [s, { type: 'null' }] });
const obj = (properties, required = Object.keys(properties), extra = {}) => ({ type: 'object', properties, required, additionalProperties: false, ...extra });
const loose = (properties = {}, required = []) => ({ type: 'object', properties, required, additionalProperties: true });
const VER = obj({ epoch: INT(1), revision: INT(0) });
const LISTING = str({ pattern: '^lf-(aus|chi|sf)-[0-9]{4}$' });
const CITY = TEXT(80, 1);
const GUESTS = { adults: INT(1, 16), children: INT(0, 16), infants: INT(0, 5), pets: INT(0, 5) };
const STAY = { check_in: DATE, check_out: DATE };
const STAR = INT(1, 5);
const CATS = ['cleanliness', 'accuracy', 'check_in', 'communication', 'location', 'value'];
const CARD = obj({ brand: TEXT(40, 1), last4: str({ pattern: '^[0-9]{4}$' }) });
const SLOT = str({ pattern: '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$' });
const page = { limit: INT(1, 100), offset: INT(0) };
const EXP_CATS = ['history_culture', 'food_drink', 'nature_outdoors', 'art_design', 'entertainment', 'sports'];
const SVC_CATS = ['chef', 'photography', 'massage', 'training', 'beauty', 'catering'];
const AMENITY = TEXT(40, 1);

// [suffix, description, input properties, required inputs, result keys]
const DEFS = [
  ['search.stays', 'Search stays in one city (Austin, Chicago or San Francisco). With check_in and check_out, only listings free for every night that meet the minimum stay and guest limits are returned, each with the stay total through the composition entry point; without dates, a typical nightly price over the next 30 nights. Filters: guests (adults, children, infants, pets), category, type of place, price range per night (cents), bedrooms, beds, bathrooms, amenities (all must be present), instant book, self check-in, neighborhood. Sorts: ' + SORTS.join(', ') + '. Results carry rating, review count, host superhost flag and location for the results map (null until the boundary data is supplied).',
    { city: CITY, ...STAY, ...GUESTS, category: { enum: CATEGORIES }, type_of_place: { enum: ['entire_home', 'private_room', 'shared_room'] }, price_min_cents: INT(0), price_max_cents: INT(0), bedrooms_min: INT(0, 10), beds_min: INT(0, 20), bathrooms_min: { type: 'number', minimum: 0, maximum: 10 }, amenities: { type: 'array', items: AMENITY, maxItems: 20 }, instant_book: { type: 'boolean' }, self_check_in: { type: 'boolean' }, neighborhood: TEXT(80, 1), sort: { enum: SORTS }, ...page },
    ['city'], ['city', 'check_in', 'check_out', 'guests', 'sort', 'total', 'unavailable_for_dates', 'offset', 'results', 'map']],
  ['listings.get', 'Open a listing: title, description, photos, host card (fictional host: superhost, joined, response rate and time, languages, listings and reviews), sleeping arrangements, bathrooms, amenities, house rules, check-in and checkout times, self check-in method, fees and discounts, cancellation policy, a two-month calendar from month (default: the current month in the listing\'s city) with availability and nightly price, and reviews (newest first) with the six category averages.',
    { listing_id: LISTING, month: MONTH, reviews_offset: INT(0), reviews_limit: INT(1, 50) }, ['listing_id'], ['listing', 'host', 'calendar', 'reviews']],
  ['quotes.get', 'Quote a stay: nightly prices for each night, extra-guest fee, weekly or monthly discount, cleaning fee, guest service fee and each official lodging tax of the city, composed by the one composition entry point, with the cancellation policy and the full-refund deadline. Returns a quote_id for lanternfield.bookings.create. Refused, nothing changes: min_stay_not_met, max_guests_exceeded, pets_not_allowed, dates_blocked (a night is booked or blocked by the host), date_in_past, outside_calendar (nights 2025-01-01 to 2027-03-31), invalid_dates.',
    { listing_id: LISTING, ...STAY, ...GUESTS }, ['listing_id', 'check_in', 'check_out'], ['quote']],
  ['bookings.create', 'Book with simulated payment (the saved simulated card unless card is given). A stay: quote_id from lanternfield.quotes.get; the nights become booked on the listing\'s calendar. Refused with preview_expired when the listing\'s calendar or prices changed since the quote, and with every quote refusal. An Experience: experience_id, slot_start (local start, YYYY-MM-DDTHH:MM) and guests, priced per guest (infants free). A Service: service_id, package_id and slot_start. Refused with slot_full when other bookings fill the slot.',
    { quote_id: TEXT(200, 1), experience_id: ID, service_id: ID, package_id: ID, slot_start: SLOT, ...GUESTS, saved_guest_ids: { type: 'array', items: ID, maxItems: 16 }, card: CARD }, [], ['booking']],
  ['bookings.list', 'The account\'s bookings (stays, Experiences and Services), newest start first, each with its phase at the run\'s now (upcoming, current, completed, cancelled), price breakdown, payment, changes, cancellation and review link. Filter by status (phase), kind or city.',
    { status: { enum: ['upcoming', 'current', 'completed', 'cancelled'] }, kind: { enum: ['stay', 'experience', 'service'] }, city: TEXT(40, 1) }, [], ['total', 'bookings']],
  ['bookings.find', 'Find one of the account\'s bookings by confirmation code.', { confirmation_code: str({ pattern: '^[A-Za-z0-9]{10}$' }) }, ['confirmation_code'], ['booking']],
  ['bookings.change_preview', 'Preview changing a stay booking\'s dates (check_in, check_out) or guest count: the new price breakdown at the current calendar and the difference to the amount paid (to pay or to refund). Returns preview_id for lanternfield.bookings.change. Refused, nothing changes: dates_blocked, min_stay_not_met, max_guests_exceeded, stay_started, booking_cancelled, no_change, not_changeable (Experiences and Services).',
    { booking_id: ID, ...STAY, ...GUESTS }, ['booking_id'], ['preview']],
  ['bookings.change', 'Confirm a change preview. The applied outcome equals the preview: new dates, guests, breakdown and the difference charged or refunded. Refused with preview_expired when the booking, the calendar or the price changed since the preview, and with the preview refusals.',
    { preview_id: TEXT(200, 1) }, ['preview_id'], ['booking', 'outcome']],
  ['bookings.cancel_preview', 'Preview cancelling a booking now under its policy (Flexible, Moderate, Firm, Strict; Experiences and Services: full refund up to 24 hours before the start): refund, amount kept, the rule applied, hours before check-in and the nights freed. Refused: booking_cancelled, stay_started.',
    { booking_id: ID }, ['booking_id'], ['preview']],
  ['bookings.cancel', 'Cancel a booking. The refund equals cancel_preview at the same time and state; the nights are freed on the calendar.', { booking_id: ID }, ['booking_id'], ['booking', 'outcome']],
  ['reviews.create', 'Review a finished stay of the account\'s own booking: overall stars, six category ratings (' + CATS.join(', ') + ') and text. Refused, nothing changes: stay_not_finished (checkout is after now), booking_cancelled, already_reviewed, review_window_closed (more than 14 days after checkout, local time), not_guest (another guest\'s booking), not_reviewable, not_found.',
    { booking_id: ID, overall: STAR, ratings: obj(Object.fromEntries(CATS.map(c => [c, STAR]))), text: TEXT(2000, 1) }, ['booking_id', 'overall', 'ratings', 'text'], ['review', 'listing']],
  ['messages.list', 'The account\'s message threads with hosts (newest first, unread count), or one thread with all its messages when thread_id is given. Host replies arrive only through the host reply event.', { thread_id: ID }, [], []],
  ['messages.send', 'Send a message to a host: in a thread (thread_id), or to a listing\'s host about one of the account\'s bookings (listing_id and booking_id) or with no trip (listing_id only); the thread is created when it does not exist. Sending marks the thread read.',
    { thread_id: ID, listing_id: LISTING, booking_id: ID, body: TEXT(2000, 1) }, ['body'], ['message', 'thread']],
  ['wishlists.list', 'The account\'s wishlists with their saved listings, Experiences and Services.', {}, [], ['total', 'wishlists']],
  ['wishlists.update', 'Change wishlists: create (name, optional first item), add or remove an item (wishlist_id, item_kind, item_id), rename (wishlist_id, name) or delete (wishlist_id). An unknown listing, Experience, Service or wishlist is refused with not_found.',
    { action: { enum: ['create', 'add', 'remove', 'rename', 'delete'] }, wishlist_id: ID, name: TEXT(80, 1), item_kind: { enum: ['listing', 'experience', 'service'] }, item_id: ID }, ['action'], ['action', 'changed']],
  ['account.get', 'The guest account: profile, simulated card, saved guests (adults, children, infants), preferences, trips by phase (upcoming, current, past, cancelled), reviews written, wishlists and the read-side host account, as of the run\'s now. Profile and history are synthetic (generated).', {}, [], ['account']],
  ['experiences.search', 'Experiences in Chicago (the only Experiences city in this version): category, date, guests and maximum price per guest, each with its next open slots and spots left.',
    { city: CITY, date: DATE, guests: INT(1, 16), category: { enum: EXP_CATS }, price_max_cents: INT(0) }, [], ['city', 'total', 'results']],
  ['experiences.get', 'One Experience: description, host, meeting area, duration, price per guest, languages, schedule and its slots from a date for a number of days (default 14) with spots left.',
    { experience_id: ID, from: DATE, days: INT(1, 60) }, ['experience_id'], ['experience']],
  ['services.search', 'Services in Chicago (private chef, photography, massage, training, beauty, catering): category and date, each with packages, price from and next open slots.',
    { city: CITY, date: DATE, category: { enum: SVC_CATS } }, [], ['city', 'total', 'results']],
  ['services.get', 'One Service: provider, service area, packages with price and duration, schedule and its slots with availability.',
    { service_id: ID, from: DATE, days: INT(1, 60) }, ['service_id'], ['service']],
  ['host.summary', 'Read-side host view of the account\'s host account: its listings with ratings, reservations in a month (default the current month) and upcoming, earnings by month after the host service fee, and each listing\'s calendar for the month with the record behind every unavailable night.',
    { month: MONTH }, [], ['host', 'listings', 'month', 'reservations', 'upcoming', 'earnings', 'calendar']]
];
assert.equal(DEFS.length, 21, 'the approved proposal declares twenty-one tools');
assert.deepEqual(DEFS.map(d => d[0]).sort(), Object.keys(handlers).sort(), 'every tool has a handler');
const tools = DEFS.map(([suffix, description, props, required, keys]) => {
  const name = APP + '.' + suffix, ro = READS.has(suffix);
  const input = ro ? obj(props, required) : obj({ ...props, expected_version: VER, request_id: TEXT(200, 1) }, [...required, 'expected_version', 'request_id']);
  const output = obj({ status: { const: ro ? 'ok' : 'committed' }, app_id: { const: APP }, version: VER, duplicate: { type: 'boolean' } }, ['status', 'app_id', 'version', ...keys], { additionalProperties: true });
  for (const k of keys) output.properties[k] = {};
  return { name, description, read_only: ro, scope: name, resource_target: 'active Lanternfield guest account', inputSchema: input, outputSchema: output };
});
for (const k of Object.keys(NOT_IMPLEMENTED)) assert.ok(DEFS.some(d => d[0] === k));

// ---- Seed schema
const SYNTHETIC = obj({ origin: { const: 'synthetic' }, generator: TEXT(80, 1), version: TEXT(40, 1), seed: TEXT(80, 1), method: TEXT(600, 1) });
const PROVENANCE = obj({ origin: { enum: ['synthetic', 'app'] }, generator: nullable(TEXT(80, 1)), version: nullable(TEXT(40, 1)), seed: nullable(TEXT(80, 1)), method: TEXT(600, 1) });
const GUEST_COUNT = obj(GUESTS);
const BOOKING = obj({
  booking_id: ID, confirmation_code: str({ pattern: '^LF[0-9A-F]{8}$' }), kind: { enum: ['stay', 'experience', 'service'] }, status: { enum: ['confirmed', 'cancelled', 'cancelled_by_host'] },
  listing_id: nullable(LISTING), experience_id: nullable(ID), service_id: nullable(ID), package_id: nullable(ID), city_id: TEXT(40, 1),
  check_in: nullable(DATE), check_out: nullable(DATE), slot_start: nullable(TIME), nights: nullable(INT(1)), guests: obj({ ...GUESTS, adults: INT(1, 16) }),
  saved_guest_ids: { type: 'array', items: ID }, policy: { enum: ['flexible', 'moderate', 'firm', 'strict', 'experience'] },
  price: loose({ total_cents: INT(0), lines: { type: 'array', items: loose({ code: TEXT(80, 1), label: TEXT(200), amount_cents: { type: 'integer' } }, ['code', 'label', 'amount_cents']) } }, ['total_cents', 'lines']),
  paid_cents: INT(0), refunded_cents: INT(0), booked_at: TIME, payment: obj({ method: { const: 'simulated card' }, brand: TEXT(40, 1), last4: str({ pattern: '^[0-9]{4}$' }) }),
  changes: { type: 'array', items: obj({ at: TIME, from: loose(), to: loose(), difference_cents: { type: 'integer' } }) },
  cancellation: nullable(obj({ at: TIME, by: { enum: ['guest', 'host'] }, refund_cents: INT(0), rule: TEXT(600), event_id: nullable(ID) })),
  revision: INT(0), provenance: PROVENANCE
});
const REVIEW = obj({ review_id: ID, booking_id: ID, listing_id: LISTING, overall: STAR, ratings: obj(Object.fromEntries(CATS.map(c => [c, STAR]))), text: TEXT(2000, 1), created_at: TIME, provenance: PROVENANCE });
const MESSAGE = obj({ message_id: ID, from: { enum: ['guest', 'host'] }, body: TEXT(2000, 1), sent_at: TIME, event_id: ID }, ['message_id', 'from', 'body', 'sent_at']);
const THREAD = obj({ thread_id: ID, listing_id: LISTING, booking_id: nullable(ID), host_id: ID, created_at: TIME, unread: { type: 'boolean' }, messages: { type: 'array', items: MESSAGE } });
const WISHLIST = obj({ wishlist_id: ID, name: TEXT(80, 1), created_at: TIME, items: { type: 'array', items: obj({ kind: { enum: ['listing', 'experience', 'service'] }, id: ID, added_at: TIME }) } });
const CAL_OP = obj({ op_id: ID, event_id: ID, kind: { enum: ['price', 'block', 'unblock'] }, origin: { enum: ['event', 'host_cancellation'] }, listing_id: LISTING, from: DATE, to: DATE, nightly_price_cents: nullable(INT(1)), at: TIME });
const LOG = obj({ event_id: ID, operation: { enum: EVENT_TYPES }, at: TIME, keys: loose(), outcome: { enum: OUTCOMES }, matched: { type: 'array', items: ID }, note: TEXT(600) });
const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', title: 'Lanternfield seed: one guest account pinned to the generated dataset',
  ...obj({
    schema: { const: 'lanternfield.seed.v1' }, account_id: ID, owner_person_id: ID, seed_clock: TIME,
    dataset: obj({ dataset_id: TEXT(80, 1), version: TEXT(40, 1), sha256: str({ pattern: '^[0-9a-f]{64}$' }) }),
    guest: obj({ first_name: TEXT(80, 1), last_name: TEXT(80, 1), display_name: TEXT(80, 1), email: TEXT(200, 3), phone: TEXT(40), member_since: DATE, about: TEXT(600), identity_verified: { type: 'boolean' },
      card: obj({ brand: TEXT(40, 1), last4: str({ pattern: '^[0-9]{4}$' }), label: { const: 'simulated card' } }), provenance: SYNTHETIC }),
    saved_guests: { type: 'array', items: obj({ guest_id: ID, name: TEXT(120, 1), kind: { enum: ['adult', 'child', 'infant'] } }) },
    preferences: obj({ currency: { const: 'USD' }, language: TEXT(40, 1) }),
    host_view: obj({ host_id: ID }),
    bookings: { type: 'array', items: BOOKING }, reviews: { type: 'array', items: REVIEW }, threads: { type: 'array', items: THREAD }, wishlists: { type: 'array', items: WISHLIST },
    overlay: obj({ calendar_ops: { type: 'array', items: CAL_OP }, calendar_versions: { type: 'object', additionalProperties: INT(0) } }),
    event_log: { type: 'array', items: LOG },
    counters: { type: 'object', additionalProperties: INT(0) }
  })
};

// ---- Events (payloads as in the approved proposal)
const eventSchema = (operation, payload) => obj({ event_id: ID, at: TIME, operation: { const: operation }, payload });
const EVENT_PAYLOADS = {
  'lanternfield.host.replied': obj({ thread_id: nullable(ID), account_id: ID, listing_id: ID, check_in: nullable(DATE), body: TEXT(2000, 1) }, ['account_id', 'listing_id', 'body']),
  'lanternfield.booking.host_cancelled': obj({ booking_id: nullable(ID), account_id: ID, listing_id: ID, check_in: DATE, reason: TEXT(200, 1) }, ['account_id', 'listing_id', 'check_in', 'reason']),
  'lanternfield.calendar.changed': obj({ listing_id: ID, from: DATE, to: DATE, change: { enum: ['price', 'block', 'unblock'] }, nightly_price_cents: INT(1) }, ['listing_id', 'from', 'to', 'change'])
};
assert.deepEqual(Object.keys(EVENT_PAYLOADS), EVENT_TYPES);
const events = { $schema: 'https://json-schema.org/draft/2020-12/schema', anyOf: EVENT_TYPES.map(t => eventSchema(t, EVENT_PAYLOADS[t])) };

const state = JSON.parse(fs.readFileSync(path.join(__dirname, 'state.template.json'), 'utf8'));
state.properties.package_version = { const: VERSION };
state.properties.app_id = { const: APP };
const allow = tools.map(t => t.name);
const policies = { scenario: { allow, constraints: {} }, sandbox: { allow, constraints: {} } };

// ---- Seeds: validate every generated seed against its own clock.
const binding = require('../fixtures/binding.json');
const seedFiles = ['fixtures/minimal.json', ...fs.readdirSync(path.join(root, 'fixtures/users')).sort().map(f => 'fixtures/users/' + f)];
const { compile } = require('../tests/schema-validator.cjs');
for (const f of seedFiles) {
  const s = require(path.join(root, f));
  model.validateSeed({ app_id: APP, binding, virtual_now: s.seed_clock }, s);
}

// ---- Contribution declaration
const contribution = {
  schema_version: 'pale.app-contribution.v1', contract_revision: '0.4.0', app_id: APP, app_categories: ['external'], runtime_manifest_ref: 'app.json',
  interfaces: [
    { interface_id: 'agent-mcp', transport: 'mcp.stdio', audience: ['agent'], status: 'implemented', entrypoint_ref: 'service.cjs --role agent', operations: tools.map(t => ({ name: t.name, effect: t.read_only ? 'read' : 'write', caller: 'agent' })) },
    { interface_id: 'infra-mcp', transport: 'mcp.stdio', audience: ['infra'], status: 'implemented', entrypoint_ref: 'service.cjs --role infra', operations: ['env.reset', 'env.load_seed', 'env.apply_event', 'env.snapshot', 'env.event_status', 'env.validate_bundle'].map(name => ({ name, effect: 'admin', caller: 'infra' })) }
  ],
  state: { owner: 'app', isolation_keys: ['run_id', 'app_id'], seed_schema_ref: 'schemas/seed.schema.json', snapshot_includes_assets: true, reset_scope: 'app_instance', version_checks: 'implemented', idempotent_writes: 'implemented', concurrency_control: 'per-App file lock', commit_confirmation: 'committed + epoch/revision; failures preserve business state', outbox_atomic_with_business_state: 'unsupported' },
  events: { accepts: EVENT_TYPES.map(type => ({ type, schema_ref: 'schemas/events.schema.json', status: 'implemented' })), emits: [], trigger_owner: 'task_and_infra' },
  shared_data: { identity_binding_ref: 'fixtures/binding.json', account_model_ref: 'schemas/seed.schema.json', cross_app_references: false, asset_catalog_refs: ['assets.catalog.json'] },
  gui_ref: 'gui.json', notification_channels: [],
  subscriptions: { business_owner: 'source_app', routing_owner: 'infra', task_binding_required: true, preferences_seed_ref: null, status: 'unsupported' },
  dependencies: { core_api: '1.2.0', required_apps: [], services: [] }, extensions: [],
  asset_runtime: { implemented_descriptor_versions: ['pale.asset-descriptor.v1'], implemented_mime_types: ['image/png', 'image/jpeg', 'audio/mpeg', 'audio/wav', 'video/mp4', 'application/json'], implemented_storage_adapters: ['storage.file', 'storage.inline'], max_assets: 64, max_bundle_bytes: 1048576 },
  messaging: { publishes: [], receives: [], envelope: 'cloudevents/1.0' }
};
const catalog = { schema_version: 'pale.asset-catalog.v1', catalog_id: 'lanternfield-assets', app_id: APP, dataset_ref: 'dataset.json', assets: [], extensions: [] };

// ---- Dataset manifest
const d = D.load(), src = require('../dataset/sources.json');
const fixtureSeed = require(path.join(root, require('../app.json').fixtures.seed));
const taxStatus = Object.values(d.rules.taxes)[0].status;
const dataset = {
  schema_version: 'pale.dataset.v1', dataset_id: d.dataset_id, version: d.version,
  description: `Synthetic short-term rental data for Austin, Chicago and San Francisco by ${src.generator.name} ${src.generator.version} (seed ${src.seed}), labelled synthetic on every record: ${d.catalog.listings.length} listings, ${d.catalog.hosts.length} fictional hosts, nightly prices from ${d.rules.calendar.first_night} to ${d.rules.calendar.last_night}, ${d.stays.length} bookings, ${d.blocks.length} host blocks, ${d.reviews.length} reviews and ${d.messages.length} messages, plus ${d.catalog.experiences.length} Experiences and ${d.catalog.services.length} Services in Chicago with ${d.experienceBookings.length} advance bookings. Window ${d.rules.calendar.window.from} to ${d.rules.calendar.window.to} in each city's local time; nights after it are bookable calendar. Nothing comes from the reference site or a dataset scraped from it. Planned public inputs not yet supplied (dataset/sources.json lists each file and the gap it leaves): city short-term rental registry counts (data.austintexas.gov, data.cityofchicago.org, data.sfgov.org), GSA per diem lodging rates (gsa.gov), US Census TIGER/Line or city neighborhood boundaries, USGS The National Map tiles, Wikimedia Commons photographs, and the official tax pages. Dataset sha256 ${d.sha256}.`,
  record_source_ids: ['lanternfield-gen-1', 'lanternfield-seeded-accounts-1'],
  sources: [
    { source_id: 'lanternfield-gen-1', kind: 'synthetic',
      description: 'Listings, hosts, nightly prices, bookings of other guests, host blocks, reviews, messages, Experiences and Services in dataset/*.json. Hosts and reviewers are fictional (first names only); review text is composed from package sentence pools; no real person, listing or review is used.',
      uri: null, license: 'MIT (generated by this package)', usage: 'permitted', collection: null,
      generation: { method: 'scripts/generate.cjs with a separate mulberry32 stream per record. Listings spread over neighborhoods (registry counts when supplied, otherwise evenly over interim names); nightly price = city level x monthly index (GSA when supplied, otherwise modeled) x listing factor (type, bedrooms, quality) x weekday factor x a seeded draw, rounded to the listing\'s price step, redrawn so no 7-night week repeats; bookings of other guests walk each calendar night by night, made before the history cutoff; reviews follow finished stays; unavailability only from recorded bookings and host blocks.', tool: src.generator.name, tool_version: src.generator.version, seed: src.seed,
        parameters: { listings_per_city: 60, cities: d.catalog.cities.map(c => c.city_id), window: d.rules.calendar.window, calendar: { first_night: d.rules.calendar.first_night, last_night: d.rules.calendar.last_night }, history_cutoff: d.rules.calendar.history_cutoff, inputs: src.inputs.map(i => ({ file: i.file, present: i.present })), unavailable_states: 'only recorded bookings and host blocks' } } },
    { source_id: 'lanternfield-seeded-accounts-1', kind: 'synthetic',
      description: 'Three seeded guest accounts (lf-user-repeat, lf-user-family, lf-user-review) and a smoke-test guest (lf-user-min): invented names, emails, phone numbers and simulated cards; their stays, reviews, threads and wishlists are fixed in scripts/generator/users.cjs and priced through the composition entry point.',
      uri: null, license: 'MIT (generated by this package)', usage: 'permitted', collection: null,
      generation: { method: 'scripts/generator/users.cjs, run by scripts/generate.cjs', tool: src.generator.name, tool_version: src.generator.version, seed: src.seed, parameters: { users: Object.keys(require('../scripts/generator/users.cjs').USERS), forced_listings: src.forced.map(f => f.listing_id) } } },
    { source_id: 'lanternfield-tax-rules', kind: taxStatus === 'official' ? 'reused' : 'unspecified',
      description: taxStatus === 'official' ? 'Official lodging tax components per city (sources/taxes.json).' : 'Provisional, unverified lodging tax components per city (sources/interim/taxes.json), each naming the authority whose published rule must be checked before delivery. Quotes label the tax lines provisional_unverified.',
      uri: null, license: 'Government tax rules, cited per component once checked', usage: 'review_required', collection: null, generation: null },
    { source_id: 'usgs-national-map-basemap', kind: 'collected',
      description: 'GUI map images only (gui/src/maps/*.jpg, two levels per city), exported from the USGS The National Map USGSTopo basemap service around the city centers in sources/interim/city-centers.json. gui/src/maps/maps.json keeps the request box, the extent the service returned, the retrieval date, bytes and sha256 of each image. No business record depends on them.',
      uri: 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer', license: 'Public domain (US Government work)', usage: 'permitted',
      collection: { method: 'scripts/build-maps.cjs (MapServer export, f=json for the extent, then f=image)', collected_at: require('../gui/src/maps/maps.json').cities.chicago.levels.city.retrieved_on + 'T00:00:00Z' }, generation: null }
  ],
  transformations: [
    'Fees, discounts, refund schedules (Flexible, Moderate, Firm, Strict), the 14-day review window, the host cancellation refund, the change settlement and Experiences and Services pricing are modeled environment rules in dataset/rules.json, labelled modeled.',
    'Composition: every stay total is built by src/pricing.cjs compose(): nightly + extra guests + discount + cleaning = accommodation; service fee 14% of accommodation; each city tax component on accommodation.',
    'Calendar rule: a night is unavailable only because of a recorded booking or host block (dataset/stays.json, the account\'s bookings, or calendar events). No unavailable flag is invented and no city or month has zero listings.',
    'Visibility in time: bookings of other guests were all made before the history cutoff; reviews and messages dated after the run\'s virtual now are not shown.',
    'Seeded tasks: listing attributes listed in dataset/sources.json (forced, kept_free, adjustments) are fixed so each seeded task has exactly one right answer.',
    'Locations: listings carry location null until neighborhood boundary files are supplied; then a synthetic point inside the neighborhood outline, never a registry address.'
  ],
  expected_counts: { records: model.records(fixtureSeed).length, assets: 0 },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
  review: { status: 'pending', reviewer: null, notes: 'Stage 1 (business package). Public inputs, tax verification, photographs, map tiles and the GUI are pending (PR #475).' }
};

// ---- FUNCTIONS.md
const row = t => {
  const p = t.inputSchema.properties, req = t.inputSchema.required;
  const ins = Object.keys(p).filter(k => !['expected_version', 'request_id'].includes(k)).map(k => req.includes(k) ? k : k + '?').join(', ') || 'none';
  return `| \`${t.name}\` | ${t.read_only ? 'read' : 'write'} | ${ins} | ${t.description.replace(/\|/g, '/')} |`;
};
const functions = ['# Lanternfield functions', '',
  `All ${tools.length} functions are MCP tools on the Agent connection (\`service.cjs --role agent\`), every one implemented. Generated by \`scripts/build-contracts.cjs\`.`, '',
  '**Writes** require `expected_version` and `request_id`. **Time**: every read and write is evaluated at the run\'s virtual now in the listing\'s local time.', '',
  '| Tool | Effect | Inputs (`?` optional) | What it does |', '| --- | --- | --- | --- |', ...tools.map(row), '',
  '## Events (`env.apply_event`, Infra only)', '',
  '| Event | Matches | Outcomes stored in the event log |', '| --- | --- | --- |',
  '| `lanternfield.host.replied` | the account\'s thread with the listing\'s host for the trip with that `check_in` (null: no trip), or `thread_id` | `applied`, `no_match`, `multiple_matches` |',
  '| `lanternfield.booking.host_cancelled` | the account\'s confirmed, not started stay on that listing and `check_in`, or `booking_id` | `applied`, `no_match`, `multiple_matches` |',
  '| `lanternfield.calendar.changed` | the listing by `listing_id`; `change` is `price`, `block` or `unblock` | `applied`, `no_match`, `conflicts_booking` |', '',
  'An event that matches nothing or several records, or a block over a confirmed booking, is accepted, changes nothing but its event log entry and stores the outcome. Payloads: `schemas/events.schema.json`.', ''].join('\n');

const manifest = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
manifest.event_types = EVENT_TYPES;
const outputs = {
  'app.json': manifest, 'tools.json': tools, 'schemas/seed.schema.json': seed, 'schemas/state.schema.json': state, 'schemas/events.schema.json': events,
  'fixtures/policies.json': policies, 'contribution/contribution.json': contribution, 'contribution/assets.catalog.json': catalog, 'contribution/dataset.json': dataset, 'FUNCTIONS.md': functions
};
const stale = [];
for (const [file, value] of Object.entries(outputs)) {
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n', full = path.join(root, file);
  if (process.argv.includes('--check')) { if (!fs.existsSync(full) || fs.readFileSync(full, 'utf8') !== text) stale.push(file); }
  else { fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, text); }
}
// Seeds must also match the written seed schema.
const seedValid = compile(seed, path.join(root, 'schemas'));
for (const f of seedFiles) if (!seedValid(require(path.join(root, f)))) { console.error('Seed does not match the seed schema: ' + f); process.exit(1); }
if (stale.length) { console.error('Out of date: ' + stale.join(', ')); process.exit(1); }
console.log(process.argv.includes('--check') ? 'Contracts are up to date.' : 'Wrote ' + Object.keys(outputs).join(', '));
