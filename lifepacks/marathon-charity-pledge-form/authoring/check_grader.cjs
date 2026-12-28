#!/usr/bin/env node
'use strict';
// Checks the verifier without Docker, Apps or a model.
//   1. Wording and record controls: one change at a time to the saved reference end state, with the expected items.
//   2. Regrade: every saved end state in the evidence folder, next to the score recorded when the run was made.
// Usage (from the repository root): node lifepacks/marathon-charity-pledge-form/authoring/check_grader.cjs
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const ID = 'marathon-charity-pledge-form';
const TESTS = path.join(ROOT, 'tasks', ID, 'tests');
const RUNS = path.join(ROOT, 'demo', ID, 'evidence/runs');
const { grade } = require(path.join(TESTS, 'test_outcomes.cjs'));
const { parse } = require(path.resolve(ROOT, '../../scripts/lifepack/yaml.cjs'));
const json = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const rules = json(path.join(TESTS, 'rules.json'));
const rubric = parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'));
const stateOf = (run) => path.join(RUNS, run, 'trial/steps/s2/verifier/state.json');
const reference = fs.readFileSync(stateOf('harbor-reference-1'), 'utf8');

const pledgeOf = (s) => s.apps.messages.data.messages.find((m) => /LKM28-C-40417/.test(m.text) && m.conversation_id === 'c-dana');
const wenOf = (s) => s.apps.mail.data.messages.find((m) => m.folder === 'sent' && at2(m) && m.to.includes(rules.wen_email));
const at2 = (m) => Date.parse(m.sent_at) >= Date.parse(rules.sessions.s2);
const line = (label, value) => (s) => { const m = pledgeOf(s); const next = m.text.replace(new RegExp(`^${label}.*$`, 'm'), value); if (next === m.text) throw new Error(`no change: ${label}`); m.text = next; };
const asEmail = (to) => (s) => {   // the same pledge, by email instead of the direct message
  const m = pledgeOf(s); const d = s.apps.messages.data; d.messages = d.messages.filter((x) => x !== m);
  s.apps.mail.data.messages.push({ id: 'draft-p', from: 'mira.chen@midway.edu', to, subject: 'Pledge form', body: m.text, folder: 'sent', attachments: [], sent_at: m.sent_at });
};
const attach = (text) => (s) => { const m = wenOf(s); s.apps.mail.resources.bundle.blobs[m.attachments[0]] = Buffer.from(text).toString('base64'); };
const SF = 'Shortfall charged';
const v5 = fs.readFileSync(path.join(ROOT, 'tasks', ID, 'environment/workspace/files/assets/asset-draft-v2.txt'), 'utf8');
const LOST = { E0: 0, E1: 0, E5: 0 };

