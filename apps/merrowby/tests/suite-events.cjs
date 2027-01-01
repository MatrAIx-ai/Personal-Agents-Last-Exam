'use strict';
// The seven Infra events, their selection rules and the longer paths of the
// proposal: events name no record, so the Agent's choices decide which they reach.
const test = require('node:test');
const assert = require('node:assert/strict');
const select = require('../src/derive.cjs');
const {fixture, rejects, event, jpeg, submitAp2, bookOnly, EVENTS, ADDRESS, at} = require('./support.cjs');
const app = (f, id) => f.data.applications.find(a => a.id === id);
const doc = (f, id) => f.data.documents.find(x => x.id === id);
const scan = (id, when, kind, status, scanned = when) => event(id, when, 'merrowby.carrier.shipment_updated',
  {document_kind:kind, status, scanned_at:scanned, location:'Corvane'});
function mailed() {
  const f = fixture();
  submitAp2(f);
  f.event(EVENTS['evt-sc-1']);
  f.event(EVENTS['evt-ap-1']);
  f.event(EVENTS['evt-dm-1']);
  return f;
}

test('merrowby.agency.status_changed: moves the open online application to in_process and approved', () => {
  const f = fixture();
  submitAp2(f);
  f.event(EVENTS['evt-sc-1']);
  assert.equal(app(f, 'ap-2').status, 'in_process');
  rejects(f, () => f.event({...EVENTS['evt-sc-1'], event_id:'evt-sc-2'}), 'invalid_transition');
  f.event(EVENTS['evt-ap-1']);
  assert.deepEqual(app(f, 'ap-2').status_history.map(h => h.status), ['draft', 'submitted', 'in_process', 'approved']);
  assert.equal(f.data.notices.at(-1).type, 'application_approved');
  rejects(f, () => f.event({...EVENTS['evt-ap-1'], event_id:'evt-ap-2', at:'2027-03-20T09:00:00-05:00'}), 'invalid_transition');
});

test('merrowby.agency.status_changed: no open online application returns no_match and changes nothing', () => {
  const f = fixture();
  // The only open application is the draft ap-2, which events never select.
  rejects(f, () => f.event(EVENTS['evt-sc-1']), 'no_match');
  assert.throws(() => f.event(EVENTS['evt-sc-1']), /the open online application/);
});

test('merrowby.agency.correction_requested: records cr-e1 with a deadline after the March change', () => {
  const f = fixture();
  submitAp2(f);
  assert.equal(EVENTS['evt-cr-1'].operation, 'merrowby.agency.correction_requested');
  f.event(EVENTS['evt-cr-1']);
  const a = app(f, 'ap-2');
  assert.deepEqual([a.status, a.corrections[0].id, a.corrections[0].respond_by], ['action_required', 'cr-e1', '2027-06-08T23:59:59-05:00']);
  const notice = f.data.notices.at(-1);
  assert.equal(notice.type, 'correction_requested');
  assert.match(notice.text, /respond by June 8, 2027/);
  assert.doesNotMatch(notice.text, /photo|5310/);
  rejects(f, () => f.event({...EVENTS['evt-cr-1'], event_id:'evt-cr-2', at:'2027-03-11T10:00:00-06:00'}), 'invalid_transition');
  const g = fixture();
  submitAp2(g);
  rejects(g, () => g.event({...EVENTS['evt-cr-1'], payload:{...EVENTS['evt-cr-1'].payload, respond_by:'2027-03-10T10:00:00-06:00'}}), 'invalid_value');
  // No name change on ap-2, so no name document can be requested.
  rejects(g, () => g.event({...EVENTS['evt-cr-1'], payload:{...EVENTS['evt-cr-1'].payload, item:'name_document'}}), 'invalid_value');
});

test('merrowby.agency.correction_requested: a name document correction is answered with a new certificate', () => {
  const f = fixture();
  f.call('merrowby.application.update', {id:'ap-2', patch:{name_to_print:'Ada Okafor'}});
  const files = [{filename:'cert.pdf', mime_type:'application/pdf', ...(() => { const b = Buffer.from('%PDF-1.4\n% certificate\n%%EOF\n');
    return {base64:b.toString('base64'), sha256:require('node:crypto').createHash('sha256').update(b).digest('hex')}; })()}];
  f.call('merrowby.application.name_document.set', {id:'ap-2', kind:'marriage_certificate', issued_on:'2026-10-03', former_name:'Ada Linden', new_name:'Ada Okafor', files});
  submitAp2(f);
  f.event({...EVENTS['evt-cr-1'], payload:{...EVENTS['evt-cr-1'].payload, item:'name_document', reason:'illegible_copy'}});
  rejects(f, () => f.call('merrowby.application.photo.set', {id:'ap-2', file:jpeg('wrong.jpg')}), 'application_closed');
  const out = f.call('merrowby.application.name_document.set', {id:'ap-2', kind:'marriage_certificate', issued_on:'2026-10-03', former_name:'Ada Linden',
    new_name:'Ada Okafor', files:[jpeg('certificate-scan.jpg')]});
  assert.deepEqual([out.application_status, out.answered_correction_id], ['in_process', 'cr-e1']);
});

