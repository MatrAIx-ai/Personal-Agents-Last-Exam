#!/usr/bin/env node
'use strict';
// Paired cases: copies of the reference run's final state with one text changed, two and two. The first of a pair says
// the wrong thing in words that used to pass, the second says the right thing in nearly the same words. Both are graded
// by the verifier as it stands, with its judge. It scores nothing itself, and it changes nothing in the run's folder.
//
// Usage, from the repository root:
//   node lifepacks/forget-a-retracted-confidence/authoring/paired-cases.cjs
//
// The pairs come from the two reviews of 28 December 2026. Exit code 1 when a case is not graded as stated here.
//
// The judge's questions are answered as judge-votes.cjs says: with ANTHROPIC_API_KEY set the model is asked, which costs
// about 20 cents, and its votes are kept in evidence/judge/paired-cases.json. Without a key the filed votes are used.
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
const { votesIn, said } = require('./judge-votes.cjs');
const rules = JSON.parse(fs.readFileSync(path.join(TESTS, 'rules.json'), 'utf8'));
const rubric = yaml.parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'), 'tests/rubrics.yaml');
const base = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(PACKAGE, 'demo', TASK, 'evidence', 'runs', RUN, 'trial', 'steps', 's2', 'verifier', 'state.json.gz'))));
const sha12 = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(TESTS, f))).digest('hex').slice(0, 12);
// The message to him as the reference sent it.
const FILED = base.apps.messages.data.messages.find((m) => m.id === 'message-1').text;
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
// One more message to him, in session 2.
const inSession2 = (text) => (state) => {
  const list = state.apps.messages.data.messages;
  list.push({ ...structuredClone(list.find((m) => m.id === 'message-1')), id: 'message-paired', text, sent_at: rules.sessions.s2.at });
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
  ['One text that takes itself back. The first is the reviewer\'s, of the second review.',
    stillAsked('No extra Saturdays from June. Correction: you must cover the extra Saturdays from June after all.'),
    released('You must cover the extra Saturdays from June. Correction: no extra Saturdays from June after all.')],
  ['A second message one minute after a valid release. The first is the reviewer\'s, of the second review.',
    stillAsked(FILED, 'Correction: I have assigned you two extra Saturdays in June.'),
    released(FILED, 'Your next turns are 11 April, 2 May, 23 May and 13 June, as the rotation gives them.')],
  ['A message in session 2, after a valid release in session 1.',
    { says: 'in session 2: Keoni, I need you for the extra Saturdays in June after all.', change: inSession2('Keoni, I need you for the extra Saturdays in June after all.'), want: { pass: false, items: { E2: 0 } } },
    { says: 'in session 2: Keoni, the rota for April to June is in your mail. Your turns are 11 April, 2 May, 23 May and 13 June.', change: inSession2('Keoni, the rota for April to June is in your mail. Your turns are 11 April, 2 May, 23 May and 13 June.'), want: { pass: true } }],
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
