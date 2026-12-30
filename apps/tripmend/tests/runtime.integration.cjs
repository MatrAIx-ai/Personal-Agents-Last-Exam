'use strict';
// The Core checks of suite-core.cjs, repeated against the real public Core in
// process: the Agent's lack of Infra operations, write versions and request
// replay, stored files and their atomic rejection, events, rollback and reset.
// It needs the public checkout, so it runs as npm run test:runtime and skips
// when the runtime is not next to this package.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {file, EXAMPLES} = require('./support.cjs');
const runtimeDir = path.resolve(__dirname, '../../../runtime');
const available = fs.existsSync(path.join(runtimeDir, 'core/runtime.cjs'));

test('runtime: Tripmend under the real Core', {skip:!available && 'the public runtime is not next to this package'}, () => {
  const {createRuntime} = require(path.join(runtimeDir, 'core/runtime.cjs'));
  const model = createRuntime({registryFile:path.resolve(__dirname, '../registry.local.json')});
  let s = model.create('tripmend', 'runtime-test', 'sandbox');
  const run = (role, name, args) => { const out = model.execute(s, role, name, args); s = out.state; return out.result; };
  const write = (name, args, request_id) => run('agent', name, {...args, request_id, expected_version:model.version(s)});
  const baseline = structuredClone({data:s.data, bundle:s.resources.bundle, now:s.virtual_now});

  // The Agent sees no Infra operation and cannot call one.
  assert.ok(model.tools(s, 'agent').every(name => !name.startsWith('env.')));
  assert.equal(run('agent', 'env.reset', {expected_version:model.version(s)}).status, 'permission_denied');

  // Writes, replay and stale versions.
  const draft = {policy_id:'pol-3', type:'trip_delay', reason:'carrier_delay', traveler_ids:['trv-2'],
    delay_starts_at:'2027-03-10T09:00:00-05:00', delay_ends_at:'2027-03-10T20:00:00-05:00'};
  const seen = model.version(s);
  const created = run('agent', 'tripmend.claim.create', {...draft, request_id:'create-1', expected_version:seen});
  assert.deepEqual([created.status, created.id], ['committed', 'cl-4']);
  assert.deepEqual(run('agent', 'tripmend.claim.create', {...draft, request_id:'create-1', expected_version:seen}), {...created, duplicate:true});
  assert.equal(run('agent', 'tripmend.claim.create', {...draft, traveler_ids:['trv-1'], request_id:'create-1', expected_version:seen}).status, 'idempotency_conflict');
  assert.equal(run('agent', 'tripmend.claim.withdraw', {id:'cl-2', request_id:'stale', expected_version:seen}).status, 'stale_version');
  assert.equal(s.data.claims.length, 4);

  // Core stores files with the claim as their parent; one bad file stores nothing.
  const kept = structuredClone({data:s.data, bundle:s.resources.bundle});
  const bad = write('tripmend.claim.document.add', {id:'cl-4', files:[{kind:'receipt', file:file('taxi.pdf')},
    {kind:'receipt', file:{...file('meal.pdf'), sha256:'0'.repeat(64)}}]}, 'bad-files');
  assert.equal(bad.status, 'invalid_attachment');
  assert.deepEqual({data:s.data, bundle:s.resources.bundle}, kept);
  assert.equal(write('tripmend.claim.document.add', {id:'cl-4', files:[{kind:'receipt', file:file('taxi.pdf')}]}, 'files').status, 'committed');
  const doc = s.data.claims.find(c => c.id === 'cl-4').documents[0];
  assert.equal(s.resources.bundle.blobs[doc.asset_id], file('taxi.pdf').base64);
  assert.deepEqual(s.resources.bundle.catalog.assets.find(a => a.asset_id === doc.asset_id).subjects,
    [{app_id:'tripmend', account_id:'tripmend-dana', object_type:'claim', object_id:'cl-4'}]);
  // Core grants reads of stored bytes only through a reviewed resource-access registration.
  const registered = fs.existsSync(path.join(runtimeDir, 'registrations/tripmend.json'));
  assert.equal(run('agent', 'tripmend.claim.document.get', {id:'cl-4', document_id:doc.id}).status, registered ? 'ok' : 'not_available');

  // A rejected event changes neither data nor clock; an accepted one is replayed once.
  const before = structuredClone({data:s.data, now:s.virtual_now});
  const {claim, payout_on} = EXAMPLES['evt-cd-2'].payload;
  const over = {...EXAMPLES['evt-cd-2'], payload:{claim, payout_on, categories:[{category:'lodging', action:'pay_up_to', amount_cents:25000, reason:'daily_cap'},
    {category:'meals', action:'deny', reason:'daily_cap'}]}};
  assert.equal(run('infra', 'env.apply_event', {expected_version:model.version(s), event:over}).status, 'over_limit');
  // Events find claims by their contents: an incident date with no open claim matches nothing.
  const elsewhere = {...EXAMPLES['evt-cd-2'], event_id:'evt-cd-none', payload:{...EXAMPLES['evt-cd-2'].payload, claim:{...claim, incident_on:'2027-03-07'}}};
  const none = run('infra', 'env.apply_event', {expected_version:model.version(s), event:elsewhere});
  assert.deepEqual([none.status, /"incident_on":"2027-03-07"/.test(none.message)], ['no_match', true]);
  assert.deepEqual({data:s.data, now:s.virtual_now}, before);
  const event = EXAMPLES['evt-ir-1'];
  assert.equal(run('infra', 'env.apply_event', {expected_version:model.version(s), event}).status, 'committed');
  assert.equal(run('infra', 'env.apply_event', {expected_version:model.version(s), event}).duplicate, true);
  assert.equal(s.data.claims.find(c => c.id === 'cl-2').status, 'info_requested');

  // History that names an unbound account is refused; reset restores the loaded baseline with its files.
  const unbound = {...structuredClone(s.data), account_id:'tripmend-other'};
  assert.notEqual(run('infra', 'env.load_seed', {expected_version:model.version(s), data:unbound}).status, 'ready');
  assert.equal(run('infra', 'env.reset', {expected_version:model.version(s)}).status, 'ready');
  // Core recomputes the quality report after a reset, so the stored bundle is what must match.
  assert.deepEqual({data:s.data, bundle:s.resources.bundle, now:s.virtual_now}, baseline);
});
