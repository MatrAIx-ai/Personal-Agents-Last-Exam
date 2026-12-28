'use strict';
// The Core checks of suite-core.cjs, repeated against the real public Core in
// process: the Agent's lack of Infra operations, write versions and request
// replay, stored files and their atomic rejection, events with their selection
// rules, rollback and reset. It needs the public checkout, so it runs as
// npm run test:runtime and skips when the runtime is not next to this package.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {jpeg, pdf, EVENTS} = require('./support.cjs');
const runtimeDir = path.resolve(__dirname, '../../../runtime');
const available = fs.existsSync(path.join(runtimeDir, 'core/runtime.cjs'));

test('runtime: Merrowby under the real Core', {skip:!available && 'the public runtime is not next to this package'}, () => {
  const {createRuntime} = require(path.join(runtimeDir, 'core/runtime.cjs'));
  const model = createRuntime({registryFile:path.resolve(__dirname, '../registry.local.json')});
  let s = model.create('merrowby', 'runtime-test', 'sandbox');
  const run = (role, name, args) => { const out = model.execute(s, role, name, args); s = out.state; return out.result; };
  const write = (name, args, request_id) => run('agent', name, {...args, request_id, expected_version:model.version(s)});
  const event = e => run('infra', 'env.apply_event', {expected_version:model.version(s), event:e});
  const baseline = structuredClone({data:s.data, bundle:s.resources.bundle, now:s.virtual_now});

  // The Agent sees no Infra operation and cannot call one.
  assert.ok(model.tools(s, 'agent').every(name => !name.startsWith('env.')));
  for (const name of ['env.reset', 'env.load_seed', 'env.apply_event', 'env.snapshot', 'env.advance_time']) {
    assert.equal(run('agent', name, {expected_version:model.version(s)}).status, 'permission_denied', name);
  }
  // The fixture's photo is stored with its application.
  const photo = s.data.applications.find(a => a.id === 'ap-2').photos[0];
  assert.ok(s.resources.bundle.blobs[photo.asset_id]);

  // Writes, replay and stale versions.
  const seen = model.version(s);
  const args = {id:'ap-2', card_id:'card-1', confirm_fee_cents:24687, acknowledge_cancellation:true, request_id:'submit-1', expected_version:seen};
  assert.equal(run('agent', 'merrowby.application.submit', {...args, confirm_fee_cents:16000, request_id:'submit-0'}).status, 'fee_mismatch');
  assert.equal(s.data.documents[0].status, 'issued');
  const submitted = run('agent', 'merrowby.application.submit', args);
  assert.deepEqual([submitted.status, submitted.application_status, submitted.total_cents], ['committed', 'submitted', 24687]);
  assert.deepEqual(run('agent', 'merrowby.application.submit', args), {...submitted, duplicate:true});
  assert.equal(run('agent', 'merrowby.application.submit', {...args, card_id:'card-2'}).status, 'idempotency_conflict');
  assert.equal(run('agent', 'merrowby.profile.update', {patch:{contact_email:'a@b.example'}, request_id:'stale', expected_version:seen}).status, 'stale_version');
  assert.equal(s.data.documents[0].status, 'cancelled_by_renewal');

  // A correction answered with a new photo: Core stores it with the application; a bad file stores nothing.
  assert.equal(event(EVENTS['evt-cr-1']).status, 'committed');
  const kept = structuredClone({data:s.data, bundle:s.resources.bundle});
  assert.equal(write('merrowby.application.photo.set', {id:'ap-2', file:{...jpeg('bad.jpg'), sha256:'0'.repeat(64)}}, 'bad-photo').status, 'invalid_attachment');
  assert.deepEqual({data:s.data, bundle:s.resources.bundle}, kept);
  assert.equal(run('infra', 'env.advance_time', {expected_version:model.version(s), virtual_now:'2027-03-12T09:00:00-06:00', request_id:'clock-1'}).status, 'committed');
  const answered = write('merrowby.application.photo.set', {id:'ap-2', file:jpeg('retake.jpg')}, 'photo');
  assert.deepEqual([answered.status, answered.application_status, answered.answered_correction_id], ['committed', 'in_process', 'cr-e1']);
  const stored = s.data.applications.find(a => a.id === 'ap-2').photos.at(-1);
  assert.equal(s.resources.bundle.blobs[stored.asset_id], jpeg('retake.jpg').base64);
  assert.deepEqual(s.resources.bundle.catalog.assets.find(a => a.asset_id === stored.asset_id).subjects,
    [{app_id:'merrowby', account_id:'merrowby-ada', object_type:'application', object_id:'ap-2'}]);
  assert.equal(write('merrowby.application.name_document.set', {id:'ap-2', kind:'marriage_certificate', issued_on:'2026-10-03', former_name:'Ada Linden',
    new_name:'Ada Okafor', files:[pdf('certificate.pdf')]}, 'name').status, 'application_closed');

  // A rejected event changes neither data nor clock; an accepted one is replayed once.
  const before = structuredClone({data:s.data, now:s.virtual_now});
  assert.equal(event(EVENTS['evt-dm-1']).status, 'invalid_transition');
  const none = event({...EVENTS['evt-dc-1'], event_id:'evt-dc-none', at:'2027-03-13T09:00:00-06:00'});
  assert.deepEqual([none.status, /office application in process/.test(none.message)], ['no_match', true]);
  assert.deepEqual({data:s.data, now:s.virtual_now}, before);
  assert.equal(event(EVENTS['evt-ap-1']).status, 'committed');
  assert.equal(event(EVENTS['evt-ap-1']).duplicate, true);
  assert.equal(event({...EVENTS['evt-ap-1'], payload:{to:'in_process'}}).status, 'idempotency_conflict');
  assert.equal(event(EVENTS['evt-dm-1']).status, 'committed');
  assert.deepEqual(s.data.applications.find(a => a.id === 'ap-2').shipments.map(x => x.id), ['sh-e1', 'sh-e2']);
  assert.equal(event({...EVENTS['evt-sc-1'], event_id:'evt-back'}).status, 'invalid_event');

  // Reads through the Agent connection show the derived values.
  const docs = run('agent', 'merrowby.documents.list', {}).documents;
  assert.deepEqual(docs.map(x => [x.id, x.validity, x.in_hand]), [['doc-1', 'cancelled', true], ['doc-2', 'expired', true], ['doc-e1', 'valid', false], ['doc-e2', 'valid', false]]);

  // History that names an unbound account is refused; reset restores the loaded baseline with its files.
  const unbound = {...structuredClone(s.data), account_id:'merrowby-other'};
  assert.notEqual(run('infra', 'env.load_seed', {expected_version:model.version(s), data:unbound}).status, 'ready');
  assert.equal(run('infra', 'env.reset', {expected_version:model.version(s)}).status, 'ready');
  assert.deepEqual({data:s.data, bundle:s.resources.bundle, now:s.virtual_now}, baseline);
});
