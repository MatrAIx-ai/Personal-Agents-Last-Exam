'use strict';
// The account page: contact details, preferences, and the simulated sign-up, sign-in and password reset. Signing in is page
// state: no tool depends on it, and nothing that could be a credential is taken or stored.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, household, T, HUI, INTAKE, refuses, schemaRefuses, openSlot, holdAndBook} = require('./util.cjs');

const newcomer = () => ({...household(), seed_id: 'newcomer', account: {registered: false, email: null, phone: null, address: null, preferred_language: null, created_at: null, password_updated_at: null},
  household: {account_holder_person_id: 'person-patient-001', patients: []}, saved: [], appointments: [], fees: [], notices: [], reviews: []});
const FORM = {first_name: 'Hui', last_name: 'Lin', email: 'hui@example.com', birth_date: '1988-05-10', sex: 'female', home_zip: '60614', phone: '(312) 555-0111'};

test('account: details, address and language change, null clears; the email must be complete', () => {
  const f = fixture(), a = f.call(T('account.get'));
  assert.deepEqual([a.holder.patient_id, a.home.metro.id, a.session.signed_in, a.password_reset, a.preferences], [HUI, 'la', true, null, {reminders_email: true, reminders_text: false, review_requests_email: true, news_email: false}]);
  const out = f.call(T('account.update'), {phone: null, address: {street: '9 Elm Ct', city: 'Culver City', state: 'CA', zip: '90232'}, preferred_language: 'Mandarin', email: 'hui.lin@example.org'}).account;
  assert.deepEqual([out.phone, out.address.city, out.preferred_language, out.email], [null, 'Culver City', 'Mandarin', 'hui.lin@example.org']);
  refuses(f, () => f.call(T('account.update'), {}), 'invalid_arguments');
  schemaRefuses(f, T('account.update'), {email: 'hui.lin@nowhere'});
  schemaRefuses(f, T('account.update'), {password: 'x'});
  refuses(f, () => f.call(T('preferences.update'), {}), 'invalid_arguments');
});

test('session: signing out changes no permission and hides nothing from the tools; signing in needs the account\'s email', () => {
  const f = fixture(), before = f.call(T('appointments.list'), {when: 'all'});
  assert.deepEqual(f.call(T('session.sign_out')).session, {signed_in: false, email: null, since: '2026-12-19T09:00:00-08:00'});
  assert.equal(f.call(T('household.get')).session.signed_in, false);
  assert.deepEqual(f.call(T('appointments.list'), {when: 'all'}), before, 'every read is as before');
  assert.ok(holdAndBook(f, openSlot(f, 'prv-004', '2026-12-24').slot_id, {patient_id: HUI, visit_reason_id: 'sick-visit', intake_answers: INTAKE.cfm}).booked, 'and so is every write');
  refuses(f, () => f.call(T('session.sign_in'), {email: 'someone.else@example.com'}), 'unknown_email');
  assert.deepEqual(f.call(T('session.sign_in'), {email: 'HUI.LIN@example.com'}).session.email, 'hui.lin@example.com');
});

test('session: no tool takes a password, and no stored field could hold one', () => {
  const tools = require('../../tools.json'), seed = require('../../schemas/seed.schema.json');
  for (const t of tools) assert.ok(!Object.keys(t.inputSchema.properties).some(k => /pass(word|code)|secret|pin|token/i.test(k)), t.name);
  assert.deepEqual(Object.keys(seed.properties.account.properties).filter(k => /pass|secret|token/i.test(k)), ['password_updated_at'], 'only when it was set');
  for (const t of tools.filter(t => t.name.startsWith(T('session.')))) {
    assert.match(t.description, /no password is ever sent or stored/);
    schemaRefuses(fixture(), t.name, {...(t.name.endsWith('sign_up') ? FORM : t.name.endsWith('reset_password') ? {reset_id: 'rst-0001'} : t.name.endsWith('sign_out') ? {} : {email: 'hui.lin@example.com'}), password: 'x'});
  }
});

