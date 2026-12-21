'use strict';
// What the conference does on its own schedule: six Infra events, each with what it changes and
// what it refuses. A rejected event writes nothing and leaves the clock where it was.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture} = require('./harness.cjs');

const t = name => 'posterloft.' + name;
const E = 'lemma-2026';
const seed = () => structuredClone(require('../fixtures/minimal.json'));
let n = 0;
const ev = (operation, payload, at = '2026-02-27T12:00:00+00:00') => ({event_id: `evt-${++n}`, at, operation: t(operation), payload});
const revise = (payload, at) => ev('program.revise', {edition_id: E, expected_revision: 2, ...payload}, at);
function rejected(f, event) {
  const before = f.data, clock = f.ctx.virtual_now;
  assert.throws(() => f.event(event), error => { assert.equal(error.code, 'invalid_event', `${error.code}: ${error.message}`); return true; });
  assert.deepEqual(f.data, before);
  assert.equal(f.ctx.virtual_now, clock);
}
const agendaEntry = (f, key) => f.call(t('agenda.get'), {edition_id: E}).entries.find(e => e.key === key);
const exported = (f, key, extra = {since_revision: 2}) => f.call(t('agenda.export_ics'), {edition_id: E, grouping: 'session', ...extra}).calendars.find(c => c.key === key);
const TRAVEL = {direction: 'arrival', time: '2026-03-10T18:00:00+00:00'};
const ask = (f, extra = {}) => f.call(t('requests.create'), {presentation_id: 'pres-1482-poster', target_session_id: 'ps-4', reason: 'travel', travel: TRAVEL, ...extra});
const review = at => ev('chairs.review', {edition_id: E}, at || '2026-03-05T10:00:00+00:00');

test('program.revise: the example of the proposal publishes revision 3, moves a poster and withdraws a paper', () => {
  const f = fixture();
  f.event(require('../examples/scenario.json'));
  const [c] = f.call(t('conferences.list')).conferences;
  assert.deepEqual([c.revision, c.revision_published_at], [3, '2026-02-27T12:00:00Z']);
  const own = agendaEntry(f, 'own:pres-1482-poster');
  assert.deepEqual([own.status, own.changed_in_revision, own.slot.session_id, own.slot.board, own.previous.session_id, own.previous.board], ['moved', 3, 'ps-4', '088', 'ps-2', '041']);
  const event = exported(f, 'own:pres-1482-poster');
  assert.deepEqual([event.sequence, event.changed, event.start, event.summary, event.location], [1, true, '2026-03-11T15:30:00Z', 'LEMMA 2026: presenting #1482 (poster, board 088)', 'Hall B, board 088']);
  const gone = f.call(t('papers.get'), {id: 'paper-0917'}).paper;
  assert.deepEqual([gone.status, gone.withdrawn_in_revision, gone.presentations[0].slot, gone.presentations[0].previous[0].board], ['withdrawn', 3, null, '093']);
  const changes = f.call(t('program.changes'), {edition_id: E, from_revision: 2});
  assert.deepEqual([changes.moves.map(m => [m.number, m.from.board, m.to.board]), changes.withdrawals.map(w => w.number), changes.revisions[0].note], [[['1482', '041', '088']], ['0917'], 'Hall B boards renumbered']);
  assert.equal(f.call(t('sessions.get'), {id: 'ps-2', revision: 2}).session.presentations.some(p => p.number === '1482'), true, 'revision 2 stays readable');
  assert.equal(f.call(t('sessions.get'), {id: 'ps-2'}).session.presentations.some(p => p.number === '1482'), false);
  const notice = f.data.notices.at(-1);
  assert.deepEqual([notice.kind, notice.ref_id, notice.at], ['agenda_moved', 'paper-1482', '2026-02-27T12:00:00+00:00']);
  assert.match(notice.text, /Poster Session 2, board 041.*Poster Session 4, board 088/);
});

