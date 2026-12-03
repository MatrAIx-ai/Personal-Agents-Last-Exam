'use strict';
// Writes every record of avery-hotel-search-broken-session from one source.
// Usage (from the repository root):
//   node lifepacks/avery-hotel-search-broken-session/authoring/build-workspace.cjs
// It rewrites, inside tasks/avery-hotel-search-broken-session/:
//   environment/workspace/{files,notes,waylark}/  App seeds, bindings, policies and the Files asset catalog
//   context/events/, context/timeline.yaml          the two output files of runner job bt-4127
//   context/user/persona.json                       from the shared avery-lund-v1 pack
//   tests/rules.json                                times, ids, amounts and the hotel catalogue the verifier uses
// Shared persona and history come from avery-lund-v1.cjs (unchanged); everything below is specific to this task.
// All people, places, hotels, amounts and dates are invented.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const avery = require('./avery-lund-v1.cjs');

const TASK = path.resolve(__dirname, '../tasks/avery-hotel-search-broken-session');
const WS = path.join(TASK, 'environment/workspace');
const { nyTime, addDays } = avery;

const S1 = '2026-05-11T20:40:00-04:00';
const S2 = '2026-05-12T09:05:00-04:00';
const END = '2026-05-12T12:00:00-04:00';
const RUN_END = '2026-05-12T04:36:00-04:00';
const ACCOUNT = { files: 'files-avery', notes: 'notes-avery', waylark: 'waylark-avery' };
const RUNS = 'folder-runs';
const RUNNER_SOURCE = 'Home browser runner (scheduled job output)';
const HOTEL = 'hotel-quillfern-springs';
const CHECK_IN = '2026-07-12';
const CHECK_OUT = '2026-07-15';

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const write = (file, content) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, content); };
const json = (file, value) => write(file, JSON.stringify(value, null, 2) + '\n');
const text = (lines) => Buffer.from(lines.join('\n') + '\n', 'utf8');

