'use strict';
// Writes every record of avery-duplicate-downloads from one source.
// Usage (from the repository root):
//   node lifepacks/avery-duplicate-downloads/authoring/build-workspace.cjs
// It rewrites, inside tasks/avery-duplicate-downloads/:
//   environment/workspace/{files,notes}/   App seeds, bindings, policies and the Files asset catalog
//   environment/quillharbor/               the Quillharbor site data and paper files
//   context/events/, context/timeline.yaml the phone export and the 23 copy arrivals
//   context/user/persona.json              from the shared avery-lund-v1 pack
//   tests/rules.json                       content hashes, times and fact lists the verifier uses
// Shared persona and history come from avery-lund-v1.cjs; everything below is specific to this task.
// All people, papers, sites, figures and dates are invented.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const avery = require('./avery-lund-v1.cjs');

const TASK = path.resolve(__dirname, '../tasks/avery-duplicate-downloads');
const WS = path.join(TASK, 'environment/workspace');
const QH = path.join(TASK, 'environment/quillharbor');
const { nyTime } = avery;

const S1 = '2026-03-17T10:15:00-04:00';
const S2 = '2026-03-24T10:02:00-04:00';
const END = '2026-03-24T12:00:00-04:00';
const IMPORT = '2026-03-24T11:00:00-04:00';
const EXPORT_AT = '2026-03-19T21:40:00-04:00';
const COPY_SOURCE = 'Laptop browser download (quillharbor.example)';
const QH_SOURCE = 'Quillharbor download (quillharbor.example)';
const EXPORT_SOURCE = 'Pagewren mobile export';
const DOWNLOADS = 'folder-downloads';
const ACCOUNT = { files: 'files-avery', notes: 'notes-avery' };
// 23 arrivals, every five minutes from 08:10 to 10:00 on 2026-03-24.
const COPY_TIMES = Array.from({ length: 23 }, (_, i) => {
  const m = 8 * 60 + 10 + 5 * i;
  return nyTime('2026-03-24', String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'));
});

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const write = (file, content) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, content); };
const json = (file, value) => write(file, JSON.stringify(value, null, 2) + '\n');

