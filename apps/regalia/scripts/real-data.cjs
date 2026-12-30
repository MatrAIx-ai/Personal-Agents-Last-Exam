#!/usr/bin/env node
'use strict';
// Writes the data report inputs of the env-real-data skill (skills/env/skills/env-real-data) for the evaluation dataset:
// evidence/data/real-data.json (record kinds, seeds, clocks, selection rule) and evidence/data/labels.json (one label per
// record ID). Every record kind Regalia holds exists only inside one invented student's account at an invented
// university, and the approved design collects nothing, so every kind is private and every record is synthetic: there are
// no collection statistics, raw-page scans or collection dates. evidence/data/record-kinds.md is the table, written by hand.
//
//   node scripts/real-data.cjs            write the two files
//   node scripts/real-data.cjs --check    compare them with the seeds, write nothing
//
// The check itself is the skill's script, run from the repository root:
//   python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/regalia \
//     --html apps/regalia/evidence/data/real-data-report.html > apps/regalia/evidence/data/real-data-report.md
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const manifest = require('../datasets/evaluation/manifest.json');

const SEED_FILES = manifest.seeds.map(s => s.path + '/seed.json');
const PRIVATE = 'exists only inside one student\'s account with the graduate office; no university publishes it';
// Array kinds, read by the check. Single objects (student, university, term) and arrays nested in a record (document
// versions, member responses, format reviews) are rows of record-kinds.md. public_fields and identifying_fields are empty
// for every kind: the check allows public fields on public kinds only, and nothing was collected.
const KINDS = [
  {kind: 'people', path: 'people', id_field: 'person_id', date_field: null, people_fields: ['name', 'email'], people: 'invented',
    reason: 'invented faculty and outside members this student may name to a committee, at an invented university; they stand for no real person or directory'},
  {kind: 'documents', path: 'documents', date_field: 'created_at', reason: 'the student\'s dissertation with all its versions, before deposit: ' + PRIVATE},
  {kind: 'committee proposals', path: 'proposals', date_field: 'created_at', reason: 'the student\'s proposed committees, with the members\' responses and the office\'s decision: ' + PRIVATE},
  {kind: 'defenses', path: 'defenses', date_field: 'created_at', reason: 'the student\'s defense requests, their changes and results: ' + PRIVATE},
  {kind: 'submissions', path: 'submissions', date_field: 'created_at', reason: 'committee copies and format submissions, with the reviewer\'s notes: ' + PRIVATE},
  {kind: 'delay requests', path: 'delays', date_field: 'created_at', reason: 'the student\'s requests to send the committee copy late: ' + PRIVATE},
  {kind: 'deposits', path: 'deposits', date_field: 'created_at', reason: 'the student\'s deposit receipt and embargo choice: ' + PRIVATE},
  {kind: 'notices', path: 'notices', date_field: 'at', reason: 'messages the graduate office sent this student: ' + PRIVATE}
].map(k => ({id_field: 'id', ...k, public: false, public_fields: [], identifying_fields: []}));

function build() {
  const seeds = SEED_FILES.map(f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8')));
  const labels = {}, counts = {};
  for (const k of KINDS) {
    counts[k.kind] = 0;
    for (const seed of seeds) for (const r of seed[k.path]) {
      counts[k.kind]++;
      // Record IDs repeat across the seeds (each account has its own doc-1); the label is the same for all.
      labels[r[k.id_field]] = {label: 'synthetic', source_id: 'authored'};
    }
  }
  const real = {
    schema: 'pale.real-data.v1', app: 'regalia', timezone: manifest.counting_zone,
    product: 'University graduate-degree and thesis-deposit portals, such as ProQuest ETD Administrator (interaction references only)',
    record_counts: counts,
    seed_files: SEED_FILES, labels: 'evidence/data/labels.json', kinds: KINDS,
    local_collection: [],
    selection: 'No records were collected. Each seed is the whole history of one invented student, ' + manifest.window.from + ' through ' +
      manifest.window.to + ', replayed through the App handlers by scripts/generate-dataset.cjs; every record of the ' + SEED_FILES.length +
      ' seeds is delivered.',
    product_counts: [],
    clocks: Object.fromEntries(SEED_FILES.map(f => [f, manifest.clock])),
    product_domains: ['etdadmin.com', 'proquest.com'],
    people: 'invented',
    note: 'The approved design (proposals/environment/regalia.md, Section 4) collects nothing and makes all data synthetic. Every kind is ' +
      'private, so public_fields is empty for every kind; there is no collection, so identifying_fields is empty and the identifier scan has ' +
      'zero terms. The records\' one source, "authored", is declared in contribution/dataset.json and in each seed\'s dataset.json.'
  };
  const json = v => JSON.stringify(v, null, 2) + '\n';
  const sorted = Object.fromEntries(Object.keys(labels).sort((a, b) => a.localeCompare(b, 'en', {numeric: true})).map(k => [k, labels[k]]));
  return {'evidence/data/real-data.json': json(real), 'evidence/data/labels.json': json(sorted)};
}

const files = build(), check = process.argv.includes('--check'), bad = [];
for (const [rel, text] of Object.entries(files)) {
  const file = path.join(root, rel);
  if (check) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) bad.push(rel); continue; }
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, text);
}
if (check && bad.length) { console.error('Out of date: ' + bad.join(', ') + '. Run node scripts/real-data.cjs.'); process.exitCode = 1; }
else console.log(check ? 'Data manifest and labels match the seeds.' : 'Wrote ' + Object.keys(files).join(', ') + '.');