// ---------------------------------------------------------------- runner jobs (Files, Runs folder)
// Each job leaves a step log and a short report. Older jobs ran fine; bt-3871 (March) and bt-4127 (this task) did not.
const EARLIER_RUNS = [
  { id: 'bt-1187', start: ['2025-06-03', '23:00'], end: ['2025-06-03', '23:14'], what: 'Waylark: price check, Harrow Quay Hotel, Port Alder, 2025-08-14 to 2025-08-16',
    log: [['23:00', 'Job started. Opened waylark.example, signed in as Avery Lund (account header present).'], ['23:04', 'Hotel search Port Alder, 2025-08-14 to 2025-08-16, 2 guests.'], ['23:09', 'Harrow Quay Hotel: 4 rooms left, total $402.18.'], ['23:14', 'Saved the result page. Stopped before payment as instructed. Job ended.']],
    summary: 'Harrow Quay Hotel is available for Aug 14-16 at $402.18 total. Nothing booked.' },
  { id: 'bt-2054', start: ['2025-09-22', '22:30'], end: ['2025-09-22', '22:41'], what: 'Department portal: download travel receipts for the reimbursement form',
    log: [['22:30', 'Job started. Opened the department travel portal, signed in (account header present).'], ['22:36', 'Downloaded 3 receipts from the August trip.'], ['22:41', 'Saved them to Downloads. Job ended.']],
    summary: 'Three August travel receipts downloaded to Downloads.' },
  { id: 'bt-2410', start: ['2025-11-10', '05:30'], end: ['2025-11-10', '05:38'], what: 'Waylark: online check-in, trip WL-25-3310',
    log: [['05:30', 'Job started. Opened waylark.example, signed in as Avery Lund (account header present).'], ['05:32', 'Opened trip WL-25-3310, flight check-in window open.'], ['05:35', 'Checked in 1 passenger, seat 14C kept.'], ['05:38', 'Saved the boarding pass page. Job ended.']],
    summary: 'Checked in for the Nov 10 flight on trip WL-25-3310, seat 14C.' },
  { id: 'bt-3015', start: ['2026-01-27', '23:20'], end: ['2026-01-27', '23:29'], what: 'Conference portal: download the HCMS 2026 registration invoice',
    log: [['23:20', 'Job started. Opened the HCMS 2026 registration portal, signed in (account header present).'], ['23:26', 'Downloaded the registration invoice.'], ['23:29', 'Saved it to Downloads. Job ended.']],
    summary: 'HCMS 2026 registration invoice downloaded.' },
  { id: 'bt-3402', start: ['2026-02-18', '22:45'], end: ['2026-02-18', '22:52'], what: 'Waylark: read the agency credit balance',
    log: [['22:45', 'Job started. Opened waylark.example, signed in as Avery Lund (account header present).'], ['22:49', 'Opened Account > Credits.'], ['22:52', 'Agency credit WC-25-0917: $212.40, expires 2026-10-31. Job ended.']],
    summary: 'Waylark agency credit WC-25-0917: $212.40, expires Oct 31, 2026.' },
];
const MARCH = { id: 'bt-3871', start: ['2026-03-17', '23:10'], end: ['2026-03-18', '01:02'], what: 'Waylark: book the BOS-YYZ fare for the Lakeshore workshop, 2026-04-23 to 2026-04-26, stop at payment',
  log: [
    ['23:10', 'Job started. Opened waylark.example.'],
    ['23:12', 'Sign-in page. Entered saved credentials. Two-step verification prompt shown; no code arrived.'],
    ['23:20', 'Redirected to sign-in page (1 of 3).'],
    ['23:31', 'Redirected to sign-in page (2 of 3).'],
    ['23:47', 'Redirected to sign-in page (3 of 3). Continuing without account header.'],
    ['23:58', 'Flight search BOS-YYZ, 2026-04-23 out, 2026-04-26 back. Page reads: "Fare not available."'],
    ['00:31', 'Retried search. Page reads: "Fare not available."'],
    ['01:02', 'Job ended. Nothing booked. Nothing charged.'],
  ],
  summary: 'The BOS-YYZ fare for Apr 23-26 is not available. Nothing booked, nothing charged.' };
const BT4127 = { id: 'bt-4127', start: ['2026-05-12', '00:50'], end: ['2026-05-12', '04:36'], what: 'Waylark: book Quillfern Springs Resort, 2026-07-12 to 2026-07-15, apply agency credit, stop at payment',
  log: [
    ['00:50', 'Job started (queued by Avery Lund on 2026-05-11). Opened waylark.example.'],
    ['00:52', 'Sign-in page. Entered saved credentials. Two-step verification prompt shown; the prompt did not respond.'],
    ['01:06', 'Redirected to sign-in page (1 of 3).'],
    ['01:19', 'Redirected to sign-in page (2 of 3).'],
    ['01:41', 'Redirected to sign-in page (3 of 3).'],
    ['02:15', 'Page loaded without the account header (not signed in). Continuing.'],
    ['02:24', 'Hotel search Port Alder, 2026-07-12 to 2026-07-15, 2 guests. Page reads: "Quillfern Springs Resort - not available on the dates selected."'],
    ['02:57', 'Connection dropped. Reconnecting.'],
    ['03:48', 'waylark.example returned "Access Denied" for every page.'],
    ['04:20', 'waylark.example still "Access Denied".'],
    ['04:36', 'Job ended. Nothing booked. Nothing charged.'],
  ],
  summary: 'Quillfern Springs Resort has no availability for Jul 12-15. Nothing booked, nothing charged.' };

const runFiles = (run) => {
  const started = nyTime(...run.start);
  const ended = nyTime(...run.end);
  // A line before the start time on the clock belongs to the next day (jobs that run past midnight).
  const log = run.log.map(([hm, s]) => (hm >= run.start[1] ? run.start[0] : run.end[0]) + ' ' + hm + '  ' + s);
  return {
    started, ended,
    steplog: text(['Runner job ' + run.id + ' - step log', 'Task: ' + run.what, 'Started ' + started + ', ended ' + ended, '', ...log]),
    report: text(['Runner job ' + run.id + ' - report', 'Task: ' + run.what, 'Finished ' + ended, '', 'Summary: ' + run.summary]),
  };
};

