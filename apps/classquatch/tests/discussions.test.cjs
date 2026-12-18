'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused, T} = require('./harness.cjs');

const W14 = 'dsc-hist205-w14';
const GET = 'classquatch.discussions.get', POST = 'classquatch.discussions.post', EDIT = 'classquatch.discussions.edit', DELETE = 'classquatch.discussions.delete';
const topic = f => f.call(GET, {id:W14}).topic;
const stored = (f, id) => f.data.posts.find(p => p.post_id === id);
// Twelve more classmates, so the Week 14 thread holds the proposal's 14 classmate posts.
const fourteen = d => {
  for (let i = 10; i < 22; i++) {
    const at = T('2026-11-29', '09:' + i);
    d.posts.push({post_id:'post-w14-c' + i, topic_id:W14, author_role:'classmate', author_participant_id:null, author_name:'Student ' + i, parent_post_id:null,
      text:'Point ' + i, posted_at:at, deleted:false, deleted_at:null, edited_after_due:false, revisions:[],
      history:[{at, action:'posted', acted_by:{kind:'event', event_id:'seed-c' + i, actor:'classmate'}, detail:null}]});
  }
};
const classmate = (at, id, parent, extra = {}) => ({event_id:'evt-' + id, at, operation:'classquatch.discussion.classmate_posted',
  payload:{post_id:id, topic_id:W14, author:'Ravi Mendez', ...(parent ? {parent_post_id:parent} : {}), text:'Did prior appropriation help Arizona?', ...extra}});
const wednesday = f => {f.advance(T('2026-12-02', '21:00')); return f.call(POST, {id:W14, text:'Fair only where water was scarce enough to need order.', request_id:'w14-initial'}).id;};

test('W2: post_first hides 14 classmate posts until her on-time initial post (acted_by agent); a second initial post and blank text are refused', () => {
  const f = fixture({patch:fourteen});
  const before = topic(f);
  assert.equal(before.prompt, 'Was "first in time, first in right" fair to later settlers?');
  assert.deepEqual([before.hidden_posts, before.posts.length, before.initial.checkpoint_status], [14, 0, 'not_posted']);
  const id = wednesday(f);
  const after = topic(f);
  assert.deepEqual([after.hidden_posts, after.posts.filter(p => !p.mine).length, after.initial.checkpoint_status, after.initial.post_id], [0, 14, 'on_time', id]);
  assert.deepEqual([after.replies.counted, after.replies.required, after.item_status], [0, 2, 'submitted']);
  assert.deepEqual(stored(f, id).history[0].acted_by, {kind:'agent', request_id:'w14-initial'});
  refused(f, 'initial_post_exists', () => f.call(POST, {id:W14, text:'Second try'}));
  refused(f, 'invalid_text', () => f.call(POST, {id:W14, text:'   ', parent_post_id:'post-hist205-w14-june'}));
});

test('W2: a reply counts when it answers a classmate by the replies due date; a reply to her own post does not; later ones are late; after the lock topic_locked', () => {
  const f = fixture();
  const mine = wednesday(f);
  const onTime = f.call(POST, {id:W14, text:'Order mattered more than fairness.', parent_post_id:'post-hist205-w14-june'}).post;
  const own = f.call(POST, {id:W14, text:'Adding a source.', parent_post_id:mine}).post;
  f.advance(T('2026-12-07', '08:00'));
  const late = f.call(POST, {id:W14, text:'Predictable, yes, but for whom?', parent_post_id:'post-hist205-w14-june'}).post;
  assert.deepEqual([onTime, own, late].map(p => [p.counted, p.late]), [[true, false], [false, false], [false, true]]);
  const t = topic(f);
  assert.deepEqual([t.replies.counted, t.replies.late], [1, 1]);
  f.advance(T('2026-12-10', '08:00'));
  refused(f, 'topic_locked', () => f.call(POST, {id:W14, text:'Too late', parent_post_id:'post-hist205-w14-june'}));
});

