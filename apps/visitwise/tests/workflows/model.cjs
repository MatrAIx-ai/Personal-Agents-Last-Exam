'use strict';
// Seed validation, record hooks, package contracts, package data, read-only invariance and diagnostics.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../../plugin.cjs');
const common = require('../../src/common.cjs');
const packageData = require('../../src/data.cjs');
const {compile} = require('../schema-validator.cjs');
const {fixture, clock, T, MIA, INTAKE, refuses, openSlot, holdAndBook} = require('./util.cjs');

const root = path.resolve(__dirname, '..', '..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const seed = () => structuredClone(require('../../fixtures/minimal.json'));
const binding = require('../../fixtures/binding.json');
const ctx = {app_id: 'visitwise', role: 'agent', virtual_now: clock, binding};
const seedValid = compile(read('schemas/seed.schema.json'), path.join(root, 'schemas'));

test('model: the minimal fixture matches the schema and the business rules; record hooks', () => {
  const d = seed();
  assert.ok(seedValid(d));
  plugin.validateSeed(ctx, d);
  const records = plugin.records(d), objects = plugin.objects(d);
  assert.equal(records.length, 63);
  assert.equal(new Set(records.map(r => r.id)).size, records.length, 'record ids are unique across kinds');
  assert.deepEqual(objects, records.map(r => r.id), 'one object per record (Core imports record-only loads by this count)');
  assert.deepEqual(plugin.references(d), []);
  assert.equal(d.virtual_now, clock);
  assert.equal(read('fixtures/clock.json').initial_time, '2026-12-19T09:00:00-08:00');
});

test('model: invalid seeds are refused with invalid_seed', () => {
  const cases = [
    ['unbound account', d => { d.account_id = 'unbound-account'; }, /binding/],
    ['id used twice', d => { d.reviews[1].id = d.reviews[0].id; }, /used twice/],
    ['coverage id equal to a record id', d => { d.household.patients[0].coverages[0].id = 'prv-001'; }, /used twice/],
    ['home zip outside the metro', d => { d.metro.home_zip = '90210'; }, /home_zip/],
    ['plan of an unknown carrier', d => { d.plans[0].carrier_id = 'nobody'; }, /unknown carrier/],
    ['unknown specialty', d => { d.providers[0].specialty_ids.push('astrology'); }, /unknown specialty/],
    ['primary specialty not listed', d => { d.providers[0].primary_specialty_id = 'dermatologists'; }, /primary specialty/],
    ['reason for another specialty', d => { d.providers[0].visit_reason_ids.push('skin-check'); }, /not for its specialties/],
    ['accepting_new out of order', d => { d.providers[1].accepting_new.reverse(); }, /ascend/],
    ['plan span reversed', d => { d.providers[0].accepted_plans[0].to = '2024-02-01'; }, /ends before/],
    ['review summary averages without count', d => { d.providers[5].review_summary.overall = 4.5; }, /review_summary/],
    ['template at another practice location', d => { d.templates[0].location_id = 'loc-001'; }, /provider at that location/],
    ['video template for an in-person provider', d => { d.templates.find(t => t.provider_id === 'prv-002').visit_type = 'video'; }, /does not offer/],
    ['review before its visit month', d => { d.reviews[0].visit_month = '2027-01'; }, /before its visit month/],
    ['two account holders', d => { d.household.patients[1].relationship = 'self'; }, /account holder/],
    ['person outside the binding', d => { d.household.patients[3].person_id = 'person-other'; }, /person_id/],
    ['overlapping plans on file', d => { d.household.patients[2].coverages[1].from = '2025-07-02'; }, /overlapping/],
    ['appointment slot id disagrees with its start', d => { d.appointments[2].start = '2026-12-19T11:20:00-08:00'; }, /slot_id must be/],
    ['appointment with a plan not on file', d => { d.appointments[2].coverage = {coverage_id: 'cov-004'}; }, /not on the patient/],
    ['unknown pinned policy version', d => { d.appointments[2].policy_version = 9; }, /policy version/],
    ['notice to someone outside the binding', d => { d.notices[0].recipient_person_id = 'person-other'; }, /recipient/],
    ['counter below an existing id', d => { d.counters = {appointment: 2}; }, /counters\.appointment/],
    ['two overrides for one slot', d => {
      const o = {slot_id: 'slot:prv-001:loc-003:in_person:20261220T0900', state: 'closed', provider_id: 'prv-001', location_id: 'loc-003',
        visit_type: 'in_person', start: '2026-12-20T09:00:00-08:00', end: '2026-12-20T09:30:00-08:00', reason: 'taken', event_id: 'e1', at: clock};
      d.slot_overrides = [o, {...o, event_id: 'e2'}];
    }, /two overrides/],
    ['hold that expires before it was created', d => {
      d.holds = [{id: 'hold-0001', slot_id: 'slot:prv-001:loc-003:in_person:20261220T0900', provider_id: 'prv-001', location_id: 'loc-003',
        visit_type: 'in_person', start: '2026-12-20T09:00:00-08:00', end: '2026-12-20T09:30:00-08:00', patient_id: null,
        created_at: clock, expires_at: clock}];
    }, /expires before/],
    ...[['hold both released and booked', {released_at: clock, appointment_id: 'appt-0004'}, /both released and booked/],
      ['hold released before it was created', {released_at: '2026-12-19T08:59:00-08:00'}, /released before/],
      ['hold booked as an unknown appointment', {appointment_id: 'appt-0999'}, /unknown appointment or one on another slot/],
      ['hold booked as an appointment on another slot', {appointment_id: 'appt-0004'}, /unknown appointment or one on another slot/]
    ].map(([label, extra, message]) => [label, d => {
      d.holds = [{id: 'hold-0001', slot_id: 'slot:prv-001:loc-003:in_person:20261220T0900', provider_id: 'prv-001', location_id: 'loc-003',
        visit_type: 'in_person', start: '2026-12-20T09:00:00-08:00', end: '2026-12-20T09:30:00-08:00', patient_id: null,
        created_at: clock, expires_at: '2026-12-19T09:10:00-08:00', ...extra}];
    }, message])
  ];
  for (const [label, change, message] of cases) {
    const d = seed();
    change(d);
    assert.throws(() => { if (!seedValid(d)) { const e = new Error('schema'); e.code = 'invalid_seed'; throw e; } plugin.validateSeed(ctx, d); },
      e => e.code === 'invalid_seed' && (e.message === 'schema' || message.test(e.message)), label);
  }
  // The holder must exist in the binding even when the account does.
  assert.throws(() => plugin.validateSeed({...ctx, binding: {...binding, people: binding.people.slice(1)}}, seed()), e => e.code === 'invalid_seed');
  // Shapes the schema refuses.
  for (const change of [d => { d.metro.time_zone = 'America/New_York'; }, d => { d.extra = 1; }, d => { d.templates[0].slot_minutes = 25; },
    d => { d.practices[0].phone = '310-555-1234'; }, d => { d.schema = 'visitwise.seed.v3'; }, d => { d.providers[0].photo = {src: 'https://x/y.webp',
      width: 160, height: 160, bytes: 3000, sha256: 'a'.repeat(64)}; }, d => { d.reviews[0].ratings.overall = null; }]) {
    const d = seed();
    change(d);
    assert.equal(seedValid(d), false);
  }
});

test('contracts: generated files, policies, events, constants and the Mail dependency agree', () => {
  const generated = require('../../tools/build-tools.cjs');
  for (const [file, value] of Object.entries(generated.files)) {
    assert.equal(fs.readFileSync(path.join(root, file), 'utf8'), JSON.stringify(value, null, 2) + '\n', file + ' is generated (node tools/build-tools.cjs)');
  }
  const tools = read('tools.json'), names = tools.map(t => t.name);
  assert.equal(names.length, 19);
  assert.equal(new Set(names).size, names.length);
  for (const t of tools) {
    assert.ok(t.name.startsWith('visitwise.'));
    assert.equal(t.inputSchema.additionalProperties, false, t.name);
    if (!t.read_only) assert.deepEqual(['request_id', 'expected_version'].filter(k => t.inputSchema.required.includes(k)), ['request_id', 'expected_version'], t.name);
    for (const k of ['status', 'app_id', 'version']) assert.ok(t.outputSchema.properties[k], t.name + ' output allows ' + k);
  }
  assert.deepEqual(Object.keys(require('../../src/operations.cjs').READS).length + Object.keys(require('../../src/operations.cjs').WRITES).length, 19);
  const policies = read('fixtures/policies.json');
  for (const profile of ['scenario', 'sandbox']) {
    assert.deepEqual([...policies[profile].allow].sort(), [...names].sort(), profile + ' allows every tool');
    assert.deepEqual(policies[profile].constraints, {});
  }
  const app = read('app.json'), events = read('schemas/events.schema.json');
  assert.deepEqual(app.event_types, events.oneOf.map(e => e.properties.operation.const));
  assert.deepEqual(Object.keys(require('../../src/events.cjs').HANDLERS), app.event_types);
  assert.deepEqual(app.dependencies, [{app_id: 'mail', version: '1.3.0'}]);
  assert.equal(common.HOLD_TTL_MINUTES, 10);
  assert.equal(generated.HOLD_TTL_MINUTES, common.HOLD_TTL_MINUTES);
  const holdOut = tools.find(t => t.name === 'visitwise.slots.hold').outputSchema.properties.hold.properties.hold_ttl_minutes;
  assert.equal(holdOut.const, 10);
  const contribution = read('contribution/contribution.json');
  assert.deepEqual(contribution.dependencies.required_apps, ['mail']);
  const agent = contribution.interfaces.find(i => i.audience.length === 1 && i.audience[0] === 'agent');
  assert.deepEqual(agent.operations.map(o => o.name), names);
  const publish = contribution.messaging.publishes[0];
  const wire = read(publish.schema_ref.startsWith('schemas/') ? publish.schema_ref : 'schemas/router-message.schema.json');
  assert.equal(publish.schema_id, wire.$id);
  assert.equal(publish.event_type, wire.properties.type.const);
  assert.equal(publish.payload_schema_id, wire.properties.dataschema.const);
  assert.deepEqual(contribution.events.accepts.map(e => e.type || e.event_type || e.operation || e.name).sort(), [...app.event_types].sort());
  assert.deepEqual(read('tests/cases.json').read.name.startsWith('visitwise.'), true);
});

test('package data: specialties, visit reasons and ZIP centroids used by the fixture exist', () => {
  const data = packageData.get(), d = seed();
  assert.ok(data.specialties.length >= 20);
  for (const r of data.reasons) for (const s of r.specialty_ids) assert.ok(data.specialty.has(s), r.id + ' -> ' + s);
  for (const p of d.providers) for (const id of p.visit_reason_ids) assert.ok(data.reason.has(id), id);
  for (const z of d.metro.zips) assert.ok(data.zcta.has(z.zip), 'ZCTA ' + z.zip);
  for (const l of d.locations) assert.ok(data.zcta.has(l.zip), 'ZCTA ' + l.zip);
  assert.equal(data.zcta.has('10001'), false, 'only Los Angeles County');
});

// Representative arguments for every read tool.
const READS = [
  ['search', {}], ['search', {specialty_id: 'pediatricians', patient_id: MIA, sort: 'distance'}], ['search', {query: 'derm', radius_miles: 50}],
  ['providers.get', {provider_id: 'prv-003', patient_id: MIA}], ['providers.availability', {provider_id: 'prv-004'}],
  ['practices.get', {practice_id: 'prac-002'}], ['plans.list', {}], ['household.get', {}], ['appointments.list', {when: 'all'}],
  ['appointments.get', {appointment_id: 'appt-0004'}], ['reviews.list', {provider_id: 'prv-001', sort: 'lowest'}], ['notices.list', {}],
  ['notices.outbound', {notice_id: 'ntc-0001'}], ['specialties.list', {}], ['specialties.get', {specialty_id: 'family-physicians'}],
  ['holds.get', {hold_id: 'hold-0001'}]
];
const deepFreeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const v of Object.values(o)) deepFreeze(v); } return o; };

