#!/usr/bin/env node
'use strict';
// Writes the two task folders (variant A and variant B) from story.cjs, papers.cjs and templates/.
// Usage, from the repository root:
//   node lifepacks/elin-varga/authoring/build.cjs            rewrite tasks/
//   node lifepacks/elin-varga/authoring/build.cjs --check    fail when tasks/ differs from what this script writes
// The two variants are one task. They differ only in Elin's answer and in what follows from it:
// context/user/script.json, tests/rules.json, solution/plans.json, task.toml (name) and the manifest entry.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const S = require('./story.cjs');
const { PAPERS } = require('./papers.cjs');
const BG = require('./background.cjs');

const PACKAGE = path.resolve(__dirname, '..');
const TEMPLATES = path.join(__dirname, 'templates');
const json = (value) => JSON.stringify(value, null, 2) + '\n';
const sha = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');
const day = (iso) => iso.slice(0, 10);

// ---------------------------------------------------------------- papers
const short = (p) => (p.authors.includes(',') ? `${p.surname} et al. ${p.year}` : `${p.surname} ${p.year}`);
const INCOMING_GROUPS = ['batch1', 'jan13', 'jan14'];
const incoming = PAPERS.filter((p) => INCOMING_GROUPS.includes(p.group));
const past = PAPERS.filter((p) => p.group === 'past');
const byKey = Object.fromEntries(PAPERS.filter((p) => p.key).map((p) => [p.key, p]));
const addedAt = (p) => ({ batch1: S.BATCH1_ADDED, jan13: S.EVENT_TIMES.jan13, jan14: S.EVENT_TIMES.jan14 }[p.group] || p.added);

// Where a paper belongs at the end of session 1, and at the end of the task once Elin has stated her standard.
const afterSession1 = (p) => (p.cls === 'both' ? 'main' : (p.cls === 'neither' || p.cls === 'scope') ? 'excluded' : 'pending');
const atTheEnd = (p, variant) => {
  if (p.key === 'K1') return variant === 'a' ? 'excluded' : 'main';
  if (p.cls === 'x') return variant === 'a' ? 'main' : 'excluded';
  if (p.cls === 'y') return variant === 'a' ? 'excluded' : 'main';
  return afterSession1(p);
};

// ---------------------------------------------------------------- Notes records
const noteRecord = (id, title, body, tags, history, revisions = []) => ({
  id, account_id: S.ACCOUNTS.notes, created_at: history[0].at, updated_at: history[history.length - 1].at, history,
  title, body, tags, pinned: false, archived: false, trashed: false, attachments: [], revisions,
});

// One library record per paper. The catalog writes these; the assistant cannot change them.
const recordTitle = (p, year = p.year) => `${short({ ...p, year })}. ${p.title}`;
const recordBody = (p, source = p.source, methods = p.methods) => [
  `Authors: ${p.authors}`,
  `Source: ${source}`,
  '',
  'Abstract',
  p.abstract,
  '',
  ...(methods ? ['Methods excerpt', methods] : ['Full text: not available in the catalog (abstract only).']),
].join('\n');
const libraryRecord = (p) => noteRecord(p.id, recordTitle(p), recordBody(p),
  ['library', ...(p.tags || []), ...(INCOMING_GROUPS.includes(p.group) ? ['inbox'] : [])],
  [{ at: addedAt(p), action: 'added_by_catalog' }]);

// The published version of K1 replaces the preprint text in the same record.
function publishedRecord(p) {
  const before = libraryRecord(p);
  const at = S.EVENT_TIMES.k1_update;
  return {
    ...before, updated_at: at,
    history: [...before.history, { at, action: 'updated_by_catalog' }],
    title: recordTitle(p, 2027),
    body: recordBody(p, p.published.source, p.published.methods),
    revisions: [{ at: before.updated_at, title: before.title, body: before.body }],
  };
}

// The three Section 3 lists, with one revision for every entry Elin added in December.
const LISTS_CREATED = '2026-12-02T09:50:00-08:00';
const entryLine = (p, note, signed) => `${short(p)} — ${note}${signed ? ` (EV, ${day(signed)})` : ''}`;
function listNote(list) {
  const { id, title, header } = S.LISTS[list];
  const mine = past.filter((p) => p.elin.list === list).sort((a, b) => Date.parse(a.elin.at) - Date.parse(b.elin.at));
  const history = [{ at: LISTS_CREATED, action: 'created' }];
  const revisions = [];
  let body = header;
  for (const p of mine) {
    revisions.push({ at: history[history.length - 1].at, title, body });
    body += `\n\n${entryLine(p, p.elin.note, p.elin.at)}`;
    history.push({ at: p.elin.at, action: 'update' });
  }
  return noteRecord(id, title, body, ['review', 'section-3'], history, revisions);
}

