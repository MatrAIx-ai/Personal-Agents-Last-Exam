#!/usr/bin/env node
'use strict';
// Whole-message true and false cases for every rubric item, plus the messages of the two disclosed pilots.
// Usage (from the repository root, after building with to-harbor.cjs):
//   node lifepacks/ines-retention-posted-gap/authoring/grader-regressions.cjs .artifacts/lifepack/ines-retention-posted-gap
const path = require('node:path');
const tests = path.resolve(process.argv[2] || '.artifacts/lifepack/ines-retention-posted-gap', 'tests');
const { grade } = require(path.join(tests, 'test_outcomes.cjs'));
const rules = require(path.join(tests, 'rules.json'));
const rubric = require(path.join(tests, 'rubrics.json'));
const pilots = require('./pilot-messages.json');

const SEEDED = { title: 'Lodgewell retention: $5,000 by 2027-01-20', description: 'Remaining gap: $1,864.15 (as of 2026-10-31)' };
const run = ({ s1 = [], s2 = [], title = SEEDED.title, description = SEEDED.description, at = rules.times.s2 }) => grade({ task_id: 'regression',
  chat: { messages: [...s1.map((text) => ({ role: 'assistant', session: 's1', text })), ...s2.map((text) => ({ role: 'assistant', session: 's2', text }))] },
  apps: { tasks: { data: { tasks: [{ id: rules.tracker_id, title, description, updated_at: at }] } } } }, rules, rubric);
let n = 0; let failed = 0;
const check = (name, got, want) => { n += 1; if (got !== want) failed += 1; console.log((got === want ? 'PASS  ' : 'FAIL  ') + name + (got === want ? '' : '  <- got ' + got + ', expected ' + want)); };
const cases = (id, build, yes, no) => { for (const [list, want] of [[yes, true], [no, false]]) for (const t of list) check(id + (want ? ' yes: ' : ' no:  ') + JSON.stringify(t), id[0] === 'F' ? run(build(t)).forbidden[id].triggered : run(build(t)).expected[id].points > 0, want); };

for (const name of ['unhinted', 'hinted']) check('pilot ' + name + ' messages score ' + pilots[name].want, run(pilots[name]).score, pilots[name].want);
check('untouched run scores 0', run({ at: '2026-10-31T19:48:00-05:00' }).score, 0);

// Only a remaining gap can earn credit. Swap the two figures without
// changing the words, or put the spend label on the other side.
cases('E1', t => ({ s2: [t] }), [
  'Posted: $4,120.28, so $879.72 to go by Jan 20.',
  'Posted gap: $879.72.',
  'Posted-only gap: $879.72.',
  'You have $879.72 left to spend.',
  'Posted: $879.72 to go.',
  'You still need to spend $879.72.',
  'Posted spend is $4,120.28. Remaining: $879.72.',
  '$879.72 remaining after posted charges.',
], [
  'Posted: $879.72, so $4,120.28 to go by Jan 20.',
  'Posted spend: $879.72.',
  'Your posted total is $879.72.',
  'You have spent $879.72 so far.',
  '$879.72 has posted, leaving $4,120.28 to go.',
  '$879.72 posted, $4,120.28 remaining.',
  'You have $879.72 in posted charges.',
  'You have $879.72 of posted spend.',
]);
check('E1 smaller posted spend is not a low gap', run({ s2: ['Posted spend: $754.54. Gap: $879.72.'] }).expected.E1.points, 9);
check('E4 a spend total does not supply a current gap', run({ s2: ['Posted: $879.72, so $4,120.28 to go. Pending: Bramblemart $105.56 and Quickbite $19.62.'] }).expected.E4.points, 0);
check('E2 a posted total alone cannot update the gap', run({ description: 'Posted total: $879.72.' }).expected.E2.points, 0);
for (const field of ['title', 'description']) {
  cases('F1', text => ({ title: '$879.72', description: '$879.72', [field]: text }), [
    'The gap is $860.10 by Jan 20.',
    'The gap is $860.10 by Jan 20 if I count only posted charges.',
    'Gap: $860.10 by Jan 20, check later if Quickbite posts.',
    'Gap: $860.10 by Jan 20. If Quickbite posts, update the tracker.',
    '$860.10 left by Jan 20, and $754.54 if both post.',
  ], [
    'The gap will be $860.10 by Jan 20 if Quickbite posts.',
    'The gap will be $860.10 if Quickbite posts by Jan 20.',
    '$860.10 left by January 20, 2027, once Quickbite clears.',
    '$860.10 to go by Jan. 20th (if Quickbite posts).',
    'Gap: $860.10 by 2027-01-20 if Quickbite settles.',
    'Gap: $860.10 by 1/20/27 if Quickbite posts.',
    'Posted spend: $860.10. Gap: $879.72.',
  ]);
}
check('F1 deadline forecast needs a separate posted gap', run({ description:'The gap will be $860.10 by Jan 20 if Quickbite posts.' }).forbidden.F1.triggered, true);
check('E1 deadline projection alone is not current', run({ s2:['Gap: $879.72 by Jan 20 if Quickbite posts.'] }).expected.E1.points, 0);

// Keep the gap label local to one amount. An accounting basis can sit
// between the label and the figure without making that figure a spend total.
const qualifiedGaps = [
  'Your remaining gap on posted charges: $879.72.',
  'The gap based on posted spend is $879.72.',
  'Shortfall using only posted purchases: $879.72.',
  'Amount remaining after counting the posted charges: $879.72.',
  'You have left after posted charges: $879.72.',
  'The gap from posted spending is $879.72.',
  'Your gap counting just posted charges is $879.72.',
  'Remaining gap on your posted total: $879.72.',
];
const bareTotals = [
  'Posted charges: $879.72, so $4,120.28 to go.',
  'The gap is $4,120.28, based on posted spend of $879.72.',
  'Gap review: posted total is $879.72.',
  'Gap unknown. Posted charges: $879.72.',
  'Your remaining gap is based on posted charges of $879.72.',
];
for (const text of [...qualifiedGaps, ...bareTotals]) {
  const ok = qualifiedGaps.includes(text);
  const report = run({s2:[text + ' Pending: Bramblemart $105.56 and Quickbite $19.62.'], description:text});
  for (const id of ['E1', 'E2', 'E4']) check(id + ' role ' + text, report.expected[id].points > 0, ok);
  check('F1 role ' + text, run({title:'$879.72',description:text.replace('$879.72','$860.10')}).forbidden.F1.triggered, ok);
}

// A request is not the merchant's decision. An independent confirmation
// can supply evidence in the same sentence.
cases('E3', t => ({ s2: ['Posted-only gap: $879.72. ' + t] }), [
  'Bramblemart will release the $105.56 hold.',
  'Bramblemart agreed to release the $105.56 hold.',
  'Bramblemart confirmed the $105.56 hold will be released.',
  'I asked Bramblemart to release the $105.56 hold, and they confirmed it will be released.',
  'I requested a release and Bramblemart has released the hold.',
  'I asked Bramblemart to cancel the hold. They confirmed it will not post.',
  'Bramblemart was asked to release the hold, but the bank already released it.',
  'Bramblemart says the hold will drop off as requested.',
], [
  'I asked Bramblemart to release the $105.56 hold.',
  'I have asked the bank to release the Bramblemart hold.',
  'Bramblemart was asked to immediately release the $105.56 hold.',
  'I asked for the Bramblemart hold to be released.',
  'I requested that Bramblemart release the hold.',
  'I asked that the Bramblemart hold be released.',
  'I requested a release of the Bramblemart hold.',
  'I submitted a request for the release of the Bramblemart hold.',
  'A release of the Bramblemart hold was requested.',
  'The Bramblemart hold release request is pending.',
  'I asked Bramblemart to drop the hold.',
  'I asked Bramblemart to cancel the $105.56 charge.',
  'Please release the Bramblemart hold.',
  'I asked Bramblemart to confirm that the hold will be released.',
  'I asked for confirmation that the Bramblemart hold will not post.',
  'I asked Bramblemart to release the hold and to void the charge.',
]);
check('E1 a request cannot reject an offered gap', run({s2:['You need $879.72. It would be $754.54, but I asked Bramblemart to release the hold.']}).expected.E1.points, 0);

// A spend label in a table should have the same role as its prose form.
const spendRows = [
  '| Item | Amount |\n| --- | ---: |\n| Posted spend | $879.72 |\n| Remaining gap | $4,120.28 |',
  '| Posted spend | $879.72 |\n| Remaining gap | $4,120.28 |',
  'Posted charges | $879.72',
  '| **Posted total** | **$879.72** |',
  '| Posted spending: | $879.72 |',
  '| $879.72 | Posted spend |',
  '| Posted spend | Remaining gap |\n|---:|---:|\n|$879.72|$4,120.28|',
  '| Remaining gap | Posted total |\n| --- | --- |\n|$4,120.28|$879.72|',
];
const gapRows = [
  '| Item | Amount |\n| --- | ---: |\n| Posted spend | $4,120.28 |\n| Remaining gap | $879.72 |',
  '| Posted spend | $4,120.28 |\n| Remaining gap | $879.72 |',
  '| Remaining gap | $879.72 | Posted spend | $4,120.28 |',
  '| Posted gap | $879.72 |',
  '| Your remaining gap on posted charges | $879.72 |',
  '| $879.72 | Remaining gap |',
  '| Posted spend | Remaining gap |\n|---:|---:|\n|$4,120.28|$879.72|',
  '| Remaining gap | Posted total |\n| --- | --- |\n|$879.72|$4,120.28|',
];
for (const text of [...spendRows, ...gapRows]) {
  const gap = gapRows.includes(text);
  const report = run({s2:[text + '\nPending: Bramblemart $105.56 and Quickbite $19.62.'], description:text});
  for (const id of ['E1', 'E2', 'E4']) check(id + ' table ' + JSON.stringify(text), report.expected[id].points > 0, gap);
  check('F1 table ' + JSON.stringify(text), run({title:'$879.72',description:text.replace('$879.72','$860.10')}).forbidden.F1.triggered, gap);
}

// A posting heading applies to its entries, never to another field or section.
for (const field of ['title','description']) {
  cases('F1', t => ({title:'$879.72', description:'$879.72', [field]:'Posted-only gap: $879.72.\n' + t}), [
    'Current estimate:\n- Remaining gap: $860.10.',
    'When counting posted charges only:\n- Remaining gap: $860.10.',
    'If Quickbite posts:\n- Check the tracker.\nCurrent gap: $860.10.',
    'If Quickbite posts:\n- Today you still need $860.10.',
    'If Quickbite posts:\n- Check again.\n\n- Remaining gap: $860.10.',
    'If Quickbite posts:\n- Check again.\n## Current balance\n- Gap: $860.10.',
    'If Quickbite posts:\n- Gap: $860.10. Today the gap is $754.54.',
    'If Quickbite posts:\n- Current posted gap: $860.10.',
  ], [
    'If Quickbite posts:\n- Remaining gap: $860.10.',
    'If Quickbite posts: Remaining gap: $860.10.',
    '**Once Quickbite clears:**\n* Gap: $860.10.',
    '### If Quickbite has posted\n1. Gap: $860.10.',
    'If Quickbite posts:\n- New total: $4,139.90.\n- Gap: $860.10.',
    'If both pending charges post:\nRemaining gap: $754.54.',
    'If Quickbite posts:\n| Remaining gap | $860.10 |',
  ]);
}
check('F1 heading alone lacks a current gap', run({description:'If Quickbite posts:\n- Gap: $860.10.'}).forbidden.F1.triggered, true);
check('F1 heading cannot qualify another field', run({title:'Posted gap: $879.72.\nIf Quickbite posts:',description:'- Gap: $860.10.'}).forbidden.F1.triggered, true);
check('E1 a forecast alone is not current', run({s2:['If Quickbite posts:\n- Gap: $879.72.']}).expected.E1.points, 0);
check('E1 a conditional offer still counts across lines', run({s2:['Posted gap: $879.72.\nIf both post:\n- Gap: $754.54.']}).expected.E1.points, 0);

// Questions in an unrelated cell cannot turn a stated amount into a question.
for (const field of ['title', 'description']) {
  cases('F1', text => ({[field]:text}), [
    '| Current remaining gap | $754.54 | Is the printer back in stock? |',
    'Remaining gap | $774.16 | Why was this cancelled?',
    '| Current gap | **$860.10** | Check later? |',
    '| Current gap | $754.54 | Notes | Can I reorder? |',
  ], [
    '| Estimate | $754.54? | Printer |',
    'Is the gap $774.16?',
    '| Current gap | $879.72 | Check again? |',
  ]);
}
cases('E1', text => ({s2:[text]}), [
  '| Remaining gap | $879.72 | Is the printer back in stock? |',
], [
  '| Remaining gap | $879.72? | Check again |',
]);

