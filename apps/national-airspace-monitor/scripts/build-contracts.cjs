#!/usr/bin/env node
'use strict';
// Writes tools.json, schemas/{seed,state,events}.schema.json, fixtures/{policies,binding,seed,smoke}.json, the
// operation and event lists in contribution/contribution.json, the expected counts in contribution/dataset.json,
// app.json event_types and FUNCTIONS.md from one definition, so they cannot drift apart.
// Usage: node scripts/build-contracts.cjs [--check]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const APP = 'national-airspace-monitor', VERSION = require('../app.json').version;
const { NOT_IMPLEMENTED } = require('../src/operations.cjs');
const { ALERT_TYPES, LEG_OPERATIONS } = require('../src/model.cjs');
const C = require('../src/corpus.cjs');
const model = require('../src/model.cjs');
const E = require('../src/events.cjs');
const { buildTravelers, people } = require('./seed-travelers.cjs');

const str = (extra = {}) => ({ type: 'string', ...extra });
const ID = str({ pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$' });
const ACCOUNT = str({ pattern: '^nam-traveler-[a-z0-9-]{1,40}$' });
const AIRPORT = str({ pattern: '^[A-Za-z]{3}$' });
const TIME = str({ format: 'date-time' });
const LOCAL_TIME = str({ pattern: '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}(:\\d{2})?(Z|[+-]\\d{2}:\\d{2})$' });
const DATE = str({ pattern: '^\\d{4}-\\d{2}-\\d{2}$' });
const TEXT = (max = 2000) => str({ maxLength: max });
const nullable = s => ({ anyOf: [s, { type: 'null' }] });
const obj = (properties, required = Object.keys(properties), extra = {}) => ({ type: 'object', properties, required, additionalProperties: false, ...extra });
const VER = obj({ epoch: { type: 'integer', minimum: 1 }, revision: { type: 'integer', minimum: 0 } });
const KIND = { enum: C.KINDS };
const page = { limit: { type: 'integer', minimum: 1, maximum: 200 }, offset: { type: 'integer', minimum: 0 } };
const acct = { account_id: ACCOUNT };
const LEG_IN = obj({ from: AIRPORT, to: AIRPORT, depart: LOCAL_TIME, arrive: LOCAL_TIME, carrier: TEXT(10), flight_number: TEXT(10), operation: { enum: LEG_OPERATIONS } }, ['from', 'to', 'depart', 'arrive']);
const PREFS_IN = { event_types: { type: 'array', items: str() }, min_delay_min: { type: 'integer' }, email: { type: 'boolean' } };

// [suffix (proposal name without "nam."), read_only, description, input properties, required inputs, result keys]
const DEFS = [
  ['status.current', true, 'National status at the current time: active ground stops, ground delay programs, airspace flow programs, closures (with scope), general arrival and departure delays and deicing, plus programs issued to start later, the last update time and what the dataset holds for today (real, labelled generated fill, or nothing). Filter by event types.',
    { types: { type: 'array', items: KIND } }, [], ['as_of', 'last_updated', 'coverage', 'counts', 'events', 'scheduled']],
  ['airports.list', true, 'The airport catalog (every airport the dataset mentions) with identity, coordinates (from the collected status capture, else the airport reference table, with the source of each), time zone, and active event kinds. Filter by code or name text, or to airports with active events.',
    { query: TEXT(100), active_only: { type: 'boolean' }, ...page }, [], ['total', 'results']],
  ['airports.get', true, 'One airport: identity, active and scheduled events, planned events, events of the last 30 days and the latest advisories that mention it.', { airport: AIRPORT }, ['airport'], ['airport', 'active', 'planned', 'history', 'advisories']],
  ['events.search', true, 'Airport and airspace events known at the current time, by airport, UTC date range (an event matches when its window overlaps the range), event types and status (active, scheduled, ended). Days in the range without collected records are listed in coverage.',
    { airport: AIRPORT, date_from: DATE, date_to: DATE, types: { type: 'array', items: KIND }, status: { enum: ['active', 'scheduled', 'ended'] }, include_generated: { type: 'boolean' }, ...page }, [], ['total', 'results', 'coverage']],
  ['events.get', true, 'One event with the values in effect at the current time, its revisions so far, its scope and its advisories.', { event_id: ID }, ['event_id'], ['event', 'advisories']],
  ['planned.list', true, 'Planned events at the current time: terminal programs the operations plan lists as possible or expected, planned airspace flow programs, proposed programs and runway closures, with their windows. Past items only on request.',
    { airport: AIRPORT, kind: { enum: ['terminal_planned', 'afp_planned', 'proposed_program', 'runway_closure'] }, include_past: { type: 'boolean' }, ...page }, [], ['total', 'results']],
  ['advisories.list', true, 'ATCSCC advisories of one UTC date (default: the current date), newest first, filtered by type (ground_stop, ground_delay_program, airspace_flow_program, route, general, operations_plan) and facility.',
    { date: DATE, type: { enum: C.ADVISORY_TYPES }, facility: TEXT(20), ...page }, [], ['date', 'total', 'results']],
  ['advisories.get', true, 'One advisory with its full text as captured, the advisories it replaces or cancels and those that replace or cancel it, and the programs it belongs to.', { advisory_id: ID }, ['advisory_id'], ['advisory']],
  ['advisories.search', true, 'Search advisories issued by the current time by words in the header and text, airport, type and UTC date range.', { query: TEXT(200), airport: AIRPORT, type: { enum: C.ADVISORY_TYPES }, date_from: DATE, date_to: DATE, ...page }, [], ['total', 'results']],
  ['account.get', true, 'A traveler account (App-modeled): profile, counts and the accounts in this instance. Defaults to the active account.', acct, [], ['account', 'accounts']],
  ['follows.list', true, 'Followed airports of a traveler with their active events.', acct, [], ['follows']],
  ['trips.list', true, 'Saved trips of a traveler.', acct, [], ['trips']],
  ['trips.get', true, 'One saved trip with its legs.', { ...acct, trip_id: ID }, ['trip_id'], ['trip']],
  ['alerts.list', true, 'Alert history of a traveler, newest first.', { ...acct, unacknowledged_only: { type: 'boolean' } }, [], ['alerts']],
  ['preferences.get', true, 'Alert preferences of a traveler: event types, minimum delay threshold in minutes and whether alerts are emailed.', acct, [], ['preferences']],
  ['follows.add', false, 'Follow an airport from the catalog. Refused for an unknown airport (unknown_airport) or one already followed (already_following).', { ...acct, airport: AIRPORT }, ['airport'], ['follow']],
  ['follows.remove', false, 'Stop following an airport. Refused when it is not followed (not_following).', { ...acct, airport: AIRPORT }, ['airport'], ['removed']],
  ['trips.create', false, 'Save a trip of one or more flight legs (departure and arrival airports from the catalog, local times with their UTC offset).', { ...acct, name: str({ minLength: 1, maxLength: 120 }), legs: { type: 'array', items: LEG_IN, minItems: 1, maxItems: 12 }, note: TEXT(500) }, ['name', 'legs'], ['trip']],
  ['trips.update', false, 'Change a saved trip (name, note or the whole leg list).', { ...acct, trip_id: ID, name: str({ minLength: 1, maxLength: 120 }), legs: { type: 'array', items: LEG_IN, minItems: 1, maxItems: 12 }, note: nullable(TEXT(500)) }, ['trip_id'], ['trip']],
  ['trips.delete', false, 'Delete a saved trip.', { ...acct, trip_id: ID }, ['trip_id'], ['removed']],
  ['preferences.update', false, 'Change alert preferences: event types (' + ALERT_TYPES.join(', ') + '), minimum delay threshold (whole minutes, 0 to 600; refused otherwise with invalid_threshold) and email on or off.', { ...acct, patch: obj(PREFS_IN, []) }, ['patch'], ['preferences']],
  ['alerts.acknowledge', false, 'Acknowledge an alert. Refused when it is already acknowledged.', { ...acct, alert_id: ID }, ['alert_id'], ['alert']]
];
assert.equal(DEFS.length, 22, 'the approved proposal declares 15 reads and 7 writes');
for (const k of Object.keys(NOT_IMPLEMENTED)) assert.ok(DEFS.some(d => d[0] === k), 'unknown not-implemented tool ' + k);

const tools = DEFS.map(([suffix, ro, description, props, required, keys]) => {
  const name = APP + '.' + suffix, todo = NOT_IMPLEMENTED[suffix];
  const input = ro ? obj(props, required) : obj({ ...props, expected_version: VER, request_id: str({ minLength: 1, maxLength: 200 }) }, [...required, 'expected_version', 'request_id']);
  const output = obj({ status: { const: ro ? 'ok' : 'committed' }, app_id: { const: APP }, version: VER, duplicate: { type: 'boolean' } }, ['status', 'app_id', 'version', ...keys], { additionalProperties: true });
  for (const k of keys) output.properties[k] = {};
  return { name, description: todo ? `NOT IMPLEMENTED in this version (every call returns status not_implemented): ${description} ${todo}` : description,
    read_only: ro, scope: name, resource_target: suffix.startsWith('status') || suffix.startsWith('airports') || suffix.startsWith('events') || suffix.startsWith('planned') || suffix.startsWith('advisories') ? 'national status corpus at virtual now' : 'traveler account',
    inputSchema: input, outputSchema: output };
});

// ---- Seed schema
const GENERATED = obj({ kind: { const: 'generated' }, method: str({ minLength: 1 }), seed: str({ minLength: 1 }) });
const LEG = obj({ leg_id: ID, from: AIRPORT, to: AIRPORT, depart: LOCAL_TIME, arrive: LOCAL_TIME, carrier: nullable(TEXT(10)), flight_number: nullable(TEXT(10)), operation: { enum: LEG_OPERATIONS } });
const TRIP = obj({ trip_id: ID, name: str({ minLength: 1, maxLength: 120 }), legs: { type: 'array', items: LEG, minItems: 1, maxItems: 12 }, note: nullable(TEXT(500)), created_at: TIME, updated_at: TIME, origin: { enum: ['seed', 'traveler'] } });
const ALERT_LEG = obj({ leg_id: ID, side: { enum: ['departure', 'arrival'] }, airport: AIRPORT, time: LOCAL_TIME });
const ALERT = obj({ alert_id: ID, at: TIME, acknowledged_at: nullable(TIME), notification_id: nullable(ID), kind: { enum: ['issued', 'updated', 'cleared'] },
  trigger: { enum: ['issue', 'extend', 'revise', 'update', 'cancel', 'reopen', 'end', 'clear'] }, event_id: ID, event_kind: KIND, airport: AIRPORT,
  reason: { enum: ['followed_airport', 'saved_trip'] }, trip_id: nullable(ID), legs: { type: 'array', items: ALERT_LEG }, title: TEXT(300), detail: TEXT(4000) });
const TRAVELER = obj({
  account_id: ACCOUNT, owner_person_id: ID,
  profile: obj({ display_name: str({ minLength: 1, maxLength: 80 }), home_airport: AIRPORT, notes: nullable(TEXT(500)), generated: GENERATED }),
  follows: { type: 'array', items: obj({ airport: AIRPORT, added_at: TIME }) },
  trips: { type: 'array', items: TRIP },
  preferences: obj({ event_types: { type: 'array', items: { enum: ALERT_TYPES }, uniqueItems: true }, min_delay_min: { type: 'integer', minimum: 0, maximum: 600 }, email: { type: 'boolean' } }),
  alerts: { type: 'array', items: ALERT },
  counters: { type: 'object', additionalProperties: { type: 'integer', minimum: 0 } }
});
const NOTIFICATION = obj({ notification_id: ID, account_id: ACCOUNT, alert_id: ID, time: TIME, recipient_person_id: nullable(ID), title: str({ minLength: 1, maxLength: 200 }), body: str({ minLength: 1, maxLength: 20000 }),
  route_id: { enum: ['account-trip', 'airport'] }, object_id: ID, status: { enum: ['pending_delivery', 'delivered', 'delivery_failed', 'delivery_unknown'] },
  outcome: nullable(obj({ status: { enum: ['committed', 'rejected', 'unknown', 'halted'] }, code: nullable(str()), router_event_id: nullable(str()), recorded_at: TIME })) });
const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', title: 'National Airspace Monitor seed: traveler accounts of one instance pinned to the status dataset',
  ...obj({
    schema: { const: 'national-airspace-monitor.seed.v1' }, account_id: ACCOUNT, owner_person_id: ID,
    corpus: obj({ dataset_id: str(), sha256: str({ pattern: '^[0-9a-f]{64}$' }) }),
    travelers: { type: 'array', items: TRAVELER, minItems: 1 },
    overlay: obj({ events: { type: 'array', items: { type: 'object' } }, changes: { type: 'array', items: { type: 'object' } }, advisories: { type: 'array', items: { type: 'object' } } }),
    outbox: { type: 'array', items: NOTIFICATION },
    counters: { type: 'object', additionalProperties: { type: 'integer', minimum: 0 } }
  })
};

// ---- Events (proposal operations plus the delivery record). Implemented ones are listed in app.json event_types.
const eventSchema = (operation, payload) => obj({ event_id: ID, at: TIME, operation: { const: operation }, payload });
const EVENTS = E.PAYLOADS({ obj, str, ID, AIRPORT, TIME, TEXT, nullable });
assert.deepEqual(Object.keys(EVENTS), E.DECLARED);
const events = { $schema: 'https://json-schema.org/draft/2020-12/schema', anyOf: E.DECLARED.map(t => eventSchema(t, EVENTS[t])) };

const state = JSON.parse(fs.readFileSync(path.join(__dirname, 'state.template.json'), 'utf8'));
state.properties.package_version = { const: VERSION };
state.properties.app_id = { const: APP };
const allow = tools.map(t => t.name);
const policies = { scenario: { allow, constraints: {} }, sandbox: { allow, constraints: {} } };

// ---- Seeds (generated travelers)
const clock = require('../fixtures/clock.json');
const binding = { people: people(), accounts: people().map(p => ({ app_id: APP, account_id: 'nam-traveler-' + p.person_id.slice(7), owner_person_id: p.person_id })), objects: {} };
const corpus = C.corpus();
const firstDay = corpus.raw.coverage.days.find(d => d.real_advisories > 0).date;
const travelers = buildTravelers(corpus, { seedTime: clock.initial_time, firstDay });
const base = (list, active) => ({ schema: 'national-airspace-monitor.seed.v1', account_id: active.account_id, owner_person_id: active.owner_person_id,
  corpus: { dataset_id: corpus.dataset_id, sha256: corpus.sha256 }, travelers: list, overlay: { events: [], changes: [], advisories: [] }, outbox: [], counters: {} });
const full = base(travelers, travelers[0]);
const smokeTravelers = structuredClone(full.travelers.slice(0, 2)).map(t => ({ ...t, trips: t.trips.slice(5, 8), alerts: t.alerts.filter(a => !a.trip_id || t.trips.slice(5, 8).some(x => x.trip_id === a.trip_id)).slice(0, 5) }));
const smoke = base(smokeTravelers, smokeTravelers[0]);
for (const s of [full, smoke]) model.validateSeed({ app_id: APP, binding, virtual_now: clock.initial_time }, s);

const contributionFile = path.join(root, 'contribution/contribution.json');
const contribution = JSON.parse(fs.readFileSync(contributionFile, 'utf8'));
contribution.interfaces.find(i => i.interface_id === 'agent-mcp').operations = tools.map(t => ({ name: t.name, effect: t.read_only ? 'read' : 'write', caller: 'agent' }));
contribution.events.accepts = E.DECLARED.map(type => ({ type, schema_ref: 'schemas/events.schema.json', status: E.EVENT_TYPES.includes(type) ? 'implemented' : 'declared' }));
const datasetFile = path.join(root, 'contribution/dataset.json');
const dataset = JSON.parse(fs.readFileSync(datasetFile, 'utf8'));
dataset.expected_counts = { records: model.records(full).length, assets: 0 };

const impl = tools.filter(t => !NOT_IMPLEMENTED[t.name.slice(APP.length + 1)]);
const row = t => {
  const s = t.name.slice(APP.length + 1), todo = NOT_IMPLEMENTED[s], p = t.inputSchema.properties, req = t.inputSchema.required;
  const ins = Object.keys(p).filter(k => !['expected_version', 'request_id'].includes(k)).map(k => req.includes(k) ? k : k + '?').join(', ') || 'none';
  const desc = t.description.replace(/^NOT IMPLEMENTED in this version \(every call returns status not_implemented\): /, '').replace(/\|/g, '/');
  return `| \`${t.name}\` | \`nam.${s}\` | ${t.read_only ? 'read' : 'write'} | ${todo ? 'not_implemented' : 'implemented'} | ${ins} | ${desc} |`;
};
const functions = ['# National Airspace Monitor functions', '',
  `All functions are MCP tools on the Agent connection (\`service.cjs --role agent\`); the GUI calls the same tools. There is no other business API. ${impl.length} of the ${tools.length} declared tools are implemented in this build. The others stay in \`tools.json\` with a description that starts with \`NOT IMPLEMENTED\`; every call returns \`status: not_implemented\` without changing anything. This file is generated by \`scripts/build-contracts.cjs\`.`, '',
  '**Names.** The proposal names tools `nam.*`. The runtime requires every tool name to start with the App ID (`runtime/core/registry.cjs`), so each `nam.X` is registered as `national-airspace-monitor.X`. The mapping is one to one. Event types keep their `nam.*` names (no such rule applies to events).', '',
  '**Accounts.** Travelers are separate accounts in one instance. Account tools take an optional `account_id` and default to the seed\'s active account.', '',
  '**Writes** require `expected_version` and `request_id`. A stale version is refused with `stale_version`; repeating a request_id with the same arguments returns the first receipt with `duplicate: true`; reusing it with other arguments is `idempotency_conflict`. Business refusals change nothing.', '',
  "**Time.** Every read is evaluated at the run's virtual now (see `SPEC.md`). Records not yet issued are reported exactly like unknown IDs.", '',
  '| Tool | Proposal name | Effect | Status | Inputs (`?` optional) | What it does |', '| --- | --- | --- | --- | --- | --- |', ...tools.map(row), '',
  '## Events (`env.apply_event`, Infra only)', '', '| Event | Status |', '| --- | --- |',
  ...E.DECLARED.map(t => `| \`${t}\` | ${E.EVENT_TYPES.includes(t) ? 'implemented' : 'declared, returns not_implemented'} |`), '',
  'Payloads: `schemas/events.schema.json`.', ''].join('\n');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
manifest.event_types = E.EVENT_TYPES;
const outputs = {
  'app.json': manifest, 'tools.json': tools, 'schemas/seed.schema.json': seed, 'schemas/state.schema.json': state, 'schemas/events.schema.json': events,
  'fixtures/policies.json': policies, 'fixtures/binding.json': binding, 'fixtures/seed.json': full, 'fixtures/smoke.json': smoke,
  'contribution/contribution.json': contribution, 'contribution/dataset.json': dataset, 'FUNCTIONS.md': functions
};
const stale = [];
for (const [file, value] of Object.entries(outputs)) {
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n', fullPath = path.join(root, file);
  if (process.argv.includes('--check')) { if (!fs.existsSync(fullPath) || fs.readFileSync(fullPath, 'utf8') !== text) stale.push(file); }
  else { fs.mkdirSync(path.dirname(fullPath), { recursive: true }); fs.writeFileSync(fullPath, text); }
}
if (stale.length) { console.error('Out of date: ' + stale.join(', ')); process.exit(1); }
console.log(process.argv.includes('--check') ? 'Contracts are up to date.' : 'Wrote ' + Object.keys(outputs).join(', '));