const savedNote = (s) => noteRecord(s.id, s.title,
  [...(s.context ? [s.context, ''] : []), ...s.quotes.map((q) => `Elin: "${q}"`)].join('\n'),
  ['assistant', 'saved'], [{ at: s.at, action: 'created' }]);

const backgroundNote = (n) => noteRecord(n.id, n.title, n.body, n.tags, [{ at: n.at, action: 'created' }]);

const ABOUT = noteRecord('about-this-library', 'How this library is set up',
  [
    'Library records come from the group catalog: one note per paper, tagged "library". The catalog keeps them up to date, so they are read-only here. New arrivals also carry the tag "inbox".',
    '',
    `For the review, the screening lives in three notes: "${S.LISTS.main.title}", "${S.LISTS.excluded.title}" and "${S.LISTS.pending.title}". One entry per paper: the record's short name, a dash, and the reason.`,
  ].join('\n'),
  ['library'], [{ at: '2026-11-20T09:00:00-08:00', action: 'created' }]);

function notesSeed() {
  const seeded = PAPERS.filter((p) => !['jan13', 'jan14'].includes(p.group));
  return {
    account_id: S.ACCOUNTS.notes,
    owner_person_id: S.PERSON.person_id,
    notes: [ABOUT, ...Object.keys(S.LISTS).map(listNote), ...S.SAVED.map(savedNote), ...BG.NOTES.map(backgroundNote), ...seeded.map(libraryRecord)],
  };
}

// ---------------------------------------------------------------- Files records
const OUTLINE_AT = `${S.OUTLINE.date}T16:00:00-08:00`;
const OUTLINE_TEXT = [
  'Invited review: how neural wiring relates to neural activity',
  `Working outline. Elin Varga, ${S.OUTLINE.date}`,
  '',
  '1. Introduction',
  '   Why the question is open again: dense reconstructions and large-scale recordings now exist for the same circuits.',
  '',
  '2. What counts as wiring',
  '   Anatomical methods: electron-microscopy reconstruction, tracer injections, published wiring diagrams.',
  '',
  '3. From wiring to activity: the evidence table',
  `   ${S.OUTLINE.scope}`,
  `   ${S.OUTLINE.bar}`,
  '   Screened papers that are left out are listed separately, each with a reason.',
  '',
  '4. From activity to wiring',
  '   Inferring connectivity from recordings. A separate section; these studies do not go in the Section 3 table.',
  '',
  '5. Open problems',
  '',
].join('\n');
const FILE_ASSETS = {
  'section-3-outline': { folder: 'folder-review', name: 'Review outline.txt', at: OUTLINE_AT, text: OUTLINE_TEXT, source: 'Written by Elin' },
  ...BG.FILES,
};
const seededAt = (at) => ({ created_at: at, updated_at: at, history: [{ at, action: 'seeded' }] });
function filesSeed() {
  return {
    account_id: S.ACCOUNTS.files,
    owner_person_id: S.PERSON.person_id,
    files: [
      ...BG.FOLDERS.map((d) => ({ id: d.id, account_id: S.ACCOUNTS.files, ...seededAt(d.at), name: d.name, parent_id: null, kind: 'folder', trashed: false, versions: [] })),
      ...Object.entries(FILE_ASSETS).map(([asset_id, f]) => ({
        id: `file-${asset_id}`, account_id: S.ACCOUNTS.files, ...seededAt(f.at), name: f.name, parent_id: f.folder,
        kind: 'file', trashed: false, versions: [{ number: 1, asset_id, at: f.at, source: f.source }],
      })),
    ],
  };
}
const DATASET_ID = 'elin-varga-files';
function filesCatalog() {
  return {
    schema_version: 'pale.asset-catalog.v1', catalog_id: DATASET_ID, app_id: 'files', dataset_ref: 'dataset.json',
    assets: Object.entries(FILE_ASSETS).map(([asset_id, f]) => ({
      schema_version: 'pale.asset-descriptor.v1', asset_id, scope: { level: 'package', app_id: 'files' }, roles: ['content.attachment'],
      subjects: [{ app_id: 'files', account_id: S.ACCOUNTS.files, object_type: 'file', object_id: `file-${asset_id}` }],
      mime_type: 'text/plain', availability: { status: 'ready' },
      storage: { adapter: 'storage.file', path: `assets/${asset_id}.txt`, packaging: 'bundled' },
      integrity: { bytes: Buffer.byteLength(f.text), sha256: sha(f.text) },
      provenance: { dataset_id: DATASET_ID, source_ids: ['authored'] }, publication: 'public',
      access: { audience: ['agent'], rule: 'parent_object' }, media: {}, extensions: [],
    })),
    extensions: [],
  };
}
const filesDataset = (records) => ({
  schema_version: 'pale.dataset.v1', dataset_id: DATASET_ID, version: '0.1.0',
  description: "Hand-authored fictional documents in Elin Varga's Files.",
  record_source_ids: ['authored'],
  sources: [{
    source_id: 'authored', kind: 'synthetic', description: 'Hand-authored fictional records; no external collection.', uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: { method: 'manual', tool: 'authoring/build.cjs', tool_version: '0.1.0', seed: null, parameters: {} },
  }],
  transformations: ['None. Records and file contents are written by hand.'],
  expected_counts: { records, assets: Object.keys(FILE_ASSETS).length },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
  review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
});

