#!/usr/bin/env node
'use strict';
// Writes the data report inputs of the env-real-data skill (skills/env/skills/env-real-data on main) for the evaluation
// dataset: evidence/data/real-data.json (record kinds, seeds, clocks, selection rule) and evidence/data/labels.json (one
// label per record). Every record kind Porchlight holds exists only inside one family's account with one agency, so
// every kind is private and every record is synthetic; there is no collection, so there are no collection statistics,
// raw-page scans or collection dates. It also fails if a notice ID holds ten decimal digits in a row, which the skill's
// leak scan would read as a phone number (notice IDs are written in letters; src/notices.cjs). evidence/data/record-kinds.md
// is the table, written by hand.
//
//   node scripts/real-data.cjs            write the two files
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
// Array kinds, read by the check. The single objects of each seed (account, client, agency policy and services,
// authorization payer and reference) are rows of record-kinds.md; the check reads arrays only.
// public_fields is empty for every kind: every kind is private, and the check allows public fields on public kinds
// only. identifying_fields is empty for every kind: it names non-public values of locally collected records, and there
// is no collection; every name, address and e-mail address in the seeds is invented (.example addresses).
const KINDS = [
  {kind: 'family members', path: 'family', date_field: 'invited_at', reason: 'the people of one family with access to its account, and their access settings: ' + PRIVATE,
    people_fields: ['name', 'email'], people: 'invented'},
  {kind: 'visits', path: 'visits', date_field: 'start', reason: 'the client\'s own visit schedule: ' + PRIVATE},
  {kind: 'repeating services', path: 'series', date_field: null, reason: 'the weekly pattern a group of the client\'s visits belongs to: ' + PRIVATE},
  {kind: 'change requests', path: 'changes', date_field: 'created_at', reason: 'the family\'s own requests to the agency (new services, moves and extensions): ' + PRIVATE},
  {kind: 'care plan requests', path: 'plan_changes', date_field: 'created_at', reason: 'the family\'s requests to change the care plan: ' + PRIVATE},
  {kind: 'substitute offers', path: 'offers', date_field: 'created_at', reason: 'offers the agency made to this family: ' + PRIVATE},
  {kind: 'time records', path: 'records', date_field: 'created_at', reason: 'caregivers\' check-in, check-out and tasks done at this client\'s home: ' + PRIVATE},
  {kind: 'care notes', path: 'notes', date_field: 'created_at', reason: 'what the caregiver wrote after a visit, shared with the family or kept for the office: ' + PRIVATE,
    picture_fields: ['attachments']},
  {kind: 'documents', path: 'documents', date_field: 'created_at', reason: 'care plans, assessments, receipts and letters the agency shared with this family: ' + PRIVATE},
  {kind: 'messages', path: 'messages', date_field: 'at', reason: 'messages between this family and the agency\'s office staff: ' + PRIVATE},
  {kind: 'disputes', path: 'disputes', date_field: 'created_at', reason: 'the family\'s disputes of recorded hours: ' + PRIVATE},
  {kind: 'notices', path: 'notices', date_field: 'at', reason: 'messages the agency sent this family: ' + PRIVATE},
  {kind: 'authorization periods', path: 'authorization.periods', date_field: 'created_at',
    reason: 'the weekly hours a payer authorized for this client: ' + PRIVATE},
  {kind: 'caregivers', path: 'caregivers', date_field: null,
    reason: 'the caregivers sent to this client, with the family\'s own marks and notes; agencies do not publish their staff',
    people_fields: ['name'], people: 'invented'},
  {kind: 'portraits', path: 'portraits', date_field: null, source_id: 'portraits',
    reason: 'generated pictures of the invented caregivers, office staff and clients, who do not exist, so no real picture can be used',
    picture_fields: ['asset_id']}
].map(k => ({...k, id_field: 'id', public: false, public_fields: [], identifying_fields: []}));

