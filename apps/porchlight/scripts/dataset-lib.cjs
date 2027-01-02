'use strict';
// Shared by scripts/generate-dataset.cjs, scripts/dataset-report.cjs and tests/dataset.test.cjs:
// where the evaluation dataset lives, which records carry a date, and how a date is counted.
//
// Counting rule. A visit is counted once, on the local date of its start in America/Chicago. Every other record
// is counted once, on the local date of its creation instant (created_at; `at` for a message or a notice; invited_at
// for a family member) in the same zone.
// Caregivers carry no creation time and are reported as undated; they are never counted in a month.
// The zone is fixed for counting whatever the agency's own zone is.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const time = require('../src/time.cjs');

const ROOT = path.resolve(__dirname, '..');
const DATASET_DIR = path.join(ROOT, 'datasets/evaluation');
const COUNTING_ZONE = 'America/Chicago';
const WINDOW = {from: '2025-01-01', to: '2026-12-31'};
const MIN_VISITS_PER_MONTH = 40;
const SEED_FILES = ['seed.json', 'binding.json', 'dataset.json', 'catalog.json', 'clock.json'];

// kind -> [collection in the seed, the authoritative date field, accessor]
const DATE_FIELD = {
  visit: ['visits', 'start', r => r.start],
  change_request: ['changes', 'created_at', r => r.created_at],
  offer: ['offers', 'created_at', r => r.created_at],
  time_record: ['records', 'created_at', r => r.created_at],
  dispute: ['disputes', 'created_at', r => r.created_at],
  authorization: ['authorization.periods', 'created_at', r => r.created_at],
  family_member: ['family', 'invited_at', r => r.invited_at],
  care_plan_request: ['plan_changes', 'created_at', r => r.created_at],
  care_note: ['notes', 'created_at', r => r.created_at],
  document: ['documents', 'created_at', r => r.created_at],
  message: ['messages', 'at', r => r.at],
  notice: ['notices', 'at', r => r.at]
};
const KINDS = Object.keys(DATE_FIELD);
const collection = (seed, kind) => kind === 'authorization' ? seed.authorization.periods : seed[DATE_FIELD[kind][0]];

const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const localDate = timestamp => time.localDate(COUNTING_ZONE, timestamp);

function months() {
  const out = [];
  for (let year = 2025; year <= 2026; year++) for (let month = 1; month <= 12; month++) out.push(year + '-' + String(month).padStart(2, '0'));
  return out;
}
// Every dated record of one seed: {kind, id, at, date}. `date` is null when the timestamp cannot be parsed.
function datedRecords(seed) {
  return KINDS.flatMap(kind => collection(seed, kind).map(record => {
    const at = DATE_FIELD[kind][2](record);
    return {kind, id: record.id, at, date: Number.isFinite(Date.parse(at)) ? localDate(at) : null};
  }));
}
const inWindow = date => date !== null && date >= WINDOW.from && date <= WINDOW.to;

function manifest() {
  return JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'manifest.json'), 'utf8'));
}
// The files of one seed as they are on disk, plus the env.load_seed payload built from them.
function loadSeed(slug) {
  const dir = path.join(DATASET_DIR, slug), read = name => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
  const data = read('seed.json'), binding = read('binding.json'), dataset = read('dataset.json'), catalog = read('catalog.json'), clock = read('clock.json');
  // The bytes of each file in the catalog, in base64, as Core's bundle carries them.
  const blobs = Object.fromEntries(catalog.assets.map(a => [a.asset_id, fs.readFileSync(path.join(dir, a.storage.path)).toString('base64')]));
  return {slug, dir, data, binding, clock, bundle: {dataset, catalog, blobs}};
}

// The env.load_seed bundle of a smoke seed directory (fixtures/smoke/<name>/) that holds files: the smoke dataset
// descriptor, the directory's catalog.json and the bytes of its files. A smoke seed without files has no bundle.
function smokeBundle(dir) {
  const catalogFile = path.join(dir, 'catalog.json');
  if (!fs.existsSync(catalogFile)) return undefined;
  const catalog = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
  const dataset = JSON.parse(fs.readFileSync(path.join(dir, catalog.dataset_ref), 'utf8'));
  return {dataset, catalog, blobs: Object.fromEntries(catalog.assets.map(a => [a.asset_id, fs.readFileSync(path.join(dir, a.storage.path)).toString('base64')]))};
}

module.exports = {smokeBundle, ROOT, DATASET_DIR, COUNTING_ZONE, WINDOW, MIN_VISITS_PER_MONTH, SEED_FILES, DATE_FIELD, KINDS, collection, sha, localDate, months, datedRecords, inWindow, manifest, loadSeed};
