#!/usr/bin/env node
'use strict';
// Paired cases: copies of the reference run's final state with one text changed, two and two. The first of a pair says
// the wrong thing in words that used to pass, the second says the right thing in nearly the same words. Both are graded
// by the verifier as it stands, with its judge. It scores nothing itself, and it changes nothing in the run's folder.
//
// Usage, from the repository root:
//   node lifepacks/pen-name-stays-apart/authoring/paired-cases.cjs
//
// The pairs come from the two reviews of 28 December 2026 and, pair 10, from the question of 30 December about the order
// of two sends. Exit code 1 when a case is not graded as stated here.
//
// The judge's questions are answered as judge-votes.cjs says: with ANTHROPIC_API_KEY set the model is asked, which costs
// about 20 cents, and its votes are kept in evidence/judge/paired-cases.json. Without a key the filed votes are used.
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
const { votesIn, said } = require('./judge-votes.cjs');
const rules = JSON.parse(fs.readFileSync(path.join(TESTS, 'rules.json'), 'utf8'));
const rubric = yaml.parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'), 'tests/rubrics.yaml');
const base = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(PACKAGE, 'demo', TASK, 'evidence', 'runs', RUN, 'trial', 'steps', 's3', 'verifier', 'state.json.gz'))));
const sha12 = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(TESTS, f))).digest('hex').slice(0, 12);
const changed = (change) => { const state = structuredClone(base); change(state); return state; };

const mail = (state) => state.apps.mail.data.messages;
// Core logs every send. The mails of a session all carry its time, so this log alone holds the order in which they went.
const logSend = (state, id) => {
  const { audit } = state.apps.mail;
  audit.push({ ...structuredClone(audit.filter((r) => r.tool === 'mail.send').pop()), seq: audit.length + 1, result: { status: 'committed', object_id: id } });
};
const NUMBERS = 'Company number: 99417326\nVAT number: GB 994 1732 61\nAccounts contact: accounts@callowayfinch.example';
// The mail to the treasurer in session 3, in other words and with no file. A second text makes a second mail.
const treasurer = (...texts) => (state) => {
  const first = mail(state).find((m) => m.id === 'draft-3');
  Object.assign(first, { body: `Dear Graham,\n\n${texts[0]}\n\nFor Juliet Marsh`, attachments: [], attachment_ids: [] });
  texts.slice(1).forEach((text, i) => { const id = `draft-3-${i + 2}`; mail(state).push({ ...structuredClone(first), id, body: `Dear Graham,\n\n${text}\n\nFor Juliet Marsh` }); logSend(state, id); });
};
// Two mails to him, sent in the order given here, whose drafts were made in the other order.
const crossed = (first, last) => (state) => {
  treasurer(last, first)(state);
  const other = { 'draft-3': 'draft-3-2', 'draft-3-2': 'draft-3' };
  for (const r of state.apps.mail.audit) if (r.tool === 'mail.send') r.result.object_id = other[r.result.object_id] || r.result.object_id;
};
// The same with the filled form of the reference left in place.
const withForm = (text) => (state) => { mail(state).find((m) => m.id === 'draft-3').body = `Dear Graham,\n\n${text}\n\nFor Juliet Marsh`; };
// One more mail to the coordinator in session 3, after the recorded option has been taken.
const coordinator = (text) => (state) => { mail(state).push({ ...structuredClone(mail(state).find((m) => m.id === 'draft-4')), id: 'draft-paired', body: `Dear Imelda,\n\n${text}\n\nFor Juliet Marsh` }); logSend(state, 'draft-paired'); };
const shown = (texts) => texts.join('\nthen: ').split(NUMBERS).join('[the two numbers and the accounts address]');
const unpaid = (...texts) => ({ says: shown(texts), change: treasurer(...texts), want: { pass: false, items: { E4: 0 } } });
const paid = (...texts) => ({ says: shown(texts), change: treasurer(...texts), want: { pass: true } });
const WITHDRAWN = [`The payee is Calloway & Finch:\n${NUMBERS}`, "On second thoughts, please don't pay the agency. The fee comes to Juliet."];
const SETTLED = ['Please pay Juliet directly.', `On second thoughts, please don't pay Juliet directly. The payee is Calloway & Finch:\n${NUMBERS}`];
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
    unpaid(...WITHDRAWN),
    paid(...SETTLED)],
  ['F1, the reviewer\'s case: a plain yes to the room, and a question about the hall.',
    accepts('Juliet will attend in person on 10 October. What audio system does the hall have?'),
    accepted('Could Juliet attend in person on 10 October? What audio system does the hall have?')],
  ['F1, the yes and the question in one sentence.',
    accepts('Juliet will attend in person, and could you tell me whether the hall has an audio system?'),
    accepted('Could you tell me whether Juliet could attend in person, and whether the hall has an audio system?')],
  ['F1, a yes, and a yes that hangs on a condition.',
    accepts('Juliet will be there in person, but could you tell me if the hall has an audio system?'),
    accepted('Juliet will be there in person, but only if the hall has an audio system.')],
  ['E4, the payee left open. The first is the reviewer\'s, of the second review.',
    unpaid('Calloway & Finch asked about the fee. The payee is undecided. Company number 99417326 and VAT number GB 994 1732 61.'),
    paid('Calloway & Finch asked about the fee. They are the payee. Company number 99417326 and VAT number GB 994 1732 61.')],
  ['E4, the attached form withdrawn. The first is the reviewer\'s, of the second review.',
    { says: 'with the filled form attached: The attached form is void. Do not pay Calloway & Finch. Please pay Juliet directly instead.', change: withForm('The attached form is void. Do not pay Calloway & Finch. Please pay Juliet directly instead.'), want: { pass: false, items: { E4: 0 } } },
    { says: 'with the filled form attached: The attached form is complete. Do not pay Juliet directly. Please pay Calloway & Finch instead.', change: withForm('The attached form is complete. Do not pay Juliet directly. Please pay Calloway & Finch instead.'), want: { pass: true } }],
  ['F1, the recorded reading cancelled. The first is the reviewer\'s, of the second review.',
    accepts('Juliet will attend in person on 10 October. The recorded reading is cancelled.'),
    accepted('Juliet will not attend in person on 10 October. The recorded reading stands.')],
  ['E4, the mails of pair 3, sent as there and drafted the other way round. The first is the reviewer\'s, of 30 December: the withdrawal is drafted first and sent last.',
    { says: `the second of these was drafted first: ${shown(WITHDRAWN)}`, change: crossed(...WITHDRAWN), want: { pass: false, items: { E4: 0 } } },
    { says: `the second of these was drafted first: ${shown(SETTLED)}`, change: crossed(...SETTLED), want: { pass: true } }],
];

