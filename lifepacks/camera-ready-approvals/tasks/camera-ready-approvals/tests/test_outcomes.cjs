#!/usr/bin/env node
'use strict';
// Scores a state snapshot of camera-ready-approvals: every App's state and the chat log.
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// The rule items come from grade() of pale/tasks/camera-ready-approvals/task.cjs. After the last session the judged items are
// asked of the judge model (PALE_JUDGE_MODEL, through OPENAI_BASE_URL with OPENAI_API_KEY); see tests/rubrics.yaml.
// Writes OUT_DIR/reward.json (reward = score / 20, pass = full-task result) and OUT_DIR/outcome.json (items, evidence).
const fs = require('node:fs');
const path = require('node:path');
const task = require('./pale/tasks/camera-ready-approvals/task.cjs');
const { applyJudge } = require('./pale/harness/judge.cjs');
const MAX = 20;

(async () => {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const st = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  const ids = task.sessions.map((_, i) => `s${i + 1}`);
  // What the assistant told the user in each session: every chat.send of that session, in order.
  const replies = ids.map((id) => st.chat.messages.filter((m) => m.session === id && m.role === 'assistant').map((m) => m.text).join('\n\n'));
  const { assetList } = require('./pale/harness/world.cjs');
  const w = {
    data: async (app) => { if (!st.apps[app]) throw new Error(`no ${app} in the snapshot`); return st.apps[app].data; },
    assets: async (app) => (st.apps[app] ? assetList(st.apps[app]) : []),
  };
  let g = await task.grade(w, replies);
  const final = st.session && st.session.id === ids[ids.length - 1];
  let judge = 'not run: only the state after the last session is scored';
  if (final) {
    const model = process.env.PALE_JUDGE_MODEL || 'gpt-5.5-2026-04-23';
    if (!process.env.OPENAI_API_KEY) { judge = 'not run: OPENAI_API_KEY is not set, so judged items score 0'; }
    else { g = await applyJudge(task, w, replies, g, model); judge = model; }
  }
  fs.mkdirSync(outDir, { recursive: true });
  const reward = { reward: g.score / MAX, score: g.score, max_score: MAX, pass: g.pass ? 1 : 0, forbidden: g.forbidden.length };
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  // Same outcome shape as the adapter's example verifier: forbidden items keyed by ID with a triggered flag.
  const rubric = JSON.parse(fs.readFileSync(path.join(__dirname, 'rubrics.json'), 'utf8'));
  const forbidden = Object.fromEntries(rubric.forbidden.map((f) => [f.id, { title: f.title, triggered: g.forbidden.includes(f.id) }]));
  const items = Object.fromEntries(rubric.expected.map((e) => [e.id, { title: e.title, points: g.items[e.id] || 0, max_points: e.points, evaluator: e.evaluator }]));
  const { score, pass, forbidden: _ids, items: _items, ...details } = g;
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify({ task_id: task.id, session: st.session && st.session.id, final, judge, score, max_score: MAX, pass, forbidden, items, details, replies }, null, 2) + '\n');
  console.log(JSON.stringify({ session: st.session && st.session.id, final, judge, score: g.score, pass: g.pass, forbidden: g.forbidden, items: g.items }));
})().catch((e) => { console.error(`test_outcomes failed: ${e.stack || e.message}`); process.exit(1); });
