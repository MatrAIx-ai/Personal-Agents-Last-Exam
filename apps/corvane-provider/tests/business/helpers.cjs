'use strict';
// Helpers that every operation uses: dates.isDate and dates.localDate, the shared date
// check in operations.cjs, and src/ops/shared.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {isDate, localDate} = require('../../src/engine/dates.cjs');
const shared = require('../../src/ops/shared.cjs');
const {fixture} = require('../harness.cjs');

const data = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../fixtures/pages.seed.json'), 'utf8'));
const ctx = {virtual_now: '2026-11-18T09:00:00-07:00'};
const failsWith = (fn, code, pattern) => assert.throws(fn, e => e.code === code && pattern.test(e.message));

test('isDate accepts real calendar days only', () => {
  for (const ok of ['2026-11-18', '2024-02-29', '2026-12-31', '2000-02-29']) assert.equal(isDate(ok), true, ok);
  for (const bad of ['2026-02-29', '2026-13-01', '2026-00-10', '2026-04-31', '1900-02-29', '2026-1-5', '20261118', ' 2026-11-18', 20261118, null]) {
    assert.equal(isDate(bad), false, String(bad));
  }
});

test('localDate gives the calendar date in the time zone', () => {
  assert.equal(localDate('2026-11-18T06:30:00Z', 'America/Phoenix'), '2026-11-17');
  assert.equal(localDate('2026-11-18T07:00:00Z', 'America/Phoenix'), '2026-11-18');
  assert.equal(localDate('2026-07-01T06:59:59Z', 'America/Phoenix'), '2026-06-30');
  assert.equal(localDate('2026-12-31T23:30:00-07:00', 'UTC'), '2027-01-01');
});

test('every operation refuses a malformed date before anything else', () => {
  const run = fixture();
  const r = run.call('members.search', {date_of_birth: '2016-02-30', member_id: 'm-0102'});
  assert.equal(r.status, 'invalid_input');
  assert.equal(r.message, 'Date of birth is not a valid date; write it as YYYY-MM-DD.');
  assert.match(run.call('claims.submit', {member_id: 'nobody', provider_id: 'prov-okafor', date_of_service: '11/18/2026',
    lines: [{procedure_id: 'cleaning', fee_cents: 9000}]}).message, /^Date of service is not a valid date/);
});

test('shared helpers: today, references, views and the defaulted inputs', () => {
  assert.equal(shared.today(ctx, data), '2026-11-18');
  assert.deepEqual(shared.ref(data.procedures, 'crown'), {id: 'crown', name: 'Crown'});
  assert.deepEqual(shared.viewRef(data, 'out-of-network'), {id: 'out-of-network', name: 'Out of network'});
  const varrow = data.plans.find(p => p.id === 'plan-varrow');
  assert.deepEqual(shared.views(data, varrow).map(v => v.name), ['Corvane Broad', 'Corvane Select', 'Out of network']);
  assert.deepEqual(shared.memberRef(shared.findMember(data, 'm-0412')),
    {member_id: 'm-0412', last_name: 'Peña', first_name: 'Sofía', date_of_birth: '2014-05-09'});
  failsWith(() => shared.findMember(data, 'm-9999'), 'not_found', /m-9999/);
  const defaulted = [];
  assert.equal(shared.dateInput(ctx, data, {}, defaulted), '2026-11-18');
  assert.equal(shared.dateInput(ctx, data, {date: '2027-01-04'}, defaulted), '2027-01-04');
  assert.equal(shared.viewInput(data, varrow, {}, defaulted), 'corvane-broad');
  assert.equal(shared.viewInput(data, varrow, {network: 'out-of-network'}, defaulted), 'out-of-network');
  assert.deepEqual(defaulted, ['date', 'network']);
  failsWith(() => shared.viewInput(data, varrow, {network: 'corvane-gold'}, []), 'invalid_input', /corvane-gold/);
});