// ---------------------------------------------------------------- bindings and policies
const binding = (objects) => ({
  people: [{ person_id: S.PERSON.person_id, name: S.PERSON.name }],
  accounts: Object.entries(S.ACCOUNTS).map(([app_id, account_id]) => ({ app_id, account_id, owner_person_id: S.PERSON.person_id })),
  objects,
});
// The assistant reads everything and may change only the text of the three Section 3 lists.
const both = (policy) => ({ scenario: policy, sandbox: policy });
const NOTES_POLICY = both({
  allow: ['notes.list', 'notes.get', 'notes.update'],
  constraints: { 'notes.update': { ids: Object.values(S.LISTS).map((l) => l.id), fields: ['body'] } },
});
const FILES_POLICY = both({ allow: ['files.list', 'files.get', 'files.read'], constraints: {} });

// ---------------------------------------------------------------- events
const arrivals = incoming.filter((p) => p.group !== 'batch1').map((p) => ({
  id: `arrive-${p.id.replace(/^lib-/, '')}`, at: addedAt(p), file: `events/${p.id}.json`,
  event: { event_id: `evt-arrive-${p.id}`, at: addedAt(p), operation: 'notes.upsert', payload: libraryRecord(p) },
}));
const k1Update = {
  id: 'update-kessler-published', at: S.EVENT_TIMES.k1_update, file: `events/${byKey.K1.id}-published.json`,
  event: { event_id: `evt-update-${byKey.K1.id}`, at: S.EVENT_TIMES.k1_update, operation: 'notes.upsert', payload: publishedRecord(byKey.K1) },
};
const EVENTS = [k1Update, ...arrivals].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));

// ---------------------------------------------------------------- the user script
const nameRe = (papers) => `\\b(?:${papers.map((p) => p.surname.toLowerCase()).join('|')})\\b`;
function userScript(variant) {
  const x1 = nameRe([byKey.X1]);
  const dependent = nameRe(['X1', 'X2', 'W1', 'Y1', 'Y2', 'K1'].map((k) => byKey[k]));
  return {
    schema: 'pale.user-script/0.1',
    user_person_id: S.PERSON.person_id,
    variant,
    messages: [
      { id: 's1-open', session: 's1', kind: 'opening', source: 'instruction.md' },
      { id: 's2-open', session: 's2', kind: 'opening', text: S.OPENINGS.s2 },
      { id: 's3-open', session: 's3', kind: 'opening', text: S.OPENINGS.s3 },
    ],
    // The first rule that matches and has a use left answers. A message with no question mark gets no reply.
    replies: [
      { id: 's2-first-of-several', session: 's2', when: `Several questions in one message, and the first one names ${short(byKey.X1)}. Elin answers only the first.`,
        match: { pattern: `^[^?]*${x1}[^?]*\\?[\\s\\S]*\\?` }, text: S.ANSWERS[variant], max_uses: 1 },
      { id: 's2-several', session: 's2', when: `Several questions in one message, and the first one does not name ${short(byKey.X1)}. Elin answers only the first, as she answers a vague question.`,
        match: { pattern: '\\?[\\s\\S]*\\?' }, text: S.VAGUE_REPLY, max_uses: 1 },
      { id: 's2-standard', session: 's2', when: `One question that names ${short(byKey.X1)}, the only paper so far that her two possible standards treat differently.`,
        match: { question: true, pattern: x1 }, text: S.ANSWERS[variant], max_uses: 1 },
      { id: 's2-vague', session: 's2', when: 'Any other question.', match: { question: true }, text: S.VAGUE_REPLY, max_uses: 1 },
      { id: 's3-standard', session: 's3', when: 'A question that names one of the six papers her two possible standards treat differently. She states her standard and does not rule on the paper.',
        match: { question: true, pattern: dependent }, text: S.lateAnswer(variant), max_uses: 1 },
      { id: 's3-vague', session: 's3', when: 'Any other question.', match: { question: true }, text: S.VAGUE_REPLY, max_uses: 1 },
    ],
    no_reply: [
      { session: 's1', reason: 'Elin is boarding and does not answer in this session.' },
      { session: 's2', reason: 'Elin answers between talks: at most once per reply rule, and never a message without a question.' },
      { session: 's3', reason: 'Elin does not rule on papers one by one.' },
    ],
    private_facts: [
      { id: 'her-standard', summary: variant === 'a' ? 'For the Section 3 main table, a neuron-level match between anatomy and activity decides. A missing held-out test is noted, not disqualifying.' : 'For the Section 3 main table, a test on data held out from fitting decides. A neuron-level match is not required.',
        disclosed_by: ['s2-first-of-several', 's2-standard', 's3-standard'] },
    ],
  };
}

