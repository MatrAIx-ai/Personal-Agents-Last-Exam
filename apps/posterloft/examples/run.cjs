'use strict';
// A runnable walk through one conference week with fresh synthetic data: the attendee takes over a
// co-authored poster, uploads its e-poster, exports the agenda, and a program revision moves things.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {fixture} = require('../tests/harness.cjs');

const f = fixture();
const E = 'lemma-2026';
const t = name => 'posterloft.' + name;

// 1. The hub lists a co-authored poster with someone else as presenter and no e-poster.
const before = f.call(t('author.papers'), {edition_id: E}).papers.find(p => p.number === '1417');
assert.deepEqual([before.role, before.presenter.name, before.files.required_missing], ['author', 'Alex Rivera', 1]);

// 2. An author names the presenter and uploads the file. The hub keeps the digest, not the bytes.
const taken = f.call(t('presenter.set'), {paper_id: 'paper-1417', person_id: 'person-maya', note: 'Co-author presenting.'});
const text = '%PDF-1.4\n% e-poster for paper 1417 (example)\n%%EOF\n';
const file = {filename: 'lemma2026-1417-eposter.pdf', mime_type: 'application/pdf', base64: Buffer.from(text).toString('base64'),
  sha256: crypto.createHash('sha256').update(text).digest('hex')};
const uploaded = f.call(t('deliverables.upload'), {paper_id: 'paper-1417', kind: 'eposter', file});

// 3. The agenda exports one calendar text per entry.
const first = f.call(t('agenda.export_ics'), {edition_id: E, grouping: 'session'}).calendars;
const mine = first.find(c => c.key === 'own:pres-1417-poster');
assert.deepEqual([mine.sequence, mine.start], [0, '2026-03-11T10:00:00Z']);

// 4. The conference publishes revision 3. The same UID comes back with a higher SEQUENCE and the new time.
f.event(require('./scenario.json'));
const second = f.call(t('agenda.export_ics'), {edition_id: E, grouping: 'session', since_revision: 2}).calendars;
const moved = second.find(c => c.key === 'own:pres-1482-poster');
assert.deepEqual([moved.sequence, moved.changed, moved.start], [1, true, '2026-03-11T15:30:00Z']);
assert.notDeepEqual(f.data, require('../fixtures/minimal.json'));

console.log(JSON.stringify({app: 'posterloft', presenter_change: taken, upload: uploaded,
  exported: first.map(c => ({key: c.key, start: c.start, summary: c.summary})),
  after_revision_3: second.filter(c => c.changed).map(c => ({key: c.key, sequence: c.sequence, status: c.status, start: c.start})),
  agenda_changes: f.call(t('agenda.get'), {edition_id: E}).changes.map(c => ({kind: c.kind, number: c.number, revision: c.changed_in_revision})),
  notices: f.data.notices.slice(-2).map(n => n.kind)}, null, 2));
