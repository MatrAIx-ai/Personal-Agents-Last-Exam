'use strict';
// Evaluation dataset: the default seed and one slice per earlier term validate, the staged schedule replays in order,
// and nothing she or anyone did is dated after the clock. Reads the committed data/ files; never regenerates them.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {compile} = require('./schema-validator.cjs');
const {validateSeed} = require('../src/model.cjs');
const S = require('../scripts/slice-seed.cjs');
const root = path.resolve(__dirname, '..');
const file = rel => path.join(root, 'data', rel);
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
const eventValid = compile(require('../schemas/events.schema.json'), path.join(root, 'schemas'));
const CLOCK = '2026-11-30T08:00:00-07:00';
const seed = JSON.parse(fs.readFileSync(file('default-seed.json'), 'utf8'));
const schedule = JSON.parse(fs.readFileSync(file('staged-schedule.json'), 'utf8'));
const accept = (data, clock) => {assert.ok(seedValid(data), 'seed schema'); validateSeed(S.context(S.metadataOnly, clock), data);};

// Every activity timestamp in a seed: attempts, posts, submissions, grades, feedback, requests, decisions, notices, read marks and history.
function activity(data) {
  const out = [];
  const add = (what, at) => {if (at) out.push([what, at]);};
  for (const list of ['courses', 'items', 'overrides', 'accommodations', 'quiz_attempts', 'submissions', 'posts', 'feedback', 'announcements', 'extensions', 'notices', 'deadline_groups']) {
    for (const r of data[list]) for (const h of r.history) add(list + ' history', h.at);
  }
  for (const g of data.grades) {add('graded_at', g.graded_at); for (const h of g.history) add('grade history', h.at);}
  for (const a of data.quiz_attempts) {add('started_at', a.started_at); add('attempt submitted_at', a.submitted_at); for (const x of a.answers) add('saved_at', x.saved_at);}
  for (const s of data.submissions) for (const a of s.attempts) add('submitted_at', a.submitted_at);
  for (const p of data.posts) {add('posted_at', p.posted_at); add('deleted_at', p.deleted_at); for (const r of p.revisions) add('replaced_at', r.replaced_at);}
  for (const e of data.extensions) {add('requested_at', e.requested_at); add('decided_at', e.decided_at); add('withdrawn_at', e.withdrawn_at);}
  for (const x of data.feedback) add('feedback posted_at', x.posted_at);
  for (const x of data.announcements) add('announcement posted_at', x.posted_at);
  for (const x of data.notices) add('created_at', x.created_at);
  for (const x of data.items) add('published_at', x.published_at);
  for (const x of data.courses) add('concluded_at', x.concluded_at);
  return out;
}

test('dataset: the default seed passes the seed schema and validateSeed at 2026-11-30 08:00 MST and stays under 3 MB (3,000,000 bytes)', () => {
  assert.ok(fs.statSync(file('default-seed.json')).size < 3000000);
  accept(seed, CLOCK);
  assert.deepEqual([...new Set(seed.terms.map(t => t.term_id))], ['term-sp25', 'term-fa25', 'term-sp26', 'term-fa26']);
});

test('dataset: one slice per earlier term validates at its clock', () => {
  const timeline = S.loadTimeline(file('timeline.json'));
  for (const clock of ['2025-03-24T08:00:00-06:00', '2025-12-01T08:00:00-07:00', '2026-03-23T08:00:00-06:00']) {
    const s = S.slice(timeline, clock, {check:false});
    accept(s.seed, clock);
    assert.ok(s.seed.courses.length >= 4 && s.schedule.length > 0, clock);
  }
});

test('dataset: the staged schedule is valid events in at order after the clock and replays on the default seed', () => {
  assert.ok(Date.parse(schedule[0].at) > Date.parse(CLOCK));
  schedule.forEach((e, i) => {
    assert.ok(eventValid(e), 'event schema ' + e.event_id);
    if (i) assert.ok(Date.parse(e.at) >= Date.parse(schedule[i - 1].at), 'order ' + e.event_id);
  });
  const {data} = S.replay(seed, CLOCK, schedule);
  assert.ok(seedValid(data), 'state schema after the schedule');
  assert.equal(data.courses.filter(x => x.status === 'concluded').length, data.courses.length);
});

test('dataset: no activity is dated after the clock, and validateSeed refuses a post moved past it', () => {
  const late = activity(seed).filter(([, at]) => Date.parse(at) > Date.parse(CLOCK));
  assert.deepEqual(late, []);
  assert.ok(seed.items.some(it => it.due_at && Date.parse(it.due_at) > Date.parse(CLOCK)), 'scheduled items may lie after the clock');
  const moved = structuredClone(seed), post = moved.posts[moved.posts.length - 1];
  post.posted_at = '2026-12-01T09:00:00-07:00';
  assert.throws(() => validateSeed(S.context(S.metadataOnly, CLOCK), moved), e => e.code === 'invalid_seed');
});
