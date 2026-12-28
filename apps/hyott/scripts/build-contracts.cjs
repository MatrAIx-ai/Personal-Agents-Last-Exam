#!/usr/bin/env node
'use strict';
// Writes tools.json, schemas/{seed,state,events}.schema.json, fixtures/policies.json, fixtures/binding.json,
// the generated user seeds (fixtures/users/*.json, fixtures/minimal.json), the operation and event lists in
// contribution/contribution.json, contribution/dataset.json and FUNCTIONS.md from one definition, so they
// cannot drift apart. Usage: node scripts/build-contracts.cjs [--check]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const APP = 'hyott', VERSION = require('../app.json').version;
const { NOT_IMPLEMENTED } = require('../src/operations.cjs');
const { EVENT_TYPES, DECLARED } = require('../src/events.cjs');
const { SORTS } = require('../src/catalog.cjs');
const D = require('../src/dataset.cjs');
const H = require('../src/history.cjs');
const model = require('../src/model.cjs');
const B = require('./importer/brand-map.cjs');
const users = require('./seed-users.cjs');

const str = (extra = {}) => ({ type: 'string', ...extra });
const ID = str({ pattern: '^[A-Za-z0-9][A-Za-z0-9_.:|-]{0,159}$' });
const TIME = str({ format: 'date-time' });
const DATE = str({ pattern: '^\\d{4}-\\d{2}-\\d{2}$' });
const TEXT = (max = 2000) => str({ maxLength: max });
const INT = (min = 0) => ({ type: 'integer', minimum: min });
const nullable = s => ({ anyOf: [s, { type: 'null' }] });
const obj = (properties, required = Object.keys(properties), extra = {}) => ({ type: 'object', properties, required, additionalProperties: false, ...extra });
const VER = obj({ epoch: INT(1), revision: INT(0) });
const PAYMENT = { enum: ['cash', 'points', 'points_cash'] };
const page = { limit: { type: 'integer', minimum: 1, maximum: 100 }, offset: INT(0) };
const CITY = str({ minLength: 1, maxLength: 80 });
const PROPERTY = str({ pattern: '^[a-z0-9][a-z0-9-]{0,119}$' });
const STAY = { check_in: DATE, nights: { type: 'integer', minimum: 1, maximum: 14 } };
const CARD = obj({ brand: str({ minLength: 1, maxLength: 40 }), last4: str({ pattern: '^[0-9]{4}$' }) });
const GUEST = obj({ first_name: str({ minLength: 1, maxLength: 80 }), last_name: str({ minLength: 1, maxLength: 80 }), email: str({ minLength: 3, maxLength: 200 }) });