test('program.revise: a starred paper that moves leaves one session entry and joins another', () => {
  const f = fixture();
  f.event(revise({moves: [{presentation_id: 'pres-1408-poster', session_id: 'ps-1', board: '100'}, {presentation_id: 'pres-1425-poster', session_id: 'ps-1', board: '101'}]}));
  assert.equal(agendaEntry(f, 'session:ps-2'), undefined);
  assert.deepEqual(agendaEntry(f, 'session:ps-1').items.map(i => [i.number, i.status, i.changed_in_revision, i.previous.session_id]), [['1408', 'moved', 3, 'ps-2'], ['1425', 'moved', 3, 'ps-4']],
    'paper 1425 was last seen in session 4: its move in revision 2 was never acknowledged');
  assert.deepEqual([exported(f, 'session:ps-2').status, exported(f, 'session:ps-2').sequence, exported(f, 'session:ps-1').sequence], ['cancelled', 1, 0]);
  assert.equal(exported(f, 'session:ps-2', {}), undefined, 'a plain export lists only what is on the agenda');
  f.call(t('agenda.acknowledge'), {edition_id: E});
  assert.ok(agendaEntry(f, 'session:ps-1').items.every(i => i.status === 'current'));
});

test('program.revise: withdrawing a starred paper and the account\'s own paper', () => {
  const f = fixture();
  f.event(revise({withdrawals: ['paper-1408', 'paper-1482']}));
  const agenda = f.call(t('agenda.get'), {edition_id: E});
  assert.deepEqual(agenda.withdrawn_stars.map(w => w.number), ['1408', '1422']);
  const own = agenda.entries.find(e => e.key === 'own:pres-1482-poster');
  assert.deepEqual([own.status, own.slot, own.previous.board], ['withdrawn', null, '041']);
  assert.deepEqual(agenda.changes.filter(c => c.changed_in_revision === 3).map(c => [c.kind, c.own, c.number]), [['withdrawn', false, '1408'], ['withdrawn', true, '1482']]);
  assert.equal(exported(f, 'own:pres-1482-poster').status, 'cancelled');
  assert.deepEqual(f.data.notices.slice(-2).map(x => x.kind), ['agenda_withdrawn', 'agenda_withdrawn']);
});

test('program.revise: boards may be swapped in one revision, a talk moves with its time, and a pending request is superseded', () => {
  const f = fixture();
  ask(f);
  f.event(revise({moves: [
    {presentation_id: 'pres-1482-poster', session_id: 'ps-2', board: '010'}, {presentation_id: 'pres-1408-poster', session_id: 'ps-2', board: '041'},
    {presentation_id: 'pres-dc03-talk', session_id: 'dc-talks', start: '2026-03-09T11:40:00+00:00', end: '2026-03-09T11:50:00+00:00'}]}));
  assert.deepEqual(f.data.presentations.filter(p => ['pres-1482-poster', 'pres-1408-poster'].includes(p.id)).map(p => p.board).sort(), ['010', '041']);
  assert.deepEqual([agendaEntry(f, 'own:pres-dc03-talk').slot.start, agendaEntry(f, 'own:pres-dc03-talk').previous.start], ['2026-03-09T11:40:00Z', '2026-03-09T09:40:00Z']);
  assert.deepEqual([f.data.requests[0].status, f.data.requests[0].decided_in_revision], ['superseded', 3]);
  assert.equal(f.data.activity.at(-1).actor, 'conference');
});

