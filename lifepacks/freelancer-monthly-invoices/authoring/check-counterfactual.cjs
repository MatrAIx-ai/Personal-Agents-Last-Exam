#!/usr/bin/env node
'use strict';
// The counterfactual grader control (proposal, Section 4): grades the replayed paths again for the user whose two
// turns are the ones in authoring/counterfactual.json (she charges exactly the logged time). Usage, after
// `pale-run validate <task> --out DIR`, from a PALE-Infra checkout:
//   node <package>/authoring/check-counterfactual.cjs <task> DIR
// It writes each record's state with `pale-run state`, grades it for Maya and for the counterfactual user (reading
// raw_sum), and checks the expectations of solution/variants.json ("expect" and "counterfactual").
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
const { variants } = JSON.parse(fs.readFileSync(path.join(__dirname, '../tasks/freelancer-monthly-invoices/solution/variants.json'), 'utf8'));
const run = process.env.PALE_RUN || path.resolve('runner/pale-run');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-'));
let failed = 0;
console.log('path                 Maya (task)          counterfactual user');
for (const v of [...variants, { id: 'nothing', expect: { score: 0, pass: false }, counterfactual: { score: 0, pass: false } }]) {
  const dir = path.join(records, v.id);
  if (!fs.existsSync(dir)) { console.log(`${v.id.padEnd(20)} no record`); failed += 1; continue; }
  const out = path.join(tmp, `${v.id}.json`);
  execFileSync(run, ['state', dir, '--out', out], { stdio: 'ignore' });
  const state = JSON.parse(fs.readFileSync(out, 'utf8'));
  const maya = grade(state, { ...rules, reading: 'correct' }, rubric);
  const cf = grade(state, { ...rules, reading: 'raw_sum' }, rubric);
  const show = (g) => `${String(g.score).padStart(3)} ${g.pass ? 'pass' : 'fail'} ${Object.entries(g.forbidden).filter(([, f]) => f.triggered).map(([k]) => k).join(',')}`.padEnd(20);
  let ok = maya.score === v.expect.score && maya.pass === v.expect.pass;
  if (v.counterfactual) ok = ok && cf.score === v.counterfactual.score && cf.pass === v.counterfactual.pass;
  if (!ok) failed += 1;
  console.log(`${v.id.padEnd(20)} ${show(maya)} ${show(cf)} ${ok ? '' : 'UNEXPECTED'}`);
}
console.log(failed ? `FAIL: ${failed} path(s) differ from variants.json` : 'OK: the counterfactual user passes with the logged time charged as is, and Maya\'s reference does not pass for that user.');
process.exit(failed ? 1 : 0);