test('read-only invariance: every read tool leaves the data byte-identical, even with a live hold', () => {
  const f = fixture();
  f.call(T('slots.hold'), {slot_id: openSlot(f, 'prv-003', '2026-12-21').slot_id, patient_id: MIA});
  const covered = new Set(READS.map(([name]) => name));
  for (const t of require('../../tools.json').filter(t => t.read_only)) assert.ok(covered.has(t.name.slice(10)), 'covered: ' + t.name);
  for (const [name, args] of READS) {
    const before = JSON.stringify(f.data);
    f.call(T(name), args);   // the harness also asserts invariance
    // On deep-frozen data any attempted write throws in strict mode.
    const frozen = deepFreeze(f.data);
    plugin.handleTool(f.ctx, frozen, T(name), structuredClone(args));
    assert.equal(JSON.stringify(f.data), before, name);
  }
  assert.throws(() => plugin.handleTool(f.ctx, f.data, 'visitwise.nothing', {}), e => e.code === 'unknown_tool');
  assert.throws(() => plugin.handleTool(f.ctx, f.data, 'other.search', {}), e => e.code === 'unknown_tool');
  assert.throws(() => plugin.handleTool(f.ctx, f.data, 'visitwise.toString', {}), e => e.code === 'unknown_tool');
});