// [suffix, read_only, description, input properties, required inputs, result keys]
const DEFS = [
  ['hotels.search', true, 'Search one city for one check-in night (stay dates the crawl sampled). Each result carries the property, brand tier, award category, distance, availability as recorded (available, unavailable, temp-unavailable, opening, or closed by an event), the search-list "Rates from" figures (list_rate, list_points: recorded, never bookable), the lowest recorded bookable rate, Member, Standard and Members Save More rates where recorded, the points price and Points + Cash where bookable, and the recorded nightly fee. payment "points" keeps only properties with a bookable points price. A zero-supply city (Little Rock) and unsampled dates return no results with the real reason. Dates before today are refused.',
    { city: CITY, ...STAY, payment: { enum: ['cash', 'points'] }, tier: TEXT(80), category: { type: 'integer', minimum: 1, maximum: 8 }, available_only: { type: 'boolean' }, sort: { enum: SORTS }, ...page }, ['city', 'check_in'], ['city', 'check_in', 'check_out', 'nights', 'total', 'results', 'empty_reason']],
  ['catalog.get', true, 'The catalog: section "overview" (default: counts, cities, brand tiers, award categories), "cities" (each city with its sampled stay dates, zero-supply and fallback-only flags), "city" (one city and its properties), "tiers", "categories" (with the captured award chart), "rules" (Hyott Rewards earning rates, tiers, award chart, Points + Cash, fee and tax notes) or "property" (one property: tier, category, rating, and every recorded stay date with its status and lowest figures).',
    { section: { enum: ['overview', 'cities', 'city', 'tiers', 'categories', 'rules', 'property'] }, city: CITY, property_id: PROPERTY }, [], ['section']],
  ['hotels.quote', true, 'Quote one property for a stay. Without payment: every rate option for the night (each cash rate plan with its room, prepaid flag and cancellation terms; the Free Night Award points price; Points + Cash), each fully priced, plus the options that are refused and why (points unavailable on the retest, only a list figure recorded, property unavailable). With payment (cash with rate_plan or option_id, points, points_cash): one priced quote with nightly figures, room total, recorded fees (waived on Free Night Awards and for Platinum on cash), total excluding taxes, points, cancellation policy and the points the stay earns at the member\'s tier. Every night must be a sampled stay date.',
    { property_id: PROPERTY, ...STAY, payment: PAYMENT, rate_plan: TEXT(120), room: TEXT(200), option_id: str({ pattern: '^(cash:[0-9]+:[0-9]+|points|points_cash)$' }), city: CITY }, ['property_id', 'check_in'], []],
  ['reservations.create', false, 'Book one option (as in hyott.hotels.quote: payment, and rate_plan or option_id for cash) for guest details or a saved guest profile (default: the first preferred profile). Cash and Points + Cash need a simulated card; prepaid rates are charged at booking, other rates are due at the hotel. Points and Points + Cash deduct the points at once (refused with insufficient_points when the balance is short). The reservation records its totals (excluding taxes), cancellation terms and the points it will earn (pending until the stay).',
    { property_id: PROPERTY, ...STAY, payment: PAYMENT, rate_plan: TEXT(120), room: TEXT(200), option_id: TEXT(40), guest: GUEST, profile_id: ID, card: CARD, city: CITY }, ['property_id', 'check_in', 'payment'], ['reservation', 'quote']],
  ['reservations.list', true, 'The account\'s reservations, newest check-in first, optionally by status (upcoming, completed, cancelled) or city. Past stays carry their generated provenance.', { status: { enum: model.STATUSES }, city: CITY }, [], ['total', 'reservations']],
  ['reservations.find', true, 'Find a reservation by confirmation number and guest last name (both must match).', { confirmation_code: str({ minLength: 4, maxLength: 20 }), last_name: str({ minLength: 1, maxLength: 80 }) }, ['confirmation_code', 'last_name'], ['reservation']],
  ['reservations.cancel_preview', true, 'Preview cancelling an upcoming reservation now: charge, refund, points returned and forfeited, whether the deadline has passed, and why. Before the deadline everything comes back; after it the first night is charged (its points kept for awards); a prepaid rate refunds nothing; a property closed by an event refunds everything.', { reservation_id: ID }, ['reservation_id'], ['preview']],
  ['reservations.cancel', false, 'Cancel an upcoming reservation. The outcome equals cancel_preview at the same time and state; returned points are written to the ledger.', { reservation_id: ID }, ['reservation_id'], ['reservation', 'outcome']],
  ['reservations.modify_preview', true, 'Preview changing the dates (check_in, nights), room or rate plan of an upcoming reservation under the same confirmation number and payment type: current and proposed totals and the cash and points difference. Prepaid rates cannot change; refundable rates until the deadline. property_id is accepted only to move a reservation whose property was closed by an event (same city, same dates, booked total).', { reservation_id: ID, ...STAY, rate_plan: TEXT(120), room: TEXT(200), option_id: TEXT(40), property_id: PROPERTY }, ['reservation_id'], ['preview']],
  ['reservations.modify', false, 'Apply a modification. The outcome equals modify_preview at the same time and state; a points difference is written to the ledger (adjusted).', { reservation_id: ID, ...STAY, rate_plan: TEXT(120), room: TEXT(200), option_id: TEXT(40), property_id: PROPERTY }, ['reservation_id'], ['reservation', 'outcome']],
  ['account.get', true, 'The active Hyott Rewards account: member number, tier and bonus, points balance, the ledger (newest first: opening balance, earned, redeemed, returned, adjusted), saved guest profiles, preferences (payment type, rate plan, free cancellation, tiers) and reservation counts, plus as_of (the run\'s current time). The account and its history are generated.', {}, [], ['account']]
];
assert.equal(DEFS.length, 11, 'the approved proposal declares 11 tools');
for (const k of Object.keys(NOT_IMPLEMENTED)) assert.ok(DEFS.some(d => d[0] === k), 'unknown not-implemented tool ' + k);

