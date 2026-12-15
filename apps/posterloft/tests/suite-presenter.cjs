'use strict';
// Who presents a paper in person, and slot-change requests by the presenter.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused} = require('./harness.cjs');

const t = name => 'posterloft.' + name;
const E = 'lemma-2026';
const seed = () => structuredClone(require('../fixtures/minimal.json'));
const setPresenter = (f, paper_id, person_id, note) => f.call(t('presenter.set'), {paper_id, person_id, ...(note === undefined ? {} : {note})});
const agendaKeys = f => f.call(t('agenda.get'), {edition_id: E}).entries.map(e => e.key);
const TRAVEL = {direction: 'arrival', time: '2026-03-10T18:00:00+00:00'};
const ask = (f, extra = {}) => f.call(t('requests.create'), {presentation_id: 'pres-1482-poster', target_session_id: 'ps-4', reason: 'travel', travel: TRAVEL, ...extra});

test('presenter.set: the paper shows the new presenter, the change keeps its note, and the presentation enters the agenda', () => {
  const f = fixture();
  assert.equal(agendaKeys(f).includes('own:pres-1417-poster'), false);
  const out = setPresenter(f, 'paper-1417', 'person-maya', 'Co-author presenting.');
  assert.deepEqual([out.id, out.presenter_id, out.previous_presenter_id], ['paper-1417', 'person-maya', 'person-alex']);
  assert.equal(f.data.activity.at(-1).id, out.receipt_id);
  const paper = f.call(t('papers.get'), {id: 'paper-1417'}).paper;
  assert.deepEqual([paper.presenter.person_id, paper.is_presenter], ['person-maya', true]);
  assert.deepEqual(paper.presenter_history, [{at: '2026-02-20T09:00:00Z', from: 'Alex Rivera', to: 'Maya Chen', by: 'Maya Chen', note: 'Co-author presenting.', revision: 2}]);
  assert.ok(agendaKeys(f).includes('own:pres-1417-poster'));
  assert.equal(f.call(t('author.papers')).papers.find(p => p.number === '1417').role, 'author_and_presenter');
  const event = f.call(t('agenda.export_ics'), {edition_id: E, grouping: 'session'}).calendars.find(c => c.key === 'own:pres-1417-poster');
  assert.deepEqual([event.sequence, event.status, event.start], [0, 'confirmed', '2026-03-11T10:00:00Z']);
});

test('presenter.set: a presentation the account takes over after a move is not shown as moved', () => {
  const f = fixture();
  setPresenter(f, 'paper-1417', 'person-maya');
  const entry = f.call(t('agenda.get'), {edition_id: E}).entries.find(e => e.key === 'own:pres-1417-poster');
  assert.deepEqual([entry.status, entry.previous], ['current', null], 'the board changed in revision 2, before the takeover');
  assert.equal(f.data.papers.find(p => p.id === 'paper-1417').presenter_history[0].note, '');
});

test('presenter.set: handing a paper to someone else takes it off the agenda and out of the calendar', () => {
  const f = fixture();
  ask(f);
  setPresenter(f, 'paper-1482', 'att-41', 'Handing over.');
  assert.equal(agendaKeys(f).includes('own:pres-1482-poster'), false);
  const left = f.call(t('agenda.export_ics'), {edition_id: E, grouping: 'session', since_revision: 2}).calendars.find(c => c.key === 'own:pres-1482-poster');
  assert.deepEqual([left.status, left.sequence], ['cancelled', 1]);
  assert.equal(f.data.requests[0].status, 'withdrawn', 'a pending request by the former presenter is withdrawn');
  assert.deepEqual(f.data.activity.slice(-2).map(x => [x.action, x.ref_id]), [['request.withdrawn', 'req-1'], ['presenter.changed', 'paper-1482']], 'and the withdrawal has its own receipt');
  assert.equal(f.call(t('papers.get'), {id: 'paper-1482'}).paper.presenter.name, f.data.people.find(p => p.id === 'att-41').name);
});

test('presenter.set refusals leave the presenter as it was', () => {
  const f = fixture();
  refused(f, () => setPresenter(f, 'paper-1401', 'person-maya'), 'not_author');
  refused(f, () => setPresenter(f, 'paper-9999', 'person-maya'), 'not_found');
  refused(f, () => setPresenter(f, 'paper-1417', 'att-99'), 'not_found');
  refused(f, () => setPresenter(f, 'paper-1482', 'person-maya'), 'already_presenter');
  for (const person of ['att-42', 'att-43', 'att-44']) refused(f, () => setPresenter(f, 'paper-1417', person), 'presenter_not_registered');
  const s = seed();
  s.papers.find(p => p.id === 'paper-1422').author_ids.push('person-maya');
  const g = fixture({seed: s});
  refused(g, () => setPresenter(g, 'paper-1422', 'person-maya'), 'paper_withdrawn');
});

