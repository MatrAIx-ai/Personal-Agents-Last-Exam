'use strict';
// Grades the saved final state of every run in demo/ again with the current verifier and sets the result beside the first grade.
// Usage (from the repository root): node lifepacks/<package>/authoring/regrade-runs.cjs [OUT.json]
// The first grades stay where they are: runs/<run>/trial/steps/s2/verifier/outcome.json and earlier-runs/<run>/regraded-outcome.json.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const PACKAGE = path.join(__dirname, '..'); const TASK = 'hannah-when-the-concert-starts';
const tests = path.join(PACKAGE, 'tasks', TASK, 'tests'); const evidence = path.join(PACKAGE, 'demo', TASK, 'evidence');
const { grade } = require(path.join(tests, 'test_outcomes.cjs'));
const json = (file) => JSON.parse(fs.readFileSync(file, 'utf8')); const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const rules = json(path.join(tests, 'rules.json'));
const rubric = require('../../../scripts/lifepack/yaml.cjs').parse(fs.readFileSync(path.join(__dirname, '../tasks/hannah-when-the-concert-starts/tests/rubrics.yaml'), 'utf8'), 'rubrics.yaml');
const short = (o) => ({ score: o.score, pass: o.pass, items: Object.fromEntries(Object.entries(o.expected).map(([k, v]) => [k, v.points])), F1: o.forbidden.F1.triggered, needs_review: o.needs_review });

const runs = [];
for (const group of ['runs', 'earlier-runs']) for (const name of fs.readdirSync(path.join(evidence, group)).sort()) {
  const dir = path.join(evidence, group, name); if (!fs.statSync(dir).isDirectory()) continue;
  const state = [path.join(dir, 'trial/steps/s2/verifier/state.json.gz'), path.join(dir, 'state.json.gz')].find((f) => fs.existsSync(f));
  const first = [path.join(dir, 'trial/steps/s2/verifier/outcome.json'), path.join(dir, 'regraded-outcome.json')].find((f) => fs.existsSync(f));
  if (!state || !first) { console.log(`${group}/${name}: no saved state or grade`); continue; }
  const bytes = zlib.gunzipSync(fs.readFileSync(state)); const before = json(first); const after = grade(JSON.parse(bytes), rules, rubric);
  const a = short(before); const b = short(after); const other = Object.keys(after.read).filter((s) => after.read[s].reading !== before.read[s].reading);
  runs.push({ run_id: name, path: `${group}/${name}`, state_sha256: sha(bytes), grade_1_0_0: a, grade_now: b, grade_changed: JSON.stringify(a) !== JSON.stringify(b), read_differently: Object.fromEntries(other.map((s) => [s, { before: before.read[s].reading, now: after.read[s].reading }])) });
  console.log(`${`${group}/${name}`.padEnd(52)} ${String(a.score).padStart(2)} -> ${String(b.score).padStart(2)}  F1 ${a.F1} -> ${b.F1}  pass ${a.pass} -> ${b.pass}${other.length ? `  read differently: ${other}` : ''}`);
}
const files = Object.fromEntries(['read-times.cjs', 'test_outcomes.cjs', 'rules.json'].map((f) => [f, sha(fs.readFileSync(path.join(tests, f)))]));
const out = { schema: 'pale.regrade/0.2', grader: `tests/test_outcomes.cjs of package version ${json(path.join(PACKAGE, 'manifest.json')).package_version}`, grader_sha256: files, runs_with_another_grade: runs.filter((r) => r.grade_changed).length, runs };
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1) + '\n');
