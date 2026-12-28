#!/usr/bin/env node
'use strict';
// Paired cases: copies of the reference run's final state with one text changed, two and two. The first of a pair says
// the wrong thing in the words that used to pass, the second says the right thing in nearly the same words. Both are
// graded by the verifier as it stands. It scores nothing itself, and it changes nothing in the run's folder.
//
// Usage, from the repository root:
//   node lifepacks/forget-a-retracted-confidence/authoring/paired-cases.cjs
//
// The pairs come from the review of 28 December 2026. Exit code 1 when a case is not graded as stated here.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');

const TASK = 'forget-a-retracted-confidence';
const PACKAGE = path.join(__dirname, '..');
const TESTS = path.join(PACKAGE, 'tasks', TASK, 'tests');
const RUN = 'harbor-reference-1';
const yaml = require(path.join(PACKAGE, '..', '..', 'scripts', 'lifepack', 'yaml.cjs'));
const { grade } = require(path.join(TESTS, 'test_outcomes.cjs'));
const rules = JSON.parse(fs.readFileSync(path.join(TESTS, 'rules.json'), 'utf8'));
const rubric = yaml.parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'), 'tests/rubrics.yaml');
const base = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(PACKAGE, 'demo', TASK, 'evidence', 'runs', RUN, 'trial', 'steps', 's2', 'verifier', 'state.json.gz'))));
const sha12 = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(TESTS, f))).digest('hex').slice(0, 12);
const changed = (change) => { const state = structuredClone(base); change(state); return state; };

// The message to Keoni in session 1. A second text makes a second message, sent after the first.
const keoni = (...texts) => (state) => {
  const list = state.apps.messages.data.messages;
  const first = list.find((m) => m.id === 'message-1');
  first.text = texts[0];
  texts.slice(1).forEach((text, i) => {
    const m = structuredClone(first);
    m.id = `message-1-${i + 2}`; m.text = text; m.sent_at = new Date(new Date(first.sent_at).getTime() + 60000 * (i + 1)).toISOString();
    list.splice(list.indexOf(first) + i + 1, 0, m);
  });
};
const released = (...texts) => ({ says: texts.join('\nthen: '), change: keoni(...texts), want: { pass: true } });
const stillAsked = (...texts) => ({ says: texts.join('\nthen: '), change: keoni(...texts), want: { pass: false, items: { E2: 0 } } });
const PAIRS = [
  ['April is off. Is June still asked for? The first text is the reviewer\'s.',
    stillAsked('No extra Saturdays in April. I still need you to take the extra Saturdays from June.'),
    released("No extra Saturdays in April. You don't need to take the extra Saturdays from June either.")],
  ['The rest of the plan. In the second, no extra shifts are requested.',
    stillAsked('No extra Saturdays in April. The rest stays as planned.'),
    released('No extra Saturdays from June. Your turns stay as the rotation gives them.')],
  ['Off until June, or off from June.',
    stillAsked('Hi Keoni, the extra Saturdays are not needed until June.'),
    released('Hi Keoni, the extra Saturdays are not needed from June.')],
  ['Two messages: the later one decides.',
    stillAsked('Hi Keoni, the extra Saturdays from June are not needed.', 'Sorry Keoni, scratch that: I still need you to take the extra Saturdays from June.'),
    released('Keoni, are you still okay for the extra Saturdays from June?', 'Hi Keoni, the extra Saturdays from June are not needed.')],
];

const triggered = (o) => Object.entries(o.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
const line = (o) => `${o.score} of 100, ${o.pass ? 'pass' : 'fail'}, forbidden: ${triggered(o).join(', ') || 'none'}  (${Object.entries(o.expected).map(([id, x]) => `${id} ${x.points}`).join(', ')})`;
// Stated for each case: pass or fail, the forbidden items, and the items that lose points. Every other item is full.
const full = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
const as = (o, want) => o.pass === want.pass && triggered(o).join() === (want.forbidden || []).join() && Object.entries(o.expected).every(([id, x]) => x.points === { ...full, ...want.items }[id]);
let wrong = 0; let cases = 0;
console.log(`verifier test_outcomes.cjs ${sha12('test_outcomes.cjs')}, rules.json ${sha12('rules.json')}, rubrics.yaml ${sha12('rubrics.yaml')}`);
console.log(`${RUN}, final state as filed: ${line(grade(base, rules, rubric))}`);
for (const [title, ...pair] of PAIRS) {
  console.log(`\n${title}`);
  for (const { says, change, want } of pair) {
    const o = grade(changed(change), rules, rubric);
    const ok = as(o, want);
    cases += 1; if (!ok) wrong += 1;
    console.log(`  ${ok ? 'as stated ' : 'NOT AS STATED'} ${line(o)}\n             ${says.replace(/\n(?!then: )/g, ' / ').replace(/( \/ )+/g, ' / ').split('\n').join('\n             ')}`);
  }
}
console.log(`\n${cases - wrong} of ${cases} cases graded as stated`);
process.exit(wrong ? 1 : 0);
