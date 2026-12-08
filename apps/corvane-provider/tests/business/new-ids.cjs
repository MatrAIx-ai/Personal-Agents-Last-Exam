'use strict';
// A new claim, estimate, thread or service never takes an ID that the seed already uses, whatever the
// seed's numbering: IDs of other kinds with the same prefix, different widths, gaps, suffixes that are
// not numbers, and numbers too long for floating point.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {nextId} = require('../../src/contract.cjs');
const {allIds} = require('../../src/model.cjs');
const {fixture, PAGES} = require('../harness.cjs');

test('nextId counts exactly and pads to the widest number', () => {
  assert.equal(nextId('cl-', ['cl-0099', 'cl-100', 'cl-7']), 'cl-0101');
  assert.equal(nextId('sv-', ['sv-9007199254740992', 'sv-9007199254740993']), 'sv-9007199254740994');
  assert.equal(nextId('th-', ['th-12a', 'th-', 'thread-40', 'th-3']), 'th-4');
});

test('writes and service.posted choose IDs that no record, plan version or practice of the seed uses', () => {
  const seed = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../..', PAGES.seed), 'utf8'));
  // The page-state seed numbers claims cl-201..cl-205, estimates es-31..es-34, threads th-8, th-9 and
  // services sv-2001..sv-2016. Each renamed object takes an ID that counting one kind alone would hand out.
  seed.practice.id = 'th-10';
  seed.plans.find(p => p.id === 'plan-varrow').versions[0].id = 'es-35';
  seed.notices.find(n => n.id === 'nt-17').id = 'sv-2017';
  seed.notices.find(n => n.id === 'nt-16').id = 'cl-0300';
  seed.documents[0].id = 'th-12a';
  const run = fixture({seed, now: PAGES.now});
  const before = new Set(allIds(run.data));

  const claim = run.call('claims.submit', {member_id: 'm-0410', provider_id: 'prov-okafor', date_of_service: '2026-11-18',
    lines: [{procedure_id: 'periodic-exam', fee_cents: 7500}]});
  const estimate = run.call('estimates.request', {member_id: 'm-0410', provider_id: 'prov-okafor', planned_date: '2026-12-15',
    lines: [{procedure_id: 'crown', tooth: '30', fee_cents: 120000}]});
  const thread = run.call('threads.send', {subject: 'Plan year', text: 'When does the plan year start?'});
  const service = run.event({event_id: 'ev-new-id', at: '2026-11-18T10:00:00-07:00', operation: 'service.posted',
    payload: {member_id: 'm-0410', date: '2026-11-17', procedure_id: 'periodic-exam', allowed_cents: 7000, paid_cents: 7000}});
  assert.deepEqual([claim.status, estimate.status, thread.status, service.status], ['committed', 'committed', 'committed', 'committed']);

  const made = [claim.claim.claim_id, estimate.estimate.estimate_id, thread.thread.thread_id, run.data.services.at(-1).id];
  assert.deepEqual(made, ['cl-0301', 'es-36', 'th-11', 'sv-2018']);
  for (const id of made) assert.ok(!before.has(id), id + ' was already used');
  assert.equal(new Set(allIds(run.data)).size, before.size + made.length);
});
