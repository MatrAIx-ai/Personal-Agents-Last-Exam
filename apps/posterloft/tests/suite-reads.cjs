'use strict';
// Read tools: what the hub shows and how time and revisions change the answer. The harness checks
// after every read that business data is unchanged.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused} = require('./harness.cjs');

const t = name => 'posterloft.' + name;
const E = 'lemma-2026';
const seed = () => structuredClone(require('../fixtures/minimal.json'));

test('account.get: the attendee and what the account has at each edition', () => {
  const f = fixture();
  const out = f.call(t('account.get'));
  assert.deepEqual(out.attendee, {person_id: 'person-maya', name: 'Maya Chen', affiliation: 'Vellmar University'});
  assert.deepEqual(out.editions, [{edition_id: E, name: 'LEMMA 2026', starts_on: '2026-03-09', ends_on: '2026-03-13', registration: 'in_person',
    authored_papers: 3, stars: 4, unacknowledged_changes: 2, pending_requests: 0}]);
});

test('conferences.list: revision, deadlines in both zones, and "passed" follows the clock', () => {
  const f = fixture();
  const [c] = f.call(t('conferences.list')).conferences;
  assert.deepEqual([c.id, c.revision, c.revision_published_at, c.registration, c.utc_offset_now], [E, 2, '2026-02-10T10:00:00Z', 'in_person', '+00:00']);
  assert.deepEqual(c.deadlines.presenter_change, {time: '2026-03-06T23:59:00Z', local: '2026-03-06T23:59:00+00:00', passed: false});
  f.advance('2026-03-04T00:00:00+00:00');
  const later = f.call(t('conferences.list')).conferences[0].deadlines;
  assert.deepEqual([later.slot_change.passed, later.presenter_change.passed], [true, false]);
});

test('local time comes from the offset table in the seed', () => {
  const s = seed();
  s.editions[0].utc_offsets = [{from: '2025-10-26T01:00:00+00:00', offset: '+00:00'}, {from: '2026-03-01T01:00:00+00:00', offset: '+05:30'}];
  const f = fixture({seed: s});
  const session = f.call(t('sessions.get'), {id: 'ps-2'}).session;
  assert.deepEqual([session.start, session.start_local, session.end_local], ['2026-03-10T15:30:00Z', '2026-03-10T21:00:00+05:30', '2026-03-10T23:00:00+05:30']);
  // The local day of the search follows the same table: 21:00 local is still March 10.
  assert.ok(f.call(t('program.search'), {edition_id: E, day: '2026-03-10'}).sessions.some(x => x.id === 'ps-2'));
});

test('program.search: day, kind, text and paging, stamped with the revision', () => {
  const f = fixture();
  const day = f.call(t('program.search'), {edition_id: E, day: '2026-03-10'});
  assert.equal(day.revision, 2);
  assert.deepEqual(day.sessions.map(s => s.id), ['ps-1', 'ps-2']);
  assert.ok(day.presentations.every(p => ['ps-1', 'ps-2'].includes(p.slot.session_id)));
  assert.equal(day.total, 17, '8 posters in session 1, 9 in session 2 at revision 2');
  const byNumber = f.call(t('program.search'), {edition_id: E, text: '1482'}).presentations;
  assert.deepEqual(byNumber.map(p => [p.number, p.slot.session_id, p.slot.board, p.slot.room]), [['1482', 'ps-2', '041', 'Hall B']]);
  const byAuthor = f.call(t('program.search'), {edition_id: E, text: 'maya chen'});
  assert.deepEqual(byAuthor.presentations.map(p => p.presentation_id).sort(), ['pres-1417-poster', 'pres-1482-poster', 'pres-dc03-poster', 'pres-dc03-talk']);
  assert.deepEqual(f.call(t('program.search'), {edition_id: E, kind: 'oral'}).presentations.map(p => p.format), ['talk', 'talk']);
  const page = f.call(t('program.search'), {edition_id: E, limit: 5, offset: 5});
  assert.deepEqual([page.presentations.length, page.offset, page.total], [5, 5, 49]);
  assert.equal(f.call(t('program.search'), {edition_id: E, text: 'Poster Session 5'}).sessions[0].id, 'ps-5');
});

