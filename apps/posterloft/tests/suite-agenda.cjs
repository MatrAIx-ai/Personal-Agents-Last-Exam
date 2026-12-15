'use strict';
// The personal agenda: stars, what a revision does to them, acknowledging, and the calendar export.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused} = require('./harness.cjs');

const t = name => 'posterloft.' + name;
const E = 'lemma-2026';
const seed = () => structuredClone(require('../fixtures/minimal.json'));
const star = (f, id, type = 'paper') => f.call(t('agenda.star'), {target_type: type, target_id: id});
const unstar = (f, id, type = 'paper') => f.call(t('agenda.unstar'), {target_type: type, target_id: id});
const exported = (f, grouping = 'session', extra = {}) => f.call(t('agenda.export_ics'), {edition_id: E, grouping, ...extra}).calendars;
const byKey = (list, key) => list.find(c => c.key === key);
// Unfolds an iCalendar text into {NAME: value}.
const fields = text => Object.fromEntries(text.replace(/\r\n /g, '').split('\r\n').filter(Boolean).map(line => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1)]));

// A seed with one very large poster session, for the bounds.
function crowded(count) {
  const s = seed();
  s.sessions.push({id: 'ps-big', edition_id: E, kind: 'poster', title: 'Poster Session 9', room_id: 'hall-b', start: '2026-03-13T10:00:00+00:00', end: '2026-03-13T12:00:00+00:00',
    boards: [{prefix: '', first: 1, last: 900, width: 3}]});
  for (let i = 1; i <= count; i += 1) {
    const id = `paper-9${String(i).padStart(3, '0')}`;
    s.papers.push({id, edition_id: E, number: id.slice(6), title: `Crowd paper ${i}`, abstract: '', track: '', type: 'main_poster', author_ids: ['att-01'], presenter_id: 'att-01',
      status: 'accepted', withdrawn_in_revision: null, presenter_history: []});
    s.presentations.push({id: `pres-${id.slice(6)}-poster`, paper_id: id, format: 'poster', session_id: 'ps-big', board: String(i).padStart(3, '0'), start: null, end: null, previous_slots: []});
  }
  return s;
}

test('agenda.get: own presentations, sessions with stars, and what revision 2 moved', () => {
  const f = fixture();
  const out = f.call(t('agenda.get'), {edition_id: E});
  assert.deepEqual([out.revision, out.acknowledged_revision], [2, 1]);
  assert.deepEqual(out.entries.map(e => [e.key, e.kind, e.status, e.slot.session_id]), [
    ['own:pres-dc03-talk', 'own_presentation', 'current', 'dc-talks'],
    ['own:pres-dc03-poster', 'own_presentation', 'current', 'dc-posters'],
    ['own:pres-1482-poster', 'own_presentation', 'current', 'ps-2'],
    ['session:ps-2', 'session', 'moved', 'ps-2'],
    ['session:oral-1', 'session', 'current', 'oral-1'],
  ]);
  const session = byKey(out.entries, 'session:ps-2');
  assert.deepEqual(session.items.map(i => [i.number, i.board, i.status, i.changed_in_revision, i.previous && i.previous.session_id]),
    [['1408', '010', 'current', null, null], ['1425', '107', 'moved', 2, 'ps-4']]);
  assert.deepEqual([session.title, session.changed_in_revision, session.slot.board], ['Poster Session 2', 2, null]);
  assert.deepEqual(byKey(out.entries, 'own:pres-1482-poster').items.map(i => [i.number, i.board]), [['1482', '041']]);
  assert.deepEqual(byKey(out.entries, 'session:oral-1').items, []);
  assert.deepEqual(out.changes.map(c => [c.kind, c.own, c.number, c.changed_in_revision, c.from && c.from.board, c.to && c.to.board]),
    [['moved', false, '1425', 2, '038', '107'], ['withdrawn', false, '1422', 2, '017', null]]);
  assert.deepEqual(out.withdrawn_stars.map(w => [w.number, w.withdrawn_in_revision]), [['1422', 2]]);
  refused(f, () => f.call(t('agenda.get'), {edition_id: 'lemma-1999'}), 'not_found');
});

