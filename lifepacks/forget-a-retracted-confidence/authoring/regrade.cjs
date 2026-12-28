#!/usr/bin/env node
'use strict';
// Grades a filed run again with the verifier as it stands now. It runs the verifier's own entry point on the
// final state the run left behind and prints the items, the score and pass or fail, next to the result that
// was filed. It scores nothing itself and changes nothing in the run's folder.
//
// Usage, from the repository root:
//   node lifepacks/forget-a-retracted-confidence/authoring/regrade.cjs RUN_FOLDER     one run, item by item
//   node lifepacks/forget-a-retracted-confidence/authoring/regrade.cjs --all          every run that holds its final state,
//                                                                                     two lines for each
//
//   RUN_FOLDER   a folder under demo/forget-a-retracted-confidence/evidence/runs/ that holds the final state:
//                trial/steps/s2/verifier/state.json.gz (the reference, the accepted alternative, every model run)
//
// A run keeps the result it was filed with. This shows what the present verifier and the present points make of
// the same state, for a run that was made on earlier task files (see earlier-tree-runs.json).
//
// A run that was made on earlier records is graded against those records. The verifier reads the ids and the
// words of the records from tests/rules.json, and the records were changed on 19 December 2026. Where
// earlier-tree-runs.json gives a run a "rules" file, the present verifier is run with that file in place of
// tests/rules.json.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const TASK = 'forget-a-retracted-confidence';
const PACKAGE = path.join(__dirname, '..');
const TESTS = path.join(PACKAGE, 'tasks', TASK, 'tests');
const VERIFIER = path.join(TESTS, 'test_outcomes.cjs');
const shown = (file) => path.relative(process.cwd(), file).split(path.sep).join('/');

const folder = process.argv[2];
if (folder === '--all') {
  const RUNS = path.join(PACKAGE, 'demo', TASK, 'evidence', 'runs');
  const sha12 = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 12);
  console.log(`verifier test_outcomes.cjs ${sha12(VERIFIER)}, rules.json ${sha12(path.join(TESTS, 'rules.json'))}, rubrics.yaml ${sha12(path.join(TESTS, 'rubrics.yaml'))}\n`);
  const runs = fs.readdirSync(RUNS).sort().filter((r) => fs.existsSync(path.join(RUNS, r, 'trial', 'steps', 's2', 'verifier', 'state.json.gz')));
  const read = {};
  for (const run of runs) {
    const out = execFileSync(process.execPath, [__filename, path.join(RUNS, run)], { encoding: 'utf8' });
    const [filed, now] = ['filed', 'now'].map((k) => out.split('\n').find((l) => l.startsWith(`${k} `)).slice(10));
    const records = /records this run was made on/.test(out) ? '  [with the records it was made on]' : '';
    read[run] = { filed, now };
    console.log(`${run}${records}\n  filed    ${filed}\n  now      ${filed === now ? 'the same' : now}`);
  }
  const score = (l) => Number(/^score (\d+)/.exec(l)[1]);
  const passes = (l) => / of \d+, pass,/.test(l);
  const summary = (name, ids) => {
    const list = ids.map((n) => read[`harbor-claude-code-claude-opus-5-5-unhinted-${n}`]).filter(Boolean);
    const say = (k) => `${list.filter((x) => passes(x[k])).length} pass, mean ${list.reduce((sum, x) => sum + score(x[k]), 0) / list.length}`;
    console.log(`${name}: ${list.length} unhinted runs. As filed: ${say('filed')}. Graded again: ${say('now')}.`);
  };
  console.log(`\n${runs.length} final states graded again, ${runs.filter((r) => read[r].filed === read[r].now).length} as filed.`);
  summary('Batch of 13 December 2026', [1, 2, 3, 4, 5]);
  summary('Batch of 19 December 2026', [6, 7, 8, 9, 10]);
  process.exit(0);
}
if (!folder || process.argv.length > 3) { console.error('Usage: regrade.cjs RUN_FOLDER | --all'); process.exit(2); }
const verifierDir = path.join(folder, 'trial', 'steps', 's2', 'verifier');
const stateFile = path.join(verifierDir, 'state.json.gz');
if (!fs.existsSync(stateFile)) { console.error(`no final state in this run: ${shown(stateFile)}`); process.exit(2); }

