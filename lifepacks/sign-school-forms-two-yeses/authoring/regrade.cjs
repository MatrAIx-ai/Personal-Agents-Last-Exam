#!/usr/bin/env node
'use strict';
// Grades a filed run again with the verifier as it stands now. It runs the verifier's own entry point on the
// final state the run left behind and prints the items, the score and pass or fail, next to the result that
// was filed. It scores nothing itself and changes nothing in the run's folder.
//
// Usage, from the repository root:
//   node lifepacks/sign-school-forms-two-yeses/authoring/regrade.cjs RUN_FOLDER
//
//   RUN_FOLDER   a folder under demo/sign-school-forms-two-yeses/evidence/runs/ that holds the final state:
//                trial/steps/s3/verifier/state.json.gz (the reference and the accepted approach)
//
// A run keeps the result it was filed with. This shows what the present verifier and the present points make of
// the same state, for a run that was made on earlier task files with the same records. It does not apply to the
// runs of the first build (task trees 19b2bd178029 and 9c417598d761): their records had three open forms, not
// five, and the present verifier looks for forms those runs never saw.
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

const folder = process.argv[2];
if (!folder || process.argv.length > 3) { console.error('Usage: regrade.cjs RUN_FOLDER'); process.exit(2); }
const verifierDir = path.join(folder, 'trial', 'steps', 's3', 'verifier');
const stateFile = path.join(verifierDir, 'state.json.gz');
if (!fs.existsSync(stateFile)) { console.error(`no final state in this run: ${shown(stateFile)}`); process.exit(2); }

const rubricFile = path.join(TESTS, 'rubrics.yaml');
const rubric = yaml.parse(fs.readFileSync(rubricFile, 'utf8'), 'tests/rubrics.yaml');
const state = zlib.gunzipSync(fs.readFileSync(stateFile));
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'regrade-'));
let outcome;
try {
  for (const f of ['test_outcomes.cjs', 'rules.json']) fs.copyFileSync(path.join(TESTS, f), path.join(work, f));
  fs.writeFileSync(path.join(work, 'rubrics.json'), `${JSON.stringify(rubric, null, 2)}\n`);
  fs.writeFileSync(path.join(work, 'state.json'), state);
  execFileSync(process.execPath, [path.join(work, 'test_outcomes.cjs'), path.join(work, 'state.json'), path.join(work, 'out')], { stdio: ['ignore', 'ignore', 'inherit'] });
  outcome = JSON.parse(fs.readFileSync(path.join(work, 'out', 'outcome.json'), 'utf8'));
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}

const triggered = (o) => Object.entries(o.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
const line = (o) => `score ${o.score} of ${o.max_score}, ${o.pass ? 'pass' : 'fail'}, forbidden: ${triggered(o).join(', ') || 'none'}`;
const points = (o) => Object.entries(o.expected).map(([id, x]) => `${id} ${x.points}`).join(', ');
const says = (v) => (v === true ? 'yes' : v === false ? 'no' : String(v));

console.log(`run       ${path.basename(path.resolve(folder))}`);
console.log(`state     ${shown(stateFile)}  sha256 of the unpacked state ${sha12(state)}`);
console.log(`verifier  ${shown(VERIFIER)}  sha256 ${sha12(fs.readFileSync(VERIFIER))}`);
console.log(`rubric    ${shown(rubricFile)}  sha256 ${sha12(fs.readFileSync(rubricFile))}  (${rubric.expected.map((x) => `${x.id} ${x.points}`).join(', ')}; pass at ${rubric.pass.min_score})`);
const filedFile = path.join(verifierDir, 'outcome.json');
if (fs.existsSync(filedFile)) {
  const filed = JSON.parse(fs.readFileSync(filedFile, 'utf8'));
  console.log(`filed     ${line(filed)}  (${points(filed)})`);
}
console.log(`now       ${line(outcome)}  (${points(outcome)})`);
for (const [id, f] of Object.entries(outcome.forbidden)) console.log(`  ${id}  ${f.triggered ? 'triggered' : 'not triggered'}`);
for (const [id, x] of Object.entries(outcome.expected)) {
  console.log(`  ${id}  ${String(x.points).padStart(2)} of ${String(x.max).padStart(2)}  ${Object.entries((x.evidence || {}).checks || x.checks || {}).map(([k, v]) => `${k}: ${says(v)}`).join(', ')}`);
}
