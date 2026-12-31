'use strict';
// Local App example on the smoke fixture (fixtures/minimal.json) and the package catalog, with the App-only harness: search
// for Mia, hold a time, book it as her guardian, read the notice and its Mail wire message, move the visit, export it, and
// apply every kind of example event (examples/events.json). examples/scenario.json is the single event the public verifier
// applies through Core. Platform MCP, permissions, persistence and Mail delivery are checked separately (tests/mcp/,
// examples/deliver-to-mail.cjs).
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const events = require('./events.json');

const f = fixture({packaged: true}), call = (name, args = {}) => f.call('visitwise.' + name, args);
const MIA = 'pat-003', PRACTICE = 'prac-coral-clinics';

// 1. Search: pediatricians near home for Mia, soonest first. The list and the map pins are the same result rows. Then her own
//    pediatrician's practice.
const near = call('search', {specialty_id: 'pediatricians', patient_id: MIA}), search = call('search', {practice_id: PRACTICE, specialty_id: 'pediatricians', patient_id: MIA});
assert.ok(near.total > 0 && search.total > 0);
const first = search.results[0];

// 2. Hold the first open time for ten minutes of virtual time.
const hold = call('slots.hold', {slot_id: first.next_open.slot_id, patient_id: MIA}).hold;
f.minutes(3);

// 3. Book for Mia with her plan on file and the required intake answers.
const mine = new Set(first.provider.specialties.map(s => s.id));
const intake = Object.fromEntries(call('practices.get', {practice_id: PRACTICE}).intake_questions.filter(q => q.required && (!q.specialty_ids || q.specialty_ids.some(s => mine.has(s))))
  .map(q => [q.id, q.kind === 'yes_no' ? false : q.options ? q.options[0] : 'None']));
const booked = call('appointments.book', {hold_id: hold.hold_id, patient_id: MIA, visit_reason_id: 'annual-pediatric-checkup', intake_answers: intake});
assert.equal(booked.appointment.status, 'booked');

// 4. Exactly one notice, to Mia's guardian, and the message Infra would publish through Messaging to Mail.
const notices = call('notices.list', {appointment_id: booked.appointment.id}).notices;
assert.equal(notices.length, 1);
const outbound = call('notices.outbound', {notice_id: notices[0].id});

// 5. Move the visit to a later time in one step, then take it to a calendar without the visit reason.
const later = call('providers.availability', {provider_id: first.provider.id, date_from: '2026-12-28', date_to: '2027-01-08'}).days.flatMap(d => d.slots).find(s => s.state === 'open');
const moveHold = call('slots.hold', {slot_id: later.slot_id, patient_id: MIA}).hold;
const moved = call('appointments.reschedule', {appointment_id: booked.appointment.id, hold_id: moveHold.hold_id});
assert.deepEqual([moved.previous.status, moved.appointment.replaces], ['rescheduled', booked.appointment.id]);
const ics = call('appointments.export_ics', {appointment_ids: [moved.appointment.id]}).files[0];
assert.ok(!/checkup/i.test(ics.text));

// 6. Infra events, one of each kind that concerns the fixture's visits and clinicians, with what each one wrote.
const effects = [];
for (const event of events) {
  const before = f.data;
  f.event(event);
  const after = f.data, notice = after.notices.slice(before.notices.length);
  assert.equal(new Set(notice.map(n => n.appointment_id)).size, notice.length, 'at most one notice per visit');
  const id = event.payload.appointment_id || (notice[0] && notice[0].appointment_id) || null, visit = id && call('appointments.get', {appointment_id: id}).appointment;
  effects.push({operation: event.operation, at: event.at, visit: visit ? {id, status: visit.status, start: visit.start, history: visit.history.at(-1).text, fee: visit.fee && visit.fee.amount_cents} : null,
    notices: notice.map(n => ({kind: n.kind, title: n.title, body: n.body}))});
}
assert.deepEqual(effects.map(e => e.visit && e.visit.status), [null, null, 'booked', null, 'booked', 'completed', 'booked', null, 'no_show', 'cancelled_by_practice']);

console.log(JSON.stringify({
  example: 'visitwise', mode: 'local business functions (tests/harness.cjs) on fixtures/minimal.json and data/catalog/',
  search: {filters: search.filters_applied.labels, place: near.place, near_home: near.total, at_the_practice: search.results.map(r => ({provider: r.provider.id, next_open: r.next_open.start, in_network: r.in_network, patient_status: r.patient_status, pin: r.pin.index}))},
  hold: {hold_id: hold.hold_id, slot_id: hold.slot_id, expires_at: hold.expires_at, tz_label: hold.tz_label, hold_ttl_minutes: hold.hold_ttl_minutes},
  appointment: {id: booked.appointment.id, status: booked.appointment.status, patient: booked.appointment.patient.id, start: booked.appointment.start,
    coverage: booked.appointment.coverage.coverage_id, patient_status: booked.appointment.patient_status, policy_version: booked.appointment.policy.version, free_until: booked.appointment.cancellation.free_until},
  notice: {id: notices[0].id, recipient_person_id: notices[0].recipient_person_id, title: notices[0].title},
  mail_message: {id: outbound.message.id, type: outbound.message.type, source: outbound.message.source, recipient: outbound.message.data.recipient,
    deep_link: outbound.message.data.content.deep_link},
  rescheduled: {from: moved.previous.id, to: moved.appointment.id, start: moved.appointment.start, calendar_file: ics.filename},
  events: effects, fees: call('fees.list').totals, virtual_now: f.ctx.virtual_now
}, null, 2));
console.log('PASS: local App example. Platform MCP, permissions, persistence and Mail delivery are validated separately.');
console.log(JSON.stringify({diagnostic_steps: f.logs.map(l => l.step)}, null, 2));
