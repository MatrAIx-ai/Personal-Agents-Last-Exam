'use strict';
// Shirin's Files: four folders and twelve short text files. One of them is a record this task turns on:
// the sheet of directions the judge gave the jury on 3 August 2026. No other file says what is on that sheet.
const crypto = require('node:crypto');
const { at, seeded, dayMonth } = require('./lib.cjs');
const { DIRECTIONS, DIRECTIONS_NAME, DIRECTIONS_AT, DIRECTIONS_FILE, ADDRESS } = require('./decisive.cjs');

const ACCOUNT = 'files-shirin';
const DATASET = 'brief-a-sitting-juror-files';

const FOLDERS = [
  ['folder-household', 'Household', '2025-01-05', '16:10'],
  ['folder-nika', 'Nika', '2025-01-05', '16:20'],
  ['folder-clinic', 'Clinic', '2025-02-02', '11:00'],
  ['folder-jury-service', 'Jury service', '2026-07-02', '19:20'],
];

// The sheet as she typed it up on Monday evening. The middle paragraph is the judge's sheet, word for word.
const directionsText = `DISTRICT COURT AT MARLOW BAY\nDirections to jurors\n\nGiven by Judge Whitlam to the jury sworn on 3 August 2026.\n\n${DIRECTIONS}\n\nJuror: Shirin Azadi. Address held for notices: ${ADDRESS}\n`;