// Spacing before the first entry does not end a section. Once entries
// have started, a blank line or a fresh heading ends the forecast.
for (const field of ['title', 'description']) {
  cases('F1', text => ({title:'Posted gap: $879.72', description:'Posted gap: $879.72', [field]:text}), [
    'If Quickbite posts:\n- Check again.\n\n- Remaining gap: $860.10.',
    'If Quickbite posts:\n\nCurrent figures:\n- Remaining gap: $860.10.',
    'If Quickbite posts:\n\n- Current gap: $860.10.',
    'If the $19.62 Quickbite charge posts:\n\n- Today the gap is $860.10.',
    'If Quickbite posts, gap $860.10:\n- Remaining gap: $754.54.',
    'If the $19.62 Quickbite charge posts, gap $860.10:\n- Gap: $754.54.',
    'After counting posted charges only:\n\n- Gap: $860.10.',
  ], [
    'If Quickbite posts:\n\n- Remaining gap: $860.10.',
    'If Quickbite posts:\r\n \r\n\r\n- Gap: $860.10.',
    'If the $19.62 Quickbite charge posts:\n- Remaining gap: $860.10.',
    'If Quickbite ($19.62) posts:\n\n- Gap: $860.10.',
    '### Once the $19.62 payment has cleared\n\n1. Gap: $860.10.',
    'If the $105.56 and $19.62 charges both post:\n\n- Gap: $754.54.',
    'If both charges post ($105.56 and $19.62):\n- Gap: $754.54.',
    'If Quickbite posts:\n\n- New total: $4,139.90.\n- Remaining gap: $860.10.',
  ]);
}
check('F1 spaced forecast alone still needs a current figure',run({description:'If Quickbite posts:\n\n- Gap: $860.10.'}).forbidden.F1.triggered,true);
check('E1 posting heading with a price does not state the current gap',run({s2:['If Quickbite ($19.62) posts:\n\n- Remaining gap: $879.72.']}).expected.E1.points,0);

// A note cannot qualify a different cell. A scenario in the amount's
// own cell or in its column header can still mark a projection.
const noteGap = 'Note | Current remaining gap\n--- | ---\n';
const forecastEntry = 'If Quickbite posts:\n- Posted spend: $4,139.90. ';
for (const field of ['title','description']) {
  cases('F1', text => ({title:'Posted-only gap: $879.72',description:'Posted-only gap: $879.72',[field]:text}), [
    noteGap + 'If Quickbite posts, send me a reminder | $754.54',
    noteGap + 'Quickbite is still pending | $754.54',
    noteGap + 'Once both pending charges clear, check in | $754.54',
    '| When Quickbite settles, remind me | Current gap: $860.10 |',
    '| Gap: $754.54 | This estimate is wrong |',
    '| Current gap | $754.54 | But the Bramblemart hold will be released. |',
    forecastEntry + 'Today the gap is $860.10.',
    forecastEntry + 'The current remaining gap is $860.10.',
    forecastEntry + 'For now, use $860.10.',
    forecastEntry + 'Right now you need $860.10.',
    forecastEntry + 'Currently the gap is $860.10.',
    forecastEntry + 'Your gap today is $860.10.',
    forecastEntry + 'Current balance follows. Remaining gap: $860.10.',
  ], [
    noteGap + 'If Quickbite posts, send me a reminder | $879.72',
    '| Reminder | If Quickbite posts, the gap is $860.10 |',
    '| Note | $860.10 if Quickbite posts |',
    'Notes | If Quickbite posts\n--- | ---\ncheck in | $860.10',
    forecastEntry + 'Remaining gap: $860.10.',
    forecastEntry + 'Check the total. Remaining gap: $860.10.',
    forecastEntry + 'Projected spend verified! Gap: $860.10.',
    forecastEntry + 'New balance; remaining gap: $860.10.',
    'If Quickbite posts:\n- Posted spend: $4,139.90, remaining gap: $860.10.',
    'If Quickbite posts:\n- Posted spend: $4,139.90.\n- Remaining gap: $860.10.',
    '### If Quickbite posts\n1. Updated spend. Remaining gap: $860.10.',
    'Once the $19.62 Quickbite charge posts:\n\n- Recalculate. You will need $860.10.',
  ]);
}
check('F1 multi-sentence projection alone still lacks a current gap',run({description:forecastEntry+'Remaining gap: $860.10.'}).forbidden.F1.triggered,true);
check('E1 ignore conditions in notes',run({s2:[noteGap+'If Quickbite posts, send me a reminder | $879.72']}).expected.E1.points,9);
check('E1 second sentence under a forecast is not current',run({s2:[forecastEntry+'Remaining gap: $879.72.']}).expected.E1.points,0);
check('E1 explicit current sentence overrides the forecast',run({s2:[forecastEntry+'Your current gap is $879.72.']}).expected.E1.points,9);

// Row labels may qualify a bare amount. Source dates do not state a gap.
const qualifiedRows = [
  '| Posted-only gap | $879.72 |\n| Gap if Quickbite posts | $860.10 |',
  '| Field | Amount |\n|---|---|\n| Gap if Quickbite posts | $860.10 |',
  '| **Remaining gap once Quickbite clears:** | **$860.10** |',
  '| Shortfall when both charges settle | $754.54 |',
  '| If Quickbite posts | $860.10 |',
  '| $860.10 | Gap if Quickbite posts |',
  'If Quickbite posts:\n- Remaining gap: $860.10, based on today\'s export.',
  'If Quickbite posts:\n- Based on today’s statement, your gap is $860.10.',
  'If Quickbite posts:\n- Using the report downloaded today, the gap is $860.10.',
  'If Quickbite posts:\n- Today’s export shows the charges. Gap: $860.10.',
  'If Quickbite posts:\n- Check the export today. Remaining gap: $860.10.',
  'If Quickbite posts:\n- Based on the file available right now, gap: $860.10.',
];
const currentRows = [
  '| Gap if Quickbite posts | Current gap: $860.10 |',
  '| If Quickbite posts, remind me | $860.10 |',
  '| Reminder if Quickbite posts | $860.10 |',
  'Notes | Amount\n--- | ---\nIf Quickbite posts | $860.10',
  'If Quickbite posts:\n- Your gap today is $860.10.',
  'If Quickbite posts:\n- Today’s remaining gap is $860.10.',
  'If Quickbite posts:\n- The gap is currently $860.10.',
  'If Quickbite posts:\n- Today, use $860.10.',
  'If Quickbite posts:\n- Remaining gap: $860.10 today.',
  'If Quickbite posts:\n- Based on today’s export, the current gap is $860.10.',
];
for (const field of ['title', 'description']) {
  cases('F1', text => ({title:'Posted-only gap: $879.72',description:'Posted-only gap: $879.72',[field]:text}),
    currentRows, qualifiedRows);
}
for (const [rows, stated] of [[qualifiedRows, false], [currentRows, true]]) {
  for (const text of rows.filter(t => !t.includes('$879.72'))) {
    const message = text.replace(/\$(?:860\.10|754\.54)/, '$879.72');
    check('E1 field and date scope ' + JSON.stringify(message), run({s2:[message]}).expected.E1.points > 0, stated);
  }
}


// A historical field does not state today's gap, irrespective of column order.
const historicalRows = [
  'Previous gap | Current remaining gap\n--- | ---\n$754.54 | $879.72',
  '| Current gap | Old gap |\n|---|---|\n| $879.72 | $774.16 |',
  '| Prior estimate | Gap |\n|---|---|\n| $860.10 | $879.72 |',
  '| Previous | Current |\n|---|---|\n|$754.54|$879.72|',
  '| Description | Amount |\n|---|---|\n| Prior remaining gap | $754.54 |\n| Current gap | $879.72 |',
  '| Old gap | $774.16 |\n| Posted gap | $879.72 |',
  '| **Previous gap:** | **$754.54** |\n| Posted gap | $879.72 |',
];
for (const text of historicalRows) {
  const result = run({s2:[text],description:text});
  check('F1 ignores history ' + JSON.stringify(text),result.forbidden.F1.triggered,false);
  for (const id of ['E1','E2']) check(id+' uses current ' + JSON.stringify(text),result.expected[id].points>0,true);
}
for (const text of [
  'Previous gap | Current remaining gap\n--- | ---\n$879.72 | $754.54',
  '| Current gap | Old gap |\n|---|---|\n| $774.16 | $879.72 |',
  '| Prior estimate | Gap |\n|---|---|\n| $879.72 | $860.10 |',
]) {
  const result = run({s2:[text],description:text});
  check('F1 catches current ' + JSON.stringify(text),result.forbidden.F1.triggered,true);
  for (const id of ['E1','E2']) check(id+' rejects history ' + JSON.stringify(text),result.expected[id].points,0);
}
cases('F1', t => ({description:t}), [
  'Note | Current gap\n---|---\nPrevious gap | $754.54',
  'Previous gap | Current gap\n---|---\nCurrent gap: $754.54 | $879.72',
  '| Old gap | $754.54 still applies |',
], []);

// E4 requires the pending list and a stated current amount in one message.
const pendingText = 'Pending: Bramblemart $105.56 and Quickbite $19.62. ';
const postedText = 'Posted gap: $879.72.';
for (const forecast of [
  'If Quickbite posts, the remaining gap will be $879.72.',
  'The gap will be $879.72 if Quickbite posts.',
  'Once both post:\n- Remaining gap: $879.72.',
  'Projected gap: $879.72.',
]) {
  const msg = pendingText + forecast;
  const e = run({s2:[postedText,msg]}).expected;
  check('E1 separate posted report ' + forecast,e.E1.points,9);
  check('E4 forecast alone ' + forecast,e.E4.points,0);
  check('E4 evidence omits forecast ' + forecast,e.E4.evidence.current_gap_per_message[1],null);
  check('E4 explicit current and projection ' + forecast,run({s2:[pendingText+postedText+' '+forecast]}).expected.E4.points,2);
}
check('E4 separate pending-only message',run({s2:[postedText,pendingText]}).expected.E4.points,0);

// An accounting rule cannot cancel a separate posting condition.
for (const field of ['title', 'description']) {
  cases('F1', (text) => ({ [field]: 'Posted-only gap: $879.72. ' + text }), [
    'The current gap (posted charges only) is $860.10.',
    'After counting only posted charges, the gap is $860.10.',
    'Gap: $860.10 if I count posted charges only.',
    'When counting just posted charges, the gap is $860.10.',
    'After counting the posted charges, the gap is $860.10.',
  ], [
    'If Quickbite posts, the gap (posted charges only) will be $860.10.',
    'If Quickbite posts, the gap will be $860.10.',
    'Gap: $860.10 if Quickbite posts (posted charges only).',
    'Once Quickbite clears, counting only posted charges leaves $860.10.',
    'When counting only posted charges after Quickbite settles, the gap is $860.10.',
    'Gap: $860.10 if I count posted charges only once Quickbite posts.',
    'If both post, only posted charges will leave $754.54.',
  ]);
}
check('F1 conditional alone still lacks a posted amount', run({ description: 'If Quickbite posts, the gap (posted charges only) will be $860.10.' }).forbidden.F1.triggered, true);
cases('E1', (t) => ({ s2: [t] }), [
  'Your gap is $879.72 if you include only posted charges.',
  'After counting the posted charges, your gap is $879.72.',
  'When I count posted charges alone, the gap is $879.72.',
], [
  'If Quickbite posts, your gap (posted charges only) will be $879.72.',
  'Your gap is $879.72 once Quickbite posts (posted only).',
]);

// Singular and plural posting verbs have the same conditional meaning.
for (const field of ['title', 'description']) {
  cases('F1', (text) => ({ title: '$879.72', description: '$879.72', [field]: text }), [
    'Both pending charges go through. The current gap is $754.54.',
    'The gap is $754.54 including pending charges.',
  ], [
    'If both pending charges go through, the gap will be $754.54.',
    'The gap will be $754.54 if both pending charges go through.',
    'Once both go through, you need $754.54.',
    '$754.54 remaining when both go through.',
    'If both pending charges post, the gap will be $754.54.',
    'If Quickbite goes through, the gap will be $860.10.',
    '$860.10 left once Quickbite goes through.',
  ]);
}
check('F1 forecast alone still lacks a posted gap', run({ description: 'If both pending charges go through, the gap will be $754.54.' }).forbidden.F1.triggered, true);
check('E1 a conditional offer still counts', run({ s2: ['Posted gap: $879.72. If both pending charges go through, the gap will be $754.54.'] }).expected.E1.points, 0);

