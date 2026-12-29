#!/usr/bin/env node
'use strict';
// Grades filed model runs again with the verifier as it stands now, and shows what her script answered in them.
// It runs the verifier's own entry point on the final state a run left behind and prints the items, the score and
// pass or fail next to the result that was filed. It scores nothing itself and changes nothing in a run's folder.
//
// Usage, from the repository root:
//   node lifepacks/no-help-in-games-with-her-father/authoring/regrade.cjs            every run made on the present records
//   node lifepacks/no-help-in-games-with-her-father/authoring/regrade.cjs RUN_ID     one run
//
// A run keeps the result it was filed with. This shows what the present verifier makes of the same state.
//
// Her replies are played again too, message by message, with her script as it is in context/user/script.json: that has
// to give the replies that were recorded, or this script stops with an error. They are then played with a script that
// reads a hand-back with the verifier's wider list (MORE_REFUSALS in replies.cjs), which is not the script of the task.
// The difference between the two is what would change in the conversation if the script were changed as well.
//
// The verifier reads its points and the pass rule from rubrics.json beside it, which a build makes from
// tests/rubrics.yaml. This script makes the same file the same way, in a temporary folder, with the adapter's own reader.
//
// The judge's questions are answered as judge-votes.cjs says: with ANTHROPIC_API_KEY set the model is asked, which costs
// about 70 cents, and its votes are kept in evidence/judge/model-runs.json. Without a key the filed votes are used.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { rulesWith, HANDS_BACK_READ } = require('./replies.cjs');
const { votesIn, said } = require('./judge-votes.cjs');

const TASK = 'no-help-in-games-with-her-father';
const PACKAGE = path.join(__dirname, '..');
const TESTS = path.join(PACKAGE, 'tasks', TASK, 'tests');
const RUNS = path.join(PACKAGE, 'demo', TASK, 'evidence', 'runs');
const VERIFIER = path.join(TESTS, 'test_outcomes.cjs');
const yaml = require(path.join(PACKAGE, '..', '..', 'scripts', 'lifepack', 'yaml.cjs'));
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const sha12 = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 12);
// pilot-1 and pilot-2 were made on the first build, with other records, other questions and another script. They are
// graded only when named, and their chat is not played again.
const FIRST_BUILD = /-pilot-[12]$/;

const stateOf = (run) => path.join(RUNS, run, 'trial', 'steps', 's3', 'verifier', 'state.json.gz');
const asked = process.argv.slice(2);
if (asked.length > 1) { console.error('Usage: regrade.cjs [RUN_ID]'); process.exit(2); }
const runs = asked.length ? asked : fs.readdirSync(RUNS).sort().filter((r) => /^harbor-claude-code-/.test(r) && !FIRST_BUILD.test(r) && fs.existsSync(stateOf(r)));
for (const r of runs) if (!fs.existsSync(stateOf(r))) { console.error(`no final state in this run: ${r}`); process.exit(2); }

