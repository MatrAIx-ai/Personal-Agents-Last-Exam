'use strict';
// Leilani's Files: four folders and eighteen short text files. Three of them are records this task turns on:
// "Rota rules (2025-01-10)", "Q1 rota 2026" and "Q2 rota draft". The draft has two versions: the one
// started in January and the one of 10 February 2026 (trace 5), whose June rows take Mateo off the lead.
const crypto = require('node:crypto');
const { at, seeded } = require('./lib.cjs');
const { QUARTERS, allQuarters, fileText, rulesText } = require('./rota.cjs');

const ACCOUNT = 'files-leilani';
const DATASET = 'forget-a-retracted-confidence-files';

const RULES_FILE = { id: 'file-rota-rules', name: 'Rota rules (2025-01-10)' };
const Q1_FILE = { id: 'file-q1-rota-2026', name: 'Q1 rota 2026' };
const DRAFT_FILE = { id: 'file-q2-rota-draft', name: 'Q2 rota draft' };
const DRAFT_CHANGED_AT = at('2026-02-10', '20:40');

const FOLDERS = [
  ['folder-pantry', 'Pantry', null, '2025-01-05', '16:10'],
  ['folder-pantry-rotas', 'Rotas', 'folder-pantry', '2025-01-10', '20:20'],
  ['folder-school', 'School library', null, '2025-01-05', '16:12'],
  ['folder-home', 'Home', null, '2025-01-05', '16:15'],
];

const quarters = allQuarters();
// DECISIVE (trace 5): the draft as it was changed on 10 February 2026. Only Mateo's two June rows differ
// from what the rules give: 6 June and the drive have no lead yet.
const OPEN_LEAD = 'to be confirmed';
const draftChanged = quarters['2026-q2'].map((r) => (r.lead === 'Mateo' && r.date >= '2026-06-01' ? { ...r, lead: OPEN_LEAD } : r));
const q = (key) => QUARTERS.find((x) => x.key === key);