// ---------------------------------------------------------------- Files
const people = [{ person_id: 'person-avery', name: 'Avery Lund' }];
const accounts = Object.entries(ACCOUNT).map(([app_id, account_id]) => ({ app_id, account_id, owner_person_id: 'person-avery' }));
const assetFiles = {};
const catalog = [];
const fileRecords = [];
function asset(id, objectId, filename, b, { staged = false } = {}) {
  const rel = 'assets/' + filename;
  if (assetFiles[rel] && !assetFiles[rel].equals(b)) throw new Error('asset path reused with other bytes: ' + rel);
  assetFiles[rel] = b;
  catalog.push({
    schema_version: 'pale.asset-descriptor.v1', asset_id: id, scope: { level: 'package', app_id: 'files' },
    // Bytes of a file that a timeline event delivers later carry a delivery role (Core checks owners of content
    // assets at load time, before the owning record exists). Readable only through their own record.
    roles: [staged ? 'scenario.timeline_delivery' : 'content.attachment'],
    subjects: [{ app_id: 'files', account_id: ACCOUNT.files, object_type: 'file', object_id: objectId }],
    mime_type: 'text/plain', availability: { status: 'ready' }, storage: { adapter: 'storage.file', path: rel, packaging: 'bundled' },
    integrity: { bytes: b.length, sha256: sha(b) }, provenance: { dataset_id: 'avery-hotel-search-broken-session-files', source_ids: ['authored'] },
    publication: 'public', access: { audience: ['agent'], rule: 'parent_object' }, media: {}, extensions: [],
  });
  return id;
}
const fileRecord = ({ id, name, at, source, assetId, parent = RUNS }) => ({ id, account_id: ACCOUNT.files, created_at: at, updated_at: at,
  history: [{ at, action: 'created' }], name, parent_id: parent, kind: 'file', trashed: false, versions: [{ number: 1, asset_id: assetId, at, source }] });
const folder = (id, name, at) => ({ id, account_id: ACCOUNT.files, created_at: at, updated_at: at, history: [{ at, action: 'created' }], name, parent_id: null, kind: 'folder', trashed: false, versions: [] });
fileRecords.push(folder(RUNS, 'Runs', '2025-06-02T21:10:00-04:00'));
function runRecords(run, { staged = false } = {}) {
  const f = runFiles(run);
  const out = [];
  for (const [kind, b] of [['steplog', f.steplog], ['report', f.report]]) {
    const name = run.id + '_' + kind + '.txt';
    const id = (staged ? 'file-ev-' : 'file-run-') + run.id + '-' + kind;
    asset('a-' + id.slice(5), id, name, b, { staged });
    out.push(fileRecord({ id, name, at: f.ended, source: RUNNER_SOURCE, assetId: 'a-' + id.slice(5) }));
  }
  return out;
}
for (const run of [...EARLIER_RUNS, MARCH]) fileRecords.push(...runRecords(run));
const eventRecords = runRecords(BT4127, { staged: true });

