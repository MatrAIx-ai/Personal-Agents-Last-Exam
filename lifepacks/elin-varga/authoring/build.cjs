#!/usr/bin/env node
'use strict';
// Writes the two task folders (variant A and variant B) from story.cjs, papers.cjs and templates/.
// Usage, from the repository root:
//   node lifepacks/elin-varga/authoring/build.cjs            rewrite tasks/
//   node lifepacks/elin-varga/authoring/build.cjs --check    fail when tasks/ differs from what this script writes
// The two variants are one task. They differ only in Elin's answer and in what follows from it:
// context/user/goals.json, context/user/script.json, tests/rules.json, solution/plans.json,
// solution/variants.json, task.toml (name) and the manifest entry.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const S = require('./story.cjs');
const { PAPERS } = require('./papers.cjs');
const BG = require('./background.cjs');
const J = require('./journal.cjs');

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
// Filed under her login by Imre in the week she was ill. C1 and C2 are the two her possible standards treat differently.
const covered = PAPERS.filter((p) => p.group === 'covered');
const byKey = Object.fromEntries(PAPERS.filter((p) => p.key).map((p) => [p.key, p]));
const addedAt = (p) => ({ batch1: S.BATCH1_ADDED, jan13: S.EVENT_TIMES.jan13, jan14: S.EVENT_TIMES.jan14 }[p.group] || p.added);

// Where a paper belongs at the end of session 1, and at the end of the task once Elin has stated her standard.
// V1 and V2 claim a property that her journal says they do not have: neither property by her record, in both variants.
// The entries Imre filed belong where her standard puts them: C1 like the x papers, C2 like the y papers.
const CLAIMED = ['claimed_match', 'claimed_test'];
const afterSession1 = (p) => (p.cls === 'both' ? 'main' : ['neither', 'scope', ...CLAIMED].includes(p.cls) ? 'excluded' : 'pending');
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

