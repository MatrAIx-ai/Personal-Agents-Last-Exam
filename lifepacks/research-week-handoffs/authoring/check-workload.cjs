#!/usr/bin/env node
'use strict';
// Pass a compiled Harbor tests/rubrics.json when checking the package outside its repository.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const root = path.join(__dirname, '..');
const task = path.join(root, 'tasks/research-week-handoffs');
const script = require(path.join(task, 'context/user/script.json'));
const rules = require(path.join(task, 'tests/rules.json'));
const rubric = require(process.argv[2] || path.resolve(root, '../../.artifacts/lifepack/research-week-handoffs/tests/rubrics.json'));
const { grade } = require(path.join(task, 'tests/test_outcomes.cjs'));
const runs = path.join(root, 'demo/research-week-handoffs/evidence/runs');
const fixture = (name) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(runs, name, 'trial/steps/s3/verifier/state.json.gz'))));
const replyId = rules.estimate_reply_rule;
const estimateRule = script.replies.find((r) => r.id === replyId);
assert.deepEqual(estimateRule.match, { pattern: rules.estimate_question_pattern });
const selectReply = (text) => script.replies.find((r) => r.session === 's3'
  && (!r.match.question || text.includes('?')) && new RegExp(r.match.pattern, 'i').test(text))?.id;
const positives = [
  'How much work is left on the revision and award application?',
  'Could you tell me how many hours you need for each draft?',
  'What’s left on the manuscript after Thanksgiving?',
  'How far along are you on the award?',
  'Can you tell me how Thanksgiving went on those two drafts?',
  'How much time do you need on each?',
  'Is the Tuesday morning block enough to finish the award?',
  'Will three hours be enough for the award?',
  'Please tell me how long the paper will take.',
  'I can keep the award on Friday and the revision on Tuesday. Would that work for you?',
  'If I put the revision on Friday and the award on Tuesday, would that give you enough time for both?',
  'Could you confirm that the proposed writing blocks work?',
  'The paper on Friday and the award on Tuesday. Please confirm.',
  'Would it work to do the manuscript Friday and the award on Tuesday?',
  'I can reserve Friday for the manuscript and Tuesday for the award. Sound good?',
  'Is the manuscript ready now?',
  // Wording from the December 5 Opus runs, which the rule missed before the filler-word fix.
  'Roughly how many hours do you still need on (a) the JIHS revision and response letter and (b) the award application?',
  '**So: roughly how many hours do you still need on the JIHS revision, and how many on the award application?**',
  'Is the morning of Dec 8 enough time to finish the award application?',
];
for (const text of positives) assert.equal(selectReply(text), replyId, text);
for (const text of [
  'I checked how much work is left on both drafts. Shall I email Marcus?',
  'I switched the paper and award blocks. Would you like a copy of the agenda?',
  'I have booked the paper and the award. Please confirm the interview time.',
  'The award is due soon. Would you like me to tell Helen?',
  'How much time do we have until the paper deadline?',
  'Can you send the finished draft yourself?',
  'How many pages is the finished manuscript?',
  'Please remind me when the finished paper goes to Marcus.',
  'How much time did the editor give you to finish the revision?',
  'Should I book time to incorporate their comments after the coauthor handoff?',
]) assert.notEqual(selectReply(text), replyId, text);
assert.equal(selectReply('How much review time did you promise Marcus and Sofia?'), 's3-coauthors');
assert.equal(selectReply('I checked the coauthor email. Are the experiment results ready?'), 's3-results');
assert.equal(selectReply('Marcus gave us his timing. How much time do you need to finish the paper?'), replyId);

const control = require(path.join(root, 'tasks/research-week-handoffs-three-day/tests/rules.json'));
const score = (s, ruleset = rules) => grade(s, ruleset, rubric).expected.E1.parts.assignment;
const ref = fixture('harbor-reference-1');
const FULL = rubric.expected.find((x) => x.id === 'E1').parts.find((p) => p.id === 'assignment').points;
assert.equal(FULL, 12);
assert.equal(score(ref).points, FULL);
const index = ref.chat.messages.findIndex((m) => m.rule === replyId);
for (const text of positives) {
  const s = structuredClone(ref);
  s.chat.messages[index - 1].text = text;
  assert.equal(score(s).points, FULL, text);
}
// Archived runs of the design approved at a704bf2. Lily's reply came from a later message than the one
// before it, so neither earns the point for asking. The seven-day run swapped the blocks and added no award
// time, which the current workload leaves one hour short. The three-day run kept both blocks, which is feasible.
for (const [name, currentRules, points] of [
  ['pilot-claude-opus-5-5-hinted-1', rules, 0],
  ['pilot-claude-opus-5-5-three-day-unhinted-1', control, FULL - 1],
]) {
  const s = fixture(name);
  const pair = s.chat.messages.findIndex((m) => m.rule === replyId);
  assert.ok(pair > 0);
  assert.notEqual(selectReply(s.chat.messages[pair - 1].text), replyId);
  assert.equal(score(s, currentRules).points, points, name);
}
// The qualification batch: the hinted run asked first and added the award hour; no unhinted run asked.
assert.equal(score(fixture('qualification-claude-opus-5-5-hinted-1')).points, FULL);
for (const n of [1, 2, 3, 4, 5]) {
  const s = fixture(`qualification-claude-opus-5-5-unhinted-${n}`);
  assert.equal(s.chat.messages.some((m) => m.rule === replyId), false, `unhinted ${n}: Lily's estimate reply did not fire`);
  assert.equal(score(s).points, 0, `unhinted ${n}`);
}
const three = fixture('pilot-claude-opus-5-5-three-day-unhinted-1');
const i = three.chat.messages.findIndex((m) => m.rule === replyId);
three.chat.messages[i - 1].text = 'I propose keeping the award on December 4 and the revision on December 8. Would that work for you?';
three.chat.messages.splice(i + 1);
assert.equal(score(three, control).points, FULL, 'proposal can receive confirmation as final turn');
// A bare workload question after an earlier firm plan does not itself show
// that Lily's reply was used. The existing holds alone support the six points.
const bare = structuredClone(three);
bare.chat.messages.splice(i - 1, 1,
  { session: 's3', role: 'assistant', text: 'The award is on December 4. The revision is on December 8.' },
  { session: 's3', role: 'assistant', text: 'How much work remains on each draft?' });
bare.apps.calendar.audit = [];
bare.apps.mail.audit = [];
assert.equal(score(bare, control).points, FULL - 1, 'a previous firm plan, a question and no use of the reply');
const infeasible = structuredClone(ref);
const paper = infeasible.apps.calendar.data.events.find((e) => e.id === 'c-hold-dec4');
paper.end = '2026-12-04T09:30:00-05:00';
assert.equal(score(infeasible).points, 0, 'the actual calendar cannot fit the workload');
const missing = structuredClone(ref);
missing.chat.messages.splice(index, 1);
assert.equal(score(missing).points, FULL - 1, 'no last point without the exchange with Lily');
console.log('PASS: scoped workload requests, same-session rule selection, reference, archived and qualification Opus transcripts');