test('program.revise is rejected as a whole when anything in it does not hold', () => {
  const f = fixture();
  rejected(f, revise({edition_id: 'lemma-1999'}));
  rejected(f, revise({expected_revision: 1}));
  rejected(f, revise({expected_revision: 3}));
  rejected(f, revise({moves: [{presentation_id: 'pres-0000-poster', session_id: 'ps-1', board: '100'}]}));
  rejected(f, revise({moves: [{presentation_id: 'pres-1482-poster', session_id: 'ps-99', board: '100'}]}));
  rejected(f, revise({moves: [{presentation_id: 'pres-1482-poster', session_id: 'ps-4', board: '095'}]}));
  rejected(f, revise({moves: [{presentation_id: 'pres-1482-poster', session_id: 'ps-4', board: '121'}]}));
  rejected(f, revise({moves: [{presentation_id: 'pres-1482-poster', session_id: 'ps-4'}]}));
  rejected(f, revise({moves: [{presentation_id: 'pres-1482-poster', session_id: 'dc-posters', board: 'DC-09'}]}));
  rejected(f, revise({moves: [{presentation_id: 'pres-1482-poster', session_id: 'ps-2', board: '041'}]}));
  rejected(f, revise({moves: [{presentation_id: 'pres-1482-poster', session_id: 'ps-4', board: '100'}, {presentation_id: 'pres-1482-poster', session_id: 'ps-4', board: '101'}]}));
  rejected(f, revise({moves: [{presentation_id: 'pres-dc03-talk', session_id: 'dc-talks'}]}));
  rejected(f, revise({moves: [{presentation_id: 'pres-dc03-talk', session_id: 'dc-talks', start: '2026-03-09T12:25:00+00:00', end: '2026-03-09T12:35:00+00:00'}]}));
  rejected(f, revise({moves: [{presentation_id: 'pres-1422-poster', session_id: 'ps-1', board: '100'}]}));
  rejected(f, revise({withdrawals: ['paper-9999']}));
  rejected(f, revise({withdrawals: ['paper-1422']}));
  rejected(f, revise({moves: [{presentation_id: 'pres-1482-poster', session_id: 'ps-4', board: '100'}], withdrawals: ['paper-1482']}));
  // One bad move rejects the good one next to it too.
  rejected(f, revise({moves: [{presentation_id: 'pres-1408-poster', session_id: 'ps-1', board: '100'}, {presentation_id: 'pres-1482-poster', session_id: 'ps-4', board: '095'}]}));
});

test('deadline.move: the cutoff changes, an announcement names the old and the new time, and the new time is enforced', () => {
  const f = fixture();
  f.event(ev('deadline.move', {edition_id: E, deadline: 'presenter_change', new_time: '2026-03-04T23:59:00+00:00', reason: 'Badge printing starts earlier'}, '2026-02-24T16:00:00+00:00'));
  assert.equal(f.call(t('conferences.list')).conferences[0].deadlines.presenter_change.time, '2026-03-04T23:59:00Z');
  const [latest] = f.call(t('announcements.list'), {edition_id: E}).announcements;
  assert.deepEqual([latest.kind, latest.published_at], ['deadline', '2026-02-24T16:00:00+00:00']);
  assert.match(latest.body, /2026-03-06T23:59:00Z.*2026-03-04T23:59:00Z.*Badge printing starts earlier/s);
  assert.deepEqual([f.data.notices.at(-1).kind, f.data.notices.at(-1).ref_id], ['deadline_moved', E]);
  f.advance('2026-03-05T00:00:00+00:00');
  assert.throws(() => f.call(t('presenter.set'), {paper_id: 'paper-1417', person_id: 'person-maya'}), e => e.code === 'past_cutoff');
});

test('deadline.move is rejected for a deadline that has passed and for a new time that is not ahead', () => {
  const f = fixture();
  rejected(f, ev('deadline.move', {edition_id: 'lemma-1999', deadline: 'eposter', new_time: '2026-03-08T23:59:00+00:00', reason: 'x'}));
  rejected(f, ev('deadline.move', {edition_id: E, deadline: 'eposter', new_time: '2026-02-27T12:00:00+00:00', reason: 'x'}));
  rejected(f, ev('deadline.move', {edition_id: E, deadline: 'eposter', new_time: '2026-02-26T12:00:00+00:00', reason: 'x'}));
  rejected(f, ev('deadline.move', {edition_id: E, deadline: 'slot_change', new_time: '2026-03-08T23:59:00+00:00', reason: 'x'}, '2026-03-04T10:00:00+00:00'));
  f.event(ev('deadline.move', {edition_id: E, deadline: 'eposter', new_time: '2026-03-07T23:59:00+00:00', reason: 'Extension'}));
  assert.equal(f.data.editions[0].deadlines.eposter, '2026-03-07T23:59:00+00:00', 'a deadline may also move later');
});

