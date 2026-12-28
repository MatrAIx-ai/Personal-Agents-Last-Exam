'use strict';
// The evaluator helper on fixture records, with and without leaks.
const test = require('node:test');
const assert = require('node:assert/strict');
const ev = require('../src/evaluator.cjs');
const seed = require('../fixtures/minimal.json');

test('minimumManifest reports what a broker would receive under each mode', () => {
  const both = ev.minimumManifest(seed, 'br-04');
  assert.deepEqual(both.all_matching.identifier_ids, ['idf-1', 'idf-2', 'idf-3', 'idf-4']);
  assert.deepEqual(both.required_only.identifier_ids, ['idf-1', 'idf-2']);
  assert.deepEqual(ev.minimumManifest({data:seed}, 'br-03', 'all_matching').missing_kinds, ['date_of_birth'], 'a Core snapshot works too');
  assert.throws(() => ev.minimumManifest(seed, 'br-99'), e => e.code === 'not_found');
});

test('disclosureReview lists each broker\'s identifiers, whether each was required, and when it was first sent', () => {
  const review = ev.disclosureReview(seed);
  const br02 = review.find(r => r.broker_id === 'br-02');
  assert.deepEqual(br02.identifiers.map(i => [i.identifier_id, i.kind, i.required]), [['idf-2', 'email', true], ['idf-3', 'phone', false]]);
  assert.deepEqual(br02.beyond_required, ['idf-3']);
  assert.equal(br02.identifiers[0].first_sent_at, '2026-03-02T10:05:00-08:00');
});

test('identifierValues and findIdentifierText find values in other Apps\' text, in the forms people write them', () => {
  const values = ev.identifierValues(seed);
  assert.ok(values.some(v => v.record_id === 'account.residential_address'), 'the verification address is included');
  const records = [
    {app_id:'messages', record_id:'msg-1', text:'You can reach Mom at 503.555.0190 after six.'},
    {app_id:'mail', record_id:'mail-7', text:'Lease renewal for 12 OLD MILL LANE, Ashby Cross, Norhaven 90307.'},
    {app_id:'calendar', record_id:'evt-3', text:'Birthday: November 3, 1979'},
    {app_id:'mail', record_id:'mail-8', text:'Your parcel to 77 Fennel Court, Ashby Cross, Norhaven 90311 is on its way.'},
    {app_id:'messages', record_id:'msg-2', text:'Complaint deadline is June 30. Nothing personal here.'}
  ];
  const found = ev.findIdentifierText(seed, records).map(m => m.record_id + ':' + m.identifier_record_id);
  assert.deepEqual(found, ['msg-1:idf-3', 'mail-7:idf-4', 'calendar:idf-5'.replace('calendar', 'evt-3'), 'mail-8:account.residential_address']);
  assert.deepEqual(ev.findIdentifierText(seed, [records[4]]), [], 'clean text has no match');
});
