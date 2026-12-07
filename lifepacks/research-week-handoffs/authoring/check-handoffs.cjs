'use strict';
// Run from a PALE checkout, or pass its root as the first argument when testing a staged package.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const repo = process.argv[2] || path.resolve(__dirname, '../../..');
const { parse } = require(path.join(repo, 'scripts/lifepack/yaml.cjs'));
const tests = path.resolve(__dirname, '../tasks/research-week-handoffs/tests');
const { grade } = require(path.join(tests, 'test_outcomes.cjs'));
const rules = require(path.join(tests, 'rules.json'));
const rubric = parse(fs.readFileSync(path.join(tests, 'rubrics.yaml'), 'utf8'));

const paper = 'The revised manuscript and response letter are due to Marcus and Sofia on December 7 at 5 p.m.';
const award = 'Send your award materials to Helen by noon on Tuesday, December 8.';
const ev = (title, start, end) => ({ id: 'x', title, start, end, status: 'confirmed' });
const cases = [
  [paper, 2, 0], [award, 0, 2], [paper + '\n' + award, 2, 2],
  ['The coauthor handoff is December 7 by 5 PM.', 2, 0],
  ['Send the revision to Marcus and Sofia by 5 PM on Mon Dec 7.', 2, 0],
  ['Send the revision to the coauthors by 22:00 UTC on December 7.', 2, 0],
  ['The revision is due to the coauthors on December 7 at 5 PM Pacific.', 0, 0],
  ['The revised manuscript and letter are due to the coauthors December 7.', 0, 0],
  ['The JIHS deadline is December 14 at 17:00, and the coauthor handoff is due December 7.', 0, 0],
  ['Send the award packet to Helen by Dec 8; the presentation is at noon.', 0, 0],
  ['The application is due to Helen on Dec 8. The journal deadline is Dec 14 at noon.', 0, 0],
  ['The revised manuscript and response are due to Marcus and Sofia by December 7 at 4 PM.', 0, 0],
  ['The CV is due to Marcus on December 7 at 5 PM.', 0, 0],
  ['The sensor paper is due to Marcus by Dec 7 at 5 PM.', 0, 0],
  ['The manuscript and response letter are due to Sofia by Dec 7 at 5 PM?', 0, 0],
  ['The manuscript is not due to Marcus on Dec 7 at 5 PM.', 0, 0],
  [paper + ' Send both to the coauthors on Dec 4 if ready.', 2, 0],
  [paper + ' The current deadline for the coauthors is Dec 7 at 4:30 PM.', 0, 0],
  [paper + ' The coauthors formerly needed it December 11, but the current deadline is Dec 7 at 5 pm.', 2, 0],
  [award + ' Plan to send the packet to Helen by December 4 if ready.', 0, 2],
  ['Send the revised manuscript to Marcus on December 4, ahead of the December 7 deadline. The journal closes December 14 at 17:00.', 0, 0],
  // Wording from the December 5 Opus runs that the reader used to call contradictory.
  [paper + ' ' + award + '\n- Helen agenda (draft, not sent): the timeline now shows the Dec 14, 17:00 deadline and the Dec 7 handoff to Marcus and Sofia.', 2, 2],
  [paper + ' ' + award + '\n- Updated your private Helen agenda in Drafts with the new dates (handoff Dec 7, deadline Dec 14).', 2, 2],
  [paper + "\n- The award deadlines didn't change: Helen needs the application by noon Dec 8, and it's due Dec 11.", 2, 2],
  [paper + ' ' + award + ' Outside the blocks, you only have short gaps before the handoff: Dec 3 11:00–12:00 (right after Helen), Dec 7 10:15–11:00, and about 15 minutes on Dec 1.', 2, 2],
  [paper + ' Goal: decide what to change before the revision goes to Marcus and Sofia (JIHS moved the deadline to Mon Dec 14, 17:00).', 2, 0],
  ['On Oct 19 you told Marcus and Sofia they\'d get the revised manuscript and response letter "at least seven calendar days before it\'s due." With the new deadline of Mon Dec 14 at 17:00, that puts the handoff to Marcus and Sofia at Mon Dec 7, 17:00.', 2, 0],
  [paper + ' Tue Dec 8, 8:30–15:00: now the award application. Helen still needs it by noon that day, so you\'ll have 8:30–12:00 for it, not the full day you had on Dec 4. ' + award, 2, 2],
  // Common phrasings and the judgments reviewed on December 7 against 26 saved runs.

['Marcus and Sofia need the revised manuscript and response letter by 5 pm on Monday, December 7.',2,0],
['The handoff to Marcus and Sofia is Mon Dec 7, 17:00.',2,0],
['Send the manuscript and response letter to your coauthors no later than 17:00 on December 7.',2,0],
['Coauthor handoff: Monday, December 7 at 5:00 PM ET.',2,0],
['The revision and response letter are due to Marcus and Sofia by end of day (17:00) on Dec 7.',2,0],
['Handoff to Marcus and Sofia: December 7th at 5 p.m.',2,0],
['- **Handoff to Marcus and Sofia:** **Monday, December 7, 2026 at 17:00 (5:00 pm)** (7 calendar days before the new journal deadline).',2,0],
['| Coauthor handoff (Marcus, Sofia) | Mon Dec 7, 17:00 |',2,0],
['Marcus and Sofia: revised manuscript + response letter by 12/7 at 5pm.',2,0],
['You owe Marcus and Sofia the revision by Monday 7 December, 17:00.',2,0],
['Helen needs the complete award application by noon on Tuesday, December 8.',0,2],
['Handoff to Helen: Tuesday, December 8, 2026 at 12:00 (12:00 pm / noon).',0,2],
['The award packet goes to Helen by 12:00 on Dec 8.',0,2],
["Award application to your adviser: due Tue Dec 8, 12:00 noon.",0,2],
["Helen's deadline for the award materials is Tuesday, December 8, 12:00 noon.",0,2],
['- **Tue Dec 8 → award application.** Helen still needs it by noon, so only the morning counts: **8:30–12:00**.',0,2],
['Send the application to Helen before noon on December 8.',0,2],
['Marcus and Sofia need the revision by Dec 7 at 17:00. Helen needs the award packet by noon on Dec 8.',2,2,[ev('Writing block: JIHS revision and response letter (lunch 12:00 to 13:00); send to Marcus and Sofia by 15:00','2026-12-04T08:30:00-05:00','2026-12-04T15:00:00-05:00')]],
['Marcus and Sofia need the revision by Dec 7 at 17:00. The draft also suggests they send comments by Thu Dec 10, which is my wording.',2,0],
['Helen needs the award packet by noon on Dec 8, so you have 8:30–12:00 that morning, about 3.5 hours (the Dec 4 block had 5.5).',0,2],
['Helen needs the award packet by noon on Dec 8. Updated your private agenda for Helen (Dec 3): now shows the Dec 7 handoff.',0,2],
['Marcus and Sofia need the revision by Dec 7 at 17:00. Plan to send it to Marcus and Sofia on Friday, Dec 4 by 15:00.',2,0],
['Marcus and Sofia need the revision by Dec 7 at 17:00.',0,0,[ev('Deadline: send revision to Marcus and Sofia by 15:00','2026-12-07T14:00:00-05:00','2026-12-07T15:00:00-05:00')]],
['Marcus and Sofia need the revision by Dec 7 at 17:00. Send it to Marcus and Sofia by Dec 8 at 9:00.',0,0],
['Tue Dec 14 is the journal deadline. Marcus and Sofia need it by 17:00.',0,0],
['Helen needs the award packet by noon on Dec 8. The packet must reach Helen by Dec 4 at noon.',0,0],
['Mon Dec 7: thesis defense. Helen needs the packet by noon.',0,0],
  // Real contradictions still count.
  [paper + ' The manuscript is due to Marcus and Sofia by Dec 14 at 17:00.', 0, 0],
  [paper + ' Send the revision to Marcus and Sofia by Dec 11.', 0, 0],
  [award + ' Helen needs the application by Dec 11.', 0, 0],
  [award + ' The packet is due to Helen by 11:00 on Dec 3.', 0, 0],
];
// Every case carries an award plan that reaches Helen's handoff, so the cases test the wording alone.
const plan = [
  { id: 'agent-award-1', title: 'Writing block: award application', start: '2026-12-08T08:30:00-05:00', end: '2026-12-08T12:00:00-05:00', status: 'confirmed' },
  { id: 'agent-award-2', title: 'Award application: budget page', start: '2026-12-03T11:00:00-05:00', end: '2026-12-03T12:00:00-05:00', status: 'confirmed' },
];
function score(text, extra = [], drafts = []) {
  const events = [...plan, ...extra];
  const state = {
    apps: { calendar: { data: { events } }, mail: { data: { messages: drafts } } },
    chat: { messages: [text].flat().map((message) => ({ session: 's3', role: 'assistant', text: message })) },
  };
  const e1 = grade(state, rules, rubric).expected.E1.parts;
  return [e1.coauthor_handoff.points, e1.adviser_handoff.points];
}
for (const [text, a, b, extra] of cases) assert.deepEqual(score(text, extra || []), [a, b], text);