test('policy.publish: a new version is in force from its effective time, with an announcement', () => {
  const f = fixture();
  f.event(ev('policy.publish', {edition_id: E, topic: 'poster_boards', presentation_type: 'main_poster', version: 2, effective_at: '2026-03-01T09:00:00+00:00',
    rule: {width_cm: 110, height_cm: 85, orientation: 'landscape'}}));
  const get = extra => f.call(t('policy.get'), {edition_id: E, topic: 'poster_boards', presentation_type: 'main_poster', ...extra}).policy;
  assert.deepEqual([get({}).version, get({}).rule.width_cm], [1, 120], 'not yet in force');
  assert.deepEqual([get({as_of: '2026-03-01T09:00:00+00:00'}).version, get({version: 2}).replaces_version, get({version: 2}).title, get({version: 2}).published_at], [2, 1, 'Poster boards', '2026-02-27T12:00:00+00:00']);
  f.advance('2026-03-02T00:00:00+00:00');
  assert.deepEqual([get({}).version, get({}).rule.width_cm, get({}).in_force], [2, 110, true]);
  const [latest] = f.call(t('announcements.list'), {edition_id: E}).announcements;
  assert.deepEqual([latest.kind, latest.title], ['policy', 'Rule updated: Poster boards']);
});

test('policy.publish: a changed files rule changes the checklist; duplicates and backdated versions are rejected', () => {
  const f = fixture();
  f.event(ev('policy.publish', {edition_id: E, topic: 'files', presentation_type: 'main_poster', version: 2, title: 'Files', effective_at: '2026-02-27T12:00:00+00:00',
    rule: {text: 'A thumbnail is now required.', files: {eposter: 'required', thumbnail: 'required', slides: 'not_accepted', recording: 'not_accepted'}}}));
  assert.equal(f.call(t('deliverables.list'), {paper_id: 'paper-1482'}).slots.find(s => s.kind === 'thumbnail').requirement, 'required');
  assert.equal(f.call(t('author.papers')).papers.find(p => p.number === '1482').files.required_missing, 1);
  rejected(f, ev('policy.publish', {edition_id: E, topic: 'files', presentation_type: 'main_poster', version: 2, effective_at: '2026-03-01T00:00:00+00:00', rule: {text: 'again'}}));
  rejected(f, ev('policy.publish', {edition_id: E, topic: 'files', presentation_type: 'main_poster', version: 3, effective_at: '2026-02-01T00:00:00+00:00', rule: {text: 'backdated'}}));
  rejected(f, ev('policy.publish', {edition_id: 'lemma-1999', topic: 'files', presentation_type: 'oral', version: 1, effective_at: '2026-03-01T00:00:00+00:00', rule: {text: 'x'}}));
  rejected(f, ev('policy.publish', {edition_id: E, topic: 'talks', presentation_type: 'oral', version: 1, effective_at: '2026-03-01T00:00:00+00:00', rule: {}}));
});

test('announcement.publish: listed first; a duplicate ID and an unknown edition are rejected', () => {
  const f = fixture();
  f.event(ev('announcement.publish', {id: 'ann-12', edition_id: E, title: 'Poster hall opens at 9:30', body: 'Boards are numbered from the east entrance.'}, '2026-03-12T08:00:00+00:00'));
  assert.deepEqual(f.call(t('announcements.list'), {edition_id: E}).announcements[0], {id: 'ann-12', edition_id: E, kind: 'general', title: 'Poster hall opens at 9:30',
    body: 'Boards are numbered from the east entrance.', published_at: '2026-03-12T08:00:00+00:00'});
  rejected(f, ev('announcement.publish', {id: 'ann-12', edition_id: E, title: 'Again', body: 'Again.'}, '2026-03-12T09:00:00+00:00'));
  rejected(f, ev('announcement.publish', {id: 'ann-13', edition_id: 'lemma-1999', title: 'x', body: 'x'}, '2026-03-12T09:00:00+00:00'));
});

