'use strict';
// Helpers shared by the suites.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {fixture} = require('./harness.cjs');

// A rejected call or event must name the expected code and leave data, files and version as they were.
function rejects(f, fn, code) {
  const before = [f.data, f.blobs, f.version];
  assert.throws(fn, error => error.code === code || assert.fail('Expected ' + code + ', got ' + error.code + ': ' + error.message));
  assert.deepEqual([f.data, f.blobs, f.version], before);
}
// A variant of the packaged seed, changed by `edit`.
function seedWith(edit) {
  const seed = structuredClone(require('../fixtures/minimal.json'));
  edit(seed);
  return seed;
}
const event = (event_id, at, operation, payload) => ({event_id, at, operation, payload});
const describe = bytes => ({base64:bytes.toString('base64'), sha256:crypto.createHash('sha256').update(bytes).digest('hex')});
// A JPEG of an exact size. Core checks the signature; comment segments pad it to the size.
function jpeg(filename, size = 4096, salt = filename) {
  const head = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]), tail = Buffer.from([0xff, 0xd9]);
  const parts = [head];
  let left = size - head.length - tail.length, first = true;
  while (left > 0) {
    const body = Math.min(left - 4, 65533);
    if (body < 0) throw Error('Size too small for a padded JPEG: ' + size);
    const text = Buffer.alloc(body, 0x20);
    if (first) { Buffer.from(salt).copy(text, 0, 0, Math.min(body, Buffer.byteLength(salt))); first = false; }
    parts.push(Buffer.from([0xff, 0xfe, (body + 2) >> 8, (body + 2) & 255]), text);
    left -= body + 4;
  }
  parts.push(tail);
  const bytes = Buffer.concat(parts);
  assert.equal(bytes.length, size);
  return {filename, mime_type:'image/jpeg', ...describe(bytes), media:{image:{width:400, height:400}}};
}
function pdf(filename, text = filename) {
  return {filename, mime_type:'application/pdf', ...describe(Buffer.from('%PDF-1.4\n% ' + text + ' synthetic test document padding\n%%EOF\n'))};
}
function png(filename) {
  const bytes = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]), Buffer.from('IHDR'), Buffer.alloc(17), Buffer.from(filename)]);
  return {filename, mime_type:'image/png', ...describe(bytes), media:{image:{width:0, height:0}}};
}

// The proposal's example events, recomputed with the published values. Each is independent.
const EVENTS = {
  'evt-sc-1':event('evt-sc-1', '2027-03-05T09:00:00-06:00', 'merrowby.agency.status_changed', {to:'in_process'}),
  'evt-cr-1':event('evt-cr-1', '2027-03-10T10:00:00-06:00', 'merrowby.agency.correction_requested',
    {item:'photo', reason:'shadow_on_face', respond_by:'2027-06-08T23:59:59-05:00'}),
  'evt-ap-1':event('evt-ap-1', '2027-03-19T15:00:00-05:00', 'merrowby.agency.status_changed', {to:'approved'}),
  'evt-dm-1':event('evt-dm-1', '2027-03-22T11:00:00-05:00', 'merrowby.agency.documents_mailed', {carrier:'Tallow Post'}),
  'evt-su-1':event('evt-su-1', '2027-03-24T14:20:00-05:00', 'merrowby.carrier.shipment_updated',
    {document_kind:'book', status:'delivered', scanned_at:'2027-03-24T14:12:00-05:00', location:'Corvane'}),
  'evt-sr-4':event('evt-sr-4', '2027-03-22T07:00:00-05:00', 'merrowby.office.slots_released', {office_id:'of-2',
    slots:[{starts_at:'2027-03-25T10:30:00-05:00', minutes:30}, {starts_at:'2027-03-25T11:00:00-05:00', minutes:30}]}),
  'evt-vr-1':event('evt-vr-1', '2027-03-25T11:40:00-05:00', 'merrowby.office.visit_recorded', {outcome:'attended', ready_on:'2027-03-30'}),
  'evt-dc-1':event('evt-dc-1', '2027-03-30T13:00:00-05:00', 'merrowby.office.document_collected', {})
};

const CARD = 'card-1';
// ap-2 in the fixture asks for a book and a first card, expedited, with fast return: $130 + $30 + $60 + $26.87.
const AP2_TOTAL = 24687;
function submitAp2(f, extra = {}) {
  return f.call('merrowby.application.submit', {id:'ap-2', card_id:CARD, confirm_fee_cents:AP2_TOTAL, acknowledge_cancellation:true, ...extra});
}
// Starts ap-3 for a book only after discarding ap-2, attaches a photo and submits it for $130.00.
function bookOnly(f) {
  f.call('merrowby.application.discard', {id:'ap-2'});
  f.call('merrowby.application.start', {product:'book'});
  f.call('merrowby.application.update', {id:'ap-3', patch:{declarations:{passport_in_hand:true, passport_undamaged:true, lives_in_home_country:true}}});
  f.call('merrowby.application.photo.set', {id:'ap-3', file:jpeg('ap-3.jpg')});
  return f.call('merrowby.application.submit', {id:'ap-3', card_id:CARD, confirm_fee_cents:13000, acknowledge_cancellation:true});
}
// The fixture at a later time.
const at = (now, seed) => fixture({now, ...(seed ? {seed} : {})});
const DECLARED = {passport_in_hand:true, passport_undamaged:true, lives_in_home_country:true};
const ADDRESS = {line1:'77 Wrenfield Court', line2:'Apt 4', city:'Halberd', state:'IL', postal_code:'60921', country:'US'};
module.exports = {fixture, rejects, seedWith, event, jpeg, pdf, png, EVENTS, CARD, AP2_TOTAL, submitAp2, bookOnly, at, DECLARED, ADDRESS};