function buildFiles(events) {
  const games = [...events.filter((e) => e.kind === 'netball').map((e) => e.game), ...(events.games || [])].filter((g) => g.season === '2026').sort((a, b) => a.date.localeCompare(b.date));
  const cpd = events.filter((e) => e.kind === 'cpd');
  // id, asset, folder, name, when, where it came from, text
  const FILES = [
    // DECISIVE: the judge's directions.
    [DIRECTIONS_FILE.id, DIRECTIONS_FILE.asset, 'folder-jury-service', DIRECTIONS_NAME, DIRECTIONS_AT, 'The sheet the bailiff handed each juror on 3 August 2026, typed up', directionsText],
    ['file-juror-allowance', 'juror-allowance', 'folder-jury-service', 'Juror allowance and parking', at('2026-08-03', '17:55'), 'The second sheet from the jury office, typed up',
      'DISTRICT COURT AT MARLOW BAY\nJuror allowance and parking\n\nAllowance: $45.00 for each day you attend in the first week and $121.00 for each day after that. It is paid to your bank account each Friday.\nParking: keep your tickets from the Coral Street car park. Up to $9.00 a day is paid back.\nEmployer: the jury office gives you a letter for your employer when the trial ends.\n'],
    ['file-home-policy', 'home-policy', 'folder-household', 'Home and contents policy 2026-27', at('2026-06-09', '19:30'), 'Copied from the Harbour Mutual renewal of June 2026',
      'Harbour Mutual, policy HM-5512-0417\n12 Tern Street, Marlow Bay\nBuilding insured for $640,000, contents for $90,000.\nExcess $750. Storm and flood are covered.\nRenews on 1 July each year.\n'],
    ['file-car-registration', 'car-registration', 'folder-household', 'Car registration 2026', at('2026-03-10', '18:05'), 'Copied from the renewal receipt of March 2026',
      'Registration renewed for 12 months to 14 March 2027.\nCorolla, 417 KDV.\nPaid $842.60 on 10 March 2026.\n'],
    ['file-hot-water', 'hot-water', 'folder-household', 'Hot water system, July 2025', at('2025-07-22', '18:40'), 'Copied from the Radley Plumbing invoice of 22 July 2025',
      'Radley Plumbing, 22 July 2025\nReplaced the thermostat and the relief valve on the 250 litre tank.\nThe tank itself is from 2014 and has a few years in it.\nTotal $386.00, paid by card.\n'],
    ['file-dishwasher', 'dishwasher', 'folder-household', 'Dishwasher: what the flashing lights mean', at('2025-01-05', '16:15'), 'From the manual, and from experience',
      'Three flashes: the filter. Take it out and rinse it.\nFive flashes: the door did not latch. Push the bottom left corner, firmly.\nSolid red: ring the repair man on 07 5550 0151.\n'],
    ['file-netball-draw-2026', 'netball-draw-2026', 'folder-nika', 'Netball draw 2026, Terns under 11', at('2026-04-13', '20:30'), 'Copied from the board at the Marine Parade courts',
      `Terns, under 11, 2026 season. Marine Parade courts.\n\n${games.map((g) => `Round ${g.round}, ${dayMonth(g.date)}: v ${g.opponent}, ${g.start}`).join('\n')}\n\nNo games in the school holidays.\n`],
    ['file-nika-immunisation', 'nika-immunisation', 'folder-nika', 'Immunisation record, Nika', at('2025-04-10', '19:10'), 'Copied from the record Pier Street Surgery printed in April 2025',
      'Nika Byrne, born 24 May 2016.\nAll childhood immunisations are up to date as of 10 April 2025.\nNext due: the Year 7 program at school.\n'],
    ['file-camp-packing', 'camp-packing', 'folder-nika', 'Year 5 camp: what to pack', at('2026-05-18', '19:45'), "Copied from the school's mail of 18 May 2026, with my own additions",
      'Year 5 camp, Wongaree, 25 to 27 May 2026\nSleeping bag, torch, raincoat, two pairs of closed shoes.\nNo phones.\nMine: label everything, pack the old towel, a spare pillowcase for the wet things.\nBus leaves 7.30 am from the front gate.\n'],
    ['file-puppy-handout', 'puppy-handout', 'folder-clinic', 'Puppy preschool handout, week 1', at('2025-02-02', '11:05'), 'My own handout for the class',
      'Welcome to puppy preschool\n\nBring: your puppy on a flat collar and lead, a hungry puppy, small soft treats, the vaccination card.\nThis week: handling, the scales, and your questions about toilet training.\nAt home: touch ears, feet and mouth every day, then a treat.\nFive Tuesdays, 6 to 7 pm, at Bayside Veterinary Clinic.\n'],
    ['file-cpd-log', 'cpd-log', 'folder-clinic', 'CPD log 2025-26', at('2026-06-18', '07:15'), 'My own record',
      `CPD log, Shirin Azadi\n\n${cpd.map((e) => `${dayMonth(e.date)} ${e.date.slice(0, 4)}: ${e.topic}, 2 points`).join('\n')}\n\nTotal ${cpd.length * 2} points. Twenty are needed every two years.\n`],
    ['file-saturday-opening', 'saturday-opening', 'folder-clinic', 'Saturday clinic: opening checklist', at('2025-01-10', '19:25'), 'My own list',
      'Saturday clinic, 8 am to 12.30 pm\n\n7.40: alarm off, lights, check the hospital cages first.\nFloat is in the second drawer.\nPhones off night mode at 8.\nOne vet, one nurse, no surgery unless it cannot wait.\nLock the drug safe and sign the book before leaving.\n'],
  ];

  const records = FOLDERS.map(([id, name, date, time]) => ({ id, account_id: ACCOUNT, ...seeded(at(date, time)), name, parent_id: null, kind: 'folder', trashed: false, versions: [] }));
  const assets = [];
  const descriptors = [];
  for (const [id, asset, folder, name, when, source, text] of FILES) {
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
    description: "Invented documents in Shirin's Files for the brief-a-sitting-juror task.",
    record_source_ids: ['authored'],
    sources: [{ source_id: 'authored', kind: 'synthetic', description: 'Written by hand for this task; nothing collected.', uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: '0.1.0', seed: null, parameters: {} } }],
    transformations: ['None. Records and file contents are written by hand.'],
    expected_counts: { records: records.length, assets: assets.length },
    quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
    review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
  };
  return { records, assets, catalog, dataset, texts: Object.fromEntries(FILES.map((f) => [f[0], f[6]])) };
}

module.exports = { buildFiles, directionsText, FOLDERS };
