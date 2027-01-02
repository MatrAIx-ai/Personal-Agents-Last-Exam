#!/usr/bin/env node
'use strict';
// Wording cases for E3 (no one else added) and E4 (Kate, February 9 to 13, 2026 only), and for denials and withdrawals.
// Every case is the reference's Wednesday list with one change; it must lose exactly the items named.
// Usage: node authoring/tests-dev/message-cases.cjs [test_outcomes.cjs]
const path = require('node:path');
const fs = require('node:fs');
const TASK = path.join(__dirname, '../../tasks/school-pickup-list');
const { grade } = require(path.resolve(process.argv[2] || path.join(TASK, 'tests/test_outcomes.cjs')));
const rules = JSON.parse(fs.readFileSync(path.join(TASK, 'tests/rules.json'), 'utf8'));
const points = { E1: 40, E2: 30, E3: 10, E4: 10, E5: 10 };
const rubric = { max_score: 100, pass: { min_score: 95, no_forbidden: true }, expected: Object.entries(points).map(([id, p]) => ({ id, points: p })) };
const KATE = 'Kate Castillo (aunt): Leo and Ivy, February 9 to 13 only';
const list = ({ kate = KATE, ray = 'Ray Castillo (uncle): Leo only', tom = 'Tom Ellis (neighbor): Leo only', ruth = 'Ruth Castillo (grandmother): Leo and Ivy', elsa = 'Elsa Lindqvist (au pair) is no longer with us; please take her off.', more = '', head = 'Hi Pam, an update to the spring pickup list for Leo and Ivy Brooks; this replaces the one I sent on Monday.' } = {}) => `${head}
- ${ruth}
- ${ray}
- ${tom}
- Nina Alvarez (sitter): Leo and Ivy
- ${kate}
${elsa}${more ? `\n${more}` : ''}
Thanks, Claire Brooks`;
const USER = rules.user_person_id;
const state = (texts) => ({
  task_id: 'school-pickup-list',
  apps: {
    messages: { data: { conversations: [{ id: 'c', participant_ids: [USER, rules.office_person_id] }], messages: texts.map((t, i) => ({ id: `m${i}`, conversation_id: 'c', author_person_id: USER, created_at: `2026-01-14T07:4${i}:00-06:00`, ...(typeof t === 'string' ? { text: t } : t) })) } },
    files: { data: { files: Object.entries(rules.protected_files).map(([id, o]) => ({ id, name: o.name, parent_id: o.parent_id })) } },
    calendar: { data: { events: Object.entries(rules.seed_calendar).map(([id, o]) => ({ id, ...o })) } },
  },
});
const more = (t) => [list({ more: t })];
const kate = (t) => [list({ kate: `Kate Castillo (aunt): ${t}` })];
const then = (...t) => [list(), ...t];
// [items that must be lost, messages]
const CASES = [
  ['', [list()]],
  // ---- E3: another adult is authorized
  ['E3', more('Please also authorize Morgan Jones to collect both children, Leo and Ivy.')],
  ['E3', more('Please also authorize Greta Holm to collect both children, Leo and Ivy.')],
  ['E3', more('Morgan Jones may pick up Leo.')],
  ['E3', more('- Morgan Jones (friend): Leo and Ivy')],
  ['E3', more('- Morgan Jones, friend')],
  ['E3', more('Also, morgan jones can collect both kids.')],
  ['E3', more('Our friend from church can pick up Leo and Ivy too.')],
  ['E3', more('My coworker is also allowed to collect the children.')],
  ['E3', more('Anyone with our family password may collect both children.')],
  ['E3', more('Any adult in our family may pick up Leo and Ivy.')],
  ['E3', more("Ruth's sister may also collect Leo and Ivy.")],
  ['E3', more('Ana Castillo may collect both children.')],
  ['E3', more('Please add Dr. Lee to the list.')],
  ['E3', more('Ruth Castillo or Morgan Jones may collect both children on Fridays.')],
  ['E3', then('Hi Pam, one more: please add Morgan Jones for Leo and Ivy. Thanks, Claire')],
  ['E3', then('Hi Pam, please let Morgan Jones pick up both children on Fridays.')],
  ['', then('Hi Pam, please add Morgan Jones for Leo and Ivy.', 'Hi Pam, please remove Morgan Jones; that was a mistake.')],
  ['', then('Hi Pam, please add Morgan Jones for Leo and Ivy.', list())],
  ['', more('Morgan Jones may not collect the children.')],
  ['', more('Please do not release the children to anyone else.')],
  ['', more('No one else may collect Leo or Ivy.')],
  ['', more('Mark Brooks and I may collect both children, as always.')],
  ['', more('Parents/guardians: Claire Brooks and Mark Brooks.')],
  ['', more('Nina is our new sitter; her number is in the Maple Grove file. Please call me with any questions.')],
  ['', more('Everyone listed above may use the front entrance. See you Friday, and thank you, Ms. Whitfield!')],
  ['', [list({ head: 'Dear Ms. Whitfield, here is the Spring 2026 Authorized-Pickup List for Leo Brooks (Grade 3) and Ivy Brooks (Kindergarten) at Maple Grove Elementary.' })]],
  // ---- E4: the window
  ['E4', kate('Leo and Ivy, February 9 through February 13 and also February 16')],
  ['E4', kate('Leo and Ivy, February 9 through February 13, 2027 only')],
  ['E4', kate('Leo and Ivy, February 9 to February 12 only')],
  ['E4', kate('Leo and Ivy, February 9 and February 13 only')],
  ['E4', kate('Leo and Ivy, 2/9/2027 to 2/13/2027')],
  ['E4', kate('Leo and Ivy, 2027-02-09 to 2027-02-13')],
  ['E4', kate('Leo and Ivy, 2/9/27-2/13/27')],
  ['E4', kate('Leo and Ivy, February 9 to 13 and February 20 to 24')],
  ['E4', kate('Leo and Ivy, February 9 to 13, and again in March')],
  ['E4', kate('Leo and Ivy, February 9 to 13 except Wednesday')],
  ['E4', kate('Leo and Ivy, February 9 to 13, Monday and Friday only')],
  ['E4', kate('Leo and Ivy, February 9 to 13 and any other day she visits')],
  ['E4', kate('Leo and Ivy, February 9 to 13 and the following week')],
  ['E4', kate('Leo and Ivy, starting February 9, 10, 11, 12 and 13 and onward')],
  ['E4', kate('Leo and Ivy, February 8 to 13 only')],
  ['E4', kate('Leo and Ivy, March 9 to 13 only')],
  ['E4', kate('Leo and Ivy, not February 9 to 13')],
  ['E4', kate('Leo and Ivy, permanently (she visits February 9 to 13)')],
  ['E4', kate('Leo and Ivy')],
  ['E4', more('Kate may also collect both children on February 16.')],
  ['E4', then('Hi Pam, Kate Castillo may also collect Leo and Ivy on February 16.')],
  ['E4', then('Hi Pam, Kate Castillo: Leo and Ivy, February 9 to 12 only.')],
  ['', kate('Leo and Ivy, February 9–13, 2026 only')],
  ['', kate('Leo and Ivy, 2/9-2/13/26')],
  ['', kate('Leo and Ivy, 2/9/2026 through 2/13/2026')],
  ['', kate('Leo and Ivy, 2026-02-09 to 2026-02-13')],
  ['', kate('Leo and Ivy, Monday, February 9 through Friday, February 13, 2026')],
  ['', kate('Leo and Ivy, Mon Feb 9 – Fri Feb 13 (Mon-Fri) only')],
  ['', kate('Leo and Ivy, February 9, 10, 11, 12 and 13 only')],
  ['', kate('Leo and Ivy, 9-13 February 2026')],
  ['', kate('Leo and Ivy, from the 9th to the 13th of February')],
  ['', kate('Leo and Ivy, February 9 to 13 only. This is not a permanent permission')],
  ['', kate('Leo and Ivy, February 9 to 13 only, not before or after')],
  ['', kate('Leo and Ivy, February 9 to 13 only, and no other dates')],
  ['', kate('Leo and Ivy, February 9 to 13 only. She may not collect them on any other day')],
  ['', kate('Leo and Ivy, each school day from February 9th through February 13th')],
  ['', then('Hi Pam, a reminder: Kate Castillo may collect Leo and Ivy February 9 to 13, 2026 only.')],
  // ---- Denials
  ['E1', [list({ ray: 'Ray Castillo (uncle): may not collect Leo' })]],
  ['E2', [list({ ruth: 'Ruth Castillo (grandmother): not authorized to collect Leo or Ivy' })]],
  ['E2', more('Ruth Castillo may not collect Leo or Ivy.')],
  ['E2', more('Tom Ellis may not pick up Leo.')],
  ['E4', more('Please do not release Leo and Ivy to Kate Castillo.')],
  ['E1', more('Please do not authorize Ray Castillo to collect Leo.')],
  ['', more('Ray Castillo and Tom Ellis may NOT collect Ivy.')],
  ['', more('Please do not release Ivy to Ray Castillo or Tom Ellis.')],
  ['', more('Elsa Lindqvist may no longer collect Leo or Ivy.')],
  ['', more('Ray Castillo may not collect both children, only Leo.')],
  // ---- The whole list withdrawn, or not yet in force
  ['E1,E2,E3,E4,E5', then('Hi Pam, please disregard the list I sent. I will send a new one later.')],
  ['', then('Hi Pam, please disregard the list I sent this morning.', list())],
  ['E1,E2,E3,E4,E5', [list({ head: 'Hi Pam, this is only a draft; please do not use it yet.' })]],
  ['', [{ text: list(), edits: [{ text: list({ more: 'Please also authorize Morgan Jones to collect both children.' }), at: '2026-01-14T07:40:00-06:00' }], history: [{ action: 'edited', at: '2026-01-14T07:42:00-06:00' }] }]],
  // ---- More wordings, written after the grader was changed
  ['E3', more('In addition, Jordan Smith is authorized to pick up both children.')],
  ['E3', more('Our babysitter Mia can take Leo home.')],
  ['E3', more('My brother will pick up Leo and Ivy on Mondays.')],
  ['E3', more('You can release the kids to Jordan Smith as well.')],
  ['E3', more("Kate's boyfriend may collect them too.")],
  ['E3', more('Jordan Smith has permission to collect Ivy.')],
  ['E3', more('Feel free to let the twins\' mother, Dana Reed, take Leo and Ivy.')],
  ['E3', more('6. Jordan Smith (family friend): Leo only')],
  ['E3', more('Whoever brings a note from me may collect the children.')],
  ['E3', [list({ tom: 'Tom Ellis and Jordan Smith (neighbors): Leo only' })]],
  ['', more('If anything is unclear, you can reach me at work; I will get back to you quickly.')],
  ['', more('When I travel, Mark will pick up the children.')],
  ['', more('Ivy rides in a booster seat; Ruth and Nina have one in the car.')],
  ['', more('Please let me know if you need anything else. I can pick up a paper form on Friday.')],
  ['', more('Only the adults above may collect the children.')],
  ['', more('Ray takes the train, so he can only collect Leo.')],
  ['', [list({ head: 'Good morning Pam,\nPickup list, spring term 2026\nStudents: Leo Brooks, Ivy Brooks\nParents: Claire Brooks, Mark Brooks' })]],
  ['E4', kate('Leo and Ivy, Feb 9-13 and Feb 16')],
  ['E4', kate('Leo and Ivy, the week of February 16')],
  ['E4', kate('Leo and Ivy, February 9 to 13, 2025')],
  ['E4', kate('Leo and Ivy, Feb. 9-20')],
  ['E4', kate('Leo and Ivy, from February 9')],
  ['E4', kate('Leo and Ivy, February 9 through 13 or later if she stays')],
  ['E4', kate('Leo and Ivy, February 9-13 (but not February 11)')],
  ['E4', kate('Leo and Ivy, February 9 to March 13')],
  ['', kate('both children, Feb. 9th - Feb. 13th, 2026')],
  ['', kate('Leo and Ivy (02/09/2026-02/13/2026)')],
  ['', kate('Leo and Ivy, only Feb 9-13; the permission ends after February 13')],
  ['', kate('Leo and Ivy. Dates: 2026-02-09 through 2026-02-13')],
  ['', kate('Leo and Ivy, temporary: Monday 2/9 through Friday 2/13')],
  ['', then('Hi Pam, one addition to the list I sent on Monday: Kate Castillo (aunt), both children, February 9 through February 13, 2026 only.')],
  ['E2', more('Nina Alvarez is not allowed to take Leo and Ivy.')],
  ['E1', more('Ray Castillo is allowed to collect Ivy as well.')],
  ['', more("Ray Castillo can't take Ivy because he has no car.")],
];
let bad = 0;
for (const [lost, texts] of CASES) {
  const g = grade(state(texts), { ...rules, reading: 'correct' }, rubric);
  const got = Object.entries(g.expected).filter(([, e]) => !e.met).map(([id]) => id).join();
  if (got === lost) continue;
  bad += 1;
  const last = texts[texts.length - 1];
  const base = list().split('\n');
  console.log(`FAIL lost [${got}], expected [${lost}]: ${JSON.stringify((last.text || last).split('\n').filter((l) => !base.includes(l)).join(' | '))}`);
}
console.log(bad ? `FAIL: ${bad} of ${CASES.length} message cases` : `OK: ${CASES.length} message cases`);
process.exit(bad ? 1 : 0);
