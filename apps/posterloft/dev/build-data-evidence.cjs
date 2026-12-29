#!/usr/bin/env node
'use strict';
// Writes the data evidence that the repository's real-data check reads
// (skills/env/skills/env-real-data/scripts/check_real_data.py), all under evidence/data/:
//
//   evaluation-records.json  every record of data/evaluation/ once, by record kind
//   labels.json              one label per record
//   real-data.json           the manifest: record kinds, what was collected, the selection, the clock
//   record-kinds.md          the same as a table to read
//
//   node dev/build-data-evidence.cjs            write what changed
//   node dev/build-data-evidence.cjs --check    compare with the committed files and write nothing
//
// The check loads seed files that all have the same layout and looks a record's label up by one ID
// field. The evaluation data is stored as six edition files and five account files, and the five
// seeds are assembled from them (dev/evaluation-seed.cjs), so an edition is in up to three seeds.
// evaluation-records.json is the view the check counts on: the stored records, unchanged, each
// once, in the arrays of the seed schema. Where the stored record has no ID of its own, or an ID
// that repeats from account to account, the view puts a `record_id` in front; nothing else is added.
//
// No record is real, and this script labels none as real. The figures under LOCAL describe the one
// reading of the reference site's public pages that data/evaluation/anchor/reference-program.json
// was transcribed from; the saved page text stays on the contributor's machine.
const fs = require('node:fs');
const path = require('node:path');

const PKG = path.resolve(__dirname, '..');
const DATA = path.join(PKG, 'data', 'evaluation');
const OUT = path.join(PKG, 'evidence', 'data');
const readJson = rel => JSON.parse(fs.readFileSync(path.join(DATA, rel), 'utf8'));
const names = dir => fs.readdirSync(path.join(DATA, dir)).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort();

const VIEW = 'evidence/data/evaluation-records.json';
const ANCHORED_EDITION = 'hearthside-2026';

// What was read from the reference, once. Counted over the six saved files (page text and link list
// of each of the three pages), the way the repository's collect_stats.py counts a raw folder:
// SHA-256 over the lines "<file>\t<bytes>\n" in file order.
const LOCAL = {
  source_id: 'reference-program',
  pages: 3,
  raw_files: 6,
  raw_bytes: 208115,
  raw_list_sha256: '', // filled in below from RAW_LIST
  date: '2026-12-15',
};
const RAW_LIST = [
  ['calendar.links.txt', 95373], ['calendar.txt', 7095],
  ['day1209.links.txt', 74149], ['day1209.txt', 15959],
  ['instructions.links.txt', 6702], ['instructions.txt', 8837],
];
LOCAL.raw_list_sha256 = require('node:crypto').createHash('sha256').update(RAW_LIST.map(([f, s]) => `${f}\t${s}\n`).join('')).digest('hex');
if (RAW_LIST.reduce((n, [, s]) => n + s, 0) !== LOCAL.raw_bytes || RAW_LIST.length !== LOCAL.raw_files) throw new Error('RAW_LIST and LOCAL disagree');