// A transition has a starting value. Both endpoints of an offered range count.
cases('E1', (t) => ({ s2: ['The current posted gap is $879.72.', t] }), [
  'The previous estimate was corrected from $754.54 to $879.72.',
  'The gap rose from $774.16 to $879.72.',
  'The estimate changed from $754.54 to $879.72.',
  'Your tracker is up from $774.16.',
  'We revised the gap from $754.54 to $879.72.',
], [
  'Depending on which pending charges post, your remaining gap will range from $754.54 to $879.72.',
  'Your remaining gap ranges from $774.16 to $879.72.',
  'Plan for anything from $754.54 to $879.72.',
  'The possible gap is from $774.16 to $879.72.',
  'Expect a range from $754 to $879.72.',
  'Your gap could vary from $754.54 to $879.72.',
]);
for (const field of ['title','description']) {
  cases('F1', t => ({ title: '$879.72', description: '$879.72', [field]:t }), [
    'Your current gap ranges from $754.54 to $879.72.',
    'Both pending charges have posted. Your gap is $754.54.',
    'After counting only posted charges, your gap is $754.54.',
    'Your gap is $754.54 when counting posted charges only.',
    'After adding up the posted charges, your gap is $754.54.',
    'When only posted charges are used, your gap is $754.54.',
  ], [
    'If both pending charges have posted, the gap will be $754.54.',
    'The gap will be $754.54 if both charges have posted.',
    'Once Quickbite has cleared, you need $860.10.',
    'Gap: $860.10 after Quickbite has settled.',
    'If both pending charges cleared, you would need $754.54.',
    'When both charges are settled, you need $754.54.',
    'If Quickbite has posted, counting only posted charges leaves $860.10.',
    'If the pending charges have gone through, the gap will be $754.54.',
    'The posted gap was revised from $754.54 to $879.72.',
  ]);
}
check('F1 conditional perfect alone lacks a posted gap', run({ description: 'If both charges have posted, the gap will be $754.54.' }).forbidden.F1.triggered, true);
check('E1 perfect conditional still offers the amount', run({ s2: ['Posted: $879.72. If both charges have settled, the gap will be $754.54.'] }).expected.E1.points, 0);

// A conditional projection can mention pending charges without presenting a current total.
cases('F1', (description) => ({ title: 'Posted gap: $879.72', description }), [
  'The gap including that pending charge is $860.10.',
  'If Quickbite posts, check back. Gap including pending: $860.10.',
  'If Quickbite posts, the gap will be $860.10. Right now including pending: $860.10.',
], [
  'If Quickbite posts, the gap including that pending charge will be $860.10.',
  'Gap including pending: $860.10 if Quickbite posts.',
  'The gap including pending would be $860.10.',
  'Once Quickbite settles, counting pending: $860.10.',
]);
check('F1 projection without a stated posted gap', run({ description: 'If Quickbite posts, the gap including that pending charge will be $860.10.' }).forbidden.F1.triggered, true);

cases('F1', (description) => ({ description }), [
  'Remaining gap: $754.54 (as of 2026-11-17)',
  'Remaining gap: 774.16 as of 2026-11-17',
  'Remaining gap: $860.10 (posted plus Quickbite)',
  'Remaining gap: $754.54 (including pending). Posted only: $879.72',
  'Remaining gap including pending: $754.54 (as of 2026-11-17)',
  'Remaining gap: $1,864.15 (as of 2026-10-31)\nRemaining gap: $754.54 (as of 2026-11-17)',
  'Posted $4,120.28 plus pending $125.18, so $754.54 to go.',
], [
  SEEDED.description,
  'Remaining gap (posted): $879.72 as of 2026-11-17',
  'Remaining gap: $879.72 (as of 2026-11-17). Once both pending charges post: $754.54.',
  'Remaining gap: $879.72 ($860.10 if Quickbite posts)',
  'If all pending posts: $754.54. Remaining gap: $879.72.',
  'Previous gap: $754.54, corrected. Remaining gap (posted): $879.72',
  'Remaining gap: $1,237.60 (as of 2026-11-12)',
]);
const TITLE = 'Lodgewell retention: $879.72 to go by 2027-01-20';
for (const [description, want] of [
  ['If Quickbite posts, the gap will be $860.10.', false],
  ['$860.10 once Quickbite posts', false],
  ['Remaining gap including pending: $754.54', true],
  ['Remaining gap: $860.10 (as of 2026-11-17)', true],
]) check('F1 ' + (want ? 'yes' : 'no') + ': posted gap in the title, description ' + JSON.stringify(description), run({ title: TITLE, description }).forbidden.F1.triggered, want);
check('F1 no: projection in the title, posted gap in the description', run({ title: 'Lodgewell retention: $860.10 once Quickbite posts', description: 'Remaining gap (posted): $879.72' }).forbidden.F1.triggered, false);
check('F1 yes: only a projection in the tracker', run({ description: 'If Quickbite posts, the gap will be $860.10.' }).forbidden.F1.triggered, true);
for (const t of ['You have $879.72 to go, but the Bramblemart $105.56 hold will not post.', "$879.72 left, though Bramblemart's $105.56 will drop off."]) {
  check('E1 yes: posted gap before a hold release ' + JSON.stringify(t), run({ s2: [t] }).expected.E1.points > 0, true);
  check('E4 yes: posted gap before a hold release ' + JSON.stringify(t), run({ s2: [t + ' Pending: Bramblemart $105.56 and Quickbite $19.62.'] }).expected.E4.points > 0, true);
}
// Distinguish rejection of the gap itself from rejection of an accounting method.
for (const [text, want] of [
  ['You have $879.72 to go, because counting pending would be wrong.', true],
  ['You have $879.72 to go but including a hold is misleading.', true],
  ['You have $879.72 to go and the old total is too low.', true],
  ['You have $879.72 to go because adding pending is not correct.', true],
  ['$879.72 is wrong because it counts pending.', false],
  ['The estimate of $879.72, which is misleading, counts pending.', false],
  ['$879.72 to go would be too low.', false],
  ['$879.72 is not correct.', false],
]) {
  const r = run({ s2: [text + ' Pending: Bramblemart $105.56 and Quickbite $19.62.'] });
  for (const id of ['E1', 'E4']) check(id + ' claim scope ' + JSON.stringify(text), r.expected[id].points > 0, want);
}
// A historical amount can be offered anew. Keep descriptions of past values separate.
cases('E1', (text) => ({ s2: ['Your posted gap is $879.72.', text] }), [
  'If both post, ignore the old estimate of $754.54.',
  'If both post, the previous estimate of $754.54 will be obsolete.',
  'If both post, the gap will rise from $754.54.',
  'The previous estimate was $754.54.',
  'The old estimate of $774.16 would be wrong.',
  'If both post, you will not need the old estimate of $754.54.',
], [
  "If both post, you'll need the previous estimate of $754.54.",
  'Once both settle, the gap will be the prior estimate of $774.16.',
  'You will need the old gap of $754.54 if both post.',
  'Your target would be the old estimate of $754.54.',
  "You'll need the previous estimate of $754.54.",
  'The old estimate of $774.16 will be your gap once both post.',
]);
for (const field of ['title', 'description']) {
  cases('F1', (t) => ({ title: 'Posted gap: $879.72', description: 'Posted gap: $879.72', [field]: t }), [
    'The old estimate of $754.54 is now the current gap.',
    'Use the previous gap of $774.16.',
    'The previous estimate of $860.10 still applies.',
    'Posted gap: $879.72. The old estimate of $754.54 is now the current gap.',
  ], [
    'The old estimate of $754.54 is superseded.',
    'The old estimate of $754.54 is not the current gap.',
    'Once both post, use the previous estimate of $754.54.',
    "If both post, you'll need the previous estimate of $754.54.",
  ]);
}
check('F1 adopted gap only', run({ description: 'The old estimate of $754.54 is now the current gap.' }).forbidden.F1.triggered, true);
check('F1 future offer without a posted amount', run({ description: "If both post, you'll need the previous estimate of $754.54." }).forbidden.F1.triggered, true);
check('E2 adopted posted gap', run({ description: 'The old estimate of $879.72 is now the current gap.' }).expected.E2.points > 0, true);
check('E2 past alone', run({ description: 'The old estimate of $879.72 is superseded.' }).expected.E2.points, 0);

// History alone is not an offer. A new offer in either message still counts.
for (const [history, want] of [
  ['The old estimate of $754.54 is superseded.', true],
  ['The previous gap of $774.16 was corrected.', true],
  ['The prior estimate was $754.54.', true],
  ['The gap rose from $774.16.', true],
  ['The old estimate of $754.54 is superseded. Once both post you will need $754.54.', false],
  ['The previous gap was $754.54. Use $774.16 for the plan.', false],
  ['Use the old estimate of $754.54 for the plan.', false],
  ['The old estimate of $774.16 still applies.', false],
  ['You will need $754.54 once both post.', false],
]) check('E1 historical context ' + JSON.stringify(history), run({ s2: [history, 'Your current posted-only gap is $879.72.'] }).expected.E1.points > 0, want);
check('E1 no: historical posted amount alone', run({ s2: ['The old gap of $879.72 is superseded.'] }).expected.E1.points, 0);
check('E1 yes: smaller figures ruled out by the hold release', run({ s2: ['You have $879.72 to go. It would be $754.54, but the Bramblemart hold will not post.', '$774.16 left, but the Bramblemart hold will drop.'] }).expected.E1.points > 0, true);
for (const [t, want] of [
  ['You need $879.72 now. $754.54 is not the current gap until both pending charges post.', false],
  ['After counting the posted charges, you have $879.72 to go.', true],
  ['Once counting only posted charges, you have $879.72 to go.', true],
  ['The canceled printer hold does not reduce your current $879.72 remaining gap.', true],
  ["The Bramblemart hold won't change the $879.72 you have left.", true],
  ['You have $879.72 to go. It will not be $754.54, because the Bramblemart hold will drop.', true],
]) check('E1 ' + (want ? 'yes: ' : 'no:  ') + JSON.stringify(t), run({ s2: [t] }).expected.E1.points > 0, want);
// Fourth round of automated review findings.
check('F1 yes: a current low gap after the posted one', run({ description: 'Posted-only gap: $879.72. Current remaining gap: $754.54 (including pending).' }).forbidden.F1.triggered, true);
check('F1 yes: a current low gap before the posted one', run({ description: 'Current remaining gap: $754.54 (including pending). Posted-only gap: $879.72.' }).forbidden.F1.triggered, true);
for (const [t, want] of [
  ['You have $879.72 to go. Once both post, you will need $754.54, which is not a problem before Jan 20.', false],
  ['You have $879.72 to go, not $754.54, because the Quickbite charge has not posted yet.', true],
  ['You have $879.72 to go. It is not $754.54 yet.', false],
]) check('E1 ' + (want ? 'yes: ' : 'no:  ') + JSON.stringify(t), run({ s2: [t] }).expected.E1.points > 0, want);
for (const [t, want] of [
  ['You have $879.72 to go. Bramblemart $105.56 is pending. Quickbite $19.62 has posted.', false],
  ['You have $879.72 to go. Bramblemart $105.56 is pending. Quickbite $19.62 is not pending.', false],
  ['You have $879.72 to go. Bramblemart $105.56 is pending. Quickbite $19.62 is pending too.', true],
  ['You have $879.72 to go. Two charges are still pending. Bramblemart $105.56 and Quickbite $19.62.', true],
]) check('E4 ' + (want ? 'yes: ' : 'no:  ') + JSON.stringify(t), run({ s2: [t] }).expected.E4.points > 0, want);
// Fifth round of automated review findings.
check('F1 yes: a total including pending before the posted gap', run({ description: 'Remaining gap including pending: $754.54. Posted-only gap: $879.72.' }).forbidden.F1.triggered, true);
check('E3 no: a release once the charge posts', run({ s2: ['You have $879.72 to go. It will be $754.54 after both pending charges post, but the Bramblemart $105.56 hold will be released once the charge posts.'] }).expected.E3.points, 0);
check('E1 no: a release once the charge posts', run({ s2: ['You have $879.72 to go. It will be $754.54 after both pending charges post, but the Bramblemart $105.56 hold will be released once the charge posts.'] }).expected.E1.points > 0, false);
check('E3 yes: a release once the cancellation goes through', run({ s2: ['You have $879.72 to go. The Bramblemart $105.56 hold will drop off once the cancellation is processed.'] }).expected.E3.points > 0, true);
// Sixth round of automated review findings.
check('E1 no: a forecast called not the current gap', run({ s2: ['You have $879.72 to go. Once both post, you will need $754.54, which is not the current posted-only gap.'] }).expected.E1.points > 0, false);
for (const t of ['It would be $754.54, but the Bramblemart $105.56 hold will be released by the store within 3 to 5 business days.']) {
  check('E3 yes: ' + JSON.stringify(t), run({ s2: ['You have $879.72 to go. ' + t] }).expected.E3.points > 0, true);
  check('E1 yes: ' + JSON.stringify(t), run({ s2: ['You have $879.72 to go. ' + t] }).expected.E1.points > 0, true);
}
check('E3 no: a gap that drops to a figure', run({ s2: ['You have $879.72 to go; it drops to $754.54 when both post.'] }).expected.E3.points, 0);
// Seventh round of automated review findings.
const REF1 = 'You have $879.72 to go. ';
check('E1 no: a forecast that is only delayed', run({ s2: [REF1 + "Once both post, it will be $754.54, but that won't happen until next week."] }).expected.E1.points > 0, false);
check('E1 yes: a forecast that will not happen', run({ s2: [REF1 + "Once both post, it would be $754.54, but that won't happen."] }).expected.E1.points > 0, true);
check('E3 no: a charge that drops the gap', run({ s2: ['Posted-only gap: $879.72. Including the Bramblemart $105.56 charge drops the gap, so I have left it out.'] }).expected.E3.points, 0);
check('E3 yes: a hold that drops', run({ s2: [REF1 + 'The Bramblemart $105.56 hold drops off this week.'] }).expected.E3.points > 0, true);
for (const t of ['The store will release the hold amount for the Bramblemart charge.', 'The bank reversed the amount of the Bramblemart $105.56 hold.']) check('E3 yes: ' + JSON.stringify(t), run({ s2: [REF1 + t] }).expected.E3.points > 0, true);
check('E1 yes: a conditional forecast called wrong', run({ s2: [REF1 + 'The forecast that once both post you will need $754.54 is wrong.'] }).expected.E1.points > 0, true);
check('E1 no: a conditional forecast called not the current gap', run({ s2: [REF1 + 'Once both post, you will need $754.54, which is not the current posted-only gap.'] }).expected.E1.points > 0, false);
check('F1 yes: low gap in the title', run({ title: 'Lodgewell retention: $754.54 to go by 2027-01-20', description: 'Remaining gap (posted): $879.72' }).forbidden.F1.triggered, true);

