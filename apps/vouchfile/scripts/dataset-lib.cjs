'use strict';
// Shared by scripts/generate-dataset.cjs, scripts/dataset-report.cjs and tests/dataset.test.cjs:
// where the evaluation dataset lives, which records carry a date, and how a date is counted.
//
// Counting rule. Each record is counted once, on the calendar date of its creation instant in the single
// IANA zone America/New_York. The creation instant of each kind is the field named in DATE_FIELD below.
// Writers carry no timestamp and are reported as undated; they are never counted in a month.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const tz = require('../src/timezone.cjs');

const ROOT = path.resolve(__dirname, '..');
const DATASET_DIR = path.join(ROOT, 'datasets/evaluation');
const SMOKE_DIR = path.join(ROOT, 'fixtures/smoke');      // the small hand-written history of the tests and examples
const DEFAULT_SLUG = 'tavish';                          // the package's default seed (app.json)
const COUNTING_ZONE = 'America/New_York';
const WINDOW = {from: '2025-01-01', to: '2026-12-31'};
const MIN_PER_MONTH = 12;

// kind -> [collection in the seed, description of the authoritative date field, accessor]
const DATE_FIELD = {
  document: ['documents', 'created_at', r => r.created_at],
  letter_request: ['requests', 'created_at', r => r.created_at],
  letter: ['letters', 'versions[0].uploaded_at (first upload)', r => r.versions[0].uploaded_at],
  program: ['programs', 'created_at (listed in the account)', r => r.created_at],
  delivery: ['deliveries', 'sent_at', r => r.sent_at],
  notice: ['notices', 'at', r => r.at]
};
const KINDS = Object.keys(DATE_FIELD);

const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const localDate = timestamp => tz.localDate(COUNTING_ZONE, timestamp);

function months() {
  const out = [];
  for (let year = 2025; year <= 2026; year++) for (let month = 1; month <= 12; month++) out.push(year + '-' + String(month).padStart(2, '0'));
  return out;
}
// Every dated record of one seed: {kind, id, at, date}. `date` is null when the timestamp cannot be parsed.
function datedRecords(seed) {
  return KINDS.flatMap(kind => {
    const [collection, , read] = DATE_FIELD[kind];
    return seed[collection].map(record => {
      const at = read(record);
      return {kind, id: record.id, at, date: Number.isFinite(Date.parse(at)) ? localDate(at) : null};
    });
  });
}
const inWindow = date => date !== null && date >= WINDOW.from && date <= WINDOW.to;

function manifest() {
  return JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'manifest.json'), 'utf8'));
}
// The files of one seed as they are on disk, plus the env.load_seed payload built from them.
function loadSeed(slug) {
  const dir = slug === 'smoke' ? SMOKE_DIR : path.join(DATASET_DIR, slug), read = name => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
  const data = read('seed.json'), binding = read('binding.json'), dataset = read('dataset.json'), catalog = read('catalog.json'), clock = read('clock.json');
  const blobs = {};
  for (const asset of catalog.assets) blobs[asset.asset_id] = fs.readFileSync(path.join(dir, asset.storage.path)).toString('base64');
  return {slug, dir, data, binding, clock, bundle: {dataset, catalog, blobs}};
}

// Loads the smoke history into a new run of the package, through Infra. Its clock becomes the run's clock.
async function loadSmoke(infra) {
  const {data, binding, clock, bundle} = loadSeed('smoke'), {version} = await infra.call('env.snapshot');
  const loaded = await infra.call('env.load_seed', {expected_version: version, request_id: 'load-smoke-seed', data, binding, bundle, virtual_now: clock.initial_time});
  if (loaded.status !== 'ready') throw Error('env.load_seed smoke: ' + loaded.status + ' ' + (loaded.message || ''));
  return loaded;
}

module.exports = {ROOT, DATASET_DIR, SMOKE_DIR, DEFAULT_SLUG, loadSmoke, COUNTING_ZONE, WINDOW, MIN_PER_MONTH, DATE_FIELD, KINDS, sha, localDate, months, datedRecords, inWindow, manifest, loadSeed};
