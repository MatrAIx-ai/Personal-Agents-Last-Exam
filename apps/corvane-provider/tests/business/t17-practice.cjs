'use strict';
// T17 [W6], practice details: practice.get and practice.update.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, pages} = require('../harness.cjs');

test('T17 practice.get returns the details, the providers, the change history, Corvane, today and the time zone', () => {
  const r = pages('scenario').call('practice.get');
  assert.equal(r.status, 'ok');
  assert.equal(r.practice.practice_id, 'pr-quellwood');
  assert.equal(r.practice.phone, '(602) 555-0188');
  assert.deepEqual(r.practice.providers.map(p => p.id), ['prov-okafor', 'prov-lindqvist']);
  assert.deepEqual(r.practice.changes, [{at: '2026-06-02T11:15:00-07:00',
    fields: [{field: 'contact_name', old_value: 'Marisol Vega', new_value: 'Rhea Castillo'}]}]);
  assert.deepEqual(r.insurer, {name: 'Corvane', provider_services_phone: '1-800-555-0142'});
  assert.equal(r.today, '2026-11-18');
  assert.equal(r.timezone, 'America/Phoenix');
});

test('T17 today is the virtual clock\'s date in the portal time zone', () => {
  assert.equal(fixture({now: '2026-11-19T05:30:00Z'}).call('practice.get').today, '2026-11-18');
  assert.equal(fixture({now: '2026-11-19T07:00:00Z'}).call('practice.get').today, '2026-11-19');
});

test('T17 practice.update changes the phone and records the old and new value', () => {
  const run = pages();
  const r = run.call('practice.update', {phone: ' (602) 555-0177 '});
  assert.equal(r.status, 'committed');
  assert.equal(r.practice.phone, '(602) 555-0177');
  assert.deepEqual(r.practice.changes[0], {at: run.now,
    fields: [{field: 'phone', old_value: '(602) 555-0188', new_value: '(602) 555-0177'}]});
  assert.equal(r.practice.changes.length, 2);
  assert.deepEqual(run.call('practice.get').practice, r.practice);
  assert.deepEqual(run.version, {epoch: 1, revision: 1});
});

test('T17 every given field is recorded in one entry, in field order, even when unchanged', () => {
  const run = fixture();
  const r = run.call('practice.update', {contact_name: 'Ines Duarte', phone: '(602) 555-0188'});
  assert.deepEqual(r.practice.changes, [{at: run.now, fields: [
    {field: 'phone', old_value: '(602) 555-0188', new_value: '(602) 555-0188'},
    {field: 'contact_name', old_value: 'Rhea Castillo', new_value: 'Ines Duarte'}]}]);
});

test('T17 invalid details are refused with invalid_input and nothing changes', () => {
  const run = fixture();
  const before = run.data;
  const cases = [
    [{}, /at least one/],
    [{phone: '555-0177'}, /10 digits/],
    [{phone: '602 555 0177 ext 4'}, /only digits/],
    [{address: '   '}, /Address cannot be blank/],
    [{contact_name: 'x'.repeat(101)}, /at most 100/],
    [{phone: '(602) 555-0177', address: 'y'.repeat(201)}, /at most 200/]
  ];
  for (const [args, message] of cases) {
    const r = run.call('practice.update', args);
    assert.equal(r.status, 'invalid_input', JSON.stringify(args));
    assert.match(r.message, message);
    assert.equal(r.applied, false);
  }
  assert.deepEqual(run.data, before);
  assert.deepEqual(run.version, {epoch: 1, revision: 0});
});

test('T17 the list of providers cannot be changed', () => {
  const run = fixture();
  const before = run.data;
  const r = run.call('practice.update', {phone: '(602) 555-0177', providers: [{id: 'prov-new', name: 'Dr. New'}]});
  assert.equal(r.status, 'invalid_arguments');
  assert.equal(run.call('practice.update', {name: 'Another Practice'}).status, 'invalid_arguments');
  assert.deepEqual(run.data, before);
});

test('T17 practice.update is a write: profile, receipts and version apply', () => {
  assert.equal(fixture({profile: 'scenario'}).call('practice.update', {phone: '(602) 555-0177'}).status, 'permission_denied');
  const run = fixture();
  const args = {phone: '(602) 555-0177', request_id: 'save-1', expected_version: {epoch: 1, revision: 0}};
  const first = run.call('practice.update', args);
  const again = run.call('practice.update', args);
  assert.equal(again.duplicate, true);
  assert.deepEqual({...again, duplicate: undefined}, {...first, duplicate: undefined});
  assert.equal(run.data.practice.changes.length, 1);
  assert.equal(run.call('practice.update', {...args, phone: '(602) 555-0100'}).status, 'idempotency_conflict');
  const stale = run.call('practice.update', {phone: '(602) 555-0100', request_id: 'save-2', expected_version: {epoch: 1, revision: 0}});
  assert.equal(stale.status, 'stale_version');
  assert.deepEqual(stale.current_version, {epoch: 1, revision: 1});
});