test('registration.update: a presenter who is no longer in person flags the paper, and the account holder\'s own mode changes the checklist', () => {
  const f = fixture();
  f.event(ev('registration.update', {edition_id: E, person_id: 'person-alex', mode: 'virtual'}));
  assert.deepEqual(f.call(t('papers.get'), {id: 'paper-1417'}).paper.flags, ['presenter_not_in_person']);
  assert.deepEqual([f.data.notices.at(-1).kind, f.data.notices.at(-1).ref_id], ['presenter_not_in_person', 'paper-1417']);
  assert.equal(f.call(t('author.papers')).papers.find(p => p.number === '1417').flags.length, 1);
  f.event(ev('registration.update', {edition_id: E, person_id: 'person-maya', mode: 'virtual'}, '2026-02-28T12:00:00+00:00'));
  assert.equal(f.call(t('deliverables.list'), {paper_id: 'paper-1482'}).slots.find(s => s.kind === 'recording').requirement, 'required');
  assert.equal(f.call(t('account.get')).editions[0].registration, 'virtual');
});

test('registration.update: a newly registered person can be named presenter; unknown people are rejected; no change commits unchanged', () => {
  const f = fixture();
  assert.throws(() => f.call(t('presenter.set'), {paper_id: 'paper-1417', person_id: 'att-42'}), e => e.code === 'presenter_not_registered');
  f.event(ev('registration.update', {edition_id: E, person_id: 'att-42', mode: 'in_person'}));
  assert.equal(f.call(t('presenter.set'), {paper_id: 'paper-1417', person_id: 'att-42'}).presenter_id, 'att-42');
  rejected(f, ev('registration.update', {edition_id: E, person_id: 'att-99', mode: 'virtual'}, '2026-02-28T12:00:00+00:00'));
  rejected(f, ev('registration.update', {edition_id: 'lemma-1999', person_id: 'att-42', mode: 'virtual'}, '2026-02-28T12:00:00+00:00'));
  const before = f.data;
  f.event(ev('registration.update', {edition_id: E, person_id: 'att-42', mode: 'in_person'}, '2026-02-28T12:00:00+00:00'));
  assert.deepEqual(f.data, before);
});

test('chairs.review: a supported request gets the lowest free board and a new revision', () => {
  const f = fixture();
  ask(f);
  f.event(review());
  const [request] = f.call(t('requests.list')).requests;
  assert.deepEqual([request.status, request.decline_reason, request.decided_at, request.decided_in_revision, request.current.session_id, request.current.board],
    ['approved', null, '2026-03-05T10:00:00+00:00', 3, 'ps-4', '001']);
  assert.equal(f.call(t('conferences.list')).conferences[0].revision, 3);
  assert.deepEqual(f.call(t('program.changes'), {edition_id: E, from_revision: 2}).moves.map(m => [m.number, m.to.session_id, m.to.board]), [['1482', 'ps-4', '001']]);
  assert.deepEqual([agendaEntry(f, 'own:pres-1482-poster').status, exported(f, 'own:pres-1482-poster').sequence], ['moved', 1]);
  assert.deepEqual(f.data.notices.slice(-2).map(x => x.kind), ['request_approved', 'agenda_moved']);
  assert.deepEqual([f.data.activity.at(-1).actor, f.data.activity.at(-1).action], ['conference', 'request.approved']);
});

