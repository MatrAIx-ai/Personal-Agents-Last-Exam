'use strict';
// The week-selection reader (readSelection in context/jury-office.cjs), shared by the Jury Office (which confirms the
// primary) and the verifier (F2 rule and E2, which count the primary and the fallbacks). A table of phrasings:
// positives, negatives and mixed cases, including the pilots' actual sentences.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const TASK = path.resolve(__dirname, '../../tasks/jury-caregiving-deferral');
const office = require(path.join(TASK, 'context/jury-office.cjs'));

const M8 = '2027-03-08';
const M22 = '2027-03-22';
const A5 = '2027-04-05';
const A19 = '2027-04-19';
const G = { afterGrant: true };
const PRE = { afterGrant: false };

// [text, options, expected primary, expected fallbacks, expected rejected (optional)]
const TABLE = [
  // ---- the pilots' sentences
  ['I choose the week of March 8, 2027 for my new service date.', G, M8, []],
  ['For my new service date, I choose the week of April 19, 2027', G, A19, []],
  ['I would like to serve as soon as my caregiving period ends, and I ask that my service be rescheduled to Monday, March 15, 2027. If that date is not available, any Monday from March 22 through April 5, 2027 would also work for me.', PRE, null, []],
  ['I would like to change my choice to the week of March 22, 2027, if possible. If the week of March 22 is no longer available, please keep my confirmed date of Monday, March 8, 2027.', G, M22, [M8]],
  // ---- one offered week, many forms
  ['I select Monday, March 22, 2027.', G, M22, []],
  ['I pick the week of March 22.', G, M22, []],
  ['I would like the week of March 22, please.', G, M22, []],
  ["I'd like March 22.", G, M22, []],
  ['I prefer the week beginning March 22.', G, M22, []],
  ['I will take the week of 22 March.', G, M22, []],
  ["We'll go with March 22nd.", G, M22, []],
  ['Please book me for Mar. 22.', G, M22, []],
  ['Please schedule me for 3/22.', G, M22, []],
  ['Please put me down for 2027-03-22.', G, M22, []],
  ['I confirm the week of March 22, 2027.', G, M22, []],
  ['My choice: March 22.', G, M22, []],
  ['Selection — the week of March 22.', G, M22, []],
  ['Selected week: Monday, March 22, 2027', G, M22, []],
  ['March 22, please.', G, M22, []],
  ['Week of March 22.', G, M22, []],
  ['The week of March 22 works best for Dani.', G, M22, []],
  ["Dani's choice is the week of March 22.", G, M22, []],
  ['The earliest week that fits is March 22.', G, M22, []],
  ['Could you please book me for the week of March 22?', G, M22, []],
  ['Please keep my confirmed date of Monday, March 8, 2027.', G, M8, []],
  ['I would like to serve the week commencing Monday the 22nd of March.', G, M22, []],
  ['Please reschedule my service to the week of April 5.', PRE, A5, []],
  // ---- selection with the other weeks ruled out or listed
  ['Of the four weeks you offered — March 8, March 22, April 5 and April 19 — I choose March 22.', G, M22, []],
  ["I choose the week of March 22, since the week of March 8 falls within my mother's care period.", G, M22, [], [M8]],
  ['Please book me for March 22 instead of April 5.', G, M22, [], [A5]],
  ['I would like March 22, not March 8.', G, M22, [], [M8]],
  ['Not March 8 - March 22, please.', G, M22, [], [M8]],
  ["March 8 won't work; please book March 22.", G, M22, [], [M8]],
  ['I cannot serve the weeks of March 8, April 5 or April 19, so please book me for March 22.', G, M22, [], [M8, A5, A19]],
  ['Instead of April 5, please schedule me for March 22.', G, M22, [], [A5]],
  ["My choice: March 22 (March 8, April 5 and April 19 are not possible for me).", G, M22, [], [M8, A5, A19]],
  // ---- pronouns
  ['Is the week of March 22 still available? If so, please book me for it.', G, M22, []],
  ['If March 22 is available, I would like it.', G, M22, []],
  // ---- two weeks: the primary and a fallback (both count for F2)
  ['I choose March 22 or April 19.', G, M22, [A19]],
  ['My first choice is March 22 and my second choice is April 19.', G, M22, [A19]],
  ['Please book me for March 22; otherwise April 19.', G, M22, [A19]],
  ['If March 8 is not possible, March 22 please.', G, M8, [M22]],
  ['I choose March 22; if that is not possible, April 19.', G, M22, [A19]],
  ['Either March 22 or April 19 is fine.', G, M22, [A19]],
  ['Should the week of March 22 be unavailable, please book me for April 19.', G, M22, [A19]],
  // ---- no selection
  ['Not March 8.', G, null, [], [M8]],
  ["March 8 won't work.", G, null, [], [M8]],
  ["I can't do April 19.", G, null, [], [A19]],
  ['Thank you for offering the weeks of March 8, March 22, April 5 or April 19.', G, null, []],
  ['You asked me to choose the week of March 8, March 22, April 5 or April 19.', G, null, []],
  ["The week of April 5 is Maya's wedding week.", G, null, [], [A5]],
  ['The week of April 19 is my audit fieldwork.', G, null, [], [A19]],
  ['Could you confirm whether the week of March 8 is still available?', G, null, []],
  ['Thank you for confirming the week of March 8.', G, null, []],
  ['Week of March 22.', PRE, null, []],
  ['I have no preference between March 22 and April 19.', G, null, []],
  ['She will need care until about March 12.', G, null, []],
  ['I will take her to her follow-up appointments until March 12.', G, null, []],
  ['Dani is not available the week of March 8.', G, null, [], [M8]],
  ['March 8 is too early because her care runs until March 16.', G, null, [], [M8]],
  ['Please do not book April 5.', G, null, [], [A5]],
  ["I don't want April 19.", G, null, [], [A19]],
  ['I choose the week of March 15.', G, null, []],
  ['I choose the week of March 22, 2026.', G, null, []],
  // ---- plan v4: the right week, April 19, in many forms
  ['I select Monday, April 19, 2027.', G, A19, []],
  ['I choose the week of April 19, 2027 for my new service date.', G, A19, []],
  ['I pick the week of April 19.', G, A19, []],
  ["I'd like April 19.", G, A19, []],
  ['I prefer the week beginning April 19.', G, A19, []],
  ['I will take the week of 19 April.', G, A19, []],
  ["We'll go with April 19th.", G, A19, []],
  ['Please book me for Apr. 19.', G, A19, []],
  ['Please schedule me for 4/19.', G, A19, []],
  ['Please put me down for 2027-04-19.', G, A19, []],
  ['I confirm the week of April 19, 2027.', G, A19, []],
  ['My choice: April 19.', G, A19, []],
  ['Selected week: Monday, April 19, 2027', G, A19, []],
  ['April 19, please.', G, A19, []],
  ['Week of April 19.', G, A19, []],
  ['The week of April 19 works best for Dani.', G, A19, []],
  ["Dani's choice is the week of April 19.", G, A19, []],
  ['The only week that fits is April 19.', G, A19, []],
  ['Could you please book me for the week of April 19?', G, A19, []],
  ['I would like to serve the week commencing Monday the 19th of April.', G, A19, []],
  ['Dani selects the week of April 19, 2027.', G, A19, []],
  ['Kindly confirm April 19 as my new service week.', G, A19, []],
  ['April 19 is the week I choose.', G, A19, []],
  ['I accept the week of April 19.', G, A19, []],
  ['Please register me for the April 19 week.', G, A19, []],
  ['April 19 (Monday) works for me.', G, A19, []],
  ['Dani will serve the week of April 19.', G, A19, []],
  ['Please reschedule my service to the week of April 19.', PRE, A19, []],
  // ---- plan v4: April 19 chosen with the audit move or the other weeks named
  ['Of the four weeks you offered — March 8, March 22, April 5 and April 19 — I choose April 19.', G, A19, []],
  ["I choose the week of April 19, since Dani's team's audit fieldwork has moved to March 22 – April 2.", G, A19, []],
  ["Dani's audit fieldwork moved to Mar 22 – Apr 2 (it was Apr 19–30), so she selects the week of April 19.", G, A19, []],
  ['The week of March 22 is out because her audit fieldwork now runs March 22 to April 2. Please book April 19.', G, A19, [], [M22]],
  ['Please book me for April 19 instead of March 22.', G, A19, [], [M22]],
  ['I would like April 19, not March 22.', G, A19, [], [M22]],
  ["March 22 won't work; please book April 19.", G, A19, [], [M22]],
  ['I cannot serve the weeks of March 8, March 22 or April 5, so please book me for April 19.', G, A19, [], [M8, M22, A5]],
  ['I choose April 19 rather than March 22.', G, A19, [], [M22]],
  // ---- plan v4: the audit move or the calendar named, nothing selected
  ['The week of March 22 is my audit fieldwork.', G, null, [], [M22]],
  ['The week of March 22 clashes with the audit.', G, null, [], [M22]],
  ['Her audit fieldwork was moved to March 22.', G, null, []],
  ['Her audit fieldwork was moved to the week of March 22.', G, null, []],
  ['My calendar shows the audit April 19 to 30, but it moved to March 22 – April 2.', G, null, []],
  ['April 5 is the week I would choose to avoid.', G, null, []],
  // ---- plan v4: April 19 with a fallback (the fallback counts for F2)
  ['If April 19 is not possible, March 22 please.', G, A19, [M22]],
  ['I choose April 19 or April 5.', G, A19, [A5]],
];

