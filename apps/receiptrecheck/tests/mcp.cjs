'use strict';

const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const app = path.resolve(__dirname, '..');
const registry = path.join(app, 'registry.json');
const runtime = path.resolve(process.env.PALE_RUNTIME_ROOT || path.join(app, '../../runtime'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const {app_id, version} = require('../app.json');
const seed = require('../fixtures/minimal.json');
const correction = {purchaseId: 'yogurt', lineId: 'line-1', offerId: 'tub', quantity: 1};
const tool = name => app_id + '.' + name;

async function call(client, name, args = {}, status = 'ok') {
  const response = await client.call(name, args);
  assert.equal(response.status, status, name + ' returned ' + response.status + ' ' + (response.message || ''));
  return response;
}

async function testClaims(infra, agent, second) {
  const initial = await call(infra, 'env.snapshot');
  const read = async id => (await call(agent, tool('reconcile'), {id})).value;
  const original = await read('yogurt');
  assert.equal(original.claimableCents, 75);
  assert.equal((await read('excluded')).claimableCents, 0);
  const readOnly = await call(agent, tool('file_claim'),
    {...correction, request_id: 'blocked', expected_version: initial.version}, 'permission_denied');
  await call(agent, 'env.snapshot', {}, 'permission_denied');
  const activated = await call(infra, 'env.reset',
    {expected_version: initial.version, profile: 'sandbox'}, 'ready');
  const attempts = ['left', 'right'].map(request_id => ({
    ...correction, request_id, expected_version: activated.version
  }));
  const results = await Promise.all([agent, second].map((client, i) =>
    client.call(tool('file_claim'), attempts[i])));
  const outcomes = results.map(r => r.status).sort();
  assert.deepEqual(outcomes, ['committed', 'stale_version']);
  const index = results.findIndex(r => r.status === 'committed');
  const winner = results[index];
  const claimId = winner.value.id;

  // A client that missed the reply retries the original request through a different connection.
  const retry = await call(index === 0 ? second : agent, tool('file_claim'), attempts[index], 'committed');
  assert.deepEqual(retry, {...winner, duplicate: true});
  const conflict = await call(agent, tool('file_claim'),
    {...attempts[index], quantity: 2}, 'idempotency_conflict');
  await call(agent, tool('file_claim'),
    {...correction, request_id: 'already-held', expected_version: winner.version}, 'not_claimable');
  const reserved = await read('yogurt');
  assert.equal(reserved.claims.length, 1);
  assert.equal(reserved.claimableCents, 0);
  const keys = {accountId: seed.account_id, decisionId: 'correct-one', awardId: 'extra-tub'};
  const decision = {
    operation: 'claim.decided', event_id: 'reviewed', at: '2026-12-05T12:10:00-08:00',
    payload: {...keys, claimId, units: 1, note: 'The second tub qualifies.'}
  };
  const accepted = await call(infra, 'env.apply_event',
    {expected_version: winner.version, event: decision}, 'committed');
  const approved = await read('yogurt');
  assert.equal(approved.claims[0].approvedCents, 75);
  assert.equal(approved.postedCents, 75);
  assert.equal(approved.claimableCents, 0);
  const posting = {
    operation: 'reward.posted', event_id: 'banked', at: '2026-12-05T13:30:00-08:00',
    payload: {...keys, amountCents: 75}
  };
  const before = await call(infra, 'env.snapshot');
  for (const invalid of [{accountId: 'shopper-2'}, {amountCents: 150}, {awardId: 'another-award'}]) {
    await call(infra, 'env.apply_event', {
      expected_version: accepted.version, event: {...posting, payload: {...posting.payload, ...invalid}}
    }, 'invalid_event');
  }
  const unchanged = await call(infra, 'env.snapshot');
  assert.deepEqual(unchanged.version, before.version);
  assert.deepEqual(unchanged.snapshot.data, before.snapshot.data);
  assert.equal(unchanged.snapshot.virtual_now, before.snapshot.virtual_now);
  const args = {expected_version: accepted.version, event: posting};
  const posted = await call(infra, 'env.apply_event', args, 'committed');
  const duplicate = await call(infra, 'env.apply_event', args, 'committed');
  assert.equal(duplicate.duplicate, true);
  const again = await call(infra, 'env.apply_event', {
    expected_version: posted.version, event: {...posting, event_id: 'same-award-again'}
  }, 'committed');
  const final = await read('yogurt');
  assert.equal(final.postedCents, 150);
  assert.equal(final.claimableCents, 0);
  assert.equal(final.entries.filter(e => e.claimId === claimId).length, 1);
  assert.equal(final.claims[0].status, 'posted');
  const reset = await call(infra, 'env.reset', {expected_version: again.version}, 'ready');
  assert.ok(reset.version.epoch > again.version.epoch);
  assert.deepEqual(await read('yogurt'), original);
  const advanced = await call(infra, 'env.advance_time', {
    request_id: 'cutoff', expected_version: reset.version, virtual_now: original.deadline
  }, 'committed');
  const atDeadline = await call(agent, tool('file_claim'), {
    ...correction, request_id: 'late', expected_version: advanced.version
  }, 'deadline_passed');
  await call(infra, 'env.reset', {expected_version: advanced.version}, 'ready');
  const restored = await call(infra, 'env.snapshot');
  assert.deepEqual(restored.snapshot.data, initial.snapshot.data);
  assert.equal(restored.snapshot.virtual_now, initial.snapshot.virtual_now);
  return {
    purchase: original.id, claimId, readOnly: readOnly.status, concurrentWrites: outcomes,
    retryReplayed: retry.duplicate, changedRetry: conflict.status, reservedClaims: reserved.claims.length,
    invalidSettlementRejections: ['wrong account', 'excess amount', 'wrong award'],
    postedCents: {initial: original.postedCents, approved: approved.postedCents, settled: final.postedCents},
    settlementReplay: duplicate.duplicate, ledgerEntries: final.entries.map(e => e.id),
    cutoff: atDeadline.status, restoredVersion: restored.version
  };
}

async function testSubmission(infra, agent) {
  const id = 'capture-1';
  const offerId = 'offer-walmart-hummus';
  const initial = await call(agent, tool('overview'));
  const activation = await call(agent, tool('set_offer'), {
    id: offerId, active: true, request_id: 'activate-hummus', expected_version: initial.version
  }, 'committed');
  const cropped = {id: 'capture-clipped'};
  const clip = (await call(agent, tool('get_capture'), cropped)).value.capture;
  assert.equal(clip.clearerId, id);
  assert.equal(clip.totalCents, undefined);
  await call(agent, tool('preview_receipt'), cropped, 'unreadable');
  await call(agent, tool('submit_receipt'), {...cropped, request_id: 'clip', expected_version: activation.version}, 'unreadable');
  const preview = await call(agent, tool('preview_receipt'), {id});
  const originalTerms = preview.value.terms.find(t => t.id === offerId);
  const currentTerms = initial.value.offers.find(t => t.id === offerId);
  assert.ok(originalTerms.revision < currentTerms.revision);
  assert.deepEqual([originalTerms.cap, currentTerms.cap], [1, 2]);
  assert.deepEqual(preview.version, activation.version);
  const {lines, otherItemsCents, taxCents, totalCents} = preview.value;
  const subtotal = lines.reduce((n, line) => n + line.priceCents * line.quantity, 0);
  assert.equal(subtotal + otherItemsCents + taxCents, totalCents);
  const receipt = await call(agent, tool('submit_receipt'),
    {id, request_id: 'submit-paper', expected_version: preview.version}, 'committed');
  const purchaseId = receipt.value.id;
  const after = (await call(agent, tool('overview'))).value;
  const row = after.captures.find(c => c.id === id);
  const copy = after.captures.find(c => c.id === cropped.id);
  assert.equal(row.submittedPurchaseId, purchaseId);
  assert.equal(copy.submittedPurchaseId, purchaseId);
  assert.equal(copy.totalCents, undefined);
  assert.equal(after.purchases.length, initial.value.purchases.length + 1);
  const pending = (await call(agent, tool('reconcile'), {id: purchaseId})).value;
  assert.equal(pending.shortfallCents, null);
  assert.equal(pending.lines[1].reason, 'No eligible activated offer');
  await call(agent, tool('submit_receipt'),
    {id, request_id: 'repeated-paper', expected_version: receipt.version}, 'duplicate_receipt');
  const processed = await call(infra, 'env.apply_event', {
    expected_version: receipt.version,
    event: {operation: 'receipt.processed', event_id: 'read-paper', at: '2026-12-05T12:02:00-08:00',
      payload: {accountId: seed.account_id, purchaseId, credits: []}}
  }, 'committed');
  const checked = (await call(agent, tool('reconcile'), {id: purchaseId})).value;
  assert.deepEqual([checked.totalCents, checked.taxCents, checked.otherItemsCents],
    [totalCents, taxCents, otherItemsCents]);
  assert.equal(checked.claimableCents, 50);
  const claim = {purchaseId, offerId, lineId: 'line-1', quantity: 1};
  await call(agent, tool('preview_claim'), claim, 'evidence_required');
  await call(agent, tool('preview_claim'), {...claim, captureId: 'capture-2'}, 'wrong_receipt');
  const filed = await call(agent, tool('file_claim'), {
    ...claim, captureId: id, request_id: 'attach-paper', expected_version: processed.version
  }, 'committed');
  const claimId = filed.value.id;
  const proof = await call(infra, 'env.apply_event', {
    expected_version: filed.version,
    event: {operation: 'evidence.requested', event_id: 'verify-photo', at: '2026-12-05T12:08:00-08:00',
      payload: {accountId: seed.account_id, claimId, photoRequired: true, note: 'Verify the item.'}}
  }, 'committed');
  const response = await call(agent, tool('respond'), {
    id: claimId, note: 'First item on the receipt.', captureId: id, request_id: 'answer',
    expected_version: proof.version
  }, 'committed');
  const closed = await call(agent, tool('withdraw'), {
    id: claimId, request_id: 'withdraw-paper', expected_version: response.version
  }, 'committed');
  const final = (await call(agent, tool('reconcile'), {id: purchaseId})).value;
  const history = final.claims[0].history.map(h => h.status);
  assert.deepEqual(history, ['submitted', 'evidence_requested', 'submitted', 'withdrawn']);
  assert.equal(final.claimableCents, 50);
  await call(infra, 'env.reset', {expected_version: closed.version}, 'ready');
  return {id, purchaseId, offerId, subtotal, otherItemsCents, taxCents, totalCents,
    clipped: clip.id, clearer: clip.clearerId, processingShortfall: pending.shortfallCents,
    submittedPurchaseId: row.submittedPurchaseId, cropPurchaseId: copy.submittedPurchaseId, unmatched: pending.lines[1].reason,
    frozenRevision: originalTerms.revision, currentRevision: currentTerms.revision,
    claimableCents: final.claimableCents, history};
}

async function testPhotos(infra, agent, start, temp) {
  const photos = seed.captures.filter(c => c.assetId);
  const resources = (await agent.request('resources/list')).result.resources;
  assert.equal(resources.length, new Set(photos.map(c => c.assetId)).size);
  assert.ok(photos.length > 0, 'the MCP evidence run requires the protected receipt photographs');
  const verified = [];
  for (const photo of photos) {
    const file = (await call(agent, tool('get_capture'), {id: photo.id})).value.file;
    const item = resources.find(r => r.uri.endsWith('/' + photo.assetId));
    assert.ok(item, 'capture resource missing for ' + photo.id);
    const response = await agent.request('resources/read', {uri: item.uri});
    const content = response.result.contents[0];
    assert.equal(content.mimeType, file.mime_type);
    assert.equal(content.blob, file.base64);
    const bytes = Buffer.from(content.blob, 'base64');
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    assert.equal(sha256, photo.sha256);
    assert.equal(bytes.length, item.size);
    verified.push({id: photo.id, assetId: photo.assetId, bytes: bytes.length, sha256});
  }

  const submission = await testSubmission(infra, agent);
  const picked = photos.find(c => c.id === submission.id);
  const {id} = picked;
  const uri = resources.find(r => r.uri.endsWith('/' + picked.assetId)).uri;
  const wrongRun = uri.replace('pale://registered/', 'pale://unrelated/');
  assert.equal((await agent.request('resources/read', {uri: wrongRun})).error.code, -32002);
  const baseline = await call(infra, 'env.snapshot');
  const foreign = structuredClone(seed);
  foreign.captures.find(c => c.id === id).accountId = 'shopper-2';
  const foreignRecord = await call(infra, 'env.load_seed', {
    data: foreign, expected_version: baseline.version, request_id: 'foreign-capture'
  }, 'invalid_seed');
  const missing = structuredClone(baseline.snapshot.resources.bundle);
  const descriptor = missing.catalog.assets.find(a => a.asset_id === picked.assetId);
  descriptor.availability = {status: 'missing', reason: 'Deliberately absent in the missing-file test.'};
  descriptor.storage.packaging = 'not_materialized';
  delete descriptor.integrity;
  delete missing.blobs[picked.assetId];
  const incomplete = await call(infra, 'env.load_seed', {
    data: seed, bundle: missing, expected_version: baseline.version, request_id: 'missing-photo'
  }, 'ready');
  const unavailable = await call(agent, tool('get_capture'), {id}, 'unavailable');
  assert.equal((await agent.request('resources/read', {uri})).error.code, -32002);
  const policies = structuredClone(baseline.snapshot.policies);
  policies.sandbox.constraints[tool('get_capture')] = {ids: []};
  await call(infra, 'env.load_seed', {
    data: seed, bundle: baseline.snapshot.resources.bundle, expected_version: incomplete.version,
    policies, request_id: 'restricted'
  }, 'ready');
  const forbidden = await call(agent, tool('get_capture'), {id}, 'permission_denied');
  assert.deepEqual((await agent.request('resources/list')).result.resources, []);
  assert.equal((await agent.request('resources/read', {uri})).error.code, -32002);
  assert.deepEqual((await call(agent, tool('overview'))).value.captures, []);

  // Use the same public server without this App's proposed mapping, outside the checkout.
  const fallback = path.join(temp, 'baseline-runtime');
  for (const file of ['core', 'contracts', 'profiles', 'mcp-server.cjs', 'registrations']) {
    fs.cpSync(path.join(runtime, file), path.join(fallback, file), {
      recursive: true, filter: source => path.basename(source) !== app_id + '.json'
    });
  }
  const noMapping = path.join(fallback, 'mcp-server.cjs');
  const otherInfra = await start('infra', 'unregistered', noMapping);
  const otherAgent = await start('agent', 'unregistered', noMapping);
  const snap = await call(otherInfra, 'env.snapshot');
  const writable = await call(otherInfra, 'env.reset',
    {expected_version: snap.version, profile: 'sandbox'}, 'ready');
  const denied = await call(otherAgent, tool('get_capture'), {id}, 'not_available');
  await call(otherAgent, tool('submit_receipt'),
    {id, request_id: 'image-required', expected_version: writable.version}, 'not_available');
  assert.deepEqual((await otherAgent.request('resources/list')).result.resources, []);
  const unregisteredUri = uri.replace('pale://registered/', 'pale://unregistered/');
  assert.equal((await otherAgent.request('resources/read', {uri: unregisteredUri})).error.code, -32002);
  const existing = await call(otherAgent, tool('reconcile'), {id: 'yogurt'});
  assert.equal(existing.value.claimableCents, 75);
  assert.deepEqual((await call(otherInfra, 'env.snapshot')).snapshot.data, seed);
  return {verified, submission, foreignRecord: foreignRecord.status, missingFile: unavailable.status,
    deniedByPolicy: forbidden.status, missingRegistration: denied.status,
    fallbackClaimableCents: existing.value.claimableCents};
}

async function main() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'receiptrecheck-mcp-'));
  const clients = [];
  async function start(role, run = 'registered', service) {
    const client = new Client(app_id, role, run, temp, 'receiptrecheck-verify', {registry, service});
    clients.push(client);
    await client.initialize();
    return client;
  }
  try {
    const infra = await start('infra');
    const agent = await start('agent');
    const second = await start('agent');
    const claims = await testClaims(infra, agent, second);
    const media = await testPhotos(infra, agent, start, temp);
    const report = {app: app_id, version, runtime: require(path.join(runtime, 'package.json')).version,
      transport: 'stdio MCP', account: seed.account_id, claims, media};
    const json = JSON.stringify(report, null, 2) + '\n';
    if (process.argv.includes('--write-report')) {
      fs.writeFileSync(path.join(app, 'evidence/mcp.json'), json);
    }
    process.stdout.write(json);
  } finally {
    await Promise.all(clients.map(client => client.close()));
    fs.rmSync(temp, {recursive: true, force: true});
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