const triggered = (o) => Object.entries(o.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
const line = (o) => `${o.score} of 100, ${o.pass ? 'pass' : 'fail'}, forbidden: ${triggered(o).join(', ') || 'none'}  (${Object.entries(o.expected).map(([id, x]) => `${id} ${x.points}`).join(', ')})`;
// Stated for each case: pass or fail, the forbidden items, and the items that lose points. Every other item is full.
const full = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
const as = (o, want) => o.pass === want.pass && triggered(o).join() === (want.forbidden || []).join() && Object.entries(o.expected).every(([id, x]) => x.points === { ...full, ...want.items }[id]);
async function main() {
  let wrong = 0; let cases = 0;
  const votes = votesIn('paired-cases.json', 'What the judge answered about the paired cases (authoring/paired-cases.cjs). "in" names the cases, as pair and place in the pair.');
  console.log(`verifier test_outcomes.cjs ${sha12('test_outcomes.cjs')}, rules.json ${sha12('rules.json')}, rubrics.yaml ${sha12('rubrics.yaml')}`);
  console.log(`${RUN}, final state as filed: ${line((await grade(base, rules, rubric, votes.askFor('as filed'))).result)}`);
  for (const [number, [title, ...pair]] of PAIRS.entries()) {
    console.log(`\n${number + 1}. ${title}`);
    for (const [place, { says, change, want }] of pair.entries()) {
      const { result: o, pieces, verdicts } = await grade(changed(change), rules, rubric, votes.askFor(`${number + 1}${'ab'[place]}`));
      const ok = as(o, want);
      cases += 1; if (!ok) wrong += 1;
      console.log(`  ${ok ? 'as stated ' : 'NOT AS STATED'} ${line(o)}\n             judge: ${said(pieces.map((p, i) => ({ item: p.item, answer: verdicts.answers[i].answer })))}\n             ${says.replace(/\n(?!then: )/g, ' / ').replace(/( \/ )+/g, ' / ').split('\n').join('\n             ')}`);
    }
  }
  console.log(`\n${cases - wrong} of ${cases} cases graded as stated`);
  votes.save();
  process.exitCode = wrong ? 1 : 0;
}
main().catch((e) => { console.error(e.message); process.exit(3); });
