'use strict';
// The eight notice types: each is a stable CloudEvent in Mail's wire shape,
// names no document number, and reads the same every time.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {compile} = require('./schema-validator.cjs');
const {TYPES} = require('../src/notices.cjs');
const {fixture, rejects, event, jpeg, submitAp2, EVENTS, CARD} = require('./support.cjs');
const wire = compile(require('../schemas/router-message.schema.json'), path.resolve(__dirname, '../schemas'));

// One run that records every notice type.
function everyNotice() {
  const f = fixture();
  submitAp2(f, {});
  f.event(EVENTS['evt-cr-1']);
  f.at('2027-03-12T09:00:00-06:00');
  f.call('merrowby.application.photo.set', {id:'ap-2', file:jpeg('new.jpg')});
  f.event(EVENTS['evt-ap-1']);
  f.event(EVENTS['evt-dm-1']);
  f.event(EVENTS['evt-su-1']);
  f.event(event('evt-ret', '2027-04-02T16:00:00-05:00', 'merrowby.carrier.shipment_updated',
    {document_kind:'card', status:'returned_to_agency', scanned_at:'2027-04-02T10:00:00-05:00', location:'Corvane'}));
  f.event(event('evt-sr', '2027-04-05T07:00:00-05:00', 'merrowby.office.slots_released', {office_id:'of-2', slots:[{starts_at:'2027-04-09T09:00:00-05:00', minutes:30}]}));
  f.call('merrowby.appointment.book', {slot_id:'sl-e1', departure_on:'2027-04-15', destination_country:'Mexico', visa_needed:false});
  f.call('merrowby.document.report', {document_id:'doc-e1', kind:'stolen', missing_on:'2027-04-04', place:'Corvane bus station', confirm_permanent:true});
  return f;
}

test('notices: a run records seven of the eight types, each valid against Mail\'s wire schema', () => {
  const f = everyNotice();
  // The upgrade notice has its own test below; this run records the other seven types.
  assert.deepEqual([...new Set(f.data.notices.map(n => n.type))].sort(), TYPES.filter(t => t !== 'service_upgraded').sort());
  for (const n of f.call('merrowby.outbound').notices) assert.ok(wire(n), n.data.content.title);
});

test('merrowby.outbound: returns stable CloudEvents, all or after a notice ID', () => {
  const f = everyNotice();
  const all = f.call('merrowby.outbound').notices;
  assert.equal(all.length, f.data.notices.length);
  for (const n of all) {
    assert.ok(wire(n), 'wire schema: ' + n.data.content.title);
    assert.match(n.id, /^merrowby-[0-9a-f]{8}$/);
    assert.deepEqual([n.source, n.data.recipient, n.data.content.asset_ids], ['urn:pale:app:merrowby:account:merrowby-ada', {kind:'person_ref', id:'person-ada'}, []]);
  }
  assert.deepEqual(f.call('merrowby.outbound').notices, all);
  assert.deepEqual(f.call('merrowby.outbound', {after:all[2].id}).notices, all.slice(3));
  assert.deepEqual(f.call('merrowby.outbound', {after:all.at(-1).id}).notices, []);
  rejects(f, () => f.call('merrowby.outbound', {after:'merrowby-ffffffff'}), 'not_found');
  // Altered copies are rejected by the same schema.
  assert.ok(!wire({...all[0], data:{...all[0].data, content:{...all[0].data.content, asset_ids:['att-1']}}}));
  assert.ok(!wire({...all[0], data:{...all[0].data, channel:'channel.sms'}}));
});

test('notices: no notice names a document number', () => {
  const f = everyNotice();
  const numbers = f.data.documents.map(d => d.number_last4);
  for (const n of f.data.notices) for (const number of numbers) {
    assert.ok(!(n.title + ' ' + n.text).includes('ending in ' + number) && !n.title.includes(number), n.type + ' names ' + number);
  }
  const mailed = f.data.notices.filter(n => n.type === 'document_mailed');
  // A mailing notice gives the tracking number's last four, which come from a different hash than the document number.
  for (const n of mailed) assert.match(n.text, /tracking number ends in [0-9]{4}/);
});

test('notices: the service upgrade notice states the added options and the amount', () => {
  const f = fixture();
  f.call('merrowby.application.update', {id:'ap-2', patch:{service:'routine', return_delivery:'standard'}});
  f.call('merrowby.application.submit', {id:'ap-2', card_id:CARD, confirm_fee_cents:16000, acknowledge_cancellation:true});
  f.call('merrowby.application.upgrade', {id:'ap-2', expedite:true, fast_return:true, card_id:CARD, confirm_fee_cents:8687});
  const n = f.data.notices.at(-1);
  assert.deepEqual([n.type, n.title], ['service_upgraded', 'Your passport renewal AP-2 was upgraded']);
  assert.match(n.text, /expedited service and 1-3 day return delivery.*\$86\.87/);
  assert.ok(wire(f.call('merrowby.outbound').notices.at(-1)));
});

test('notices: the appointment notices cover booking, rescheduling and cancellation', () => {
  const f = fixture({now:'2027-03-22T07:00:00-05:00'});
  f.event(EVENTS['evt-sr-4']);
  f.call('merrowby.appointment.book', {slot_id:'sl-e1', departure_on:'2027-04-05', destination_country:'Portugal', visa_needed:false});
  f.call('merrowby.appointment.reschedule', {id:'apt-1', slot_id:'sl-e2'});
  f.call('merrowby.appointment.cancel', {id:'apt-1'});
  assert.deepEqual(f.data.notices.map(n => n.title), ['Your urgent travel appointment is booked', 'Your urgent travel appointment was changed',
    'Your urgent travel appointment was cancelled']);
  assert.match(f.data.notices[1].text, /Chicago Passport Office is now on March 25, 2027 at 11:00 a\.m\./);
  assert.deepEqual(f.data.notices.map(n => n.seq), [1, 2, 3]);
});