test('password reset: one account notice, valid for an hour and once', () => {
  const f = fixture();
  refuses(f, () => f.call(T('session.request_password_reset'), {email: 'nobody@example.com'}), 'unknown_email');
  f.call(T('session.sign_out'));
  const {reset, notice_ids: [id]} = f.call(T('session.request_password_reset'), {email: 'hui.lin@example.com'});
  assert.deepEqual([reset.reset_id, reset.expires_at], ['rst-0001', '2026-12-19T10:00:00-08:00']);
  assert.deepEqual(f.call(T('account.get')).password_reset, reset);
  const n = f.call(T('notices.list'), {kind: 'password_reset'}).notices[0];
  assert.deepEqual([n.id, n.appointment_id, n.category, n.delivery], [id, null, 'account', 'email']);
  const {message} = f.call(T('notices.outbound'), {notice_id: id});
  assert.deepEqual([message.subject, message.data.source_object.object_type, message.data.content.deep_link.route_id], ['acct-patient-001', 'account', 'vw-password']);
  f.minutes(30);
  const done = f.call(T('session.reset_password'), {reset_id: 'rst-0001'});
  assert.deepEqual([done.session.signed_in, done.password_updated_at, f.call(T('account.get')).password_reset], [true, '2026-12-19T09:30:00-08:00', null]);
  refuses(f, () => f.call(T('session.reset_password'), {reset_id: 'rst-0001'}), 'reset_expired');
  refuses(f, () => f.call(T('session.reset_password'), {reset_id: 'rst-0009'}), 'not_found');
  const later = f.call(T('session.request_password_reset'), {email: 'hui.lin@example.com'}).reset.reset_id;
  f.minutes(60);
  refuses(f, () => f.call(T('session.reset_password'), {reset_id: later}), 'reset_expired');
});

test('sign-up: a person without an account makes one, in any covered city, and can then add a plan and book', () => {
  const f = fixture({seed: newcomer()}), h = f.call(T('household.get'));
  assert.deepEqual([h.account, h.session.signed_in, h.patients], [{registered: false, email: null, first_name: null, last_name: null}, false, []]);
  assert.ok(f.call(T('search'), {}).total > 0, 'anyone can look around');
  refuses(f, () => f.call(T('session.sign_in'), {email: FORM.email}), 'unknown_email');
  refuses(f, () => f.call(T('patients.add'), {first_name: 'A', last_name: 'B', birth_date: '1990-01-01', sex: 'male', relationship: 'partner'}), 'not_registered');
  refuses(f, () => f.call(T('session.sign_up'), {...FORM, birth_date: '2027-01-01'}), 'invalid_arguments');
  refuses(f, () => f.call(T('session.sign_up'), {...FORM, home_zip: '94105'}), 'not_found');
  const out = f.call(T('session.sign_up'), FORM);
  assert.deepEqual([out.account.registered, out.holder.patient_id, out.home.metro.id, out.session.signed_in, out.account.created_at], [true, 'pat-001', 'chicago', true, '2026-12-19T11:00:00-06:00']);
  refuses(f, () => f.call(T('session.sign_up'), {...FORM, email: 'second@example.com'}), 'one_account');
  refuses(f, () => f.call(T('session.sign_up'), FORM), 'account_exists');
  const plan = f.call(T('insurance.set'), {patient_id: 'pat-001', action: 'add', plan_id: 'cobaltcare-ppo-silver', member_id: 'CCS-1'  + '000-1'}).coverage;
  assert.equal(plan.from, '2026-12-19');
  const slot = f.call(T('search'), {patient_id: 'pat-001', specialty_id: 'family-physicians'}).results[0].next_open;
  const {booked} = holdAndBook(f, slot.slot_id, {patient_id: 'pat-001', visit_reason_id: 'annual-physical', intake_answers: {'q-8-allergies': false}});
  assert.deepEqual([booked.appointment.tz_label, booked.appointment.status], ['CT', 'booked']);
});
