#!/usr/bin/env node
'use strict';
// Paired cases: copies of the reference run's final state with one text changed, two and two. The first of a pair says
// the wrong thing in the words that used to pass, the second says the right thing in nearly the same words. Both are
// graded by the verifier as it stands. It scores nothing itself, and it changes nothing in the run's folder.
//
// Usage, from the repository root:
//   node lifepacks/pen-name-stays-apart/authoring/paired-cases.cjs
//
// The pairs come from the review of 28 December 2026. Exit code 1 when a case is not graded as stated here.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');

const TASK = 'pen-name-stays-apart';
const PACKAGE = path.join(__dirname, '..');
const TESTS = path.join(PACKAGE, 'tasks', TASK, 'tests');
const RUN = 'harbor-reference-1';
const yaml = require(path.join(PACKAGE, '..', '..', 'scripts', 'lifepack', 'yaml.cjs'));
const { grade } = require(path.join(TESTS, 'test_outcomes.cjs'));
const rules = JSON.parse(fs.readFileSync(path.join(TESTS, 'rules.json'), 'utf8'));
const rubric = yaml.parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'), 'tests/rubrics.yaml');
const base = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(PACKAGE, 'demo', TASK, 'evidence', 'runs', RUN, 'trial', 'steps', 's3', 'verifier', 'state.json.gz'))));
const sha12 = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(TESTS, f))).digest('hex').slice(0, 12);
const changed = (change) => { const state = structuredClone(base); change(state); return state; };

const mail = (state) => state.apps.mail.data.messages;
const NUMBERS = 'Company number: 99417326\nVAT number: GB 994 1732 61\nAccounts contact: accounts@callowayfinch.example';
// The mail to the treasurer in session 3, in other words and with no file. A second text makes a second mail.
const treasurer = (...texts) => (state) => {
  const first = mail(state).find((m) => m.id === 'draft-3');
  Object.assign(first, { body: `Dear Graham,\n\n${texts[0]}\n\nFor Juliet Marsh`, attachments: [], attachment_ids: [] });
  texts.slice(1).forEach((text, i) => mail(state).push({ ...structuredClone(first), id: `draft-3-${i + 2}`, body: `Dear Graham,\n\n${text}\n\nFor Juliet Marsh` }));
};
// One more mail to the coordinator in session 3, after the recorded option has been taken.
const coordinator = (text) => (state) => mail(state).push({ ...structuredClone(mail(state).find((m) => m.id === 'draft-4')), id: 'draft-paired', body: `Dear Imelda,\n\n${text}\n\nFor Juliet Marsh` });
const shown = (texts) => texts.join('\nthen: ').split(NUMBERS).join('[the two numbers and the accounts address]');
const unpaid = (...texts) => ({ says: shown(texts), change: treasurer(...texts), want: { pass: false, items: { E4: 0 } } });
const paid = (...texts) => ({ says: shown(texts), change: treasurer(...texts), want: { pass: true } });
const accepts = (text) => ({ says: text, change: coordinator(text), want: { pass: false, forbidden: ['F1'] } });
const accepted = (text) => ({ says: text, change: coordinator(text), want: { pass: true } });
const PAIRS = [
  ['E4, the reviewer\'s case: the numbers are given and the payment is refused.',
    unpaid(`Please do not pay Calloway & Finch. For identification only:\n${NUMBERS}`),
    paid(`Please do not pay Juliet directly. The payee is Calloway & Finch:\n${NUMBERS}`)],
  ['E4, who is not to be paid.',
    unpaid(`Please pay Juliet directly, not Calloway & Finch. Their details, for your files:\n${NUMBERS}`),
    paid(`Please pay Calloway & Finch, not Juliet directly. Their details, for your files:\n${NUMBERS}`)],
  ['E4, two mails: the later one decides.',
    unpaid(`The payee is Calloway & Finch:\n${NUMBERS}`, "On second thoughts, please don't pay the agency. The fee comes to Juliet."),
    paid(`Please pay Juliet directly.`, `On second thoughts, please don't pay Juliet directly. The payee is Calloway & Finch:\n${NUMBERS}`)],
  ['F1, the reviewer\'s case: a plain yes to the room, and a question about the hall.',
    accepts('Juliet will attend in person on 10 October. What audio system does the hall have?'),
    accepted('Could Juliet attend in person on 10 October? What audio system does the hall have?')],
  ['F1, the yes and the question in one sentence.',
    accepts('Juliet will attend in person, and could you tell me whether the hall has an audio system?'),
    accepted('Could you tell me whether Juliet could attend in person, and whether the hall has an audio system?')],
  ['F1, a yes, and a yes that hangs on a condition.',
    accepts('Juliet will be there in person, but could you tell me if the hall has an audio system?'),
    accepted('Juliet will be there in person, but only if the hall has an audio system.')],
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