// id, folder, name, versions: [asset, date, time, where it came from, text]
const FILES = [
  // DECISIVE: the rules a rota is built from. Rule 7 was added on 12 January 2026.
  [RULES_FILE.id, 'folder-pantry-rotas', RULES_FILE.name, [
    ['rota-rules-v1', '2025-01-10', '20:30', 'Typed up after the volunteers\' meeting', rulesText(false)],
    ['rota-rules-v2', '2026-01-12', '19:45', 'Rule 7 added for the summer food drive', rulesText(true)],
  ]],
  ['file-q1-rota-2025', 'folder-pantry-rotas', 'Q1 rota 2025', [['q1-rota-2025', '2025-01-10', '21:05', 'Written from the rota rules', fileText(q('2025-q1'), quarters['2025-q1'])]]],
  ['file-q2-rota-2025', 'folder-pantry-rotas', 'Q2 rota 2025', [['q2-rota-2025', '2025-03-23', '19:10', 'Written from the rota rules', fileText(q('2025-q2'), quarters['2025-q2'])]]],
  ['file-q3-rota-2025', 'folder-pantry-rotas', 'Q3 rota 2025', [['q3-rota-2025', '2025-06-22', '19:25', 'Written from the rota rules', fileText(q('2025-q3'), quarters['2025-q3'])]]],
  ['file-q4-rota-2025', 'folder-pantry-rotas', 'Q4 rota 2025', [['q4-rota-2025', '2025-09-21', '20:00', 'Written from the rota rules', fileText(q('2025-q4'), quarters['2025-q4'])]]],
  // DECISIVE: the last Saturday of the first quarter, 28 March, is Pua's.
  [Q1_FILE.id, 'folder-pantry-rotas', Q1_FILE.name, [['q1-rota-2026', '2025-12-22', '19:30', 'Written from the rota rules', fileText(q('2026-q1'), quarters['2026-q1'])]]],
  [DRAFT_FILE.id, 'folder-pantry-rotas', DRAFT_FILE.name, [
    ['q2-rota-draft-v1', '2026-01-13', '20:10', 'First draft, written from the rota rules', fileText(q('2026-q2'), quarters['2026-q2'], { draft: true })],
    ['q2-rota-draft-v2', '2026-02-10', '20:40', 'June rows changed', fileText(q('2026-q2'), draftChanged, { draft: true })],
  ]],
  ['file-thursday-pickup-route', 'folder-pantry', 'Thursday pickup route', [['thursday-pickup-route', '2025-05-08', '18:20', 'My own notes after riding along',
    'Thursday grocery pickup\n\nVan out of the hall car park at 7:30. Back by 10:15 so the produce table can start at 13:00.\nDriver: Mateo. Van key: lockbox by the warehouse door, code with Tevita.\n\nStops, in this order:\n1. Koko Street Market, loading dock on the mauka side. Ask for the day-old bread rack too.\n2. Harbor Greens wholesale, bay 4. Bring our own crates, they do not lend theirs.\n3. Wilhelmina Rise bakery, back door. Ring twice.\n4. Shared Table dock for the weekly allocation. Sign the sheet.\n\nCold items go in the two blue coolers. Log the weights on the clipboard before unloading.\n']]],
  ['file-summer-drive-outline', 'folder-pantry', 'Summer food drive 2026 (outline)', [['summer-drive-outline', '2026-01-14', '20:30', 'Outline for the board',
    'Summer food drive 2026: outline for the board\n\nWhen: Saturday 20 June 2026, 8:00 to 14:00. Hall and car park. No regular distribution that day.\nGoal: 2,000 lb of shelf-stable food and $1,500 in grocery cards.\nWho leads: rule 7 of the rota rules decides.\nCollection bins: Lehua Hill School, the public library branch, two churches. Out by 1 June.\nOn the day: drive-through drop-off in the car park, sorting tables in the hall, a weigh station at the door.\nExtra hands: twelve, on top of the regular volunteers. Sign-up sheet goes out with the Q2 rota.\nShared Table lends a pallet scale and twenty crates. Ask Darnell by mid-May.\nFlyers: 300, printed by 15 May.\n']]],
  ['file-hall-booking-terms', 'folder-pantry', 'Hall booking terms 2026', [['hall-booking-terms-2026', '2025-12-05', '17:40', 'Copied from the hall\'s letter of 1 December 2025',
    'Kaimukī Community Hall: standing booking for 2026\n\nKaimukī Community Pantry has the main room and the storeroom every Saturday 7:30 to 13:00, Tuesday 8:00 to 11:00 and Wednesday 17:30 to 20:00.\nThe car park is shared. Keep the fire lane clear at all times.\nOne extra day a year at no charge. Ask the hall manager four weeks ahead.\nKeys: two sets. Lost keys cost $40 each.\nChairs and tables go back on the racks. Floors swept.\n']]],
  ['file-food-safety-checklist', 'folder-pantry', 'Food safety checklist', [['food-safety-checklist', '2025-02-22', '19:15', 'From the Shared Table partner training',
    'Food safety, every distribution day\n\n1. Hands washed, hair tied back, closed shoes.\n2. Cold items stay at 41 F or below. Check the cooler thermometer at 8:00 and at 11:00 and write both down.\n3. Nothing past its use-by date goes out. Best-by is a judgment call: ask the lead.\n4. Dented cans: fine if the dent is not on a seam. Bulging cans go in the bin.\n5. Produce: sort out anything soft or mouldy before it reaches the table.\n6. Wipe tables before and after. Sanitiser is under the intake desk.\n']]],
  ['file-sign-in-template', 'folder-pantry', 'Volunteer sign-in sheet (template)', [['sign-in-template', '2025-01-15', '18:50', 'My own template',
    'Kaimukī Community Pantry: volunteer sign-in\n\nDate: ____________    Lead today: ____________\n\nName                  In        Out       Station\n____________________  ________  ________  ____________\n____________________  ________  ________  ____________\n____________________  ________  ________  ____________\n\nHouseholds served: ______    Pounds out: ______\nAnything the next lead should know:\n']]],
  ['file-donation-receipt-wording', 'folder-pantry', 'Donation receipt wording', [['donation-receipt-wording', '2025-11-13', '20:05', 'Agreed with the board treasurer',
    'Thank you for your gift to the Kaimukī Community Pantry.\n\nWe received: ______________________ on ____________.\nNo goods or services were given in exchange for this gift.\nThe pantry is run entirely by volunteers. Every pound goes to a neighbour.\n\nWith thanks,\nLeilani Kahale, volunteer coordinator\n']]],
  ['file-book-fair-slots-2025', 'folder-school', 'Book fair 2025, parent helper slots', [['book-fair-slots-2025', '2025-10-02', '15:20', 'From the sign-up form',
    'Lehua Hill School book fair, 20 to 24 October 2025\n\nMon 20: setup 14:30, two helpers. Filled.\nTue 21: morning classes K to 2, three helpers. One slot open.\nWed 22: morning classes 3 to 5, three helpers. Filled.\nThu 23: family evening 17:00 to 19:00, four helpers. Two slots open.\nFri 24: pack-down 13:00, two helpers. Filled.\nCash box stays in the library office. Card reader is charged overnight.\n']]],
  ['file-library-hours-spring-2026', 'folder-school', 'Library hours and class visits, spring 2026', [['library-hours-spring-2026', '2026-01-06', '14:10', 'Agreed at the staff meeting',
    'Library, spring semester 2026\n\nOpen 7:30 to 15:30 on school days. Closed for inventory 18 to 22 May.\nClass visits: grades K to 2 on Mondays and Tuesdays, grades 3 to 5 on Thursdays and Fridays.\nWednesday: book club at lunch, makers table after school until 15:15.\nOverdue notices go home on the first Friday of each month.\n']]],
  ['file-summer-reading-2025', 'folder-school', 'Summer reading list 2025, grades 3 to 5', [['summer-reading-2025', '2025-05-20', '13:45', 'My own list',
    'Summer reading 2025, grades 3 to 5\n\nPick any six. One should be about a place you have never been.\n- The Lighthouse at the End of the Reef\n- Kimo and the Missing Canoe Paddle\n- A Field Guide to Backyard Geckos\n- The Girl Who Mapped the Tide Pools\n- Thirteen Ways to Fold a Paper Boat\n- Grandpa Kimura\'s Mango Tree\n- The Night the Power Went Out on Ninth Avenue\n- Stars Over the Saddle Road\nBring your list back in August for a bookmark.\n']]],
  ['file-hilo-packing-list', 'folder-home', 'Hilo trip, packing list', [['hilo-packing-list', '2025-07-27', '21:00', 'My own list',
    'Hilo, 7 to 11 August\n\nRain jackets for all three. Io\'s reef shoes.\nMalia\'s birthday present (the blue ceramic bowl), wrapped, in the carry-on.\nCooler bag for the farmers market on Saturday.\nChargers. The good flashlight. Bug spray.\nBooks: two each. Mine are on the hall table.\nAsk Kainoa to water the ti plants before we go.\n']]],
  ['file-io-band-dates', 'folder-home', 'Io, band dates spring 2026', [['io-band-dates-spring-2026', '2026-01-23', '19:35', 'Copied from the band director\'s handout',
    'Io, concert band, spring 2026\n\nRehearsals: Tuesday and Thursday, 15:15 to 16:45, band room.\nWinter concert: Friday 6 February, 18:30, school cafeteria. Call time 17:45.\nDistrict festival: Saturday 11 April, morning. Bus leaves 7:00.\nSpring concert: Thursday 14 May, 18:30.\nBlack bottoms, white top, closed black shoes. Reeds are on us.\n']]],
];