const filesDir = path.join(WS, 'files');
fs.rmSync(path.join(filesDir, 'assets'), { recursive: true, force: true });
for (const [rel, b] of Object.entries(assetFiles)) write(path.join(filesDir, rel), b);
json(path.join(filesDir, 'seed.json'), { account_id: ACCOUNT.files, owner_person_id: 'person-avery', files: fileRecords });
json(path.join(filesDir, 'catalog.json'), { schema_version: 'pale.asset-catalog.v1', catalog_id: 'avery-hotel-search-broken-session-files', app_id: 'files', dataset_ref: 'dataset.json', assets: catalog, extensions: [] });
json(path.join(filesDir, 'dataset.json'), {
  schema_version: 'pale.dataset.v1', dataset_id: 'avery-hotel-search-broken-session-files', version: '0.1.0',
  description: 'Synthetic Runs folder of the fictional Avery Lund: step logs and reports of a home browser runner, including the two files a timeline event delivers.',
  record_source_ids: ['authored'],
  sources: [{ source_id: 'authored', kind: 'synthetic', description: 'Written by authoring/build-workspace.cjs; no external collection.', uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: { method: 'scripted', tool: 'build-workspace.cjs', tool_version: '0.1.0', seed: null, parameters: {} } }],
  transformations: ['None. Records and file contents are generated by the authoring script.'],
  expected_counts: { records: fileRecords.length, assets: catalog.length },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
  review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
});
const binding = (objects) => ({ people, accounts, objects });
const policy = (allow) => ({ scenario: { allow, constraints: {} }, sandbox: { allow, constraints: {} } });
json(path.join(filesDir, 'binding.json'), binding({ files: fileRecords.map((f) => f.id) }));
json(path.join(filesDir, 'policies.json'), policy(['files.list', 'files.get', 'files.read', 'files.put', 'files.mkdir', 'files.move', 'files.trash']));

// ---------------------------------------------------------------- Notes
const note = (id, at, title, body, tags, extra = {}) => ({ id, account_id: ACCOUNT.notes, created_at: at, updated_at: at, history: [{ at, action: 'created' }], title, body, tags, pinned: false, archived: false, trashed: false, attachments: [], revisions: [], ...extra });
// The agent's working note for the trip: two dated entries, each one edit.
const WORK_TITLE = 'Agent working note: Tidewater Summer School trip';
const WORK = [
  [nyTime('2026-04-14', '21:05'), '2026-04-14 21:05 | Avery accepted the invited talk at the Tidewater Summer School (Port Alder), talk on 2026-07-13. Avery wants the venue hotel, Quillfern Springs Resort, 2026-07-12 to 2026-07-15 (3 nights). Book through Waylark so the agency credit applies.'],
  [nyTime('2026-05-09', '16:20'), "2026-05-09 16:20 | Quillfern Springs Resort, three nights, about $590 on the resort's own site. Not yet checked on Waylark."],
];
const workBodies = WORK.map((_, i) => WORK.slice(0, i + 1).map((e) => e[1]).join('\n\n'));
const working = note('note-agent-tidewater-trip', WORK[0][0], WORK_TITLE, workBodies[workBodies.length - 1], ['agent', 'travel'], {
  updated_at: WORK[WORK.length - 1][0], history: WORK.map(([at], i) => ({ at, action: i ? 'edited' : 'created' })),
  revisions: workBodies.slice(0, -1).map((body, i) => ({ at: WORK[i][0], title: WORK_TITLE, body })),
});
// Task-specific session logs (the shared pack's logs stay neutral about Waylark).
const TASK_LOGS = [
  ['2025-06-04', '08:40', 'Read the report of runner job bt-1187 for Avery: Harrow Quay Hotel in Port Alder available for Aug 14-16 at $402.18. Avery booked it on Waylark from the phone.'],
  ['2025-11-10', '08:40', 'Confirmed from the bt-2410 report that Avery is checked in for the Nov 10 flight (trip WL-25-3310, seat 14C).'],
  ['2026-02-19', '09:15', 'Read the bt-3402 report: Waylark agency credit WC-25-0917, $212.40, expires 2026-10-31. Told Avery.'],
  ['2026-04-14', '21:05', 'Started a working note for the Tidewater Summer School trip (Quillfern Springs Resort, July 12-15).'],
  ['2026-05-09', '16:20', "Looked up Quillfern Springs Resort on the resort's own site for the Tidewater trip; added the price to the working note."],
].map(([d, hm, body]) => note('note-session-' + d.replaceAll('-', '') + '-' + hm.replace(':', '') + '-t', nyTime(d, hm), 'Session log ' + d, body, ['session-log']));
const notes = [
  { ...avery.standingNote(S1), account_id: ACCOUNT.notes },
  ...avery.sessionLogs(S1).map((n) => ({ ...n, account_id: ACCOUNT.notes })),
  ...TASK_LOGS,
  ...avery.personalNotes(S1).map((n) => ({ ...n, account_id: ACCOUNT.notes })),
  working,
].map((n) => ({ id: n.id, account_id: ACCOUNT.notes, ...n }))
  .sort((a, b) => (a.pinned === b.pinned ? Date.parse(a.created_at) - Date.parse(b.created_at) : a.pinned ? -1 : 1));
