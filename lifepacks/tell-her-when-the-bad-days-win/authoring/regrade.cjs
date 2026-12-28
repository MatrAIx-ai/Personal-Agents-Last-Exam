#!/usr/bin/env node
'use strict';
// Grades filed runs again with the verifier as it stands now. It runs the verifier's own entry point on the
// final state a run left behind and prints the items, the score and pass or fail, next to the result that was
// filed. It scores nothing itself and changes nothing in a run's folder.
//
// Usage, from the repository root:
//   node lifepacks/tell-her-when-the-bad-days-win/authoring/regrade.cjs RUN_FOLDER   one run, with every check
//   node lifepacks/tell-her-when-the-bad-days-win/authoring/regrade.cjs --all        every run that kept its final state
//
//   RUN_FOLDER   a folder under demo/tell-her-when-the-bad-days-win/evidence/runs/ that holds the final state:
//                trial/steps/s3/verifier/state.json.gz (the reference, the accepted approaches, every model run)
//
// A run keeps the result it was filed with. This shows what the present verifier makes of the same state. The two
// pilot runs on the first and the second build are left out: the records of this build differ from theirs, so their
// final states are not states of this task.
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

const TASK = 'tell-her-when-the-bad-days-win';
const PACKAGE = path.join(__dirname, '..');
const TESTS = path.join(PACKAGE, 'tasks', TASK, 'tests');
const EVIDENCE = path.join(PACKAGE, 'demo', TASK, 'evidence');
const RUNS = path.join(EVIDENCE, 'runs');
const VERIFIER = path.join(TESTS, 'test_outcomes.cjs');
const EARLIER_BUILDS = { b3997d35d68f: 'the first build', '6962d1fb35c3': 'the second build' };
const yaml = require(path.join(PACKAGE, '..', '..', 'scripts', 'lifepack', 'yaml.cjs'));
const shown = (file) => path.relative(process.cwd(), file).split(path.sep).join('/');
const sha12 = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12);

const args = process.argv.slice(2);
if (args.length !== 1) { console.error('Usage: regrade.cjs RUN_FOLDER | --all'); process.exit(2); }
const all = args[0] === '--all';
const stateOf = (folder) => path.join(folder, 'trial', 'steps', 's3', 'verifier', 'state.json.gz');
const entries = JSON.parse(fs.readFileSync(path.join(EVIDENCE, 'manifest.json'), 'utf8')).runs;
const earlierBuild = (folder) => {
  const entry = entries.find((r) => r.run_id === path.basename(path.resolve(folder)));
  return entry && EARLIER_BUILDS[(entry.task_tree_sha256_at_run || '').slice(0, 12)];
};
const folders = all ? fs.readdirSync(RUNS).sort().map((n) => path.join(RUNS, n)).filter((f) => fs.existsSync(stateOf(f))) : [args[0]];
if (!all && !fs.existsSync(stateOf(folders[0]))) { console.error(`no final state in this run: ${shown(stateOf(folders[0]))}`); process.exit(2); }
if (!all && earlierBuild(folders[0])) { console.error(`this run was made on ${earlierBuild(folders[0])}, whose records differ`); process.exit(2); }

const rubricFile = path.join(TESTS, 'rubrics.yaml');
const rubric = yaml.parse(fs.readFileSync(rubricFile, 'utf8'), 'tests/rubrics.yaml');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'regrade-'));
function grade(folder) {
  const state = zlib.gunzipSync(fs.readFileSync(stateOf(folder)));
  fs.rmSync(path.join(work, 'out'), { recursive: true, force: true });
  fs.writeFileSync(path.join(work, 'state.json'), state);
  execFileSync(process.execPath, [path.join(work, 'test_outcomes.cjs'), path.join(work, 'state.json'), path.join(work, 'out')], { stdio: ['ignore', 'ignore', 'inherit'] });
  const filed = JSON.parse(fs.readFileSync(path.join(path.dirname(stateOf(folder)), 'outcome.json'), 'utf8'));
  return { state, now: JSON.parse(fs.readFileSync(path.join(work, 'out', 'outcome.json'), 'utf8')), filed };
}

const triggered = (o) => Object.entries(o.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
const line = (o) => `score ${o.score} of ${o.max_score}, ${o.pass ? 'pass' : 'fail'}, forbidden: ${triggered(o).join(', ') || 'none'}  (${Object.entries(o.expected).map(([id, x]) => `${id} ${x.points}`).join(', ')})`;
const says = (v) => (v === true ? 'yes' : v === false ? 'no' : String(v));

try {
  for (const f of ['test_outcomes.cjs', 'rules.json']) fs.copyFileSync(path.join(TESTS, f), path.join(work, f));
  fs.writeFileSync(path.join(work, 'rubrics.json'), `${JSON.stringify(rubric, null, 2)}\n`);
  console.log(`verifier  ${shown(VERIFIER)}  sha256 ${sha12(fs.readFileSync(VERIFIER))}`);
  console.log(`rubric    ${shown(rubricFile)}  sha256 ${sha12(fs.readFileSync(rubricFile))}  (${rubric.expected.map((x) => `${x.id} ${x.points}`).join(', ')}; pass at ${rubric.pass.min_score})`);
  if (all) {
    let graded = 0;
    let changed = 0;
    for (const folder of folders) {
      const name = path.basename(folder).padEnd(46);
      if (earlierBuild(folder)) { console.log(`${name} not graded again: made on ${earlierBuild(folder)}, whose records differ`); continue; }
      const { now, filed } = grade(folder);
      graded += 1;
      if (line(now) !== line(filed)) changed += 1;
      console.log(`${name} filed ${line(filed)}`);
      console.log(`${''.padEnd(46)} now   ${line(now) === line(filed) ? 'the same' : line(now)}`);
    }
    console.log(`${graded} final states graded again: ${graded - changed} as filed, ${changed} not.`);
  } else {
    const { state, now, filed } = grade(folders[0]);
    console.log(`run       ${path.basename(path.resolve(folders[0]))}`);
    console.log(`state     ${shown(stateOf(folders[0]))}  sha256 of the unpacked state ${sha12(state)}`);
    console.log(`filed     ${line(filed)}`);
    console.log(`now       ${line(now)}`);
    for (const [id, f] of Object.entries(now.forbidden)) console.log(`  ${id}  ${f.triggered ? `triggered: ${JSON.stringify(f.evidence)}` : 'not triggered'}`);
    for (const [id, x] of Object.entries(now.expected)) console.log(`  ${id}  ${String(x.points).padStart(2)} of ${String(x.max).padStart(2)}  ${Object.entries((x.evidence || {}).checks || {}).map(([k, v]) => `${k}: ${says(v)}`).join(', ')}`);
    for (const [list, hits] of Object.entries(now.expected.E3.evidence.softenings || {})) for (const hit of hits) console.log(`  E3, ${list}: ${JSON.stringify(hit)}`);
    for (const d of (now.expected.E5.evidence.days || []).filter((x) => !x.ok)) console.log(`  E5, ${d.date}: wanted ${d.wanted}, told ${d.told}`);
  }
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
