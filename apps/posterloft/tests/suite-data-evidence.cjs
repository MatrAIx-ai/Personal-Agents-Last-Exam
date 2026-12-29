'use strict';
// The data evidence under evidence/data/, which the repository's real-data check reads
// (skills/env/skills/env-real-data): a view of the evaluation records, one label per record and a
// manifest. dev/build-data-evidence.cjs writes them from the delivered data. These tests keep them
// in step with that data and with what the package says about its sources:
//   - the committed files are a fresh build;
//   - the view holds every record of the five account seeds, each once and unchanged;
//   - every record has one label, every label says synthetic, and the records that carry a fact
//     of the reference program are the ones the anchor accounts for;
//   - every source the manifest names is declared in contribution/dataset.json, which still
//     describes the smoke fixture.
// The check itself is the repository's and is not run here; its output is committed next to the
// manifest as real-data-report.md.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const B = require('../dev/build-data-evidence.cjs');
const S = require('../dev/evaluation-seed.cjs');
const G = require('../dev/generate-evaluation.cjs');

const pkg = path.resolve(__dirname, '..');
const json = rel => JSON.parse(fs.readFileSync(path.join(pkg, rel), 'utf8'));
const VIEW = json(B.VIEW), LABELS = json('evidence/data/labels.json'), MANIFEST = json('evidence/data/real-data.json');
const KINDS = B.KINDS.map(k => k.kind);
const idOf = Object.fromEntries(MANIFEST.kinds.map(k => [k.kind, k.id_field]));
const stored = row => { const {record_id, ...rest} = row; return JSON.stringify(rest); };

test('data evidence: the committed view, labels, manifest and table are a fresh build from the delivered data', () => {
  const {files} = B.build();
  assert.deepEqual(Object.keys(files), ['evaluation-records.json', 'labels.json', 'real-data.json', 'record-kinds.md']);
  for (const [name, text] of Object.entries(files)) assert.ok(fs.readFileSync(path.join(B.OUT, name), 'utf8') === text, `${name} differs from a fresh build`);
});

test('data evidence: the manifest classifies every array of the seed schema, and the view has that layout', () => {
  const schema = require('../schemas/seed.schema.json');
  const arrays = Object.keys(schema.properties).filter(key => schema.properties[key].type === 'array');
  assert.deepEqual(MANIFEST.kinds.map(k => k.kind), arrays);
  assert.deepEqual(MANIFEST.kinds.map(k => k.path), arrays);
  assert.deepEqual(Object.keys(VIEW), ['schema', 'what', ...arrays]);
  assert.deepEqual(MANIFEST.seed_files, [B.VIEW]);
  // Public: what the conference publishes about its program. Private: registrations and everything an account holds.
  assert.deepEqual(MANIFEST.kinds.filter(k => k.public).map(k => k.kind), S.CONFERENCE_KEYS.filter(k => k !== 'registrations'));
  assert.deepEqual(MANIFEST.kinds.filter(k => !k.public).map(k => k.kind), ['registrations', ...S.ACCOUNT_KEYS]);
  for (const k of MANIFEST.kinds.filter(k => !k.public)) assert.ok(k.reason.length > 10, k.kind);
});

test('data evidence: the view holds every record of the five account seeds, each once and unchanged', () => {
  const inView = Object.fromEntries(KINDS.map(kind => [kind, new Set(VIEW[kind].map(stored))]));
  for (const kind of KINDS) assert.equal(inView[kind].size, VIEW[kind].length, `${kind}: a record is in the view twice`);
  const fromSeeds = Object.fromEntries(KINDS.map(kind => [kind, new Set()]));
  let total = 0;
  for (const name of S.names()) {
    const seed = S.seedOf(name);
    for (const kind of KINDS) {
      for (const row of seed[kind]) {
        const text = JSON.stringify(row);
        assert.ok(inView[kind].has(text), `${name}: a record of ${kind} is not in the view`);
        // What an account holds is its own; a conference record is the same record in every seed that has it.
        if (S.ACCOUNT_KEYS.includes(kind)) assert.ok(!fromSeeds[kind].has(text), `${name}: ${kind} repeats a record of another account`);
        fromSeeds[kind].add(text);
        total += 1;
      }
    }
  }
  for (const kind of KINDS) assert.equal(fromSeeds[kind].size, VIEW[kind].length, `${kind}: the view holds a record no seed has`);
  const counts = Object.fromEntries(KINDS.map(kind => [kind, VIEW[kind].length]));
  assert.deepEqual(MANIFEST.records_in_view, counts);
  assert.equal(Object.values(counts).reduce((a, b) => a + b, 0), 16257);
  assert.equal(total, 34359);
  // The same counts as the coverage report, which the generator writes from the same files.
  const c = json('data/evaluation/coverage.json').records;
  assert.deepEqual([counts.editions, counts.rooms, counts.sessions, counts.people, counts.registrations, counts.papers, counts.presentations, counts.policies, counts.revisions, counts.announcements],
    [c.editions, c.rooms, c.sessions, c.people, c.registrations, c.papers, c.presentations, c.rule_versions, c.revisions, c.announcements]);
  assert.deepEqual([counts.stars, counts.deliverables, counts.requests, counts.calendar_entries, counts.notices, counts.activity],
    [c.stars, c.files, c.requests, c.calendar_entries, c.notices, c.receipts]);
});