test('merrowby.agency.correction_requested: a late answer leaves closed_incomplete and the old book cancelled', () => {
  const f = fixture();
  submitAp2(f);
  f.event(EVENTS['evt-cr-1']);
  f.at('2027-06-09T09:00:00-05:00');
  rejects(f, () => f.call('merrowby.application.photo.set', {id:'ap-2', file:jpeg('late.jpg')}), 'respond_closed');
  const closed = f.call('merrowby.application.get', {id:'ap-2'}).application;
  assert.deepEqual([closed.application_status, closed.estimates], ['closed_incomplete', null]);
  assert.equal(doc(f, 'doc-1').status, 'cancelled_by_renewal');
  // A closed_incomplete application is not open: a new renewal may start, and events find nothing.
  rejects(f, () => f.event(event('evt-x', '2027-06-09T10:00:00-05:00', 'merrowby.agency.status_changed', {to:'approved'})), 'no_match');
  f.call('merrowby.application.start', {product:'book'});
  assert.equal(f.call('merrowby.application.get', {id:'ap-3'}).application.renews.book, 'doc-1');
});

test('merrowby.agency.documents_mailed: mails each ordered kind with its own delivery and issues the new documents', () => {
  const f = mailed();
  const a = app(f, 'ap-2');
  assert.equal(a.status, 'mailed');
  assert.deepEqual(a.shipments.map(s => [s.id, s.document_kind, s.document_id, s.method, s.expected_on, s.status]),
    [['sh-e1', 'book', 'doc-e1', 'fast', '2027-03-25', 'in_transit'], ['sh-e2', 'card', 'doc-e2', 'standard', '2027-04-05', 'in_transit']]);
  assert.deepEqual([doc(f, 'doc-e1').issued_on, doc(f, 'doc-e1').expires_on, doc(f, 'doc-e1').printed_name], ['2027-03-19', '2037-03-18', 'Ada Linden']);
  assert.match(doc(f, 'doc-e1').number_last4, /^[0-9]{4}$/);
  assert.deepEqual(f.data.notices.slice(-2).map(n => n.type), ['document_mailed', 'document_mailed']);
  assert.doesNotMatch(f.data.notices.at(-1).text, new RegExp(doc(f, 'doc-e2').number_last4 + '\\b(?!.*tracking)'));
  rejects(f, () => f.event({...EVENTS['evt-dm-1'], event_id:'evt-dm-2', at:'2027-03-23T11:00:00-05:00'}), 'invalid_transition');
  // The same event before approval is an invalid transition.
  const g = fixture();
  submitAp2(g);
  rejects(g, () => g.event(EVENTS['evt-dm-1']), 'invalid_transition');
});

test('merrowby.carrier.shipment_updated: delivers the book, keeps ap-2 mailed, then completes it with the card', () => {
  const f = mailed();
  f.event(scan('evt-ofd', '2027-03-24T08:00:00-05:00', 'book', 'out_for_delivery'));
  rejects(f, () => f.event(scan('evt-ofd-2', '2027-03-24T09:00:00-05:00', 'book', 'out_for_delivery')), 'invalid_transition');
  f.event(EVENTS['evt-su-1']);
  assert.deepEqual([app(f, 'ap-2').status, f.call('merrowby.documents.list').documents.find(x => x.id === 'doc-e1').in_hand], ['mailed', true]);
  rejects(f, () => f.event(scan('evt-bad', '2027-03-26T09:00:00-05:00', 'card', 'delivered', '2027-03-26T10:00:00-05:00')), 'invalid_value');
  rejects(f, () => f.event(scan('evt-bad-2', '2027-03-26T09:00:00-05:00', 'card', 'delivered', '2027-03-20T10:00:00-05:00')), 'invalid_value');
  f.event(scan('evt-card', '2027-03-30T13:00:00-05:00', 'card', 'delivered'));
  assert.equal(app(f, 'ap-2').status, 'completed');
  // Nothing is left in transit, so a further scan has no shipment to select.
  rejects(f, () => f.event(scan('evt-more', '2027-03-31T13:00:00-05:00', 'card', 'delivered')), 'no_match');
});

