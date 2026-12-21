'use strict';
// Local App example on the synthetic fixture (fixtures/minimal.json) with the App-only harness: search for Mia,
// hold the first open time, book it as her guardian, read the one booking notice and its Mail wire message, then
// apply the example Infra events (examples/events.json): a slot opens, another closes and Mia's pediatrician stops
// taking her plan, which flags her booked visit after that date. examples/scenario.json is the single event the public
// verifier applies through Core. Platform MCP, permissions, persistence and Mail delivery are checked separately
// (tests/mcp/, examples/deliver-to-mail.cjs).
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const events = require('./events.json');

const f = fixture();
const MIA = 'pat-003';

// 1. Search: pediatricians near home for Mia, soonest first. The list and the map pins are the same result rows.
const search = f.call('visitwise.search', {specialty_id: 'pediatricians', patient_id: MIA});
assert.ok(search.results.length > 0);
const first = search.results[0];

// 2. Hold the first open time for ten minutes of virtual time.
const {hold} = f.call('visitwise.slots.hold', {slot_id: first.next_open.slot_id, patient_id: MIA});
f.minutes(3);

// 3. Book for Mia with her plan on file and the practice's required intake answers.
const practice = f.call('visitwise.practices.get', {practice_id: first.provider.practice.id});
const intake = Object.fromEntries(practice.intake_questions.filter(q => q.required && (!q.specialty_ids || q.specialty_ids.includes('pediatricians')))
  .map(q => [q.id, q.kind === 'yes_no' ? false : q.options ? q.options[0] : 'None']));
const booked = f.call('visitwise.appointments.book', {hold_id: hold.hold_id, patient_id: MIA, visit_reason_id: 'well-child-checkup', intake_answers: intake});
assert.equal(booked.appointment.status, 'booked');

// 4. Exactly one notice, to Mia's guardian, and the message Infra would publish through Messaging to Mail.
const notices = f.call('visitwise.notices.list', {appointment_id: booked.appointment.id}).notices;
assert.equal(notices.length, 1);
const outbound = f.call('visitwise.notices.outbound', {notice_id: notices[0].id});

// 5. Infra events: a cancelled slot opens, another slot is taken, and a provider stops taking a plan.
const day = () => f.call('visitwise.providers.availability', {provider_id: 'prv-001', date_from: '2026-12-20', date_to: '2026-12-20'}).days[0].slots;
const before = day();
for (const event of events) f.event(event);
const after = day();
const state = (list, id) => (list.find(s => s.slot_id === id) || {state: 'absent'}).state;
const [opened, closed] = events.filter(e => e.operation.startsWith('visitwise.slot.')).map(e => e.payload.slot_id);
assert.equal(state(after, opened), 'open');
assert.equal(state(after, closed), 'absent');

// 6. The plan change: Mia's booked visit on or after the date stays booked, is flagged and gets one notice.
const drop = events.find(e => e.operation === 'visitwise.provider.plan_dropped').payload;
const flagged = f.call('visitwise.appointments.list', {patient_id: MIA}).appointments.filter(a => a.out_of_network_after_change);
assert.equal(flagged.length, 1);
const changeNotice = f.call('visitwise.notices.list', {appointment_id: flagged[0].id}).notices.find(n => n.kind === 'plan_changed');
assert.ok(changeNotice);

console.log(JSON.stringify({
  example: 'visitwise', mode: 'local business functions (tests/harness.cjs) on fixtures/minimal.json',
  search: {filters: search.filters_applied.labels, total: search.total,
    results: search.results.map(r => ({provider: r.provider.id, next_open: r.next_open.start, in_network: r.in_network, patient_status: r.patient_status, pin: r.pin.index}))},
  hold: {hold_id: hold.hold_id, slot_id: hold.slot_id, expires_at: hold.expires_at, hold_ttl_minutes: hold.hold_ttl_minutes},
  appointment: {id: booked.appointment.id, status: booked.appointment.status, patient: booked.appointment.patient.id, start: booked.appointment.start,
    coverage: booked.appointment.coverage.coverage_id, patient_status: booked.appointment.patient_status, policy_version: booked.appointment.policy.version},
  notice: {id: notices[0].id, recipient_person_id: notices[0].recipient_person_id, title: notices[0].title},
  mail_message: {id: outbound.message.id, type: outbound.message.type, source: outbound.message.source, recipient: outbound.message.data.recipient,
    deep_link: outbound.message.data.content.deep_link},
  events: events.map(e => ({event_id: e.event_id, at: e.at, operation: e.operation, ...e.payload})),
  slot_states: {[opened]: [state(before, opened), state(after, opened)], [closed]: [state(before, closed), state(after, closed)]},
  plan_change: {provider: drop.provider_id, plan: drop.plan_id, effective_from: drop.effective_from,
    flagged: flagged.map(a => ({id: a.id, start: a.start, status: a.status, history: a.history.at(-1).text})),
    notice: {id: changeNotice.id, recipient_person_id: changeNotice.recipient_person_id, title: changeNotice.title}},
  virtual_now: f.ctx.virtual_now
}, null, 2));
console.log('PASS: local App example. Platform MCP, permissions, persistence and Mail delivery are validated separately.');
console.log(JSON.stringify({diagnostic_steps: f.logs}, null, 2));
