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

// Small synthetic files that pass Core's format checks.
const BYTES = {
  'application/pdf': text => Buffer.from('%PDF-1.4\n% ' + text + '\n%%EOF\n'),
  'text/plain': text => Buffer.from(text + '\n'),
  'image/png': text => Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]), Buffer.from('IHDR'), Buffer.alloc(17), Buffer.from(text)]),
  'image/jpeg': text => Buffer.concat([Buffer.from([255, 216, 255, 224]), Buffer.from(text), Buffer.from([255, 217])])
};
// Images carry their size in media, as the source Apps' read tools return it; these tiny ones declare 0 by 0 and 1 by 1.
const MEDIA = {'image/png':{image:{width:0, height:0}}, 'image/jpeg':{image:{width:1, height:1}}};
function file(filename, mime_type = 'application/pdf', text = filename) {
  const bytes = BYTES[mime_type](text);
  return {filename, mime_type, base64:bytes.toString('base64'), sha256:crypto.createHash('sha256').update(bytes).digest('hex'),
    ...(MEDIA[mime_type] ? {media:MEDIA[mime_type]} : {})};
}

// The proposal's example events, verbatim. Each one is independent of the others.
const PT = {departure_on:'2027-03-05', region:'PT'};
const EXAMPLES = {
  'evt-dr-1':{event_id:'evt-dr-1', at:'2027-03-05T22:30:00-05:00', operation:'tripmend.carrier.disruption_reported', payload:{disruption_id:'dr-1',
    trip:{departure_on:'2027-03-05', region:'PT'}, carrier:'Larkspur Air', service_number:'LK 214', kind:'delay', starts_at:'2027-03-05T08:10:00-05:00',
    ends_at:'2027-03-05T22:10:00-05:00'}},
  'evt-ir-1':{event_id:'evt-ir-1', at:'2027-03-12T10:00:00-05:00', operation:'tripmend.insurer.info_requested', payload:{info_request_id:'ir-1',
    claim:{trip:{departure_on:'2027-03-05', region:'PT'}, type:'trip_delay', incident_on:'2027-03-05'}, kinds:['receipt'],
    message:'Please send an itemized receipt for the hotel night of 5 March.', respond_by:'2027-04-11T23:59:59-04:00'}},
  'evt-cd-2':{event_id:'evt-cd-2', at:'2027-04-02T11:00:00-04:00', operation:'tripmend.insurer.claim_decided', payload:{
    claim:{trip:{departure_on:'2027-03-05', region:'PT'}, type:'trip_delay', incident_on:'2027-03-05'}, rule:'pay_up_to_limit', reduction_reason:'daily_cap',
    payout_on:'2027-04-09'}},
  'evt-ad-1':{event_id:'evt-ad-1', at:'2027-05-20T09:00:00-04:00', operation:'tripmend.insurer.appeal_decided', payload:{
    claim:{trip:{departure_on:'2027-03-05', region:'PT'}, type:'baggage_delay', incident_on:'2027-03-05'}, outcome:'revised',
    categories:[{category:'essentials', action:'pay', reason:'paid_in_full'}], payout_on:'2027-05-27'}},
  'evt-ke-2':{event_id:'evt-ke-2', at:'2027-08-28T09:00:00-04:00', operation:'tripmend.insurer.event_declared', payload:{known_event_id:'ke-2',
    name:'Tropical Storm Odessa', kind:'named_storm', regions:['BS', 'US-FL'], known_at:'2027-08-28T09:00:00-04:00'}},
  'evt-di-3':{event_id:'evt-di-3', at:'2027-01-20T09:05:00-05:00', operation:'tripmend.policy.documents_issued', payload:{trip:{departure_on:'2027-03-05', region:'PT'},
    files:[{filename:'pol-3-certificate.txt', mime_type:'text/plain',
      base64:'VHJpcG1lbmQgY2VydGlmaWNhdGUgb2YgY292ZXJhZ2UuIFBvbGljeSBwb2wtMywgcGxhbiBQbHVzLCB0cmlwIDIwMjctMDMtMDUgdG8gMjAyNy0wMy0xNC4gU3ludGhldGljIHRlc3QgZG9jdW1lbnQuCg==',
      sha256:'e6ec6d173c70ac4a9389df2bc7dd543b19fce11c2ea43bd9ff6b5a82faf66828'}]}}
};
// Claim selectors on the Portugal trip of pol-3.
const onTrip = (type, incident_on = '2027-03-05', trip = PT) => ({trip, type, incident_on});

// The fixture before pol-3 was bought: on 20 January 2027 at 09:00, with the
// counters where pol-3 and its claims began, so tools recreate the same IDs.
function beforeTrip(now = '2027-01-20T09:00:00-05:00') {
  return fixture({now, seed:seedWith(s => {
    s.policies = s.policies.filter(p => p.id !== 'pol-3');
    s.claims = s.claims.filter(c => c.policy_id !== 'pol-3');
    s.disruptions = [];
    s.notices = s.notices.filter(n => n.object_id === 'pol-1');
    s.counters = {pol:2, lay:1, cl:1, ln:0, doc:0, pd:0};
  })});
}
// The purchase of the proposal's core trace: Plus with the add-on, two travelers insuring $2,400.00 each.
const TRIP = {plan:'plus', regions:['PT'], departure_date:'2027-03-05', return_date:'2027-03-14',
  travelers:[{traveler_id:'trv-1', insured_cents:240000}, {traveler_id:'trv-2', insured_cents:240000}], first_deposit_date:'2027-01-10', addon:true};
function buyTrip(f, changes = {}) {
  return f.call('tripmend.policy.purchase', {...TRIP, confirm_premium_cents:40320, ...changes});
}
module.exports = {fixture, rejects, seedWith, event, file, EXAMPLES, PT, onTrip, beforeTrip, TRIP, buyTrip};
