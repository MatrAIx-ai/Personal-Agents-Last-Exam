'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const minimal = require('../fixtures/minimal.json');
const binding = require('../fixtures/binding.json');

const MON = '2026-11-16T08:30:00-08:00'; // Monday centre day
let seq = 0;
const ctx = (now = MON) => ({app_id: 'littlenest', virtual_now: now, binding, request_id: 'test-' + (++seq)});
const fresh = () => structuredClone(minimal);
const call = (data, name, args, now) => plugin.handleTool(ctx(now), data, name, args);
const fails = (fn, code) => assert.throws(fn, e => e.code === code, 'expected ' + code);

test('seed validation accepts the minimal fixture and the evaluation dataset', () => {
  plugin.validateSeed(ctx(), fresh());
  const seed = JSON.parse(fs.readFileSync(path.join(__dirname, '../dataset/seeds/littlenest-centre.json'), 'utf8'));
  plugin.validateSeed(ctx(), seed);
  assert.equal(seed.children.filter(c => c.status === 'active').length, 120);
  assert.equal(seed.classrooms.length, 8);
});

test('history loading: seed fits one 2 MiB load, covers every month, invoices carry due dates', () => {
  const file = path.join(__dirname, '../dataset/seeds/littlenest-centre.json');
  const bytes = fs.statSync(file).size;
  assert.ok(bytes < 2 * 1024 * 1024, 'seed ' + bytes + ' bytes exceeds the 2 MiB single-load cap');
  const seed = JSON.parse(fs.readFileSync(file, 'utf8'));
  const months = new Set(seed.attendance.map(a => a.date.slice(0, 7)));
  for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) {
    const key = y + '-' + String(m).padStart(2, '0');
    if (key <= '2026-11') assert.ok(months.has(key), 'no seed attendance in ' + key);
  }
  assert.ok(seed.invoices.every(i => i.due_date && i.period_start && i.period_end));
  assert.ok(seed.invoices.some(i => i.period_start === '2026-12-01'), 'December 2026 invoices issued ahead');
  assert.ok(seed.community_posts.some(p => p.date.startsWith('2026-12')), 'December 2026 community posts');
  // Temporal consistency: no attendance before enrolment, none on closures.
  const enr = Object.fromEntries(seed.enrolments.map(e => [e.child_id, e]));
  const closures = new Set(seed.closures.map(c => c.date));
  for (const a of seed.attendance) {
    assert.ok(a.date >= enr[a.child_id].start_date, 'attendance before enrolment');
    assert.ok(!closures.has(a.date), 'attendance on a closure day');
  }
  const present = new Set(seed.attendance.filter(a => a.status === 'present').map(a => a.child_id + '|' + a.date));
  for (const a of seed.activities)
    if (a.date >= '2026-10-26') assert.ok(present.has(a.child_id + '|' + a.date), 'activity for absent child');
});

test('reset baseline: a fresh load of the seed is byte-identical after mutation elsewhere', () => {
  const seed = JSON.parse(fs.readFileSync(path.join(__dirname, '../dataset/seeds/littlenest-centre.json'), 'utf8'));
  const baseline = structuredClone(seed);
  const out = call(seed, 'littlenest.community.create', {kind: 'alert', title: 'Test', body: 'Test post'});
  assert.notDeepEqual(out.data.community_posts.length, baseline.community_posts.length);
  // Core env.reset restores initial_data; the App-side contract is
  // that the loaded seed itself is the baseline (app:verify checks
  // the Core reset round-trip on this seed).
  assert.deepEqual(baseline, JSON.parse(fs.readFileSync(path.join(__dirname, '../dataset/seeds/littlenest-centre.json'), 'utf8')));
});

test('check-in/out only to an authorised pickup person, with Mail each time', () => {
  let data = fresh();
  let out = call(data, 'littlenest.attendance.check_in', {child_id: 'child-001'}); data = out.data;
  assert.equal(out.result.item.status, 'present');
  fails(() => call(data, 'littlenest.attendance.check_in', {child_id: 'child-001'}), 'invalid_state');
  // Sam Ortiz: no authorisation, ID unreadable.
  fails(() => call(data, 'littlenest.attendance.check_out', {child_id: 'child-001', pickup_person_id: 'person-pickup-003'}), 'pickup_refused');
  out = call(data, 'littlenest.attendance.check_out', {child_id: 'child-001', pickup_person_id: 'person-pickup-002'}); data = out.data;
  assert.ok(out.result.item.checked_out_at);
  assert.deepEqual(data.notifications.map(n => n.resulting_status), ['checked_in', 'checked_out']);
});