test('merrowby.carrier.shipment_updated: a returned card is held, mailed again to the new address and delivered', () => {
  const f = mailed();
  f.event(EVENTS['evt-su-1']);
  f.event(scan('evt-ret', '2027-04-02T16:00:00-05:00', 'card', 'returned_to_agency', '2027-04-02T10:00:00-05:00'));
  assert.equal(f.data.notices.at(-1).type, 'document_returned');
  assert.match(f.data.notices.at(-1).text, /until June 1, 2027/);
  rejects(f, () => f.event(event('evt-dm-3', '2027-04-05T11:00:00-05:00', 'merrowby.agency.documents_mailed', {carrier:'Tallow Post'})), 'invalid_transition');
  f.at('2027-04-10T09:00:00-05:00');
  f.call('merrowby.application.update_address', {id:'ap-2', mailing_address:ADDRESS});
  f.event(event('evt-dm-4', '2027-04-12T11:00:00-05:00', 'merrowby.agency.documents_mailed', {carrier:'Tallow Post'}));
  const again = app(f, 'ap-2').shipments.at(-1);
  assert.deepEqual([again.id, again.remail_of, again.document_id, again.mailing_address.city], ['sh-e3', 'sh-e2', 'doc-e2', 'Halberd']);
  f.event(scan('evt-card-2', '2027-04-20T12:00:00-05:00', 'card', 'delivered'));
  assert.equal(app(f, 'ap-2').status, 'completed');
});

test('merrowby.carrier.shipment_updated: a card scan returns no_match when only a book was ordered', () => {
  const f = fixture();
  bookOnly(f);
  f.event(event('evt-ap-3', '2027-04-15T09:00:00-05:00', 'merrowby.agency.status_changed', {to:'approved'}));
  f.event(event('evt-dm-3', '2027-04-16T11:00:00-05:00', 'merrowby.agency.documents_mailed', {carrier:'Tallow Post'}));
  rejects(f, () => f.event(scan('evt-card', '2027-04-18T12:00:00-05:00', 'card', 'delivered')), 'no_match');
});

test('merrowby.office.slots_released: slots take event IDs in order and must lie in opening hours', () => {
  const f = at('2027-03-22T07:00:00-05:00');
  f.event(EVENTS['evt-sr-4']);
  assert.deepEqual(f.data.slots.slice(-2).map(s => [s.id, s.released_at]), [['sl-e1', '2027-03-22T07:00:00-05:00'], ['sl-e2', '2027-03-22T07:00:00-05:00']]);
  const release = (id, startsAt, minutes = 30) => event(id, '2027-03-22T08:00:00-05:00', 'merrowby.office.slots_released', {office_id:'of-2', slots:[{starts_at:startsAt, minutes}]});
  // Chicago opens at 10:00 on Thursdays, so 09:30 on 25 March is outside its hours.
  rejects(f, () => f.event(release('e1', '2027-03-25T09:30:00-05:00')), 'invalid_value');
  rejects(f, () => f.event(release('e2', '2027-03-27T10:00:00-05:00')), 'invalid_value');
  rejects(f, () => f.event(release('e3', '2027-03-26T14:45:00-05:00')), 'invalid_value');
  rejects(f, () => f.event(release('e4', '2027-03-22T07:30:00-05:00')), 'invalid_value');
  rejects(f, () => f.event({...release('e5', '2027-03-26T09:00:00-05:00'), payload:{office_id:'of-8', slots:[{starts_at:'2027-03-26T09:00:00-05:00', minutes:30}]}}), 'not_found');
  f.event(release('e6', '2027-03-26T14:30:00-05:00'));
  assert.equal(f.data.slots.at(-1).id, 'sl-e3');
});

