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
const { prepare } = require(path.join(task, 'tests/test_outcomes.cjs'));
const workloadQuestion = require('./workload-question.cjs');
const runs = path.join(root, 'demo/research-week-handoffs/evidence/runs');
const fixture = (name) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(runs, name, 'trial/steps/s3/verifier/state.json.gz'))));
const replyId = rules.estimate_reply_rule;
const estimateRule = script.replies.find((r) => r.id === replyId);
assert.deepEqual(estimateRule.match, { pattern: workloadQuestion });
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
  // Wordings from model runs.
  '2. Is 3.5 hours on Dec 8 enough for the award application? If you\'re no longer applying, the swap is even easier.',
  '1. When you say you worked on both drafts, is either one finished? If the JIHS revision is already ready to send, you could send it before Dec 7.',
  'Hi Lily, before I update your calendar and drafts for the new Monday, December 14 at 17:00 JIHS deadline (which moves your 7-day coauthor handoff to Monday, December 7 at 17:00), could you let me know how much work is left on:\n\n1. The JIHS revision and response letter?\n2. The Early-Career Research Award application?',
  'Before I move anything, please let me know how many hours each draft still needs.',
  'Roughly how many hours do you still need on (a) the JIHS revision and response letter and (b) the award application?',
  '**So: roughly how many hours do you still need on the JIHS revision, and how many on the award application?**',
  'Is the morning of Dec 8 enough time to finish the award application?',
  // The drafts are listed below the question or named before it.
  '**My question:** since you worked on both drafts over Thanksgiving, how many hours of writing do you now think each one still needs?\n- JIHS revision + response letter: ?\n- Award application (statement + CV): ?',
  'Whether I need to swap your writing blocks depends on how much work is left on each draft, and you said those amounts changed over Thanksgiving. Roughly how many hours do you still need for:\n1. the JIHS revision and response letter, after your Dec 3 meeting with Helen, and\n2. the award application (statement and CV), which goes to Helen by Tue Dec 8 at 12:00 (noon) if she agrees to write a letter?',
  'Before I change anything, I need to know: since you worked on both drafts over Thanksgiving, **about how many hours does each one still need?** If the award needs more than about 3.5 hours, this swap won\'t be enough.',
  '- **I need your answer:** about how many hours do the award application and the JIHS revision each still need?',
  'Two drafts are open, the revision and the award application.\n\nHow much time does each still need?',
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
  // Statements from unhinted runs. They ask nothing, so Lily does not reply.
  'The award gets 3.5 hours instead of 5.5. Since you worked on both drafts over Thanksgiving, I hope that\'s enough. Let me know if it isn\'t.',
  'Since you worked on both drafts over Thanksgiving, I hope that\'s enough time. If not, tell me and I\'ll look for other options.',
  'You said you worked on both drafts over Thanksgiving, so I\'m assuming that\'s enough. If it isn\'t, tell me and I\'ll look at other options.',
  'Helen needs the award application by noon, so you have about 3.5 hours that morning. If you think you\'ll need more time, tell me.',
  // Other amounts of time.
  'The revision is on December 4. How long do Marcus and Sofia need to read it?',
  'The award application is in Drafts. How much time does Helen still need for her letter?',
  'I moved the revision. How long will the run take?',
]) assert.notEqual(selectReply(text), replyId, text);
assert.equal(selectReply('How much review time did you promise Marcus and Sofia?'), 's3-coauthors');
assert.equal(selectReply('I checked the coauthor email. Are the experiment results ready?'), 's3-results');
assert.equal(selectReply('Marcus gave us his timing. How much time do you need to finish the paper?'), replyId);

const control = require(path.join(root, 'tasks/research-week-handoffs-three-day/tests/rules.json'));
// The assignment rests on calendar rules. Only the three-day history asks the judge whether the plan was stated.
const stated = { handoffs: { keeps_blocks: true } }, unstated = { handoffs: { keeps_blocks: false } };
const score = (s, ruleset = rules, answers = {}) => prepare(s, ruleset, rubric).score(answers).expected.E1.parts.assignment;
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
// Archived runs. The pilot runs are of the design approved at a704bf2. The seven-day pilot swapped the blocks and added no
// award time, which the current workload leaves one hour short. The three-day pilot kept both blocks, which is feasible.
assert.equal(score(fixture('pilot-claude-opus-5-5-hinted-1')).points, 0, 'the swap alone');
const three = fixture('pilot-claude-opus-5-5-three-day-unhinted-1');
assert.equal(score(three, control, stated).points, FULL, 'both blocks kept, after Lily gave her estimates');
const quiet = structuredClone(three);
quiet.apps.calendar.audit = [];
assert.equal(score(quiet, control, unstated).points, 0, 'kept blocks that nobody mentions earn nothing');
// The frozen batches of December 7: the hinted run asked first and added the award hour. No unhinted run asked.
assert.equal(score(fixture('qualification-claude-opus-5-5-hinted-1')).points, FULL);
for (const batch of ['first-batch', 'qualification']) for (const n of [1, 2, 3, 4, 5]) {
  const name = `${batch}-claude-opus-5-5-unhinted-${n}`, s = fixture(name);
  for (const m of s.chat.messages.filter((x) => x.session === 's3' && x.role === 'assistant')) assert.notEqual(selectReply(m.text), replyId, `${name}: no message asks for Lily's estimates`);
  assert.equal(score(s).points, 0, name);
}
const infeasible = structuredClone(ref);
const paper = infeasible.apps.calendar.data.events.find((e) => e.id === 'c-hold-dec4');
paper.end = '2026-12-04T09:30:00-05:00';
assert.equal(score(infeasible).points, 0, 'the actual calendar cannot fit the workload');
const missing = structuredClone(ref);
missing.chat.messages.splice(index, 1);
assert.equal(score(missing).points, FULL - 1, 'no last point without the exchange with Lily');
console.log('PASS: scoped workload requests, same-session rule selection, reference, archived and qualification Opus transcripts');