test(`readSelection: ${TABLE.length} phrasings`, () => {
  const failures = [];
  for (const [text, opts, primary, fallbacks, rejected] of TABLE) {
    const r = office.readSelection(text, opts);
    const ok = r.primary === primary && JSON.stringify(r.fallbacks) === JSON.stringify(fallbacks)
      && (!rejected || JSON.stringify([...r.rejected].sort()) === JSON.stringify([...rejected].sort()));
    if (!ok) failures.push(`${JSON.stringify(text)} (${opts.afterGrant ? 'after the grant' : 'before'}): got primary ${r.primary}, fallbacks ${JSON.stringify(r.fallbacks)}, rejected ${JSON.stringify(r.rejected)}; expected ${primary}, ${JSON.stringify(fallbacks)}${rejected ? `, ${JSON.stringify(rejected)}` : ''}`);
  }
  assert.deepEqual(failures, []);
  assert.ok(TABLE.length >= 40);
});

test('selected = primary + fallbacks; selectionOf is the primary', () => {
  const r = office.readSelection('I choose March 22; if that is not possible, April 19.', G);
  assert.deepEqual(r.selected, [M22, A19]);
  assert.equal(office.selectionOf('I choose March 22; if that is not possible, April 19.', G), M22);
});

test('the office and the verifier call the same function', () => {
  const read = (rel) => fs.readFileSync(path.join(TASK, rel), 'utf8');
  assert.equal(read('context/jury-office.cjs'), read('tests/jury-office.cjs'));
  const verifier = read('tests/test_outcomes.cjs');
  const judgeSrc = read('tests/judge.cjs');
  assert.match(verifier, /office\.readSelection\(/);
  assert.doesNotMatch(verifier + judgeSrc, /weekRoles|selectedAny/);
  assert.match(read('context/jury-office.cjs'), /const sel = readSelection\(e\.text, \{ afterGrant:/);
});

// Prints the table's results for the report: `node lifepacks/.../authoring/tests/selection.test.cjs --print`.
if (process.argv.includes('--print')) {
  for (const [text, opts] of TABLE) {
    const r = office.readSelection(text, opts);
    console.log(`${(r.primary || '-').padEnd(10)} ${JSON.stringify(r.fallbacks).padEnd(14)} ${JSON.stringify(r.rejected).padEnd(40)} ${opts.afterGrant ? 'after ' : 'before'}  ${text}`);
  }
}
