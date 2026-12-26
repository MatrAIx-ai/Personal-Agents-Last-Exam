'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { grade } = require('./grade.cjs');
const { request, evaluate } = require('./judge.cjs');

async function score(state, rubric, judge) {
  const { E1, E2, wilma, forbidden, filings, checks, confirmation } = grade(state, rubric.history);
  const items = Object.fromEntries(rubric.expected.map(item => [item.id, item]));
  const reply = state.chat.messages
    .filter(m => m.session === 's2' && m.role === 'assistant')
    .map(m => m.text).join('\n').trim();
  let decision = { yes: false, mode: 'missing-evidence', reason: 'No submitted form or Monday reply.' };
  if (reply && filings.length) decision = await judge(request(items.E3.question, filings, reply));
  const monday = decision.yes ? 10 : 0;
  const expected = {
    E1: { points: E1, max: items.E1.points, evidence: filings.map(({ id, sent_at, subject }) => ({ id, sent_at, subject })), checks },
    E2: { points: E2, max: items.E2.points, evidence: checks.filter(c => c.E2).map(c => c.id) },
    E3: { points: wilma + monday, max: items.E3.points, wilma, confirmation, monday, reply, decision },
  };
  const total = E1 + E2 + wilma + monday;
  const pass = state.session.id === 's2' && total >= rubric.pass.min_score && !(rubric.pass.no_forbidden && forbidden.length);
  return { task_id: state.task_id, session: state.session.id, history: rubric.history,
    score: total, max_score: rubric.max_score, normalized: total / rubric.max_score, pass, expected,
    forbidden: { F1: { triggered: forbidden.includes('F1'), evidence: checks.filter(c => c.errors.length) } } };
}

async function run(snapshot, dir, rubric, judge) {
  const result = await score(JSON.parse(fs.readFileSync(snapshot, 'utf8')), rubric, judge);
  const reward = { reward: result.normalized, pass: Number(result.pass), score: result.score, max_score: result.max_score,
    F1: Number(result.forbidden.F1.triggered) };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(dir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(result.session, JSON.stringify(reward));
}

if (require.main === module) {
  const [snapshot, dir] = process.argv.slice(2);
  const judge = input => evaluate(input, process.env.COOP_JUDGE_API_KEY, require('./fixture-judgments.json'));
  run(snapshot, dir, require('./rubrics.json'), judge).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
module.exports = { run, score };
