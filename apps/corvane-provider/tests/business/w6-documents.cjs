'use strict';
// T17 [W6], Documents and notices: documents.list and documents.get, and a notice posted by the
// notice.posted event (t17-notices.cjs tests the event itself).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {fixture, pages, PAGES} = require('../harness.cjs');

const readSeed = () => JSON.parse(fs.readFileSync(path.resolve(__dirname, '../..', PAGES.seed), 'utf8'));
const TESSALINE = {id: 'plan-tessaline', name: 'Tessaline Schools Dental PPO'};

test('T17 documents.list gives the booklets in plan order and the notices newest first', () => {
  const r = pages('scenario').call('documents.list');
  assert.equal(r.status, 'ok');
  assert.deepEqual(r.booklets, [{document_id: 'bk-tessaline', title: 'Tessaline Schools Dental PPO plan booklet', plan: TESSALINE}]);
  assert.deepEqual(r.notices, [
    {notice_id: 'nt-17', title: 'Provider Services holiday hours', posted_at: '2026-11-02T08:00:00-07:00'},
    {notice_id: 'nt-16', title: 'Estimate requests answered within 10 business days', posted_at: '2026-10-01T08:00:00-07:00'}
  ]);
  // Booklets follow plans[], whatever the order of documents[].
  const seed = readSeed();
  seed.documents.unshift({id: 'bk-varrow', plan_id: 'plan-varrow', title: 'Varrow Freight Dental Plan booklet',
    sections: [{heading: 'Who is covered', text: 'Employees of Varrow Freight, their spouses and their children.'}]});
  assert.deepEqual(fixture({seed, now: PAGES.now}).call('documents.list').booklets.map(b => [b.document_id, b.plan.id]),
    [['bk-tessaline', 'plan-tessaline'], ['bk-varrow', 'plan-varrow']]);
  // The fixture has no booklet.
  assert.deepEqual(fixture().call('documents.list').booklets, []);
});

test('T17 a notice posted by notice.posted comes first in documents.list and opens with documents.get', () => {
  const run = pages();
  const r = run.event({event_id: 'ev-notice-1', at: '2026-11-18T10:00:00-07:00', operation: 'notice.posted',
    payload: {notice_id: 'nt-18', title: 'New mailing address for paper claims', text: 'Paper claims go to PO Box 4410 from December 1, 2026.'}});
  assert.equal(r.status, 'committed');
  const notices = run.call('documents.list').notices;
  assert.deepEqual(notices.map(n => n.notice_id), ['nt-18', 'nt-17', 'nt-16']);
  assert.deepEqual(notices[0], {notice_id: 'nt-18', title: 'New mailing address for paper claims', posted_at: '2026-11-18T10:00:00-07:00'});
  assert.deepEqual(run.call('documents.get', {document_id: 'nt-18'}).document, {document_id: 'nt-18', kind: 'notice',
    title: 'New mailing address for paper claims', plan: null, posted_at: '2026-11-18T10:00:00-07:00', sections: [],
    text: 'Paper claims go to PO Box 4410 from December 1, 2026.'});
});

test('T17 documents.get opens a booklet with its sections or a notice with its text; any other ID is not_found', () => {
  const run = pages('scenario');
  const stored = run.data.documents.find(d => d.id === 'bk-tessaline');
  const booklet = run.call('documents.get', {document_id: 'bk-tessaline'}).document;
  assert.deepEqual(booklet, {document_id: 'bk-tessaline', kind: 'booklet', title: 'Tessaline Schools Dental PPO plan booklet',
    plan: TESSALINE, posted_at: null, sections: stored.sections, text: null});
  assert.deepEqual(booklet.sections.map(s => s.heading), ['Who is covered', 'Your benefit year', 'Networks', 'Orthodontics']);
  assert.deepEqual(run.call('documents.get', {document_id: 'nt-16'}).document, {document_id: 'nt-16', kind: 'notice',
    title: 'Estimate requests answered within 10 business days', plan: null, posted_at: '2026-10-01T08:00:00-07:00', sections: [],
    text: 'From October 1, 2026, Corvane answers pre-treatment estimate requests within 10 business days. An answered estimate is valid for 180 days.'});
  for (const id of ['bk-varrow', 'cl-201', 'plan-tessaline']) {
    const missing = run.call('documents.get', {document_id: id});
    assert.equal(missing.status, 'not_found', id);
    assert.equal(missing.message, 'No booklet or notice has the ID ' + id + '.');
  }
});