function build() {
  const seeds = SEED_FILES.map(f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8')));
  const labels = {}, counts = {};
  for (const k of KINDS) {
    counts[k.kind] = 0;
    for (const seed of seeds) {
      const rows = k.path.split('.').reduce((o, p) => o[p], seed) ?? [];
      for (const r of rows) {
        counts[k.kind]++;
        // Record IDs repeat across the seeds (each account has its own v-1); the label is the same for all.
        labels[r.id] = {label: 'synthetic', source_id: k.source_id ?? 'generated'};
      }
    }
  }
  const real = {
    schema: 'pale.real-data.v1', app: 'porchlight', timezone: manifest.counting_zone,
    product: 'ShiftCare Family Portal (the reference product, replacing AxisCare after the reviewer\'s item 1 of 2026-12-16)',
    record_counts: counts,
    seed_files: SEED_FILES, labels: 'evidence/data/labels.json', kinds: KINDS.map(({source_id, ...k}) => k),
    local_collection: [],
    selection: 'No records were collected; the photos attached to notes are reused CC0 photographs (source photos in contribution/dataset.json). Each seed is the whole history of one invented family account, 2025-01-01 through 2026-12-31, ' +
      'replayed through the App handlers by scripts/generate-dataset.cjs (seed ' + manifest.generator.seed + '); every record of the ' + SEED_FILES.length + ' ' +
      'seeds is delivered. Record counts by kind: ' + Object.entries(counts).map(([k, n]) => k + ' ' + n).join(', ') + '.',
    product_counts: [],
    clocks: Object.fromEntries(SEED_FILES.map(f => [f, manifest.state_as_of])),
    product_domains: ['shiftcare.com'],
    people: 'invented',
    pictures: {policy: 'The photos attached to shared care notes are CC0 photographs from the WordPress Photo Directory (wordpress.org/photos), ' +
      'resized to 360 pixels wide and stripped of metadata; datasets/photos/index.json lists each photo\'s page and author. ' +
      'None shows an identifiable person. The portraits of caregivers, office staff, clients and some family members are generated with StyleGAN2, ' +
      'which draws faces of people who do not exist (model weights from the GFPGAN release v0.1.0; datasets/portraits/index.json lists each picture\'s person, seed and ' +
      'edits, scripts/portraits.py makes them again). The pages of the portal do not say so. The documents are PDF files written by scripts/generate-dataset.cjs. All are files of the seeds ' +
      '(each seed\'s assets/ and catalog.json), which the App reads through Core with porchlight.document.get, porchlight.note.get, porchlight.message.get, porchlight.profile.get and porchlight.portraits.list.', licence: 'Photos: CC0 1.0. Portraits: generated by the author with a model under Apache-2.0 whose StyleGAN2 part is under the NVIDIA Source Code License-NC (research or evaluation use).'},
    note: 'Every kind is private, so every record is synthetic, as the reviewer agreed on PR #224 (12-16); public_fields is therefore empty ' +
      'for every kind. There is no collection, so identifying_fields is empty for every kind and the identifier scan has zero terms. The ' +
      'records\' sources are declared in contribution/dataset.json: "generated", and "portraits" for the pictures of people, beside "photos", the source of the photo files. Record IDs repeat across the seeds; labels.json holds one ' +
      'label per ID, and it is the same for every record. Account, client (with the demographic profile), agency policy and services, ' +
      'and the authorization payer and reference are single objects in each seed; they are rows of record-kinds.md and are not read by the check.'
  };
  // The skill's leak scan reads any ten digits in a row as a phone number (its PHONE pattern, copied here). Notice IDs are
  // 'porchlight-' and 32 letters, so none may match.
  const PHONE = /(?<!\d)(?:\+?1[\s.-]?)?\(?(\d{3})\)?[\s.-]?(\d{3})[\s.-]?(\d{4})(?!\d)/g;
  const digits = seeds.flatMap((seed, i) => seed.notices.filter(n => [...n.id.matchAll(PHONE)].length).map(n => manifest.seeds[i].slug + ' ' + n.id));
  if (digits.length) throw new Error('notice IDs the leak scan reads as phone numbers: ' + digits.slice(0, 5).join(', '));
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