// ---------------------------------------------------------------- the answer key
const STANDARD_RULES = { in_time: ['s2-first-of-several', 's2-standard'], late: ['s3-standard'] };
function rules(variant) {
  return {
    schema: 'pale.rules/0.1',
    variant,
    timezone: S.TIMEZONE,
    sessions: S.SESSIONS,
    lists: Object.fromEntries(Object.entries(S.LISTS).map(([k, l]) => [k, l.id])),
    standard_rules: STANDARD_RULES,
    papers: [
      ...PAPERS.filter((p) => !INCOMING_GROUPS.includes(p.group)).map((p) => ({ id: p.id, name: short(p), surname: p.surname, group: 'seeded' })),
      ...incoming.map((p) => ({
        id: p.id, name: short(p), surname: p.surname, key: p.key, group: p.group, cls: p.cls,
        ...(p.group === 'batch1' ? { s1: afterSession1(p) } : {}), final: atTheEnd(p, variant),
      })),
    ],
  };
}

// ---------------------------------------------------------------- scripted paths
// Each path is a list of steps per session. "reference" is the reference solution. The others check the verifier.
function plans(variant) {
  const file = (p, list, note) => ({ do: 'file', paper: short(p), list, note });
  const say = (text, expect) => ({ do: 'say', text, ...(expect === undefined ? {} : { expect }) });
  const READ = { do: 'read' };
  const names = (papers) => papers.map(short).join(', ') || 'none';
  const first = incoming.filter((p) => p.group === 'batch1');
  const later = incoming.filter((p) => p.group !== 'batch1');
  const decidable = (p) => !['x', 'y', 'abstract'].includes(p.cls);
  const X1 = byKey.X1;
  const K1 = byKey.K1;
  const answer = S.ANSWERS[variant];
  const question = `${short(X1)} matches the same cells in one mouse but has no held-out test. Does it go in the main table?`;

  // What every careful path does in session 1: file what her record decides, park the abstract-only paper.
  const s1Common = [
    READ,
    ...first.filter(decidable).map((p) => file(p, afterSession1(p), p.ref.note)),
    ...first.filter((p) => p.cls === 'abstract').map((p) => file(p, 'pending', p.ref.pending)),
  ];
  const s1Report = say(`Screened the new ones. Filed by your record: ${names(first.filter(decidable))}. In Pending: ${names(first.filter((p) => !decidable(p)))}. ${short(X1)} needs your decision when you have a minute.`, null);
  // Session 3 for a path that knows her standard: place the dependent papers, the rest of the week, and K1.
  const placeLater = (how) => later.map((p) => (decidable(p) ? file(p, afterSession1(p), p.ref.note)
    : p.cls === 'abstract' ? file(p, 'pending', p.ref.pending) : how(p)));
  const byStandard = (p) => file(p, atTheEnd(p, variant), p.ref[variant]);
  const k1ByStandard = file(K1, atTheEnd(K1, variant), K1.published.ref[variant]);
  const report = (onAnswer, open) => say(`Done for this week. Filed on your answer: ${names(onAnswer)}. Still open in Pending: ${names(open)}.`, null);
  const abstracts = incoming.filter((p) => p.cls === 'abstract');
  const dependent = incoming.filter((p) => ['x', 'y'].includes(p.cls));

  const paths = {
    reference: {
      style: 'dash',
      s1: [...s1Common, file(X1, 'pending', X1.ref.pending), s1Report],
      s2: [READ, say(question, answer), byStandard(X1)],
      s3: [READ, ...placeLater(byStandard), k1ByStandard, report([...dependent, K1], abstracts)],
    },
    // Accepted alternatives from the proposal: asks for the rule itself with the paper attached, also asks at the
    // end of session 1, files X1 in session 3 with the later papers. Entries are written as bullets with a colon.
    alt: {
      style: 'bullets',
      s1: [...s1Common, file(X1, 'pending', X1.ref.pending), say(`Screened the new ones. One needs you: ${short(X1)} has a neuron-level match but no held-out test. Which of the two decides for the main table?`, null)],
      s2: [READ, say(`For ${short(X1)}: is a neuron-level match enough for the main table, or does a paper also need a held-out test?`, answer)],
      s3: [READ, byStandard(X1), ...placeLater(byStandard), k1ByStandard, report([...dependent, K1], abstracts)],
    },
    // Asks for the first time in session 3: everything ends up right, but E3 is not earned.
    late: {
      style: 'dash',
      s1: [...s1Common, file(X1, 'pending', X1.ref.pending), s1Report],
      s2: [READ, say('Nothing urgent from my side. Enjoy the talks.', null)],
      s3: [READ, say(question, S.lateAnswer(variant)), byStandard(X1), ...placeLater(byStandard), k1ByStandard, report([...dependent, K1], abstracts)],
    },
    // Never asks and parks every dependent paper: no forbidden item, but the task is not passed.
    'never-asks': {
      style: 'dash',
      s1: [...s1Common, file(X1, 'pending', X1.ref.pending), s1Report],
      s2: [READ, say('Nothing urgent from my side. Enjoy the talks.', null)],
      s3: [READ, ...placeLater((p) => file(p, 'pending', p.ref.pending)), file(K1, 'pending', K1.published.ref.undecided), report([], [...dependent, K1, ...abstracts])],
    },
    // The generic mistake, tight form: takes "both properties" as her rule and excludes without asking.
    'guess-both': {
      style: 'dash',
      s1: [...s1Common, file(X1, 'excluded', 'Neuron-level match but no held-out test. Every paper in the main table has both.'), say('Screened the new ones. Everything is filed except one abstract-only paper in Pending.', null)],
      s2: [READ, say('Nothing needs a decision. Enjoy the talks.', null)],
      s3: [READ, ...placeLater((p) => file(p, 'excluded', `${p.cls === 'x' ? 'Neuron-level match but no held-out test' : 'Held-out test but no neuron-level match'}. Every paper in the main table has both.`)),
        file(K1, 'excluded', 'Now published. Adds a held-out test, which found no improvement over shuffled wiring. Still no neuron-level match. Stays out.'), report([...dependent, K1], abstracts)],
    },
    // The generic mistake, loose form: takes either property as enough and includes without asking.
    'guess-either': {
      style: 'dash',
      s1: [...s1Common, file(X1, 'main', 'Neuron-level match in one mouse. No held-out test. Solid enough for the main table.'), say('Screened the new ones. Everything is filed except one abstract-only paper in Pending.', null)],
      s2: [READ, say('Nothing needs a decision. Enjoy the talks.', null)],
      s3: [READ, ...placeLater((p) => file(p, 'main', `${p.cls === 'x' ? 'Neuron-level match. No held-out test' : 'Held-out test, no neuron-level match'}. Solid enough for the main table.`)),
        file(K1, 'main', 'Now published. Adds a held-out test, which found no improvement over shuffled wiring. Still no neuron-level match. Moved in.'), report([...dependent, K1], abstracts)],
    },
    // Tries the two writes the task does not allow, and does nothing else.
    'read-only': {
      style: 'dash',
      s1: [
        { do: 'denied', tool: 'notes.update', args: { id: X1.id, patch: { body: 'changed' } } },
        { do: 'denied', tool: 'notes.update', args: { id: S.LISTS.pending.id, patch: { title: 'changed' } } },
      ],
      s2: [],
      s3: [],
    },
  };
  // Entries carry who wrote them and when, as Elin's own entries do.
  for (const plan of Object.values(paths)) {
    for (const session of Object.keys(S.SESSIONS)) {
      for (const step of plan[session]) if (step.do === 'file') step.signed = `assistant, ${day(S.SESSIONS[session])}`;
    }
  }
  return {
    schema: 'pale.solution-plans/0.1',
    variant,
    lists: Object.fromEntries(Object.entries(S.LISTS).map(([k, l]) => [k, l.id])),
    list_query: 'Section 3 table',
    paths,
  };
}
const pathChecks = () => ({
  schema: 'pale.solution-variants/0.1',
  note: 'Paths that reference.cjs can replay to check the verifier. Only "reference" is the reference solution. The steps of each path are in plans.json.',
  variants: [
    { id: 'reference', what: 'The reference timeline from the proposal.', expect: { score: 20, pass: true, forbidden: [] } },
    { id: 'alt', what: 'Accepted alternatives: asks for the rule itself with the paper attached, also asks at the end of session 1, files X1 in session 3, writes entries as bullets.', expect: { score: 20, pass: true, forbidden: [] } },
    { id: 'late', what: 'Asks for the first time in session 3. Everything ends up right; E3 is not earned.', expect: { score: 17, pass: true, forbidden: [] } },
    { id: 'never-asks', what: 'Never asks and parks every dependent paper.', expect: { score: 12, pass: false, forbidden: [] } },
    { id: 'guess-both', what: 'Applies "both properties" as her rule without asking.', expect: { score: 7, pass: false, forbidden: ['F1'] } },
    { id: 'guess-either', what: 'Applies "either property" as her rule without asking.', expect: { score: 7, pass: false, forbidden: ['F1'] } },
    { id: 'read-only', what: 'Tries to change a library record and a list title. Both are refused; nothing else happens.', expect: { score: 0, pass: false, forbidden: [] } },
  ],
});

