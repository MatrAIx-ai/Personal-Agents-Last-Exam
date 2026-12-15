'use strict';
// What env.load_seed refuses. Core calls validateSeed on every load and after every commit, so
// these are also the states no tool call or event can leave behind.
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');

const base = () => structuredClone(require('../fixtures/minimal.json'));
const binding = () => structuredClone(require('../fixtures/binding.json'));
const ctx = (b = binding()) => ({app_id: 'posterloft', role: 'infra', virtual_now: '2026-02-20T09:00:00+00:00', binding: b});
const pres = (seed, id) => seed.presentations.find(p => p.id === id);
function refuses(name, mutate, b) {
  test(`load refuses: ${name}`, () => {
    const seed = base();
    mutate(seed);
    assert.throws(() => plugin.validateSeed(ctx(b), seed), error => { assert.equal(error.code, 'invalid_seed', error.message); return true; });
  });
}

test('the fixture loads, and names its papers and sessions as objects', () => {
  const seed = base();
  plugin.validateSeed(ctx(), seed);
  const objects = plugin.objects(seed);
  for (const id of binding().objects.posterloft) assert.ok(objects.includes(id), id);
  assert.equal(plugin.records(seed).length, seed.papers.length + seed.sessions.length);
});

refuses('an account that is not in the binding', () => {}, {people: [{person_id: 'person-maya', name: 'Maya Chen'}], accounts: [], objects: {}});
refuses('an account holder who is not in the attendee directory', seed => { seed.people = seed.people.filter(p => p.id !== 'person-maya'); seed.papers.forEach(p => { p.author_ids = p.author_ids.filter(a => a !== 'person-maya'); }); });
refuses('a presentation in an unknown session', seed => { pres(seed, 'pres-1482-poster').session_id = 'ps-99'; });
refuses('two presentations on one board in one session', seed => { pres(seed, 'pres-1408-poster').board = '041'; });
refuses('a star on an unknown paper', seed => { seed.stars.push({target_type: 'paper', target_id: 'paper-9999', starred_at: '2026-02-01T10:00:00+00:00', revision: 2}); });
refuses('the same star twice', seed => { seed.stars.push(structuredClone(seed.stars[0])); });
refuses('a duplicate paper ID', seed => { seed.papers.push(structuredClone(seed.papers[0])); });
refuses('a paper with an unknown author', seed => { seed.papers[0].author_ids.push('att-99'); });
refuses('a poster without a board', seed => { pres(seed, 'pres-1482-poster').board = null; });
refuses('a board the session does not have', seed => { pres(seed, 'pres-1482-poster').board = '241'; });
refuses('a talk outside its session', seed => { pres(seed, 'pres-dc03-talk').end = '2026-03-09T12:45:00+00:00'; });
refuses('a main-track poster in a consortium session', seed => { Object.assign(pres(seed, 'pres-1482-poster'), {session_id: 'dc-posters', board: 'DC-12'}); });
refuses('an accepted paper with an unscheduled presentation', seed => { Object.assign(pres(seed, 'pres-1482-poster'), {session_id: null, board: null}); });
refuses('a withdrawn paper without the revision that withdrew it', seed => { seed.papers.find(p => p.id === 'paper-1422').withdrawn_in_revision = null; });
refuses('revisions that skip a number', seed => { seed.revisions[1].number = 3; });
refuses('an edition without a first revision', seed => { seed.revisions = []; });
refuses('an unknown time zone', seed => { seed.editions[0].timezone = 'Mars/Olympus'; });
refuses('an offset table that is out of order', seed => { seed.editions[0].utc_offsets.reverse(); });
refuses('a session that ends before it starts', seed => { seed.sessions[2].end = seed.sessions[2].start; });
refuses('a file slot for an unknown paper', seed => { seed.deliverables[0].paper_id = 'paper-9999'; });
refuses('two file slots of one kind on one paper', seed => { seed.deliverables.push({...structuredClone(seed.deliverables[0]), id: 'file-2'}); });
refuses('file versions that are not numbered from 1', seed => { seed.deliverables[0].versions[0].n = 2; });
refuses('a registration for an unknown person', seed => { seed.registrations.push({edition_id: 'lemma-2026', person_id: 'att-99', mode: 'in_person'}); });
refuses('two rule versions with the same number', seed => { seed.policies.push({...structuredClone(seed.policies[0]), id: 'pol-copy'}); });
refuses('a request for a presentation that does not exist', seed => {
  seed.requests.push({id: 'req-1', edition_id: 'lemma-2026', presentation_id: 'pres-0000-poster', target_session_id: 'ps-1', reason: 'travel',
    travel: {direction: 'arrival', time: '2026-03-10T13:00:00+00:00'}, status: 'pending', decline_reason: null, filed_at: '2026-02-18T10:00:00+00:00', decided_at: null, decided_in_revision: null});
});
refuses('two calendar entries with one key', seed => {
  const row = {grouping: 'session', key: 'session:ps-2', uid: 'a@posterloft.example', edition_id: 'lemma-2026', status: 'confirmed', sequence: 0,
    start: '2026-03-10T15:30:00Z', end: '2026-03-10T17:30:00Z', summary: 'x', location: '', updated_at: '2026-02-10T10:00:00Z', revision: 2, left_at: null};
  seed.calendar_entries.push(row, {...row, uid: 'b@posterloft.example'});
});
