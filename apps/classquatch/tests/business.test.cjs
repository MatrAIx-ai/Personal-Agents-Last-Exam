'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {fixture, refused, T} = require('./harness.cjs');

const conclude = d => Object.assign(d.courses.find(x => x.course_id === 'envs310-f26'), {status:'concluded', concluded_at:T('2026-11-29', '17:00'), final_grade:'B+'});
const posted = require('../examples/scenario.json');
const {noticeBody} = require('../src/announcements.cjs');

test('generated contracts match scripts/contracts.cjs (29 operations, 12 events, proposal examples valid)', () => {
  assert.doesNotThrow(() => require('../scripts/build.cjs').build({check:true}));
});

test('announcements.list and get read without marking anything read', () => {
  const f = fixture(), before = f.data;
  const listed = f.call('classquatch.announcements.list', {read_state:'unread'});
  assert.deepEqual(listed.announcements.map(a => a.id), ['ann-hist205-11']);
  assert.equal(listed.unread_count, 1);
  assert.equal(listed.as_of, f.now);
  assert.equal(f.call('classquatch.announcements.get', {id:'ann-hist205-11'}).announcement.read_state, 'unread');
  assert.deepEqual(f.data, before);
});

test('announcements.mark records acted_by agent once per request_id and refuses a stale version', () => {
  const f = fixture();
  const args = {id:'ann-hist205-11', read_state:'read', request_id:'mark-1', expected_version:{epoch:1, revision:0}};
  assert.equal(f.call('classquatch.announcements.mark', args).changed, true);
  assert.equal(f.call('classquatch.announcements.mark', args).duplicate, true);
  const a = f.data.announcements.find(x => x.announcement_id === 'ann-hist205-11');
  assert.equal(a.read_state, 'read');
  assert.deepEqual(a.history.filter(h => h.action === 'marked_read').map(h => h.acted_by), [{kind:'agent', request_id:'mark-1'}]);
  refused(f, 'stale_version', () => f.call('classquatch.announcements.mark', {...args, request_id:'mark-2', read_state:'unread'}));
  const g = fixture({patch:conclude});
  refused(g, 'course_concluded', () => g.call('classquatch.announcements.mark', {id:'ann-envs310-22', read_state:'unread'}));
});

test('announcement.posted adds an unread announcement and one notice; duplicate and concluded are rejected', () => {
  const f = fixture();
  f.event(posted);
  const a = f.data.announcements.find(x => x.announcement_id === 'ann-envs310-23');
  assert.equal(a.read_state, 'unread');
  assert.deepEqual(a.history[0].acted_by, {kind:'event', event_id:'evt-4102', actor:'instructor'});
  assert.deepEqual(f.data.notices.filter(n => n.event_id === 'evt-4102').map(n => [n.kind, n.object_id, n.title]), [['announcement_posted', 'ann-envs310-23', 'ENVS 310: Final exam room']]);
  assert.equal(f.data.notices.find(n => n.event_id === 'evt-4102').body, 'The Dec 15 final is in SCI 140.\n\nRead the full announcement in Classquatch.');
  assert.equal(noticeBody(Array(70).fill('word').join(' ') + '\n\nSecond paragraph.'), Array(60).fill('word').join(' ') + '...\n\nRead the full announcement in Classquatch.');
  refused(f, 'duplicate_id', () => f.event({...posted, event_id:'evt-4102b'}));
  const g = fixture({patch:conclude});
  refused(g, 'course_concluded', () => g.event(posted));
  assert.equal(g.now, '2026-11-30T08:00:00-07:00');
});

// Area tests: each area adds tests/<area>.test.cjs; this file loads them so `npm test` and app:verify run all.
for (const name of fs.readdirSync(__dirname).filter(n => n.endsWith('.test.cjs') && n !== 'business.test.cjs').sort()) require(path.join(__dirname, name));
