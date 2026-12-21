#!/usr/bin/env node
'use strict';
// Writes the data report inputs of the env-real-data skill (skills/env/skills/env-real-data on main) for the evaluation
// dataset: evidence/data/real-data.json (record kinds, seeds, clocks, selection rule) and evidence/data/labels.json (one
// label per record). Every record kind Porchlight holds exists only inside one family's account with one agency, so
// every kind is private and every record is synthetic; there is no collection, so there are no collection statistics,
// raw-page scans or collection dates. evidence/data/record-kinds.md is the table, written by hand.
//
//   node scripts/real-data.cjs            write both files
//   node scripts/real-data.cjs --check    compare them with the seeds, write nothing
//
// The check itself is the skill's script, run from the repository root of a main checkout:
//   python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/porchlight \
//     --html apps/porchlight/evidence/data/real-data-report.html > apps/porchlight/evidence/data/real-data-report.md
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const manifest = require('../datasets/evaluation/manifest.json');

const SEED_FILES = manifest.seeds.map(s => 'datasets/evaluation/' + s.slug + '/seed.json');
const PRIVATE = 'exists only inside one family\'s account with its home-care agency; no agency, payer or portal publishes it';
// Array kinds, read by the check. The single objects of each seed (account, client, agency policy, authorization
// payer and reference) are rows of record-kinds.md; the check reads arrays only.
const KINDS = [
  {kind: 'visits', path: 'visits', date_field: 'start', reason: 'the client\'s own visit schedule: ' + PRIVATE},
  {kind: 'change requests', path: 'changes', date_field: 'created_at', reason: 'the family\'s own requests to the agency: ' + PRIVATE},
  {kind: 'substitute offers', path: 'offers', date_field: 'created_at', reason: 'offers the agency made to this family: ' + PRIVATE},
  {kind: 'time records', path: 'records', date_field: 'created_at', reason: 'caregivers\' check-in and check-out at this client\'s home: ' + PRIVATE},
  {kind: 'disputes', path: 'disputes', date_field: 'created_at', reason: 'the family\'s disputes of recorded hours: ' + PRIVATE},
  {kind: 'notices', path: 'notices', date_field: 'at', reason: 'messages the agency sent this family: ' + PRIVATE},
  {kind: 'authorization periods', path: 'authorization.periods', date_field: 'created_at',
    reason: 'the weekly hours a payer authorized for this client: ' + PRIVATE},
  {kind: 'caregivers', path: 'caregivers', date_field: null,
    reason: 'the caregivers sent to this client, with the family\'s own marks and notes; agencies do not publish their staff',
    people_fields: ['name'], people: 'invented'}
].map(k => ({...k, id_field: 'id', public: false}));

function build() {
  const seeds = SEED_FILES.map(f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8')));
  const labels = {}, counts = {};
  for (const k of KINDS) {
    counts[k.kind] = 0;
    for (const seed of seeds) {
      const rows = k.path.split('.').reduce((o, p) => o[p], seed);
      for (const r of rows) {
        counts[k.kind]++;
        // Record IDs repeat across the three seeds (each account has its own v-1); the label is the same for all.
        labels[r.id] = {label: 'synthetic', source_id: 'generated'};
      }
    }
  }
  const real = {
    schema: 'pale.real-data.v1', app: 'porchlight', timezone: manifest.counting_zone,
    product: 'ShiftCare Family Portal (the reference product, replacing AxisCare after the reviewer\'s item 1 of 2026-12-16)',
    seed_files: SEED_FILES, labels: 'evidence/data/labels.json', kinds: KINDS,
    local_collection: [],
    selection: 'No collection. Each seed is the whole history of one invented family account, 2025-01-01 through 2026-12-31, ' +
      'replayed through the App handlers by scripts/generate-dataset.cjs (seed ' + manifest.generator.seed + '); every record of the three ' +
      'seeds is delivered. Record counts by kind: ' + Object.entries(counts).map(([k, n]) => k + ' ' + n).join(', ') + '.',
    product_counts: [],
    clocks: Object.fromEntries(SEED_FILES.map(f => [f, manifest.state_as_of])),
    product_domains: ['shiftcare.com', 'axiscare.com'],
    people: 'invented',
    pictures: {policy: 'Porchlight stores no files and no pictures (contribution/assets.catalog.json is empty).', licence: null},
    note: 'Every kind is private, so every record is synthetic, as the reviewer agreed on PR #224 (12-16). The one source, ' +
      '"generated", is declared in contribution/dataset.json. Record IDs repeat across the three seeds; labels.json holds one ' +
      'label per ID, and it is the same for every record. Account, client, agency policy and the authorization payer and ' +
      'reference are single objects in each seed; they are rows of record-kinds.md and are not read by the check.'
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
else console.log(check ? 'Real-data manifest and labels match the seeds.' : 'Wrote ' + Object.keys(files).join(', ') + '.');
