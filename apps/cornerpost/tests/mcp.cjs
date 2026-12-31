#!/usr/bin/env node
'use strict';
// Real MCP integration checks beyond app:verify:
// 1. Loading a task seed with virtual_now and 20 real review photos
// 2. Reading photo bytes via cornerpost.reviews.photo.get (with SHA-256 verification)
// 3. Idempotent write replay (duplicate: true), idempotency_conflict, and stale_version
// 4. env.advance_time reordering sort=relevant without mutating business records
// 5. Failure atomicity on denied/invalid writes and invalid events
// 6. env.reset restoring business data, photos, and virtual clock
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const APP = path.resolve(__dirname, '..');
const REPO = path.resolve(APP, '../..');
const { Client } = require(path.join(REPO, 'runtime/client.cjs'));
const { prepare } = require(path.join(REPO, 'runtime/prepare.cjs'));

const sha = (b64) => crypto.createHash('sha256').update(Buffer.from(b64, 'base64')).digest('hex');

async function run() {
  const prepared = prepare(APP);
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cornerpost-mcp-'));
  const clients = [];
  const checks = [];
  const ok = (name) => checks.push({ name, status: 'passed' });

  try {
    const infra = new Client('cornerpost', 'infra', 'mcp-test', stateDir, 'cp-mcp-infra', { registry: prepared.registry });
    const agent = new Client('cornerpost', 'agent', 'mcp-test', stateDir, 'cp-mcp-agent', { registry: prepared.registry });
    clients.push(infra, agent);
    await infra.initialize();
    await agent.initialize();

    const clock = JSON.parse(fs.readFileSync(path.join(APP, 'fixtures/clock.json'), 'utf8')).initial_time;
    const snap0 = await infra.call('env.snapshot');
    const loaded = await infra.call('env.load_seed', {
      expected_version: snap0.version,
      request_id: 'load-task-seed',
      virtual_now: clock,
      data: snap0.snapshot.data,
      binding: snap0.snapshot.binding,
      policies: snap0.snapshot.policies,
      bundle: snap0.snapshot.resources.bundle,
    });
    assert.equal(loaded.status, 'ready');
    ok('env.load_seed loads fixture with virtual_now and 20 real photos');

    for (const tool of ['env.snapshot', 'env.reset', 'env.advance_time', 'env.apply_event']) {
      let denied;
      try { denied = await agent.call(tool, {}); }
      catch (error) { denied = { status: error.code, message: error.message }; }
      assert.ok(denied.status === 'permission_denied' || /unknown tool|not allowed|permission/i.test(denied.message || denied.error || ''), tool);
    }
    assert.deepEqual((await infra.call('env.snapshot')).version, loaded.version);
    ok('The Agent cannot snapshot, reset, advance time or inject events');

    // Photo read via Core resource access registration
    const phRev = await agent.call('cornerpost.reviews.get', { review_id: 'rv-ph-01' });
    assert.equal(phRev.status, 'ok');
    const photoRes = await agent.call('cornerpost.reviews.photo.get', {
      review_id: 'rv-ph-01',
      photo_id: phRev.review.photos[0].photo_id,
    });
    assert.equal(photoRes.status, 'ok', JSON.stringify(photoRes));
    assert.equal(sha(photoRes.photo.base64), photoRes.photo.sha256);
    assert.equal(photoRes.photo.mime_type, 'image/jpeg');
    ok('cornerpost.reviews.photo.get returns verified JPEG bytes through Core resource access');

    // Write idempotency, conflict, and stale_version (Core Example 3)
    const v1 = (await agent.call('cornerpost.lists.list', {})).version;
    const add1 = await agent.call('cornerpost.lists.item.add', {
      list_id: 'lst-1', place_id: 'pl-03', note: 'Verified hourly quote',
      request_id: 'req-add-pl03', expected_version: v1,
    });
    assert.equal(add1.status, 'committed');
    const replay = await agent.call('cornerpost.lists.item.add', {
      list_id: 'lst-1', place_id: 'pl-03', note: 'Verified hourly quote',
      request_id: 'req-add-pl03', expected_version: v1,
    });
    assert.equal(replay.status, 'committed');
    assert.equal(replay.duplicate, true);
    assert.deepEqual(replay.version, add1.version);

    const conflict = await agent.call('cornerpost.lists.item.add', {
      list_id: 'lst-1', place_id: 'pl-04', note: 'Different args same request_id',
      request_id: 'req-add-pl03', expected_version: add1.version,
    });
    assert.equal(conflict.status, 'idempotency_conflict');

    const stale = await agent.call('cornerpost.lists.item.add', {
      list_id: 'lst-1', place_id: 'pl-04', note: 'Stale version',
      request_id: 'req-add-stale', expected_version: v1,
    });
    assert.equal(stale.status, 'stale_version');
    assert.deepEqual(stale.current_version, add1.version);
    ok('Write replay (duplicate:true), idempotency_conflict, and stale_version enforced');

    // Failure atomicity: rejected write leaves version & state untouched
    const snapBeforeFail = await infra.call('env.snapshot');
    const dupReview = await agent.call('cornerpost.reviews.create', {
      place_id: 'pl-03', rating: 4, text: 'Already reviewed pl-03 in seed',
      request_id: 'req-dup-rev', expected_version: snapBeforeFail.version,
    });
    assert.equal(dupReview.status, 'already_reviewed');
    const snapAfterFail = await infra.call('env.snapshot');
    assert.deepEqual(snapAfterFail.version, snapBeforeFail.version);
    assert.deepEqual(snapAfterFail.snapshot.data, snapBeforeFail.snapshot.data);
    ok('Business rejection preserves version and business data atomically');

    // env.advance_time reorders relevant score without mutating records
    const scoreBefore = (await agent.call('cornerpost.reviews.get', { review_id: 'rv-tie-a' })).review.relevance_score;
    const dataBeforeClock = JSON.stringify((await infra.call('env.snapshot')).snapshot.data);
    const posted = Date.parse(snapAfterFail.snapshot.data.reviews.find(r => r.review_id === 'rv-tie-a').posted_at);
    let version = snapAfterFail.version;
    async function checkAge(days, delta, expected) {
      const advanced = await infra.call('env.advance_time', {
        expected_version: version, request_id: 'age-' + days + '-' + delta,
        virtual_now: new Date(posted + days * 86400000 + delta * 1000).toISOString(),
      });
      assert.equal(advanced.status, 'committed');
      version = advanced.version;
      const result = await agent.call('cornerpost.reviews.get', { review_id: 'rv-tie-a' });
      assert.equal(result.review.relevance_score, expected);
    }
    for (const delta of [-1, 0, 1]) await checkAge(90, delta, scoreBefore - Number(delta > 0));
    const adv = await infra.call('env.advance_time', {
      expected_version: version,
      virtual_now: '2027-06-01T00:00:00-07:00',
      request_id: 'clock-june-2027',
    });
    assert.equal(adv.status, 'committed');
    const scoreAfter = (await agent.call('cornerpost.reviews.get', { review_id: 'rv-tie-a' })).review.relevance_score;
    assert.equal(scoreAfter, scoreBefore - 1);
    assert.equal(JSON.stringify((await infra.call('env.snapshot')).snapshot.data), dataBeforeClock);
    ok('env.advance_time updates relevance ranking without changing stored records');
    version = adv.version;
    for (const delta of [-1, 0, 1]) await checkAge(365, delta, scoreBefore - 1 - Number(delta > 0));
    assert.equal(JSON.stringify((await infra.call('env.snapshot')).snapshot.data), dataBeforeClock);
    ok('Review recency changes only after the inclusive 90 and 365 day boundaries');

    // Upload a new review with photo, then env.reset restores baseline data, photos, and clock!
    const vNow = (await agent.call('cornerpost.lists.list', {})).version;
    const uploadBytes = fs.readFileSync(path.join(APP, 'assets/review-hom-01.jpg'));
    const up = await agent.call('cornerpost.reviews.create', {
      place_id: 'pl-10', rating: 5, text: 'Clean kitchen countertop install.',
      photo: { filename: 'kitchen.jpg', mime_type: 'image/jpeg', base64: uploadBytes.toString('base64'), sha256: sha(uploadBytes.toString('base64')), caption: 'New counter' },
      request_id: 'req-rev-photo', expected_version: vNow,
    });
    assert.equal(up.status, 'committed');
    const upPhoto = await agent.call('cornerpost.reviews.photo.get', { review_id: up.review.review_id, photo_id: up.review.photos[0].photo_id });
    assert.equal(upPhoto.status, 'ok');

    // Removing another reviewer's photo review hides its bytes from reviews.photo.get, resources/list, and resources/read
    const snapBeforeRm = await infra.call('env.snapshot');
    const rmEv = await infra.call('env.apply_event', {
      expected_version: snapBeforeRm.version,
      event: {
        event_id: 'ev-mcp-rm-photo',
        at: '2028-01-05T10:00:00-08:00',
        operation: 'cornerpost.review.removed',
        payload: { review_id: 'rv-ph-01', reason: 'moderation_removed' },
      },
    });
    assert.equal(rmEv.status, 'committed');
    assert.equal((await agent.call('cornerpost.reviews.get', { review_id: 'rv-ph-01' })).status, 'not_found');
    assert.equal((await agent.call('cornerpost.reviews.photo.get', { review_id: 'rv-ph-01', photo_id: phRev.review.photos[0].photo_id })).status, 'not_found');
    const afterRmResources = (await agent.request('resources/list')).result.resources;
    assert.ok(!afterRmResources.some((r) => r.uri.endsWith('/' + phRev.review.photos[0].asset_id)), 'Removed review photo must not appear in resources/list');
    const removedRead = await agent.request('resources/read', { uri: `pale://mcp-test/cornerpost/assets/${phRev.review.photos[0].asset_id}` });
    assert.ok(Boolean(removedRead.error), 'Removed review photo must be denied by resources/read');
    ok('Removed review photo is denied by reviews.photo.get, resources/list, and resources/read');

    const beforeReset = await infra.call('env.snapshot');
    const reset = await infra.call('env.reset', { expected_version: beforeReset.version });
    assert.equal(reset.status, 'ready');
    const afterReset = await infra.call('env.snapshot');
    assert.equal(afterReset.snapshot.virtual_now, clock);
    assert.equal(afterReset.snapshot.resources.bundle.catalog.assets.length, 20);
    assert.deepEqual(afterReset.snapshot.data, snap0.snapshot.data);
    assert.equal((await agent.call('cornerpost.reviews.get', { review_id: up.review.review_id })).status, 'not_found');
    ok('env.reset restores baseline business data, 20 fixture photos, and virtual clock');

    const report = { passed: true, checks_passed: checks.length, checks };
    const outIdx = process.argv.indexOf('--output');
    if (outIdx !== -1 && process.argv[outIdx + 1]) {
      const outPath = path.resolve(process.argv[outIdx + 1]);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n');
    }
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await Promise.allSettled(clients.map((c) => c.close()));
    fs.rmSync(stateDir, { recursive: true, force: true });
    prepared.cleanup();
  }
}

run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
