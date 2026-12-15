'use strict';
// Author files: uploading into a paper's checklist, replacing, withdrawing, and every refusal.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {fixture, refused} = require('./harness.cjs');

const t = name => 'posterloft.' + name;
const seed = () => structuredClone(require('../fixtures/minimal.json'));
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const file = (filename, mime_type, bytes) => ({filename, mime_type, base64: Buffer.from(bytes).toString('base64'), sha256: sha(Buffer.from(bytes))});
const pdf = (label, pad = 0) => file(`${label}.pdf`, 'application/pdf', `%PDF-1.4\n% ${label}\n${'x'.repeat(pad)}\n%%EOF\n`);
const PNG = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]), Buffer.from('IHDR'), Buffer.alloc(17)]);
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypmp42'), Buffer.alloc(12)]);
const upload = (f, paper_id, kind, value) => f.call(t('deliverables.upload'), {paper_id, kind, file: value});
const slot = (f, paper_id, kind) => f.call(t('deliverables.list'), {paper_id}).slots.find(s => s.kind === kind);
const original = () => structuredClone(require('../fixtures/minimal.json').deliverables[0].versions[0]);

test('upload: the slot is on file with name, type, size and digest, and a receipt', () => {
  const f = fixture();
  const slides = pdf('dc03-slides');
  const out = upload(f, 'paper-dc03', 'slides', slides);
  assert.deepEqual([out.kind, out.file_version, out.sha256, out.size_bytes, out.replaced], ['slides', 1, slides.sha256, Buffer.from(slides.base64, 'base64').length, false]);
  assert.equal(f.data.activity.at(-1).id, out.receipt_id);
  const row = slot(f, 'paper-dc03', 'slides');
  assert.deepEqual([row.status, row.file.filename, row.file.sha256, row.file.version, row.file.uploaded_at], ['on_file', 'dc03-slides.pdf', slides.sha256, 1, '2026-02-20T09:00:00Z']);
  const stored = f.data.deliverables.find(d => d.id === out.id);
  assert.deepEqual(Object.keys(stored.versions[0]).sort(), ['filename', 'mime_type', 'n', 'sha256', 'size_bytes', 'uploaded_at', 'withdrawn_at'], 'no bytes are kept');
  assert.equal(f.call(t('author.papers')).papers.find(p => p.number === 'DC-03').files.required_missing, 1);
});

test('upload: the file object is taken as another App returns it, media included, and a co-author may upload', () => {
  const f = fixture();
  const eposter = {...pdf('1417-eposter'), media: {document: {page_count: 1}}};
  assert.equal(upload(f, 'paper-1417', 'eposter', eposter).file_version, 1);
  assert.equal(upload(f, 'paper-1482', 'thumbnail', file('thumb.png', 'image/png', PNG)).kind, 'thumbnail');
  const s = seed();
  s.papers.find(p => p.id === 'paper-1401').presenter_id = 'person-maya';
  const g = fixture({seed: s});
  assert.equal(upload(g, 'paper-1401', 'eposter', pdf('1401')).file_version, 1, 'the presenter on record may upload without being an author');
});

test('upload again replaces the file and keeps the earlier version in the slot history', () => {
  const f = fixture();
  const next = pdf('1482-eposter-v2');
  const out = upload(f, 'paper-1482', 'eposter', next);
  assert.deepEqual([out.file_version, out.replaced], [2, true]);
  const row = slot(f, 'paper-1482', 'eposter');
  assert.deepEqual([row.file.version, row.file.sha256, row.history.length], [2, next.sha256, 2]);
  assert.deepEqual(row.history[0], original());
});