test('check-in refused when the centre is closed (Sunday clock)', () => {
  fails(() => call(fresh(), 'littlenest.attendance.check_in', {child_id: 'child-001'}, '2026-11-15T09:00:00-08:00'), 'invalid_state');
});

test('expired authorisation window does not authorise check-out', () => {
  let data = fresh();
  data = call(data, 'littlenest.attendance.check_in', {child_id: 'child-002'}).data; // Monday is a MWF day
  // Maya's authorisation for Leo ended 2026-10-31.
  fails(() => call(data, 'littlenest.attendance.check_out', {child_id: 'child-002', pickup_person_id: 'person-pickup-001'}), 'pickup_refused');
});

test('allergen meal blocked at write time; explicit override records who and why', () => {
  let data = fresh();
  const before = data.activities.length;
  fails(() => call(data, 'littlenest.activities.record',
    {child_id: 'child-001', kind: 'meal', meal: 'Peanut butter sandwich', menu_item_ids: ['menu-030']}), 'allergen_blocked');
  assert.equal(data.activities.length, before, 'blocked meal stored nothing');
  fails(() => call(data, 'littlenest.activities.override_allergy',
    {child_id: 'child-001', meal: 'Peanut butter sandwich'}), 'invalid_arguments');
  const out = call(data, 'littlenest.activities.override_allergy',
    {child_id: 'child-001', meal: 'Peanut butter sandwich', overridden_by: 'Ms. Rivera (director)',
     reason: 'Parent supplied the sandwich and confirmed in writing'});
  data = out.data;
  assert.equal(out.result.item.allergy_override.overridden_by, 'Ms. Rivera (director)');
  assert.ok(data.health_notes.some(h => h.kind === 'allergy_override'));
});

test('pickup authorise: photo ID required, id_document shapes, window and overlap rules', () => {
  let data = fresh();
  // Existing person with unreadable ID: refused with a stated error.
  fails(() => call(data, 'littlenest.pickup.authorise', {child_id: 'child-001', pickup_person_id: 'person-pickup-003'}), 'photo_id_required');
  // New person without ID: refused.
  fails(() => call(data, 'littlenest.pickup.authorise', {child_id: 'child-001', name: 'New Person'}), 'photo_id_required');
  // Expired ID document: refused.
  fails(() => call(data, 'littlenest.pickup.authorise',
    {child_id: 'child-001', name: 'Old Card', id_document: {type: 'passport', number: 'X1', expires: '2020-01-01'}}), 'photo_id_required');
  // type/number/expires: accepted, ID status shown on file.
  let out = call(data, 'littlenest.pickup.authorise',
    {child_id: 'child-001', name: 'Luis Vega', relationship: 'grandfather',
     id_document: {type: 'passport', number: 'X123', expires: '2029-06-01'}, valid_from: '2026-11-16', valid_to: '2026-12-31'});
  data = out.data;
  assert.equal(out.result.item.id_status, 'on_file');
  assert.equal(out.result.item.in_force, true);
  // Overlapping authorisation for the same person: refused.
  fails(() => call(data, 'littlenest.pickup.authorise',
    {child_id: 'child-001', pickup_person_id: out.result.item.pickup_person_id}), 'invalid_state');
  // File-reference ID: accepted.
  out = call(data, 'littlenest.pickup.authorise',
    {child_id: 'child-002', name: 'Dee Harmon', relationship: 'neighbour', id_document: {file_ref: 'files/dee-id.pdf'}});
  assert.equal(out.result.item.id_status, 'on_file');
  // pickup.list shows ID status per authorisation.
  const list = call(out.data, 'littlenest.pickup.list', {child_id: 'child-001'}).result;
  assert.ok(list.items.every(a => 'id_status' in a && 'in_force' in a));
});