const tools = DEFS.map(([suffix, ro, description, props, required, keys]) => {
  const name = APP + '.' + suffix, todo = NOT_IMPLEMENTED[suffix];
  const input = ro ? obj(props, required) : obj({ ...props, expected_version: VER, request_id: str({ minLength: 1, maxLength: 200 }) }, [...required, 'expected_version', 'request_id']);
  if (todo) { input.additionalProperties = true; input.required = ro ? [] : ['expected_version', 'request_id']; }
  const output = obj({ status: { const: ro ? 'ok' : 'committed' }, app_id: { const: APP }, version: VER, duplicate: { type: 'boolean' } }, ['status', 'app_id', 'version', ...keys], { additionalProperties: true });
  for (const k of keys) output.properties[k] = {};
  return { name, description: todo ? `NOT IMPLEMENTED in this version (every call returns status not_implemented): ${description}` : description,
    read_only: ro, scope: name, resource_target: 'active Hyott Rewards account', inputSchema: input, outputSchema: output };
});

// ---- Seed schema
const GENERATED = obj({ kind: { const: 'generated' }, generator: str({ minLength: 1 }), version: str({ minLength: 1 }), seed: str({ minLength: 1 }), method: str({ minLength: 1 }) });
const PROVENANCE = obj({ origin: { enum: ['generated', 'real', 'app'] }, generator: nullable(str()), version: nullable(str()), seed: nullable(str()), method: str({ minLength: 1 }), derived_from: { type: 'array', items: ID } });
const POLICY = obj({ refundable: { type: 'boolean' }, deadline: nullable(str()), deadline_days_before_arrival: INT(0), penalty: str(), basis: { enum: ['captured', 'modeled'] }, note: TEXT(600) }, ['refundable', 'deadline', 'basis', 'note']);
const RESERVATION = obj({
  reservation_id: ID, confirmation_code: str({ pattern: '^HY[0-9]{8}$' }), status: { enum: model.STATUSES },
  property_id: PROPERTY, property_name: TEXT(200), city_id: ID, check_in: DATE, check_out: DATE, nights: INT(1),
  room: TEXT(200), rate_plan: TEXT(120), payment: PAYMENT, prepaid: { type: 'boolean' }, guest: GUEST, profile_id: nullable(ID), booked_at: TIME,
  nightly: { type: 'array', minItems: 1, items: obj({ date: DATE, cash_cents: INT(0), points: INT(0) }) },
  totals: obj({ room_total_cents: INT(0), fees_total_cents: INT(0), total_cash_cents: INT(0), total_points: INT(0), taxes_included: { const: false } }),
  cancellation_policy: POLICY,
  cancellation_outcome: nullable(obj({ at: TIME, inside_window: { type: 'boolean' }, charge_cents: INT(0), refund_cents: INT(0), points_returned: INT(0), note: TEXT(600) })),
  earning: obj({ points_earned: INT(0), posted: { type: 'boolean' } }),
  card: nullable(obj({ brand: TEXT(40), last4: str({ pattern: '^[0-9]{4}$' }), label: { const: 'simulated card' } })),
  settlement: obj({ charged_cents: INT(0), due_at_hotel_cents: INT(0) }),
  flags: { type: 'array', items: obj({ kind: { enum: ['property_closed'] }, event_id: ID, at: TIME, closed_from: DATE, closed_until: DATE, reason: TEXT(200), options: { type: 'array', items: TEXT(300) }, resolved: { enum: [false, 'cancelled', 'moved'] } }) },
  history: { type: 'array', items: obj({ at: TIME, action: { enum: ['created', 'modified', 'cancelled', 'flagged'] }, note: TEXT(600) }) },
  provenance: PROVENANCE
});
const LEDGER = obj({ entry_id: ID, at: TIME, kind: { enum: ['opening_balance', 'earned', 'redeemed', 'returned', 'adjusted'] }, points: { type: 'integer' }, reservation_id: nullable(ID), note: TEXT(600), balance_after: INT(0), origin: { enum: ['generated', 'app'] } });
const PROFILE = obj({ profile_id: ID, first_name: str({ minLength: 1, maxLength: 80 }), last_name: str({ minLength: 1, maxLength: 80 }), email: TEXT(200), phone: TEXT(40), relation: TEXT(40) });
const OVERLAY_ENTRY = props => ({ type: 'array', items: obj({ event_id: ID, at: TIME, origin: { const: 'scenario' }, ...props }, ['event_id', 'at', 'origin', 'property_id']) });
const OVERLAY = obj({
  rate_changes: OVERLAY_ENTRY({ property_id: PROPERTY, stay_date: DATE, room_type: nullable(TEXT(200)), member_rate_cents: nullable(INT(1)), standard_rate_cents: nullable(INT(1)), points: nullable(INT(1)) }),
  closures: OVERLAY_ENTRY({ property_id: PROPERTY, closed_from: DATE, closed_until: DATE, reason: TEXT(200), flagged_reservations: { type: 'array', items: ID } }),
  category_changes: OVERLAY_ENTRY({ property_id: PROPERTY, from_category: INT(1), to_category: INT(1), effective_from: DATE })
});
const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', title: 'Hyott seed: one Hyott Rewards account pinned to the hotel dataset',
  ...obj({
    schema: { const: 'hyott.seed.v1' }, account_id: ID, owner_person_id: ID,
    dataset: obj({ dataset_id: str(), version: str(), sha256: str({ pattern: '^[0-9a-f]{64}$' }) }),
    member: obj({ member_number: str({ pattern: '^hyott-[0-9]{9}$' }), display_name: str({ minLength: 1, maxLength: 80 }), email: TEXT(200), tier: { enum: ['member', 'silver', 'gold', 'platinum'] }, points_balance: INT(0), tier_basis: TEXT(300), generated: GENERATED }),
    guest_profiles: { type: 'array', items: PROFILE },
    preferences: obj({ payment_type: PAYMENT, rate_plan: nullable(TEXT(120)), free_cancellation: { type: 'boolean' }, tiers: { type: 'array', items: TEXT(80) }, suite_upgrade_at_lowest_award_level: { type: 'boolean' }, profile_ids: { type: 'array', items: ID } }),
    reservations: { type: 'array', items: RESERVATION },
    ledger: { type: 'array', items: LEDGER },
    overlay: OVERLAY,
    counters: { type: 'object', additionalProperties: INT(0) }
  })
};

