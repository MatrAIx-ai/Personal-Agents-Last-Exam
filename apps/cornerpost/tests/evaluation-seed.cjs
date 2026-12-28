'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const APP = path.resolve(__dirname, '..');

module.exports = async function loadEvaluationSeed(infra) {
  const seed = JSON.parse(fs.readFileSync(path.join(APP, 'data/seed.json'), 'utf8'));
  const dataset = JSON.parse(fs.readFileSync(path.join(APP, 'data/dataset.json'), 'utf8'));
  const catalog = JSON.parse(fs.readFileSync(path.join(APP, 'data/catalog.json'), 'utf8'));
  const clock = JSON.parse(fs.readFileSync(path.join(APP, 'data/clock.json'), 'utf8')).initial_time;
  const binding = JSON.parse(fs.readFileSync(path.join(APP, 'fixtures/binding.json'), 'utf8'));
  const policies = JSON.parse(fs.readFileSync(path.join(APP, 'fixtures/policies.json'), 'utf8'));
  const blobs = {};
  for (const a of catalog.assets) {
    blobs[a.asset_id] = fs.readFileSync(path.join(APP, 'data', a.storage.path)).toString('base64');
  }
  const snap = await infra.call('env.snapshot');
  const loaded = await infra.call('env.load_seed', {
    expected_version: snap.version,
    request_id: 'browser-eval-seed',
    virtual_now: clock,
    data: seed,
    binding,
    policies,
    bundle: { dataset, catalog, blobs },
  });
  assert.equal(loaded.status, 'ready');
};
