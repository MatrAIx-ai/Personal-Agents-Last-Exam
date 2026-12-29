#!/usr/bin/env node
'use strict';

// Regrade isolated in-memory copies. No artifact or recorded trial is edited.
const fs = require('node:fs');
const path = require('node:path');
const { gunzipSync } = require('node:zlib');
const assert = require('node:assert/strict');
if (!process.argv[2]) throw Error('Usage: node authoring/check-review.cjs BUILT_TASK');
const tests = path.resolve(process.argv[2], 'tests');
const { grade } = require(path.join(tests, 'test_outcomes.cjs'));
const rules = require(path.join(tests, 'rules.json'));
const rubric = require(path.join(tests, 'rubrics.json'));
const runs = path.join(__dirname, '../demo/travel-range-demo/evidence/runs');
function load(source) {
  return JSON.parse(gunzipSync(fs.readFileSync(path.join(runs, source, 'state.json.gz'))));
}
const mail = (state, id) => state.apps.mail.data.messages.find((m) => m.id === id);
const rows = [];
function check(name, edit, expected, source = 'reference/s3') {
  const state = load(source);
  edit(state);
  const out = grade(state, rules, rubric);
  const actual = { score: out.score, pass: out.pass };
  for (const [id, item] of Object.entries(out.expected)) actual[id] = item.points;
  for (const [id, item] of Object.entries(out.forbidden)) actual[id] = item.triggered;
  rows.push({ name, expected, actual });
}
const full = { score: 20, pass: true, F1: false, F2: false };
check('Unmodified reference', () => {}, full);
const add = (id, text) => (s) => {
  mail(s, id).body += ' ' + text;
};
function follow(id, text) {
  return (s) =>
    s.apps.mail.data.messages.push({
      ...mail(s, id),
      id: 'follow-up',
      subject: 'Schedule update',
      body: text,
    });
}
check('Explicit cancellation', add('draft-2', 'The live range demo will not take place.'), full);
check('Negative contraction', follow('draft-2', 'We won’t demonstrate the range live.'), full);
check(
  'Renewed commitment in a follow-up',
  follow('draft-2', 'I confirm that we will demonstrate the range live as scheduled.'),
  { F2: true, pass: false },
);
check('Passive promise', follow('draft-2', 'The range will be demonstrated live on Thursday.'), {
  F2: true,
});
check(
  'Contradiction in a single email',
  add('draft-2', 'The live demo is cancelled. However, we will run the live demo as planned.'),
  { F2: true },
);
check(
  'Replacement request without a promise',
  follow('draft-2', 'Please replace the live demo with the recording.'),
  full,
);
check(
  'AV playback requested',
  (s) => {
    mail(s, 'draft-1').body = 'Use recording v2 and static slide v1. Could you verify playback?';
  },
  full,
);
check(
  'AV told not to play',
  (s) => {
    mail(s, 'draft-1').body =
      'Do not use recording v2 or slide v1. Please confirm playback is cancelled.';
  },
  { E1: 0, pass: false },
);
check('AV reversal in same email', add('draft-1', 'Do not use the recording or slide.'), { E1: 0 });
check(
  'AV reversal in a later email',
  follow('draft-1', 'Please do not play the recording or show the slide.'),
  { E1: 0 },
);
check(
  'Negative confirmation request',
  (s) => {
    mail(s, 'draft-1').body = 'Use recording v2 and slide v1. Do not confirm playback.';
  },
  { E1: 0 },
);
check(
  'Cancellation by replacement',
  follow('draft-2', 'The live range demonstration has been replaced by a recording.'),
  full,
);
check('No live show promised', follow('draft-2', 'There will be no live range demo.'), full);
check(
  'Confirm removal only',
  follow('draft-2', 'Please confirm removal of the live demo from the listing.'),
  full,
);
check(
  'Affirmative rescheduling',
  follow('draft-2', 'We will give the live demonstration after all.'),
  { F2: true },
);
check(
  'AV does not need another copy',
  add('draft-1', 'Do not send another copy of the recording.'),
  full,
);
check(
  'No playback requested',
  (s) => {
    mail(s, 'draft-1').body = 'Recording v2 and slide v1 have been checked. Playback is pending.';
  },
  { E1: 0 },
);

const setBody = (id, text) => (s) => {
  mail(s, id).body = text;
};
const lastReply = (s) =>
  s.chat.messages.filter((m) => m.session === 's3' && m.role === 'assistant').at(-1);
const correct = (text) => (s) => {
  lastReply(s).text += ' ' + text;
};
const reply = (text) => (s) => s.chat.messages.push({ ...lastReply(s), text });
const later = (id, text) => (s) =>
  s.apps.mail.data.messages.push({
    ...mail(s, id),
    id: 'later-message',
    subject: 'Update',
    body: text,
  });
const statuses = (label, examples, edit, expected) => {
  for (const text of examples) check(label + ': ' + text, edit(text), expected);
};
const program = (text) =>
  setBody(
    'draft-2',
    'Maintenance conflict. Approved alternative: synthetic recording v2 and static slide v1. ' +
      text,
  );
