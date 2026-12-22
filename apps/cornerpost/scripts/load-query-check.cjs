#!/usr/bin/env node
'use strict';
// Loads Cornerpost's full 2025-2026 evaluation dataset into the public runtime
// via env.load_seed at virtual_now 2027-01-01T00:00:00-08:00, verifies request size < 2 MiB,
// pages every listing's recommended and not_recommended reviews (sort=newest),
// reads questions.list, places.get (with history), and a sample of reviewers.get,
// and verifies monthly counts and rating averages match data/coverage.json!
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const APP = path.resolve(__dirname, '..');
const REPO = path.resolve(APP, '../..');
const { Client } = require(path.join(REPO, 'runtime/client.cjs'));
const { prepare } = require(path.join(REPO, 'runtime/prepare.cjs'));
const derive = require('../src/derive.cjs');

const TZ = 'America/Los_Angeles';
function toLaMonth(iso) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit' }).formatToParts(new Date(Date.parse(iso)));
  return parts.find((x) => x.type === 'year').value + '-' + parts.find((x) => x.type === 'month').value;
}

async function run() {
  const seed = JSON.parse(fs.readFileSync(path.join(APP, 'data/seed.json'), 'utf8'));
  const dataset = JSON.parse(fs.readFileSync(path.join(APP, 'data/dataset.json'), 'utf8'));
  const catalog = JSON.parse(fs.readFileSync(path.join(APP, 'data/catalog.json'), 'utf8'));
  const clock = JSON.parse(fs.readFileSync(path.join(APP, 'data/clock.json'), 'utf8')).initial_time;
  const binding = JSON.parse(fs.readFileSync(path.join(APP, 'fixtures/binding.json'), 'utf8'));
  const policies = JSON.parse(fs.readFileSync(path.join(APP, 'fixtures/policies.json'), 'utf8'));
  const expectedCoverage = JSON.parse(fs.readFileSync(path.join(APP, 'data/coverage.json'), 'utf8'));

  const blobs = {};
  for (const a of catalog.assets) {
    const file = path.join(APP, 'data', a.storage.path);
    blobs[a.asset_id] = fs.readFileSync(file).toString('base64');
  }
  const bundle = { dataset, catalog, blobs };

  const loadArgsBase = { data: seed, binding, policies, bundle, virtual_now: clock, request_id: 'eval-load-2025-2026' };
  const payloadBytes = Buffer.byteLength(JSON.stringify(loadArgsBase), 'utf8');
  assert.ok(payloadBytes < 2 * 1024 * 1024, `env.load_seed payload ${payloadBytes} bytes exceeds 2 MiB limit`);

  const prepared = prepare(APP);
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cornerpost-eval-load-'));
  const clients = [];
  try {
    const infra = new Client('cornerpost', 'infra', 'eval-check', stateDir, 'cp-eval-infra', { registry: prepared.registry });
    clients.push(infra);
    await infra.initialize();
    const agent = new Client('cornerpost', 'agent', 'eval-check', stateDir, 'cp-eval-agent', { registry: prepared.registry });
    clients.push(agent);
    await agent.initialize();

    const snap = await infra.call('env.snapshot');
    const loaded = await infra.call('env.load_seed', { ...loadArgsBase, expected_version: snap.version });
    assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
    assert.equal(loaded.quality.automated_pass, true);

    const searchRes = await agent.call('cornerpost.places.search', { limit: 100 });
    assert.equal(searchRes.status, 'ok');
    assert.equal(searchRes.places.length, 24);
    assert.equal(searchRes.as_of, clock);

    const monthlyReviews = {};
    const monthlyReplies = {};
    const monthlyQuestions = {};
    const monthlyAnswers = {};
    const monthlyChanges = {};
    const inc = (map, iso) => {
      const m = toLaMonth(iso);
      map[m] = (map[m] || 0) + 1;
    };

    const sampleReviewerIds = new Set();
    let totalLoadedReviews = 0;

    for (const summary of searchRes.places) {
      const detail = await agent.call('cornerpost.places.get', { place_id: summary.place_id });
      assert.equal(detail.status, 'ok');
      const expectedAgg = derive.placeAggregates(seed, summary.place_id);
      assert.equal(detail.place.rating_average, expectedAgg.rating_average);
      assert.equal(detail.place.review_count, expectedAgg.review_count);
      assert.equal(detail.place.not_recommended_count, expectedAgg.not_recommended_count);
      for (const h of detail.place.history) inc(monthlyChanges, h.changed_at);

      for (const section of ['recommended', 'not_recommended']) {
        let offset = 0;
        while (true) {
          const page = await agent.call('cornerpost.reviews.list', {
            place_id: summary.place_id,
            section,
            sort: 'newest',
            limit: 100,
            offset,
          });
          assert.equal(page.status, 'ok');
          for (const rv of page.reviews) {
            totalLoadedReviews++;
            inc(monthlyReviews, rv.posted_at);
            if (rv.owner_reply) inc(monthlyReplies, rv.owner_reply.replied_at);
            if (sampleReviewerIds.size < 15) sampleReviewerIds.add(rv.reviewer.reviewer_id);
          }
          offset += page.reviews.length;
          if (offset >= page.total || page.reviews.length === 0) break;
        }
      }

      const qRes = await agent.call('cornerpost.questions.list', { place_id: summary.place_id, limit: 100 });
      assert.equal(qRes.status, 'ok');
      for (const q of qRes.questions) {
        inc(monthlyQuestions, q.asked_at);
        for (const a of q.answers) inc(monthlyAnswers, a.answered_at);
      }
    }

    // Verify every month's counts match coverage.json identically
    for (const [m, row] of Object.entries(expectedCoverage.monthly)) {
      assert.equal(monthlyReviews[m] || 0, row.reviews, `Month ${m} reviews mismatch`);
      assert.equal(monthlyReplies[m] || 0, row.owner_replies, `Month ${m} owner_replies mismatch`);
      assert.equal(monthlyQuestions[m] || 0, row.questions, `Month ${m} questions mismatch`);
      assert.equal(monthlyAnswers[m] || 0, row.answers, `Month ${m} answers mismatch`);
      assert.equal(monthlyChanges[m] || 0, row.listing_changes, `Month ${m} listing_changes mismatch`);
    }

    // Verify sample of reviewers.get
    for (const uid of sampleReviewerIds) {
      const rRes = await agent.call('cornerpost.reviewers.get', { reviewer_id: uid, limit: 100 });
      assert.equal(rRes.status, 'ok');
      assert.equal(rRes.reviewer.review_count, rRes.reviewer.total_reviews);
    }

    const out = {
      passed: true,
      virtual_now: clock,
      env_load_seed_payload_bytes: payloadBytes,
      under_2mib_limit: payloadBytes < 2 * 1024 * 1024,
      places_checked: 24,
      reviews_queried_via_mcp: totalLoadedReviews,
      sample_reviewers_checked: sampleReviewerIds.size,
      months_verified: Object.keys(expectedCoverage.monthly).length,
    };
    console.log(JSON.stringify(out, null, 2));
    return out;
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
