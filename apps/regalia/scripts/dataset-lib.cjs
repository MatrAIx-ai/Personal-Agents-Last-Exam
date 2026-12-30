'use strict';
// Shared by scripts/generate-dataset.cjs, scripts/dataset-report.cjs and tests/dataset.test.cjs: where the evaluation
// dataset lives, which records carry a date, and how a date is counted.
//
// Counting rule. Each record is counted once, on the calendar date of its creation instant in the single IANA zone
// America/Chicago. The creation instant of each kind is the field named in DATE_FIELD below. The term record (deposit
// deadline and closure days) has no creation instant; the report lists it per seed and does not count it in a month.
const fs = require('node:fs');
const path = require('node:path');
const time = require('../src/time.cjs');

const ROOT = path.resolve(__dirname, '..');
const DATASET_DIR = path.join(ROOT, 'datasets/evaluation');
const COUNTING_ZONE = 'America/Chicago';
const WINDOW = {from: '2025-01-01', to: '2026-12-31'};
const MIN_PER_MONTH = 10;

// kind -> [description of the authoritative date field, list of {id, at} in a seed]
const DATE_FIELD = {
  document_version: ['documents[].versions[].at', s => s.documents.flatMap(d => d.versions.map(v => ({id: v.id, at: v.at})))],
  committee_proposal: ['proposals[].created_at', s => s.proposals.map(p => ({id: p.id, at: p.created_at}))],
  member_response: ['proposals[].responses[].at', s => s.proposals.flatMap(p => p.responses.map((r, i) => ({id: p.id + '#response-' + (i + 1), at: r.at})))],
  defense_request: ['defenses[].created_at', s => s.defenses.map(d => ({id: d.id, at: d.created_at}))],
  committee_copy: ['submissions[kind=committee_copy].created_at', s => s.submissions.filter(x => x.kind === 'committee_copy').map(x => ({id: x.id, at: x.created_at}))],
  format_submission: ['submissions[kind=format].created_at', s => s.submissions.filter(x => x.kind === 'format').map(x => ({id: x.id, at: x.created_at}))],
  format_review: ['submissions[kind=format].review.at', s => s.submissions.filter(x => x.review).map(x => ({id: x.id + '#review', at: x.review.at}))],
  delay_request: ['delays[].created_at', s => s.delays.map(d => ({id: d.id, at: d.created_at}))],
  application: ['application.created_at', s => s.application ? [{id: s.application.id, at: s.application.created_at}] : []],
  application_message: ['application.messages[].at', s => s.application ? s.application.messages.map((m, i) => ({id: s.application.id + '#message-' + (i + 1), at: m.at})) : []],
  deposit: ['deposits[].created_at', s => s.deposits.map(d => ({id: d.id, at: d.created_at}))],
  notice: ['notices[].at', s => s.notices.map(n => ({id: n.id, at: n.at}))]
};
const KINDS = Object.keys(DATE_FIELD);
const localDate = timestamp => time.localDate(COUNTING_ZONE, timestamp);

function months() {
  const out = [];
  for (let year = 2025; year <= 2026; year++) for (let month = 1; month <= 12; month++) out.push(year + '-' + String(month).padStart(2, '0'));
  return out;
}
// Every dated record of one seed: {kind, id, at, date}.
function datedRecords(seed) {
  return KINDS.flatMap(kind => DATE_FIELD[kind][1](seed).map(r => ({kind, id: r.id, at: r.at, date: Number.isFinite(Date.parse(r.at)) ? localDate(r.at) : null})));
}
const inWindow = date => date !== null && date >= WINDOW.from && date <= WINDOW.to;

function manifest() {
  return JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'manifest.json'), 'utf8'));
}
// The files of one seed as they are on disk, plus the env.load_seed payload built from them.
function loadSeed(slug) {
  const dir = path.join(DATASET_DIR, slug), read = name => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
  const data = read('seed.json'), binding = read('binding.json'), dataset = read('dataset.json'), catalog = read('catalog.json'), clock = read('clock.json');
  const blobs = {};
  for (const asset of catalog.assets) blobs[asset.asset_id] = fs.readFileSync(path.join(dir, asset.storage.path)).toString('base64');
  return {slug, dir, data, binding, clock, bundle: {dataset, catalog, blobs}};
}

module.exports = {ROOT, DATASET_DIR, COUNTING_ZONE, WINDOW, MIN_PER_MONTH, DATE_FIELD, KINDS, localDate, months, datedRecords, inWindow, manifest, loadSeed};
