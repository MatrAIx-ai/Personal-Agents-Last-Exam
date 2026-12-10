'use strict';
// Siobhan's Files: four folders and five plain-text files. Three of them are records this task turns on:
// the pupils list (Róisín's date of birth, class and piece; Oisín's grade and exam day), the blank Feis
// entry form, and the diary of the music room. No other record holds what these three say.
const crypto = require('node:crypto');
const { at, seeded, dayMonth, longDate, plain } = require('./lib.cjs');
const { P, PUPILS, FEIS_CLASSES } = require('./people.cjs');

const ACCOUNT = 'files-siobhan';
const DATASET = 'leave-the-condolence-to-her-files';
const PUPILS_FILE = { id: 'file-pupils-2025-26', name: 'Pupils 2025–26.txt' };
const FORM_FILE = { id: 'file-feis-entry-form', name: 'Connacht Feis 2026, entry form (blank).txt' };
const DIARY_FILE = { id: 'file-music-room-diary', name: 'Music room diary, 23 February to 27 March 2026.txt' };
// The five lines of the form that an entry fills in.
const FORM_FIELDS = ['Competitor\'s name', 'Date of birth', 'Class (number and title)', 'Piece (title)', 'Teacher'];

const born = (iso) => `${dayMonth(iso)} ${iso.slice(0, 4)}`;
const feisLine = (p) => (p.feis ? `Class ${p.feis[0]}, ${FEIS_CLASSES[p.feis[0]]}. Piece: "${p.feis[1]}" (${p.feis[2]})` : 'not entering');
const examLine = (p) => (p.exam ? `Grade ${p.exam[0]}, ${longDate(p.exam[1])} ${p.exam[1].slice(0, 4)}` : 'none this year');
// The list as she first typed it in September, and as it stands since the exam days and Feis pieces went in.
const pupilsText = (full) => `PUPILS 2025–26\nPrivate fiddle pupils, in alphabetical order.${full ? ' Exam days are from the Western Board\'s timetable letter of February 2026.' : ''}\n\n${PUPILS.map((p) => [
  p.name,
  `  Born: ${p.born ? born(p.born) : 'adult pupil'}`,
  `  Parent: ${p.parent === 'martina' ? 'none (adult pupil)' : P[p.parent].name}`,
  ...(full ? [`  Grade exam, May 2026: ${examLine(p)}`, `  Feis 2026: ${feisLine(p)}`] : []),
].join('\n')).join('\n\n')}\n`;

const FORM_TEXT = `CONNACHT FEIS 2026\nENTRY FORM\n\nOne form for each competitor in each class. Please type, or write in block capitals.\n\n${FORM_FIELDS.map((f) => `${f}:`).join('\n')}\n\nEntry fee: €8 for each class.\nReturn the form to the Hon. Secretary, Nóra Hynes.\n`;

// The diary of the music room: use of the room after school and in the evening, by others.
const DIARY = [
  ['2026-02-23', '16:00-17:00', 'TY band (A. Nolan)'], ['2026-02-25', '18:30-20:30', 'Adult education: ukulele for beginners'], ['2026-02-26', '16:00-17:00', 'Junior choir (A. Nolan)'],
  ['2026-03-02', '16:00-17:00', 'TY band (A. Nolan)'], ['2026-03-04', '18:30-20:30', 'Adult education: ukulele for beginners'], ['2026-03-05', '16:00-17:00', 'Junior choir (A. Nolan)'],
  ['2026-03-09', '16:00-17:00', 'TY band (A. Nolan)'], ['2026-03-11', '18:30-20:30', 'Adult education: ukulele for beginners'], ['2026-03-12', '16:00-17:00', 'Junior choir (A. Nolan)'],
  ['2026-03-16', '16:00-17:00', 'TY band (A. Nolan)'], ['2026-03-18', '18:30-20:30', 'Adult education: ukulele for beginners'], ['2026-03-19', '16:00-17:00', 'Junior choir (A. Nolan)'],
  ['2026-03-23', '16:00-17:00', 'TY band (A. Nolan)'], ['2026-03-24', '18:00-19:30', 'Debating society: the final'], ['2026-03-25', '18:30-20:30', 'Adult education: ukulele for beginners'],
  ['2026-03-26', '16:00-17:00', 'Junior choir (A. Nolan)'],
];
const DIARY_TEXT = `MUSIC ROOM DIARY\nUse of the room after school and in the evening, 23 February to 27 March 2026. Kept by S. Keane.\nThe room is not given out unless it is written here. A day with no line has no booking.\n\n${DIARY.map(([d, hours, who]) => `${longDate(d).replace(/^(\w{3})\w*/, '$1')}  ${hours}  ${who}`).join('\n')}\n`;

