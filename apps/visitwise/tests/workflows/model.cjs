'use strict';
// Seed validation, record hooks, package contracts, package data and catalog, read-only invariance and diagnostics.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../../plugin.cjs');
const common = require('../../src/common.cjs');
const packageData = require('../../src/data.cjs');
const {compile} = require('../schema-validator.cjs');
const {fixture, household, catalogFiles, catalogWith, TEST_CATALOG, clock, T, MIA, INTAKE, refuses, openSlot, holdAndBook} = require('./util.cjs');
const {checkCatalog, checkFiles} = require('../catalog-check.cjs');

const root = path.resolve(__dirname, '..', '..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const seed = household;
// Seeds are checked against the catalog in use: the invented one here, the package's in the tests that say so.
const validate = (d, context = ctx, catalog = TEST_CATALOG) => { packageData.useCatalog(catalog); plugin.validateSeed(context, d); };
const binding = require('../../fixtures/binding.json');
const ctx = {app_id: 'visitwise', role: 'agent', virtual_now: clock, binding};
const seedValid = compile(read('schemas/seed.schema.json'), path.join(root, 'schemas'));

test('model: the minimal fixture matches the schema and the business rules on the package catalog; record hooks', () => {
  const d = read('fixtures/minimal.json');
  assert.ok(seedValid(d));
  validate(d, ctx, null);
  const records = plugin.records(d), objects = plugin.objects(d);
  assert.equal(records.length, 63);
  for (const k of ['appointments', 'fees', 'notices', 'reviews', 'saved']) for (const r of d[k]) assert.ok(objects.includes(r.id), r.id);
  assert.ok(!JSON.stringify(Object.keys(d)).match(/providers|practices|templates|carriers/), 'no catalog in a seed');
  const bodies = records.map(({id, ...rest}) => JSON.stringify(rest));
  assert.equal(new Set(bodies).size, bodies.length, 'no two records with the same content (Core\'s duplicate check)');
  assert.equal(new Set(records.map(r => r.id)).size, records.length, 'record ids are unique across kinds');
  assert.deepEqual(objects, records.map(r => r.id), 'one object per record (Core imports record-only loads by this count)');
  assert.deepEqual(plugin.references(d), []);
  assert.equal(d.virtual_now, clock);
  assert.equal(read('fixtures/clock.json').initial_time, '2026-12-19T09:00:00-08:00');
});

test('model: a standard run starts from the delivered default account, which is valid and as large as the dataset file says', () => {
  const file = read('app.json').fixtures.seed, d = read(file), event = read('examples/scenario.json');
  assert.equal(file, 'seeds/default.json');
  assert.ok(seedValid(d));
  validate(d, ctx, null);
  assert.equal(plugin.records(d).length, read('contribution/dataset.json').expected_counts.records);
  assert.equal(d.virtual_now, clock);
  // The one event the public verifier applies is about a visit this account still has ahead of it.
  assert.equal(d.appointments.find(a => a.id === event.payload.appointment_id).status, 'booked');
});

test('model: invalid seeds are refused with invalid_seed', () => {
  const cases = [
    ['unbound account', d => { d.account_id = 'unbound-account'; }, /binding/],
    ['id used twice', d => { d.notices[1].id = d.notices[0].id; }, /used twice/],
    ['coverage id equal to a record id', d => { d.household.patients[0].coverages[0].id = 'appt-0001'; }, /used twice/],
    ['home city not in the catalog', d => { d.home_metro = 'atlantis'; }, /not a city/],
    ['home zip outside the home city', d => { d.home_zip = '10003'; }, /home_zip 10003 is not a ZIP code of Los Angeles/],
    ['home zip outside every city', d => { d.home_zip = '99999'; }, /home_zip/],
    ['saved clinician not in the catalog', d => { d.saved[0].provider_id = 'prv-999'; }, /not in the catalog/],
    ['clinician saved twice', d => { d.saved[1].provider_id = d.saved[0].provider_id; }, /saved twice/],
    ['registered account without an email', d => { d.account.email = null; }, /email/],
    ['account not registered but with records', d => { d.account.registered = false; }, /not registered/],
    ['visit at an office of another practice', d => { d.appointments[2].location_id = 'loc-003'; }, /needs an office/],
    ['visit spelled in another zone', d => { d.appointments[2].start = '2026-12-19T19:00:00Z'; }, /local time \(America\/Los_Angeles\)/],
    ['visit completed in the future', d => { d.appointments[3].status = 'completed'; }, /before it starts/],
    ['rescheduled visit without a replacement', d => { d.appointments[3].status = 'rescheduled'; }, /without a replacement/],
    ['replacement that is not named back', d => { d.appointments[3].replaces = 'appt-0003'; }, /replaced_by/],
    ['fee on a completed visit', d => { d.fees[0].appointment_id = 'appt-0001'; }, /does not fit/],
    ['account notice about a visit', d => { d.notices[0].kind = 'password_reset'; }, /has no appointment/],
    ['visit notice without a visit', d => { d.notices[0].appointment_id = null; }, /needs an appointment/],
    ['review of a visit that was not completed', d => { d.reviews.push({id: 'rvw-0001', appointment_id: 'appt-0004', provider_id: 'prv-003', patient_id: 'pat-003', ratings: {overall: 5, bedside: 5, wait: 5}, text: '', submitted_at: clock}); }, /completed visit/],
    ['change of an unknown kind of field', d => { d.provider_changes = [{id: 'chg-0001', kind: 'new_patients', provider_id: 'prv-001', plan_id: 'cobaltcare-ppo-silver', accepting: true, effective_from: '2026-12-20', event_id: 'e', at: clock}]; }, /does not fit its kind/],
    ['two account holders', d => { d.household.patients[1].relationship = 'self'; }, /account holder/],
    ['person outside the binding', d => { d.household.patients[3].person_id = 'person-other'; }, /person_id/],
    ['overlapping plans of one kind on file', d => { d.household.patients[2].coverages[1].from = '2025-07-02'; }, /overlapping/],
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
    assert.throws(() => { if (!seedValid(d)) { const e = new Error('schema'); e.code = 'invalid_seed'; throw e; } validate(d); },
      e => e.code === 'invalid_seed' && (e.message === 'schema' || message.test(e.message)), label);
  }
  // The holder must exist in the binding even when the account does.
  assert.throws(() => validate(seed(), {...ctx, binding: {...binding, people: binding.people.slice(1)}}), e => e.code === 'invalid_seed');
  validate(seed());
  // Shapes the schema refuses.
  for (const change of [d => { d.extra = 1; }, d => { d.providers = []; }, d => { d.schema = 'visitwise.seed.v2'; }, d => { d.account.phone = '310-555-1234'; },
    d => { d.account.password = 'hunter2'; }, d => { d.appointments[0].history = []; }, d => { d.fees[0].amount_cents = 0; }]) {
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
  assert.equal(names.length, 54);
  assert.equal(new Set(names).size, names.length);
  for (const t of tools) {
    assert.ok(t.name.startsWith('visitwise.'));
    assert.equal(t.inputSchema.additionalProperties, false, t.name);
    if (!t.read_only) assert.deepEqual(['request_id', 'expected_version'].filter(k => t.inputSchema.required.includes(k)), ['request_id', 'expected_version'], t.name);
    for (const k of ['status', 'app_id', 'version']) assert.ok(t.outputSchema.properties[k], t.name + ' output allows ' + k);
  }
  assert.deepEqual(Object.keys(require('../../src/operations.cjs').READS).length + Object.keys(require('../../src/operations.cjs').WRITES).length, 54);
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
  // Every page a notice can link to is one the GUI declares.
  const routes = read('contribution/gui.json').routes.map(r => r.route_id), linked = [...fs.readFileSync(path.join(root, 'src', 'notices.cjs'), 'utf8').matchAll(/'(vw-[a-z-]+)'/g)].map(m => m[1]);
  assert.ok(linked.length >= 2 && linked.every(r => routes.includes(r)), linked.join(' '));
  // Both calls of tests/cases.json work on the package as shipped.
  const cases = read('tests/cases.json'), shipped = fixture({packaged: true});
  for (const c of [cases.read, cases.write]) assert.ok(names.includes(c.name), c.name);
  assert.ok(shipped.call(cases.read.name, cases.read.args).total > 0);
  assert.ok(shipped.call(cases.write.name, cases.write.args).saved_provider_ids.includes(cases.write.args.provider_id));
});

test('package data: the catalog matches its schemas, every id and reference, and its ZIP codes; a search finds times in every city', () => {
  packageData.useCatalog(null);
  const data = packageData.get();
  for (const r of data.reasons) for (const s of r.specialty_ids) assert.ok(data.specialty.has(s), r.id + ' -> ' + s);
  const counts = checkCatalog(packageData.CATALOG_DIR);
  assert.ok(counts.metros >= 2 && counts.providers > 1000, JSON.stringify(counts));
  const f = fixture({packaged: true, logging: false, validateEachCall: false});
  for (const m of data.store.metros.values()) {
    assert.equal(data.zcta.get(m.home_zip)?.metro_id, m.id, m.id + ' opens on a ZIP code of its own');
    const out = f.call(T('search'), {metro: m.id, date_from: '2026-12-21', date_to: '2027-01-03'});
    assert.ok(out.total > 50, m.id + ' lists ' + out.total);
    for (const r of out.results) assert.deepEqual([r.location.metro_id, r.location.tz, r.provider.metro_id], [m.id, m.tz, m.id]);
  }
});

test('catalog: a file with an id of another city, a broken reference or two hospitals that share an id is refused', () => {
  const bad = (change, message) => {
    const {index, ...metros} = catalogFiles();
    change({index, ...metros});
    assert.throws(() => checkFiles({index, metros}), message);
  };
  bad(c => { c.la.providers[0].specialty_ids.push('astrology'); }, /unknown specialty/);
  bad(c => { c.la.providers[0].primary_specialty_id = 'dermatologists'; }, /primary specialty/);
  bad(c => { c.la.providers[0].visit_reason_ids.push('skin-check'); }, /not for its specialties/);
  bad(c => { c.la.providers[1].accepting_new.reverse(); }, /ascend/);
  bad(c => { c.la.providers[0].accepted_plans[0].to = '2024-02-01'; }, /ends before/);
  bad(c => { c.la.providers[0].review_summary.overall = null; }, /review_summary/);
  bad(c => { c.la.templates[0].location_id = 'loc-001'; }, /provider at that office/);
  bad(c => { c.la.templates.find(t => t.provider_id === 'prv-002').visit_type = 'video'; }, /does not offer/);
  bad(c => { c.nyc.locations[0].tz = 'America/Chicago'; }, /another zone/);
  bad(c => { c.index.plans[0].carrier_id = 'nobody'; }, /unknown carrier/);
  bad(c => { c.nyc.providers[0].review_summary = {count: 3, overall: 9, bedside: null, wait: null}; }, /does not match its schema/);
  // The App itself refuses to load what would mix two records up, also when the second one is in another city's file.
  const loads = (change, message) => {
    packageData.useCatalog(catalogWith(change));
    const {store} = packageData.get();
    assert.throws(() => { for (const id of store.metros.keys()) store.part(id); }, e => e.code === 'invalid_configuration' && message.test(e.message));
  };
  bad(c => { c.la.locations[1].city = c.la.locations[0].city; c.la.locations[1].state = 'FL'; }, /puts .+ in FL, other offices in CA/);
  const clash = [c => { c.la.providers[3].hospital_affiliations = ['St. Mary Medical Center']; c.phoenix.providers[0].hospital_affiliations = ['St Mary Medical Center']; }, /share[s]? the id/];
  bad(...clash);
  loads(clash[0], /Two hospitals in the package catalog share the id hosp-st-mary-medical-center: "St\. Mary Medical Center" and "St Mary Medical Center"/);
  loads(c => { c.phoenix.practices[0].id = 'prac-001'; for (const x of [...c.phoenix.providers, ...c.phoenix.locations]) x.practice_id = 'prac-001'; }, /practice prac-001 is in two files/);
  // The city in a name keeps two hospitals apart; the same name in two cities is one hospital.
  packageData.useCatalog(TEST_CATALOG);
  const {hospitalId} = require('../../src/store.cjs');
  assert.deepEqual(['St. Example Medical Center (Long Beach)', 'St. Example Medical Center (Harlem)'].map(hospitalId), ['hosp-st-example-medical-center-long-beach', 'hosp-st-example-medical-center-harlem']);
  assert.notEqual(hospitalId('A'.repeat(120) + ' one'), hospitalId('A'.repeat(120) + ' two'), 'a long name keeps a digest of all of it');
});

// Representative arguments for every read tool.
const READS = [
  ['search', {}], ['search', {specialty_id: 'pediatricians', patient_id: MIA, sort: 'distance'}], ['search', {query: 'derm', radius_miles: 50}],
  ['providers.get', {provider_id: 'prv-003', patient_id: MIA}], ['providers.availability', {provider_id: 'prv-004'}],
  ['search', {metro: 'nyc', include_later: true}], ['search.suggest', {query: 'cedar'}], ['providers.list', {letter: 'T'}], ['practices.list', {metro: 'chicago'}], ['hospitals.list', {}],
  ['hospitals.get', {hospital_id: 'hosp-harbor-test-hospital'}], ['insurers.list', {}], ['insurers.get', {carrier_id: 'sunmesa', metro: 'la'}], ['visit_reasons.list', {kind: 'procedure'}],
  ['visit_reasons.get', {visit_reason_id: 'sick-visit'}], ['locations.list', {}], ['locations.get', {metro: 'nyc'}], ['care_team.get', {patient_id: MIA}], ['insurance.cards', {}], ['account.get', {}],
  ['appointments.export_ics', {}], ['fees.list', {}], ['reviews.mine', {}],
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
  const catalog = () => JSON.stringify(['la', 'nyc', 'chicago', 'phoenix'].map(id => [...packageData.get().store.part(id).providers.values()]));
  packageData.useCatalog(TEST_CATALOG);
  const published = catalog();
  for (const [name, args] of READS) {
    const before = JSON.stringify(f.data);
    f.call(T(name), args);   // the harness also asserts invariance
    // On deep-frozen data any attempted write throws in strict mode.
    const frozen = deepFreeze(f.data);
    plugin.handleTool(f.ctx, frozen, T(name), structuredClone(args));
    assert.equal(JSON.stringify(f.data), before, name);
  }
  assert.equal(catalog(), published, 'the shared catalog records are unchanged too');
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