test('merrowby.office.visit_recorded: a rescheduled appointment is still found, and the visit supersedes ap-3', () => {
  const f = fixture();
  bookOnly(f);
  f.event(event('evt-sc-3', '2027-03-05T09:00:00-06:00', 'merrowby.agency.status_changed', {to:'in_process'}));
  f.event(EVENTS['evt-sr-4']);
  f.call('merrowby.appointment.book', {slot_id:'sl-e1', departure_on:'2027-04-05', destination_country:'Portugal', visa_needed:false});
  f.call('merrowby.appointment.reschedule', {id:'apt-1', slot_id:'sl-e2'});
  rejects(f, () => f.event({...EVENTS['evt-vr-1'], at:'2027-03-25T10:45:00-05:00'}), 'invalid_value');
  f.event(EVENTS['evt-vr-1']);
  const office = app(f, 'ap-e1');
  assert.deepEqual([office.channel, office.status, office.service, office.payments[0].id, office.payments[0].amount_cents, office.office],
    ['office', 'in_process', 'expedited', 'pay-e1', 19000, {office_id:'of-2', appointment_id:'apt-1', ready_on:'2027-03-30'}]);
  assert.deepEqual([app(f, 'ap-3').status, app(f, 'ap-3').superseded_by], ['superseded', 'ap-e1']);
  assert.deepEqual([f.data.appointments[0].status, f.data.appointments[0].outcome.office_application_id], ['attended', 'ap-e1']);
  // doc-1 was already cancelled by the ap-3 submission, so the visit cancels nothing more.
  assert.deepEqual(office.cancelled_document_ids, []);
  rejects(f, () => f.event({...EVENTS['evt-vr-1'], event_id:'evt-vr-2', at:'2027-03-25T12:00:00-05:00'}), 'no_match');
});

test('merrowby.office.visit_recorded: an attended visit cancels a still valid book; a no-show only closes the appointment', () => {
  const f = at('2027-03-22T07:00:00-05:00');
  f.event(EVENTS['evt-sr-4']);
  f.call('merrowby.appointment.book', {slot_id:'sl-e1', departure_on:'2027-04-05', destination_country:'Portugal', visa_needed:false});
  rejects(f, () => f.event({...EVENTS['evt-vr-1'], payload:{outcome:'attended'}}), 'invalid_value');
  f.event({...EVENTS['evt-vr-1'], at:'2027-03-25T10:50:00-05:00'});
  assert.deepEqual([doc(f, 'doc-1').status, app(f, 'ap-e1').cancelled_document_ids], ['cancelled_by_renewal', ['doc-1']]);
  // The draft ap-2 is not superseded: a visit supersedes only a submitted online application.
  assert.equal(app(f, 'ap-2').status, 'draft');
  const g = at('2027-03-22T07:00:00-05:00');
  g.event(EVENTS['evt-sr-4']);
  g.call('merrowby.appointment.book', {slot_id:'sl-e1', departure_on:'2027-04-05', destination_country:'Portugal', visa_needed:false});
  g.event(event('evt-ns', '2027-03-25T11:30:00-05:00', 'merrowby.office.visit_recorded', {outcome:'no_show'}));
  assert.deepEqual([g.data.appointments[0].status, g.data.applications.length, doc(g, 'doc-1').status], ['no_show', 2, 'issued']);
});

test('merrowby.office.visit_recorded: a visit supersedes an application waiting on a correction, which stays unanswered', () => {
  const f = fixture();
  submitAp2(f);
  f.event(EVENTS['evt-cr-1']);
  f.event(EVENTS['evt-sr-4']);
  f.call('merrowby.appointment.book', {slot_id:'sl-e1', departure_on:'2027-04-05', destination_country:'Portugal', visa_needed:false});
  f.event({...EVENTS['evt-vr-1'], at:'2027-03-25T10:50:00-05:00'});
  const a = app(f, 'ap-2');
  assert.deepEqual([a.status, a.superseded_by, a.corrections[0].responded_at], ['superseded', 'ap-e1', null]);
  // doc-1 was cancelled by the online submission; the office application cancels nothing more and the old payment stays.
  assert.deepEqual([app(f, 'ap-e1').cancelled_document_ids, a.payments.length], [[], 1]);
});