const APPROVED = 'The approved scope takes schedule facts from the reference and generates every record.';
// In the order of schemas/seed.schema.json. kind: the array in the seed. id: the field the label is
// looked up by. date: the field the check counts months on, or null. public: whether the reference
// publishes this kind of record on pages anyone can open.
const KINDS = [
  {kind: 'editions', id: 'id', date: 'starts_on', public: true,
    what: 'A conference edition: name, place, time zone with its UTC offsets, days, cutoffs',
    reason: 'invented conference; its utc_offsets are the IANA table of its zone',
    anchored: 'invented conference; its utc_offsets are the IANA table of its zone, and its three poster days are the reference program\'s'},
  {kind: 'rooms', id: 'id', date: null, public: true, what: 'A room or hall of an edition', reason: 'invented room'},
  {kind: 'sessions', id: 'id', date: 'start', public: true,
    what: 'A session of the program: kind, title, room, start, end, boards',
    reason: 'invented session',
    anchored: 'invented session; its start and end are a poster or oral block of the reference program'},
  {kind: 'people', id: 'id', date: null, public: true, people_fields: ['name'], people: 'invented',
    what: 'An author or attendee as the program shows them: name and affiliation',
    reason: 'invented person and affiliation'},
  {kind: 'registrations', id: 'record_id', date: null, public: false,
    what: 'Who is registered for an edition and whether in person or virtual',
    reason: 'who registered and how is the conference\'s own record; the reference publishes no attendee list'},
  {kind: 'papers', id: 'id', date: null, public: true,
    what: 'An accepted paper: number, title, abstract, track, type, authors, presenter, status',
    reason: 'invented paper; title and abstract drafted by a language model from an invented topic list'},
  {kind: 'presentations', id: 'id', date: null, public: true, // a poster has no start of its own, it takes its session's
    what: 'A paper\'s slot: format, session, board, start, end, and every earlier slot',
    reason: 'invented slot of an invented paper'},
  {kind: 'policies', id: 'id', date: 'published_at', public: true,
    what: 'A version of a presenter rule: boards, files, presenters, slot changes',
    reason: 'invented rule version',
    anchored: 'invented rule text; the poster sizes and the standing of each upload are the reference\'s poster instructions'},
  {kind: 'revisions', id: 'record_id', date: 'published_at', public: true,
    what: 'A published revision of an edition\'s program, with its moves and withdrawals',
    reason: 'invented program revision'},
  {kind: 'announcements', id: 'id', date: 'published_at', public: true,
    what: 'A notice the conference posts for everyone',
    reason: 'invented announcement'},
  {kind: 'stars', id: 'record_id', date: 'starred_at', public: false,
    what: 'A paper or session the account starred', reason: 'the account\'s own agenda'},
  {kind: 'acknowledged', id: 'record_id', date: 'at', public: false,
    what: 'A program revision the account has acknowledged', reason: 'the account\'s own agenda'},
  {kind: 'deliverables', id: 'record_id', date: null, public: false,
    what: 'A file slot of one of the account\'s papers, with its uploaded versions',
    reason: 'the author\'s own uploads; stand-in files of under 200 bytes'},
  {kind: 'requests', id: 'record_id', date: 'filed_at', public: false,
    what: 'A slot-change request and its decision', reason: 'the author\'s own request to the chairs'},
  {kind: 'calendar_entries', id: 'uid', date: 'updated_at', public: false,
    what: 'An entry of the account\'s exported agenda, by UID', reason: 'the account\'s own calendar export'},
  {kind: 'notices', id: 'record_id', date: 'at', public: false,
    what: 'A notice the hub shows the account', reason: 'addressed to one account'},
  {kind: 'activity', id: 'record_id', date: 'at', public: false,
    what: 'A receipt of something the account or the conference did', reason: 'the account\'s own receipt log'},
];
const CONFERENCE = KINDS.slice(0, 10).map(k => k.kind), ACCOUNT = KINDS.slice(10).map(k => k.kind);