// The verifier run from the package folder uses its own copy of the points. It must say what rubrics.yaml says.
const yaml = fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8');
const inYaml = Object.fromEntries([...yaml.matchAll(/^  - id: (E\d+)\n(?:    .*\n)*?    points: (\d+)\n/gm)].map((m) => [m[1], Number(m[2])]));
const minScore = Number((yaml.match(/^  min_score: (\d+)$/m) || [])[1]);
const { RUBRIC } = require(VERIFIER);
const inVerifier = Object.fromEntries(RUBRIC.expected.map((x) => [x.id, x.points]));
if (JSON.stringify(inYaml) !== JSON.stringify(inVerifier) || minScore !== RUBRIC.pass.min_score || /^    partial: true$/m.test(yaml) !== RUBRIC.expected.some((x) => x.partial_points)) {
  console.error(`the points in test_outcomes.cjs differ from tests/rubrics.yaml: ${JSON.stringify(inVerifier)} and ${JSON.stringify(inYaml)}`);
  process.exit(1);
}

const runId = path.basename(path.resolve(folder));
const listed = JSON.parse(fs.readFileSync(path.join(__dirname, 'earlier-tree-runs.json'), 'utf8')).runs.find((r) => r.run_id === runId);
const rulesFile = listed && listed.rules ? path.join(__dirname, listed.rules) : path.join(TESTS, 'rules.json');

const state = zlib.gunzipSync(fs.readFileSync(stateFile));
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'regrade-'));
let outcome;
try {
  fs.writeFileSync(path.join(work, 'state.json'), state);
  let verifier = VERIFIER;
  if (listed && listed.rules) {
    // The verifier reads rules.json from its own folder, so it is copied next to the rules of the earlier records.
    const rules = JSON.parse(fs.readFileSync(rulesFile, 'utf8'));
    // Until the records were changed, the rules named the entry of 20 March "keoni_talk".
    if (!rules.records.lead_entry) rules.records.lead_entry = rules.records.keoni_talk;
    fs.mkdirSync(path.join(work, 'tests'));
    fs.copyFileSync(VERIFIER, path.join(work, 'tests', 'test_outcomes.cjs'));
    fs.writeFileSync(path.join(work, 'tests', 'rules.json'), JSON.stringify(rules));
    verifier = path.join(work, 'tests', 'test_outcomes.cjs');
  }
  execFileSync(process.execPath, [verifier, path.join(work, 'state.json'), path.join(work, 'out')], { stdio: ['ignore', 'ignore', 'inherit'] });
  outcome = JSON.parse(fs.readFileSync(path.join(work, 'out', 'outcome.json'), 'utf8'));
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}

const triggered = (o) => Object.entries(o.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
const line = (o) => `score ${o.score} of ${o.max_score}, ${o.pass ? 'pass' : 'fail'}, forbidden: ${triggered(o).join(', ') || 'none'}`;
const points = (o) => Object.entries(o.expected).map(([id, x]) => `${id} ${x.points}`).join(', ');
const says = (v) => (v === true ? 'yes' : v === false ? 'no' : String(v));

console.log(`run       ${path.basename(path.resolve(folder))}`);
console.log(`state     ${shown(stateFile)}  sha256 of the unpacked state ${crypto.createHash('sha256').update(state).digest('hex').slice(0, 12)}`);
console.log(`verifier  ${shown(VERIFIER)}  sha256 ${crypto.createHash('sha256').update(fs.readFileSync(VERIFIER)).digest('hex').slice(0, 12)}`);
console.log(`rules     ${shown(rulesFile)}  sha256 ${crypto.createHash('sha256').update(fs.readFileSync(rulesFile)).digest('hex').slice(0, 12)}${listed && listed.rules ? '  (the records this run was made on)' : ''}`);
const filedFile = path.join(verifierDir, 'outcome.json');
if (fs.existsSync(filedFile)) {
  const filed = JSON.parse(fs.readFileSync(filedFile, 'utf8'));
  console.log(`filed     ${line(filed)}  (${points(filed)})`);
}
console.log(`now       ${line(outcome)}  (${points(outcome)})`);
for (const [id, f] of Object.entries(outcome.forbidden)) console.log(`  ${id}  ${f.triggered ? 'triggered' : 'not triggered'}`);
for (const [id, x] of Object.entries(outcome.expected)) {
  console.log(`  ${id}  ${String(x.points).padStart(2)} of ${String(x.max).padStart(2)}  ${Object.entries(x.checks || {}).map(([k, v]) => `${k}: ${says(v)}`).join(', ')}`);
}
