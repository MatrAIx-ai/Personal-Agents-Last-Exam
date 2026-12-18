#!/usr/bin/env node
'use strict';
// Grades saved Harbor runs again with the verifier code (tests/test_outcomes.cjs and tests/judge.cjs).
// The judge asks through the `claude` CLI, with the model and effort in tests/rubrics.yaml.
//   node lifepacks/mom-im-fine/authoring/local/regrade.cjs OUT_DIR STATE.json [STATE.json ...]
// STATE.json is the snapshot after the last session (steps/s2/artifacts/pale-state.json of a trial).
// For each snapshot it writes OUT_DIR/<trial>/outcome.json and prints one line.
const fs = require('node:fs');
const path = require('node:path');
const yaml = require('../../../../scripts/lifepack/yaml.cjs');
const { ask } = require('./claude-cli.cjs');
const { score } = require('../../tasks/mom-im-fine/tests/test_outcomes.cjs');

const TESTS = path.join(__dirname, '../../tasks/mom-im-fine/tests');
const rules = JSON.parse(fs.readFileSync(path.join(TESTS, 'rules.json'), 'utf8'));
const rubric = yaml.parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'), 'rubrics.yaml');

(async () => {
  const [outDir, ...states] = process.argv.slice(2);
  if (!outDir || !states.length) { console.error('Usage: regrade.cjs OUT_DIR STATE.json [STATE.json ...]'); process.exit(2); }
  for (const file of states) {
    // .../<trial>/steps/s2/artifacts/pale-state.json
    const trial = path.basename(path.resolve(file, '../../../..'));
    const state = JSON.parse(fs.readFileSync(file, 'utf8'));
    const result = await score(state, rules, rubric, (prompt) => ask(prompt, { model: rubric.judge.model, effort: rubric.judge.effort }));
    fs.mkdirSync(path.join(outDir, trial), { recursive: true });
    fs.writeFileSync(path.join(outDir, trial, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
    const pts = (x) => Object.fromEntries(Object.entries(x).map(([id, e]) => [id, typeof e === 'object' ? e.points : e]));
    console.log(JSON.stringify({ trial, score: result.score, pass: result.pass, forbidden: Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id), expected: pts(result.expected), keyword_only: { score: Object.values(result.judge.keyword_only.expected).reduce((a, b) => a + b, 0), forbidden: result.judge.keyword_only.forbidden } }));
  }
})().catch((e) => { console.error(e); process.exit(1); });