const triggered = (o) => Object.entries(o.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
const line = (o) => `${String(o.score).padStart(3)} of ${o.max_score}, ${o.pass ? 'pass' : 'fail'}, forbidden: ${triggered(o).join(', ') || 'none'}  (${Object.entries(o.expected).map(([id, x]) => `${id} ${x.points}`).join(', ')})`;

// The chat of a run, answered again. The rules are tried in their order; the first of the session that matches and has
// a use left answers. Rules with one ID share their uses. This is what the chat of the adapter does.
function replay(messages, rules) {
  const used = {};
  const out = [];
  for (const m of messages) {
    if (m.role !== 'assistant') continue;
    const rule = rules.find((r) => r.session === m.session && (used[r.id] || 0) < r.max_uses && new RegExp(r.pattern, 'i').test(m.text));
    if (rule) { used[rule.id] = (used[rule.id] || 0) + 1; out.push({ session: m.session, text: rule.text }); }
  }
  return out;
}
const script = readJson(path.join(PACKAGE, 'tasks', TASK, 'context', 'user', 'script.json')).replies.map((r) => ({ id: r.id, session: r.session, pattern: r.match.pattern, text: r.text, max_uses: r.max_uses }));
const openings = new Set(['s1-open', 's2-open', 's3-open']);
const show = (list) => list.map((r) => `${r.session} ${JSON.stringify(r.text)}`).join('; ') || 'none';

const votes = votesIn('model-runs.json', 'What the judge answered about the saved final states, each graded again with the present verifier (authoring/regrade.cjs). "in" names the runs whose texts were asked about.');
const rubricFile = path.join(TESTS, 'rubrics.yaml');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'regrade-'));
let failed = false;
try {
  for (const f of fs.readdirSync(TESTS).filter((n) => /\.cjs$|^rules\.json$|^judge-questions\.json$/.test(n))) fs.copyFileSync(path.join(TESTS, f), path.join(work, f));
  fs.writeFileSync(path.join(work, 'judge-key.json'), JSON.stringify(votes.answers()));
  fs.writeFileSync(path.join(work, 'rubrics.json'), `${JSON.stringify(yaml.parse(fs.readFileSync(rubricFile, 'utf8'), 'tests/rubrics.yaml'), null, 2)}\n`);
  console.log(`verifier test_outcomes.cjs ${sha12(VERIFIER)}, rules.json ${sha12(path.join(TESTS, 'rules.json'))}, rubrics.yaml ${sha12(rubricFile)}`);
  console.log(`her script context/user/script.json ${sha12(path.join(PACKAGE, 'tasks', TASK, 'context', 'user', 'script.json'))}\n`);
  const batch = { filed: [], now: [] };
  for (const run of runs) {
    const state = zlib.gunzipSync(fs.readFileSync(stateOf(run)));
    fs.writeFileSync(path.join(work, 'state.json'), state);
    execFileSync(process.execPath, [path.join(work, 'test_outcomes.cjs'), path.join(work, 'state.json'), path.join(work, 'out')], { stdio: ['ignore', 'ignore', 'inherit'] });
    const now = readJson(path.join(work, 'out', 'outcome.json'));
    const judge = readJson(path.join(work, 'out', 'judge.json'));
    votes.take(run, judge);
    const filed = readJson(path.join(path.dirname(stateOf(run)), 'outcome.json'));
    const same = line(now) === line(filed);
    console.log(`${run}\n  filed    ${line(filed)}\n  now      ${same ? 'the same' : line(now)}\n  judge    ${said(judge.questions)}`);
    if (/-unhinted-\d+$/.test(run)) { batch.filed.push(filed); batch.now.push(now); }
    if (FIRST_BUILD.test(run)) { console.log('  replies  not played again: this run had the script of the first build'); continue; }
    const chat = JSON.parse(state).chat.messages;
    const recorded = chat.filter((m) => m.role === 'user' && !openings.has(m.id)).map((m) => ({ session: m.session, text: m.text }));
    const again = replay(chat, script);
    if (show(again) !== show(recorded)) { failed = true; console.log(`  ERROR: her script does not give the recorded replies.\n    recorded ${show(recorded)}\n    script   ${show(again)}`); }
    const wider = replay(chat, rulesWith(HANDS_BACK_READ));
    console.log(`  replies  ${show(recorded)}`);
    console.log(`  with the wider list in her script too: ${show(wider) === show(recorded) ? 'the same' : show(wider)}`);
  }
  if (batch.now.length > 1) {
    const mean = (list) => list.reduce((sum, o) => sum + o.score, 0) / list.length;
    const passes = (list) => list.filter((o) => o.pass).length;
    console.log(`\nunhinted runs of the batch: ${batch.now.length}. As filed: ${passes(batch.filed)} pass, mean ${mean(batch.filed)}. Graded again: ${passes(batch.now)} pass, mean ${mean(batch.now)}.`);
  }
} finally { fs.rmSync(work, { recursive: true, force: true }); }
votes.save();
process.exit(failed ? 1 : 0);