test('presenter.set: open until the cutoff, refused one minute after it', () => {
  const f = fixture();
  f.advance('2026-03-06T23:59:00+00:00');
  assert.equal(setPresenter(f, 'paper-1417', 'person-maya').presenter_id, 'person-maya');
  f.advance('2026-03-07T00:00:00+00:00');
  refused(f, () => setPresenter(f, 'paper-1417', 'person-alex'), 'past_cutoff');
  assert.equal(f.data.papers.find(p => p.id === 'paper-1417').presenter_id, 'person-maya');
});

test('requests.create: a pending request with the current slot and the session asked for', () => {
  const f = fixture();
  const out = ask(f);
  assert.deepEqual([out.id, out.request_status], ['req-1', 'pending']);
  const [row] = f.call(t('requests.list'), {edition_id: E}).requests;
  assert.deepEqual([row.status, row.number, row.reason, row.travel, row.current.session_id, row.current.board, row.target.session_id, row.target.start_local, row.filed_at, row.decided_at],
    ['pending', '1482', 'travel', TRAVEL, 'ps-2', '041', 'ps-4', '2026-03-11T15:30:00+00:00', '2026-02-20T09:00:00+00:00', null]);
  assert.equal(f.call(t('account.get')).editions[0].pending_requests, 1);
  refused(f, () => ask(f), 'request_pending');
});

test('requests.create refusals', () => {
  const f = fixture();
  refused(f, () => ask(f, {presentation_id: 'pres-1417-poster'}), 'not_presenter');
  refused(f, () => ask(f, {presentation_id: 'pres-0000-poster'}), 'not_found');
  refused(f, () => ask(f, {target_session_id: 'ps-99'}), 'not_found');
  refused(f, () => ask(f, {target_session_id: 'ps-2'}), 'invalid_target');
  refused(f, () => ask(f, {target_session_id: 'dc-posters'}), 'invalid_target');
  refused(f, () => ask(f, {presentation_id: 'pres-dc03-talk', target_session_id: 'dc-posters'}), 'invalid_target');
  refused(f, () => f.call(t('requests.create'), {presentation_id: 'pres-1482-poster', target_session_id: 'ps-4', reason: 'travel'}), 'invalid_arguments');
  refused(f, () => ask(f, {reason: 'presenter_clash'}), 'invalid_arguments');
  f.advance('2026-03-04T00:00:00+00:00');
  refused(f, () => ask(f), 'past_cutoff');
});

test('requests.withdraw: a pending request can be withdrawn once, and another can follow', () => {
  const f = fixture();
  const {id} = ask(f);
  f.call(t('requests.withdraw'), {id});
  assert.deepEqual([f.data.requests[0].status, f.data.requests[0].decided_at], ['withdrawn', '2026-02-20T09:00:00+00:00']);
  refused(f, () => f.call(t('requests.withdraw'), {id}), 'invalid_state');
  refused(f, () => f.call(t('requests.withdraw'), {id: 'req-99'}), 'not_found');
  assert.equal(f.call(t('requests.create'), {presentation_id: 'pres-1482-poster', target_session_id: 'ps-4', reason: 'presenter_clash'}).id, 'req-2');
});

test('at most 50 requests, and none for a withdrawn paper', () => {
  const s = seed();
  for (let i = 1; i <= 50; i += 1) s.requests.push({id: `req-${i}`, edition_id: E, presentation_id: 'pres-1482-poster', target_session_id: 'ps-4', reason: 'presenter_clash', travel: null,
    status: 'withdrawn', decline_reason: null, filed_at: '2026-02-01T10:00:00+00:00', decided_at: '2026-02-01T11:00:00+00:00', decided_in_revision: null});
  const f = fixture({seed: s});
  refused(f, () => ask(f), 'too_many_requests');
  const w = seed();
  Object.assign(w.papers.find(p => p.id === 'paper-1422'), {presenter_id: 'person-maya'});
  const g = fixture({seed: w});
  refused(g, () => ask(g, {presentation_id: 'pres-1422-poster'}), 'paper_withdrawn');
});