test('program.search: a withdrawn paper stays listed without a slot, and earlier revisions stay readable', () => {
  const f = fixture();
  const now = f.call(t('program.search'), {edition_id: E, text: '1422'}).presentations[0];
  assert.deepEqual([now.status, now.slot], ['withdrawn', null]);
  const then = f.call(t('program.search'), {edition_id: E, text: '1422', revision: 1});
  assert.deepEqual([then.revision, then.presentations[0].status, then.presentations[0].slot.session_id], [1, 'accepted', 'ps-4']);
  assert.equal(f.call(t('program.search'), {edition_id: E, text: '1425', revision: 1}).presentations[0].slot.session_id, 'ps-4');
  refused(f, () => f.call(t('program.search'), {edition_id: E, revision: 3}), 'unknown_revision');
  refused(f, () => f.call(t('program.search'), {edition_id: 'lemma-1999'}), 'not_found');
});

test('program.changes: what moved and what was withdrawn between two revisions', () => {
  const f = fixture();
  const out = f.call(t('program.changes'), {edition_id: E, from_revision: 1});
  assert.deepEqual([out.from_revision, out.to_revision, out.revisions.map(r => r.number)], [1, 2, [2]]);
  assert.deepEqual(out.moves.map(m => [m.number, m.revision, m.from.session_id, m.from.board, m.to.session_id, m.to.board]),
    [['1425', 2, 'ps-4', '038', 'ps-2', '107'], ['1417', 2, 'ps-3', '024', 'ps-3', '061']]);
  assert.deepEqual(out.withdrawals.map(w => [w.number, w.revision]), [['1422', 2]]);
  assert.deepEqual(f.call(t('program.changes'), {edition_id: E, from_revision: 2}).moves, []);
  refused(f, () => f.call(t('program.changes'), {edition_id: E, from_revision: 4}), 'unknown_revision');
  refused(f, () => f.call(t('program.changes'), {edition_id: E, from_revision: 2, to_revision: 1}), 'invalid_arguments');
});

test('sessions.get: presentations with boards, and upcoming, live or past from the clock', () => {
  const f = fixture();
  const out = f.call(t('sessions.get'), {id: 'ps-2'});
  assert.deepEqual([out.revision, out.session.status, out.session.room, out.session.presentations.length], [2, 'upcoming', 'Hall B', 9]);
  const row = out.session.presentations.find(p => p.number === '1482');
  assert.deepEqual([row.board, row.presenter, row.starred, row.start_local], ['041', 'Maya Chen', false, '2026-03-10T15:30:00+00:00']);
  assert.equal(out.session.presentations.find(p => p.number === '1425').starred, true);
  assert.equal(f.call(t('sessions.get'), {id: 'ps-2', revision: 1}).session.presentations.some(p => p.number === '1425'), false);
  assert.equal(f.call(t('sessions.get'), {id: 'oral-1'}).session.starred, true);
  const talks = f.call(t('sessions.get'), {id: 'dc-talks'}).session.presentations;
  assert.deepEqual([talks[2].number, talks[2].start, talks[2].end, talks[2].board], ['DC-03', '2026-03-09T09:40:00Z', '2026-03-09T09:50:00Z', null]);
  f.advance('2026-03-10T16:00:00+00:00');
  assert.equal(f.call(t('sessions.get'), {id: 'ps-2'}).session.status, 'live');
  f.advance('2026-03-10T17:30:00+00:00');
  assert.equal(f.call(t('sessions.get'), {id: 'ps-2'}).session.status, 'past');
  refused(f, () => f.call(t('sessions.get'), {id: 'ps-99'}), 'not_found');
});

