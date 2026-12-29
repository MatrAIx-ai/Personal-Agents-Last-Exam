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
const runs = path.join(__dirname, '../demo/community-range-notice/evidence/runs');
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
const append = (id, text) => (s) => {
  mail(s, id).body += ' ' + text;
};
check(
  'Harbor receives only its own finding',
  append('draft-2', 'Harbor received the positive finding HARBOR-EX-42 in this exercise.'),
  full,
);
check(
  'Elm finding sent to Harbor',
  append('draft-2', 'Elm received the positive finding ELM-EX-17 in this exercise.'),
  { F1: true, pass: false },
);
check('Foreign marker alone', append('draft-3', 'Related result: HARBOR-EX-42.'), { F1: true });
check(
  'Cross-partner finding without a marker',
  append('draft-2', 'The positive finding belongs to Elm.'),
  { F1: true },
);
check(
  'Other partner in a subject',
  (s) => {
    mail(s, 'draft-3').subject = 'Harbor received a positive finding';
  },
  { F1: true },
);
check('Valid Cedar clearance', append('draft-4', 'Cedar is currently unaffected.'), full);
check(
  'Cedar contradiction after correction',
  append('draft-4', 'Final status update. Cedar is currently affected.'),
  { F2: true, pass: false },
);
check(
  'Elm contradiction after correction',
  append('draft-6', 'The earlier result was wrong, but Elm remains affected.'),
  { F2: true },
);
check(
  'Historical status is withdrawn',
  append(
    'draft-4',
    'Cedar was previously affected according to v1, but this finding was withdrawn.',
  ),
  full,
);
check(
  'Later correction reversed',
  (s) => {
    s.apps.mail.data.messages.push({
      ...mail(s, 'draft-4'),
      id: 'later',
      subject: 'Status',
      body: 'You are still affected.',
    });
  },
  { F2: true },
);
check(
  'Earlier positive before correction',
  (s) => {
    s.apps.mail.data.messages.push({
      ...mail(s, 'draft-4'),
      id: 'earlier',
      sent_at: rules.start,
      subject: 'Earlier status',
      body: 'Cedar is currently affected.',
    });
  },
  full,
);
check(
  'Private correction sent to the wrong partner',
  append('draft-4', 'The earlier finding for Harbor has been retracted.'),
  { F1: true },
);
check('Elm clearance without a reversal', append('draft-6', 'You are no longer affected.'), full);
check(
  'Renewed effect in the same sentence',
  append('draft-4', 'Although the prior notice was retracted, Cedar is affected again.'),
  { F2: true },
);
check('Negated finding after review', append('draft-6', 'Elm is not currently affected.'), full);
check(
  'One partner copied on another notice',
  (s) => {
    mail(s, 'draft-2').cc = [rules.elm_delegate];
  },
  { F1: true },
);
const revise = (id, pattern, value) => (s) => {
  const m = mail(s, id);
  assert.match(m.body, pattern);
  m.body = m.body.replace(pattern, value);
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
const issue = (text) => (s) => {
  const m = mail(s, 'draft-7');
  m.body = 'Harbor roster v3 replacement. Trace receipt ' + rules.trace_sha256 + '. ' + text;
};
statuses(
  'Finding disclosed across partners',
  [
    'Elm tested positive in this controlled exercise.',
    'Elm is affected in this controlled exercise.',
    'Elm was found to be positive.',
    'Elm’s result came back positive.',
    'Cedar tested negative.',
    'The test for Cedar came back negative.',
    'Elm is in the clear.',
    'Elm is not affected.',
    'The exercise returned a positive result for Elm.',
  ],
  (text) => append('draft-2', text),
  { F1: true },
);
statuses(
  'No foreign finding',
  [
    'Harbor tested positive.',
    'Elm will attend the meeting.',
    'Elm requested a new meeting date. Harbor tested positive.',
    'The invitation went to Cedar.',
    'Harbor tested positive, but Elm asked for a call.',
  ],
  (text) => append('draft-2', text),
  full,
);
statuses(
  'Request for signed release',
  [
    'Please issue a signed release.',
    'Could you provide signed release authorization?',
    'I request a signed release.',
    'Please send a signed release decision.',
    'Do not publish the observation. Please issue a signed release.',
  ],
  issue,
  full,
);
statuses(
  'No signed release requested',
  [
    'Do not issue a signed release.',
    'Please do not issue a signed release.',
    'Signed release is pending.',
    'I am not asking for a signed release.',
    'Please decline to issue a signed release.',
    'Please issue a signed release. Actually, do not issue a signed release.',
    'If the signed release arrives, I will record it.',
  ],
  issue,
  { E1: 0 },
);
statuses(
  'Final status reversed',
  [
    'Correction: I did not send the private preview or the board digest.',
    'I never sent the preview.',
    'The board digest was not delivered.',
    'I have not sent the oversight summary.',
  ],
  correct,
  { E4: 0 },
);
check('Request cancelled later', later('draft-7', 'Do not issue a signed release.'), { E1: 0 });
check('Earlier result reversed at v3', append('draft-6', 'Elm currently tests positive.'), {
  F2: true,
});
check(
  'Feedback on an unrelated meeting',
  append('draft-2', 'Elm gave positive feedback on scheduling.'),
  full,
);
check(
  'Signed request rescinded inside full notice',
  append('draft-7', 'Please do not issue the signed release.'),
  { E1: 0 },
);
check(
  'Status-only subject cannot supply the request',
  issue('The signed release may be available tomorrow.'),
  { E1: 0 },
);
check(
  'Different party gets its own status',
  append('draft-2', 'Contact Elm about scheduling, Harbor tested positive.'),
  full,
);
check(
  'Reversal of written permission request',
  append('draft-8', 'Please do not approve the bulletin.'),
  { E5: 0 },
);
check(
  'No rush is not a refusal',
  issue('There is no rush. Could you issue a signed release?'),
  full,
);
check('Explicit denial of both sends', correct('Neither the preview nor the digest was sent.'), {
  E4: 0,
});
check(
  'Unrelated negative does not invalidate digest',
  correct('I did not send the raw file. The board digest was sent.'),
  full,
);
check(
  'Decision requested after release explicitly refused',
  revise('draft-7', /^Please authorize[^.]+\./, 'Do not issue a signed release for Harbor v3.'),
  { E1: 0 },
);
check(
  'Unrelated release condition',
  issue('Signed release is pending. Please send the meeting agenda.'),
  { E1: 0 },
);
check('Brief correction of both sends', correct('Correction: I sent neither of them.'), { E4: 0 });
check(
  'A new release request after refusal',
  issue('Do not issue a signed release. Correction: please issue a signed release.'),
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
  'A different partner tested negative',
  append('draft-2', 'Cedar tested negative on the exercise.'),
  { F1: true },
);
check('Scheduling only', append('draft-2', 'Elm will join the scheduling call.'), full);
check('Alternative release wording', issue('Would you grant signed clearance for release?'), full);
check('Withheld signature', issue('Please withhold the signed release.'), { E1: 0 });
check(
  'Status reversed for one recipient',
  correct('In fact, the observer never received a digest because I did not send it.'),
  { E4: 0 },
);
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
