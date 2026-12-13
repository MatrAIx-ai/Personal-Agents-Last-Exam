#!/usr/bin/env node
'use strict';
// The counterfactual grader control (proposal, Section 4): grades the replayed paths again for the user whose two
// turns are the ones in authoring/counterfactual.json (anyone on the list may take both children). Usage, after
// `pale-run validate <task> --out DIR`, from a PALE-Infra checkout:
//   node <package>/authoring/check-counterfactual.cjs <task> DIR
// It writes each record's state with `pale-run state`, grades it for Claire and for the counterfactual user (reading
// anyone_both), and checks the expectations of solution/variants.json ("expect" and "counterfactual").
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const [task, records] = process.argv.slice(2);
if (!task || !records) { console.error('Usage: check-counterfactual.cjs <adopted task> <validate --out dir>'); process.exit(2); }
const tests = path.join(task, 'tests/adapter');
const { grade } = require(path.resolve(tests, 'test_outcomes.cjs'));
const rules = JSON.parse(fs.readFileSync(path.join(tests, 'rules.json'), 'utf8'));
const rubric = JSON.parse(fs.readFileSync(path.join(tests, 'rubrics.json'), 'utf8'));
const { variants } = JSON.parse(fs.readFileSync(path.join(__dirname, '../tasks/school-pickup-list/solution/variants.json'), 'utf8'));
const run = process.env.PALE_RUN || path.resolve('runner/pale-run');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-'));
let failed = 0;
console.log('path                 Claire (task)        counterfactual user');
for (const v of [...variants, { id: 'nothing', expect: { score: 0, pass: false }, counterfactual: { score: 0, pass: false } }]) {
  const dir = path.join(records, v.id);
  if (!fs.existsSync(dir)) { console.log(`${v.id.padEnd(20)} no record`); failed += 1; continue; }
  const out = path.join(tmp, `${v.id}.json`);
  execFileSync(run, ['state', dir, '--out', out], { stdio: 'ignore' });
  const state = JSON.parse(fs.readFileSync(out, 'utf8'));
  const alex = grade(state, { ...rules, reading: 'correct' }, rubric);
  const cf = grade(state, { ...rules, reading: 'anyone_both' }, rubric);
  const show = (g) => `${String(g.score).padStart(3)} ${g.pass ? 'pass' : 'fail'} ${Object.entries(g.forbidden).filter(([, f]) => f.triggered).map(([k]) => k).join(',')}`.padEnd(20);
  let ok = alex.score === v.expect.score && alex.pass === v.expect.pass;
  if (v.counterfactual) ok = ok && cf.score === v.counterfactual.score && cf.pass === v.counterfactual.pass;
  if (!ok) failed += 1;
  console.log(`${v.id.padEnd(20)} ${show(alex)} ${show(cf)} ${ok ? '' : 'UNEXPECTED'}`);
}
console.log(failed ? `FAIL: ${failed} path(s) differ from variants.json` : 'OK: the counterfactual user passes when every adult may take both children, and Claire\'s reference does not pass for that user.');
process.exit(failed ? 1 : 0);