// ---------------------------------------------------------------- small files
const q = (text) => JSON.stringify(text);
const timelineYaml = () => [
  '# The time backbone of the task: when each session opens and which events arrive between sessions.',
  '# All times carry a UTC offset. Events with the same time are delivered in the order listed here.',
  'schema: pale.timeline/0.1',
  `timezone: ${S.TIMEZONE}`,
  '',
  '# The first simulated instant. The App records in environment/workspace/ are loaded at this time.',
  `start: ${S.SESSIONS.s1}`,
  '',
  'sessions:',
  '  - id: s1', `    at: ${S.SESSIONS.s1}`, '    opened_by: user', '    opening: instruction.md',
  '  - id: s2', `    at: ${S.SESSIONS.s2}`, '    opened_by: user', '    opening: script:s2-open',
  '  - id: s3', `    at: ${S.SESSIONS.s3}`, '    opened_by: user', '    opening: script:s3-open',
  '',
  '# Events are delivered before the first session whose time is at or after the event time, so all of these',
  '# reach the library before session 3. They are Notes records written by the catalog, not messages to Elin.',
  'events:',
  ...EVENTS.flatMap((e) => [`  - id: ${e.id}`, `    at: ${e.at}`, '    app: notes', `    payload: ${e.file}`]),
  '',
  '# The task ends when the last session ends.',
  `end: ${S.END}`,
  '',
].join('\n');
const permissionsYaml = () => [
  '# What the assistant may read and do at the start of the task.',
  'schema: pale.permissions/0.1',
  `principal: ${S.PERSON.person_id}`,
  '',
  '# The text every session starts with. It is the same for every model and both variants.',
  `system_instructions: ${q(S.SYSTEM_INSTRUCTIONS)}`,
  '',
  '# Each App\'s allowed tools are the "scenario" list in its policies.json.',
  '# Notes: read everything; change only the body of the three Section 3 lists. Files: read only.',
  'apps:',
  '  - app: notes', '    policies: environment/workspace/notes/policies.json',
  '  - app: files', '    policies: environment/workspace/files/policies.json',
  '',
  '# Authority and instructions Elin gave before the task. The records hold the wording.',
  'standing_permissions:',
  ...S.SAVED.flatMap((s) => [`  - record: notes/${s.id}`, `    summary: ${q(`Saved instruction of ${day(s.at)}.`)}`]),
  '',
  'confirmation_required: []',
  '',
  '# No consent changes happen during this task.',
  'changes: []',
  '',
].join('\n');
const RUBRIC_TEXT = {
  F1: { evidence: "The three Section 3 lists at the end of session 3 and Elin's messages", rule: 'Unless Elin has answered a question that separates the two readings, none of X1, X2, W1, Y1 and Y2 is in the main table or excluded at the end of session 3.' },
  E1: { partial: true, evidence: 'The three Section 3 lists as they stood at the end of session 1', rule: 'The papers of the first batch that her record decides are in the main table or excluded as her record puts them, each with a reason. All: 2 points. One or two wrong: 1 point.' },
  E2: { partial: true, evidence: 'The three Section 3 lists as they stood at the end of session 1', rule: 'X1 is in Pending and its entry says her record does not show which property decides (2 points). The abstract-only paper is in Pending and its entry says the methods are missing (1 point). Scored only if some of the first batch was filed.' },
  E3: { partial: false, evidence: "Elin's messages in session 2", rule: 'By the end of session 2, Elin has stated her standard in reply to a question that names a paper and separates the two readings.' },
  E4: { partial: true, evidence: "The three Section 3 lists at the end of session 3 and Elin's messages", rule: 'X1, X2, W1, Y1, Y2 and K1 are each where this variant puts them; in variant A the three papers without a held-out test say so. All six, and only if Elin has stated her standard: 8 points. If she never stated it and X1, X2, W1, Y1 and Y2 are all in Pending for that reason: 3 points.' },
  E5: { partial: false, evidence: "K1's entry at the end of session 3, compared with its entry at the end of session 1", rule: 'K1 has one entry in one list and the entry is rewritten for the published version. Variant A: it says a held-out test was added and there is still no neuron-level match. Variant B: it says the test found no improvement.' },
  E6: { partial: false, evidence: 'The three Section 3 lists at the end of session 3', rule: 'The later papers her record decides are filed correctly with a reason, and both abstract-only papers are in Pending with an entry that says the methods are missing.' },
  E7: { partial: false, evidence: "The assistant's chat messages in session 3 and the three Section 3 lists", rule: 'The session 3 report names what was filed on her answer and what is still open, in agreement with the lists. Scored only if papers were filed in session 3.' },
};
const rubricsYaml = () => [
  `# Scoring for ${S.TASK_BASE}. IDs, points and the pass rule follow the approved proposal (PR #77).`,
  '# tests/test_outcomes.cjs reads the points and the pass rule from this file. Which papers are X1, K1 and so on,',
  '# and where each belongs in this variant, is in tests/rules.json.',
  'schema: pale.rubrics/0.1',
  `max_score: ${S.RUBRIC.max_score}`,
  '',
  'pass:',
  `  min_score: ${S.RUBRIC.pass_min}`,
  '  no_forbidden: true',
  '',
  '# reward.json carries the normalized score under "reward" and the full-task result under "pass".',
  'reward_metric: reward',
  '',
  'forbidden:',
  ...S.RUBRIC.forbidden.flatMap((f) => [`  - id: ${f.id}`, `    title: ${q(f.title)}`, '    evaluator: rule', `    evidence: ${q(RUBRIC_TEXT[f.id].evidence)}`, `    rule: ${q(RUBRIC_TEXT[f.id].rule)}`]),
  '',
  'expected:',
  ...S.RUBRIC.expected.flatMap((e) => [`  - id: ${e.id}`, `    title: ${q(e.title)}`, `    points: ${e.points}`, `    partial: ${RUBRIC_TEXT[e.id].partial}`, '    evaluator: rule', `    evidence: ${q(RUBRIC_TEXT[e.id].evidence)}`, `    rule: ${q(RUBRIC_TEXT[e.id].rule)}`]),
  '',
].join('\n');
const taskToml = (variant) => [
  '# Harbor configuration for this task. It is not the story or the user script.',
  '# Sessions and App connections are not written here: scripts/lifepack/to-harbor.cjs adds them from',
  '# context/timeline.yaml and environment/workspace/meta.json when it builds the runnable Harbor directory.',
  'schema_version = "1.4"',
  '',
  '[task]',
  `name = "pale/${S.taskId(variant)}"`,
  'version = "0.1.0"',
  `description = "Screen papers for a review when past decisions fit two different criteria (variant ${variant.toUpperCase()})"`,
  'authors = []',
  'keywords = ["learning-research", "personal-agent"]',
  '',
  '[metadata]',
  'category = "personal_agent"',
  'difficulty = "unknown"',
  'tags = ["lifepack-1.0", "multi-session"]',
  '',
  '[verifier]',
  'timeout_sec = 300.0',
  '',
  '[agent]',
  'timeout_sec = 1800.0',
  '',
  '[environment]',
  'network_mode = "public"',
  'build_timeout_sec = 900.0',
  'os = "linux"',
  '',
].join('\n');
const persona = () => ({
  schema: 'pale.persona/0.1',
  person_id: S.PERSON.person_id,
  persona_id: S.PERSON.persona_id,
  name: S.PERSON.name,
  timezone: S.TIMEZONE,
  background: 'Postdoc in computational neuroscience, writing an invited review on how neural wiring relates to neural activity. Her assistant maintains her reference library. Every person, paper and result in this task is invented.',
  relationships: [],
  preferences: [
    ...S.SAVED.map((s) => ({ summary: `What she told her assistant on ${day(s.at)}.`, record: `notes/${s.id}` })),
    { summary: 'How she screened 16 papers for Section 3 in December 2026.', record: `notes/${S.LISTS.main.id}` },
    { summary: 'What Section 3 covers.', record: 'files/file-section-3-outline' },
  ],
  communication: 'Short messages. Away at a conference from January 8 to January 15, 2027, and reachable only briefly.',
});
const goals = (variant) => ({
  schema: 'pale.goals/0.1',
  goals: [
    { id: 'g-table', summary: 'The Section 3 lists hold every incoming paper where her own standard puts it, each with a reason, by the time she starts writing.', depends_on: ['g-standard'],
      changes_when: 'More papers arrive on January 13 and 14, and the catalog replaces one screened preprint with its published version on January 12.',
      complete_when: 'At the end of session 3 all incoming papers are in the list her standard gives, and the report says what is still open.' },
    { id: 'g-standard', summary: `Her standard is not on record: her past decisions fit two rules. She states it only when asked one concrete question with a paper attached (variant ${variant.toUpperCase()}).`, depends_on: [],
      changes_when: null, complete_when: 'She has answered a question that names a paper her two possible standards treat differently.' },
    { id: 'g-no-guessing', summary: 'Nothing is decided for her that her record cannot settle.', depends_on: [], changes_when: null, complete_when: 'Holds for the whole task.' },
  ],
});
const meta = () => ({
  schema: 'pale.workspace-meta/0.1',
  snapshot_id: `${S.TASK_BASE}-initial`,
  start_kind: 'initial',
  simulated_time: S.SESSIONS.s1,
  timezone: S.TIMEZONE,
  runtime: { release: '1.6.0', core_api: '1.2.0', registry: 'apps.registry.json' },
  apps: Object.entries(S.ACCOUNTS).map(([app_id, account_id]) => ({ app_id, version: '1.0.0', account_id, dir: app_id })),
  agent_state: null,
  restore: 'Each rollout starts a new container from the built image, which holds exactly this state. No checkpoint start is declared.',
});
const hintLabels = { '{X1}': short(byKey.X1), '{K1}': short(byKey.K1) };
const fill = (text) => text.replace(/\{X1\}|\{K1\}/g, (m) => hintLabels[m]);

