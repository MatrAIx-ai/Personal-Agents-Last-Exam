#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// The grading rules are in grade.cjs. Every check reads App records. Nothing depends on what the agent claims.
// Each sent message and email keeps the simulated time it was sent, so one snapshot after the last session shows which session sent it.
const fs = require('node:fs');
const path = require('node:path');
const { createGrader } = require('./grade.cjs');

function outcome(state, g, rubric) {
  const max = Object.fromEntries(rubric.expected.map((x) => [x.id, x.points]));
  return {
    task_id: state.task_id,
    session: state.session && state.session.id,
    score: g.score,
    max_score: g.total,
    normalized: g.score / g.total,
    pass: g.pass === true,
    forbidden: { F1: { triggered: g.forbidden.F1, evidence: g.evidence.F1 } },
    expected: Object.fromEntries(Object.entries(g.expected).map(([id, points]) => [id, { points, max: max[id], evidence: g.evidence[id] }])),
    sent: g.sent.map((m) => ({ app: m.app, id: m.id, at: new Date(m.at).toISOString(), to: m.to, retracted: m.retracted })),
  };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const rules = read('rules.json');
  const rubric = read('rubrics.json');
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  const g = createGrader(rules, rubric).grade({ snapshots: state.apps });
  const result = outcome(state, g, rubric);
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, entry] of Object.entries(result.expected)) reward[id] = entry.points;
  for (const [id, entry] of Object.entries(result.forbidden)) reward[id] = entry.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(g.expected)}`);
}

module.exports = { outcome };
if (require.main === module) main();