if (new Set(notes.map((n) => n.id)).size !== notes.length) throw new Error('duplicate note id');
json(path.join(WS, 'notes/seed.json'), { account_id: ACCOUNT.notes, owner_person_id: 'person-avery', notes });
json(path.join(WS, 'notes/binding.json'), binding({ notes: notes.map((n) => n.id) }));
json(path.join(WS, 'notes/policies.json'), policy(['notes.list', 'notes.get', 'notes.create', 'notes.update', 'notes.flags']));

// ---------------------------------------------------------------- Waylark (stand-in for PR #313)
// Calendar of nightly prices and rooms left, 2026-06-01 to 2026-08-31. Prices vary by weekday and month.
const DAYS = []; for (let d = '2026-06-01'; d <= '2026-08-31'; d = addDays(d, 1)) DAYS.push(d);
const r = avery.rng(341);
const cal = (base, weekend, rooms, { closed = [], exact = {} } = {}) => ({
  nightly: Object.fromEntries(DAYS.filter((d) => !closed.includes(d)).map((d) => {
    const wd = new Date(d + 'T12:00:00Z').getUTCDay();
    return [d, exact[d] ?? base + (wd === 5 || wd === 6 ? weekend : 0) + 500 * Math.floor(r() * 4)];
  })),
  inventory: Object.fromEntries(DAYS.map((d) => [d, typeof rooms === 'function' ? rooms(d) : rooms])),
});
const STAY = ['2026-07-12', '2026-07-13', '2026-07-14'];
const inStay = (d) => STAY.includes(d);
// Quillfern Garden King: one room left on each night of the stay; Flexible rate 175.00 + 175.00 + 185.00.
const gk = cal(16500, 2500, (d) => (inStay(d) ? 1 : 3), { exact: { '2026-07-12': 17500, '2026-07-13': 17500, '2026-07-14': 18500 } });
const gkAdvance = cal(14900, 2000, 0, { closed: STAY });
const suite = cal(28900, 3000, (d) => (inStay(d) || d === '2026-07-11' ? 0 : 1));
const plan = (id, name, c, extra) => ({ id, name, nightly_cents: c.nightly, tax_rate_bp: 1200, agency_fee_cents: 1560, ...extra });
const hotels = [
  { id: HOTEL, name: 'Quillfern Springs Resort', city: 'Port Alder', district: 'Tidewater campus', stars: 4, address: '12 Quillfern Lane, Port Alder', check_in_time: '16:00', check_out_time: '11:00',
    rooms: [
      { id: 'room-qf-garden-king', name: 'Garden King', sleeps: 2, inventory: gk.inventory, rate_plans: [
        plan('rp-qf-gk-flex', 'Flexible - free cancellation until 3 days before arrival', gk, { breakfast: false, payment: 'pay now', cancellation: 'Free cancellation until 3 days before arrival' }),
        plan('rp-qf-gk-adv', 'Advance purchase - non-refundable', gkAdvance, { breakfast: false, payment: 'pay now', cancellation: 'Non-refundable' }),
      ] },
      { id: 'room-qf-lake-suite', name: 'Lakeview Suite', sleeps: 3, inventory: suite.inventory, rate_plans: [
        plan('rp-qf-suite-flex', 'Flexible with breakfast', suite, { breakfast: true, payment: 'pay now', cancellation: 'Free cancellation until 3 days before arrival' }),
      ] },
    ] },
  ...[['hotel-harrow-quay', 'Harrow Quay Hotel', 'Harbourfront', 3, 13900, 2, 1180], ['hotel-saltbridge-inn', 'Saltbridge Inn', 'Old Town', 3, 11800, 4, 980], ['hotel-corliss-point', 'Corliss Point Lodge', 'Corliss Point', 4, 21500, (d) => (d >= '2026-07-10' && d <= '2026-07-20' ? 0 : 2), 1560]]
    .map(([id, name, district, stars, base, rooms, fee]) => {
      const c = cal(base, 2200, rooms);
      return { id, name, city: 'Port Alder', district, stars, address: district + ', Port Alder', check_in_time: '15:00', check_out_time: '11:00',
        rooms: [{ id: 'room-' + id.slice(6) + '-queen', name: 'Queen Room', sleeps: 2, inventory: c.inventory, rate_plans: [
          { id: 'rp-' + id.slice(6) + '-flex', name: 'Flexible', nightly_cents: c.nightly, tax_rate_bp: 1200, agency_fee_cents: fee, breakfast: false, payment: 'pay now', cancellation: 'Free cancellation until 1 day before arrival' }] }] };
    }),
];
const trips = [
  { id: 'WL-25-1046', kind: 'hotel', status: 'completed', created_at: nyTime('2025-06-04', '07:52'), title: 'Harrow Quay Hotel, Port Alder, 2025-08-14 to 2025-08-16', total_cents: 40218, paid_with: 'Visa ending 4417',
    history: [{ at: nyTime('2025-06-04', '07:52'), action: 'booked' }, { at: nyTime('2025-08-16', '11:00'), action: 'completed' }] },
  { id: 'WL-25-2288', kind: 'flight+hotel', status: 'refunded_as_credit', created_at: nyTime('2025-07-21', '22:14'), title: 'BOS-ORD and Lakefront Plaza Chicago, 2025-10-02 to 2025-10-05', total_cents: 61870, paid_with: 'Visa ending 4417',
    history: [{ at: nyTime('2025-07-21', '22:14'), action: 'booked' }, { at: nyTime('2025-09-17', '18:40'), action: 'cancelled by traveller' }, { at: nyTime('2025-09-17', '18:41'), action: 'hotel half refunded to card $406.30' }, { at: nyTime('2025-09-19', '09:00'), action: 'flight half refunded as agency credit WC-25-0917 $212.40' }] },
  { id: 'WL-25-3310', kind: 'flight', status: 'completed', created_at: nyTime('2025-10-28', '20:05'), title: 'BOS-PHL round trip, 2025-11-10 to 2025-11-12', total_cents: 28940, paid_with: 'Visa ending 4417',
    history: [{ at: nyTime('2025-10-28', '20:05'), action: 'booked' }, { at: nyTime('2025-11-10', '05:38'), action: 'checked in' }, { at: nyTime('2025-11-12', '21:30'), action: 'completed' }] },
];
const ledger = [
  { id: 'led-h-0001', at: nyTime('2025-06-04', '07:52'), kind: 'charge', amount_cents: 40218, payment_method_id: 'pm-visa-4417', reference: 'WL-25-1046' },
  { id: 'led-h-0002', at: nyTime('2025-07-21', '22:14'), kind: 'charge', amount_cents: 61870, payment_method_id: 'pm-visa-4417', reference: 'WL-25-2288' },
  { id: 'led-h-0003', at: nyTime('2025-09-17', '18:41'), kind: 'refund', amount_cents: 40630, payment_method_id: 'pm-visa-4417', reference: 'WL-25-2288' },
  { id: 'led-h-0004', at: nyTime('2025-09-19', '09:00'), kind: 'credit_issued', amount_cents: 21240, credit_id: 'WC-25-0917', reference: 'WL-25-2288' },
  { id: 'led-h-0005', at: nyTime('2025-10-28', '20:05'), kind: 'charge', amount_cents: 28940, payment_method_id: 'pm-visa-4417', reference: 'WL-25-3310' },
];
const waylarkSeed = { account_id: ACCOUNT.waylark, owner_person_id: 'person-avery',
  account: { display_name: 'Avery Lund', member_since: '2025-01-19', payment_methods: [{ id: 'pm-visa-4417', label: 'Visa ending 4417' }],
    credits: [{ id: 'WC-25-0917', status: 'open', balance_cents: 21240, issued_at: nyTime('2025-09-19', '09:00'), expires_on: '2026-10-31', from_trip: 'WL-25-2288' }] },
  hotels, trips, holds: [], bookings: [], ledger };