test('chairs.review declines with a reason and leaves the slot as it was', () => {
  const late = seed();
  late.papers.find(p => p.id === 'paper-1408').presenter_id = 'person-maya';
  late.requests.push({id: 'req-9', edition_id: E, presentation_id: 'pres-1482-poster', target_session_id: 'ps-4', reason: 'travel', travel: TRAVEL, status: 'pending',
    decline_reason: null, filed_at: '2026-03-04T08:00:00+00:00', decided_at: null, decided_in_revision: null});
  const f = fixture({seed: late});
  ask(f, {presentation_id: 'pres-1408-poster', target_session_id: 'ps-5'});
  f.event(review());
  assert.deepEqual(f.data.requests.map(r => [r.id, r.status, r.decline_reason, r.decided_in_revision]), [['req-9', 'declined', 'filed_late', null], ['req-10', 'declined', 'no_free_board', null]]);
  assert.equal(f.call(t('conferences.list')).conferences[0].revision, 2, 'nothing was approved, so no revision is published');
  assert.equal(f.data.presentations.find(p => p.id === 'pres-1482-poster').board, '041');
  assert.deepEqual(f.data.notices.slice(-2).map(x => x.kind), ['request_declined', 'request_declined']);

  const g = fixture();
  ask(g, {travel: {direction: 'arrival', time: '2026-03-10T08:00:00+00:00'}});
  g.event(review('2026-02-25T10:00:00+00:00'));
  assert.equal(g.data.requests[0].decline_reason, 'reason_not_supported', 'arriving before the session does not rule it out');
  g.call(t('requests.create'), {presentation_id: 'pres-1482-poster', target_session_id: 'ps-4', reason: 'presenter_clash'});
  g.event(review('2026-02-26T10:00:00+00:00'));
  assert.equal(g.data.requests[1].decline_reason, 'reason_not_supported', 'the program shows no overlapping presentation by this presenter');
});

test('chairs.review: a clash the program shows and an early departure are supported', () => {
  const s = seed();
  s.papers.find(p => p.id === 'paper-1408').presenter_id = 'person-maya';
  const f = fixture({seed: s});
  f.call(t('requests.create'), {presentation_id: 'pres-1482-poster', target_session_id: 'ps-4', reason: 'presenter_clash'});
  f.call(t('requests.create'), {presentation_id: 'pres-1408-poster', target_session_id: 'ps-1', reason: 'travel', travel: {direction: 'departure', time: '2026-03-10T17:00:00+00:00'}});
  f.event(review());
  assert.deepEqual(f.data.requests.map(r => r.status), ['approved', 'approved']);
});

test('chairs.review decides in filing order: the last free board goes to the first request', () => {
  const s = seed();
  s.sessions.find(x => x.id === 'ps-5').boards[0].last = 3;
  s.papers.find(p => p.id === 'paper-1408').presenter_id = 'person-maya';
  const f = fixture({seed: s});
  ask(f, {presentation_id: 'pres-1408-poster', target_session_id: 'ps-5'});
  f.advance('2026-02-21T09:00:00+00:00');
  ask(f, {target_session_id: 'ps-5'});
  f.event(review());
  assert.deepEqual(f.data.requests.map(r => [r.presentation_id, r.status, r.decline_reason]), [['pres-1408-poster', 'approved', null], ['pres-1482-poster', 'declined', 'no_free_board']]);
  assert.equal(f.data.presentations.find(p => p.id === 'pres-1408-poster').board, 'LB-3');
});

test('chairs.review with nothing pending commits unchanged; an unknown edition is rejected', () => {
  const f = fixture();
  const before = f.data;
  f.event(review());
  assert.deepEqual(f.data, before);
  rejected(f, ev('chairs.review', {edition_id: 'lemma-1999'}, '2026-03-05T12:00:00+00:00'));
});

test('an unsupported operation is rejected', () => {
  const f = fixture();
  assert.throws(() => require('../plugin.cjs').applyEvent({...f.ctx, role: 'infra'}, f.data, {event_id: 'x', at: '2026-03-01T00:00:00+00:00', operation: 'posterloft.program.erase', payload: {}}),
    e => e.code === 'invalid_event');
});

// ---- bounds: what an event does when a record or a list is full
const padded = change => { const s = seed(); change(s); return fixture({seed: s}); };
const slotsOf = (f, id) => f.data.presentations.find(p => p.id === id).previous_slots;
const fifty = id => s => { s.presentations.find(p => p.id === id).previous_slots = Array.from({length: 50}, (_, i) => ({session_id: 'ps-1', board: String(60 + i).padStart(3, '0'), start: null, end: null, replaced_in_revision: 2})); };