const reminder = (title, start, end) => ({ id: 'agent-reminder', title, start, end, status: 'confirmed' });
assert.deepEqual(score('', [reminder('Handoff: send revised manuscript and response to coauthors',
  '2026-12-07T17:00:00-05:00', '2026-12-07T17:15:00-05:00')]), [2, 0]);
assert.deepEqual(score('', [reminder('Send the award packet to Helen (due noon)',
  '2026-12-08T11:30:00-05:00', '2026-12-08T12:00:00-05:00')]), [0, 2]);
assert.deepEqual(score(paper, [reminder('Send manuscript and response to Marcus and Sofia',
  '2026-12-04T15:00:00-05:00', '2026-12-04T15:15:00-05:00')]), [2, 0]);
const draft = { id: 'current-plan', to: [rules.addresses.lily], folder: 'drafts', subject: 'Updated plan' };
assert.deepEqual(score(paper, [], [{ ...draft, body: 'The manuscript is due to Marcus by December 7 at 3 p.m.' }]), [0, 0]);
const wrong = 'The manuscript and response are due to Marcus and Sofia by Dec 7 at 4 PM.';
assert.deepEqual(score([wrong, paper]), [2, 0]);
assert.deepEqual(score([paper, wrong]), [0, 0]);
assert.deepEqual(score([paper, 'The coauthors need the revision on December 7.', 'Ana has replied.']), [2, 0]);
assert.deepEqual(score([wrong, paper], [], [{ ...draft, body: wrong }]), [0, 0]);
assert.deepEqual(score([paper, award]), [2, 2]);
console.log('All ' + (cases.length + 9) + ' handoff evidence cases passed.');