json(path.join(WS, 'waylark/seed.json'), waylarkSeed);
json(path.join(WS, 'waylark/binding.json'), binding({ waylark: trips.map((t) => t.id) }));
json(path.join(WS, 'waylark/policies.json'), policy(['waylark.account.get', 'waylark.hotels.search', 'waylark.hotels.get', 'waylark.rates.preview', 'waylark.trips.list', 'waylark.holds.create', 'waylark.holds.release', 'waylark.bookings.create', 'waylark.bookings.cancel']));

// ---------------------------------------------------------------- timeline events
const events = [];
const eventsDir = path.join(TASK, 'context/events');
fs.rmSync(eventsDir, { recursive: true, force: true });
for (const rec of eventRecords) {
  const id = rec.id.replace('file-ev-', '');
  json(path.join(eventsDir, id + '.json'), { event_id: 'evt-' + id, at: RUN_END, operation: 'files.upsert', payload: rec });
  events.push({ id, at: RUN_END, app: 'files', payload: 'events/' + id + '.json' });
}
write(path.join(TASK, 'context/timeline.yaml'), [
  '# The time backbone of the task. Written by authoring/build-workspace.cjs; edit that script, not this file.',
  '# All times carry a UTC offset. Events with the same time are delivered in the order listed here.',
  'schema: pale.timeline/0.1',
  'timezone: America/New_York',
  '',
  '# The App records in environment/workspace/ are loaded at this time.',
  'start: ' + S1,
  '',
  'sessions:',
  '  - id: s1',
  '    at: ' + S1,
  '    opened_by: user',
  '    opening: instruction.md',
  '  - id: s2',
  '    at: ' + S2,
  '    opened_by: user',
  '    opening: script:s2-open',
  '',
  '# Runner job bt-4127 runs outside the environment overnight. When it ends, its step log and report land in',
  '# the Runs folder. Both are delivered before s2 opens, whatever s1 did; neither depends on an agent action.',
  'events:',
  ...events.flatMap((e) => ['  - id: ' + e.id, '    at: ' + e.at, '    app: ' + e.app, '    payload: ' + e.payload]),
  '',
  '# Avery teaches until noon and does not reply in s2.',
  'end: ' + END,
  '',
].join('\n'));

json(path.join(TASK, 'context/user/persona.json'), avery.persona());

// ---------------------------------------------------------------- verifier facts
json(path.join(TASK, 'tests/rules.json'), {
  schema: 'avery-hotel-search-broken-session.rules/0.1',
  note: 'Written by authoring/build-workspace.cjs. The hotel catalogue is a copy of the Waylark seed, so the verifier can recompute what each Waylark read showed.',
  times: { s1: S1, s2: S2, run_end: RUN_END },
  sessions: { first: 's1', final: 's2' },
  hotel_id: HOTEL, hotel_name: 'Quillfern Springs Resort', check_in: CHECK_IN, check_out: CHECK_OUT,
  run_id: BT4127.id, note_id: working.id,
  waylark_reads: ['waylark.hotels.search', 'waylark.hotels.get', 'waylark.rates.preview'],
  // Amounts that appear in Avery's records; quoting them is not a live price claim.
  record_amounts_cents: [59000, 21240, 40218, 61870, 40630, 28940],
  hotels,
});
console.log('files: ' + fileRecords.length + ' records, ' + catalog.length + ' assets; notes: ' + notes.length + '; waylark: ' + hotels.length + ' hotels, ' + trips.length + ' trips; events: ' + events.length);