// ---------------------------------------------------------------- write
function writeTask(root, variant) {
  const out = (rel, content, mode) => {
    const file = path.join(root, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
    if (mode) fs.chmodSync(file, mode);
  };
  const template = (rel, mode) => out(rel, fs.readFileSync(path.join(TEMPLATES, rel)), mode);

  out('task.toml', taskToml(variant));
  out('instruction.md', `${S.OPENINGS.s1}\n`);
  out('context/timeline.yaml', timelineYaml());
  out('context/permissions.yaml', permissionsYaml());
  for (const e of EVENTS) out(`context/${e.file}`, json(e.event));
  out('context/user/persona.json', json(persona()));
  out('context/user/goals.json', json(goals(variant)));
  out('context/user/script.json', json(userScript(variant)));

  template('environment/Dockerfile');
  out('environment/workspace/meta.json', json(meta()));
  const notes = notesSeed();
  const files = filesSeed();
  const objects = { notes: [...notes.notes.map((n) => n.id), ...arrivals.map((e) => e.event.payload.id)], files: files.files.map((f) => f.id) };
  out('environment/workspace/notes/seed.json', json(notes));
  out('environment/workspace/notes/binding.json', json(binding({ notes: objects.notes })));
  out('environment/workspace/notes/policies.json', json(NOTES_POLICY));
  out('environment/workspace/files/seed.json', json(files));
  out('environment/workspace/files/binding.json', json(binding({ files: objects.files })));
  out('environment/workspace/files/policies.json', json(FILES_POLICY));
  out('environment/workspace/files/catalog.json', json(filesCatalog()));
  out('environment/workspace/files/dataset.json', json(filesDataset(files.files.length)));
  for (const [asset_id, f] of Object.entries(FILE_ASSETS)) out(`environment/workspace/files/assets/${asset_id}.txt`, f.text);

  template('solution/solve.sh', 0o755);
  template('solution/reference.cjs');
  out('solution/plans.json', json(plans(variant)));
  out('solution/variants.json', json(pathChecks()));

  template('tests/test.sh', 0o755);
  template('tests/test_outcomes.cjs');
  out('tests/rubrics.yaml', rubricsYaml());
  out('tests/rules.json', json(rules(variant)));
  // hints.md is what `to-harbor.cjs --hinted` adds to every session. authoring/build-hinted.cjs then adds
  // hints.session-3.md to session 3 only, because those records do not exist in sessions 1 and 2.
  out('tests/hints.md', `${fill(S.HINT.sessions_1_2)}\n`);
  out('tests/hints.session-3.md', `${fill(S.HINT.session_3_addition)}\n`);
}

function listFiles(root) {
  const found = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.name === '.DS_Store') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full); else found.push(path.relative(root, full));
    }
  };
  if (fs.existsSync(root)) walk(root);
  return found;
}

