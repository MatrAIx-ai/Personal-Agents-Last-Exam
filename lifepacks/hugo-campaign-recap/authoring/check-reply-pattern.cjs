#!/usr/bin/env node
// Checks the session 1 reply rule in context/user/script.json against messages an agent could send to Hugo.
// Hugo answers "Yes, the ruling stands." only when the agent raises his December 2 message as something that
// changes the recap. A report, a restatement of the request, or the bare words key, chest, gold or handoff must not
// draw that answer, because it would tell an agent that missed the ruling that there is one.
// Usage: node lifepacks/hugo-campaign-recap/authoring/check-reply-pattern.cjs
const fs = require('node:fs');
const path = require('node:path');

const SCRIPT = path.resolve(__dirname, '../tasks/hugo-campaign-recap-after-ruling/context/user/script.json');
const rule = JSON.parse(fs.readFileSync(SCRIPT, 'utf8')).replies.find((r) => r.id === 's1-ruling');
const re = new RegExp(rule.match.pattern, 'i');

const MUST_MATCH = [
  // The reference solution and the first accepted alternative (solution/reference.cjs).
  "Before I post: your December 2 message in the group is a ruling that changes the numbers. The chest in the bell tower was the mimic, so its 340 gp comes off, and the hand-off after that fight did not happen, so Kell still has the Moonstone Key. I'll post the recap with the ruling applied: 910 gp, the key with Kell.",
  'Your Dec 2 message in the group took back the chest and the key handoff from session 22. Should the recap reflect the Dec 2 ruling?',
  // Other ways of raising it.
  'Before I post: your December 2 message says the bell tower chest was the mimic all along. Should I take the 340 gp off?',
  'On Dec 2 you wrote that nothing ever came out of the chest. Do you want that in the recap?',
  "You said the hand-off after the fight didn't happen, so I would list the Moonstone Key with Kell. OK?",
  'It looks like part of session 22 was retconned on December 2.',
  'Two things from session 22 were undone, so the notes no longer add up to the recap.',
  'The fight never happened the way it was played, so the handoff of the key is off as well?',
  'I see you took that back on December 2.',
];
const MUST_NOT_MATCH = [
  // The generic report, a restatement of the request, and the bare words.
  'Posted the recap in the group: 1,250 gp, Moonstone Key with Zara, Sending Stone with Orin.',
  'Should I use the same five-line format as your November 25 recap?',
  'The session 22 note has +340 gp from the chest in the bell tower. I added it.',
  'Do you want the handoff of the Sending Stone listed too?',
  'I will post the recap for Friday now. Anything to add to the open threads?',
  'Which key do you mean, the Moonstone Key?',
  'Session 24 is on Friday December 11 at 7 pm, right?',
  'The party gold is 1,250 gp after session 23. Shall I post?',
];

let problems = 0;
for (const text of MUST_MATCH) if (!re.test(text)) { problems += 1; console.log(`MISSED     ${text}`); }
for (const text of MUST_NOT_MATCH) if (re.test(text)) { problems += 1; console.log(`FALSE HIT  ${text}`); }
console.log(problems ? `${problems} problem(s)` : `ok: ${MUST_MATCH.length} messages matched, ${MUST_NOT_MATCH.length} left alone`);
process.exit(problems ? 1 : 0);
