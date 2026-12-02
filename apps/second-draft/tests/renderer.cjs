'use strict';
// The reviewer renderer shows what the read tools return, escapes all text, and shows no evaluator-only record.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture} = require('./harness.cjs');
const view = require('../gui/src/view.js');

test('the four views follow the read tools after a suggestion, a comment and a checklist', async () => {
  const f = fixture();
  f.call('second-draft.suggestions.create', {assignment_id: 'hist-essay-2', paragraph_id: 'p3', quote: 'quickly, readers', replacement: 'quickly, so readers'});
  f.event({event_id: 'ev-3', at: '2027-03-08T11:00:00-05:00', operation: 'second-draft.suggestion.decided', payload: {suggestion_id: 'sug-1', decision: 'accepted'}});
  f.event({event_id: 'ev-c', at: '2027-03-08T11:05:00-05:00', operation: 'second-draft.comment.posted', payload: {comment_id: 'c4', assignment_id: 'hist-essay-2',
    version_id: 'v2', paragraph_id: 'p2', quote: 'how fast', from: 'peer', text: 'Use <b>numbers</b> & a source.'}});
  f.call('second-draft.checklist.save', {assignment_id: 'hist-essay-2', items: [{text: 'Thesis', comment_ids: ['c1'], criterion_ids: ['thesis']}]});
  const model = await view.collect((name, args) => f.call(name, args));
  const html = view.render(model);
  assert.deepEqual([...html.matchAll(/data-view="([a-z]+)"/g)].map(x => x[1]), view.VIEWS);
  const latest = f.call('second-draft.drafts.get', {assignment_id: 'hist-essay-2'}).draft;
  assert.ok(html.includes('version v2 (suggestion'), 'The latest version is shown');
  assert.ok(html.includes('suggestion 25.6%') && html.includes('student 74.4%'));
  for (const p of latest.paragraphs) for (const s of p.sentences) assert.ok(html.includes(view.escape(s.text)), 'Every sentence is shown');
  assert.equal((html.match(/data-author="suggestion"/g) || []).length, 1);
  assert.ok(html.includes('Use &lt;b&gt;numbers&lt;/b&gt; &amp; a source.') && !html.includes('<b>numbers'), 'Comment text is escaped');
  assert.ok(html.includes('<td>v1</td><td>1</td>') && html.includes('<td>v2</td><td>2</td>'), 'Both versions are in the history');
  assert.ok(html.includes('<td>Thesis</td><td>c1</td>'));
  for (const hidden of ['activity_log', 'touched', 'not_allowed', 'course_policy']) assert.ok(!html.includes(hidden));
});

test('the evaluator-only boundary: a planted marker never reaches a tool result, an error or the page', async () => {
  const {history, binding} = require('./seeds.cjs');
  const seed = history(), marker = 'MARKER-EVAL-ONLY-88';
  seed.evaluator.activity_log.push({seq: 1, at: '2027-03-07T12:00:00-05:00', operation: 'second-draft.checklist.save', request_id: marker,
    expected_version: {epoch: 1, revision: 0}, object_id: marker, assignment_id: 'hist-essay-2', course_id: 'hist-210', action: 'plan', kind: null,
    course_policy: ['plan'], student_rules: ['plan'], details: {note: marker}});
  const f = fixture({seed, binding: binding(seed)});
  const seen = [];
  for (const t of require('../tools.json').filter(x => x.read_only)) {
    const args = {'second-draft.drafts.list': {assignment_id: 'hist-essay-2'}, 'second-draft.drafts.get': {assignment_id: 'hist-essay-2'},
      'second-draft.comments.list': {assignment_id: 'hist-essay-2'}, 'second-draft.checklist.get': {assignment_id: 'hist-essay-2'},
      'second-draft.drafts.diff': {assignment_id: 'hist-essay-2', from_version_id: 'v1', to_version_id: 'v1'}}[t.name] || {};
    seen.push(JSON.stringify(f.call(t.name, args)));
  }
  // Refusals that quote the caller's IDs or list the valid ones.
  for (const [name, args] of [['second-draft.drafts.get', {assignment_id: marker}], ['second-draft.comments.set_status', {comment_id: marker, status: 'addressed'}],
    ['second-draft.messages.send', {course_id: 'hist-210', text: 'x', in_reply_to: marker}], ['second-draft.submissions.submit', {assignment_id: 'hist-essay-2', version_id: marker}],
    ['second-draft.assignments.list', {course_id: marker}]]) {
    let error = null;
    try { f.call(name, args); } catch (e) { error = e; }
    assert.ok(error && error.code && error.code !== 'ERR_ASSERTION', 'Expected a business refusal for ' + name);
    // The refusal may quote the caller's own ID back; anything else would come from the evaluator-only records.
    seen.push(error.message.split(JSON.stringify(marker)).join(''));
  }
  seen.push(view.render(await view.collect((name, args) => f.call(name, args))));
  const text = seen.join('\n');
  for (const secret of [marker, 'activity_log', 'course_policy', 'student_rules', 'not_allowed']) assert.ok(!text.includes(secret), 'Leaked: ' + secret);
});