// ---------------------------------------------------------------- the view
function view() {
  const rows = Object.fromEntries(KINDS.map(k => [k.kind, []]));
  const people = new Map();
  for (const id of names('editions')) {
    const e = readJson(`editions/${id}.json`);
    rows.editions.push(e.edition);
    for (const kind of CONFERENCE.slice(1)) {
      if (kind === 'people') { for (const p of e.people) people.set(p.id, p); continue; }
      for (const r of e[kind]) {
        if (kind === 'registrations') rows[kind].push({record_id: `reg:${r.edition_id}:${r.person_id}`, ...r});
        else if (kind === 'revisions') rows[kind].push({record_id: `rev:${r.edition_id}:${r.number}`, ...r});
        else rows[kind].push(r);
      }
    }
  }
  rows.people = [...people.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (const name of names('accounts')) {
    const a = readJson(`accounts/${name}.json`);
    for (const kind of ACCOUNT) {
      for (const r of a[kind]) {
        if (kind === 'calendar_entries') rows[kind].push(r);
        else if (kind === 'stars') rows[kind].push({record_id: `${name}:star:${r.target_id}:${r.starred_at}`, ...r});
        else if (kind === 'acknowledged') rows[kind].push({record_id: `${name}:ack:${r.edition_id}:${r.revision}`, ...r});
        else rows[kind].push({record_id: `${name}:${r.id}`, ...r});
      }
    }
  }
  return rows;
}

// The records of the anchored edition that carry a fact of the reference program.
function anchoredIds(rows) {
  const ids = new Set([ANCHORED_EDITION]);
  for (const s of rows.sessions) if (s.edition_id === ANCHORED_EDITION && ['poster', 'oral'].includes(s.kind)) ids.add(s.id);
  for (const p of rows.policies) {
    if (p.edition_id === ANCHORED_EDITION && p.version === 1 && ['poster_boards', 'files'].includes(p.topic)) ids.add(p.id);
  }
  return ids;
}

function labels(rows) {
  const anchored = anchoredIds(rows), out = {};
  for (const k of KINDS) {
    for (const r of rows[k.kind]) {
      const id = r[k.id];
      if (typeof id !== 'string' || !id) throw new Error(`${k.kind}: a record without ${k.id}`);
      if (id in out) throw new Error(`${k.kind}: ${id} is used twice`);
      out[id] = k.public ? {label: 'synthetic', reason: anchored.has(id) && k.anchored ? k.anchored : k.reason} : {label: 'synthetic'};
    }
  }
  return {out, anchored};
}

// ---------------------------------------------------------------- the manifest
function manifest(rows) {
  return {
    schema: 'pale.real-data.v1',
    app: 'posterloft',
    timezone: 'Etc/UTC',
    product: 'the reference conference site, the public program pages of its December 2026 edition (neurips.cc)',
    seed_files: [VIEW],
    labels: 'evidence/data/labels.json',
    kinds: KINDS.map(k => ({
      kind: k.kind, path: k.kind, id_field: k.id, date_field: k.date, public: k.public,
      ...(k.public ? {} : {reason: k.reason}),
      ...(k.people_fields ? {people_fields: k.people_fields, people: k.people} : {}),
    })),
    local_collection: KINDS.filter(k => k.public).map(k => ({
      kind: k.kind, records: 0, pages: LOCAL.pages, raw_files: LOCAL.raw_files, raw_bytes: LOCAL.raw_bytes,
      raw_list_sha256: LOCAL.raw_list_sha256, by_source: {[LOCAL.source_id]: 0},
      ...(k.date ? {by_month: {[LOCAL.date.slice(0, 7)]: 0}} : {}), dates: [LOCAL.date],
    })),
    selection: 'Nothing was selected from a collection: no record was collected. ' + APPROVED + ' The view holds every record of '
      + 'data/evaluation/ once. The five account seeds are assembled from the same records by dev/evaluation-seed.cjs; an edition is '
      + 'in the seed of each account that takes part in it, and no seed holds more than three editions because one env.load_seed '
      + 'request is capped at 2 MiB.',
    product_counts: [],
    leak_scan: {run_at: '2026-12-29', terms: 0, hits: 0, covers: []},
    note: 'Sources are declared in contribution/dataset.json; this file refers to them by source_id. local_collection is written by '
      + 'dev/build-data-evidence.cjs, not by collect_stats.py: that helper counts parsed records, and no record was taken from the '
      + 'pages read. Each public kind therefore reports the one reading of three public pages on ' + LOCAL.date + ' and zero records. '
      + 'leak_scan has no terms because no non-public identifier was collected. Titles and abstracts are drafted, not rewritten from '
      + 'a source, so no kind declares text_fields. ' + VIEW + ' is a view of the stored records, each once; see record-kinds.md.',
    clocks: {[VIEW]: '2026-12-31T23:59:59+00:00'},
    product_domains: ['neurips.cc'],
    records_in_view: Object.fromEntries(KINDS.map(k => [k.kind, rows[k.kind].length])),
  };
}

// ---------------------------------------------------------------- the table to read
function recordKinds(rows, anchored) {
  const n = x => x.toLocaleString('en-US');
  const total = KINDS.reduce((sum, k) => sum + rows[k.kind].length, 0);
  const pub = KINDS.filter(k => k.public), priv = KINDS.filter(k => !k.public);
  const count = list => list.reduce((sum, k) => sum + rows[k.kind].length, 0);
  const anchoredOf = kind => rows[kind].filter(r => anchored.has(r.id)).length;
  const line = k => {
    const rowsOf = rows[k.kind].length;
    const why = k.public
      ? k.reason[0].toUpperCase() + k.reason.slice(1) + (k.anchored ? `. ${anchoredOf(k.kind) === 1 ? '1 of them carries' : `${anchoredOf(k.kind)} of them carry`} a fact of the reference program (below)` : '')
      : k.reason[0].toUpperCase() + k.reason.slice(1);
    return `| \`${k.kind}\` | ${k.what} | ${k.public ? 'yes' : 'no'} | no | ${k.public ? '`reference-program`' : ''} | ${k.public ? '0' : ''} | ${n(rowsOf)} | 0 / 0 / 0 / ${n(rowsOf)} | ${why} |`;
  };
  return `# Record kinds: Posterloft, mirroring the reference conference site

Written by \`node dev/build-data-evidence.cjs\` from the delivered files (do not edit by hand). The manifest is [\`real-data.json\`](real-data.json), the labels are [\`labels.json\`](labels.json), and the check's output is [\`real-data-report.md\`](real-data-report.md) with [\`real-data-report.html\`](real-data-report.html).

Collected: 2026-12-15, three public pages of the reference site's December 2026 edition, read for facts; no record was taken. Seed: the five account seeds that \`dev/evaluation-seed.cjs\` assembles from \`data/evaluation/\`; the check counts on [\`evaluation-records.json\`](evaluation-records.json), which holds each of their records once.
Window: 2025-01-01 to 2026-12-31. Counting timezone: \`Etc/UTC\`.

**No record is real.** ${APPROVED} That was stated on the pull request before plan approval: sourced, as facts only, are the days, the start and end of each poster and oral block, the session-type labels, the number of parallel rooms in a block, and which uploads the instructions call required or recommended; generated are every paper, title, author, abstract, poster file, person and conference name. All ${n(total)} records are labelled \`synthetic\`. The check's real share is therefore 0% for each of the ${pub.length} public kinds, and it lists that under its review notes.

| Record kind | What it is | Public? | Time-sensitive? | Source IDs | Collected locally | In the view | Real / mixed / filled / synthetic | Reason it is synthetic |
| --- | --- | --- | --- | --- | ---: | ---: | --- | --- |
${KINDS.map(line).join('\n')}

Public here means that the reference publishes this kind of record on pages anyone can open: the program and what it says about papers, people, rooms, rules and notices. The ${pub.length} public kinds hold ${n(count(pub))} records, the ${priv.length} private kinds ${n(count(priv))}.

## What comes from the reference, and where

Three pages were read on 2026-12-15 (UTC) in a browser that was not signed in: the schedule, the page of one day, and the poster instructions. Their addresses and retrieval times are in [\`../../data/evaluation/anchor/reference-program.json\`](../../data/evaluation/anchor/reference-program.json), with the facts transcribed from them. Those pages show sessions, rooms, papers and authors; none of that was stored. The facts are used in one edition, \`${ANCHORED_EDITION}\`:

- its record in \`editions\`: the three poster days;
- ${anchoredOf('sessions')} records in \`sessions\`, its poster and oral sessions: start and end;
- ${anchoredOf('policies')} records in \`policies\`, the first version of its board and file rules: the printed poster sizes and the standing of each upload.

These ${anchored.size} records are still labelled \`synthetic\`, with the borrowed fact named in the label's reason. The conference, the session names, the rooms and the rule texts around those facts are invented, so calling the records \`mixed\` would overstate them. Every edition's \`utc_offsets\` is the IANA Time Zone Database's table for its zone (release 2026f, source \`iana-tzdb\`).

Local collection, for each public kind: 0 records; ${LOCAL.pages} pages; ${LOCAL.raw_files} saved files, the page text and the link list of each page, ${n(LOCAL.raw_bytes)} bytes in all; collection date ${LOCAL.date}; SHA-256 of the sorted file list with sizes \`${LOCAL.raw_list_sha256}\`. The saved files stay on the contributor's machine. \`collect_stats.py\` was not used: it counts parsed records, and there are none.

No kind is marked time-sensitive: the program of an invented conference has no current price or availability to go stale. No kind declares \`public_fields\` or \`identifying_fields\`: no published value and no private value was collected. \`people\` declares its \`name\` field as invented. Titles and abstracts were drafted by a language model from an invented topic list ([\`../../data/evaluation/text/README.md\`](../../data/evaluation/text/README.md)), not rewritten from any source, so no text policy applies and none is declared.

How the view was chosen: it was not. It holds every record of \`data/evaluation/\` once. An account's seed holds the conference data of the two or three editions the account takes part in, so the five seeds together hold a conference record up to three times; the view holds it once, and its counts are the ones in [\`../../data/evaluation/coverage.md\`](../../data/evaluation/coverage.md). The stored records are unchanged. Eight kinds have no ID of their own in the seed schema, or one that starts again in every account (\`registrations\`, \`revisions\`, \`stars\`, \`acknowledged\`, \`deliverables\`, \`requests\`, \`notices\`, \`activity\`); there the view puts a \`record_id\` in front of the record so that each has one label. \`node dev/build-data-evidence.cjs --check\` rebuilds the view, the labels, the manifest and this file from the delivered files and compares them byte for byte.

The product's own count for the same query: not captured. The pages were read for the grid and the instructions, and counts of posters in a session were deliberately not stored. No kind is declared a catalogue.

Advisory notes and exceptions: every public kind is below the default 80% real share, in every month, because the approved scope generates every record. The clock of the view is the end of the window, 2026-12-31T23:59:59Z; a Task sets its own. Left for a reviewer: whether a small sample of real program records would be wanted on top of the approved scope. That would be new delivery work to agree first; nothing of the kind is in this version. The smoke fixture \`fixtures/minimal.json\` is not evaluation data and is not in this manifest: its 48 records are invented by \`dev/build-fixture.cjs\`. The full-window coverage report and the history-loading record are separate: [\`../../data/evaluation/coverage.md\`](../../data/evaluation/coverage.md) and [\`../history-loading.json\`](../history-loading.json).

## Running the check

The check is the repository's own, added to \`main\` after this branch was cut. From a checkout of \`main\` that holds \`apps/posterloft\`:

\`\`\`sh
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/posterloft --html apps/posterloft/evidence/data/real-data-report.html > apps/posterloft/evidence/data/real-data-report.md
\`\`\`
`;
}

// ---------------------------------------------------------------- write or compare
const compact = v => JSON.stringify(v);
function viewText(rows) {
  const parts = KINDS.map(k => `"${k.kind}": [\n${rows[k.kind].map(compact).join(',\n')}\n]`);
  return `{\n"schema": "posterloft.data-evidence.records.v1",\n"what": ${compact('Every record of data/evaluation/ once, by record kind, in the arrays of schemas/seed.schema.json. '
    + 'Written by dev/build-data-evidence.cjs. A record_id is put in front of records that have no ID of their own or one that repeats from account to account.')},\n${parts.join(',\n')}\n}\n`;
}
function labelsText(out) {
  return `{\n${Object.entries(out).map(([id, l]) => `${compact(id)}: ${compact(l)}`).join(',\n')}\n}\n`;
}

// The four files as text, by name, with the counts the summary line reports.
function build() {
  const rows = view();
  const {out, anchored} = labels(rows);
  return {
    files: {
      'evaluation-records.json': viewText(rows),
      'labels.json': labelsText(out),
      'real-data.json': JSON.stringify(manifest(rows), null, 2) + '\n',
      'record-kinds.md': recordKinds(rows, anchored),
    },
    out, anchored,
  };
}

function main() {
  const check = process.argv.includes('--check');
  const {files, out, anchored} = build();
  const changed = [];
  for (const [name, text] of Object.entries(files)) {
    const file = path.join(OUT, name);
    const now = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
    if (now === text) continue;
    changed.push(name);
    if (!check) { fs.mkdirSync(OUT, {recursive: true}); fs.writeFileSync(file, text); }
  }
  const total = Object.keys(out).length;
  const summary = `${total} records in ${KINDS.length} kinds (${KINDS.filter(k => k.public).length} public), all labelled synthetic; ${anchored.size} carry a fact of the reference program`;
  if (check && changed.length) { console.error(`differs from a fresh build: ${changed.join(', ')}`); process.exit(1); }
  console.log(check ? `checked 4 files: ${summary}` : `${changed.length ? 'wrote ' + changed.join(', ') : 'nothing to write'}: ${summary}`);
}
if (require.main === module) main();
module.exports = {build, view, labels, KINDS, VIEW, OUT, ANCHORED_EDITION, LOCAL};
