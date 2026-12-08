'use strict';
// Every one of the 22 operations and the 6 events, called once with valid input on the page-state
// seed (tests/fixtures/README.md), succeeds through the real plugin: no handler is a placeholder.
// Each call starts from a fresh run, so none depends on another.
const test = require('node:test');
const assert = require('node:assert/strict');
const contract = require('../../src/contract.cjs');
const {pages, PAGES} = require('../harness.cjs');

const CALLS = {
  'practice.get': {},
  'members.search': {member_id: 'm-0412', date_of_birth: '2014-05-09'},
  'eligibility.get': {member_id: 'm-0410'},
  'benefits.summary': {member_id: 'm-0410'},
  'benefits.panel': {member_id: 'm-0410', panel: 'waiting_periods'},
  'procedures.lookup': {member_id: 'm-0410', lines: [{procedure_id: 'periodic-exam'}, {procedure_id: 'crown', tooth: '30'}]},
  'totals.get': {member_id: 'm-0410'},
  'history.list': {member_id: 'm-0410'},
  'estimates.list': {},
  'estimates.get': {estimate_id: 'es-32'},
  'claims.list': {},
  'claims.get': {claim_id: 'cl-201'},
  'threads.list': {},
  'threads.get': {thread_id: 'th-9'},
  'documents.list': {},
  'documents.get': {document_id: 'bk-tessaline'},
  'estimates.request': {member_id: 'm-0410', provider_id: 'prov-okafor', planned_date: '2026-12-15',
    lines: [{procedure_id: 'crown', tooth: '30', fee_cents: 120000}]},
  'estimates.cancel': {estimate_id: 'es-31'},
  'claims.submit': {member_id: 'm-0410', provider_id: 'prov-okafor', date_of_service: '2026-11-18',
    lines: [{procedure_id: 'periodic-exam', fee_cents: 7500}]},
  'claims.void': {claim_id: 'cl-204'},
  'threads.send': {thread_id: 'th-9', text: 'Does the orthodontic maximum count payments to the other office?'},
  'practice.update': {phone: '(602) 555-0199'}
};

const AT = '2026-11-18T10:00:00-07:00';
const EVENTS = {
  'claim.processed': {claim_id: 'cl-204', network: 'corvane-select'},
  'estimate.decided': {estimate_id: 'es-31', network: 'corvane-broad'},
  'service.posted': {member_id: 'm-0410', date: '2026-11-17', procedure_id: 'periodic-exam', tooth: null, allowed_cents: 7000, paid_cents: 7000},
  'coverage.changed': {member_id: 'm-0410', terminated_on: '2026-12-31'},
  'thread.replied': {thread_id: 'th-9', text: 'Yes: every orthodontic payment counts, wherever it was made.'},
  'notice.posted': {notice_id: 'nt-18', title: 'Holiday hours', text: 'Provider Services is closed on December 25, 2026.'}
};

test('each of the 22 operations answers through the real plugin; none is a placeholder', () => {
  assert.deepEqual(Object.keys(CALLS).sort(), contract.OPERATIONS.map(op => op.name).sort());
  for (const op of contract.OPERATIONS) {
    const run = pages();
    const r = run.call(op.name, CALLS[op.name]);
    assert.equal(r.status, op.read_only ? 'ok' : 'committed', op.name + ': ' + JSON.stringify(r));
    assert.deepEqual(run.version, {epoch: 1, revision: op.read_only ? 0 : 1}, op.name);
  }
});

test('each of the 6 events commits through the real plugin and changes the data; none is a placeholder', () => {
  assert.deepEqual(Object.keys(EVENTS).sort(), contract.EVENTS.map(e => e.operation).sort());
  assert.ok(Date.parse(AT) >= Date.parse(PAGES.now), 'events cannot move the clock back');
  for (const e of contract.EVENTS) {
    const run = pages();
    const before = run.data;
    const r = run.event({event_id: 'ev-every-' + e.file, at: AT, operation: e.operation, payload: EVENTS[e.operation]});
    assert.equal(r.status, 'committed', e.operation + ': ' + JSON.stringify(r));
    assert.notDeepEqual(run.data, before, e.operation);
  }
});