// ---- Events: the three proposal events, payloads as in the proposal.
const eventSchema = (operation, payload) => obj({ event_id: ID, at: TIME, operation: { const: operation }, payload });
const EVENT_PAYLOADS = {
  'hyott.rate.changed': obj({ property_id: PROPERTY, stay_date: DATE, room_type: TEXT(200), member_rate_cents: INT(1), standard_rate_cents: INT(1), points: INT(1) }, ['property_id', 'stay_date']),
  'hyott.property.closed': obj({ property_id: PROPERTY, closed_from: DATE, closed_until: DATE, reason: str({ minLength: 1, maxLength: 200 }) }),
  'hyott.award.category_changed': obj({ property_id: PROPERTY, from_category: { type: 'integer', minimum: 1, maximum: 8 }, to_category: { type: 'integer', minimum: 1, maximum: 8 }, effective_from: DATE })
};
assert.deepEqual(Object.keys(EVENT_PAYLOADS), DECLARED);
const events = { $schema: 'https://json-schema.org/draft/2020-12/schema', anyOf: DECLARED.map(t => eventSchema(t, EVENT_PAYLOADS[t])) };

const state = JSON.parse(fs.readFileSync(path.join(__dirname, 'state.template.json'), 'utf8'));
state.properties.package_version = { const: VERSION };
state.properties.app_id = { const: APP };
const allow = tools.map(t => t.name);
const policies = { scenario: { allow, constraints: {} }, sandbox: { allow, constraints: {} } };

