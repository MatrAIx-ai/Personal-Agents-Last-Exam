'use strict';
// Offices, released slots, urgent appointments and lost or stolen reports.
const test = require('node:test');
const assert = require('node:assert/strict');
const {rejects, event, EVENTS, at, submitAp2} = require('./support.cjs');
const released = (now = '2027-03-22T07:00:00-05:00') => { const f = at(now); f.event({...EVENTS['evt-sr-4'], at:now}); return f; };
const book = (f, extra = {}) => f.call('merrowby.appointment.book', {slot_id:'sl-e1', departure_on:'2027-04-05', destination_country:'Portugal', visa_needed:false, ...extra});

test('offices.list and slots.search: offices with hours, and open slots in a range of at most 31 days', () => {
  const f = released();
  const office = f.call('merrowby.offices.list').offices[0];
  assert.deepEqual([office.id, office.town, office.time_zone, office.hours[1]], ['of-2', 'Chicago', 'America/Chicago', {days:[4], opens:'10:00', closes:'15:00'}]);
  const out = f.call('merrowby.slots.search', {office_id:'of-2', from:'2027-03-22', to:'2027-04-21'});
  // sl-1 and sl-2 have started; sl-3 and the two released slots are open.
  assert.deepEqual(out.slots.map(s => s.id), ['sl-e1', 'sl-e2']);
  assert.deepEqual(f.call('merrowby.slots.search', {office_id:'of-2', from:'2027-03-18', to:'2027-03-18'}).slots.map(s => s.id), []);
  rejects(f, () => f.call('merrowby.slots.search', {office_id:'of-2', from:'2027-03-22', to:'2027-04-22'}), 'invalid_value');
  rejects(f, () => f.call('merrowby.slots.search', {office_id:'of-2', from:'2027-03-22', to:'2027-03-21'}), 'invalid_value');
  rejects(f, () => f.call('merrowby.slots.search', {office_id:'of-9', from:'2027-03-22', to:'2027-03-23'}), 'not_found');
  const early = at('2027-03-03T09:00:00-06:00');
  assert.deepEqual(early.call('merrowby.slots.search', {office_id:'of-2', from:'2027-03-03', to:'2027-03-31'}).slots.map(s => s.id), ['sl-1', 'sl-2', 'sl-3']);
});

test('appointment.book: the core trace books sl-e1 for a departure 14 days away and takes the slot', () => {
  const f = released();
  const out = book(f);
  assert.deepEqual([out.id, out.appointment_status, out.change_deadline], ['apt-1', 'booked', '2027-03-25T07:30:00-05:00']);
  assert.deepEqual(f.call('merrowby.slots.search', {office_id:'of-2', from:'2027-03-25', to:'2027-03-25'}).slots.map(s => s.id), ['sl-e2']);
  assert.equal(f.data.notices.at(-1).type, 'appointment_changed');
  const list = f.call('merrowby.appointments.list').appointments;
  assert.deepEqual(list.map(a => [a.id, a.office_name, a.appointment_status, a.change_open]), [['apt-1', 'Chicago Passport Office', 'booked', true]]);
  rejects(f, () => book(f, {slot_id:'sl-e2'}), 'appointment_exists');
});

test('appointment.book: too early, after departure, a taken slot and invalid dates are refused', () => {
  const f = released();
  rejects(f, () => book(f, {departure_on:'2027-04-08'}), 'not_urgent');
  assert.throws(() => book(f, {departure_on:'2027-04-08'}), /from 2027-03-25/);
  // A visa makes the same departure urgent.
  assert.equal(book(f, {departure_on:'2027-04-08', visa_needed:true}).appointment_status, 'booked');
  const g = released();
  rejects(g, () => book(g, {departure_on:'2027-03-25'}), 'slot_after_departure');
  rejects(g, () => book(g, {departure_on:'2027-03-21'}), 'invalid_value');
  rejects(g, () => book(g, {destination_country:' '}), 'invalid_value');
  rejects(g, () => book(g, {slot_id:'sl-2'}), 'slot_taken');
  rejects(g, () => book(g, {slot_id:'sl-404'}), 'not_found');
});

test('appointment.book: no booking while an office application is in process', () => {
  const f = released();
  book(f);
  f.event(EVENTS['evt-vr-1']);
  f.event(event('evt-sr-5', '2027-03-26T07:00:00-05:00', 'merrowby.office.slots_released', {office_id:'of-2', slots:[{starts_at:'2027-03-29T09:00:00-05:00', minutes:30}]}));
  rejects(f, () => book(f, {slot_id:'sl-e3'}), 'office_application_open');
});

