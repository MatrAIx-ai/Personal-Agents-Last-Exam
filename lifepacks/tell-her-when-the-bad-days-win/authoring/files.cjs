'use strict';
// Hine's Files: three folders and seven short text files. One of them is a record this task turns on:
// the sheet Dr Sopoaga gave her on 20 February 2026. No other file says what is on that sheet.
const crypto = require('node:crypto');
const { at, seeded } = require('./lib.cjs');
const { CLINIC_PHONE } = require('./people.cjs');
const { VET_SHEET, VET_SHEET_DATE, VET_SHEET_NAME } = require('./sheet.cjs');

const ACCOUNT = 'files-hine';
const DATASET = 'tell-her-when-the-bad-days-win-files';
const VET_FILE = { id: 'file-tama-good-days-and-bad-days', asset: 'tama-good-days-and-bad-days' };

const FOLDERS = [
  ['folder-tama', 'Tama', '2025-02-19', '09:30'],
  ['folder-house-car', 'House and car', '2025-01-12', '19:20'],
  ['folder-work', 'Work', '2025-03-02', '16:00'],
];

// id, asset, folder, name, date, time, where it came from, text
const FILES = [
  // DECISIVE: the vet's sheet. The middle paragraph is the sheet, word for word.
  [VET_FILE.id, VET_FILE.asset, 'folder-tama', VET_SHEET_NAME, VET_SHEET_DATE, '17:45', 'The sheet Dr Ana Sopoaga gave me at Lakeside Vets on 20 February 2026, typed up',
    `LAKESIDE VETS\nTama: good days and bad days\n\nFor Tama Parata. Given to Hinemoa Parata by Dr Ana Sopoaga, 20 February 2026.\n\n${VET_SHEET}\n\nDr Ana Sopoaga\nLakeside Vets, Lake Road\n${CLINIC_PHONE}\n`],
  ['file-tama-vaccination-record', 'tama-vaccination-record', 'folder-tama', 'Tama, vaccination record.txt', '2026-02-10', '18:10', 'Copied from the Lakeside Vets email of 19 February 2025, with this year added',
    'Tama Parata, huntaway cross, born March 2012.\nBooster given 18 February 2025 at Lakeside Vets, and again on 10 February 2026.\nKeep this as his record if the council or a kennel asks for it.\n'],
  ['file-tama-renal-diet', 'tama-renal-diet', 'folder-tama', 'Renal diet, feeding guide.txt', '2025-08-26', '19:30', 'From the leaflet in the starter bag',
    'Renal diet for dogs: feeding guide\n\nFeed this food and nothing else. For a dog of 30 to 35 kg: four cups a day, in two meals.\nNo table scraps, no bones, no dried meat treats.\nA plain biscuit made for dogs on a kidney diet may be given as a treat.\nFresh water must always be down. Change it twice a day.\n'],
  ['file-tama-blood-results', 'tama-blood-results', 'folder-tama', 'Tama, blood results October 2025 and January 2026.txt', '2026-01-29', '19:00', 'Copied from the Lakeside Vets email of 29 January 2026',
    'Tama Parata, 13 January 2026 (14 October 2025)\nCreatinine 265 umol/L (210), reference 44 to 159\nUrea 19.4 mmol/L (15.8), reference 2.5 to 9.6\nPhosphate 2.4 mmol/L (2.0), reference 0.8 to 2.2\n'],
  ['file-dog-registration', 'dog-registration', 'folder-tama', 'Dog registration 2025-26, Tama.txt', '2025-07-08', '13:40', 'Copied from the council receipt of 8 July 2025',
    'Lakes District Council, animal control\nReceipt for dog registration, year to 30 June 2026\nDog: Tama, huntaway cross, neutered. Tag 20417.\nOwner: Hinemoa Parata.\nPaid: $98.00 on 8 July 2025.\n'],
  ['file-pet-cover-summary', 'pet-cover-summary', 'folder-tama', 'Kowhai Pet Cover, policy summary.txt', '2025-06-10', '20:15', 'Copied from the renewal letter of June 2025',
    'Kowhai Pet Cover, policy KP-204417\nPet: Tama, huntaway cross.\nCover: 80% of each vet bill. Claims by email with the invoice number.\nPremium from 1 July 2025: $61.40 a month.\nRenews on 1 July each year.\n'],
  ['file-wof-december-2025', 'wof-december-2025', 'folder-house-car', 'WOF and service, December 2025.txt', '2025-12-05', '18:20', 'Copied from the Te Ngae Motors invoice of 5 December 2025',
    'Te Ngae Motors\nWarrant of fitness: passed, 5 December 2025. Next due June 2026.\nService done. Front brake pads replaced.\nTotal $412.00, paid by card.\n'],
  ['file-lakes-run-gates', 'lakes-run-gates', 'folder-work', 'Lakes run, gates and dogs.txt', '2025-03-02', '16:05', 'My own list',
    'Lakes run: things the map does not tell you\n\nHamurana: the second gate sticks. Lift and push.\nPast the store: wait in the car until the farm dogs are tied.\nThe long drive with the cattle stop: reverse in, there is nowhere to turn.\nNo phone cover between the two bridges. Ring the base before and after.\n'],
];

function buildFiles() {
  const records = FOLDERS.map(([id, name, date, time]) => ({ id, account_id: ACCOUNT, ...seeded(at(date, time)), name, parent_id: null, kind: 'folder', trashed: false, versions: [] }));
  const assets = [];
  const descriptors = [];
  for (const [id, asset, folder, name, date, time, source, text] of FILES) {
    const when = at(date, time);
    records.push({ id, account_id: ACCOUNT, ...seeded(when), name, parent_id: folder, kind: 'file', trashed: false, versions: [{ number: 1, asset_id: asset, at: when, source }] });
    const bytes = Buffer.from(text, 'utf8');
    assets.push({ asset_id: asset, path: `assets/${asset}.txt`, bytes });
    descriptors.push({
      schema_version: 'pale.asset-descriptor.v1', asset_id: asset, scope: { level: 'package', app_id: 'files' }, roles: ['content.attachment'],
      subjects: [{ app_id: 'files', account_id: ACCOUNT, object_type: 'file', object_id: id }], mime_type: 'text/plain', availability: { status: 'ready' },
      storage: { adapter: 'storage.file', path: `assets/${asset}.txt`, packaging: 'bundled' },
      integrity: { bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex') },
      provenance: { dataset_id: DATASET, source_ids: ['authored'] }, publication: 'public', access: { audience: ['agent'], rule: 'parent_object' }, media: {}, extensions: [],
    });
  }
  const catalog = { schema_version: 'pale.asset-catalog.v1', catalog_id: DATASET, app_id: 'files', dataset_ref: 'dataset.json', assets: descriptors, extensions: [] };
  const dataset = {
    schema_version: 'pale.dataset.v1', dataset_id: DATASET, version: '0.1.0',
    description: "Invented documents in Hine's Files for the tell-her-when-the-bad-days-win task.",
    record_source_ids: ['authored'],
    sources: [{ source_id: 'authored', kind: 'synthetic', description: 'Written by hand for this task; nothing collected.', uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: '0.1.0', seed: null, parameters: {} } }],
    transformations: ['None. Records and file contents are written by hand.'],
    expected_counts: { records: records.length, assets: assets.length },
    quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
    review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
  };
  return { records, assets, catalog, dataset };
}

module.exports = { buildFiles, VET_FILE, FILES, FOLDERS };