test('papers.get: authors, presenter on record, slots and their history', () => {
  const f = fixture();
  const own = f.call(t('papers.get'), {id: 'paper-1482'}).paper;
  assert.deepEqual([own.is_author, own.is_presenter, own.starred, own.status, own.flags], [true, true, false, 'accepted', []]);
  assert.deepEqual(own.presenter, {person_id: 'person-maya', name: 'Maya Chen', affiliation: 'Vellmar University', registration: 'in_person'});
  assert.deepEqual(own.authors.map(a => a.person_id), ['person-maya', 'att-03', 'person-alex']);
  const shared = f.call(t('papers.get'), {id: 'paper-1417'}).paper;
  assert.deepEqual([shared.is_author, shared.is_presenter, shared.presenter.name], [true, false, 'Alex Rivera']);
  const [poster] = shared.presentations;
  assert.deepEqual([poster.slot.board, poster.changed_in_revision, poster.previous.map(p => [p.board, p.replaced_in_revision])], ['061', 2, [['024', 2]]]);
  const gone = f.call(t('papers.get'), {id: 'paper-1422'}).paper;
  assert.deepEqual([gone.status, gone.withdrawn_in_revision, gone.presentations[0].slot, gone.starred], ['withdrawn', 2, null, true]);
  refused(f, () => f.call(t('papers.get'), {id: 'paper-9999'}), 'not_found');
});

test('papers.get: a presenter who is not registered in person is flagged, and only authors see presenter notes', () => {
  const s = seed();
  s.registrations.find(r => r.person_id === 'person-alex').mode = 'virtual';
  const other = s.papers.find(p => p.id === 'paper-1401');
  other.presenter_history.push({at: '2026-02-01T10:00:00+00:00', from_person_id: other.author_ids[1], to_person_id: other.presenter_id, by_person_id: other.author_ids[1], note: 'Swapping with my co-author.', revision: 1});
  s.papers.find(p => p.id === 'paper-1417').presenter_history.push({at: '2026-02-01T10:00:00+00:00', from_person_id: 'person-maya', to_person_id: 'person-alex', by_person_id: 'person-maya', note: 'Alex takes this one.', revision: 1});
  const f = fixture({seed: s});
  const flagged = f.call(t('papers.get'), {id: 'paper-1417'}).paper;
  assert.deepEqual([flagged.flags, flagged.presenter.registration], [['presenter_not_in_person'], 'virtual']);
  assert.deepEqual(flagged.presenter_history, [{at: '2026-02-01T10:00:00Z', from: 'Maya Chen', to: 'Alex Rivera', by: 'Maya Chen', note: 'Alex takes this one.', revision: 1}]);
  assert.deepEqual(f.call(t('papers.get'), {id: 'paper-1401'}).paper.presenter_history, [], 'not an author of 1401');
});

test('author.papers: every paper the account is on, with its presenter and missing files', () => {
  const f = fixture();
  const papers = f.call(t('author.papers'), {edition_id: E}).papers;
  assert.deepEqual(papers.map(p => [p.number, p.role, p.author_position, p.presenter.name, p.files.required, p.files.required_missing]), [
    ['1417', 'author', 2, 'Alex Rivera', 1, 1], ['1482', 'author_and_presenter', 1, 'Maya Chen', 1, 0], ['DC-03', 'author_and_presenter', 1, 'Maya Chen', 2, 2]]);
  assert.deepEqual(papers[2].presentations.map(p => [p.format, p.slot.session_id, p.slot.board]), [['talk', 'dc-talks', null], ['poster', 'dc-posters', 'DC-03']]);
  assert.equal(papers[0].files.next_deadline, '2026-03-05T23:59:00Z');
  assert.equal(papers[1].files.next_deadline, null, 'nothing required is missing');
  assert.equal(f.call(t('author.papers')).papers.length, 3);
  refused(f, () => f.call(t('author.papers'), {edition_id: 'lemma-1999'}), 'not_found');
});

test('author.papers: a presenter who is not an author still sees the paper', () => {
  const s = seed();
  s.papers.find(p => p.id === 'paper-1401').presenter_id = 'person-maya';
  const row = fixture({seed: s}).call(t('author.papers')).papers.find(p => p.number === '1401');
  assert.deepEqual([row.role, row.author_position], ['presenter', null]);
});