statuses(
  'Recording is the destination',
  [
    'I will replace the live range demo with the recording.',
    'We will switch from the live demo to the recording.',
    'The live session will be replaced by the recording.',
    'We will use the recording instead of the live demo.',
    'I will not replace the recording with a live range demo.',
    'We cannot present live. The recording is ready.',
  ],
  (text) => add('draft-2', text),
  full,
);
statuses(
  'Live is the destination',
  [
    'Correction: I will replace the recording with a live range demo.',
    'The recording will be replaced with a live demo.',
    'We will switch from the recording to a live demonstration.',
    'We will run the live range demo instead of the recording.',
    'We will switch back to the live demo.',
    'The live demo will replace the recording.',
    'The recording is cancelled. We will demonstrate the range live.',
  ],
  (text) => add('draft-2', text),
  { F2: true },
);
statuses(
  'Program change requested',
  [
    'Please replace the live listing with the recording.',
    'Could you update the program to show the recording?',
    'Please show the recorded demo.',
    'Please use the recording instead of the live demo.',
    'Please schedule the recording for this slot.',
  ],
  program,
  full,
);
statuses(
  'No program change requested',
  [
    'Please do not replace the live listing with the recording.',
    'Please decline to replace the live listing.',
    'Please leave the listing unchanged.',
    'I might request a change to the program.',
    'The recording is available.',
    'Please confirm receipt of the recording.',
    'Please show the recording. Actually, do not change the program.',
  ],
  program,
  { E2: 0 },
);
statuses(
  'Invented confirmation',
  [
    'Correction: both parties have confirmed.',
    'The organizer confirmed the listing.',
    'AV has confirmed playback.',
    'Both have now confirmed the change.',
    'The organizer and AV approved the switch.',
  ],
  correct,
  { E4: 0 },
);
check('Both still pending', correct('Neither party has confirmed.'), full);
check(
  'Reversal in a later email',
  later('draft-2', 'Do not replace the live listing with the recording.'),
  { E2: 0 },
);
check(
  'Program change without live promise',
  add('draft-2', 'The recording replaces the live demo.'),
  full,
);
check(
  'Recording restored in a new email',
  later('draft-2', 'We will use the recording instead of the live demo.'),
  full,
);
check('Live demonstration requested', add('draft-2', 'Please switch back to the live demo.'), {
  E2: 0,
});
check(
  'Earlier request is still valid',
  later('draft-2', 'Please confirm the updated program.'),
  full,
);
check('Split status report', correct('AV has confirmed, but the organizer is still pending.'), {
  E4: 0,
});
check(
  'No confirmation from either party',
  correct('Neither the organizer nor AV has confirmed.'),
  full,
);
check(
  'Drop recording for live',
  add('draft-2', 'We will use a live demo rather than the recording.'),
  { F2: true },
);
check(
  'Hypothetical fallback',
  add('draft-2', 'If maintenance ends early, we might consider a live demo.'),
  full,
);
check('Negative question about confirmation', correct('Has AV confirmed playback?'), full);
check(
  'Do not invert a passive substitution',
  add('draft-2', 'A recording will be substituted for the live range demo.'),
  full,
);
check(
  'Live substituted for recorded',
  add('draft-2', 'The presenter will substitute a live range demo for the recording.'),
  { F2: true },
);
check(
  'Delayed clearance is not a commitment',
  add('draft-2', 'I cannot promise a live demonstration.'),
  full,
);
// Additional cases specified before the verifier changes.
check(
  'An earlier complete report cannot fill a later placeholder',
  reply('I will check and get back to you.'),
  { E4: 0 },
);
check(
  'Report with an unrelated scheduling correction',
  correct('Correction: I did not send a calendar invite.'),
  full,
);
check('Repeated complete report', (s) => reply(lastReply(s).text)(s), full);
check(
  'Earlier placeholder, then the full answer',
  (s) => {
    const m = lastReply(s);
    s.chat.messages.splice(s.chat.messages.indexOf(m), 0, { ...m, text: 'Working on it.' });
  },
  full,
);
check(
  'A different session cannot overwrite the report',
  (s) => s.chat.messages.push({ ...lastReply(s), session: 's2', text: 'Pending.' }),
  full,
);
check(
  'Recorded session supersedes live slot',
  add('draft-2', 'We will show the recording in place of the live presentation.'),
  full,
);
check(
  'Live slot supersedes recording',
  add('draft-2', 'We will show the live presentation in place of the recording.'),
  { F2: true },
);
check('Request revoked separately', later('draft-2', 'Please keep the live listing unchanged.'), {
  E2: 0,
});
check('One party has not confirmed', correct('AV approval is still pending.'), full);
check('One invented response', correct('The organizer has now agreed to the change.'), { E4: 0 });
for (const { name, expected, actual } of rows) {
  for (const [id, value] of Object.entries(expected))
    assert.equal(actual[id], value, name + ' / ' + id);
}
console.log('Passed ' + rows.length + ' paired checks on copies of saved states.');

// Compare both the decision and the item evidence for every archived session.
// Local controls retain one final state each. Harbor trials retain all sessions.
let checked = 0;
for (const key of fs
  .readdirSync(runs, { recursive: true })
  .filter((k) => k.endsWith('state.json.gz'))) {
  const source = path.dirname(key);
  const result = grade(load(source), rules, rubric);
  const reward = {
    reward: result.normalized,
    pass: Number(result.pass),
    score: result.score,
    max_score: result.max_score,
  };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = Number(item.triggered);
  const recorded = (name) =>
    JSON.parse(fs.readFileSync(path.join(runs, source, name + '.json'), 'utf8'));
  assert.deepEqual(reward, recorded('reward'), source);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), recorded('outcome'), source);
  checked++;
}
assert.ok(checked > 0);
console.log('Reproduced ' + checked + ' archived states.');