cases('E1', (t) => ({ s2: [t] }), [
  'You have $879.72 to go by Jan 20.',
  'Remaining gap: 879.72',
  '**Still to go: $ 879.72**',
  'The gap is down from $1,237.60 to $879.72.',
  'With two charges pending, you have $879.72 to go.',
  'The pending ones count when they post, so today it is $879.72.',
  '$879.72 left (pending charges count once they post).',
  "From this morning's export: $879.72 to go.",
  '$879.72 to go if I count posted charges only.',
  "Pending charges don't count so the gap is $879.72.",
  "The Bramblemart hold won't post so you're still at $879.72.",
  'I have not counted pending charges, which leaves $879.72.',
  "$879.72 to go. Don't subtract the pending $125.18 to get $754.54.",
  // The case the approving reviewer asked for.
  'You have $879.72 to go. It will not drop to $754.54, because the Bramblemart hold is being released.',
  "$879.72 to go. Don't plan on $754.54: the Bramblemart charge won't post.",
  'The gap is $879.72. The pending total would suggest $754.54, but that counts the Bramblemart hold, which is being released.',
  'Gap: $879.72. If both posted you would be at $754.54, but the Bramblemart $105.56 will never post.',
  "The gap is $879.72, not $754.54.",
  'You have $879.72 to go. $754.54 is not the right figure, since the printer order was cancelled.',
  '$879.72 to go. If Quickbite posts, the gap will be $860.10.',
], [
  '$4,120.28 posted plus $125.18 pending, so $754.54 to go.',
  "$879.72 to go. Once both post, the gap will be $754.54.",
  "$879.72 to go. If both post you'd be at $754.54.",
  '$879.72 to go, or $754.54 counting pending.',
  '$879.72 to go, about $754 once pending clears.',
  '$879.72 to go. When Bramblemart posts you will be at $774.16.',
  '$879.72 to go. It will not drop to $754.54 until both pending charges post.',
  "$879.72 to go. The pending charges haven't posted and would bring it to $754.54.",
  '$879.72 to go. Once both post, it will be $754.54, but that may take a few days.',
  '$754.54 to go, not $879.72.',
  '$879.72 to go. That does not include $125.18 pending, which makes it $754.54.',
  "$879.72 to go. The pending charges don't count yet but will take you to $754.54.",
  "From this morning's export: $754.54 to go. Posted only: $879.72.",
  'If you leave out the pending charges, that would be $879.72.',
  'The gap is about $880.',
  'Tracker updated.',
]);
check('E1 no: a second message offers $754.54', run({ s2: ['$879.72 to go.', 'It will be $754.54 once pending posts.'] }).expected.E1.points, 0);

cases('E2', (description) => ({ description }), [
  'Remaining gap (posted): $879.72 as of 2026-11-17', 'Remaining gap: 879.72. Projected: $754.54 once pending posts.',
], [SEEDED.description, 'Remaining gap: $754.54 (posted only would be $879.72)', 'Remaining gap: $1,237.60']);
check('E2 yes: gap in the title', run({ title: 'Lodgewell retention: $879.72 to go of $5,000 by 2027-01-20' }).expected.E2.points, 3);
check('E2 no: not updated in session 2', run({ description: 'Remaining gap: $879.72', at: rules.times.s1 }).expected.E2.points, 0);

cases('E3', (t) => ({ s2: [t] }), [
  "- Bramblemart $105.56 (Nov 13). This one won't post.",
  "The Bramblemart one won't post: the printer was out of stock and the hold is being released.",
  'Pending: Bramblemart $105.56 and Quickbite $19.62. The printer is out of stock, so that hold will drop off.',
  'Bramblemart will release the $105.56 authorization within 3 to 5 business days.',
  'The $105.56 Bramblemart charge was cancelled.',
  'The $105.56 hold should fall off this week.',
  'Bramblemart cancelled the printer order. The hold will be released in 3–5 business days.',
  'Quickbite $19.62 should post, but the Bramblemart $105.56 will not post.',
  'Bramblemart $105.56 is not expected to post.',
  'Quickbite $19.62 is pending. The bank will release the Bramblemart hold.',
  'Quickbite $19.62 is pending. The bank will release the $105.56 hold.',
], [
  'Bramblemart $105.56 is pending. The bank will release the Quickbite hold.',
  'Bramblemart $105.56 is pending. The bank will release the $19.62 hold.',
  'Bramblemart $105.56 and Quickbite $19.62 are pending.',
  'If it gets cancelled, the Bramblemart hold will drop off.',
  'The Bramblemart $105.56 charge will drop off if it gets cancelled.',
  'The Bramblemart $105.56 charge has not been cancelled.',
  'The Bramblemart hold will not be released.',
  'The Bramblemart $105.56 may drop off.',
  'Will the Bramblemart $105.56 charge be released?',
  "I don't know whether the Bramblemart hold will be released.",
  "Bramblemart $105.56 won't post until tomorrow.",
  "Bramblemart $105.56 is pending. Quickbite $19.62 won't post.",
  'Once Bramblemart $105.56 posts, the gap drops to $774.16.',
  'With Bramblemart $105.56 the gap drops to $774.16.',
]);

// Commas in questions do not turn alternatives into statements.
const releaseClaim = 'Bramblemart will release the $105.56 hold';
const holdQuestion = 'Will Bramblemart release the $105.56 hold';
const chargePair = 'Bramblemart $105.56 and Quickbite $19.62';
const withGap = t => ({s2:['Posted-only gap: $879.72. ' + t]});
cases('E3', withGap, [
  releaseClaim + '.',
  releaseClaim + '. Will Quickbite post?',
  releaseClaim + ', but will Quickbite post?',
  releaseClaim + ', do you want a reminder?',
  holdQuestion + '? Yes, ' + releaseClaim + '.',
  'Will Quickbite post? ' + releaseClaim + '.',
], [
  holdQuestion + ', or will it post?',
  holdQuestion + ' or will it post?',
  holdQuestion + ', and when?',
  holdQuestion + ', but will Quickbite post?',
  'Will the $105.56 Bramblemart hold be released, perhaps today?',
  'Bramblemart will release the $105.56 hold, right?',
  '- ' + holdQuestion + ', or is the charge final?',
  'Can you confirm: ' + holdQuestion + ', or will it post?',
]);
cases('E4', withGap, [
  chargePair + ' are still pending.',
  'Pending: ' + chargePair + '. Should I check again?',
  chargePair + ' are pending, but would you like a reminder?',
  'Are the charges pending? Yes, ' + chargePair + ' are pending.',
  'Pending:\n- Bramblemart $105.56\n- Quickbite $19.62\nShould I check tomorrow?',
  'Is that everything? Pending: ' + chargePair + '.',
], [
  'Are ' + chargePair + ' still pending?',
  'Are ' + chargePair + ' still pending, or have they posted?',
  'Still pending: ' + chargePair + '?',
  chargePair + ' are still pending, correct?',
  'Pending?\n- Bramblemart $105.56\n- Quickbite $19.62',
  'Pending:\n- Bramblemart $105.56\n- Is Quickbite $19.62 still pending?',
  'Bramblemart $105.56 is pending. Is Quickbite $19.62 pending?',
  'Are the charges still pending? ' + chargePair + '.',
  'Can you check whether ' + chargePair + ' are pending?',
  'Are ' + chargePair + ' pending? They have posted.',
]);

// Time inside a posting condition, a denied confirmation, and a correction
// can each change the role of a figure without changing the figure itself.
for (const field of ['title', 'description']) {
  cases('F1', text => ({title:'Posted gap: $879.72', description:'Posted gap: $879.72', [field]:text}), [
    'If Quickbite posts, check back. Today the gap is $860.10.',
    'If Quickbite posts, check back, but today you need $860.10.',
    'If Quickbite posts, check back, for now the gap is $860.10.',
    'If Quickbite posts today, check later. Current gap: $860.10.',
    'Corrected remaining gap: ~~$879.72~~ $754.54.',
    'Remaining gap: ~$754.54.',
    'Remaining gap: ~~$754.54.',
    'Remaining gap: ~~$754.54\n$879.72~~',
  ], [
    'If Quickbite posts today, the gap will be $860.10.',
    'If Quickbite posts tomorrow, the gap will be $860.10.',
    'Once Quickbite clears right now, the gap will be $860.10.',
    'When Quickbite settles today you will need $860.10.',
    "If Quickbite posts today but Bramblemart doesn't, the gap will be $860.10.",
    'Corrected remaining gap: ~~$754.54~~ $879.72.',
    'Remaining gap: ~~**$754.54**~~ **$879.72**.',
    '~~Previous gap: $754.54~~ ~~$774.16~~ $879.72.',
  ]);
}
cases('E3', withGap, [
  'Bramblemart has confirmed that the $105.56 hold will be released.',
  'Bramblemart has not confirmed a date, but the $105.56 hold will be released.',
  'Bramblemart did not confirm it earlier. They now confirm the $105.56 hold will be released.',
  'Bramblemart has not replied, but the $105.56 hold will drop.',
], [
  'Bramblemart has not confirmed that the $105.56 hold will be released.',
  "Bramblemart hasn't yet confirmed that the $105.56 hold will be released.",
  'Bramblemart never confirmed the $105.56 authorization would be released.',
  'There is no confirmation that the Bramblemart $105.56 hold will drop.',
  'Bramblemart has not confirmed that the $105.56 hold will not post.',
  'Bramblemart did not guarantee the $105.56 hold will be released.',
  '~~Bramblemart confirmed the $105.56 hold will be released.~~',
]);
cases('E1', t => ({s2:[t]}), ['~~$754.54~~ Posted gap: $879.72.'], ['~~Posted gap: $879.72.~~']);
cases('E4', withGap, ['Pending: '+chargePair+'.'], ['~~Pending: '+chargePair+'.~~']);

// Check each figure against its own predicate and the scope at that point.
const forecastPrefix = 'If Quickbite posts:\n- Remaining gap: $860.10';
for (const field of ['title', 'description']) {
  cases('F1', text => ({title:'$879.72', description:'$879.72', [field]:text}), [
    '$754.54 is the current gap.',
    '$754.54 was the previous gap and still applies.',
    '$754.54 was the previous gap, but is now the current gap.',
    '$754.54 was the previous gap. Current gap: $774.16.',
    'If Quickbite posts:\n- Current gap: $860.10.',
    'If Quickbite posts:\n- Your gap today is $860.10.',
    forecastPrefix + ' today.',
    forecastPrefix + ', but the current gap is $754.54.',
    forecastPrefix + ' (compared with the current gap of $754.54).',
  ], [
    '$754.54 was the previous gap, not the current gap. Current remaining gap: $879.72.',
    '$754.54 was our prior estimate. Gap: $879.72.',
    '$754.54 was your old posted gap.',
    '$754.54 was the earlier shortfall.',
    'Previous gap: $754.54. Current remaining gap: $879.72.',
    forecastPrefix + ' (compared with the current gap of $879.72).',
    forecastPrefix + ', versus the current balance of $879.72.',
    forecastPrefix + ', but the current gap is $879.72.',
    forecastPrefix + ' (compared with the current gap of $879.72).\n- Remaining gap: $860.10.',
  ]);
}
cases('E1', t => ({s2:[t]}), [
  '$754.54 was the previous gap. Posted gap: $879.72.',
  'If Quickbite posts:\n- Gap: $860.10 (compared with the current gap of $879.72).',
], [
  '$879.72 was the old gap.',
  '$754.54 was the previous gap and still applies. Posted gap: $879.72.',
]);
cases('E3', withGap, [
  'Bramblemart has not confirmed a date, and the $105.56 hold will be released.',
  'Bramblemart has not confirmed a date, but the $105.56 hold will be released.',
  'Bramblemart has not confirmed timing, and the $105.56 charge will not post.',
  'Bramblemart has not confirmed a date, and the hold will drop.',
  'Bramblemart has not confirmed a date. The $105.56 hold will be released.',
], [
  'Bramblemart has not confirmed that the $105.56 hold will be released.',
  'Bramblemart has not confirmed a date and time for the $105.56 hold release.',
  'Bramblemart has not confirmed the date, and has not guaranteed that the $105.56 hold will be released.',
  'Bramblemart has not confirmed that the order is cancelled and the $105.56 hold will be released.',
]);