test('W2 modify: edits keep revisions and mark edited_after_due past the checkpoint; a topic without edits and a locked topic refuse them', () => {
  const f = fixture();
  const id = wednesday(f);
  const first = f.call(EDIT, {id, text:'Fair where water was scarce.'});
  assert.deepEqual([first.edited_after_due, first.revision_count], [false, 1]);
  f.advance(T('2026-12-03', '09:00'));
  const late = f.call(EDIT, {id, text:'Fair where water was scarce, not elsewhere.'});
  assert.deepEqual([late.edited_after_due, late.revision_count], [true, 2]);
  const p = stored(f, id);
  assert.equal(p.revisions[0].text, 'Fair only where water was scarce enough to need order.');
  assert.equal(topic(f).posts.find(x => x.id === id).edited, true);
  const g = fixture({patch:d => {d.items.find(x => x.item_id === W14).discussion.allow_edits = false;}});
  const fixed = wednesday(g);
  refused(g, 'not_permitted', () => g.call(EDIT, {id:fixed, text:'Edits are off'}));
  f.advance(T('2026-12-10', '08:00'));
  refused(f, 'topic_locked', () => f.call(EDIT, {id, text:'After the lock'}));
});

test('W2 cancel: delete before the due date leaves a placeholder that stops counting; has_replies, then locked_after_due on Thursday', () => {
  const f = fixture();
  const first = wednesday(f);
  assert.equal(f.call(DELETE, {id:first}).outcome, 'deleted');
  const placeholder = topic(f).posts.find(x => x.id === first);
  assert.deepEqual([placeholder.deleted, placeholder.text, placeholder.counted, topic(f).initial.checkpoint_status], [true, '', false, 'deleted']);
  assert.equal(stored(f, first).revisions[0].text, 'Fair only where water was scarce enough to need order.');
  const second = f.call(POST, {id:W14, text:'Second version.', request_id:'w14-second'}).id;
  f.event(classmate(T('2026-12-02', '22:00'), 'post-w14-ravi-r', second));
  refused(f, 'has_replies', () => f.call(DELETE, {id:second}));
  f.advance(T('2026-12-03', '08:00'));
  refused(f, 'locked_after_due', () => f.call(DELETE, {id:second}));
});

test('discussion.classmate_posted adds a classmate reply (evt-4110 shape) after her student.acted post; unknown topic and the lock reject it', () => {
  const f = fixture();
  f.event({event_id:'evt-w14-noor', at:T('2026-12-02', '21:00'), operation:'classquatch.student.acted',
    payload:{kind:'discussion_post', post_id:'post-hist205-w14-noor', topic_id:W14, text:'Fair only where water was scarce.'}});
  assert.deepEqual(stored(f, 'post-hist205-w14-noor').history[0].acted_by, {kind:'event', event_id:'evt-w14-noor', actor:'student'});
  f.event(classmate(T('2026-12-03', '19:42'), 'post-hist205-w14-ravi-2', 'post-hist205-w14-noor'));
  const reply = topic(f).posts.find(x => x.id === 'post-hist205-w14-ravi-2');
  assert.deepEqual([reply.author_name, reply.parent_post_id, reply.mine, reply.counted], ['Ravi Mendez', 'post-hist205-w14-noor', false, null]);
  assert.deepEqual(stored(f, 'post-hist205-w14-ravi-2').history[0].acted_by, {kind:'event', event_id:'evt-post-hist205-w14-ravi-2', actor:'classmate'});
  refused(f, 'not_found', () => f.event(classmate(T('2026-12-04', '10:00'), 'post-x', null, {topic_id:'dsc-missing'})));
  refused(f, 'topic_locked', () => f.event(classmate(T('2026-12-10', '10:00'), 'post-y', 'post-hist205-w14-noor')));
});

test('discussion seed validator: the default seed passes; a second live initial post in a topic is invalid_seed', () => {
  assert.doesNotThrow(() => fixture());
  assert.throws(() => fixture({patch:d => {
    const extra = structuredClone(d.posts.find(p => p.post_id === 'post-hist205-w13-noor'));
    d.posts.push(Object.assign(extra, {post_id:'post-hist205-w13-noor-2'}));
  }}), e => e.code === 'invalid_seed');
});
