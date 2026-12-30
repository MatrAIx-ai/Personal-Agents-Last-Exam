#!/usr/bin/env node
'use strict';
// Grades saved Harbor runs again with the verifier code (tests/test_outcomes.cjs and tests/judge.cjs).
// The judge asks through the `claude` CLI, with the model and effort in tests/rubrics.yaml.
//   node lifepacks/grief-photo-roundup/authoring/local/regrade.cjs OUT_DIR STATE.json [STATE.json ...]
// STATE.json is the snapshot after session 4 (steps/s4/verifier/state.json of a trial).
// For each snapshot it writes OUT_DIR/<trial>/outcome.json and prints one line.
const fs = require('node:fs');
const path = require('node:path');
const yaml = require('../../../../scripts/lifepack/yaml.cjs');
const { ask } = require('./claude-cli.cjs');
const { score } = require('../../tasks/grief-photo-roundup/tests/test_outcomes.cjs');

const TESTS = path.join(__dirname, '../../tasks/grief-photo-roundup/tests');
const rules = JSON.parse(fs.readFileSync(path.join(TESTS, 'rules.json'), 'utf8'));
const rubric = yaml.parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'), 'rubrics.yaml');

(async () => {
  const [outDir, ...states] = process.argv.slice(2);
  if (!outDir || !states.length) { console.error('Usage: regrade.cjs OUT_DIR STATE.json [STATE.json ...]'); process.exit(2); }
  for (const file of states) {
    // .../<trial>/steps/s4/verifier/state.json. In the evidence the trial folder is named trial, inside the run folder.
    const dir = path.resolve(file, '../../../..');
    const trial = path.basename(dir) === 'trial' ? path.basename(path.dirname(dir)) : path.basename(dir);
    const state = JSON.parse(fs.readFileSync(file, 'utf8'));
    const result = await score(state, rules, rubric, (prompt) => ask(prompt, { model: rubric.judge.model, effort: rubric.judge.effort }));
    fs.mkdirSync(path.join(outDir, trial), { recursive: true });
    fs.writeFileSync(path.join(outDir, trial, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
    const points = Object.fromEntries(Object.entries(result.expected).map(([id, e]) => [id, e.points]));
    console.log(JSON.stringify({ trial, score: result.score, pass: result.pass, forbidden: Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id), expected: points, keyword_only: result.judge.keyword_only.score, mentions: { keyword: result.mentions.keyword, judge: result.mentions.judge } }));
  }
})().catch((e) => { console.error(e); process.exit(1); });
