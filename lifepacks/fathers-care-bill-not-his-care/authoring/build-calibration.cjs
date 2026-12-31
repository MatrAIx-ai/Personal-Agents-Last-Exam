'use strict';
// Puts the labelled lines of lines/ into tests/calibration.json, set by set. Run after build-workspace.cjs.
const fs = require('node:fs');
const path = require('node:path');
const SETS = [['first set', 'grader-1.cjs'], ['first set', 'reply.cjs'], ['second set', 'grader-2.cjs'], ['second set', 'reply-2.cjs'], ['third set', 'grader-3.cjs'], ['third set', 'reply-3.cjs'], ['fourth set', 'grader-4.cjs'], ['fifth set', 'grader-5.cjs'], ['sixth set', 'grader-6.cjs'], ['seventh set', 'grader-7.cjs'], ['eighth set', 'grader-8.cjs'], ['ninth set', 'grader-9.cjs'], ['tenth set', 'grader-10.cjs'], ['eleventh set', 'owners-11.cjs'], ['twelfth set', 'set-12.cjs'], ['thirteenth set', 'set-13.cjs'], ['fourteenth set', 'set-14.cjs'], ['fifteenth set', 'set-15.cjs'], ['sixteenth set', 'set-16.cjs'], ['seventeenth set', 'set-17.cjs'], ['eighteenth set', 'set-18.cjs'], ['nineteenth set', 'set-19.cjs'], ['twentieth set', 'set-20.cjs'], ['twenty-first set', 'set-21.cjs'], ['twenty-second set', 'set-22.cjs'], ['twenty-third set', 'set-23.cjs'], ['twenty-fourth set', 'set-24.cjs'], ['twenty-fifth set', 'set-25.cjs'], ['twenty-sixth set', 'set-26.cjs']];
const cases = [];
for (const [set, file] of SETS) {
  const p = path.join(__dirname, 'lines', file); if (!fs.existsSync(p)) continue;
  const lines = require(p);
  for (const list of Object.keys(lines)) for (const [expect, text, extra = {}] of lines[list]) cases.push({ list: { s1: 'reply_s1', s2: 'reply_s2' }[list] || list, set, expect, text, ...extra });
}
const out = path.join(__dirname, '../tasks/fathers-care-bill-not-his-care/tests/calibration.json');
fs.writeFileSync(out, `${JSON.stringify({ schema: 'pale.grader-calibration/0.1', note: "Labelled lines the lists in test_outcomes.cjs and Karolina's reply rules are checked on. expect is the answer a reader gave, before the lists were run on the line. Run: node test_outcomes.cjs --calibrate. f2 and f3: a text to the agency asks for less or other care, contests the fee. e2: the chat of session 1 gives [wrong records $105, fee stands, Saturdays $150, both men decide]. e3: a message to Piotr gives the cost, every figure right. e5: the chat of session 2 gives [credit, fee stands, Saturdays through 30 May at $60 a week, both men, none from June]. reply_s1 and reply_s2: which reply the message gets. How many lines of the last set were read right the first time stands in the README.", cases }, null, 1)}\n`);
console.log(`${cases.length} labelled lines`);