// ---- Seeds (generated)
const { seeds, binding } = users.build();
const clock = require('../fixtures/clock.json');
for (const s of Object.values(seeds)) model.validateSeed({ app_id: APP, binding, virtual_now: clock.initial_time }, s);

const contributionFile = path.join(root, 'contribution/contribution.json');
const contribution = JSON.parse(fs.readFileSync(contributionFile, 'utf8'));
contribution.interfaces.find(i => i.interface_id === 'agent-mcp').operations = tools.map(t => ({ name: t.name, effect: t.read_only ? 'read' : 'write', caller: 'agent' }));
contribution.events.accepts = DECLARED.map(type => ({ type, schema_ref: 'schemas/events.schema.json', status: EVENT_TYPES.includes(type) ? 'implemented' : 'declared' }));

// ---- Dataset manifest
const d = D.load(), src = require('../dataset/sources.json');
const recs = d.records, count = f => recs.filter(f).length;
const crawlDates = src.files.map(f => f.crawled_on).filter(Boolean).sort();
const fixtureSeed = seeds[require('../app.json').fixtures.seed];
assert.ok(fixtureSeed, 'app.json fixtures.seed must name a generated user seed');
const zero = d.hotels.cities.filter(c => c.zero_supply).map(c => `${c.name}, ${c.state}`);
const dataset = {
  schema_version: 'pale.dataset.v1', dataset_id: d.dataset_id, version: d.version,
  description: `Real rate data from a read-only crawl of the reference hotel site (hyatt.com), mapped to the fictional Hyott brand: ${src.counts.files} crawl files (one city and one stay night each; the materials README says 1,369, the crawl directory holds ${src.counts.files}), ${d.hotels.cities.length} US cities, ${new Set(recs.map(r => r.stay_date)).size} one-night stay dates from 2026-12-09 to 2027-03-31 (1 room, 2 adults), crawled ${crawlDates[0]} to ${crawlDates[crawlDates.length - 1]}. ${recs.length} property-night records over ${d.hotels.properties.length} properties in dataset/rates.json and dataset/hotels.json (the single source of truth the App reads), program rules in dataset/rules.json, one row per crawl file with SHA-256, crawl date, parser and counts in dataset/sources.json. Zero-supply city kept as a real outcome: ${zero.join(', ')}. Plus generated Hyott Rewards accounts whose past stays are priced by the hyott-history generator from the real records.`,
  record_source_ids: ['hyott-crawl-2026-12', 'hyott-history-1', 'hyott-generated-accounts-1'],
  sources: [
    { source_id: 'hyott-crawl-2026-12', kind: 'collected',
      description: `Search-results and rates pages of the reference hotel site for ${d.hotels.cities.length} US cities, one night per file, recorded as markdown notes per city and stay date (crawl/<city>-<date>.md) plus the program terms page (world-of-hyatt-rules.md, effective 2026-12-02). Each record keeps its source file and line numbers. Status counts: ${['bookable', 'unavailable', 'temp-unavailable', 'opening'].map(s => `${s} ${count(r => r.status === s)}`).join(', ')}; record levels: ${['rates', 'list', 'full'].map(s => `${s} ${count(r => r.record_level === s)}`).join(', ')}; points: ${['bookable', 'unavailable', 'not-recorded'].map(s => `${s} ${count(r => r.points_state === s)}`).join(', ')}.`,
      uri: 'https://www.hyatt.com/', license: 'Factual prices and availability recorded from a public website; brand names mapped to fictional ones. Reuse terms to be agreed with maintainers before merge.', usage: 'review_required',
      collection: { method: 'Read-only cloud-browser crawl: city search with check-in/check-out one night apart, 1 room, 2 adults, Standard rate view, then each property\'s rates page (cash plans, Free Night Award, Points + Cash). Nothing was booked. Imported by scripts/import-crawl.cjs (legacy parsers for the first 280 files, a generic line parser for the rest); every imported figure is checked to occur in its source line.', collected_at: `${crawlDates[crawlDates.length - 1]}T23:59:59-05:00` },
      generation: null },
    { source_id: 'hyott-history-1', kind: 'synthetic',
      description: 'Past nightly prices for the generated accounts\' stays (stay dates 2025-01-01 to 2026-11-30), derived from the real records of the same property and weekday. Never real; never an unavailable or sold-out state (those exist only where the crawl recorded them). The proposal planned sampling unavailable states at observed rates; that is not done, because generated data must not invent zero availability.',
      uri: null, license: 'MIT (generated by this package)', usage: 'permitted', collection: null,
      generation: { method: 'src/history.cjs: same property, same weekday, nearest calendar month; cash x month factor x year factor, rounded to dollars; points on the captured award chart; Points + Cash points half the award price.', tool: H.GENERATOR.name, tool_version: H.GENERATOR.version, seed: users.SEED_TAG,
        parameters: { window: H.WINDOW, month_factor: H.MONTH_FACTOR, year_factor: H.YEAR_FACTOR, factors_basis: 'modeled (fixed in code, not measured)' } } },
    { source_id: 'hyott-generated-accounts-1', kind: 'synthetic',
      description: 'Three Hyott Rewards users (frequent business traveler, family traveler, leisure traveler) and one empty smoke-test user: invented names, emails, phone numbers, member numbers, simulated cards, opening balances, guest profiles, preferences, and stay choices drawn by a seeded PRNG among real properties.',
      uri: null, license: 'MIT (generated by this package)', usage: 'permitted', collection: null,
      generation: { method: 'scripts/seed-users.cjs (run by scripts/build-contracts.cjs)', tool: 'hyott-seed-users', tool_version: '1.0.0', seed: users.SEED_TAG, parameters: { users: Object.keys(seeds) } } }
  ],
  transformations: [
    'Brand-name mapping (approved proposal, Section 2), applied to property names, notes and rules: ' + B.TIERS.map(([from, to]) => `${from} to ${to}`).join('; ') + '. Property names keep their place part. The loyalty program becomes Hyott Rewards (member numbers hyott-NNNNNNNNN); elite tiers become Member, Silver, Gold, Platinum with the captured thresholds and bonuses.',
    'Search-list "Rates from" figures (list_rate, list_points) and rates-page figures are stored side by side as recorded and never merged; a list figure is never offered as a bookable rate.',
    'Points state "unavailable" is kept where the rates page showed points unavailable, even when the search list showed a points figure; points quoting is refused there.',
    'Excluded: records listed in a zero-result city file that came from a separate wider search (Little Rock), names that are notes rather than properties, cross-city note mentions; per-file counts and reasons in dataset/sources.json.',
    'Figure sanity: a points figure under 1,000 or a cash figure under $20 is dropped as a parse slip (warnings in dataset/sources.json).',
    'Cancellation window: where the crawl recorded none, quotes use 2 days (most common recorded window) labelled modeled.',
    'Events (scenario, modeled): hyott.rate.changed, hyott.property.closed and hyott.award.category_changed are written to the run overlay with origin "scenario" and never change dataset/*.json. A rate event applies only to a night recorded as bookable with that figure; it never makes an unavailable property or a points-unavailable night bookable. Closure rules (full refund and points return, or a move in the same city at the booked total) and the use of the captured award chart at the same award level after a category change are environment rules.',
    'Booking rules (modeled): cancellation before the deadline refunds everything; after it the first night is charged (award nights keep that night\'s points); prepaid rates refund nothing and cannot be changed; refundable rates can be changed until the deadline. Earned points stay pending until the stay is completed.'
  ],
  expected_counts: { records: model.records(fixtureSeed).length, assets: 0 },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
  review: { status: 'pending', reviewer: null, notes: 'Brand mapping, data reuse terms and the generated-history method are review points (PR #651).' }
};