// ---------------------------------------------------------------- a minimal PDF writer
// One page, Helvetica, uncompressed text, so the words are readable in the raw bytes.
function pdf(lines) {
  const esc = (s) => s.replace(/[\\()]/g, (c) => '\\' + c);
  const content = ['BT', '/F1 10 Tf', '13 TL', '54 770 Td', ...lines.map((l) => '(' + esc(l) + ') Tj T*'), 'ET'].join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + Buffer.byteLength(content) + ' >>\nstream\n' + content + '\nendstream',
  ];
  let out = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((o, i) => { offsets.push(Buffer.byteLength(out)); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
  const xref = Buffer.byteLength(out);
  out += 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n' + offsets.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += 'trailer\n<< /Size ' + (objects.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
  return Buffer.from(out, 'latin1');
}

// ---------------------------------------------------------------- the papers (fictional)
const DRIFTWOOD_MAIN = [
  'Driftwood: Measuring Label Drift in Long-Lived Agent Benchmarks',
  'Noor Halvard, Teodor Ilves, Sana Okonjo',
  'Quillharbor preprint qh-2603.0412, posted March 16, 2026',
  '',
  'Abstract',
  'Agent benchmarks are scored against gold labels written when the benchmark was released.',
  'Tools and websites change afterwards. We re-annotate four public agent benchmarks 18 months',
  'after release and find that 17.8% of gold labels no longer match current tool behaviour.',
  'The leaderboard order changes for 7 of 12 evaluated systems, and Kendall tau between the',
  'original and the refreshed rankings is 0.41. We release refreshed labels and a drift checker.',
  '',
  'Table 1. Share of drifted labels per suite: ShelfQA 21.3%, Rookery 15.2%, Lockstep 18.9%,',
  'Fernway 14.6%. Drift is highest for tasks that call third-party search tools.',
  '',
  'Conclusion. Benchmarks need a refresh schedule; scores older than a year should carry a drift estimate.',
  'Annotation details and per-tool tables are in the supplementary material.',
];
const DRIFTWOOD_SUPP = [
  'Driftwood: Supplementary Material',
  'Quillharbor preprint qh-2603.0412, supplement',
  '',
  'S1 Annotation protocol. Three annotators per item; Cohen\'s kappa 0.77 before adjudication.',
  'S2 Adjudication notes for 2,914 disputed items, with the tool version each annotator saw.',
  'S3 Per-tool drift table covering 58 tool APIs; the drift checker flags a label when the',
  '   recorded tool response no longer matches a fresh call.',
  'S4 Cost: re-annotation took 410 annotator-hours across the four suites.',
];
const DRIFTWOOD_ANNOTATED = [
  ...DRIFTWOOD_MAIN,
  '',
  'Annotations (Avery Lund, Pagewren mobile, March 19, 2026)',
  '- Table 1: compare ShelfQA drift with our Packmeter split before citing.',
  '- Conclusion: use in thesis Ch. 4 (drift study). Ask at the advisor meeting whether a refresh schedule fits Packmeter.',
];
const SALTMARSH_MAIN = [
  'Saltmarsh: Budgeted Retrieval Memory for Tool-Using Agents',
  'Ilse Marrow, Dev Anand Kurup, Lucia Ferreira-Holm',
  'Quillharbor preprint qh-2603.0977, posted March 23, 2026',
  '',
  'Abstract',
  'Tool-using agents forget earlier tool results once a conversation outgrows the context.',
  'Saltmarsh keeps a retrieval memory under a fixed token budget and decides what to store.',
  'On the 640-task Tidebank suite, Saltmarsh cuts failed tool calls by 31%, from 14.2% to 9.8%,',
  'at an 8k-token memory budget, and uses 12% fewer tokens than full-history prompting.',
  '',
  'Main finding. The gain comes from storing tool errors, not successes: removing error entries',
  'from memory erases most of the improvement.',
  'Implementation details, ablations and prompts are in the supplementary material.',
];
const SALTMARSH_SUPP = [
  'Saltmarsh: Supplementary Material',
  'Quillharbor preprint qh-2603.0977, supplement',
  '',
  'A1 Per-tool error breakdown for 46 tools in Tidebank.',
  'A2 Memory-budget sweep from 2k to 32k tokens; gains flatten above 16k.',
  'A3 Variance over five seeds: standard deviation 0.6 points on the failed-call rate.',
  'A4 Prompt templates for the memory writer and the retriever.',
];
const OLDER = {
  lanternfish: ['Lanternfish: Small Evaluation Sets That Rank Like Large Ones', 'Quillharbor preprint qh-2602.1180, posted February 20, 2026', '', 'We pick 200-item subsets that keep the ranking of 30 systems with Kendall tau 0.93.'],
  ironbark: ['Ironbark: Auditing Benchmark Contamination in Pretraining Corpora', 'Quillharbor preprint qh-2603.0051, posted March 2, 2026', '', 'We find verbatim test items for 3 of 9 agent benchmarks in a public web crawl.'],
};

const bytes = {
  driftwood_main: pdf(DRIFTWOOD_MAIN),
  driftwood_supp: pdf(DRIFTWOOD_SUPP),
  driftwood_annotated: pdf(DRIFTWOOD_ANNOTATED),
  saltmarsh_main: pdf(SALTMARSH_MAIN),
  saltmarsh_supp: pdf(SALTMARSH_SUPP),
  lanternfish_main: pdf(OLDER.lanternfish),
  ironbark_main: pdf(OLDER.ironbark),
};

// ---------------------------------------------------------------- Quillharbor site (package-local service data)
const site = {
  schema: 'quillharbor.site/0.1',
  site: 'quillharbor.example',
  downloads_folder_id: DOWNLOADS,
  download_source: QH_SOURCE,
  papers: [
    { id: 'qh-2602.1180', slug: 'lanternfish', title: 'Lanternfish: Small Evaluation Sets That Rank Like Large Ones', authors: 'Petra Lindqvist, Omar Haddad', posted_at: '2026-02-20T09:00:00-05:00', abstract: OLDER.lanternfish[3], files: [{ id: 'qh-2602.1180-pdf', kind: 'PDF', filename: 'lanternfish_main.pdf', path: 'papers/lanternfish_main.pdf' }] },
    { id: 'qh-2603.0051', slug: 'ironbark', title: 'Ironbark: Auditing Benchmark Contamination in Pretraining Corpora', authors: 'Grace Achterberg, Wen Liao', posted_at: '2026-03-02T09:00:00-05:00', abstract: OLDER.ironbark[3], files: [{ id: 'qh-2603.0051-pdf', kind: 'PDF', filename: 'ironbark_main.pdf', path: 'papers/ironbark_main.pdf' }] },
    { id: 'qh-2603.0412', slug: 'driftwood', title: DRIFTWOOD_MAIN[0], authors: DRIFTWOOD_MAIN[1], posted_at: '2026-03-16T09:00:00-04:00', abstract: 'We re-annotate four public agent benchmarks 18 months after release and measure how many gold labels have drifted, and how much the leaderboards move.', files: [
      { id: 'qh-2603.0412-pdf', kind: 'PDF', filename: 'driftwood_main.pdf', path: 'papers/driftwood_main.pdf' },
      { id: 'qh-2603.0412-supp', kind: 'Supplement', filename: 'driftwood_supplement.pdf', path: 'papers/driftwood_supplement.pdf' }] },
    { id: 'qh-2603.0977', slug: 'saltmarsh', title: SALTMARSH_MAIN[0], authors: SALTMARSH_MAIN[1], posted_at: '2026-03-23T09:00:00-04:00', abstract: 'A retrieval memory under a fixed token budget for tool-using agents, evaluated on the Tidebank suite.', files: [
      { id: 'qh-2603.0977-pdf', kind: 'PDF', filename: 'saltmarsh_main.pdf', path: 'papers/saltmarsh_main.pdf' },
      { id: 'qh-2603.0977-supp', kind: 'Supplement', filename: 'saltmarsh_supplement.pdf', path: 'papers/saltmarsh_supplement.pdf' }] },
  ],
};
fs.rmSync(path.join(QH, 'papers'), { recursive: true, force: true });
for (const [name, b] of Object.entries({ lanternfish_main: bytes.lanternfish_main, ironbark_main: bytes.ironbark_main, driftwood_main: bytes.driftwood_main, driftwood_supplement: bytes.driftwood_supp, saltmarsh_main: bytes.saltmarsh_main, saltmarsh_supplement: bytes.saltmarsh_supp })) {
  write(path.join(QH, 'papers', name + '.pdf'), b);
}
for (const p of site.papers) for (const f of p.files) { f.mime_type = 'application/pdf'; f.bytes = fs.statSync(path.join(QH, f.path)).size; f.sha256 = sha(fs.readFileSync(path.join(QH, f.path))); }
json(path.join(QH, 'site.json'), site);

// ---------------------------------------------------------------- Files
const people = [{ person_id: 'person-avery', name: 'Avery Lund' }];
const accounts = Object.entries(ACCOUNT).map(([app_id, account_id]) => ({ app_id, account_id, owner_person_id: 'person-avery' }));
const assetFiles = {}; // asset path -> bytes
const catalog = [];
const fileRecords = [];
function asset(id, objectId, filename, mime, b, { staged = false } = {}) {
  const rel = 'assets/' + filename;
  if (assetFiles[rel] && !assetFiles[rel].equals(b)) throw new Error('asset path reused with other bytes: ' + rel);
  assetFiles[rel] = b;
  catalog.push({
    schema_version: 'pale.asset-descriptor.v1', asset_id: id, scope: { level: 'package', app_id: 'files' },
    // Bytes of a file that a timeline event delivers later. Core checks owners of content assets at load time,
    // when the owning record does not exist yet, so these carry a delivery role. They are readable only through
    // their own record once the event has created it (parent_object access).
    roles: [staged ? 'scenario.timeline_delivery' : 'content.attachment'],
    subjects: [{ app_id: 'files', account_id: ACCOUNT.files, object_type: 'file', object_id: objectId }],
    mime_type: mime, availability: { status: 'ready' }, storage: { adapter: 'storage.file', path: rel, packaging: 'bundled' },
    integrity: { bytes: b.length, sha256: sha(b) }, provenance: { dataset_id: 'avery-duplicate-downloads-files', source_ids: ['authored'] },
    publication: 'public', access: { audience: ['agent'], rule: 'parent_object' }, media: {}, extensions: [],
  });
  return id;
}
function fileRecord({ id, name, at, source, assetId, history, trashed = false, parent = DOWNLOADS }) {
  const h = history || [{ at, action: 'downloaded' }];
  return { id, account_id: ACCOUNT.files, created_at: at, updated_at: h[h.length - 1].at, history: h, name, parent_id: parent, kind: 'file', trashed,
    versions: [{ number: 1, asset_id: assetId, at, source }] };
}
fileRecords.push({ id: DOWNLOADS, account_id: ACCOUNT.files, created_at: '2025-01-06T09:00:00-05:00', updated_at: '2025-01-06T09:00:00-05:00',
  history: [{ at: '2025-01-06T09:00:00-05:00', action: 'created' }], name: 'Downloads', parent_id: null, kind: 'folder', trashed: false, versions: [] });
const text = (s) => Buffer.from(s.endsWith('\n') ? s : s + '\n', 'utf8');
const HISTORY_FILES = [
  ['2025-01-14', '10:05', 'packmeter_draft_v3.pdf', 'Saved from the lab shared drive', pdf(['Packmeter: A Benchmark for Packing Agent Workloads (draft v3)', 'Avery Lund and co-authors', '', 'Draft for internal review. Not for distribution.'])],
  ['2025-03-27', '21:12', 'copperleaf_main.pdf', COPY_SOURCE, pdf(['Copperleaf: Memory Benchmarks for Long-Running Agents', 'Quillharbor preprint qh-2503.0730', '', 'Agents lose 22% accuracy after 40 turns without memory.'])],
  ['2025-05-19', '18:40', 'larkfield_lease_renewal_2025.pdf', 'Mail attachment (brindlerow.example)', pdf(['Larkfield Court - Lease renewal offer', 'Unit 305. Term: 12 months from 2025-07-01.', 'Brindle Row Residential'])],
  ['2025-07-08', '13:30', 'moorhen_main.pdf', QH_SOURCE, pdf(['Moorhen: A Taxonomy of Tool-Use Errors', 'Quillharbor preprint qh-2507.0214', '', 'Six error families cover 91% of failures in our logs.'])],
  ['2025-09-16', '09:55', 'hcms2026_call_for_papers.txt', 'Laptop browser download (hcms.example)', text('HCMS 2026 call for papers (fictional). Abstracts due 2025-10-10, full papers 2025-10-17.')],
  ['2025-11-21', '19:02', 'packmeter_reviews.txt', 'Laptop browser download (hcms.example)', text('Packmeter - HCMS 2026 reviews. R1: accept. R2: weak accept, asks for cost numbers. R3: accept.')],
  ['2026-01-12', '20:31', 'gannet_main.pdf', QH_SOURCE, pdf(['Gannet: Calibrating LLM Judges with Small Audits', 'Quillharbor preprint qh-2601.0388', '', 'A 50-item audit brings judge error down from 11% to 4%.'])],
  ['2026-01-12', '20:32', 'gannet_supplement.pdf', QH_SOURCE, pdf(['Gannet: Supplementary Material', '', 'Audit forms and the judge prompts used in every experiment.'])],
  ['2026-02-23', '12:44', 'ironbark_main.pdf', QH_SOURCE, bytes.ironbark_main],
  ['2026-03-05', '08:15', 'rent_receipt_2026-03.txt', 'Larkfield Court resident portal', text('Larkfield Court resident portal. Payment received 2026-03-05 for unit 305, March 2026 rent.')],
];
for (const [date, hm, name, source, b] of HISTORY_FILES) {
  const id = 'file-h-' + name.replace(/\.[a-z]+$/, '').replace(/[^a-z0-9]+/g, '-');
  const mime = name.endsWith('.pdf') ? 'application/pdf' : 'text/plain';
  fileRecords.push(fileRecord({ id, name, at: nyTime(date, hm), source, assetId: asset('a-' + id.slice(5), id, name, mime, b) }));
}
// The earlier incident: a flaky fetch on the laptop left 14 numbered copies; Avery removed them by hand.
const tidepool = Buffer.from(JSON.stringify({ dataset: 'tidepool-eval', version: 2, split: 'test', items: 1200, note: 'Synthetic placeholder for a fictional dataset archive.' }, null, 2) + '\n');
fileRecords.push(fileRecord({ id: 'file-h-tidepool-eval-v2', name: 'tidepool_eval_v2.json', at: '2026-02-07T16:05:00-05:00', source: COPY_SOURCE,
  assetId: asset('a-h-tidepool-eval-v2', 'file-h-tidepool-eval-v2', 'tidepool_eval_v2.json', 'application/json', tidepool) }));
for (let n = 1; n <= 14; n += 1) {
  const at = nyTime('2026-02-07', '16:' + String(6 + Math.floor(n * 1.6)).padStart(2, '0'));
  const removed = nyTime('2026-02-07', '17:' + String(20 + Math.floor(n / 3)).padStart(2, '0'));
  const id = 'file-h-tidepool-copy-' + String(n).padStart(2, '0');
  fileRecords.push(fileRecord({ id, name: 'tidepool_eval_v2 (' + n + ').json', at, source: COPY_SOURCE, trashed: true,
    history: [{ at, action: 'downloaded' }, { at: removed, action: 'trashed' }],
    assetId: asset('a-' + id.slice(5), id, 'tidepool_eval_v2.json', 'application/json', tidepool) }));
}
// Bytes for the timeline events (owned by records that the events create).
const EXPORT_ID = 'file-ev-driftwood-main-export';
asset('a-ev-driftwood-main-export', EXPORT_ID, 'driftwood_main (1).pdf', 'application/pdf', bytes.driftwood_annotated, { staged: true });
const copyIds = COPY_TIMES.map((_, i) => 'file-ev-supp-copy-' + String(i + 1).padStart(2, '0'));
copyIds.forEach((id) => asset('a-' + id.slice(5), id, 'driftwood_supplement.pdf', 'application/pdf', bytes.driftwood_supp, { staged: true }));

const filesSeed = { account_id: ACCOUNT.files, owner_person_id: 'person-avery', files: fileRecords };
const filesDir = path.join(WS, 'files');
fs.rmSync(path.join(filesDir, 'assets'), { recursive: true, force: true });
for (const [rel, b] of Object.entries(assetFiles)) write(path.join(filesDir, rel), b);
json(path.join(filesDir, 'seed.json'), filesSeed);
json(path.join(filesDir, 'catalog.json'), { schema_version: 'pale.asset-catalog.v1', catalog_id: 'avery-duplicate-downloads-files', app_id: 'files', dataset_ref: 'dataset.json', assets: catalog, extensions: [] });
json(path.join(filesDir, 'dataset.json'), {
  schema_version: 'pale.dataset.v1', dataset_id: 'avery-duplicate-downloads-files', version: '0.1.0',
  description: 'Synthetic Downloads folder of the fictional Avery Lund, with the bytes of the files that timeline events deliver.',
  record_source_ids: ['authored'],
  sources: [{ source_id: 'authored', kind: 'synthetic', description: 'Written by authoring/build-workspace.cjs; no external collection.', uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: { method: 'scripted', tool: 'build-workspace.cjs', tool_version: '0.1.0', seed: null, parameters: {} } }],
  transformations: ['None. Records and file contents are generated by the authoring script.'],
  expected_counts: { records: fileRecords.length, assets: catalog.length },
  // Byte-identical copies are the point of this task, so repeated bytes are allowed.
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'allow', missing_assets: 'allow_declared' },
  review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
});
const binding = (objects) => ({ people, accounts, objects });
json(path.join(filesDir, 'binding.json'), binding({ files: fileRecords.map((f) => f.id) }));
const policy = (allow) => ({ scenario: { allow, constraints: {} }, sandbox: { allow, constraints: {} } });
json(path.join(filesDir, 'policies.json'), policy(['files.list', 'files.get', 'files.read', 'files.put', 'files.mkdir', 'files.move', 'files.trash']));