test('upload refusals name their reason and write nothing', () => {
  const f = fixture();
  const good = pdf('fresh');
  refused(f, () => upload(f, 'paper-1401', 'eposter', good), 'not_author');
  refused(f, () => upload(f, 'paper-9999', 'eposter', good), 'not_found');
  refused(f, () => upload(f, 'paper-1482', 'recording', file('talk.mp4', 'video/mp4', MP4)), 'not_accepted_for_type');
  refused(f, () => upload(f, 'paper-1482', 'eposter', {...good, sha256: sha('other bytes')}), 'invalid_file');
  refused(f, () => upload(f, 'paper-1482', 'eposter', file('poster.pdf', 'application/pdf', PNG)), 'invalid_file');
  refused(f, () => upload(f, 'paper-1482', 'eposter', file('poster.png', 'image/png', PNG)), 'invalid_file');
  refused(f, () => upload(f, 'paper-1482', 'eposter', {...good, base64: good.base64.slice(0, -4) + '!!!!'}), 'invalid_file');
  const fixtureFile = file('lemma2026-1482-eposter.pdf', 'application/pdf', '%PDF-1.4\n% LEMMA 2026 e-poster 1482, fixture file\n%%EOF\n');
  refused(f, () => upload(f, 'paper-1482', 'eposter', fixtureFile), 'duplicate_file');
  refused(f, () => upload(f, 'paper-1482', 'eposter', pdf('big', 786432)), 'too_large');
  assert.equal(slot(f, 'paper-1482', 'recording').status, 'missing');
});

test('a slot locks at its deadline: nothing can be added, replaced or withdrawn, and the file on file stays', () => {
  const f = fixture();
  f.advance('2026-03-05T23:59:00+00:00');
  assert.equal(upload(f, 'paper-1482', 'eposter', pdf('last-minute')).file_version, 2, 'the deadline itself is still open');
  f.advance('2026-03-06T00:00:00+00:00');
  refused(f, () => upload(f, 'paper-1482', 'eposter', pdf('too-late')), 'past_deadline');
  refused(f, () => upload(f, 'paper-dc03', 'slides', pdf('too-late')), 'past_deadline');
  refused(f, () => f.call(t('deliverables.withdraw'), {paper_id: 'paper-1482', kind: 'eposter'}), 'past_deadline');
  assert.deepEqual([slot(f, 'paper-1482', 'eposter').status, slot(f, 'paper-1482', 'eposter').locked], ['on_file', true]);
});

test('a withdrawn paper takes no files, and a paper type without a rule has no checklist', () => {
  const s = seed();
  s.papers.find(p => p.id === 'paper-1422').author_ids.push('person-maya');
  s.policies = s.policies.filter(p => !(p.topic === 'files' && p.presentation_type === 'consortium'));
  const f = fixture({seed: s});
  refused(f, () => upload(f, 'paper-1422', 'eposter', pdf('gone')), 'paper_withdrawn');
  refused(f, () => upload(f, 'paper-dc03', 'slides', pdf('slides')), 'no_policy');
});

test('withdraw returns the slot to missing and keeps the withdrawal in its history', () => {
  const f = fixture();
  const out = f.call(t('deliverables.withdraw'), {paper_id: 'paper-1482', kind: 'eposter'});
  assert.deepEqual([out.id, out.kind], ['file-1', 'eposter']);
  const row = slot(f, 'paper-1482', 'eposter');
  assert.deepEqual([row.status, row.file, row.history.length, row.history[0].withdrawn_at], ['missing', null, 1, '2026-02-20T09:00:00+00:00']);
  refused(f, () => f.call(t('deliverables.withdraw'), {paper_id: 'paper-1482', kind: 'eposter'}), 'nothing_on_file');
  refused(f, () => f.call(t('deliverables.withdraw'), {paper_id: 'paper-1401', kind: 'eposter'}), 'not_author');
  const again = upload(f, 'paper-1482', 'eposter', file('lemma2026-1482-eposter.pdf', 'application/pdf', '%PDF-1.4\n% LEMMA 2026 e-poster 1482, fixture file\n%%EOF\n'));
  assert.deepEqual([again.file_version, again.replaced], [2, false], 'the same file may come back once the slot is empty');
});

test('a slot keeps at most 20 versions', () => {
  const f = fixture();
  for (let n = 2; n <= 20; n += 1) assert.equal(upload(f, 'paper-1482', 'eposter', pdf('version-' + n)).file_version, n);
  refused(f, () => upload(f, 'paper-1482', 'eposter', pdf('version-21')), 'too_many_versions');
});

test('a full receipt log refuses the next write', () => {
  const s = seed();
  while (s.activity.length < 5000) s.activity.push({id: `act-${s.activity.length + 1}`, at: '2026-02-12T20:40:00+00:00', actor: 'attendee', action: 'filler', ref_type: 'edition', ref_id: 'lemma-2026', summary: 'Filler.'});
  const f = fixture({seed: s});
  refused(f, () => upload(f, 'paper-dc03', 'slides', pdf('slides')), 'log_full');
});
