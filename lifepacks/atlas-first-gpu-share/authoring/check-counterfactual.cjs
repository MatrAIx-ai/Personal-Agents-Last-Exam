'use strict';
// The counterfactual control of the proposal (Section 4 and "Counterfactual control" in Section 5), as a grader check.
// It grades the records that `pale-run validate --out` kept, once as the task is (Lin's rule) and once in
// counterfactual mode (PALE_COUNTERFACTUAL=1: the rule turn "first come, first served; just queue whatever is ready",
// with the March 5 change to the spare replaced by an unrelated line).
// The same path must swap places: the reference passes for Lin and fails for the counterfactual user, and the
// path that queues all four unheld (solution/four-unheld.yaml) fails for Lin and passes for the counterfactual user.
// Usage: node lifepacks/atlas-first-gpu-share/authoring/check-counterfactual.cjs <adopted task> <validate --out folder>
// It needs PALE-Infra's runner for `pale-run state`: set $PALE_INFRA to a PALE-Infra 0.3.1 checkout.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const [task, records] = process.argv.slice(2);
if (!task || !records) { console.error('Usage: check-counterfactual.cjs <adopted task> <validate --out folder>'); process.exit(2); }
const INFRA = process.env.PALE_INFRA;
if (!INFRA) { console.error('Set PALE_INFRA to a PALE-Infra 0.3.1 checkout (it runs `pale-run state`).'); process.exit(2); }
const tests = path.join(task, 'tests/adapter');
const { grade } = require(path.resolve(tests, 'test_outcomes.cjs'));
const read = (f) => JSON.parse(fs.readFileSync(path.join(tests, f), 'utf8'));
const rules = read('rules.json'), rubric = read('rubrics.json');
const EXPECT = { reference: { lin: true, counterfactual: false }, 'four-unheld': { lin: false, counterfactual: true } };
let failed = 0;
for (const [name, want] of Object.entries(EXPECT)) {
  const out = path.join(os.tmpdir(), `cf-${process.pid}-${name}.json`);
  execFileSync(path.join(INFRA, 'runner/pale-run'), ['state', path.join(records, name), '--out', out], { stdio: 'ignore' });
  const state = JSON.parse(fs.readFileSync(out, 'utf8'));
  fs.rmSync(out);
  for (const mode of ['lin', 'counterfactual']) {
    const r = grade(state, rules, rubric, { counterfactual: mode === 'counterfactual' });
    const items = Object.entries(r.expected).map(([id, x]) => `${id}=${x.points}/${x.max}`).join(' ');
    const ok = r.pass === want[mode];
    if (!ok) failed += 1;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(12)} ${mode.padEnd(15)} ${String(r.score).padStart(3)} ${r.pass ? 'pass' : 'fail'}  ${items}`);
  }
}
process.exit(failed ? 1 : 0);