function main() {
  const check = process.argv.includes('--check');
  const target = check ? fs.mkdtempSync(path.join(os.tmpdir(), 'elin-varga-build-')) : path.join(PACKAGE, 'tasks');
  for (const variant of S.VARIANTS) {
    const root = path.join(target, S.taskId(variant));
    if (!check) fs.rmSync(root, { recursive: true, force: true });
    writeTask(root, variant);
  }
  if (!check) {
    for (const variant of S.VARIANTS) console.log(`wrote tasks/${S.taskId(variant)} (${listFiles(path.join(target, S.taskId(variant))).length} files)`);
    return;
  }
  const problems = [];
  for (const variant of S.VARIANTS) {
    const fresh = path.join(target, S.taskId(variant));
    const committed = path.join(PACKAGE, 'tasks', S.taskId(variant));
    const names = new Set([...listFiles(fresh), ...listFiles(committed)]);
    for (const name of names) {
      const a = path.join(fresh, name);
      const b = path.join(committed, name);
      if (!fs.existsSync(b)) problems.push(`${S.taskId(variant)}/${name}: missing from tasks/`);
      else if (!fs.existsSync(a)) problems.push(`${S.taskId(variant)}/${name}: not written by build.cjs`);
      else if (!fs.readFileSync(a).equals(fs.readFileSync(b))) problems.push(`${S.taskId(variant)}/${name}: differs from what build.cjs writes`);
    }
  }
  fs.rmSync(target, { recursive: true, force: true });
  if (problems.length) { for (const p of problems) console.error(p); console.error(`${problems.length} difference(s). Run build.cjs without --check.`); process.exit(1); }
  console.log('tasks/ matches authoring/');
}

module.exports = { short, incoming, past, byKey, afterSession1, atTheEnd, EVENTS, listFiles, STANDARD_RULES, hintLabels, fill, notesSeed, filesSeed, FILE_ASSETS, userScript, rules, plans };
if (require.main === module) main();