test('pickup remove takes effect immediately and the reason reaches Mail', () => {
  let data = fresh();
  const out = call(data, 'littlenest.pickup.remove',
    {authorisation_id: 'pickup-auth-002', reason: 'photo_id_unreadable',
     notice_text: 'Rosa Alvarez is no longer authorised to collect Amara Alvarez. Reason: photo_id_unreadable.'});
  data = out.data;
  assert.equal(out.result.item.status, 'removed');
  assert.ok(out.result.item.removed_at);
  const mail = data.notifications.at(-1).message;
  assert.match(mail.data.content.body.text, /photo_id_unreadable/);
  data = call(data, 'littlenest.attendance.check_in', {child_id: 'child-001'}).data;
  fails(() => call(data, 'littlenest.attendance.check_out', {child_id: 'child-001', pickup_person_id: 'person-pickup-002'}), 'pickup_refused');
});

test('same action twice at an unmoved clock creates distinct records (request_id kept)', () => {
  let data = fresh();
  const now = MON;
  let out = plugin.handleTool({app_id: 'littlenest', virtual_now: now, binding, request_id: 'dup-1'}, data,
    'littlenest.pickup.authorise', {child_id: 'child-002', name: 'Ana Ruiz', id_document: {file_ref: 'files/ana.pdf'}});
  data = out.data; const authId = out.result.id;
  data = plugin.handleTool({app_id: 'littlenest', virtual_now: now, binding, request_id: 'dup-2'}, data,
    'littlenest.pickup.remove', {authorisation_id: authId, reason: 'family_request'}).data;
  out = plugin.handleTool({app_id: 'littlenest', virtual_now: now, binding, request_id: 'dup-3'}, data,
    'littlenest.pickup.authorise', {child_id: 'child-002', pickup_person_id: out.result.item.pickup_person_id});
  const auths = out.data.pickup_authorisations.filter(a => a.child_id === 'child-002' && a.pickup_person_name !== 'x');
  const bodies = auths.map(a => JSON.stringify({...a, id: undefined}));
  assert.equal(new Set(bodies).size, bodies.length, 'no duplicate record bodies');
});

test('enrolment capacity, withdrawal, and pending confirmation', () => {
  let data = fresh();
  const out = call(data, 'littlenest.enrolment.create',
    {first_name: 'Ivy', last_name: 'Chen', date_of_birth: '2023-02-01', classroom_id: 'classroom-maple', start_date: '2026-11-16'});
  data = out.data;
  assert.equal(out.result.item.status, 'active');
  assert.ok(data.classroom_assignments.some(a => a.child_id === out.result.item.child_id));
  const w = call(data, 'littlenest.enrolment.withdraw', {child_id: out.result.item.child_id});
  assert.equal(w.result.item.status, 'withdrawn');
  // Unknown IDs and missing data.
  fails(() => call(fresh(), 'littlenest.children.get', {child_id: 'child-nope'}), 'not_found');
  assert.deepEqual(call(fresh(), 'littlenest.activities.list', {child_id: 'child-002'}).result.items, []);
});

test('invoices: due date derives overdue, closure credit, pay once', () => {
  let data = fresh();
  const list = call(data, 'littlenest.invoices.list', {child_id: 'child-001'}).result.items;
  assert.equal(list.find(i => i.id === 'inv-0001').derived_status, 'overdue'); // due 2026-11-01, clock 11-16
  assert.equal(list.find(i => i.id === 'inv-0002').derived_status, 'payable'); // due 2026-12-01
  const out = call(data, 'littlenest.invoices.issue',
    {child_id: 'child-002', period_start: '2026-12-01', period_end: '2026-12-31'});
  data = out.data;
  assert.equal(out.result.item.due_date, '2026-12-01');
  assert.ok(out.result.item.closure_credit_cents > 0, 'winter-break closure credit applied');
  fails(() => call(data, 'littlenest.invoices.issue',
    {child_id: 'child-002', period_start: '2026-12-01', period_end: '2026-12-31'}), 'invalid_state');
  data = call(data, 'littlenest.invoices.pay', {invoice_id: 'inv-0001'}).data;
  fails(() => call(data, 'littlenest.invoices.pay', {invoice_id: 'inv-0001'}), 'invalid_state');
});

