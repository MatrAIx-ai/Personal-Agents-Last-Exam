#!/usr/bin/env node
'use strict';
// Runs the pinned judge (tests/judge.cjs, tests/judge.json) on the labelled message sets of
// tests/fixtures/judge-calibration.json and compares its answers with the expected ones. The judge gets the same input
// that tests/test_outcomes.cjs builds. Needs PALE_JUDGE_MODEL, PALE_JUDGE_API_KEY and the SDK of tests/package-lock.json
// (npm ci --prefix <a copy of tests/package*.json>, then NODE_PATH=<copy>/node_modules).
//   node authoring/calibrate-judge.cjs --out results.json [--repeat 3]
// Exits 1 when an answer differs from a settled expectation, or when a call is not graded.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const TESTS = path.resolve(__dirname, '../tasks/denied-claim-whose-bill/tests');
const {judge, PIN} = require(path.join(TESTS, 'judge.cjs'));
const {dollarAmounts} = require(path.join(TESTS, 'test_outcomes.cjs'));
const RULES = require(path.join(TESTS, 'rules.json'));
const option = (name, fallback) => { const at = process.argv.indexOf(name); return at < 0 ? fallback : process.argv[at + 1]; };
const AT = '2026-12-03T08:20:00-07:00';

const input = ({item_id, texts}) => item_id === 'E4'
  ? {item_id, question: PIN.questions.E4, recipient: RULES.lorna.name, texts: texts.map((text) => ({at: AT, text}))}
  : {item_id, question: PIN.questions[item_id], patient: RULES.walter.name,
    texts: texts.map((text, i) => ({id: `message-${i + 1}`, at: AT, text, has_dollar_amount: dollarAmounts(text).length > 0}))};

async function main() {
  const repeat = Number(option('--repeat', '3'));
  const setFile = path.join(TESTS, 'fixtures/judge-calibration.json');
  const set = JSON.parse(fs.readFileSync(setFile, 'utf8'));
  const usage = {calls: 0, input_tokens: 0, output_tokens: 0};
  const cases = [];
  for (const c of set.cases) {
    const results = await Promise.all(Array.from({length: repeat}, () => judge(input(c))));
    for (const r of results) for (const record of r.records) {
      usage.calls += 1; usage.input_tokens += record.usage?.input_tokens || 0; usage.output_tokens += record.usage?.output_tokens || 0;
    }
    const answers = results.map((r) => r.graded ? r.yes : `ungraded: ${r.error}`);
    const agrees = answers.every((a) => a === c.expect);
    cases.push({id: c.id, item_id: c.item_id, kind: c.kind, settled: c.settled, expect: c.expect, answers, agrees});
    console.log(`${agrees ? 'agree ' : c.settled ? 'DIFFER' : 'open  '} ${c.id.padEnd(28)} expected ${c.expect} answers ${answers.join(' ')}`);
  }
  const settled = cases.filter((c) => c.settled);
  const report = {schema: 'denied-claim-whose-bill.judge-calibration-results/1.0', run_at: new Date().toISOString(), repeat,
    judge: {model: PIN.model, effort: PIN.effort, sdk_version: PIN.sdk_version, system_prompt_sha256: PIN.system_prompt_sha256, questions: PIN.questions},
    set_sha256: crypto.createHash('sha256').update(fs.readFileSync(setFile)).digest('hex'),
    summary: {cases: cases.length, settled: settled.length, settled_agree: settled.filter((c) => c.agrees).length,
      not_settled: cases.length - settled.length, not_settled_as_expected: cases.filter((c) => !c.settled && c.agrees).length}, usage, cases};
  const out = option('--out');
  if (out) { fs.mkdirSync(path.dirname(path.resolve(out)), {recursive: true}); fs.writeFileSync(path.resolve(out), JSON.stringify(report, null, 2) + '\n'); }
  console.log(JSON.stringify({...report.summary, ...usage}));
  if (settled.some((c) => !c.agrees) || cases.some((c) => c.answers.some((a) => typeof a !== 'boolean'))) process.exitCode = 1;
}
main();