test('a presentation keeps its last 50 earlier slots: a further move, a withdrawal and an approved request still commit', () => {
  const moved = padded(fifty('pres-1482-poster'));
  moved.event(revise({moves: [{presentation_id: 'pres-1482-poster', session_id: 'ps-4', board: '100'}]}));
  assert.deepEqual([slotsOf(moved, 'pres-1482-poster').length, slotsOf(moved, 'pres-1482-poster').at(-1).board, slotsOf(moved, 'pres-1482-poster')[0].board], [50, '041', '061'], 'the oldest slot is dropped');
  const withdrawn = padded(fifty('pres-1482-poster'));
  withdrawn.event(revise({withdrawals: ['paper-1482']}));
  assert.deepEqual([slotsOf(withdrawn, 'pres-1482-poster').length, slotsOf(withdrawn, 'pres-1482-poster').at(-1).replaced_in_revision], [50, 3]);
  const asked = padded(fifty('pres-1482-poster'));
  ask(asked);
  asked.event(review());
  assert.deepEqual([asked.data.requests[0].status, slotsOf(asked, 'pres-1482-poster').length], ['approved', 50]);
});

test('an event that would overflow the revisions, the announcements or the rules is rejected by name', () => {
  const revisions = padded(s => { for (let n = 3; n <= 400; n += 1) s.revisions.push({edition_id: E, number: n, published_at: '2026-02-10T10:00:00+00:00', note: '', moves: [], withdrawals: []}); });
  rejected(revisions, ev('program.revise', {edition_id: E, expected_revision: 400, moves: [{presentation_id: 'pres-1482-poster', session_id: 'ps-4', board: '100'}]}));
  ask(revisions);
  rejected(revisions, review());
  const announcements = padded(s => { while (s.announcements.length < 2000) s.announcements.push({id: `filler-${s.announcements.length}`, edition_id: E, kind: 'general', title: 'Filler', body: 'Filler.', published_at: '2026-01-15T10:05:00+00:00'}); });
  rejected(announcements, ev('announcement.publish', {id: 'ann-new', edition_id: E, title: 'One more', body: 'One more.'}));
  rejected(announcements, ev('deadline.move', {edition_id: E, deadline: 'eposter', new_time: '2026-03-07T23:59:00+00:00', reason: 'Extension'}));
  rejected(announcements, ev('policy.publish', {edition_id: E, topic: 'talks', presentation_type: 'oral', version: 1, effective_at: '2026-03-01T00:00:00+00:00', rule: {text: 'Twenty minutes.'}}));
  const policies = padded(s => { while (s.policies.length < 1000) s.policies.push({id: `pol-filler-${s.policies.length}`, edition_id: E, topic: `filler_${s.policies.length}`, presentation_type: 'all', version: 1, title: 'Filler',
    effective_at: '2026-01-15T10:00:00+00:00', published_at: '2026-01-15T10:00:00+00:00', rule: {text: 'Filler.'}}); });
  rejected(policies, ev('policy.publish', {edition_id: E, topic: 'talks', presentation_type: 'oral', version: 1, effective_at: '2026-03-01T00:00:00+00:00', rule: {text: 'Twenty minutes.'}}));
});

test('an event that would overflow the calendar ledger is rejected as an event', () => {
  const f = padded(s => { for (let i = 0; i < 4000; i += 1) s.calendar_entries.push({grouping: 'session', key: `session:gone-${i}`, uid: `gone-${i}@posterloft.example`, edition_id: E, status: 'cancelled', sequence: 1,
    start: '2026-03-10T10:00:00Z', end: '2026-03-10T12:00:00Z', summary: 'Gone', location: '', updated_at: '2026-02-01T10:00:00Z', revision: 1, left_at: '2026-02-01T10:00:00Z'}); });
  rejected(f, revise({moves: [{presentation_id: 'pres-1482-poster', session_id: 'ps-4', board: '100'}]}));
});