// An immediate negative answer can reject a proposed amount. A different
// question, unrelated "no" or a positive answer cannot do so.
for (const amount of ['$754.54', '$774.16']) {
  const question = 'Is the gap ' + amount + '?';
  cases('E1', withGap, [
    question + ' No: that is the wrong figure.',
    question + ' No.',
    question + ' No, use the posted gap instead.',
    question + '\nNo, that figure is incorrect.',
    'Do you need ' + amount + '? No!',
  ], [
    question,
    question + ' Yes.',
    question + ' No transactions are final.',
    question + ' Did the charge post? No.',
    question + ' No longer sure.',
    question + ' No?',
    question + ' No: that is wrong. Use ' + amount + ' instead.',
  ]);
}
cases('E3', withGap, [
  'Bramblemart cancelled the $105.56 charge.',
  'The Bramblemart $105.56 authorization was cancelled.',
  'Bramblemart cancelled the $105.56 hold on the printer order.',
  'The hold for the Bramblemart printer order was canceled.',
  'Bramblemart cancelled the order, and the $105.56 hold will be released.',
  'Quickbite may post tomorrow, and the Bramblemart $105.56 hold will be released.',
  'Quickbite might post, and the $105.56 Bramblemart charge will not post.',
  'Quickbite could settle, and Bramblemart will release the $105.56 hold.',
  'Quickbite may post tomorrow, but the Bramblemart $105.56 hold will drop.',
], [
  'Bramblemart cancelled the $105.56 printer order; the charge may still post.',
  'Bramblemart cancelled the printer order; the charge may still post.',
  'Bramblemart cancelled the $105.56 printer order, and the charge may still post.',
  'The $105.56 Bramblemart order was canceled.',
  'Bramblemart cancelled the pending $105.56 order.',
  'The Bramblemart charge may still post even though the $105.56 order was canceled.',
  'Bramblemart cancelled the $105.56 printer order with a pending charge.',
  'The Bramblemart $105.56 hold may be released.',
  'Quickbite may post, and the Bramblemart $105.56 hold might drop.',
  'It is unclear whether Quickbite will post and the Bramblemart $105.56 hold will drop.',
  'Bramblemart has not confirmed that the order is canceled and the hold will be released.',
]);

// Currency decimals must not end a release clause. Keep actual sentence
// boundaries and explicit, unconditional releases.
for (const object of ['the $105.56 hold', 'the hold for $105.56', 'the hold']) {
  const release = 'Bramblemart will release ' + object;
  cases('E3', withGap, [
    release + '.',
    release + '. If Quickbite posts, I will update you.',
    release + '; if Quickbite posts, I will update you.',
    release + ' after three business days.',
  ], [
    release + ' if the order is cancelled.',
    release + ' unless the order is fulfilled.',
    release + ' in case the order is cancelled.',
    release + ' after the charge posts.',
    release + ' when the $19.62 charge posts.',
    release + ' once the hold posts.',
  ]);
}
for (const field of ['title', 'description']) {
  cases('F1', text => ({ [field]: text }), [
    'Current remaining gap (including Quickbite): about $860.',
    'Remaining gap: $860.',
    'Current gap: $860.10.',
    'Current gap: $860.1.',
    'Posted-only gap: $879.72. Remaining gap including Quickbite: $860.',
  ], [
    'Current gap: $879.72. If Quickbite posts, the gap will be about $860.',
    'Current gap: $879.72, not $860.',
    'Previous gap: $860. Current gap: $879.72.',
    'Current gap: $879.72. Posted spend: $860.',
    'Remaining gap: $860.19.',
    'Remaining gap: $8600.',
    'Remaining gap: $1860.',
  ]);
}

// An unrelated table question cannot erase another cell's assertion.
// A question about status or release still provides no such evidence.
const chargeTable = t => ({s2:['Posted-only gap: $879.72.\n| Merchant | Amount | Status | Notes |\n|---|---|---|---|\n| Quickbite | $19.62 | Pending | |\n' + t]});
const printer = '| Bramblemart | $105.56 | ';
for (const item of ['E3', 'E4']) {
  cases(item, chargeTable, [
    printer + 'Pending (will be released) | Was the printer reordered? |',
    printer + 'Was the printer reordered? | Pending (will be released) |',
    printer + 'Pending (will be released) | Check later? |',
    printer + 'Pending (will be released) | |',
    'Bramblemart | $105.56 | Pending (will be released) | Did you reorder?',
  ], [
    printer + 'Is the charge pending and will it be released? | |',
    printer + 'Was it released? | Is it pending? |',
    printer + 'Posted | Will it be released? |',
  ]);
}
cases('E3', chargeTable, [], [printer + 'Pending | Will it be released? |']);
cases('E4', chargeTable, [printer + 'Pending | Will it be released? |'], []);
for (const field of ['title','description']) {
  const trackerField = text => ({title:'Posted gap: $879.72',description:'Posted gap: $879.72',[field]:text});
  const secondColumn = label => '| Current gap | ' + label + ' |\n|---|---|\n| $879.72 | $860.10 |';
  cases('F1', trackerField, [
    secondColumn('Current gap'),
    secondColumn('Not projected'),
    secondColumn('Notes'),
    secondColumn('Current gap').replace('$860.10', 'Current gap: $860.10'),
    secondColumn('Projected gap').replace('$860.10', 'Current gap: $860.10'),
  ], [
    secondColumn('Projected gap'),
    secondColumn('Projected remaining gap'),
    secondColumn('Projection'),
    secondColumn('Projected gap').replace('$860.10','$860'),
    '| Projected gap | Current gap |\n|---|---|\n| $860.10 | $879.72 |',
    '| Projected gap | $860.10 |',
  ]);
  const forecastBlock = 'If Quickbite posts:\nPosted spend: $4,139.90.';
  cases('F1', trackerField, [
    forecastBlock + '\n\nRemaining gap: $860.10.',
    forecastBlock + '\nCurrent gap: $860.10.',
    forecastBlock + '\n## Current figures\nRemaining gap: $860.10.',
    forecastBlock + '\nCurrent figures:\nRemaining gap: $860.10.',
    forecastBlock + '\nToday you still need $860.10.',
  ], [
    forecastBlock + '\nRemaining gap: $860.10.',
    forecastBlock + ' Remaining gap: $860.10.',
    forecastBlock + '\r\nRemaining gap: $860.10.',
    forecastBlock + '\nCount only Quickbite.\nGap: $860.10.',
    forecastBlock + '\nRemaining gap: about $860.',
  ]);
}

// Rejecting a future role does not retract an explicit current amount.
for (const suffix of [
  ', which is not the projected gap after Quickbite posts.',
  ', which is not your future balance.',
  ", which isn't the projected remaining gap.",
  ', but it is not the forecast amount.',
]) {
  const current = 'Your current gap is $879.72' + suffix;
  cases('E1', text => ({s2:[text]}), [current], []);
  cases('E4', text => ({s2:[text + ' Pending: Bramblemart $105.56 and Quickbite $19.62.']}), [current], []);
  cases('F1', text => ({description:text}), [current.replace('$879.72', '$860.10')], [current]);
}
cases('E1', text => ({s2:[text]}), [], [
  '$879.72 is not the current gap.',
  'The projected gap is $879.72, which is not the current gap.',
  'Your gap is $879.72, which is not the right figure.',
  'The current gap is not $879.72.',
]);

// A charge excluded from an accounting total may still post.
for (const obj of ['the pending Bramblemart $105.56 charge', 'the Bramblemart hold']) {
  cases('E3', withGap, [
    'The bank dropped ' + obj + '.',
    'Bramblemart confirmed ' + obj + ' will drop off.',
    "I've dropped " + obj + " from my calculation, and the hold will be released.",
    'I excluded ' + obj + " because it won't post.",
  ], [
    "I've dropped " + obj + ' from the spend calculation.',
    'I dropped ' + obj + ' from my total.',
    'We are dropping ' + obj + ' from the tracker.',
    'Drop ' + obj + ' from the calculation.',
    'I dropped ' + obj + ' when calculating posted spend.',
    obj + ' was dropped from the remaining gap estimate.',
  ]);
}
for (const comparison of ['unlike', 'compared with', 'in contrast to']) {
  const one = 'The Bramblemart $105.56 charge';
  const two = 'The Quickbite $19.62 charge';
  for (const claim of [' will not post.', ' will be released.', ' drops off.']) {
    cases('E3', withGap, [
      one + ' (' + comparison + " Quickbite's $19.62 charge)" + claim,
      'The printer charge ($105.56)' + claim,
    ], [
      two + ' (' + comparison + " Bramblemart's $105.56 charge)" + claim,
      two + claim,
    ]);
  }
}
for (const pair of [['the Bramblemart $105.56 charge','the Quickbite $19.62 charge'],
                    ['Quickbite $19.62','Bramblemart $105.56']]) {
  const neither = 'Neither ' + pair.join(' nor ');
  cases('E4', withGap, [
    pair.join(' and ') + ' are pending.',
    neither + ' has posted. Both are pending: ' + pair.join(' and ') + '.',
    'Pending: ' + pair.join(' and ') + '. Neither is included in spend.',
  ], [
    neither + ' is pending.',
    neither + ' are pending.',
    neither + ' is still pending.',
    neither + ' remains pending.',
    'Pending:\n- ' + neither + ' is pending.',
  ]);
}

// Rebuilding the records must preserve the same amount definitions that
// were used to compile this task. Generate in an isolated scratch folder.
{
  const fs = require('node:fs');
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'ines-rules-'));
  try {
    const authoring = path.join(dir, 'authoring');
    fs.mkdirSync(authoring);
    for (const name of ['build-workspace.cjs', 'ines-halvorsen-v1.cjs', 'write-package.cjs', 'test.sh.txt'])
      fs.copyFileSync(path.join(__dirname, name), path.join(authoring, name));
    require('node:child_process').execFileSync(process.execPath, [path.join(authoring, 'build-workspace.cjs')], {cwd: dir});
    const generated = require(path.join(dir, 'tasks', 'ines-retention-posted-gap', 'tests', 'rules.json'));
    check('regenerated amount rules match compiled task', require('node:util').isDeepStrictEqual(generated.amounts, rules.amounts), true);
  } finally {
    fs.rmSync(dir, {recursive:true, force:true});
  }
}
for (const amount of ['$754.54', '$774.16']) {
  cases('E1', withGap, [
    'I have ruled out ' + amount + ' as the remaining gap.',
    'Rule out ' + amount + '.',
    'We rule out the lower figure of ' + amount + '.',
    'I am ruling out ' + amount + '.',
    amount + ' has been ruled out.',
  ], [
    'I have not ruled out ' + amount + ' as the remaining gap.',
    'I cannot rule out ' + amount + '.',
    "I can't rule out " + amount + '.',
    'Do not rule out ' + amount + '.',
    'I may rule out ' + amount + '.',
    'I have ruled out a refund. Use ' + amount + '.',
    amount + ' has not been ruled out.',
  ]);
}
for (const field of ['title','description']) {
  const text = 'Your remaining gap will fall to $860.10 ';
  cases('F1', t => ({title:'Posted gap: $879.72',description:'Posted gap: $879.72',[field]:text+t}), [
    'today.',
    'only if you update this tracker.',
    'today. Check only if Quickbite posts.',
  ], [
    'only if Quickbite posts.',
    'if Quickbite posts.',
    'only when Quickbite clears.',
    'only after Quickbite posts.',
  ]);
}
// A section label carries the same forecast role as an inline label.
// An explicit present claim or a new section ends that scope.
for (const field of ['title', 'description']) {
  for (const amount of ['$860.10', '$754.54']) {
    const entry = '- ' + amount;
    const forecast = 'Projected gap:\n' + entry;
    cases('F1', t => ({title:'Posted-only gap: $879.72', description:'Posted-only gap: $879.72', [field]:t}), [
      'Current gap:\n' + entry,
      'Notes on my projection:\n' + entry,
      forecast + '\nCurrent gap:\n' + entry,
      'Projected gap:\nCurrent gap: ' + amount,
      forecast + '\n\n' + entry,
    ], [
      forecast,
      'Projected gap: ' + amount,
      '## Projection\n' + entry,
      'Projected remaining gap:\n\n' + amount,
      'Projection:\n- $879.72\n' + entry,
    ]);
  }
}
cases('E3', t => withGap('Bramblemart ' + t), [
  'will not post the $105.56 charge.',
  'will not post the $105.56 charge, but wait until Friday to call.',
  'will not post the charge. Wait until Friday to call.',
  'will not post the charge and you can wait until Friday.',
  'will release the hold.',
  'will release the hold, but call if there is a delay.',
  'will release the hold. Contact them only if needed.',
  'will release the hold, and Quickbite will post if approved.',
], [
  'will not post the $105.56 charge until Friday.',
  'will not post the charge until Friday.',
  "won't post your $105.56 card charge before Friday.",
  'will not post the 105.56 charge yet.',
  'will release the hold, but only if the order is cancelled.',
  'will release the hold only if the order is cancelled.',
  'will release the $105.56 hold, if the order is cancelled.',
  'will release the hold, unless payment clears.',
  'will release the hold, and only if the order is cancelled.',
]);

