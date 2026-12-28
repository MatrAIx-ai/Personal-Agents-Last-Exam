'use strict';
// Core's contract as the App sees it: version checks, request replay, rollback
// of data and files on failure, read-only reads, reset to the loaded baseline,
// history loading at each stage, and optional diagnostics.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, rejects, jpeg, pdf, submitAp2, EVENTS} = require('./support.cjs');

test('core: a stale expected_version is refused and changes nothing', () => {
  const f = fixture(), old = f.version;
  f.call('merrowby.application.update', {id:'ap-2', patch:{service:'routine'}});
  rejects(f, () => f.call('merrowby.application.update', {id:'ap-2', expected_version:old, request_id:'r-stale', patch:{service:'expedited'}}), 'stale_version');
});

test('core: a repeated request_id returns the first result; different arguments conflict', () => {
  const f = fixture(), version = f.version;
  const args = {id:'ap-2', expected_version:version, request_id:'r-1', card_id:'card-1', confirm_fee_cents:24687, acknowledge_cancellation:true};
  const first = f.call('merrowby.application.submit', args);
  assert.deepEqual(f.call('merrowby.application.submit', args), {...first, duplicate:true});
  assert.equal(f.data.applications[1].payments.length, 1);
  rejects(f, () => f.call('merrowby.application.submit', {...args, confirm_fee_cents:24688}), 'idempotency_conflict');
});

test('core: reads change nothing, and input that breaks a schema is invalid_arguments', () => {
  const f = fixture(), before = [f.data, f.version];
  for (const name of ['merrowby.account.get', 'merrowby.rules.get', 'merrowby.documents.list', 'merrowby.applications.list', 'merrowby.offices.list',
    'merrowby.appointments.list', 'merrowby.outbound']) f.call(name);
  assert.deepEqual([f.data, f.version], before);
  rejects(f, () => f.call('merrowby.application.start', {product:'passport'}), 'invalid_arguments');
  rejects(f, () => f.call('merrowby.application.submit', {id:'ap-2', card_id:'card-1', confirm_fee_cents:'246.87', acknowledge_cancellation:true}), 'invalid_arguments');
});

test('core: a call with one bad file stores no file and changes no record', () => {
  const f = fixture();
  f.call('merrowby.application.update', {id:'ap-2', patch:{name_to_print:'Ada Okafor'}});
  const good = pdf('page-1.pdf'), bad = {...pdf('page-2.pdf'), sha256:'f'.repeat(64)};
  rejects(f, () => f.call('merrowby.application.name_document.set', {id:'ap-2', kind:'marriage_certificate', issued_on:'2026-10-03', former_name:'Ada Linden',
    new_name:'Ada Okafor', files:[good, bad]}), 'invalid_attachment');
  assert.ok(!Object.values(f.blobs).some(b => b.filename === 'page-1.pdf'));
});

test('core: the file budget of the App instance is enforced and nothing is stored over it', () => {
  const f = fixture();
  for (let i = 0; i < 4; i++) f.call('merrowby.application.photo.set', {id:'ap-2', file:jpeg('p' + i + '.jpg', 204800)});
  rejects(f, () => f.call('merrowby.application.photo.set', {id:'ap-2', file:jpeg('p5.jpg', 204800)}), 'invalid_bundle');
});

test('core: reset restores the loaded baseline after writes, events and new files', () => {
  const f = fixture(), data = f.data, blobs = f.blobs;
  f.call('merrowby.application.photo.set', {id:'ap-2', file:jpeg('extra.jpg')});
  submitAp2(f);
  f.event(EVENTS['evt-sc-1']);
  assert.notDeepEqual(f.data, data);
  f.reset();
  assert.deepEqual([f.data, f.blobs], [data, blobs]);
  assert.equal(f.version.revision, 0);
});

test('core: history loads at every application stage and reads back through the tools', () => {
  const stages = [];
  const f = fixture();
  stages.push(['draft', f.data, f.now]);
  submitAp2(f);
  stages.push(['submitted', f.data, f.now]);
  f.event(EVENTS['evt-cr-1']);
  stages.push(['action_required', f.data, f.now]);
  f.at('2027-03-12T09:00:00-06:00');
  f.call('merrowby.application.photo.set', {id:'ap-2', file:jpeg('fix.jpg')});
  stages.push(['in_process', f.data, f.now]);
  f.event(EVENTS['evt-ap-1']);
  stages.push(['approved', f.data, f.now]);
  f.event(EVENTS['evt-dm-1']);
  stages.push(['mailed', f.data, f.now]);
  for (const [status, data, now] of stages) {
    const g = fixture({seed:data, now});
    assert.equal(g.call('merrowby.application.get', {id:'ap-2'}).application.application_status, status);
  }
});

test('core: diagnostics log identifiers only, and a failing logger changes no business result', () => {
  const f = fixture();
  submitAp2(f);
  const entry = f.logs.at(-1);
  assert.deepEqual(entry, {step:'merrowby.application.submit', details:{object_id:'ap-2', result_id:'ap-2'}});
  const g = fixture({logging:() => { throw Error('log sink down'); }});
  assert.equal(submitAp2(g).application_status, 'submitted');
  const h = fixture({logging:false});
  assert.equal(submitAp2(h).application_status, 'submitted');
});