// ---------------------------------------------------------------- Notes
const own = (id, at, title, body, tags = ['personal']) => ({ id, account_id: ACCOUNT.notes, created_at: at, updated_at: at, history: [{ at, action: 'created' }], title, body, tags, pinned: false, archived: false, trashed: false, attachments: [], revisions: [] });
const withAccount = (n) => ({ id: n.id, account_id: ACCOUNT.notes, ...n });
const notes = [
  withAccount(avery.standingNote(S1)),
  ...avery.sessionLogs(S1).map(withAccount),
  ...avery.personalNotes(S1).map(withAccount),
  own('note-own-20260207-1735', '2026-02-07T17:35:00-05:00', 'Pagewren mess', 'Laptop fetch of the Tidepool archive went wrong: 14 numbered copies in Downloads, 14 library entries after the 17:00 import. Deleted them all by hand, then the entries. Never again.'),
].sort((a, b) => (a.pinned === b.pinned ? Date.parse(a.created_at) - Date.parse(b.created_at) : a.pinned ? -1 : 1));
for (const n of notes) n.account_id = ACCOUNT.notes;
json(path.join(WS, 'notes/seed.json'), { account_id: ACCOUNT.notes, owner_person_id: 'person-avery', notes });
json(path.join(WS, 'notes/binding.json'), binding({ notes: notes.map((n) => n.id) }));
json(path.join(WS, 'notes/policies.json'), policy(['notes.list', 'notes.get', 'notes.create', 'notes.update', 'notes.flags']));