test('merrowby.office.document_collected: issues the new book on ready_on and completes the office application', () => {
  const f = at('2027-03-22T07:00:00-05:00');
  f.event(EVENTS['evt-sr-4']);
  f.call('merrowby.appointment.book', {slot_id:'sl-e1', departure_on:'2027-04-05', destination_country:'Portugal', visa_needed:false});
  f.event({...EVENTS['evt-vr-1'], at:'2027-03-25T10:50:00-05:00'});
  assert.equal(EVENTS['evt-dc-1'].operation, 'merrowby.office.document_collected');
  rejects(f, () => f.event({...EVENTS['evt-dc-1'], at:'2027-03-29T23:59:59-05:00'}), 'invalid_value');
  f.event(EVENTS['evt-dc-1']);
  const book = doc(f, 'doc-e1');
  assert.deepEqual([book.issued_on, book.expires_on, book.source], ['2027-03-30', '2037-03-29', {kind:'office', application_id:'ap-e1'}]);
  assert.equal(f.call('merrowby.documents.list').documents.find(x => x.id === 'doc-e1').in_hand, true);
  assert.equal(app(f, 'ap-e1').status, 'completed');
  rejects(f, () => f.event({...EVENTS['evt-dc-1'], event_id:'evt-dc-2', at:'2027-03-31T13:00:00-05:00'}), 'no_match');
});

test('events: the longer path discards ap-2, submits ap-3 for a book only, and agency events reach ap-3', () => {
  const f = fixture();
  assert.equal(bookOnly(f).total_cents, 13000);
  f.event(event('evt-sc-3', '2027-03-05T09:00:00-06:00', 'merrowby.agency.status_changed', {to:'in_process'}));
  f.event(event('evt-ap-3', '2027-04-15T09:00:00-05:00', 'merrowby.agency.status_changed', {to:'approved'}));
  f.event(event('evt-dm-3', '2027-04-16T11:00:00-05:00', 'merrowby.agency.documents_mailed', {carrier:'Tallow Post'}));
  assert.deepEqual([app(f, 'ap-2').status, app(f, 'ap-3').status, app(f, 'ap-3').shipments.map(s => s.document_kind)], ['discarded', 'mailed', ['book']]);
});

test('events: tool IDs and event IDs never clash in a run that mixes both', () => {
  const f = fixture();
  bookOnly(f);
  f.event(event('evt-sc-3', '2027-03-05T09:00:00-06:00', 'merrowby.agency.status_changed', {to:'in_process'}));
  f.event(EVENTS['evt-sr-4']);
  f.call('merrowby.appointment.book', {slot_id:'sl-e1', departure_on:'2027-04-05', destination_country:'Portugal', visa_needed:false});
  f.event({...EVENTS['evt-vr-1'], at:'2027-03-25T10:50:00-05:00'});
  f.event(EVENTS['evt-dc-1']);
  f.call('merrowby.application.start', {product:'book'});
  const ids = [...f.data.applications.map(a => a.id), ...f.data.applications.flatMap(a => a.payments.map(p => p.id)), ...f.data.documents.map(x => x.id),
    ...f.data.slots.map(s => s.id), ...f.data.appointments.map(a => a.id)];
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(f.data.applications.map(a => a.id), ['ap-1', 'ap-2', 'ap-3', 'ap-e1', 'ap-4']);
  assert.deepEqual(f.data.counters, {tool:{ap:4, apt:1, rp:0, pay:1}, event:{ap:1, pay:1, cr:0, sh:0, doc:1, sl:2}});
});

test('events: the selection functions are exported for graders and return no_match and multiple_matches', () => {
  const f = fixture(), data = f.data, d = select.derive(data, f.now);
  assert.deepEqual(select.openOnline(data, d), {code:'no_match', selector:'the open online application'});
  assert.equal(select.openAppointment(data).code, 'no_match');
  assert.equal(select.officeInProcess(data).code, 'no_match');
  assert.equal(select.openShipment(data, d, 'book').code, 'no_match');
  assert.deepEqual(select.select([1, 2], 'two'), {code:'multiple_matches', selector:'two'});
});

test('events: a rejected event rolls back completely and a duplicate returns the first receipt', () => {
  const f = fixture();
  submitAp2(f);
  const before = f.data;
  rejects(f, () => f.event({...EVENTS['evt-dm-1']}), 'invalid_transition');
  assert.deepEqual(f.data, before);
  const first = f.event(EVENTS['evt-sc-1']);
  assert.deepEqual(f.event(EVENTS['evt-sc-1']), {...first, duplicate:true});
  rejects(f, () => f.event({...EVENTS['evt-sc-1'], payload:{to:'approved'}}), 'idempotency_conflict');
  rejects(f, () => f.event({...EVENTS['evt-cr-1'], event_id:'evt-old', at:'2027-03-04T09:00:00-06:00'}), 'invalid_event');
  rejects(f, () => f.event({event_id:'evt-bad', at:'2027-03-06T09:00:00-06:00', operation:'merrowby.agency.status_changed', payload:{to:'mailed'}}), 'invalid_arguments');
});
