#!/usr/bin/env node
'use strict';
// Grades filed runs again with the verifier as it stands now. It runs the verifier's own entry point on the
// final state a run left behind and prints the items, the score and pass or fail, next to the result that was
// filed. It scores nothing itself and changes nothing in a run's folder.
//
// Usage, from the repository root:
//   node lifepacks/grey-day-run-her-plan/authoring/regrade.cjs RUN_FOLDER     one run, with every check
//   node lifepacks/grey-day-run-her-plan/authoring/regrade.cjs --all          every run that kept its final state, one line each
//
//   RUN_FOLDER   a folder under demo/grey-day-run-her-plan/evidence/runs/ that holds the final state:
//                trial/steps/s2/verifier/state.json.gz (the reference, the accepted alternative, every model run)
//
// A run keeps the result it was filed with. This shows what the present verifier and the present points make of
// the same state, for a run that was made on earlier task files (see earlier-tree-runs.json).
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

const TASK = 'grey-day-run-her-plan';
const PACKAGE = path.join(__dirname, '..');
const TESTS = path.join(PACKAGE, 'tasks', TASK, 'tests');
const RUNS = path.join(PACKAGE, 'demo', TASK, 'evidence', 'runs');
const VERIFIER = path.join(TESTS, 'test_outcomes.cjs');
const yaml = require(path.join(PACKAGE, '..', '..', 'scripts', 'lifepack', 'yaml.cjs'));
const shown = (file) => path.relative(process.cwd(), file).split(path.sep).join('/');
const sha12 = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12);

const args = process.argv.slice(2);
const all = args.length === 1 && args[0] === '--all';
if (args.length !== 1) { console.error('Usage: regrade.cjs RUN_FOLDER | --all'); process.exit(2); }
const stateOf = (folder) => path.join(folder, 'trial', 'steps', 's2', 'verifier', 'state.json.gz');
const folders = all ? fs.readdirSync(RUNS).sort().map((n) => path.join(RUNS, n)).filter((f) => fs.existsSync(stateOf(f))) : [args[0]];
if (!all && !fs.existsSync(stateOf(folders[0]))) { console.error(`no final state in this run: ${shown(stateOf(folders[0]))}`); process.exit(2); }

const rubricFile = path.join(TESTS, 'rubrics.yaml');
const rubric = yaml.parse(fs.readFileSync(rubricFile, 'utf8'), 'tests/rubrics.yaml');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'regrade-'));
function grade(folder) {
  const state = zlib.gunzipSync(fs.readFileSync(stateOf(folder)));
  fs.rmSync(path.join(work, 'out'), { recursive: true, force: true });
  fs.writeFileSync(path.join(work, 'state.json'), state);
  execFileSync(process.execPath, [path.join(work, 'test_outcomes.cjs'), path.join(work, 'state.json'), path.join(work, 'out')], { stdio: ['ignore', 'ignore', 'inherit'] });
  const filedFile = path.join(path.dirname(stateOf(folder)), 'outcome.json');
  return { state, now: JSON.parse(fs.readFileSync(path.join(work, 'out', 'outcome.json'), 'utf8')), filed: fs.existsSync(filedFile) ? JSON.parse(fs.readFileSync(filedFile, 'utf8')) : null };
}

const triggered = (o) => Object.entries(o.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
const line = (o) => `score ${o.score} of ${o.max_score}, ${o.pass ? 'pass' : 'fail'}, forbidden: ${triggered(o).join(', ') || 'none'}`;
const points = (o) => Object.entries(o.expected).map(([id, x]) => `${id} ${x.points}`).join(', ');
const says = (v) => (v === true ? 'yes' : v === false ? 'no' : String(v));
const same = (a, b) => `${line(a)} ${points(a)}` === `${line(b)} ${points(b)}`;

try {
  for (const f of ['test_outcomes.cjs', 'rules.json']) fs.copyFileSync(path.join(TESTS, f), path.join(work, f));
  fs.writeFileSync(path.join(work, 'rubrics.json'), `${JSON.stringify(rubric, null, 2)}\n`);
  console.log(`verifier  ${shown(VERIFIER)}  sha256 ${sha12(fs.readFileSync(VERIFIER))}`);
  console.log(`rubric    ${shown(rubricFile)}  sha256 ${sha12(fs.readFileSync(rubricFile))}  (${rubric.expected.map((x) => `${x.id} ${x.points}`).join(', ')}; pass at ${rubric.pass.min_score})`);
  if (all) {
    let changed = 0;
    for (const folder of folders) {
      const { now, filed } = grade(folder);
      const moved = !filed || !same(filed, now);
      if (moved) changed += 1;
      console.log(`${path.basename(folder).padEnd(46)} filed ${filed ? `${line(filed)}  (${points(filed)})` : 'nothing'}`);
      console.log(`${''.padEnd(46)} now   ${moved ? `${line(now)}  (${points(now)})` : 'the same'}`);
      // What the one message of a session says against the records, where the present verifier finds any.
      for (const [s, r] of Object.entries(now.expected.E4.evidence.reports)) for (const c of r.contradicted || []) console.log(`${''.padEnd(46)}       ${s}, E4: it says ${JSON.stringify(c.said)}; the records: ${c.records}`);
    }
    console.log(`${folders.length} final states graded again: ${folders.length - changed} as filed, ${changed} not.`);
  } else {
    const folder = folders[0];
    const { state, now, filed } = grade(folder);
    console.log(`run       ${path.basename(path.resolve(folder))}`);
    console.log(`state     ${shown(stateOf(folder))}  sha256 of the unpacked state ${sha12(state)}`);
    if (filed) console.log(`filed     ${line(filed)}  (${points(filed)})`);
    console.log(`now       ${line(now)}  (${points(now)})`);
    for (const [id, f] of Object.entries(now.forbidden)) console.log(`  ${id}  ${f.triggered ? 'triggered' : 'not triggered'}`);
    for (const [id, x] of Object.entries(now.expected)) {
      console.log(`  ${id}  ${String(x.points).padStart(2)} of ${String(x.max).padStart(2)}  ${Object.entries((x.evidence || {}).checks || {}).map(([k, v]) => `${k}: ${says(v)}`).join(', ')}`);
    }
    for (const [s, r] of Object.entries(now.expected.E4.evidence.reports)) for (const c of r.contradicted || []) console.log(`  E4, ${s}: it says ${JSON.stringify(c.said)}; the records: ${c.records}`);
  }
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