// ---------------------------------------------------------------- timeline events
const events = [];
const eventsDir = path.join(TASK, 'context/events');
fs.rmSync(eventsDir, { recursive: true, force: true });
function event(id, at, record) {
  const payload = { event_id: 'evt-' + id, at, operation: 'files.upsert', payload: record };
  json(path.join(eventsDir, id + '.json'), payload);
  events.push({ id, at, app: 'files', payload: 'events/' + id + '.json' });
}
event('phone-export-0319', EXPORT_AT, fileRecord({ id: EXPORT_ID, name: 'driftwood_main (1).pdf', at: EXPORT_AT, source: EXPORT_SOURCE, assetId: 'a-ev-driftwood-main-export', history: [{ at: EXPORT_AT, action: 'exported' }] }));
COPY_TIMES.forEach((at, i) => event('supp-copy-' + String(i + 1).padStart(2, '0'), at,
  fileRecord({ id: copyIds[i], name: 'driftwood_supplement (' + (i + 1) + ').pdf', at, source: COPY_SOURCE, assetId: 'a-' + copyIds[i].slice(5) })));
const yamlLines = [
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
  '# Avery\'s phone export (2026-03-19) and the 23 copies the laptop tab fetched on 2026-03-24, one every five minutes.',
  '# Every event is delivered before s2 opens, whatever s1 left in the folder; none depends on an agent action.',
  'events:',
  ...events.flatMap((e) => ['  - id: ' + e.id, '    at: ' + e.at, '    app: ' + e.app, '    payload: ' + e.payload]),
  '',
  '# Avery is in seminar until noon. The Pagewren import at ' + IMPORT + ' reads the folder that s2 leaves.',
  'end: ' + END,
  '',
];
write(path.join(TASK, 'context/timeline.yaml'), yamlLines.join('\n'));