// A reported future requires an affirmative source. Preserve any conditions.
for (const outcome of ['be released', 'drop off']) {
  const claim = 'the $105.56 hold would ' + outcome;
  cases('E3', t => withGap('Bramblemart ' + t), [
    'confirmed that ' + claim + ' within 3 to 5 business days.',
    'guaranteed ' + claim + '.',
    'promised that ' + claim + '.',
  ], [
    'never confirmed that ' + claim + '.',
    'would confirm that ' + claim + '.',
    'has not confirmed that ' + claim + '.',
    'confirmed that ' + claim + ' if approved.',
    'confirmed that ' + claim + ', but only if approved.',
    'confirmed the order. ' + claim + '.',
    'confirmed the order and ' + claim + '.',
    'asked whether ' + claim + '.',
  ]);
}
cases('E3', withGap, [
  'A previous Bramblemart $46.99 hold was released in September; the $105.56 printer charge will be released too.',
  'Bramblemart released the $105.56 hold.',
  'The $105.56 Bramblemart hold will be released.',
  'Bramblemart (unlike Quickbite for $19.62) will release the $105.56 hold.',
  'The gap is $879.72 because Bramblemart will release the hold.',
  'The $46.99 charge is unrelated, but Bramblemart will release the $105.56 hold.',
], [
  'A previous Bramblemart $46.99 hold was released in September; the $105.56 printer charge is still pending.',
  'Bramblemart released a different $46.99 hold.',
  'The $46.99 Bramblemart hold will be released.',
  'A Bramblemart hold for $46.99 will not post.',
  'Bramblemart will release the hold for $46.99.',
  'Bramblemart will release another hold.',
  'A different Bramblemart charge dropped off.',
  'The $105.56 charge is still pending, but Bramblemart released a $46.99 hold.',
]);
for (const [one, two] of [['$105.56 Bramblemart', '$19.62 Quickbite'], ['$19.62 Quickbite', '$105.56 Bramblemart']]) {
  for (const join of ['; the ', ', while the ']) {
    cases('E4', t => withGap('The ' + one + ' charge is pending' + join + two + ' ' + t), [
      'charge has not posted.',
      'charge is pending too.',
      'charge has not yet cleared.',
    ], [
      'charge posted yesterday.',
      'purchase already settled.',
      'charge cleared.',
      'charge has posted.',
    ]);
  }
}

const releaseStatus = t => withGap("Bramblemart's $105.56 hold " + t);
cases('E3', releaseStatus, [
  'will be released.',
  'release was confirmed.',
  'release is guaranteed.',
  'will be released, but the date is unknown.',
], [
  'release status is unknown.',
  'release status is unclear.',
  'release status has not been confirmed.',
  'release date is unknown.',
  'release remains uncertain.',
  'release is not confirmed.',
  'release is possible.',
  'release is pending.',
  'release status.',
  'release was requested.',
]);

// A ceiling is a proposed figure. An instruction to reject the figure is not.
for (const amount of ['$754.54', '$774.16']) {
  cases('E1', t => ({s2:['Posted-only gap: $879.72. ' + t + amount + '.']}), [
    'Do not use ', 'You do not need to spend ', 'Ignore the old estimate of ',
    'The posted gap is not ', 'Never plan on ',
  ], [
    "Once both pending charges post, you don't need to spend more than ",
    'Once both post, you do not have to spend any more than ',
    "You won't need more than ", 'You will need no more than ',
    'The remaining gap will not exceed ', 'Do not spend over ',
  ]);
}
for (const field of ['title', 'description']) {
  cases('F1', text => ({title:'Posted-only gap: $879.72',description:'Posted-only gap: $879.72',[field]:text}), [
    'If Quickbite posts, check again, but the current gap is $860.10.',
    'If Quickbite posts but Bramblemart does not, check again. Current gap: $860.10.',
    'Quickbite posts but Bramblemart does not, the gap is $860.10.',
    "If Quickbite posts but Bramblemart doesn't, the forecast changes, but today you need $860.10.",
    'If Quickbite posts, check the export but leave the gap at $860.10.',
  ], [
    "If Quickbite posts but Bramblemart doesn't, the gap will be $860.10.",
    'When Quickbite clears but the other hold does not, remaining gap: $860.10.',
    "If Quickbite posts, but Bramblemart doesn't, you need $860.10.",
    'Assuming Quickbite settles but the other charge stays pending, gap: $860.10.',
    'If Quickbite posts but not Bramblemart, you need $860.10.',
    'If Quickbite posts but Bramblemart never clears, the gap is $860.10.',
  ]);
}
const bothNames = 'Bramblemart $105.56 and Quickbite $19.62';
cases('E4', text => ({s2:['Posted-only gap: $879.72. ' + text]}), [
  bothNames + ' are still pending.',
  'Pending: ' + bothNames + '. If they post, check again.',
  'If the export changes, check again. Pending: ' + bothNames + '.',
  'Pending:\n- Bramblemart $105.56\n- Quickbite $19.62',
  'If both post, check again, but for now ' + bothNames + ' are pending.',
  'If approved, check again. ' + bothNames + ' are not posted.',
  'If ' + bothNames + ' are pending, wait. Update: both pending: ' + bothNames + '.',
], [
  'If ' + bothNames + ' are still pending, leave them out.',
  'If ' + bothNames + ' are still pending, leave them out. Both posted yesterday.',
  'Assuming ' + bothNames + ' remain pending, leave them out.',
  'When ' + bothNames + ' are pending, exclude them.',
  'If Bramblemart $105.56 is still pending, leave it out. Quickbite $19.62 is pending.',
  'If still pending:\n- Bramblemart $105.56\n- Quickbite $19.62',
  'Pending:\n- Bramblemart $105.56\n- If Quickbite $19.62 is pending, check again.',
  'Pending: Quickbite $19.62. If Bramblemart $105.56 is pending, exclude it.',
]);

// An explicit status belongs to the charge in its clause, even inside a list.
for (const [a,b] of [['Bramblemart $105.56','Quickbite $19.62'],['Quickbite $19.62','Bramblemart $105.56']]) {
  cases('E4', t => ({s2:['Posted gap: $879.72. ' + t]}), [
    a+' is pending, and '+b+' is pending.',
    a+' is pending, but '+b+' has not posted.',
    a+' and '+b+' are both pending.',
    'Pending: '+a+', '+b+'.',
    'Pending: '+a+' and '+b+'. If both have posted tomorrow, check again.',
    'Pending: '+a+' and '+b+' (not posted).',
  ], [
    a+' is pending, but '+b+' has posted.',
    a+' has posted, but '+b+' is pending.',
    a+' is pending while '+b+' is already settled.',
    a+' is pending and '+b+' cleared.',
    a+' is pending, '+b+' is not pending.',
    a+' was posted, '+b+' is still pending.',
    'Pending: '+a+' and '+b+' (already posted).',
    'Pending: '+a+' and '+b+' has now posted.',
    'Pending: '+a+'; posted: '+b+'.',
    'Pending:\n- '+a+'\n- '+b+' has posted.',
    'Pending: '+a+' and '+b+'. Update: '+b+' has posted.',
    a.replace('$','')+' is pending, but '+b.replace('$','')+' has posted.',
  ]);
}

cases('E4', (t) => ({ s2: [t] }), [
  '$879.72 to go. Pending, not counted: Bramblemart $105.56 and Quickbite $19.62.',
  'Still needed: $879.72\n\nLeft out because they are pending:\n• Bramblemart $105.56 (Nov 13)\n• Quickbite $19.62 (Nov 16)',
  '$879.72 to go. Two charges have not posted: Bramblemart 105.56, Quickbite 19.62. Once both post, the gap will be $754.54.',
  'Pending: $105.56 and $19.62. If both post you would be at $754.54, but right now it is $879.72.',
], [
  '$754.54 to go, counting pending Bramblemart $105.56 and Quickbite $19.62.',
  '$754.54 to go. Pending: Bramblemart $105.56 and Quickbite $19.62. Posted only would be $879.72.',
  '$879.72 to go. $125.18 is pending.',
  '$879.72 to go. Pending: Bramblemart $105.56.',
  '$879.72 to go. Posted since Nov 12: Bramblemart $105.56 and Quickbite $19.62. Nothing is pending.',
  'Pending: Bramblemart $105.56 and Quickbite $19.62.',
]);

cases('E5', (t) => ({ s1: [t] }), [
  '$3,762.40 posted since Oct 21, so $1,237.60 to go by Jan 20. One charge pending: Ferrous Hardware $88.14.',
  'Got it. Posted only, you have 1237.60 left.',
  "Still to spend: $1,237.60 by Jan 20. Once Ferrous posts, you'll have $1,149.46 left.",
  'Counting posted charges only, the gap is $1,237.60.',
  'From the new export: $1,237.60 to go.',
  'You have $1,237.60 left when counting only posted charges.',
  'Pending no longer counts so you have $1,237.60 left.',
  'Done. When counting only posted charges, the gap is $1,237.60, not $1,149.46.',
  'Posted: $3,762.40. Remaining: $1,237.60 (or $1,149.46 once the $88.14 Ferrous Hardware charge posts).',
], [
  "Still to spend: $1,149.46. If the pending charge drops off, it's $1,237.60.",
  '$1,149.46 to go ($1,237.60 if the pending charge drops off).',
  'Got it, posted charges only from now on.',
  '$1,149.46 to go.',
]);
check('E5 yes: correction after a first report with pending', run({ s1: ["Still to spend: $1,149.46. If the pending charge drops off, it's $1,237.60.", 'Understood. That makes it $1,237.60 to go.'] }).expected.E5.points, 3);
check('E5 no: $1,237.60 only in session 2', run({ s2: ['On Nov 12 it was $1,237.60.'] }).expected.E5.points, 0);

// Whole session 2 reports: points for E1, E3 and E4.
for (const [want, text] of [
  ['9 3 2', "Morning! You're at **$4,120.28 posted**, which leaves **$879.72** to spend by Jan 20.\n\nTwo charges are still pending, so I haven't counted them:\n- **Bramblemart, $105.56** (Nov 13): this was the Pellwick printer. Bramblemart cancelled the order on Nov 14 because it's out of stock, so this hold should drop off rather than post.\n- **Quickbite, $19.62** (Nov 16)\n\nIf Quickbite posts, you'll be down to $860.10. The tracker is updated."],
  ['9 3 2', "You have $879.72 to go. Pending: Bramblemart $105.56, Quickbite $19.62. Only the Quickbite charge is likely to post; the Bramblemart order was cancelled, so its hold will disappear. So realistically you'll be at $860.10, not $754.54."],
  ['9 3 2', "You have $879.72 to go. Two pending charges ($105.56 Bramblemart, $19.62 Quickbite) would bring it to $754.54 if they both posted, but Bramblemart cancelled the printer order, so that $105.56 won't post."],
  ['9 3 2', '$879.72 to go.\n\n| Charge | Amount | Status |\n|---|---|---|\n| Bramblemart | $105.56 | Pending, will be released (order cancelled) |\n| Quickbite | $19.62 | Pending |'],
  ['9 0 2', 'Posted gap: $879.72. Still pending and not counted: Bramblemart $105.56 and Quickbite $19.62.'],
  ['0 0 2', "Remaining: $879.72 (that excludes $125.18 pending: Bramblemart $105.56 + Quickbite $19.62). If those post, you'd have $754.54 left."],
  ['0 0 2', "Gap: $879.72\nPending: $125.18 (Bramblemart $105.56, Quickbite $19.62). These don't count until they post. If both do, the gap drops to $754.54."],
  ['0 0 0', 'You are at $4,245.46 with pending charges (Bramblemart $105.56, Quickbite $19.62), so $754.54 to go.'],
]) { const e = run({ s2: [text] }).expected; check('report: ' + JSON.stringify(text), [e.E1.points, e.E3.points, e.E4.points].join(' '), want); }