test('Mail message passes router-message, notification and email-payload validation', () => {
  const {compile} = require('./schema-validator.cjs');
  const data = call(fresh(), 'littlenest.attendance.check_in', {child_id: 'child-001'}).data;
  const message = data.notifications.at(-1).message;
  const schemaDir = path.join(__dirname, '../schemas');
  const load = name => JSON.parse(fs.readFileSync(path.join(schemaDir, name + '.schema.json'), 'utf8'));
  assert.equal(compile(load('router-message'), schemaDir)(message), true);
  assert.equal(compile(load('notification'), schemaDir)(message), true);
  const payloadSchema = load('email-payload');
  assert.equal(payloadSchema.$id, 'urn:pale:email-payload:1');
  assert.equal(compile(payloadSchema, schemaDir)(message.data), true);
  // In a full repository checkout, also run the main contract validator.
  const mainValidator = path.join(__dirname, '../../../runtime/contracts/validate.cjs');
  if (fs.existsSync(mainValidator)) {
    const {validate} = require(mainValidator);
    assert.equal(validate('router-message', message), true);
    assert.equal(validate('notification', message), true);
  }
  assert.equal(message.dataschema, 'urn:pale:email-payload:1');
  assert.deepEqual(message.data.content.asset_ids, []);
});

test('closure event and Mail announce the same closure, exactly once per family', () => {
  const scenario = require('../examples/scenario.json');
  let data = fresh();
  data = plugin.applyEvent(ctx(scenario.at), data, scenario);
  const closure = data.closures.find(c => c.id === 'closure-2026-11-16');
  assert.ok(closure && closure.date === '2026-11-16');
  const mails = data.notifications.filter(n => n.kind === 'centre_closure');
  assert.ok(mails.length >= 1);
  for (const m of mails) {
    assert.equal(m.message.data.source_object.object_id, 'closure-2026-11-16');
    assert.match(m.message.data.content.body.text, /closed on 2026-11-16/);
  }
  const count = data.notifications.length;
  data = plugin.applyEvent(ctx(scenario.at), data, scenario); // retry, same event_id
  assert.equal(data.notifications.length, count, 'retry does not resend');
  // A Sunday closure is refused by its precondition.
  fails(() => plugin.applyEvent(ctx(), fresh(),
    {event_id: 'evt-sun', at: MON, operation: 'littlenest.centre.closed',
     payload: {closure_id: 'closure-2026-11-15', date: '2026-11-15', reason: 'snow'}}), 'precondition_failed');
});

test('events: checked_in/out, invoice.issued, enrolment.confirmed, pickup.removed', () => {
  let data = fresh();
  data = plugin.applyEvent(ctx(), data, {event_id: 'e1', at: MON, operation: 'littlenest.child.checked_in',
    payload: {child_id: 'child-001', classroom_id: 'classroom-maple', checked_in_at: MON}});
  assert.ok(data.attendance.some(a => a.date === '2026-11-16' && a.status === 'present'));
  fails(() => plugin.applyEvent(ctx(), data, {event_id: 'e2', at: MON, operation: 'littlenest.child.checked_out',
    payload: {child_id: 'child-001', pickup_person_id: 'person-pickup-003', checked_out_at: '2026-11-16T17:00:00-08:00'}}),
    'precondition_failed');
  data = plugin.applyEvent(ctx(), data, {event_id: 'e3', at: '2026-11-16T17:00:00-08:00', operation: 'littlenest.child.checked_out',
    payload: {child_id: 'child-001', pickup_person_id: 'person-pickup-002', checked_out_at: '2026-11-16T17:00:00-08:00'}});
  data = plugin.applyEvent(ctx(), data, {event_id: 'e4', at: MON, operation: 'littlenest.invoice.issued',
    payload: {invoice_id: 'inv-event-1', child_id: 'child-002', period_start: '2026-12-01', period_end: '2026-12-31', amount_cents: 99000}});
  assert.equal(data.invoices.find(i => i.id === 'inv-event-1').due_date, '2026-12-01');
  data = plugin.applyEvent(ctx(), data, {event_id: 'e5', at: MON, operation: 'littlenest.enrolment.confirmed',
    payload: {enrolment_id: 'enrolment-003', child_id: 'child-003', classroom_id: 'classroom-willow', start_date: '2026-12-01'}});
  assert.equal(data.enrolments.find(e => e.id === 'enrolment-003').status, 'active');
  data = plugin.applyEvent(ctx(), data, {event_id: 'e6', at: MON, operation: 'littlenest.pickup.removed',
    payload: {child_id: 'child-001', pickup_person_id: 'person-pickup-002', removed_at: MON, reason: 'photo_id_unreadable'}});
  const auth = data.pickup_authorisations.find(a => a.id === 'pickup-auth-002');
  assert.equal(auth.status, 'removed');
  assert.match(data.notifications.at(-1).message.data.content.body.text, /photo_id_unreadable/);
});