test('data evidence: one label per record, every one synthetic, and a public record says why', () => {
  const ids = KINDS.flatMap(kind => VIEW[kind].map(row => row[idOf[kind]]));
  for (const id of ids) assert.ok(typeof id === 'string' && id.length > 0);
  assert.equal(new Set(ids).size, ids.length, 'an ID is used by two records');
  assert.deepEqual(Object.keys(LABELS), ids);
  for (const kind of KINDS) {
    const isPublic = MANIFEST.kinds.find(k => k.kind === kind).public;
    for (const row of VIEW[kind]) {
      const label = LABELS[row[idOf[kind]]];
      assert.equal(label.label, 'synthetic');
      if (isPublic) assert.ok(label.reason.length > 10, row[idOf[kind]]);
      else assert.deepEqual(Object.keys(label), ['label']);
    }
  }
  // Nothing was collected as a record: every public kind reports the one reading and zero records.
  assert.deepEqual(MANIFEST.local_collection.map(c => c.kind), MANIFEST.kinds.filter(k => k.public).map(k => k.kind));
  for (const c of MANIFEST.local_collection) {
    assert.deepEqual([c.records, c.by_source, c.dates], [0, {[B.LOCAL.source_id]: 0}, [B.LOCAL.date]], c.kind);
    assert.deepEqual([c.pages, c.raw_files, c.raw_bytes, c.raw_list_sha256], [B.LOCAL.pages, B.LOCAL.raw_files, B.LOCAL.raw_bytes, B.LOCAL.raw_list_sha256], c.kind);
  }
  assert.deepEqual([MANIFEST.leak_scan.terms, MANIFEST.leak_scan.hits], [0, 0]);
});

test('data evidence: the records that carry a fact of the reference program are the ones the anchor accounts for', () => {
  const anchor = json('data/evaluation/anchor/reference-program.json');
  const borrowed = kind => VIEW[kind].filter(row => /reference/.test(LABELS[row[idOf[kind]]].reason || ''));
  assert.deepEqual(borrowed('editions').map(e => e.id), [B.ANCHORED_EDITION]);
  // One session for every session the transcribed grid holds at once, block by block.
  const sessions = borrowed('sessions');
  assert.ok(sessions.every(s => s.edition_id === B.ANCHORED_EDITION && ['poster', 'oral'].includes(s.kind)));
  assert.equal(sessions.length, anchor.blocks.reduce((sum, block) => sum + block.sessions_at_once, 0));
  assert.equal(sessions.length, VIEW.sessions.filter(s => s.edition_id === B.ANCHORED_EDITION && ['poster', 'oral'].includes(s.kind)).length);
  // The first version of the board and file rules, which hold the poster sizes and the upload standings.
  const policies = borrowed('policies');
  assert.ok(policies.length > 0 && policies.every(p => p.edition_id === B.ANCHORED_EDITION && p.version === 1 && ['poster_boards', 'files'].includes(p.topic)));
  for (const kind of KINDS.filter(k => !['editions', 'sessions', 'policies'].includes(k))) assert.equal(borrowed(kind).length, 0, kind);
  // The page count is the anchor's own list of pages, read on the day the manifest gives.
  assert.equal(B.LOCAL.pages, anchor.sources.length);
  for (const source of anchor.sources) assert.equal(source.retrieved_at.slice(0, 10), B.LOCAL.date, source.id);
});

test('data evidence: every source the manifest names is declared in contribution/dataset.json, which still describes the fixture', () => {
  const declared = require('../contribution/dataset.json'), evaluation = json('data/evaluation/dataset.json');
  assert.deepEqual(declared.sources.map(s => s.source_id), ['authored', ...evaluation.sources.map(s => s.source_id)]);
  assert.deepEqual(declared.sources.slice(1), evaluation.sources);
  assert.deepEqual(declared.record_source_ids, ['authored']);
  assert.equal(declared.expected_counts.records, 48);
  const source = declared.sources.find(s => s.source_id === B.LOCAL.source_id);
  assert.equal(source.kind, 'collected');
  assert.equal(source.collection.collected_at.slice(0, 10), B.LOCAL.date);
  assert.ok(MANIFEST.product_domains.every(domain => source.uri.includes(domain)));
});

test('data evidence: no file digest in the view reads as a phone number to the repository\'s leak scan', () => {
  const digests = VIEW.deliverables.flatMap(d => d.versions.map(v => v.sha256));
  assert.equal(digests.length, json('data/evaluation/coverage.json').records.file_versions);
  for (const digest of digests) {
    assert.match(digest, /^[0-9a-f]{64}$/);
    assert.ok(!G.PHONE_LIKE.test(digest), digest);
  }
});