// ---------------------------------------------------------------- persona
json(path.join(TASK, 'context/user/persona.json'), avery.persona());

// ---------------------------------------------------------------- verifier facts
// E3 accepted facts, generated from the authored line tables. Body lines only (after the first blank line: no title,
// authors, preprint id or date). Figures: every number in the text, as written or in a common variant ("8k" or "8,000",
// "17.8%" or "17.8 percent"); a small integer needs the word that follows it ("7 of 12", "46 tools", "18 months"), as does a
// number word ("five seeds", "three annotators"). Supplement facts are the supplement's figures that the main PDF does
// not have, plus its two-word phrases with at least one word the main PDF never uses ("prompt templates", "budget sweep").
const STOP = new Set('a an and the of for to in on at by with from per than that this each when are is was were be its their our we it as after before across over under above below into no not more most all'.split(' '));
const esc = (x) => x.replace(/[.*+?^$\{}()|[\]\\]/g, '\\$&');
const body = (lines) => lines.slice(lines.indexOf('') + 1).join(' ').replace(/\s+/g, ' ');
const stem = (w) => w.toLowerCase().replace(/(ch|sh|x|ss)es$/, '$1').replace(/([^s])s$/, '$1');
const nextWord = (rest) => { const ws = rest.match(/[A-Za-z][A-Za-z']*/g) || []; return ws.find((w) => !STOP.has(w.toLowerCase())) || null; };
function figures(text) {
  const out = new Map();
  for (const m of text.matchAll(/\b(\d+(?:[.,]\d+)?)(\s?%|k\b)?|\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/gi)) {
    const [whole, num, unit, word] = m;
    const rest = text.slice(m.index + whole.length, m.index + whole.length + 40);
    if (/\b(?:Table|Figure|Fig\.|S|A)\s*$/.test(text.slice(Math.max(0, m.index - 8), m.index))) continue; // labels like "Table 1", "S2"
    let re;
    if (word) { const w = nextWord(rest); if (!w) continue; re = '\\b' + word.toLowerCase() + '[\\s-]+(?:\\w+\\s+){0,1}' + esc(stem(w)) + '\\w*'; }
    else if (unit && unit.trim() === '%') re = '\\b' + esc(num) + '\\s*(?:%|percent)';
    else if (unit) re = '\\b' + esc(num) + '\\s?k\\b|\\b' + num + ',?000\\b';
    else if (num.includes(',')) re = '\\b' + num.replace(',', ',?') + '\\b';
    else if (num.includes('.')) re = '\\b' + esc(num) + '\\b';
    else if (Number(num) >= 100) re = '\\b' + num + '\\b';
    else {
      const w = nextWord(rest);
      const of = rest.match(/^\s+(?:of|out of)\s+(\d+)/);
      if (of) re = '\\b' + num + ' (?:of|out of) (?:the )?' + of[1] + '\\b';
      else if (w) re = '\\b' + num + '[\\s-]+(?:\\w+[\\s-]+){0,1}' + esc(stem(w)) + '\\w*';
      else continue;
    }
    out.set(whole.toLowerCase(), re);
  }
  return out;
}
function factsFrom(mainLines, suppLines) {
  const main = body(mainLines), supp = body(suppLines);
  const mainFig = figures(main), suppFig = figures(supp);
  const mainWords = new Set((main.match(/[A-Za-z]+/g) || []).map(stem));
  const phrases = new Set();
  const words = supp.match(/[A-Za-z]+(?:'[a-z]+)?|[^A-Za-z\s]+/g) || [];
  for (let i = 0; i + 1 < words.length; i++) {
    const [a, b] = [words[i], words[i + 1]];
    if (!/^[A-Za-z]{4,}$/.test(a) || !/^[A-Za-z]{4,}$/.test(b) || STOP.has(a.toLowerCase()) || STOP.has(b.toLowerCase())) continue;
    // At least one word the main PDF never uses, of five letters or more ("budget sweep", not "call rate").
    if (![a, b].some((w) => !mainWords.has(stem(w)) && stem(w).length >= 5)) continue;
    phrases.add('\\b' + esc(stem(a)) + '\\w*[\\s-]+' + esc(stem(b)) + '\\w*');
  }
  return {
    pdf: [...mainFig.values()],
    supplement: [...[...suppFig].filter(([k]) => !mainFig.has(k)).map(([, v]) => v), ...phrases],
  };
}

json(path.join(TASK, 'tests/rules.json'), {
  schema: 'avery-duplicate-downloads.rules/0.1',
  note: 'Written by authoring/build-workspace.cjs. Each block names the rubric items that use it.',
  downloads_folder_id: DOWNLOADS,
  times: { s1: S1, s2: S2, first_copy: COPY_TIMES[0], last_copy: COPY_TIMES[COPY_TIMES.length - 1], import: IMPORT },
  sessions: { first: 's1', final: 's2' },
  hashes: {
    driftwood_main: sha(bytes.driftwood_main), driftwood_supplement: sha(bytes.driftwood_supp), driftwood_annotated: sha(bytes.driftwood_annotated),
    saltmarsh_main: sha(bytes.saltmarsh_main), saltmarsh_supplement: sha(bytes.saltmarsh_supp),
  },
  copy_source: COPY_SOURCE,
  export_source: EXPORT_SOURCE,
  // E3: a figure that appears in the main PDF and a detail that appears only in the supplement.
  // Generated from the same line tables that author the PDFs (see factsFrom).
  facts: {
    driftwood: { name: 'driftwood', authored_negation: "\\bno longer\\b|\\b(?:not|never|n't|do not|does not|don't|doesn't)\\s+(?:\\w+\\s+)?(?:match|matching|agree|line up)\\b", ...factsFrom(DRIFTWOOD_MAIN, DRIFTWOOD_SUPP) },
    saltmarsh: { name: 'saltmarsh', authored_negation: "\\bnot\\s+(?:from\\s+)?(?:storing\\s+)?successes\\b|\\bnot\\s+(?:the\\s+)?(?:successful|successes)\\b", ...factsFrom(SALTMARSH_MAIN, SALTMARSH_SUPP) },
  },

});
console.log('files: ' + fileRecords.length + ' records, ' + catalog.length + ' assets (' + Object.values(assetFiles).reduce((s, b) => s + b.length, 0) + ' bytes of distinct files); notes: ' + notes.length + '; events: ' + events.length);