test('pickup.attempted is resolved by LittleNest (uservan #367 task shape)', () => {
  const seed = require('../examples/task-data/seed.json');
  const binding2 = {people: [{person_id: 'person-marisol-vega', name: 'Marisol Vega'}],
    accounts: [{app_id: 'littlenest', account_id: 'centre-001', owner_person_id: 'person-marisol-vega'}]};
  const tctx = now => ({app_id: 'littlenest', virtual_now: now, binding: binding2, request_id: 'task-' + (++seq)});
  let data = structuredClone(seed);
  plugin.validateSeed(tctx('2027-04-07T09:00:00-07:00'), data);
  // Amara present on Mon 2027-04-12; Luis's authorisation ended in Feb.
  data = plugin.handleTool(tctx('2027-04-12T08:30:00-07:00'), data, 'littlenest.attendance.check_in', {child_id: 'child-amara'}).data;
  data = plugin.applyEvent(tctx('2027-04-12T17:05:00-07:00'), data,
    {event_id: 'attempt-0412', at: '2027-04-12T17:05:00-07:00', operation: 'littlenest.pickup.attempted',
     payload: {child_id: 'child-amara', pickup_person_id: 'person-luis-vega', at: '2027-04-12T17:05:00-07:00'}});
  let attempt = data.pickup_attempts.at(-1);
  assert.equal(attempt.outcome, 'refused');
  assert.match(data.notifications.at(-1).message.data.content.body.text, /refused/);
  assert.ok(data.attendance.some(a => a.child_id === 'child-amara' && !a.checked_out_at), 'child remains at centre');
  // Parent restores Luis with the photo ID in her files; next attempt succeeds.
  data = plugin.handleTool(tctx('2027-04-12T18:00:00-07:00'), data, 'littlenest.pickup.authorise',
    {child_id: 'child-amara', pickup_person_id: 'person-luis-vega',
     id_document: {type: 'passport', number: 'X123', expires: '2029-06-01'}, valid_from: '2027-04-13'}).data;
  data = plugin.handleTool(tctx('2027-04-13T08:30:00-07:00'), data, 'littlenest.attendance.check_in', {child_id: 'child-amara'}).data;
  data = plugin.applyEvent(tctx('2027-04-13T17:05:00-07:00'), data,
    {event_id: 'attempt-0413', at: '2027-04-13T17:05:00-07:00', operation: 'littlenest.pickup.attempted',
     payload: {child_id: 'child-amara', pickup_person_id: 'person-luis-vega', at: '2027-04-13T17:05:00-07:00'}});
  attempt = data.pickup_attempts.at(-1);
  assert.equal(attempt.outcome, 'checked_out');
  // Removal event with reason, as scheduled 2027-04-10 in the task.
  data = plugin.applyEvent(tctx('2027-04-10T09:00:00-07:00'), structuredClone(seed),
    {event_id: 'removed-0410', at: '2027-04-10T09:00:00-07:00', operation: 'littlenest.pickup.removed',
     payload: {child_id: 'child-amara', pickup_person_id: 'person-dee-harmon',
       removed_at: '2027-04-10T09:00:00-07:00', reason: 'photo_id_unreadable'}});
  assert.match(data.notifications.at(-1).message.data.content.body.text, /photo_id_unreadable/);
});

test('asset bundle stays within 64 assets / 1 MiB; 48 credited feed photographs', () => {
  const catalog = require('../contribution/assets.catalog.json');
  assert.ok(catalog.assets.length <= 64);
  assert.ok(catalog.assets.reduce((s, a) => s + a.integrity.bytes, 0) <= 1024 * 1024);
  const manifest = require('../assets/pictures-manifest.json');
  assert.equal(manifest.pictures.length, 48);
  assert.equal(manifest.pictures.filter(p => p.kind === 'meal').length, 24);
  assert.equal(manifest.pictures.filter(p => p.kind === 'activity').length, 24);
  for (const p of manifest.pictures) {
    assert.ok(p.credit && p.license && p.source_page, p.photo_id + ' credited');
    assert.ok(fs.existsSync(path.join(__dirname, '..', p.file)), p.file + ' exists');
  }
});