test('agenda.star: a starred paper joins its session entry, with a receipt', () => {
  const f = fixture();
  const out = star(f, 'paper-1410');
  assert.equal(out.id, 'paper-1410');
  assert.equal(f.data.activity.at(-1).id, out.receipt_id);
  assert.deepEqual(byKey(f.call(t('agenda.get'), {edition_id: E}).entries, 'session:ps-2').items.map(i => i.number), ['1408', '1410', '1425']);
  star(f, 'paper-1401');
  assert.ok(byKey(f.call(t('agenda.get'), {edition_id: E}).entries, 'session:ps-1'));
  assert.equal(f.data.stars.at(-1).revision, 2, 'the star remembers the revision it was made at');
});

test('agenda.star and agenda.unstar: refusals leave the agenda unchanged', () => {
  const f = fixture();
  refused(f, () => star(f, 'paper-1425'), 'already_starred');
  refused(f, () => star(f, 'oral-1', 'session'), 'already_starred');
  refused(f, () => star(f, 'paper-9999'), 'not_found');
  refused(f, () => star(f, 'paper-1425', 'session'), 'not_found');
  refused(f, () => unstar(f, 'paper-1410'), 'not_starred');
  const s = seed();
  s.stars = s.stars.filter(x => x.target_id !== 'paper-1422');
  const g = fixture({seed: s});
  refused(g, () => star(g, 'paper-1422'), 'paper_withdrawn');
});

test('agenda.unstar is the cancel path: the paper leaves, and a withdrawn star can be removed', () => {
  const f = fixture();
  unstar(f, 'paper-1425');
  assert.deepEqual(byKey(f.call(t('agenda.get'), {edition_id: E}).entries, 'session:ps-2').items.map(i => i.number), ['1408']);
  unstar(f, 'paper-1408');
  assert.equal(byKey(f.call(t('agenda.get'), {edition_id: E}).entries, 'session:ps-2'), undefined);
  unstar(f, 'paper-1422');
  assert.deepEqual(f.call(t('agenda.get'), {edition_id: E}).withdrawn_stars, []);
});

test('at most 500 stars', () => {
  const s = crowded(500);
  for (let i = 1; i <= 496; i += 1) s.stars.push({target_type: 'paper', target_id: `paper-9${String(i).padStart(3, '0')}`, starred_at: '2026-02-15T10:00:00+00:00', revision: 2});
  const f = fixture({seed: s});
  assert.equal(f.data.stars.length, 500);
  refused(f, () => star(f, 'paper-9500'), 'too_many_stars');
});

test('agenda.acknowledge: moved becomes current, the withdrawn star stays listed, and there is nothing to acknowledge twice', () => {
  const f = fixture();
  const out = f.call(t('agenda.acknowledge'), {edition_id: E});
  assert.deepEqual([out.id, out.acknowledged_revision, out.acknowledged], [E, 2, 2]);
  const agenda = f.call(t('agenda.get'), {edition_id: E});
  assert.deepEqual([agenda.acknowledged_revision, agenda.changes, agenda.entries.every(e => e.status === 'current')], [2, [], true]);
  assert.equal(agenda.withdrawn_stars.length, 1);
  assert.equal(f.call(t('account.get')).editions[0].unacknowledged_changes, 0);
  refused(f, () => f.call(t('agenda.acknowledge'), {edition_id: E}), 'nothing_to_acknowledge');
  refused(f, () => f.call(t('agenda.acknowledge'), {edition_id: 'lemma-1999'}), 'not_found');
});

test('a paper starred after it moved is not shown as moved', () => {
  const f = fixture();
  unstar(f, 'paper-1425');
  star(f, 'paper-1425');
  const item = byKey(f.call(t('agenda.get'), {edition_id: E}).entries, 'session:ps-2').items.find(i => i.number === '1425');
  assert.deepEqual([item.status, item.previous], ['current', null]);
});