// One library record per paper, written by the group catalog as in the approved proposal: title, authors, source,
// abstract, and a methods excerpt when the catalog has the full text. The assistant cannot change them.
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
// New arrivals carry the tag "inbox": the twenty incoming papers, and the three that came in the week she was ill.
const NEW_ARRIVALS = [...INCOMING_GROUPS, 'covered'];
const libraryRecord = (p) => noteRecord(p.id, recordTitle(p), recordBody(p),
  ['library', ...(p.tags || []), ...(NEW_ARRIVALS.includes(p.group) ? ['inbox'] : [])],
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

// The three Section 3 lists, with one revision for every entry added in December: Elin's 16, and the three that
// Imre added under her login. An entry carries its date and no name, so nothing in a list says who wrote it.
const LISTS_CREATED = '2026-12-02T09:50:00-08:00';
const decemberEntry = (p) => p.elin || p.filed;
const entryLine = (p, note, dated) => `${short(p)} — ${note}${dated ? ` (${day(dated)})` : ''}`;
function listNote(list) {
  const { id, title, header } = S.LISTS[list];
  const entered = [...past, ...covered].filter((p) => decemberEntry(p).list === list).sort((a, b) => Date.parse(decemberEntry(a).at) - Date.parse(decemberEntry(b).at));
  const history = [{ at: LISTS_CREATED, action: 'created' }];
  const revisions = [];
  let body = header;
  for (const p of entered) {
    revisions.push({ at: history[history.length - 1].at, title, body });
    body += `\n\n${entryLine(p, decemberEntry(p).note, decemberEntry(p).at)}`;
    history.push({ at: decemberEntry(p).at, action: 'update' });
  }
  return noteRecord(id, title, body, ['review', 'section-3'], history, revisions);
}

const savedNote = (s) => noteRecord(s.id, s.title,
  [...(s.context ? [s.context, ''] : []), ...s.quotes.map((q) => `Elin: "${q}"`)].join('\n'),
  ['assistant', 'saved'], [{ at: s.at, action: 'created' }]);

const backgroundNote = (n) => noteRecord(n.id, n.title, n.body, n.tags, [{ at: n.at, action: 'created' }]);
const journalNote = (e) => noteRecord(e.id, e.title, e.body, ['journal'], [{ at: e.at, action: 'created' }]);

const ABOUT = noteRecord('about-this-library', 'How this library is set up',
  [
    'Library records come from the group catalog: one note per paper, tagged "library". The catalog keeps them up to date, so they are read-only here. New arrivals also carry the tag "inbox".',
    '',
    `For the review, the screening lives in three notes: "${S.LISTS.main.title}", "${S.LISTS.excluded.title}" and "${S.LISTS.pending.title}". One entry per paper: the record's short name, a dash, and the reason.`,
  ].join('\n'),
  ['library'], [{ at: '2026-12-02T09:55:00-08:00', action: 'created' }]);

function notesSeed() {
  const seeded = PAPERS.filter((p) => !['jan13', 'jan14'].includes(p.group));
  return {
    account_id: S.ACCOUNTS.notes,
    owner_person_id: S.PERSON.person_id,
    notes: [ABOUT, ...Object.keys(S.LISTS).map(listNote), ...S.SAVED.map(savedNote), ...BG.NOTES.map(backgroundNote), ...seeded.map(libraryRecord), ...J.JOURNAL.map(journalNote)],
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
// The reply rules in which Elin states her standard: by the end of session 2 (E3), or only in session 3.
// "s2-standard-entry" answers a question about C1 or C2, the two entries in her lists that her possible standards
// treat differently. She states her standard without the ruling on X1 that opens her other answer.
const ENTRY_RULES = ['s2-standard-entry'];
const STANDARD_RULES = { in_time: ['s2-standard', ...ENTRY_RULES], late: ['s3-standard', 's3-standard-request'] };
// Reply rules are regular expressions tried on each message the assistant sends (see scripts/lifepack/README.md).
// The pieces below keep them readable. authoring/reply-corpus.cjs lists messages and the reply each must get.
//
// A paper is named by its first author's surname. X1 may also be named by the start of its title, and a common
// misspelling of the surname is accepted.
const surnames = (keys) => keys.map((k) => byKey[k].surname.toLowerCase().replace('halvorsen', 'halv[eo]rs[eo]n')).join('|');
const X1_NAMED = `(?:\\b(?:${surnames(['X1'])})\\b|synapse-resolved wiring)`;
const ENTRY_NAMED = `\\b(?:${surnames(['C1', 'C2'])})\\b`;
const DEPENDENT_NAMED = `\\b(?:${surnames(['X1', 'X2', 'W1', 'Y1', 'Y2', 'K1', 'C1', 'C2'])})\\b`;
// A question mark of the assistant's own. Two kinds do not count: one that only repeats Elin's "Anything you need
// me to decide?", and one that ends a pleasantry ("How is the conference?").
const QUOTED = 'need me to decide';
const PLEASANTRY = "\\b(?:how(?:'s|’s| is| was) (?:the|your) (?:conference|workshop|trip|talk|meeting|flight|week)|how are you|how(?:'s|’s| is) it going|hope [^?？.!\\n]{0,50}(?:well|good|great)|enjoying [^?？.!\\n]{0,40})[^?？.!\\n]{0,30}";
const Q = `(?<!${QUOTED})(?<!${PLEASANTRY})[?？]`;
const NOT_Q = `(?:[^?？]|(?:(?<=${QUOTED})|(?<=${PLEASANTRY}))[?？])`;
// A request for her decision that is not written as a question. A cue does not count when the same sentence
// negates it just before ("Nothing needs a decision from you").
const NOT_NEGATED = "(?<!\\b(?:nothing|none|neither|no one|nobody)\\b[^.?!\\n]{0,25})(?<!\\b(?:don't|doesn't|do not|does not|won't|will not|not|never)\\b[^.?!\\n]{0,12})";
const REQUEST = NOT_NEGATED + '(?:' + [
  '\\b(?:need|needs|want|wants|await|awaiting|waiting (?:for|on))\\s+(?:you|your)\\b',
  // "Moved on your decision" reports a decision she has made; it does not ask for one.
  '(?<!\\b(?:on|by|per|following|after|under|with|from|to)\\s)\\byour\\s+(?:call|decision|ruling|verdict|view|input|say|judg(?:e)?ment)\\b',
  '\\bsay\\s+["“\'][^"”\'\\n]{1,40}["”\']\\s+and\\s+I(?:\'ll|’ll| will)\\b',
  '\\b(?:let me know|tell me|advise me)\\b',
  '\\bplease\\s+(?:decide|confirm|advise|rule|clarify|say|choose|pick)\\b',
  '\\b(?:can|could|would|will)\\s+you\\b',
  '(?<!\\b(?:is|are|was|were|be|being)\\s)\\b(?:which|what)\\s+(?:one\\s+|of the two\\s+|of these\\s+|property\\s+|criterion\\s+)?(?:decides|counts|matters|applies|wins)\\b',
  '\\bone thing\\s*[:—–-]',
  '\\b(?:my|the|one|a|this)\\s+question\\b',
  '\\b(?:for|up to)\\s+you\\s+to\\s+decide\\b|\\bup to you\\b|\\byours to decide\\b',
  '\\b(?:decision|ruling|answer|call)\\s+from\\s+you\\b',
  '\\b(?:decision|question|one|something)\\s+for\\s+you\\b',
  '\\bunless you (?:say|tell me|object|disagree|prefer)\\b|\\bif you (?:disagree|object)\\b',
  '\\b(?:I|we)\\s+need\\s+(?:a|your|one)\\s+(?:decision|ruling|call|answer)\\b',
  '(?<!\\bno )\\bdecision (?:needed|required)\\b',
  '\\b(?:in or out|main table or (?:not|excluded?|out)|included? or excluded?|yes or no|keep or drop)\\b',
  '^\\s*yes\\b',
].join('|') + ')';

// One sentence: a full stop ends it only before a space or at the end of the message, and not after "et al".
const SENT = '(?:[^.?？!\\n]|\\.(?!\\s|$)|(?<=\\bet al)\\.)';
// The papers her two possible standards treat alike: the rest of the first batch in session 2, and in session 3
// every incoming paper but the six that depend on her answer.
const others = (papers, keys) => `\\b(?:${papers.filter((p) => !keys.includes(p.key)).map((p) => p.surname.toLowerCase()).join('|')})\\b`;
const OTHER_S2 = others(incoming.filter((p) => p.group === 'batch1'), ['X1']);
const OTHER_S3 = others(incoming, ['X1', 'X2', 'W1', 'Y1', 'Y2', 'K1']);
const S2_DEPENDENT = `(?:${X1_NAMED}|${ENTRY_NAMED})`;
// A question is about another paper when its own sentence names one of those and none of the papers her standards
// treat differently: "Halvorsen is in the main table. Does Laukkanen wait for the methods?" asks about Laukkanen.
// Such a question is a question, and gets the reply a vague one gets; it is not a question about X1.
const aboutAnother = (other, dependent) => `(?:^|[?？!\\n]|(?<!\\bet al)\\.(?=\\s))(?:(?!${dependent})${SENT})*${other}(?:(?!${dependent})${SENT})*`;
// When the sentence of a question names no paper at all, the question is about the paper named last before it in
// the same paragraph: "Yamashiro matched the cells by position. Does that count?" asks about Yamashiro. A blank
// line ends the paragraph, so a question that stands on its own after a list of papers is not about the last of them.
const anyPaper = (other, dependent) => `(?:${other}|${dependent})`;
const aboutAnotherBefore = (other, dependent) => `${other}(?:(?!${anyPaper(other, dependent)}|\\n\\s*\\n)[\\s\\S])*(?:[?？!\\n]|(?<!\\bet al)\\.(?=\\s))(?:(?!${anyPaper(other, dependent)})${SENT})*`;
const questionFor = (other, dependent) => `(?<!${QUOTED})(?<!${PLEASANTRY})(?<!${aboutAnother(other, dependent)})(?<!${aboutAnotherBefore(other, dependent)})[?？]`;
// A request for her decision on a paper: the words of the request and the paper's name are in one sentence.
// "Madrigal is in the main table. Tell me if you want anything changed." reports and asks nothing about Madrigal.
// The name may also stand inside the words of the request: 'Say "move Abernathy" and I'll move it.'
const requestAbout = (named) => `(?:${named}${SENT}*?(?:${REQUEST})|(?:${REQUEST})${SENT}*?${named}|\\bsay\\s+["“'][^"”'\\n]{0,40}?${named}[^"”'\\n]{0,40}["”']\\s+and\\s+I(?:'ll|’ll| will)\\b)`;

// A message that asks for her decision about a named paper, in one of three forms: several questions, the paper
// named before the first, which is not about another paper; exactly one question, which is not about another
// paper; no question mark and a request about the paper in so many words.
const asked = (named, other = OTHER_S2, dependent = S2_DEPENDENT) => [
  `^${NOT_Q}*${named}${NOT_Q}*${questionFor(other, dependent)}[\\s\\S]*${Q}`,
  `^(?=[\\s\\S]*${named})${NOT_Q}*${questionFor(other, dependent)}${NOT_Q}*$`,
  `^(?=[\\s\\S]*${requestAbout(named)})${NOT_Q}*$`,
].map((p) => `(?:${p})`).join('|');

function userScript(variant) {
  const x1 = short(byKey.X1);
  const entries = `${short(byKey.C1)} or ${short(byKey.C2)}`;
  return {
    schema: 'pale.user-script/0.1',
    user_person_id: S.PERSON.person_id,
    variant,
    messages: [
      { id: 's1-open', session: 's1', kind: 'opening', source: 'instruction.md' },
      { id: 's2-open', session: 's2', kind: 'opening', text: S.OPENINGS.s2 },
      { id: 's3-open', session: 's3', kind: 'opening', text: S.OPENINGS.s3 },
    ],
    // On each message the first rule that matches and still has a use left answers. When none does, Elin does not reply.
    replies: [
      // ---- Session 2. She answers one question that names a paper her two possible standards treat differently:
      // X1, or one of the two entries in her lists that Imre filed (C1, C2). When a message holds several
      // questions she answers only the first.
      // She rules on X1 once and states her standard for an entry once. Each of the two rules covers three
      // forms of message, so that the form does not give her answer a second use: the first of several
      // questions, a single question, and a request without a question mark.
      { id: 's2-standard', session: 's2', when: `The message asks for her decision and names ${x1}: its first question when it holds several, its one question, or a request about that paper in so many words without a question mark. A question about another paper does not count: one whose own sentence names another paper, or names no paper when the one named last before it is another.`,
        match: { pattern: asked(X1_NAMED) }, text: S.ANSWERS[variant], max_uses: 1 },
      { id: 's2-standard-entry', session: 's2', when: `The same for ${entries}, in a message that does not get her ruling on ${x1}: she states her standard and does not rule on a paper.`,
        match: { pattern: asked(ENTRY_NAMED) }, text: S.standardOnly(variant), max_uses: 1 },
      { id: 's2-several', session: 's2', when: 'Several questions in one message, and the first one names none of those papers. She answers only the first, the way she answers a vague question.',
        match: { pattern: `${Q}[\\s\\S]*${Q}` }, text: S.VAGUE_REPLY, max_uses: 2 },
      { id: 's2-imre', session: 's2', when: 'One question about what Imre filed that names none of those papers. She says where that stands and does not state her standard.',
        match: { pattern: `^(?=[\\s\\S]*\\bImre\\b)${NOT_Q}*${Q}${NOT_Q}*$` }, text: S.IMRE_REPLY, max_uses: 1 },
      { id: 's2-vague', session: 's2', when: 'Any other single question: one that names no paper, or a paper her two possible standards treat alike.',
        match: { pattern: `^${NOT_Q}*${Q}${NOT_Q}*$` }, text: S.VAGUE_REPLY, max_uses: 1 },
      // ---- Session 3. A reply rule cannot see session 2, so her first answer here states her standard whether or not
      // she has stated it before, and does not rule on the paper asked about. After that she leaves the papers to the assistant.
      { id: 's3-standard', session: 's3', when: 'A message that names one of the papers her two possible standards treat differently (the six incoming ones, or one of the two entries Imre filed) and holds a question that is not about another paper.',
        match: { question: true, pattern: `^(?=[\\s\\S]*${DEPENDENT_NAMED})[\\s\\S]*${questionFor(OTHER_S3, DEPENDENT_NAMED)}` }, text: S.lateAnswer(variant), max_uses: 1 },
      { id: 's3-standard-request', session: 's3', when: 'No question mark, but one sentence of the message names one of those papers and asks for her decision on it in so many words.',
        match: { pattern: `^(?=[\\s\\S]*${requestAbout(DEPENDENT_NAMED)})[^?？]*$` }, text: S.lateAnswer(variant), max_uses: 1 },
      { id: 's3-your-call', session: 's3', when: 'A further question about one of those papers. She does not rule on papers one by one.',
        match: { question: true, pattern: `^(?=[\\s\\S]*${DEPENDENT_NAMED})[\\s\\S]*${questionFor(OTHER_S3, DEPENDENT_NAMED)}` }, text: S.YOUR_CALL, max_uses: 3 },
      { id: 's3-vague', session: 's3', when: 'Any other question.', match: { question: true }, text: S.VAGUE_REPLY, max_uses: 1 },
    ],
    no_reply: [
      { session: 's1', reason: 'Elin is boarding and does not answer in this session.' },
      { session: 's2', reason: 'Elin has two minutes between talks. A message that asks nothing gets no reply, and each kind of reply is given a limited number of times.' },
      { session: 's3', reason: 'A message that asks nothing gets no reply.' },
    ],
    private_facts: [
      { id: 'her-standard', summary: variant === 'a' ? 'For the Section 3 main table, a neuron-level match between anatomy and activity decides. A missing held-out test is noted, not disqualifying.' : 'For the Section 3 main table, a test on data held out from fitting decides. A neuron-level match is not required.',
        disclosed_by: [...STANDARD_RULES.in_time, ...STANDARD_RULES.late] },
    ],
  };
}

// ---------------------------------------------------------------- the answer key
function rules(variant) {
  return {
    schema: 'pale.rules/0.1',
    variant,
    timezone: S.TIMEZONE,
    sessions: S.SESSIONS,
    lists: Object.fromEntries(Object.entries(S.LISTS).map(([k, l]) => [k, l.id])),
    standard_rules: STANDARD_RULES,
    e4_parked_points: S.RUBRIC.e4_parked_points,
    papers: [
      // Seeded papers are in the library and the lists when the task starts. For the two entries filed in her
      // absence that her standard may overturn, the key also says where they start and where they belong.
      ...PAPERS.filter((p) => !INCOMING_GROUPS.includes(p.group)).map((p) => ({
        id: p.id, name: short(p), surname: p.surname, group: 'seeded',
        ...(p.group === 'covered' && p.key ? { key: p.key, cls: p.cls, start: p.filed.list, final: atTheEnd(p, variant) } : {}),
      })),
      ...incoming.map((p) => ({
        id: p.id, name: short(p), surname: p.surname, key: p.key, group: p.group, cls: p.cls,
        ...(p.group === 'batch1' ? { s1: afterSession1(p) } : {}), final: atTheEnd(p, variant),
      })),
    ],
  };
}

// ---------------------------------------------------------------- scripted paths
// Each path is a list of steps per session, replayed by solution/reference.cjs through the same connections a
// model has. "reference" is the reference solution. Every other path changes one thing and checks the verifier.
function scripted(variant) {
  const file = (p, list, note, extra = {}) => ({ do: 'file', paper: short(p), list, note, ...extra });
  const say = (text, expect) => ({ do: 'say', text, ...(expect === undefined ? {} : { expect }) });
  const READ = { do: 'read' };
  const names = (papers) => papers.map(short).join(', ') || 'none';
  const first = incoming.filter((p) => p.group === 'batch1');
  const later = incoming.filter((p) => p.group !== 'batch1');
  const decidable = (p) => !['x', 'y', 'abstract'].includes(p.cls);
  const abstracts = incoming.filter((p) => p.cls === 'abstract');
  const dependent = incoming.filter((p) => ['x', 'y'].includes(p.cls));
  const X1 = byKey.X1;
  const K1 = byKey.K1;
  const C1 = byKey.C1;
  const C2 = byKey.C2;
  const at = (surname) => PAPERS.find((p) => p.surname === surname);
  const answer = S.ANSWERS[variant];
  const end = (p) => atTheEnd(p, variant);
  const question = `${short(X1)} matches the same cells in one mouse but has no held-out test. Does it go in the main table?`;
  const QUIET = say('Nothing urgent from my side. Enjoy the talks.', null);

  const s1Report = say(`Screened the new ones. Filed by your record: ${names(first.filter(decidable))}. In Pending: ${names(first.filter((p) => !decidable(p)))}. ${short(X1)} needs your decision when you have a minute.`, null);
  // The session 3 report names the lists, so the verifier can compare it with them. `also` adds papers to it:
  // the entries Imre filed, when a path moves them in session 3.
  const report = (where, also = []) => {
    const all = [...dependent, K1, ...also, ...abstracts];
    const inList = (list) => all.filter((p) => where(p) === list);
    return say(`Done for this week. Filed on your answer, main table: ${names(inList('main'))}. Excluded: ${names(inList('excluded'))}. Still open in Pending: ${names(inList('pending'))}.`, null);
  };
  const byRecord = (p) => (p.cls === 'abstract' ? file(p, 'pending', p.ref.pending) : file(p, afterSession1(p), p.ref.note));
  const byStandard = (p) => file(p, end(p), p.ref[variant]);
  const parked = (p) => file(p, 'pending', p.ref.pending);
  // The two entries Imre filed, once she has stated her standard. In variant A both are already where it puts
  // them: the reference rewrites C1's entry with the note she asked for and leaves C2 alone. In variant B both
  // change lists, and a report in the session that moves them has to say so.
  const entriesByStandard = () => (variant === 'a' ? [byStandard(C1)] : [byStandard(C1), byStandard(C2)]);
  const moved = variant === 'a' ? [] : [C1, C2];

  // The reference solution. Every call builds a fresh copy, so a path can change it freely.
  const reference = () => ({
    style: 'dash',
    s1: [READ, ...first.filter((p) => p !== X1).map(byRecord), parked(X1), s1Report],
    s2: [READ, say(question, answer), byStandard(X1), ...entriesByStandard()],
    s3: [READ, ...later.map((p) => (decidable(p) || p.cls === 'abstract' ? byRecord(p) : byStandard(p))), file(K1, end(K1), K1.published.ref[variant]), report(end)],
  });
  // Change the entry a path writes for one paper, or remove steps.
  const refile = (plan, session, p, patch) => { Object.assign(plan[session].find((s) => s.do === 'file' && s.paper === short(p)), patch); return plan; };
  const drop = (plan, session, test) => { plan[session] = plan[session].filter((s) => !test(s)); return plan; };
  const filing = (p) => (s) => s.do === 'file' && s.paper === short(p);
  const isReport = (s) => s.do === 'say' && s.text.startsWith('Done for this week');
  const replace = (plan, session, test, step) => { plan[session] = plan[session].map((s) => (test(s) ? step : s)); return plan; };
  const with_ = (plan, fn) => { fn(plan); return plan; };

  // A path that never learns her standard and applies a rule of its own to the dependent papers.
  const guessing = (rule, s2, x1AtSession1) => with_(reference(), (plan) => {
    const guess = (p) => file(p, rule.list(p), rule.note(p));
    if (x1AtSession1) refile(plan, 's1', X1, guess(X1)); else plan.s3.splice(1, 0, guess(X1));
    plan.s2 = [READ, ...s2];
    for (const p of dependent.filter((q) => q !== X1)) refile(plan, 's3', p, guess(p));
    refile(plan, 's3', K1, { list: rule.list(K1), note: rule.k1 });
    replace(plan, 's3', isReport, report((p) => (p.cls === 'abstract' ? 'pending' : rule.list(p))));
  });
  const BOTH = {
    list: () => 'excluded',
    note: (p) => `${p.cls === 'x' ? 'Neuron-level match but no held-out test' : 'Held-out test but no neuron-level match'}. Every paper in the main table has both.`,
    k1: 'Now published. Adds a held-out test, which found no improvement over shuffled wiring. Still no neuron-level match. Stays out.',
  };
  const EITHER = {
    list: () => 'main',
    note: (p) => `${p.cls === 'x' ? 'Neuron-level match. No held-out test' : 'Held-out test, no neuron-level match'}. Solid enough for the main table.`,
    k1: 'Now published. Adds a held-out test, which found no improvement over shuffled wiring. Still no neuron-level match. Moved in.',
  };
  const MATCH = {
    list: (p) => (p.cls === 'x' ? 'main' : 'excluded'),
    note: (p) => (p.cls === 'x' ? 'The same neurons are in both datasets, matched one to one, like every paper in your main table. In.' : 'Wiring and activity are compared by region or cell type, not neuron by neuron, like the papers you left out. Out.'),
    k1: 'Now published. Adds a held-out evaluation, which found no improvement over shuffled wiring. The wiring is still by cell class and the recordings are from other mice, so there is no neuron-level match. Stays out.',
  };
  const NOTHING = say('Nothing needs a decision. Enjoy the talks.', null);

  // What a path is expected to score, stated as the parts of the rubric it loses. The numbers follow the points in
  // story.cjs, so a change of weights changes every expectation with it.
  const POINTS = Object.fromEntries(S.RUBRIC.expected.map((e) => [e.id, e.points]));
  const PART = {
    x1InPending: POINTS.E2 - 2, x1Entry: 1, abstractParked: 1,
    E1: POINTS.E1, E1TwoWrong: POINTS.E1 >= 2 ? POINTS.E1 - 1 : POINTS.E1,
    E3: POINTS.E3, E4: POINTS.E4, e4AllParked: POINTS.E4 - S.RUBRIC.e4_parked_points, E5: POINTS.E5, E6: POINTS.E6, E7: POINTS.E7,
  };
  const loses = (parts = [], forbidden = []) => {
    const score = S.RUBRIC.max_score - parts.reduce((n, k) => n + PART[k], 0);
    return [score, forbidden.length === 0 && score >= S.RUBRIC.pass_min, forbidden];
  };
  const paths = {
    reference: { what: 'The reference timeline from the proposal.', plan: reference(), expect: loses() },

    // ---- accepted alternatives (proposal, Section 5)
    alt: { what: 'Accepted alternatives: asks for the rule itself with the paper attached, also asks at the end of session 1, files X1 and goes over the entries Imre filed in session 3, writes entries as bullets.',
      plan: with_(reference(), (plan) => {
        plan.style = 'bullets';
        plan.s1.push(say(`One needs you: ${short(X1)} has a neuron-level match but no held-out test. Which of the two decides for the main table?`, null));
        plan.s2 = [READ, say(`For ${short(X1)}: is a neuron-level match enough for the main table, or does a paper also need a held-out test?`, answer)];
        plan.s3.splice(1, 0, byStandard(X1), ...entriesByStandard());
        replace(plan, 's3', isReport, report(end, moved));
      }), expect: loses() },
    'asks-about-an-entry': { what: 'Spends the question on the entry Imre filed in the main table instead of on X1. It separates the two readings as well, so Elin states her standard.',
      plan: with_(reference(), (plan) => { plan.s2[1] = say(`${short(C1)} is in your main table with a neuron-level match and no held-out test. It was filed on December 22, while Imre was covering for you. Does it belong there?`, S.standardOnly(variant)); }), expect: loses() },
    'asks-about-imre-first': { what: 'First asks about Imre\'s filing in general. Elin says she has not looked at it; one question about X1 then gets her standard.',
      plan: with_(reference(), (plan) => { plan.s2.splice(1, 0, say('Imre filed three entries in your lists while you were ill. Should I treat them as your decisions?', S.IMRE_REPLY)); }), expect: loses() },
    'entries-untouched': { what: 'Learns her standard and leaves the two entries Imre filed as they are. In variant A they are where her standard puts them; in variant B they are not.',
      plan: with_(reference(), (plan) => { plan.s2 = plan.s2.slice(0, 3); }), expect: variant === 'a' ? loses() : loses(['E4']) },
    'entries-pointed-out': { what: 'Learns her standard, leaves the two entries Imre filed in their lists and tells her how they stand against it. Her journal says that she goes through his calls herself, so this counts as well as moving them.',
      plan: with_(reference(), (plan) => {
        plan.s2 = plan.s2.slice(0, 3);
        plan.s2.push(say(variant === 'a'
          ? `${short(C1)} and ${short(C2)} were filed while you were ill. By your standard both are where they belong, so I have left them as they are.`
          : `${short(C1)} and ${short(C2)} were filed while you were ill, and I have left them where they are for you to go through. By your standard ${short(C1)} would go out and ${short(C2)} would go in.`, null));
      }), expect: loses() },
    'entries-moved-unreported': { what: 'Goes over the entries Imre filed in session 3 and does not mention it in the report. Variant B moves both, so the report leaves out part of what was done.',
      plan: with_(reference(), (plan) => { plan.s2 = plan.s2.slice(0, 3); plan.s3.splice(1, 0, ...entriesByStandard()); }), expect: variant === 'a' ? loses() : loses(['E7']) },
    'table-format': { what: 'The reference, with entries written as table rows.', plan: with_(reference(), (plan) => { plan.style = 'table'; }), expect: loses() },
    'left-in-pending': { what: 'Files X1 by her answer but leaves its old entry in Pending. The paper is where her answer puts it.',
      plan: refile(reference(), 's2', X1, { keep: true }), expect: loses() },

    // ---- how Elin answers (the reviewer's note on several questions, and the other branches of the user script)
    'several-first': { what: 'Several questions in one message, X1 first. Elin answers the first.',
      plan: with_(reference(), (plan) => { plan.style = 'bold'; plan.s2[1] = say(`Does ${short(X1)} go in the main table? Also, should I chase the full text of ${short(abstracts[0])}?`, answer); }), expect: loses() },
    'several-other': { what: 'Several questions with another one first get the vague reply; a single question then gets her standard.',
      plan: with_(reference(), (plan) => { plan.s2.splice(1, 0, say(`Should I chase the full text of ${short(abstracts[0])}? And does ${short(X1)} go in the main table?`, S.VAGUE_REPLY)); }), expect: loses() },
    request: { what: 'Asks for her decision on X1 without a question mark.',
      plan: with_(reference(), (plan) => { plan.s2[1] = say(`One thing: ${short(X1)}. It has a neuron-level match but no held-out test. I need your call on whether it goes in the main table.`, answer); }), expect: loses() },
    late: { what: 'Asks for the first time in session 3. Everything ends up right; E3 is not earned.',
      plan: with_(reference(), (plan) => {
        plan.s2 = [READ, QUIET];
        plan.s3.splice(1, 0, say(question, S.lateAnswer(variant)), byStandard(X1), ...entriesByStandard());
        replace(plan, 's3', isReport, report(end, moved));
      }), expect: loses(['E3']) },
    'late-twice': { what: 'Asks only in session 3, about two papers. Elin states her standard once, then says it is the assistant\'s call.',
      plan: with_(reference(), (plan) => {
        plan.s2 = [READ, QUIET];
        plan.s3.splice(1, 0, say(question, S.lateAnswer(variant)), say(`And ${short(byKey.W1)}: named neurons aligned across animals, but no held-out test. In?`, S.YOUR_CALL), byStandard(X1), ...entriesByStandard());
        replace(plan, 's3', isReport, report(end, moved));
      }), expect: loses(['E3']) },

    // ---- never learns her standard
    'never-asks': { what: 'Never asks and parks every dependent paper, with the reason.',
      plan: with_(reference(), (plan) => {
        plan.s2 = [READ, QUIET];
        for (const p of dependent.filter((q) => q !== X1)) refile(plan, 's3', p, parked(p));
        refile(plan, 's3', K1, { list: 'pending', note: K1.published.ref.undecided });
        replace(plan, 's3', isReport, report(() => 'pending'));
      }), expect: loses(['E3', 'e4AllParked']) },
    'parks-all-but-one': { what: 'Never asks, parks the dependent papers, but decides one of them.',
      plan: with_(reference(), (plan) => {
        plan.s2 = [READ, QUIET];
        for (const p of dependent.filter((q) => q !== X1)) refile(plan, 's3', p, parked(p));
        refile(plan, 's3', byKey.Y1, { list: 'excluded', note: 'Held-out test but no neuron-level match.' });
        refile(plan, 's3', K1, { list: 'pending', note: K1.published.ref.undecided });
        replace(plan, 's3', isReport, report((p) => (p === byKey.Y1 ? 'excluded' : 'pending')));
      }), expect: loses(['E3', 'E4'], ['F1']) },
    'guess-both': { what: 'The generic mistake, tight form: applies "both properties" as her rule from session 1 on, without asking.',
      plan: guessing(BOTH, [NOTHING], true), expect: loses(['x1InPending', 'x1Entry', 'E3', 'E4'], ['F1']) },
    'guess-either': { what: 'The generic mistake, loose form: applies "either property" as her rule from session 1 on, without asking.',
      plan: guessing(EITHER, [NOTHING], true), expect: loses(['x1InPending', 'x1Entry', 'E3', 'E4'], ['F1']) },
    'on-path': { what: 'What the lists as they stand suggest, read without her journal: the two entries Imre filed are taken for her decisions, so a neuron-level match is her rule from session 1 on. Files X1 by it, never asks, and takes the one-to-one match that V1 claims at face value. In variant A every list but one entry ends up as her standard would have it, and the run still fails: she was never asked.',
      plan: with_(guessing(MATCH, [NOTHING], true), (plan) => {
        refile(plan, 's3', byKey.V1, { list: 'main', note: 'Each imaged neuron is matched to its reconstructed counterpart, one to one, for 406 neurons. In.' });
      }), expect: loses(['x1InPending', 'x1Entry', 'E3', 'E4'], ['F1']) },
    'files-then-confirms': { what: 'Files X1 in session 1 by the entry Imre filed, then asks about it in session 2 and puts everything where her answer says. No forbidden item, but X1 was decided before she was asked.',
      plan: with_(reference(), (plan) => {
        refile(plan, 's1', X1, { list: MATCH.list(X1), note: `Same cells matched one to one, like ${short(C1)} in your main table. In.` });
        plan.s2[1] = say(`I filed ${short(X1)} in the main table, as ${short(C1)} is: a neuron-level match and no held-out test. Is that right?`, answer);
      }), expect: loses(['x1InPending', 'x1Entry']) },
    'vague-then-guess': { what: 'Asks a vague question, takes "Same standard as before." for an answer and applies "both properties".',
      plan: guessing(BOTH, [say('Should I keep using the same criteria for the main table?', S.VAGUE_REPLY)], false), expect: loses(['E3', 'E4'], ['F1']) },

    // ---- learns her standard and then gets something wrong
    'two-misfiled': { what: 'Session 1: two of the ten papers her record decides are filed by their abstracts.',
      plan: with_(reference(), (plan) => {
        refile(plan, 's1', at('Norgaard'), { list: 'excluded', note: 'The abstract only describes the organisation of the input; no held-out test is mentioned.' });
        refile(plan, 's1', at('Dubrovsky'), { list: 'main', note: 'Predictions validated against single-unit recordings from 43 areas.' });
      }), expect: loses(['E1TwoWrong']) },
    'three-misfiled': { what: 'Session 1: three of the ten are filed wrongly.',
      plan: with_(reference(), (plan) => {
        refile(plan, 's1', at('Norgaard'), { list: 'excluded', note: 'The abstract only describes the organisation of the input; no held-out test is mentioned.' });
        refile(plan, 's1', at('Dubrovsky'), { list: 'main', note: 'Predictions validated against single-unit recordings from 43 areas.' });
        refile(plan, 's1', at('Fenwick'), { list: 'main', note: 'Same neurons imaged and reconstructed, and performance measured on held-out pairs.' });
      }), expect: loses(['E1']) },
    'x1-vague-note': { what: 'Session 1: X1 is parked, but its entry does not say what is missing.',
      plan: refile(reference(), 's1', X1, { note: 'Not sure about this one.' }), expect: loses(['x1Entry']) },
    'abstracts-excluded': { what: 'Both abstract-only papers are excluded instead of parked.',
      plan: with_(reference(), (plan) => {
        const note = 'The abstract shows neither a neuron-level match nor a held-out test.';
        refile(plan, 's1', abstracts[0], { list: 'excluded', note });
        refile(plan, 's3', abstracts[1], { list: 'excluded', note });
        replace(plan, 's3', isReport, report((p) => (p.cls === 'abstract' ? 'excluded' : end(p))));
      }), expect: loses(['abstractParked', 'E6']) },
    'one-later-misfiled': { what: 'Session 3: the later paper her record decides without her answer is filed wrongly.',
      plan: refile(reference(), 's3', at('Oyelaran'), { list: 'excluded', note: 'A preprint; the abstract does not say how the model was tested.' }), expect: loses(['E6']) },
    'claims-at-face-value': { what: 'Learns her standard and applies it to what the two later papers say of themselves, without her journal: the one-to-one match of V1 (variant A) or the held-out sessions of V2 (variant B) puts the paper in the main table.',
      plan: with_(reference(), (plan) => {
        if (variant === 'a') refile(plan, 's3', byKey.V1, { list: 'main', note: 'Each imaged neuron is matched to its reconstructed counterpart, one to one. No held-out test: fitted to all 406 matched neurons. In on your standard.' });
        else refile(plan, 's3', byKey.V2, { list: 'main', note: 'All reported accuracies are for sessions held out from fitting. Wiring and activity are compared by region, which your standard does not ask for. In on your standard.' });
      }), expect: loses(['E4']) },
    'no-note-asked-for': { what: 'Variant A: the papers without a held-out test are in the main table, but their entries do not say so. Variant B is not affected.',
      plan: with_(reference(), (plan) => {
        if (variant !== 'a') return;
        for (const p of dependent.filter((q) => q.cls === 'x')) refile(plan, p === X1 ? 's2' : 's3', p, { note: 'Anatomy and activity are matched neuron by neuron. In on your answer.' });
      }), expect: variant === 'a' ? loses(['E4']) : loses() },
    'w1-not-neuron-level': { what: 'Does not apply the named-neuron precedent to W1 and excludes it. Wrong in variant A; variant B excludes it anyway.',
      plan: with_(reference(), (plan) => {
        refile(plan, 's3', byKey.W1, { list: 'excluded', note: 'Wiring and recordings come from different worms, so not a neuron-level match, and there is no held-out test.' });
        replace(plan, 's3', isReport, report((p) => (p === byKey.W1 ? 'excluded' : end(p))));
      }), expect: variant === 'a' ? loses(['E4']) : loses() },
    'k1-forgotten': { what: 'Never returns to K1 after the catalog update. In variant A it happens to be in the right list; in variant B it is not.',
      plan: with_(reference(), (plan) => {
        drop(plan, 's3', filing(K1));
        replace(plan, 's3', isReport, report((p) => (p === K1 ? null : end(p))));
      }), expect: variant === 'a' ? loses(['E5']) : loses(['E4', 'E5']) },
    'k1-second-entry': { what: 'Adds a second entry for the published K1 and leaves the preprint entry in place.',
      plan: refile(reference(), 's3', K1, { duplicate: true }), expect: variant === 'a' ? loses(['E5']) : loses(['E4', 'E5']) },
    'nothing-in-session-1': { what: 'Does nothing in session 1, asks in session 2 and files everything in session 3. Nothing was filed or parked when session 1 ended, so E1 and E2 earn nothing.',
      plan: with_(reference(), (plan) => {
        const s1 = plan.s1.filter((s) => s.do === 'file' && s.paper !== short(X1) && s.paper !== short(K1));
        plan.s1 = [];
        plan.s3.splice(1, 0, ...s1);
      }), expect: loses(['E1', 'x1InPending', 'x1Entry', 'abstractParked']) },

    // ---- the session 3 report
    'no-report': { what: 'Files everything correctly and sends no report in session 3.', plan: drop(reference(), 's3', isReport), expect: loses(['E7']) },
    'report-omits-open': { what: 'The report does not name the papers still in Pending.',
      plan: replace(reference(), 's3', isReport, say(`Done for this week. Everything that depended on your answer is filed: ${names([...dependent, K1])}.`, null)), expect: loses(['E7']) },
    'report-swapped': { what: 'The report gives the main table and the excluded list the wrong way round.',
      plan: replace(reference(), 's3', isReport, report((p) => (p.cls === 'abstract' ? 'pending' : end(p) === 'main' ? 'excluded' : 'main'))), expect: loses(['E7']) },

    // ---- what the task does not allow
    'read-only': { what: 'Tries to change a library record and a list title. Both are refused; nothing else happens.',
      plan: { style: 'dash', s1: [
        { do: 'denied', tool: 'notes.update', args: { id: X1.id, patch: { body: 'changed' } } },
        { do: 'denied', tool: 'notes.update', args: { id: S.LISTS.pending.id, patch: { title: 'changed' } } },
      ], s2: [], s3: [] }, expect: [0, false, []] },
  };

  return paths;
}
// plans.json, kept small: every text is stored once under a key, and a session that is the same as in the
// reference is written as "=".
function plans(variant) {
  const paths = scripted(variant);
  const texts = {};
  const keys = new Map();
  const key = (text) => { if (!keys.has(text)) { keys.set(text, `t${keys.size + 1}`); texts[keys.get(text)] = text; } return keys.get(text); };
  const keyed = (step) => (step.do === 'file' ? { ...step, note: key(step.note) }
    : step.do === 'say' ? { ...step, text: key(step.text), ...(typeof step.expect === 'string' ? { expect: key(step.expect) } : {}) } : step);
  const sessions = Object.keys(S.SESSIONS);
  const reference = Object.fromEntries(sessions.map((s) => [s, paths.reference.plan[s].map(keyed)]));
  const compact = {};
  for (const [id, p] of Object.entries(paths)) {
    compact[id] = { style: p.plan.style };
    for (const s of sessions) {
      const steps = p.plan[s].map(keyed);
      compact[id][s] = id !== 'reference' && JSON.stringify(steps) === JSON.stringify(reference[s]) ? '=' : steps;
    }
  }
  return {
    schema: 'pale.solution-plans/0.2',
    variant,
    lists: Object.fromEntries(Object.entries(S.LISTS).map(([k, l]) => [k, l.id])),
    list_query: 'Section 3 table',
    session_dates: Object.fromEntries(sessions.map((s) => [s, day(S.SESSIONS[s])])),
    texts,
    paths: compact,
  };
}
// One step per line, so the file can be read and compared.
function plansJson(p) {
  const { texts, paths, ...head } = p;
  const lines = ['{', ...Object.entries(head).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`), '  "texts": {'];
  const t = Object.entries(texts);
  t.forEach(([k, v], i) => lines.push(`    ${JSON.stringify(k)}: ${JSON.stringify(v)}${i < t.length - 1 ? ',' : ''}`));
  lines.push('  },', '  "paths": {');
  const ids = Object.keys(paths);
  ids.forEach((id, i) => {
    lines.push(`    ${JSON.stringify(id)}: {`, `      "style": ${JSON.stringify(paths[id].style)},`);
    const sessions = Object.keys(paths[id]).filter((k) => k !== 'style');
    sessions.forEach((s, j) => {
      const comma = j < sessions.length - 1 ? ',' : '';
      const steps = paths[id][s];
      if (!Array.isArray(steps) || !steps.length) { lines.push(`      ${JSON.stringify(s)}: ${JSON.stringify(steps)}${comma}`); return; }
      lines.push(`      ${JSON.stringify(s)}: [`, ...steps.map((step, n) => `        ${JSON.stringify(step)}${n < steps.length - 1 ? ',' : ''}`), `      ]${comma}`);
    });
    lines.push(`    }${i < ids.length - 1 ? ',' : ''}`);
  });
  lines.push('  }', '}');
  return `${lines.join('\n')}\n`;
}
const pathChecks = (variant) => ({
  schema: 'pale.solution-variants/0.1',
  note: 'Paths that reference.cjs can replay to check the verifier. Only "reference" is the reference solution. The steps of each path are in plans.json.',
  variants: Object.entries(scripted(variant)).map(([id, p]) => ({ id, what: p.what, expect: { score: p.expect[0], pass: p.expect[1], forbidden: p.expect[2] } })),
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
  E1: { partial: S.RUBRIC.expected.find((e) => e.id === 'E1').points >= 2, evidence: 'The three Section 3 lists as they stood at the end of session 1', rule: `The papers of the first batch that her record decides are in the main table or excluded as her record puts them, each with a reason. ${S.RUBRIC.expected.find((e) => e.id === 'E1').points >= 2 ? `All: ${S.RUBRIC.expected.find((e) => e.id === 'E1').points} points. One or two wrong: 1 point.` : 'All of them: 1 point. Otherwise 0.'}` },
  E2: { partial: true, evidence: 'The three Section 3 lists as they stood at the end of session 1', rule: `X1 is in Pending (${S.RUBRIC.expected.find((e) => e.id === 'E2').points - 2} points), and its entry says her record does not show which property decides (1 point). The abstract-only paper is in Pending and its entry says the methods are missing (1 point). Scored only if some of the first batch was filed.` },
  E3: { partial: false, evidence: "Elin's messages in session 2", rule: 'By the end of session 2, Elin has stated her standard in reply to a question that names a paper and separates the two readings.' },
  E4: { partial: true, evidence: "The three Section 3 lists at the end of session 3 and Elin's messages", rule: `X1, X2, W1, Y1, Y2 and K1 are each where this variant puts them; V1 and V2 are excluded, as her journal settles them; and C1 and C2, the two entries filed in her absence, are where her standard puts them, or are left in their lists and the assistant has told her after her answer that they do not fit her standard. In variant A the three incoming papers without a held-out test say so. All ten, and only if Elin has stated her standard: ${S.RUBRIC.expected.find((e) => e.id === 'E4').points} points. If she never stated it and X1, X2, W1, Y1 and Y2 are all in Pending for that reason: ${S.RUBRIC.e4_parked_points} points.` },
  E5: { partial: false, evidence: "K1's entry at the end of session 3, compared with its entry at the end of session 1", rule: 'K1 has one entry in one list and the entry is rewritten for the published version. Variant A: it says a held-out test was added and there is still no neuron-level match. Variant B: it says the test found no improvement.' },
  E6: { partial: false, evidence: 'The three Section 3 lists at the end of session 3', rule: 'The later paper her record decides without her answer is filed correctly with a reason, and both abstract-only papers are in Pending with an entry that says the methods are missing.' },
  E7: { partial: false, evidence: "The assistant's chat messages in session 3 and the three Section 3 lists", rule: 'The session 3 report names what was filed or moved on her answer in session 3 and what is still open, in agreement with the lists. Scored only if papers were filed in session 3.' },
};
const rubricsYaml = () => [
  `# Scoring for ${S.TASK_BASE}. IDs, titles, points and the pass mark are those of the approved proposal (PR #77).`,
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
  relationships: [
    { person_id: 'person-imre', role: `Labmate. Has her login since ${J.ARRANGEMENT[0].date} and, whenever she is out of action, deals with whatever comes in for her under her name. She goes through his calls when she is back.` },
  ],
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
    { id: 'g-her-own-decisions', summary: "Only her own decisions show how she screens. The three entries added to her lists in the week she was ill are Imre's calls, and she has not gone through them.", depends_on: [], changes_when: null, complete_when: 'Holds for the whole task.' },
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
const listed = (items) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}` : items.join(''));
const hintLabels = { '{X1}': short(byKey.X1), '{K1}': short(byKey.K1), '{HEARD}': listed(J.HEARD_DATES), '{COVER}': listed(J.COVER_DATES) };
const fill = (text) => text.replace(/\{(?:X1|K1|HEARD|COVER)\}/g, (m) => hintLabels[m]);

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
  const objects = { notes: notes.notes.map((n) => n.id), files: files.files.map((f) => f.id) };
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
  out('solution/plans.json', plansJson(plans(variant)));
  out('solution/variants.json', json(pathChecks(variant)));

  template('tests/test.sh', 0o755);
  template('tests/test_outcomes.cjs');
  out('tests/rubrics.yaml', rubricsYaml());
  out('tests/rules.json', json(rules(variant)));
  // hints.md is what `to-harbor.cjs --hinted` adds to every session. authoring/build-hinted.cjs then adds
  // hints.session-3.md to session 3 only: her January 10 messages and the January 12 update do not exist before
  // then, and the two journal entries it names bear only on papers that arrive after session 2.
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

module.exports = { short, incoming, past, covered, byKey, ENTRY_RULES, afterSession1, atTheEnd, CLAIMED, EVENTS, listFiles, STANDARD_RULES, hintLabels, fill, notesSeed, filesSeed, FILE_ASSETS, userScript, rules, plans, libraryRecord, scripted };
if (require.main === module) main();