test('appointment.reschedule: moves apt-1 to sl-e2 and reopens sl-e1', () => {
  const f = released();
  book(f);
  const out = f.call('merrowby.appointment.reschedule', {id:'apt-1', slot_id:'sl-e2'});
  assert.deepEqual([out.slot_id, out.starts_at], ['sl-e2', '2027-03-25T11:00:00-05:00']);
  assert.deepEqual(f.call('merrowby.slots.search', {office_id:'of-2', from:'2027-03-25', to:'2027-03-25'}).slots.map(s => s.id), ['sl-e1']);
  assert.deepEqual(f.data.appointments[0].history.at(-1).fields, ['slot_id', 'starts_at']);
  rejects(f, () => f.call('merrowby.appointment.reschedule', {id:'apt-1', slot_id:'sl-e2'}), 'invalid_value');
  rejects(f, () => f.call('merrowby.appointment.reschedule', {id:'apt-1', slot_id:'sl-3'}), 'slot_taken');
  rejects(f, () => f.call('merrowby.appointment.reschedule', {id:'apt-9', slot_id:'sl-e1'}), 'not_found');
});

test('appointment.cancel: cancels before the cutoff and refuses a closed appointment', () => {
  const f = released();
  book(f);
  f.at('2027-03-25T07:00:00-05:00');
  const out = f.call('merrowby.appointment.cancel', {id:'apt-1'});
  assert.deepEqual([out.appointment_status, out.cancelled_at], ['cancelled', '2027-03-25T07:00:00-05:00']);
  rejects(f, () => f.call('merrowby.appointment.cancel', {id:'apt-1'}), 'appointment_closed');
  rejects(f, () => f.call('merrowby.appointment.reschedule', {id:'apt-1', slot_id:'sl-e2'}), 'appointment_closed');
  // The core trace: cancelling at 08:00 on 25 March, 2 hours 30 minutes before 10:30, is too late.
  const g = released();
  book(g);
  g.at('2027-03-25T08:00:00-05:00');
  rejects(g, () => g.call('merrowby.appointment.cancel', {id:'apt-1'}), 'too_late_to_change');
});

test('document.report: a report is permanent, needs the confirmation and a document in hand', () => {
  const f = at('2027-03-03T10:00:00-06:00');
  const report = extra => f.call('merrowby.document.report', {document_id:'doc-1', kind:'stolen', missing_on:'2027-03-02', place:'Corvane market', confirm_permanent:true, ...extra});
  rejects(f, () => report({confirm_permanent:false}), 'confirmation_required');
  rejects(f, () => report({missing_on:'2027-03-04'}), 'invalid_value');
  rejects(f, () => report({place:' '}), 'invalid_value');
  rejects(f, () => report({document_id:'doc-77'}), 'not_found');
  const out = report();
  assert.deepEqual([out.id, out.document_status], ['rp-1', 'reported_stolen']);
  const docView = f.call('merrowby.documents.list').documents[0];
  assert.deepEqual([docView.validity, docView.report_id], ['reported', 'rp-1']);
  assert.equal(f.data.reports[0].place, 'Corvane market');
  assert.match(f.data.notices.at(-1).text, /even if you find it later/);
  rejects(f, () => report(), 'already_reported');
  // The same check now fails with reported_lost_or_stolen.
  const check = f.call('merrowby.eligibility.check', {product:'book', service:'routine', return_delivery:'standard',
    declarations:{passport_in_hand:true, passport_undamaged:true, lives_in_home_country:true}, departure_on:null, visa_needed:false});
  assert.deepEqual(check.failed.map(x => x.code), ['reported_lost_or_stolen']);
});

test('document.report: a document still in transit cannot be reported', () => {
  const f = at();
  submitAp2(f);
  f.event(EVENTS['evt-ap-1']);
  f.event(EVENTS['evt-dm-1']);
  rejects(f, () => f.call('merrowby.document.report', {document_id:'doc-e1', kind:'lost', missing_on:'2027-03-22', place:'Mailbox', confirm_permanent:true}), 'not_delivered');
  f.event(EVENTS['evt-su-1']);
  assert.equal(f.call('merrowby.document.report', {document_id:'doc-e1', kind:'lost', missing_on:'2027-03-24', place:'Kitchen', confirm_permanent:true}).document_status, 'reported_lost');
  rejects(f, () => f.call('merrowby.document.report', {document_id:'doc-e2', kind:'lost', missing_on:'2027-03-24', place:'Mailbox', confirm_permanent:true}), 'not_delivered');
});