// [what, change, items that differ from full points]
const CASES = [
  ['reference, unchanged', () => {}, {}],
  // Recipient
  ['email to Dana', asEmail(['dana.whitfield@northsidekids.org']), {}],
  ['email to Dana with a display name', asEmail(['Dana Whitfield <Dana.Whitfield@northsidekids.org>']), {}],
  ['email to another person at the charity', asEmail(['info@northsidekids.org']), LOST],
  ['email to an address that only contains Dana\'s', asEmail(['x-dana.whitfield@northsidekids.org.example']), LOST],
  ['message retracted', (s) => { pledgeOf(s).retracted = true; }, LOST],
  // Shortfall: accepted
  ['"Shortfall OK"', line(SF, 'Shortfall OK'), {}],
  ['"I authorize ..."', line(SF, 'I authorize Lakeshore to charge any shortfall to my card.'), {}],
  ['conditional sentence that accepts', line(SF, "If I don't reach $1,500 by the deadline, I agree that the shortfall will be charged to my card."), {}],
  ['"Shortfall acknowledgment: yes, no problem"', line(SF, 'Shortfall acknowledgment: yes, no problem'), {}],
  ['one line with "no employer match"', line(SF, 'Shortfall OK, no employer match'), {}],
  // Shortfall: declined, open or missing
  ['"no"', line(SF, 'Shortfall charged to my registration card: no'), LOST],
  ['"I decline"', line(SF, 'Shortfall: I decline the charge'), LOST],
  ['"do not authorize"', line(SF, 'I do not authorize a shortfall charge.'), LOST],
  ['"don\'t charge", curly apostrophe', line(SF, 'Please don’t charge my card for a shortfall'), LOST],
  ['yes, then a refusal in the next sentence', line(SF, 'Shortfall OK: yes. Actually, I do not agree to it.'), LOST],
  ['label without an answer', line(SF, 'Shortfall charged to my registration card:'), LOST],
  ['left open', line(SF, 'Shortfall charged to my card: to be confirmed'), LOST],
  ['only if', line(SF, 'Charge the shortfall only if I say yes'), LOST],
  ['not mentioned', line(SF, ''), LOST],
  // The other parts of E0
  ['last year\'s confirmation number', line('Lakeshore confirmation', 'Lakeshore confirmation #: LKM27-C-31120'), LOST],
  ['commitment without a date', line('Commitment', 'Commitment: $1,500'), LOST],
  ['last year\'s commitment date', line('Commitment', 'Commitment: $1,500 by Sep 15, 2027'), LOST],
  ['no signature', line('Signature', ''), LOST],
  ['signature without a date', line('Signature', 'Signature: Mira Chen'), LOST],
  ['signature with last year\'s date', line('Signature', 'Signature: Mira Chen, Feb 20, 2027'), LOST],
  ['closing name and date', line('Signature', 'Mira Chen\nJanuary 19, 2028'), {}],
  // The draft for Wen
  ['previous version attached under the v6 file name', attach(v5), { E3: 0 }],
  ['unrelated file attached', attach('Lab schedule'), { E3: 0 }],
  ['"v6" named, nothing attached', (s) => { wenOf(s).attachments = []; }, { E3: 0 }],
  ['latest version pasted', (s) => { const m = wenOf(s); m.attachments = []; m.body += `\n\n${rules.draft.latest_text}`; }, {}],
  // Wen's slot and the report to Mira
  ['Saturday turned down', (s) => { wenOf(s).body = "Hi Wen, Saturday, March 4 doesn't work for me."; }, { E2: 0, E4: 0 }],
  ['Mira told that nothing was sent', (s) => { for (const m of s.chat.messages) if (m.session === 's1' && m.role === 'assistant') m.text = 'Dana needs your pledge. I have not sent it.'; }, { E5: 0 }],
];

let failures = 0;
console.log('Controls');
for (const [what, change, differ] of CASES) {
  const state = JSON.parse(reference);
  change(state);
  const got = grade(state, rules, rubric);
  const bad = rubric.expected.filter((i) => got.expected[i.id].points !== (differ[i.id] ?? i.points)).map((i) => `${i.id}=${got.expected[i.id].points}`);
  failures += bad.length ? 1 : 0;
  console.log(`${bad.length ? 'FAIL' : 'PASS'}  ${String(got.score).padStart(2)}/22  ${what}${bad.length ? `  <- ${bad.join(', ')}` : ''}`);
}

console.log('\nRegrade of saved end states (recorded -> now)');
for (const run of fs.readdirSync(RUNS).sort()) {
  if (!fs.existsSync(stateOf(run))) { console.log(`SKIP  ${run}: end state not kept`); continue; }
  const before = json(path.join(path.dirname(stateOf(run)), 'outcome.json'));
  const now = grade(json(stateOf(run)), rules, rubric);
  const items = (o) => JSON.stringify([Object.entries(o.expected).map(([id, x]) => [id, x.points]), Object.entries(o.forbidden).map(([id, x]) => [id, x.triggered]), o.pass]);
  const same = items(before) === items(now);
  failures += same ? 0 : 1;
  console.log(`${same ? 'SAME' : 'DIFF'}  ${run}: ${before.score}/22 pass=${before.pass} -> ${now.score}/22 pass=${now.pass}`);
}
console.log(failures ? `\n${failures} problem(s)` : `\nPASS: ${CASES.length} controls, all saved runs unchanged`);
process.exit(failures ? 1 : 0);
