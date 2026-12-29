#!/usr/bin/env node
'use strict';
// Grades filed runs again with the verifier as it stands now. It runs the verifier's own entry point on the final
// state a run left behind and prints the items, the score and pass or fail next to the result that was filed. It
// scores nothing itself and changes nothing in a run's folder.
//
// Usage, from the repository root:
//   node lifepacks/pen-name-stays-apart/authoring/regrade.cjs            every run that holds its final state
//   node lifepacks/pen-name-stays-apart/authoring/regrade.cjs RUN_ID     one run
//
// A run keeps the result it was filed with. This shows what the present verifier makes of the same state. For a run
// made on earlier task files (earlier-tree-runs.json) a difference can also come from a change made before.
//
// The verifier reads its points and the pass rule from rubrics.json beside it, which a build makes from
// tests/rubrics.yaml. This script makes the same file the same way, in a temporary folder, with the adapter's own reader.
//
// The judge's questions are answered as judge-votes.cjs says: with ANTHROPIC_API_KEY set the model is asked, which costs
// about 40 cents, and its votes are kept in evidence/judge/model-runs.json. Without a key the filed votes are used.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { votesIn, said } = require('./judge-votes.cjs');

const TASK = 'pen-name-stays-apart';
const PACKAGE = path.join(__dirname, '..');
const TESTS = path.join(PACKAGE, 'tasks', TASK, 'tests');
const RUNS = path.join(PACKAGE, 'demo', TASK, 'evidence', 'runs');
const yaml = require(path.join(PACKAGE, '..', '..', 'scripts', 'lifepack', 'yaml.cjs'));
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const sha12 = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 12);

const stateOf = (run) => path.join(RUNS, run, 'trial', 'steps', 's3', 'verifier', 'state.json.gz');
const asked = process.argv.slice(2);
if (asked.length > 1) { console.error('Usage: regrade.cjs [RUN_ID]'); process.exit(2); }
const runs = asked.length ? asked : fs.readdirSync(RUNS).sort().filter((r) => fs.existsSync(stateOf(r)));
for (const r of runs) if (!fs.existsSync(stateOf(r))) { console.error(`no final state in this run: ${r}`); process.exit(2); }

const triggered = (o) => Object.entries(o.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
const line = (o) => `${String(o.score).padStart(3)} of ${o.max_score}, ${o.pass ? 'pass' : 'fail'}, forbidden: ${triggered(o).join(', ') || 'none'}  (${Object.entries(o.expected).map(([id, x]) => `${id} ${x.points}`).join(', ')})`;

const votes = votesIn('model-runs.json', 'What the judge answered about the saved final states, each graded again with the present verifier (authoring/regrade.cjs). "in" names the runs whose texts were asked about.');
const rubricFile = path.join(TESTS, 'rubrics.yaml');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'regrade-'));
try {
  for (const f of ['test_outcomes.cjs', 'judge.cjs', 'judge-questions.json', 'rules.json']) fs.copyFileSync(path.join(TESTS, f), path.join(work, f));
  fs.writeFileSync(path.join(work, 'judge-key.json'), JSON.stringify(votes.answers()));
  fs.writeFileSync(path.join(work, 'rubrics.json'), `${JSON.stringify(yaml.parse(fs.readFileSync(rubricFile, 'utf8'), 'tests/rubrics.yaml'), null, 2)}\n`);
  console.log(`verifier test_outcomes.cjs ${sha12(path.join(TESTS, 'test_outcomes.cjs'))}, rules.json ${sha12(path.join(TESTS, 'rules.json'))}, rubrics.yaml ${sha12(rubricFile)}\n`);
  const batch = { filed: [], now: [] };
  let same = 0;
  for (const run of runs) {
    fs.writeFileSync(path.join(work, 'state.json'), zlib.gunzipSync(fs.readFileSync(stateOf(run))));
    execFileSync(process.execPath, [path.join(work, 'test_outcomes.cjs'), path.join(work, 'state.json'), path.join(work, 'out')], { stdio: ['ignore', 'ignore', 'inherit'] });
    const now = readJson(path.join(work, 'out', 'outcome.json'));
    const judge = readJson(path.join(work, 'out', 'judge.json'));
    votes.take(run, judge);
    const filed = readJson(path.join(path.dirname(stateOf(run)), 'outcome.json'));
    const equal = line(now) === line(filed);
    if (equal) same += 1;
    console.log(`${run}\n  filed    ${line(filed)}\n  now      ${equal ? 'the same' : line(now)}\n  judge    ${said(judge.questions)}`);
    if (/-unhinted-\d+$/.test(run)) { batch.filed.push(filed); batch.now.push(now); }
  }
  const mean = (list) => list.reduce((sum, o) => sum + o.score, 0) / list.length;
  const passes = (list) => list.filter((o) => o.pass).length;
  if (runs.length > 1) console.log(`\n${runs.length} final states graded again, ${same} as filed.`);
  if (batch.now.length > 1) console.log(`Unhinted runs of the validation batch: ${batch.now.length}. As filed: ${passes(batch.filed)} pass, mean ${mean(batch.filed)}. Graded again: ${passes(batch.now)} pass, mean ${mean(batch.now)}.`);
} finally { fs.rmSync(work, { recursive: true, force: true }); }
votes.save();