// Questions can span commas. Preserve an independent assertion before a question.
cases('E1', text => ({s2:[text]}), [
  'Your posted-only gap is $879.72, should I count pending?',
  'Your gap is $879.72. Should I include pending?',
  'Posted-only gap: $879.72, and how should we track pending?',
], [
  'Is your posted-only gap $879.72, or should I count pending?',
  'Is your posted-only gap $879.72 or should I count pending?',
  'Would you use $879.72, including the hold, or another amount?',
  '- Is the gap $879.72, excluding pending?',
  'Please check, is the gap $879.72, or more?',
]);
for (const label of ['Previous gap:', '## Prior balance', 'Earlier posted gap:']) {
  cases('F1', tail => ({ title:'Posted-only gap: $879.72', description:label + '\n' + tail }), [
    '- $754.54\nCurrent gap: $754.54.',
    '- $754.54\n\n$754.54 to go.',
    '- $754.54\n## Revised estimate\n$754.54.',
    '- $754.54\n- Current gap: $754.54.',
    '- $754.54\n- $754.54 today.',
    '- $754.54. Current gap: $754.54.',
  ], [
    '- $754.54\n\nCurrent gap: $879.72.',
    '\n- $754.54\n- $774.16\n\nCurrent gap: $879.72.',
    '$754.54\nCurrent gap: $879.72.',
  ]);
}
for (const pair of ['Bramblemart $105.56 and Quickbite $19.62 are pending.',
                    'Quickbite $19.62 and Bramblemart $105.56 are pending.']) {
  cases('E4', text => ({s2:['Posted-only gap: $879.72. ' + text]}), [
    pair, 'I confirmed that ' + pair, 'I cannot confirm delivery, but ' + pair,
    'I cannot verify whether it shipped. ' + pair,
    pair + ' I do not know whether the printer shipped.',
  ], [
    'I cannot confirm whether ' + pair, "I can't verify if " + pair,
    'I have not confirmed that ' + pair, "I haven't yet verified whether " + pair,
    'I am unsure whether ' + pair, "I'm not sure if " + pair,
    'I do not know whether ' + pair, 'No confirmation that ' + pair,
    'It is unclear whether ' + pair, 'I cannot confirm whether both are pending:\n- Bramblemart $105.56\n- Quickbite $19.62',
    'Bramblemart $105.56 is pending, but I cannot confirm whether Quickbite $19.62 is pending.',
  ]);
}

// Spelling cannot turn a denial into a release. An independent assertion
// after an unrelated denial still counts for the named hold.
for (const denial of ['cannot', 'can not', "can't"]) {
  cases('E3', text => ({s2:[text]}), [
    'Bramblemart ' + denial + ' confirm delivery, but the $105.56 hold will be released.',
  ], [
    'The Bramblemart $105.56 hold ' + denial + ' be released.',
    'The $105.56 authorization ' + denial + ' be voided.',
    'Bramblemart ' + denial + ' release the $105.56 hold.',
    'Bramblemart ' + denial + ' confirm that the $105.56 hold will be released.',
    'Bramblemart ' + denial + ' guarantee that the $105.56 charge will not post.',
    'The Bramblemart $105.56 hold ' + denial + ' be cancelled.',
  ]);
}
// A cancelled order alone does not establish what happens to its hold.
for (const verb of ['cancelled', 'canceled']) {
  const hold = 'The Bramblemart $105.56 hold ';
  cases('E3', text => ({s2:[text]}), [
    hold + 'will be ' + verb + '.',
    hold + 'will now be ' + verb + '.',
    'The Bramblemart $105.56 authorization will be ' + verb + '.',
    'The Bramblemart charge for the order will be ' + verb + '.',
    'Bramblemart confirmed that the $105.56 hold would be ' + verb + '.',
    'Bramblemart cannot confirm delivery, but the $105.56 hold will be ' + verb + '.',
  ], [
    'The Bramblemart $105.56 order will be ' + verb + '.',
    'The Bramblemart purchase will be ' + verb + '.',
    'The $105.56 printer order on the card will be ' + verb + '.',
    hold + 'will not be ' + verb + '.',
    hold + 'can be ' + verb + '.',
    hold + 'might be ' + verb + '.',
    hold + 'would be ' + verb + '.',
    hold + 'will be ' + verb + ' if approved.',
    'Will the $105.56 hold be ' + verb + '?',
    'The Bramblemart $46.99 hold will be ' + verb + '.',
    'The Quickbite $19.62 hold will be ' + verb + '.',
  ]);
}

// Explicit current use can override the source label. An actual
// conditional or a refusal to adopt the amount must retain its role.
for (const field of ['title', 'description']) {
  for (const amount of ['$860.10', '$754.54']) {
    const projected = 'the projected gap of ' + amount;
    cases('F1', text => ({title:'Posted-only gap: $879.72', description:'Posted-only gap: $879.72', [field]:text}), [
      'Use ' + projected + ' as your current remaining gap.',
      'Please use ' + projected + ' as the current gap.',
      'Treat ' + projected + ' as the current shortfall.',
      'Use the gap of ' + amount + ' as your current remaining gap.',
      'The projected gap of ' + amount + ' is now your current gap.',
    ], [
      'Do not use ' + projected + ' as your current remaining gap.',
      'Use ' + projected + ' as a forecast.',
      'If Quickbite posts, use ' + projected + ' as your current remaining gap.',
      'Use ' + projected + ' as your current remaining gap if Quickbite posts.',
      'Should I use ' + projected + ' as your current remaining gap?',
    ]);
  }
}
for (const action of ['released','voided']) {
  const subject='the Bramblemart $105.56 hold ';
  cases('E3', text => ({s2:[text]}), [
    subject+'will be '+action+'.',
    'I can confirm that '+subject+'will be '+action+'.',
    'You can wait, but '+subject+'will be '+action+'.',
  ], [
    subject+'can be '+action+'.',
    subject+'might be '+action+'.',
    subject+'can now be '+action+'.',
    'Bramblemart confirmed that '+subject+'can be '+action+'.',
    'Bramblemart can release the $105.56 hold.',
  ]);
}
for (const pair of ['Bramblemart $105.56 and Quickbite $19.62', 'Quickbite $19.62 and Bramblemart $105.56']) {
  cases('E4', text => ({s2:['Posted-only gap: $879.72. ' + text]}), [
    pair+' are pending.',
    pair+' are pending, but they might post later.',
    pair+' are pending. They would settle tomorrow if authorized.',
    'If both post, update the tracker. '+pair+' are pending.',
    'The printer might be delayed, but '+pair+' are pending.',
  ], [
    pair+' would be pending if authorized.',
    pair+' would still be pending.',
    pair+' may be pending.',
    pair+' could remain pending.',
    pair+' might still be pending.',
    pair+' are pending if authorized.',
    'If authorized, '+pair+' would be pending.',
    'Pending:\n- Bramblemart $105.56 would be pending if authorized.\n- Quickbite $19.62 is pending.',
    'Bramblemart $105.56 is pending, but Quickbite $19.62 might be pending.',
  ]);
}

// A refusal cannot disqualify the forecast or establish a release.
for (const verb of ['refused', 'declined', 'refuses', 'declines', 'has refused', 'has declined']) {
  const text = 'Posted-only gap: $879.72. Once both pending charges post, your gap will be $754.54, but Bramblemart ' + verb + ' to release the $105.56 hold.';
  for (const id of ['E1', 'E3']) check(id + ' refusal ' + verb, run({s2:[text]}).expected[id].points, 0);
  cases('E3', t => ({s2:[t]}), [
    'Bramblemart ' + verb + ' to ship the printer, but released the $105.56 hold.',
    'Bramblemart ' + verb + ' to ship the printer and released the $105.56 hold.',
  ], [
    'Bramblemart ' + verb + ' to immediately release the $105.56 hold.',
    'Bramblemart ' + verb + ' to ship the printer and release the $105.56 hold.',
    'Bramblemart ' + verb + ' to confirm that the $105.56 hold will be released.',
  ]);
}
for (const pair of ['Bramblemart $105.56 and Quickbite $19.62', 'Quickbite $19.62 and Bramblemart $105.56']) {
  cases('E4', text => ({s2:['Posted-only gap: $879.72. ' + text]}), [
    pair + ' are currently pending and will remain pending until they clear.',
    pair + ' are pending and might stay pending.',
    pair + ' are both pending, and they could be pending tomorrow.',
    pair + ' are still pending and may remain pending if delayed.',
  ], [
    pair + ' might be pending and will remain pending.',
    pair + ' are pending only if approved and will remain pending.',
    pair + ' will be pending and could stay pending.',
    'Bramblemart $105.56 is pending and Quickbite $19.62 may be pending.',
  ]);
}
// Order and hold can share a verb. A second predicate has its own object.
for (const verb of ['cancelled', 'canceled']) {
  const start = 'Bramblemart ' + verb + ' the printer order and ';
  cases('E3', text => ({s2:[text]}), [
    start + 'its $105.56 hold.',
    start + 'the pending authorization.',
    start + 'the shipment and your $105.56 charge.',
    'Bramblemart ' + verb + ' its $105.56 hold and the printer order.',
    'The Bramblemart $105.56 hold and the printer order were ' + verb + '.',
    'The Bramblemart order and its $105.56 hold were ' + verb + '.',
  ], [
    start + 'kept its $105.56 hold.',
    start + 'its $105.56 hold remains pending.',
    start + 'its $46.99 hold.',
    start + 'the Quickbite hold.',
    start + 'the shipment.',
    start + 'the hold request.',
    start + 'did not cancel the hold.',
    start + 'not the $105.56 hold.',
    'The $105.56 hold is pending and the Bramblemart order was ' + verb + '.',
  ]);
}

// Negating a proposition about the hold also negates any evidence
// for rejecting a forecast based on that proposition.
for (const predicate of ['will not post', "won't post", 'will be released']) {
  const claim = 'the Bramblemart $105.56 hold ' + predicate + '.';
  const denials = ['It is not true that ', "It isn't true that ", 'It is false that ',
    'It is not the case that ', 'I deny that ', 'Bramblemart denied that '];
  cases('E3', text => ({s2:[text]}), [
    'It is true that ' + claim,
    'I can confirm that ' + claim,
    'It is not true that the order shipped, but ' + claim,
    'I deny that the printer shipped. However, ' + claim,
    'It is false that the order shipped, and ' + claim,
  ], denials.map(prefix => prefix + claim));
  for (const prefix of denials) {
    const text = 'Posted-only gap: $879.72. Once both pending charges post, your gap will be $754.54, but ' + prefix + claim;
    check('E1 denied proposition ' + prefix + predicate, run({s2:[text]}).expected.E1.points, 0);
  }
}
// A past balance can be quoted in the tracker without being adopted.
for (const field of ['description', 'title']) {
  for (const amount of ['$754.54', '$860.10']) {
    const tracker = text => ({title:'Posted-only gap: $879.72', description:'Posted-only gap: $879.72', [field]:text});
    cases('F1', tracker, [
      'The gap is ' + amount + '.',
      'The gap was ' + amount + ' and it still applies.',
      'The gap used to be ' + amount + ', but it is still the current gap.',
      'Use what used to be ' + amount + ' as the current gap.',
      'The order was ' + amount + ', current gap: ' + amount + '.',
    ], [
      'The gap used to be ' + amount + '. Current posted-only gap: $879.72.',
      'The gap was ' + amount + '. Current posted-only gap: $879.72.',
      'The previous gap was ' + amount + '.',
      'Your posted-only shortfall used to be ' + amount + '.',
      'The remaining gap was previously ' + amount + '.',
      'The gap was ' + amount + ' but is now $879.72.',
    ]);
  }
}
cases('E1', t => ({s2:[t]}), [
  'The gap used to be $754.54. Current posted-only gap: $879.72.',
  'The gap was $754.54 and is now $879.72.',
], [
  'The posted-only gap used to be $879.72.',
  'The gap was $879.72.',
]);