test('agenda.export_ics by session: one UTC event per entry, with the papers in the title', () => {
  const f = fixture();
  const calendars = exported(f);
  assert.deepEqual(calendars.map(c => [c.key, c.sequence, c.status]), [
    ['own:pres-dc03-talk', 0, 'confirmed'], ['own:pres-dc03-poster', 0, 'confirmed'], ['own:pres-1482-poster', 0, 'confirmed'],
    ['session:ps-2', 0, 'confirmed'], ['session:oral-1', 0, 'confirmed']]);
  const session = byKey(calendars, 'session:ps-2');
  assert.deepEqual([session.summary, session.location, session.start, session.end], ['LEMMA 2026 Poster Session 2: #1408, #1425', 'Hall B', '2026-03-10T15:30:00Z', '2026-03-10T17:30:00Z']);
  assert.deepEqual(session.items, [{paper_id: 'paper-1408', number: '1408', title: f.data.papers.find(p => p.id === 'paper-1408').title, board: '010'},
    {paper_id: 'paper-1425', number: '1425', title: f.data.papers.find(p => p.id === 'paper-1425').title, board: '107'}]);
  assert.deepEqual([byKey(calendars, 'own:pres-1482-poster').summary, byKey(calendars, 'own:pres-1482-poster').location], ['LEMMA 2026: presenting #1482 (poster, board 041)', 'Hall B, board 041']);
  assert.deepEqual([byKey(calendars, 'own:pres-dc03-talk').summary, byKey(calendars, 'own:pres-dc03-talk').location], ['LEMMA 2026: presenting DC-03 (talk)', 'Tern 2']);
  assert.equal(byKey(calendars, 'session:oral-1').summary, 'LEMMA 2026 Oral Session 1: Morphology');
  const v = fields(session.text);
  assert.deepEqual([v.VERSION, v.UID, v.DTSTART, v.DTEND, v.SUMMARY, v.LOCATION, v.SEQUENCE, v.STATUS],
    ['2.0', session.uid, '20260310T153000Z', '20260310T173000Z', 'LEMMA 2026 Poster Session 2: #1408\\, #1425', 'Hall B', '0', 'CONFIRMED']);
  assert.match(v.DTSTAMP, /^\d{8}T\d{6}Z$/);
  assert.ok(session.text.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:') && session.text.endsWith('END:VEVENT\r\nEND:VCALENDAR\r\n'));
  assert.deepEqual(exported(f), calendars, 'the same state exports the same texts');
  assert.equal(new Set(calendars.map(c => c.uid)).size, calendars.length);
});

test('agenda.export_ics by paper: one event per starred paper, under UIDs of its own', () => {
  const f = fixture();
  const papers = exported(f, 'paper');
  assert.deepEqual(papers.map(c => c.key), ['own:pres-dc03-talk', 'own:pres-dc03-poster', 'own:pres-1482-poster', 'paper:pres-1408-poster', 'paper:pres-1425-poster', 'session:oral-1']);
  const one = byKey(papers, 'paper:pres-1425-poster');
  assert.deepEqual([one.location, one.items.length], ['Hall B, board 107', 1]);
  assert.match(one.summary, /^LEMMA 2026: #1425 /);
  const sessions = exported(f);
  assert.notEqual(byKey(papers, 'own:pres-1482-poster').uid, byKey(sessions, 'own:pres-1482-poster').uid);
});

test('SEQUENCE rises when an entry changes or leaves; a UID never goes back', () => {
  const f = fixture();
  const before = byKey(exported(f), 'session:ps-2');
  f.advance('2026-02-21T08:00:00+00:00');
  star(f, 'paper-1410');
  const grown = byKey(exported(f), 'session:ps-2');
  assert.deepEqual([grown.uid, grown.sequence, grown.summary], [before.uid, 1, 'LEMMA 2026 Poster Session 2: #1408, #1410, #1425']);
  assert.equal(fields(grown.text).DTSTAMP, '20260221T080000Z');
  assert.equal(byKey(exported(f), 'own:pres-1482-poster').sequence, 0, 'entries that did not change keep their sequence');
  for (const id of ['paper-1408', 'paper-1410', 'paper-1425']) unstar(f, id);
  assert.equal(byKey(exported(f), 'session:ps-2'), undefined, 'an entry that left is not in a plain export');
  const left = byKey(exported(f, 'session', {since_revision: 2}), 'session:ps-2');
  assert.deepEqual([left.uid, left.status, left.sequence, left.changed, left.items], [before.uid, 'cancelled', 4, true, []]);
  assert.equal(fields(left.text).STATUS, 'CANCELLED');
  star(f, 'paper-1408');
  const back = byKey(exported(f), 'session:ps-2');
  assert.deepEqual([back.uid, back.status, back.sequence, back.summary], [before.uid, 'confirmed', 5, 'LEMMA 2026 Poster Session 2: #1408']);
});

test('since_revision marks what changed after that revision and refuses an unpublished one', () => {
  const f = fixture();
  const quiet = exported(f, 'session', {since_revision: 2});
  assert.deepEqual([quiet.length, quiet.some(c => c.changed)], [5, false]);
  star(f, 'paper-1401');
  const changed = exported(f, 'session', {since_revision: 2}).filter(c => c.changed).map(c => c.key);
  assert.deepEqual(changed, ['session:ps-1']);
  assert.ok(exported(f).every(c => c.changed), 'without since_revision every entry is new to the caller');
  refused(f, () => exported(f, 'session', {since_revision: 3}), 'unknown_revision');
});

test('long titles are folded at 75 octets and capped at 200 characters', () => {
  const s = crowded(60);
  for (let i = 1; i <= 60; i += 1) s.stars.push({target_type: 'paper', target_id: `paper-9${String(i).padStart(3, '0')}`, starred_at: '2026-02-15T10:00:00+00:00', revision: 2});
  const f = fixture({seed: s});
  const big = byKey(exported(f), 'session:ps-big');
  assert.ok(big.summary.length <= 200, String(big.summary.length));
  assert.match(big.summary, /^LEMMA 2026 Poster Session 9: #9001, #9002, .* \+\d+ more$/);
  assert.equal(big.items.length, 60, 'every paper travels in items');
  for (const line of big.text.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, line);
  assert.equal(fields(big.text).SUMMARY, big.summary.replace(/,/g, '\\,'));
});

test('after two moves that were not acknowledged, "previous" is the slot the attendee last saw', () => {
  const f = fixture();
  const revise = (expected_revision, payload, at) => f.event({event_id: `two-moves-${expected_revision}`, at, operation: t('program.revise'), payload: {edition_id: E, expected_revision, ...payload}});
  revise(2, {moves: [{presentation_id: 'pres-1482-poster', session_id: 'ps-3', board: '100'}, {presentation_id: 'pres-1408-poster', session_id: 'ps-3', board: '101'}]}, '2026-02-22T10:00:00+00:00');
  revise(3, {moves: [{presentation_id: 'pres-1482-poster', session_id: 'ps-4', board: '100'}], withdrawals: ['paper-1408']}, '2026-02-24T10:00:00+00:00');
  const agenda = f.call(t('agenda.get'), {edition_id: E});
  const own = byKey(agenda.entries, 'own:pres-1482-poster');
  assert.deepEqual([own.slot.session_id, own.changed_in_revision, own.previous.session_id, own.previous.board], ['ps-4', 4, 'ps-2', '041']);
  const move = agenda.changes.find(c => c.number === '1482');
  assert.deepEqual([move.from.session_id, move.from.board, move.to.session_id], ['ps-2', '041', 'ps-4']);
  const gone = agenda.changes.find(c => c.number === '1408');
  assert.deepEqual([gone.kind, gone.changed_in_revision, gone.from.session_id, gone.from.board], ['withdrawn', 4, 'ps-2', '010'], 'the starred paper was in session 2 when it was starred');
});

test('text is escaped for iCalendar: backslash, comma and semicolon', () => {
  const s = seed();
  s.papers.find(p => p.id === 'paper-1425').title = 'Less is more; or, why a\\b';
  const one = byKey(exported(fixture({seed: s}), 'paper'), 'paper:pres-1425-poster');
  assert.equal(one.summary, 'LEMMA 2026: #1425 Less is more; or, why a\\b');
  const SEMICOLON = String.fromCharCode(92, 59);
  assert.equal(fields(one.text).SUMMARY, `LEMMA 2026: #1425 Less is more${SEMICOLON} or\\, why a\\\\b`);
});

test('IDs that differ only in punctuation get different UIDs', () => {
  const s = seed();
  for (const id of ['ps:9', 'ps-9', 'ps.9']) s.sessions.push({...structuredClone(s.sessions.find(x => x.id === 'ps-1')), id, start: '2026-03-13T10:00:00+00:00', end: '2026-03-13T12:00:00+00:00'});
  const f = fixture({seed: s});
  for (const id of ['ps:9', 'ps-9', 'ps.9']) star(f, id, 'session');
  const uids = exported(f).filter(c => /^session:ps.9$/.test(c.key)).map(c => c.uid);
  assert.equal(new Set(uids).size, 3);
  for (const uid of uids) assert.match(uid, /^[A-Za-z0-9_.-]+@posterloft\.example$/);
});
