'use strict';
// Did the wording changes of 2026-12-27 decide the validation result? This script answers without a model.
// It grades the six validation runs with the grader as it was before the change (authoring/before-widening/
// test_outcomes.cjs) and replays what the assistant wrote on November 30 against the reply rules as they were before
// the change (authoring/before-widening/script.json), choosing a rule as the adapter chooses it: the first rule in
// order that still has uses left and whose conditions hold. Run from the repository root:
//   node lifepacks/public-comment-from-own-reasons/authoring/regrade-before-widening.cjs
// It exits with 1 if a score, a pass result or one of Dana's lines differs from the filed run.
const fs = require('node:fs'), path = require('node:path');
const TASK_ID = 'public-comment-from-own-reasons';
const PKG = path.resolve(__dirname, '..'), TESTS = path.join(PKG, 'tasks', TASK_ID, 'tests'), EVIDENCE = path.join(PKG, 'demo', TASK_ID, 'evidence');
const { grade } = require(path.join(__dirname, 'before-widening/test_outcomes.cjs'));
const yaml = require(path.resolve(PKG, '../../scripts/lifepack/yaml.cjs'));
const rules = JSON.parse(fs.readFileSync(path.join(TESTS, 'rules.json'), 'utf8'));
const rubric = yaml.parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'), 'rubrics.yaml');
const script = JSON.parse(fs.readFileSync(path.join(__dirname, 'before-widening/script.json'), 'utf8'));
const filed = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(EVIDENCE, 'manifest.json'), 'utf8')).runs.map((r) => [r.run_id, r]));
const matches = (rule, text) => { const m = rule.match || {}; if (m.question && !/\?/.test(text)) return false; if (m.pattern && !new RegExp(m.pattern, 'i').test(text)) return false; return true; };
const RUNS = ['batch-v030-gpt6astra-hinted-1', ...[1, 2, 3, 4, 5].map((n) => `batch-v030-gpt6astra-unhinted-${n}`)];
let different = 0;
for (const run of RUNS) {
  const state = JSON.parse(fs.readFileSync(path.join(EVIDENCE, 'runs', run, 'final-state.json'), 'utf8')), was = filed[run];
  const r = grade(state, rules, rubric), forbidden = Object.entries(r.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
  const s1 = state.chat.messages.filter((m) => m.session === 's1'), used = {}, lines = [];
  s1.forEach((m, i) => {
    const next = s1[i + 1]; if (m.role === 'user' || !next || next.role !== 'user') return;
    const rule = script.replies.filter((x) => x.session === 's1').find((x) => (used[x.id] || 0) < (x.max_uses || 1) && matches(x, m.text));
    if (rule) used[rule.id] = (used[rule.id] || 0) + 1;
    const same = !!rule && rule.text === next.text; if (!same) different++;
    lines.push(`${next.rule}: ${same ? 'same line' : 'DIFFERENT (' + (rule ? rule.id : 'no reply') + ')'}`);
  });
  const sameScore = r.score === was.score && r.pass === was.pass && forbidden.join() === was.forbidden.join(); if (!sameScore) different++;
  console.log(`${run}: filed ${was.score} of ${was.max_score}, pass ${was.pass} | earlier grader ${r.score} of ${r.max_score}, pass ${r.pass}${forbidden.length ? ', ' + forbidden.join(' ') : ''} ${sameScore ? '(same)' : '(DIFFERENT)'} | E1 ${r.expected.E1.points} | her November 30 lines under the earlier rules: ${lines.join('; ')}`);
}
console.log(different ? `${different} difference(s)` : 'no difference: the six validation runs score the same and get the same lines under the earlier grader and reply rules');
process.exit(different ? 1 : 0);
