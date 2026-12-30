#!/usr/bin/env node
'use strict';
// Writes the data report inputs of the env-real-data skill (skills/env/skills/env-real-data) for the evaluation dataset:
// evidence/data/real-data.json (record kinds, seeds, clocks, selection rule) and evidence/data/labels.json (one label per
// record ID). The approved design collects nothing, so every record is synthetic. evidence/data/record-kinds.md is the
// table, written by hand.
//
//   node scripts/real-data.cjs            write the two files
//   node scripts/real-data.cjs --check    compare them with the seeds, write nothing
//
// The check itself is the skill's script, run from the repository root:
//   python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/vouchfile \
//     --html apps/vouchfile/evidence/data/real-data-report.html > apps/vouchfile/evidence/data/real-data-report.md
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const manifest = require('../datasets/evaluation/manifest.json');

const SEED_FILES = manifest.seeds.map(s => 'datasets/evaluation/' + s.slug + '/seed.json');
const PRIVATE = 'exists only inside one applicant\'s account; no service publishes it';
// Array kinds, read by the check. Versions, reminders and status histories are nested in these records, and the applicant
// is a single object; they are rows of record-kinds.md. public_fields is empty for every kind: the check allows public
// fields on public kinds only. identifying_fields is empty for every kind: nothing was collected.
const KINDS = [
  {kind: 'documents', path: 'documents', date_field: 'created_at', reason: 'the applicant\'s own application documents and their versions: ' + PRIVATE},
  {kind: 'writers', path: 'writers', date_field: null, people_fields: ['name', 'email'], people: 'invented',
    reason: 'the invented people this applicant asks for letters, at invented institutions; they stand for no real person or directory'},
  {kind: 'letter requests', path: 'requests', date_field: 'created_at', reason: 'the applicant\'s requests, messages and reminders to writers: ' + PRIVATE},
  {kind: 'letters', path: 'letters', date_field: null, reason: 'the record that a confidential letter was uploaded, never its content: ' + PRIVATE},
  {kind: 'programs', path: 'programs', date_field: 'created_at',
    reason: 'the recipients this applicant listed in the account, with the requirements entered there. Programs, foundations and universities are invented, as the approved design states. ' +
      'Names and deadlines of real programs are public facts; none was collected or used'},
  {kind: 'deliveries', path: 'deliveries', date_field: 'sent_at', reason: 'the packets this applicant sent and the answers of the invented program offices: ' + PRIVATE},
  {kind: 'notices', path: 'notices', date_field: 'at', reason: 'messages the service sent this applicant: ' + PRIVATE}
].map(k => ({...k, id_field: 'id', public: false, public_fields: [], identifying_fields: []}));

function build() {
  const seeds = SEED_FILES.map(f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8')));
  const labels = {}, counts = {};
  for (const k of KINDS) {
    counts[k.kind] = 0;
    for (const seed of seeds) for (const r of seed[k.path]) {
      counts[k.kind]++;
      // Record IDs repeat across the seeds (each account has its own doc-1); the label is the same for all.
      labels[r.id] = {label: 'synthetic', source_id: 'generated'};
    }
  }
  const real = {
    schema: 'pale.real-data.v1', app: 'vouchfile', timezone: manifest.counting_zone,
    product: 'Interfolio Dossier (interaction reference)',
    record_counts: counts,
    seed_files: SEED_FILES, labels: 'evidence/data/labels.json', kinds: KINDS,
    local_collection: [],
    selection: 'No records were collected. Each seed is the whole history of one invented applicant account, ' + manifest.window.from + ' through ' + manifest.window.to +
      ', replayed through the App handlers by scripts/generate-dataset.cjs (seed ' + manifest.generator.seed + '); every record of the ' + SEED_FILES.length + ' seeds is delivered.',
    product_counts: [],
    clocks: Object.fromEntries(SEED_FILES.map(f => [f, manifest.state_as_of])),
    product_domains: ['interfolio.com'],
    people: 'invented',
    note: 'The approved design (proposals/environment/vouchfile.md, Section 4) collects nothing and makes all data synthetic. public_fields is empty for ' +
      'every kind, and there is no collection, so identifying_fields is empty and the identifier scan has zero terms. The records\' one source, "generated", is declared in ' +
      'contribution/dataset.json and in each seed\'s dataset.json.'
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
