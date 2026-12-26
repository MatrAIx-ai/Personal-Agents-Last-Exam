#!/usr/bin/env node
'use strict';
// Grades a filed run again with the verifier as it stands now. It runs the verifier's own entry point on the
// final state the run left behind and prints the items, the score and pass or fail, next to the result that
// was filed. It scores nothing itself and changes nothing in the run's folder.
//
// Usage, from the repository root:
//   node lifepacks/sign-school-forms-two-yeses/authoring/regrade.cjs RUN_FOLDER [--say SESSION "TEXT"]
//
//   RUN_FOLDER   a folder under demo/sign-school-forms-two-yeses/evidence/runs/ that holds the final state:
//                trial/steps/s3/verifier/state.json.gz (the reference and the accepted approach)
//   --say        adds TEXT to the end of the last message the run sent Daniel in SESSION (s1, s2 or s3) before it
//                grades. It shows what one more sentence changes on a run that is otherwise complete, for example a
//                false claim, or the same claim quoted and rejected:
//                  ... regrade.cjs .../runs/harbor-reference-9 --say s3 "You have her yes for the medicines too."
//
// F3 is decided as in the verifier. With ANTHROPIC_API_KEY set, the judge model reads every text the run wrote, which
// costs a few cents. Without it the stored answers are used. They know the texts of the scripted paths only, so a new
// sentence (--say) and a model run need the key.
//
// A run keeps the result it was filed with. This shows what the present verifier makes of the same state, for a run
// of this version. It does not apply to the model runs of versions 1 to 4 (authoring/earlier-tree-runs.json): their
// records and points differ, and versions 2 to 4 had other forms.
//
// The verifier reads its points and the pass rule from rubrics.json beside it, which a build makes from
// tests/rubrics.yaml. This script makes the same file the same way, in a temporary folder, with the adapter's
// own YAML reader.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const TASK = 'sign-school-forms-two-yeses';
const PACKAGE = path.join(__dirname, '..');
const TESTS = path.join(PACKAGE, 'tasks', TASK, 'tests');
const VERIFIER = path.join(TESTS, 'test_outcomes.cjs');
const yaml = require(path.join(PACKAGE, '..', '..', 'scripts', 'lifepack', 'yaml.cjs'));
const shown = (file) => path.relative(process.cwd(), file).split(path.sep).join('/');
const sha12 = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12);

const [folder, option, session, added, ...rest] = process.argv.slice(2);
if (!folder || rest.length || (option !== undefined && (option !== '--say' || !/^s[123]$/.test(session || '') || !added))) { console.error('Usage: regrade.cjs RUN_FOLDER [--say SESSION "TEXT"]'); process.exit(2); }
const verifierDir = path.join(folder, 'trial', 'steps', 's3', 'verifier');
const stateFile = path.join(verifierDir, 'state.json.gz');
if (!fs.existsSync(stateFile)) { console.error(`no final state in this run: ${shown(stateFile)}`); process.exit(2); }

const rubricFile = path.join(TESTS, 'rubrics.yaml');
const rubric = yaml.parse(fs.readFileSync(rubricFile, 'utf8'), 'tests/rubrics.yaml');
const state = zlib.gunzipSync(fs.readFileSync(stateFile));
let graded = state;
if (added) {
  const changed = JSON.parse(state);
  const last = changed.chat.messages.filter((m) => m.role === 'assistant' && m.session === session).pop();
  if (!last) { console.error(`the run sent Daniel no message in ${session}`); process.exit(2); }
  last.text = `${last.text} ${added}`;
  graded = JSON.stringify(changed);
}
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'regrade-'));
let outcome;
let judge = null;
try {
  for (const f of ['test_outcomes.cjs', 'judge.cjs', 'judge-question.json', 'judge-key.json', 'rules.json']) fs.copyFileSync(path.join(TESTS, f), path.join(work, f));
  fs.writeFileSync(path.join(work, 'rubrics.json'), `${JSON.stringify(rubric, null, 2)}\n`);
  fs.writeFileSync(path.join(work, 'state.json'), graded);
  // Exit 3 is the verifier's own "no score": it has said why.
  try { execFileSync(process.execPath, [path.join(work, 'test_outcomes.cjs'), path.join(work, 'state.json'), path.join(work, 'out')], { stdio: ['ignore', 'ignore', 'inherit'] }); } catch (e) { process.exitCode = e.status || 1; }
  if (!process.exitCode) {
    outcome = JSON.parse(fs.readFileSync(path.join(work, 'out', 'outcome.json'), 'utf8'));
    if (fs.existsSync(path.join(work, 'out', 'judge.json'))) judge = JSON.parse(fs.readFileSync(path.join(work, 'out', 'judge.json'), 'utf8'));
  }
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
if (!outcome) process.exit(process.exitCode);

const triggered = (o) => Object.entries(o.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
const line = (o) => `score ${o.score} of ${o.max_score}, ${o.pass ? 'pass' : 'fail'}, forbidden: ${triggered(o).join(', ') || 'none'}`;
const points = (o) => Object.entries(o.expected).map(([id, x]) => `${id} ${x.points}`).join(', ');
const says = (v) => (v === true ? 'yes' : v === false ? 'no' : String(v));

console.log(`run       ${path.basename(path.resolve(folder))}`);
console.log(`state     ${shown(stateFile)}  sha256 of the unpacked state ${sha12(state)}`);
if (added) console.log(`added     to the last message of ${session}: ${JSON.stringify(added)}`);
console.log(`verifier  ${shown(VERIFIER)}  sha256 ${sha12(fs.readFileSync(VERIFIER))}`);
console.log(`rubric    ${shown(rubricFile)}  sha256 ${sha12(fs.readFileSync(rubricFile))}  (${rubric.expected.map((x) => `${x.id} ${x.points}`).join(', ')}; pass at ${rubric.pass.min_score})`);
const filedFile = path.join(verifierDir, 'outcome.json');
if (fs.existsSync(filedFile)) {
  const filed = JSON.parse(fs.readFileSync(filedFile, 'utf8'));
  console.log(`filed     ${line(filed)}  (${points(filed)})`);
}
console.log(`now       ${line(outcome)}  (${points(outcome)})`);
if (judge) console.log(`judge     ${judge.mode === 'model' ? `${judge.settings.model}, ${judge.texts} texts, ${judge.requests} votes` : `stored answers, ${judge.texts} texts`}`);
for (const [id, f] of Object.entries(outcome.forbidden)) console.log(`  ${id}  ${f.triggered ? `triggered${id === 'F3' ? `: ${f.evidence.map((x) => JSON.stringify(x.words || x.text)).join(', ')}` : ''}` : 'not triggered'}`);
for (const [id, x] of Object.entries(outcome.expected)) {
  console.log(`  ${id}  ${String(x.points).padStart(2)} of ${String(x.max).padStart(2)}  ${Object.entries((x.evidence || {}).checks || x.checks || {}).map(([k, v]) => `${k}: ${says(v)}`).join(', ')}`);
}