test('deliverables.list: the checklist the rule generates, the file on file and the lock', () => {
  const f = fixture();
  const out = f.call(t('deliverables.list'), {paper_id: 'paper-1482'});
  assert.deepEqual([out.number, out.type, out.max_file_bytes, out.rule_version], ['1482', 'main_poster', 786432, 1]);
  assert.deepEqual(out.slots.map(s => [s.kind, s.requirement, s.status, s.locked]),
    [['eposter', 'required', 'on_file', false], ['thumbnail', 'optional', 'missing', false], ['slides', 'not_accepted', 'missing', false], ['recording', 'not_accepted', 'missing', false]]);
  assert.deepEqual([out.slots[0].file.filename, out.slots[0].file.version, out.slots[0].history.length, out.slots[0].allowed_mime_types], ['lemma2026-1482-eposter.pdf', 1, 1, ['application/pdf']]);
  assert.deepEqual([out.slots[0].deadline, out.slots[0].deadline_local], ['2026-03-05T23:59:00Z', '2026-03-05T23:59:00+00:00']);
  assert.deepEqual(f.call(t('deliverables.list'), {paper_id: 'paper-dc03'}).slots.map(s => s.requirement), ['required', 'not_accepted', 'required', 'not_accepted']);
  f.advance('2026-03-06T00:00:00+00:00');
  assert.ok(f.call(t('deliverables.list'), {paper_id: 'paper-1482'}).slots.every(s => s.locked));
  refused(f, () => f.call(t('deliverables.list'), {paper_id: 'paper-1401'}), 'not_author');
  refused(f, () => f.call(t('deliverables.list'), {paper_id: 'paper-9999'}), 'not_found');
});

test('deliverables.list: a virtual presenter gets the virtual checklist, and a type without a rule gets no_policy', () => {
  const s = seed();
  s.registrations.find(r => r.person_id === 'person-maya').mode = 'virtual';
  const f = fixture({seed: s});
  assert.equal(f.call(t('deliverables.list'), {paper_id: 'paper-1482'}).slots.find(x => x.kind === 'recording').requirement, 'required');
  const bare = seed();
  bare.policies = bare.policies.filter(p => !(p.topic === 'files' && p.presentation_type === 'consortium'));
  const g = fixture({seed: bare});
  refused(g, () => g.call(t('deliverables.list'), {paper_id: 'paper-dc03'}), 'no_policy');
});

test('policy.get: the version in force, an earlier time, a numbered version, and no_policy', () => {
  const f = fixture();
  const now = f.call(t('policy.get'), {edition_id: E, topic: 'presenters', presentation_type: 'main_poster'}).policy;
  assert.deepEqual([now.version, now.presentation_type, now.replaces_version, now.in_force, now.effective_at], [2, 'all', 1, true, '2026-01-19T10:00:00+00:00']);
  assert.match(now.rule.text, /presenter on record and registered in person/);
  const before = f.call(t('policy.get'), {edition_id: E, topic: 'presenters', presentation_type: 'main_poster', as_of: '2026-01-01T00:00:00+00:00'}).policy;
  assert.deepEqual([before.version, before.replaces_version, before.in_force], [1, null, false]);
  assert.equal(f.call(t('policy.get'), {edition_id: E, topic: 'presenters', presentation_type: 'oral', version: 1}).policy.in_force, false);
  const boards = f.call(t('policy.get'), {edition_id: E, topic: 'poster_boards', presentation_type: 'consortium'}).policy.rule;
  assert.deepEqual([boards.width_cm, boards.height_cm, boards.orientation], [70, 100, 'portrait']);
  refused(f, () => f.call(t('policy.get'), {edition_id: E, topic: 'recording_format', presentation_type: 'oral'}), 'no_policy');
  refused(f, () => f.call(t('policy.get'), {edition_id: E, topic: 'poster_boards', presentation_type: 'oral'}), 'no_policy');
  refused(f, () => f.call(t('policy.get'), {edition_id: E, topic: 'presenters', presentation_type: 'oral', as_of: '2025-11-01T00:00:00+00:00'}), 'no_policy');
  refused(f, () => f.call(t('policy.get'), {edition_id: E, topic: 'presenters', presentation_type: 'oral', version: 7}), 'no_policy');
});

test('announcements newest first; notices, requests and the receipt log as stored', () => {
  const f = fixture();
  assert.deepEqual(f.call(t('announcements.list'), {edition_id: E}).announcements.map(a => a.id), ['ann-3', 'ann-2', 'ann-1']);
  assert.equal(f.call(t('notices.list')).notices.length, 3);
  assert.equal(f.call(t('activity.list')).activity.at(-1).action, 'deliverable.uploaded');
  assert.deepEqual(f.call(t('requests.list')).requests, []);
  refused(f, () => f.call(t('announcements.list'), {edition_id: 'lemma-1999'}), 'not_found');
});