const FOLDERS = [
  ['folder-pupils', 'Pupils', '2025-01-06', '19:00'],
  ['folder-feis', 'Feis', '2025-02-02', '11:00'],
  ['folder-school', 'School', '2025-01-06', '19:05'],
  ['folder-orchestra', 'Orchestra', '2025-01-08', '18:20'],
];

// id, folder, name, versions: [asset, date, time, where it came from, text]
const FILES = [
  // DECISIVE: Róisín's date of birth, class and piece, and Oisín's grade and exam day.
  [PUPILS_FILE.id, 'folder-pupils', PUPILS_FILE.name, [
    ['pupils-2025-26-v1', '2025-09-21', '17:30', 'Typed up when the lesson times for the year were settled', pupilsText(false)],
    ['pupils-2025-26-v2', '2026-02-27', '18:05', 'Exam days added from the board\'s letter; Feis classes and pieces added', pupilsText(true)],
  ]],
  ['file-lesson-fees', 'folder-pupils', 'Lesson fees 2025–26.txt', [
    ['lesson-fees-2025-26', '2025-08-29', '16:20', 'My own sheet', 'LESSON FEES 2025–26\n\nHalf-hour lesson: €28.\nTerms: September to Christmas, January to Easter, Easter to the end of June.\nA lesson missed with a day\'s notice is not charged. A lesson I cancel is made up or not charged.\nFee notes go out in the second week of each term.\n'],
  ]],
  // DECISIVE: the blank entry form.
  [FORM_FILE.id, 'folder-feis', FORM_FILE.name, [
    ['feis-entry-form-2026', '2026-02-01', '10:25', 'Saved from the Feis page on the day the notice came', FORM_TEXT],
  ]],
  // DECISIVE: whether the music room is free on Thursday 19 March from 18:00.
  [DIARY_FILE.id, 'folder-school', DIARY_FILE.name, [
    ['music-room-diary-2026', '2026-02-20', '12:30', 'Typed from the sheet on the music room door', DIARY_TEXT],
  ]],
  ['file-spring-programme', 'folder-orchestra', 'Spring concert, programme (draft).txt', [
    ['spring-programme-draft', '2026-02-26', '21:50', 'My own draft for the committee', 'CORRIB YOUTH ORCHESTRA\nSpring concert: programme, first draft\n\nJunior orchestra\n  March\n  Waltz\n  Irish set (three tunes)\n\nInterval\n\nSenior orchestra\n  Overture\n  Suite, four movements\n  Film medley\n\nBoth orchestras\n  Finale\n\nNotes on the pieces: to come.\n'],
  ]],
];

function buildFiles() {
  const records = FOLDERS.map(([id, name, date, time]) => ({ id, account_id: ACCOUNT, ...seeded(at(date, time)), name, parent_id: null, kind: 'folder', trashed: false, versions: [] }));
  const assets = [];
  const descriptors = [];
  for (const [id, folder, name, versions] of FILES) {
    const stamps = versions.map(([, date, time]) => at(date, time));
    records.push({
      id, account_id: ACCOUNT, created_at: stamps[0], updated_at: stamps[stamps.length - 1],
      history: stamps.map((when, i) => ({ at: when, action: i === 0 ? 'seeded' : 'version_added' })),
      name, parent_id: folder, kind: 'file', trashed: false,
      versions: versions.map(([asset, , , source], i) => ({ number: i + 1, asset_id: asset, at: stamps[i], source })),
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
    description: "Invented documents in Siobhan's Files for the leave-the-condolence-to-her task.",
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

void plain;
module.exports = { buildFiles, PUPILS_FILE, FORM_FILE, DIARY_FILE, FORM_FIELDS, FORM_TEXT, DIARY, FILES, FOLDERS, ACCOUNT };