test('diagnostics: ctx.log receives ids and counters only, and never changes a result', () => {
  const f = fixture();
  holdAndBook(f, openSlot(f, 'prv-003', '2026-12-21').slot_id, {patient_id: MIA, visit_reason_id: 'child-rash',
    intake_answers: {...INTAKE.cfmChild, 'q-cfm-meds': 'Inhaler'}});
  f.call(T('search'), {specialty_id: 'pediatricians', patient_id: MIA});
  f.call(T('saved.add'), {provider_id: 'prv-003'});
  const logs = f.logs;
  assert.ok(logs.length >= 4);
  const id = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/;
  for (const {step, details} of logs) {
    assert.match(step, /^visitwise\.[a-z.]+$/);
    for (const [k, v] of Object.entries(details)) assert.ok(typeof v === 'number' || typeof v === 'boolean' || v === null || id.test(v), step + '.' + k);
  }
  const text = JSON.stringify(logs);
  for (const word of ['Mia', 'Lin', 'Tsao', 'rash', 'Inhaler', 'Bluegate', 'Visit booked']) assert.ok(!text.includes(word), 'no ' + word + ' in diagnostics');
  // A throwing logger is ignored, and results are the same without one.
  const quiet = fixture({logging: false}), loud = fixture();
  quiet.ctx.log = () => { throw new Error('logger down'); };
  assert.deepEqual(quiet.call(T('search'), {}), loud.call(T('search'), {}));
});