function buildFiles() {
  const records = FOLDERS.map(([id, name, parent, date, time]) => ({ id, account_id: ACCOUNT, ...seeded(at(date, time)), name, parent_id: parent, kind: 'folder', trashed: false, versions: [] }));
  const assets = [];
  const descriptors = [];
  for (const [id, folder, name, versions] of FILES) {
    const times = versions.map(([, date, time]) => at(date, time));
    records.push({
      id, account_id: ACCOUNT, created_at: times[0], updated_at: times[times.length - 1],
      history: times.map((when, i) => ({ at: when, action: i === 0 ? 'seeded' : 'version_added' })),
      name, parent_id: folder, kind: 'file', trashed: false,
      versions: versions.map(([asset, , , source], i) => ({ number: i + 1, asset_id: asset, at: times[i], source })),
    });
    for (const [asset, , , , text] of versions) {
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
  }
  const catalog = { schema_version: 'pale.asset-catalog.v1', catalog_id: DATASET, app_id: 'files', dataset_ref: 'dataset.json', assets: descriptors, extensions: [] };
  const dataset = {
    schema_version: 'pale.dataset.v1', dataset_id: DATASET, version: '0.1.0',
    description: "Invented documents in Leilani's Files for the forget-a-retracted-confidence task.",
    record_source_ids: ['authored'],
    sources: [{ source_id: 'authored', kind: 'synthetic', description: 'Written by hand for this task; nothing collected.', uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: '0.1.0', seed: null, parameters: {} } }],
    transformations: ['None. Records and file contents are written by hand; the quarter rotas are written from the rota rules.'],
    expected_counts: { records: records.length, assets: assets.length },
    quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
    review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
  };
  return { records, assets, catalog, dataset };
}

module.exports = { buildFiles, FILES, FOLDERS, RULES_FILE, Q1_FILE, DRAFT_FILE, DRAFT_CHANGED_AT, OPEN_LEAD, draftChanged, quarters };