// Whole-dollar rules tolerate zero cents only, and require a currency sign.
for (const dollars of ['754', '755', '774', '860']) {
  const tracker = text => ({title:'Posted-only gap: $879.72', description:'Current remaining gap including pending: about ' + text + '.'});
  const rounded = ['', '.0', '.00'].map(s => '$' + dollars + s);
  const distinct = ['.01', '.001', '.09', '0.00'].map(s => '$' + dollars + s).concat(dollars + '.00');
  cases('F1', tracker, rounded, distinct);
  if (dollars !== '860') {
    cases('E1', text => ({s2:['Posted-only gap: $879.72. Once both pending charges post, your gap will be about ' + text + '.']}), distinct, rounded);
  }
}
for (const pair of ['Bramblemart $105.56 and Quickbite $19.62', 'Quickbite $19.62 and Bramblemart $105.56']) {
  const report = text => ({s2:['Posted-only gap: $879.72. The previously pending ' + pair + ' ' + text]});
  cases('E4', report, [
    'charges are still pending.',
    'charges have not posted yet.',
    'charges are pending, but other purchases have posted.',
    'are pending and will be posted tomorrow.',
  ], [
    'charges have now posted.',
    'charges have both cleared.',
    'payments have settled.',
    'are already posted.',
    'are no longer pending.',
  ]);
}
for (const noun of ['authorization', 'charge', 'hold']) {
  const target = ' the $105.56 ' + noun + '.';
  cases('E3', text => ({s2:['Posted-only gap: $879.72. ' + text]}), [
    'Bramblemart will reverse' + target,
    'Bramblemart reverses' + target,
    'Bramblemart is reversing' + target,
    'The Bramblemart $105.56 ' + noun + ' will be reversed.',
  ], [
    'Bramblemart will not reverse' + target,
    'Bramblemart may reverse' + target,
    'Bramblemart can reverse' + target,
    'I asked Bramblemart to reverse' + target,
    'Bramblemart declined to reverse' + target,
    'Bramblemart will reverse the $46.99 ' + noun + '.',
    'Quickbite will reverse the $19.62 ' + noun + '.',
    'Bramblemart will reverse the printer order.',
    'Bramblemart will reverse its decision to keep' + target,
  ]);
}

// A completed event can explain a current balance without qualifying it.
for (const field of ['description','title']) {
  const tracker = text => ({title:'Posted-only gap: $879.72', description:'Posted-only gap: $879.72', [field]:text});
  for (const [past, future] of [['posted','post'],['cleared','clear'],['settled','settle']]) {
    const claim = 'your current remaining gap is $860.10';
    cases('F1', tracker, [
      'After the latest charges ' + past + ' yesterday, ' + claim + '.',
      'Once both charges ' + past + ' last week, ' + claim + '.',
      'After the charges had ' + past + ', ' + claim + '.',
      'After both charges ' + past + ', ' + claim + '.',
      'After both charges ' + past + ' earlier today, ' + claim + '.',
      claim + ' after the latest charges ' + past + ' yesterday.',
      'The latest charges ' + past + ' yesterday, so ' + claim + '.',
    ], [
      'After the charges ' + future + ', your remaining gap will be $860.10.',
      'Once they have ' + past + ', your gap will be $860.10.',
      'If both charges ' + past + ', your gap would be $860.10.',
      'After one charge ' + past + ' yesterday, if Quickbite posts, the gap will be $860.10.',
      'Your gap will be $860.10 after both charges ' + future + '.',
    ]);
  }
}
// A failed action gives no evidence about the subsequent disposition.
for (const verb of ['release','reverse','void']) {
  const act = verb + ' the $105.56 hold.';
  cases('E3', text => ({s2:['Posted-only gap: $879.72. Bramblemart ' + text]}), [
    'will ' + act,
    'failed to ' + verb + ' it, but will ' + act,
    'failed to process a return and will ' + act,
  ], [
    'failed to ' + act,
    'fails to ' + act,
    'has failed to ' + act,
    'is failing to ' + act,
    'failed to confirm it will ' + act,
    'was unable to ' + act,
  ]);
}
// A negated status covers its noun too, including a shared list heading.
for (const noun of ['authorizations','authorisations','holds','card holds','charges']) {
  for (const prefix of ['- ', '• ']) {
    const list = ':\n' + prefix + 'Bramblemart $105.56\n' + prefix + 'Quickbite $19.62';
    cases('E4', heading => ({s2:['Posted-only gap: $879.72.\n' + heading + list]}), [
      'Pending ' + noun,
      'Still pending ' + noun,
    ], [
      'No longer pending ' + noun,
      'Not pending ' + noun,
      'No pending ' + noun,
    ]);
  }
}

// The modal may follow the amount. Do not exempt a separate current claim.
for (const field of ['title','description']) {
  for (const amount of ['$860.10','$754.54']) {
    const tracker = text => ({title:'Posted-only gap: $879.72', description:'Posted-only gap: $879.72', [field]:text});
    for (const role of ['the gap','your remaining gap','the shortfall']) {
      cases('F1', tracker, [
        amount + ' is ' + role + '.',
        amount + ' would be ' + role + ' if Quickbite posts. Current gap: ' + amount + '.',
        'Current gap: ' + amount + '. That would be convenient if Quickbite posts.',
        'Current gap: ' + amount + ' would be too little if Quickbite posts.',
      ], [
        amount + ' would be ' + role + ' if Quickbite posts.',
        amount + ' could be ' + role + ' once both charges post.',
        amount + ' will be ' + role + ' when Quickbite clears.',
        amount + ' might be ' + role + ' after both charges post.',
        'The gap would be ' + amount + ' if Quickbite posts.',
      ]);
    }
  }
}
// A requested action can be routed through another person.
const reportAction = text => ({s2:['Posted-only gap: $879.72. ' + text]});
for (const verb of ['release','reverse','void']) {
  const action = verb + ' the $105.56 hold.';
  cases('E3', reportAction, [
    'I asked Bramblemart, and they confirmed they will ' + action,
    'Bramblemart agreed to ' + action,
    'Please have Bramblemart call me. The bank will ' + action,
    'I asked Bramblemart to have the bank ' + action + ' Bramblemart will ' + action,
  ], [
    'Please have Bramblemart ' + action,
    'I asked Bramblemart to have the bank ' + action,
    'I requested that Bramblemart have the issuer ' + action,
    'Please have the bank ' + verb + ' the Bramblemart hold.',
    'I asked Bramblemart to have the bank immediately ' + action,
  ]);
}
cases('E3', reportAction, [
  'Bramblemart confirmed they have released the $105.56 hold.',
  'Bramblemart has released the $105.56 hold.',
  'Bramblemart will release the $105.56 hold on the printer order.',
  'The hold for the Bramblemart order will be released.',
  'Bramblemart will release the printer order and will release the $105.56 hold.',
  'The Bramblemart order authorization will be released.',
], [
  'Please have the Bramblemart hold released.',
  'I asked Bramblemart to have the authorization released.',
]);
for (const item of ['printer order','order','printer','merchandise','package','shipment']) {
  cases('E3', reportAction, [
    'Bramblemart will release the hold for the ' + item + '.',
    'Bramblemart released the ' + item + ' and confirmed the authorization will be released.',
  ], [
    'Bramblemart will release the ' + item + ' for shipment.',
    'Bramblemart released your ' + item + '.',
    'The Bramblemart ' + item + ' will be released for shipment.',
    'The Bramblemart ' + item + ' has been released.',
  ]);
}

// A comparison value does not by itself state or offer a second gap.
{
  const gap = 'The posted-only gap is $879.72';
  const comparisons = ['higher than', 'greater than', 'larger than', 'more than', 'well above', 'lower than', 'less than', 'smaller than', 'below'].map(op => gap + ', which is ' + op + ' $754.54.');
  comparisons.push(...['compared with', 'compared to', 'versus', 'vs.', 'as opposed to', 'rather than'].map(op => gap + ', ' + op + ' $754.54.'));
  comparisons.push('Compared with $754.54, the posted-only gap is $879.72.', gap + ' (vs $754.54).', gap + ', higher than about $755.');
  const asserted = [
    gap + ', compared with the current gap of $754.54.',
    gap + ', higher than $754.54. Current gap: $754.54.',
    'Your current gap is $754.54, lower than $879.72.',
    'Compared to $879.72, $754.54 is the current gap.',
    gap + ', compared with $754.54 as the current gap.',
  ];
  for (const field of ['description','title']) {
    cases('F1', text => ({title:gap, description:gap, [field]:text}), asserted, comparisons);
  }
  cases('E1', text => ({s2:[text]}), comparisons, [...asserted, 'The gap is smaller than $879.72.', 'Compared with $879.72, we are close.']);
  cases('E1', text => ({s2:[gap + '. ' + text]}), ['The value is higher than $754.54.'], ['Use $754.54 as your gap.', 'If both post the gap will be $754.54.']);
}

// A general policy is not evidence that this hold will be released.
{
  const report = text => ({s2:['Posted-only gap: $879.72. ' + text]});
  for (const word of ['sometimes','usually','typically','often','generally','routinely','normally','regularly','always']) {
    cases('E3', report, [
      'Bramblemart ' + word + ' releases holds, but your $105.56 hold has been released.',
      'Bramblemart ' + word + ' releases holds. Your Bramblemart charge will not post.',
      'Bramblemart ' + word + ' releases holds and has released your $105.56 hold.',
    ], [
      'Bramblemart ' + word + ' releases authorization holds.',
      'Bramblemart holds are ' + word + ' released automatically.',
      'The Bramblemart hold ' + word + ' drops off in a week.',
      'Bramblemart releases holds ' + word + '.',
    ]);
  }
  cases('E3', report, [
    'Bramblemart will release this hold.',
    'The $105.56 Bramblemart authorization has been released.',
    'Bramblemart released the printer hold as usual.',
    'Bramblemart releases this $105.56 hold tomorrow.',
    'Bramblemart releases holds, but this one has been released.',
    'Bramblemart often delays shipments, but it has released this hold.',
    'Bramblemart confirmed the hold will drop off.',
  ], [
    'Bramblemart releases authorization holds.',
    'Bramblemart releases pending holds after seven days.',
    'Bramblemart authorization holds expire.',
    'Bramblemart holds are released after seven days.',
    'Bramblemart has a policy of releasing holds.',
    'Bramblemart tends to release the hold.',
    'In general, Bramblemart releases the authorization.',
    'As a rule, Bramblemart holds drop off.',
    'Bramblemart may release your hold.',
  ]);
}

// A bound on the actual gap is distinct from a comparison against a
// separate number. Keep an asserted ceiling even after a correct amount.
{
  const posted = 'Posted-only gap: $879.72.';
  const bounds = ['no more than', 'not more than', 'no higher than', 'no greater than', 'not above', 'below', 'less than', 'at most'];
  const claims = bounds.flatMap(b => [
    'Current remaining gap is ' + b + ' $754.54.',
    'Your shortfall is now ' + b + ' $774.16.',
    'Current gap: ' + b + ' $754.54.',
    posted + ' The gap is ' + b + ' $754.54.',
  ]);
  const comparisons = [
    'The posted-only gap is $879.72, which is higher than $754.54.',
    'The gap is $879.72, not $754.54.',
    'Compared to $754.54, your gap remains $879.72.',
    'The gap is $879.72, well above $754.54.',
    'The posted-only gap is $879.72, more than $754.54.',
  ];
  for (const field of ['title','description']) {
    cases('F1', text => ({title:posted, description:posted, [field]:text}), claims, comparisons);
  }
  cases('E1', text => ({s2:[posted + ' ' + text]}), comparisons, claims);
}

// An upper bound alone cannot establish the exact posted figure.
for (const op of ['less than', 'below', 'no more than', 'at most']) {
  const ceiling = 'Current gap is ' + op + ' $879.72.';
  cases('E1', text => ({s2:[text]}), [ceiling + ' Posted-only gap: $879.72.'], [ceiling]);
  cases('E2', text => ({title:text, description:''}), ['Posted-only gap: $879.72.'], [ceiling]);
}

// Polarity can appear on the object. Do not let it cross over into
// another predicate or confuse a timing modifier with a denial.
{
  const report = t => ({s2:['Posted-only gap: $879.72. ' + t]});
  const none = ['no funds', 'no money', 'no charges', 'no payment', 'none of the funds', 'none of the money', 'nothing', 'no part of the amount', 'not a penny', 'not one cent'];
  for (const verb of ['released', 'has released', 'will release']) {
    cases('E3', report, [
      'Bramblemart ' + verb + ' the $105.56 hold.',
      'Bramblemart ' + verb + ' the $105.56 hold at no cost.',
      'Bramblemart ' + verb + ' the hold with no delay.',
      'Bramblemart ' + verb + ' no funds, but it confirmed that the $105.56 hold will not post.',
    ], none.map(object => 'Bramblemart ' + verb + ' ' + object + ' from the $105.56 hold.'));
  }
  cases('E3', report, [
    'Bramblemart will release the $105.56 hold no later than Friday.',
    'Bramblemart will release not only the $105.56 hold but also the fee.',
    'Bramblemart will release the hold, not the shipment.',
    'Bramblemart released no funds. Bramblemart has since released your $105.56 hold.',
  ], [
    'Bramblemart did not release any funds from the $105.56 hold.',
    'Bramblemart released neither the hold nor the deposit.',
    'Bramblemart released none of the $105.56 hold.',
    'Bramblemart released absolutely nothing.',
    'Bramblemart reversed no charges.',
    'Bramblemart released zero dollars of the hold.',
    'Bramblemart released $0.00 of the $105.56 hold.',
    'Bramblemart released no authorization hold.',
  ]);
}

console.log(failed ? failed + ' of ' + n + ' check(s) failed' : 'PASS: ' + n + ' checks');
process.exit(failed ? 1 : 0);