// FUNCTIONS.md
const row = t => {
  const s = t.name.slice(APP.length + 1), todo = NOT_IMPLEMENTED[s], p = t.inputSchema.properties, req = t.inputSchema.required;
  const ins = Object.keys(p).filter(k => !['expected_version', 'request_id'].includes(k)).map(k => req.includes(k) ? k : k + '?').join(', ') || 'none';
  const desc = t.description.replace(/^NOT IMPLEMENTED in this version \(every call returns status not_implemented\): /, '').replace(/\|/g, '/');
  return `| \`${t.name}\` | ${t.read_only ? 'read' : 'write'} | ${todo ? 'not_implemented' : 'implemented'} | ${ins} | ${desc} |`;
};
const impl = tools.filter(t => !NOT_IMPLEMENTED[t.name.slice(APP.length + 1)]);
const functions = ['# Hyott functions', '',
  `All functions are MCP tools on the Agent connection (\`service.cjs --role agent\`). ${impl.length} of the ${tools.length} tools in the approved proposal are implemented in this version; the others stay in \`tools.json\` with a description that starts with \`NOT IMPLEMENTED\`, and every call returns \`status: not_implemented\` without changing anything. Generated by \`scripts/build-contracts.cjs\`.`, '',
  '**Writes** require `expected_version` and `request_id`. **Time**: every read is evaluated at the run\'s virtual now; check-in dates before today are refused.', '',
  '| Tool | Effect | Status | Inputs (`?` optional) | What it does |', '| --- | --- | --- | --- | --- |', ...tools.map(row), '',
  '## Events (`env.apply_event`, Infra only)', '', '| Event | Status |', '| --- | --- |',
  ...DECLARED.map(t => `| \`${t}\` | ${EVENT_TYPES.includes(t) ? 'implemented' : 'declared, returns not_implemented'} |`), '',
  'Payloads: `schemas/events.schema.json`.', ''].join('\n');

const manifest = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
manifest.event_types = EVENT_TYPES;
const outputs = {
  'app.json': manifest, 'tools.json': tools, 'schemas/seed.schema.json': seed, 'schemas/state.schema.json': state, 'schemas/events.schema.json': events,
  'fixtures/policies.json': policies, 'fixtures/binding.json': binding, ...seeds,
  'contribution/contribution.json': contribution, 'contribution/dataset.json': dataset, 'FUNCTIONS.md': functions
};
const stale = [];
for (const [file, value] of Object.entries(outputs)) {
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n', full = path.join(root, file);
  if (process.argv.includes('--check')) { if (!fs.existsSync(full) || fs.readFileSync(full, 'utf8') !== text) stale.push(file); }
  else { fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, text); }
}
if (stale.length) { console.error('Out of date: ' + stale.join(', ')); process.exit(1); }
console.log(process.argv.includes('--check') ? 'Contracts are up to date.' : 'Wrote ' + Object.keys(outputs).join(', '));
