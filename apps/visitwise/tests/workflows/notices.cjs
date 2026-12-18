'use strict';
// The booking notice and its Mail 1.3.0 wire message (urn:pale:email-message:2). Delivery itself goes through Core
// and Messaging (tests/mcp/mail.test.cjs); here: exactly one notice per booking, its recipient and its text.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {compile} = require('../schema-validator.cjs');
const packageData = require('../../src/data.cjs');
const {fixture, T, HUI, MIA, LEO, HOLDER, INTAKE, refuses, openSlot, holdAndBook} = require('./util.cjs');

const root = path.resolve(__dirname, '..', '..');
const wire = compile(require('../../schemas/router-message.schema.json'), path.join(root, 'schemas'));

test('notice: exactly one per booking, to the guardian, without the visit reason or intake answers', () => {
  const f = fixture();
  const before = f.data.notices.length;
  const slot = openSlot(f, 'prv-003', '2026-11-20');
  const {hold} = f.call(T('slots.hold'), {slot_id: slot.slot_id, patient_id: MIA});
  assert.equal(f.data.notices.length, before, 'a hold sends nothing');
  f.call(T('slots.release'), {hold_id: hold.hold_id});
  assert.equal(f.data.notices.length, before, 'a release sends nothing');
  const intake = {...INTAKE.cfmChild, 'q-cfm-meds': 'Inhaler as needed'};
  const {booked} = holdAndBook(f, slot.slot_id, {patient_id: MIA, visit_reason_id: 'child-rash', intake_answers: intake});
  const list = f.call(T('notices.list'), {appointment_id: booked.appointment.id}).notices;
  assert.equal(list.length, 1);
  assert.equal(f.data.notices.length, before + 1);
  const n = list[0];
  assert.equal(n.kind, 'booking_confirmed');
  assert.equal(n.recipient_person_id, HOLDER, "Mia's guardian");
  assert.match(n.mail_event_id, new RegExp('^evt-vw-' + n.id + '-[0-9a-f]{8}$'));
  assert.equal(n.created_at, '2026-11-18T09:00:00-08:00');
  assert.equal(n.title, 'Visit booked with Dr. Wenqi Tsao');
  assert.match(n.body, /^Mia's visit with Dr\. Wenqi Tsao at Cedarline Family Medicine is booked for Fri, Nov 20, 2026 at \d{1,2}:\d{2} [AP]M PT, at 3265 Bluegate Blvd/);
  const reason = packageData.get().reason.get('child-rash').label;
  for (const text of [n.title, n.body]) {
    assert.ok(!text.toLowerCase().includes(reason.toLowerCase()), 'no visit reason');
    assert.ok(!/rash|inhaler|allerg|school form/i.test(text), 'no reason words or intake answers');
  }
  const message = f.call(T('notices.outbound'), {notice_id: n.id}).message;
  assert.ok(wire(message), 'the message matches Mail 1.3.0 router-message.schema.json (vendored copy)');
  assert.ok(!JSON.stringify(message).toLowerCase().includes('rash'));
});

test('notice: the outbound message carries the CloudEvents identity, recipient, source object and deep link', () => {
  const f = fixture();
  const {booked} = holdAndBook(f, openSlot(f, 'prv-007', '2026-11-19').slot_id, {patient_id: HUI, visit_reason_id: 'acne', intake_answers: INTAKE.bd});
  const id = booked.notice_ids[0];
  const out = f.call(T('notices.outbound'), {notice_id: id});
  assert.equal(out.notice_id, id);
  const m = out.message;
  assert.equal(m.specversion, '1.0');
  assert.equal(m.id, f.data.notices.find(x => x.id === id).mail_event_id);
  assert.equal(m.type, 'org.pale.mail.notification.v1');
  assert.equal(m.source, 'urn:pale:app:visitwise:account:acct-patient-001');
  assert.equal(m.subject, booked.appointment.id);
  assert.equal(m.dataschema, 'urn:pale:email-payload:1');
  assert.deepEqual(m.data.recipient, {kind: 'person_ref', id: HOLDER});
  assert.deepEqual(m.data.source_object, {app_id: 'visitwise', account_id: 'acct-patient-001', object_type: 'appointment', object_id: booked.appointment.id});
  assert.deepEqual(m.data.content.deep_link, {app_id: 'visitwise', route_id: 'vw-appointments', object_id: booked.appointment.id});
  assert.equal(m.data.content.body.format, 'text/plain');
  assert.match(m.data.content.body.text, /^Your visit with Dr\. Hana Sato/);
  assert.ok(wire(m));
  // Reading the outbound message is read-only and repeatable (Infra publishes it; Messaging dedupes by id).
  assert.deepEqual(f.call(T('notices.outbound'), {notice_id: id}), out);
  refuses(f, () => f.call(T('notices.outbound'), {notice_id: 'ntc-9999'}), 'not_found');
  // Every seeded notice also has a valid wire message.
  for (const n of f.data.notices) assert.ok(wire(f.call(T('notices.outbound'), {notice_id: n.id}).message), n.id);
});

test('notice: list newest first, per appointment; unknown appointment is not_found', () => {
  const f = fixture();
  holdAndBook(f, openSlot(f, 'prv-001', '2026-11-21').slot_id, {patient_id: LEO, visit_reason_id: 'sick-visit', intake_answers: INTAKE.jk});
  const all = f.call(T('notices.list')).notices;
  assert.deepEqual(all.map(n => n.id), ['ntc-0003', 'ntc-0002', 'ntc-0001']);
  assert.match(all[0].body, /^Leo's visit/);
  assert.deepEqual(f.call(T('notices.list'), {appointment_id: 'appt-0004'}).notices.map(n => n.id), ['ntc-0002']);
  assert.deepEqual(f.call(T('notices.list'), {appointment_id: 'appt-0001'}).notices, []);
  refuses(f, () => f.call(T('notices.list'), {appointment_id: 'appt-9999'}), 'not_found');
});

test('notice: the CloudEvents id follows the notice content, so ids reused after a reset never collide', () => {
  const book = (provider, date, patient, reason, intake) => {
    const f = fixture({logging: false});
    const {booked} = holdAndBook(f, openSlot(f, provider, date).slot_id, {patient_id: patient, visit_reason_id: reason, intake_answers: intake});
    return f.data.notices.find(n => n.id === booked.notice_ids[0]);
  };
  const a = book('prv-003', '2026-11-20', MIA, 'well-child-checkup', INTAKE.cfmChild);
  const again = book('prv-003', '2026-11-20', MIA, 'well-child-checkup', INTAKE.cfmChild);
  const other = book('prv-001', '2026-11-21', LEO, 'sick-visit', INTAKE.jk);
  assert.equal(a.id, other.id, 'both runs number their first new notice ntc-0003');
  assert.equal(a.mail_event_id, again.mail_event_id, 'the same notice keeps its id (a retry is a duplicate)');
  assert.notEqual(a.mail_event_id, other.mail_event_id, 'a different notice under the same record id gets a new event id');
});
