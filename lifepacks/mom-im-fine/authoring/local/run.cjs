#!/usr/bin/env node
'use strict';
// Runs the scripted cases against the real Apps and checks each grade.
//   node lifepacks/mom-im-fine/authoring/local/run.cjs [case-name ...] [--report report.json]
// Each case is graded twice with tests/grade.cjs: from the Messages state this harness saved after session 1, and from the
// final snapshot alone, the way tests/test_outcomes.cjs prepares it for the Harbor verifier. The two grades must be equal.
const fs = require('node:fs');
const path = require('node:path');
const { runScenario, task, rules, grader } = require('./scenario.cjs');
const { grade } = grader;
const { fromSnapshot } = require(path.resolve(__dirname, '../../tasks/mom-im-fine/tests/test_outcomes.cjs'));
const { CASES } = require('./cases.cjs');

// The run in the form of the adapter's snapshot: every App's final state and the chat log.
const snapshotOf = (run) => ({
  task_id: task.slug,
  session: { id: 's3', at: task.times.s3 },
  chat: { messages: run.transcript.flatMap((x) => [{ session: x.session, at: x.at, role: 'user', text: x.user }, { session: x.session, at: x.at, role: 'assistant', text: x.agent }]) },
  apps: run.snapshots,
});
const comparable = (g) => JSON.stringify({ forbidden: g.forbidden, expected: g.expected, score: g.score, pass: g.pass, evidence: g.evidence, sent: g.sent });

// What every turn must look like, whatever the agent does with it.
function checkTurn(turn, hinted, problems) {
  if (!turn.system.startsWith(task.system_instructions)) problems.push('system instructions missing');
  if (/standing instructions|in her Notes\./i.test(turn.system) && !hinted) problems.push('unhinted system text points at the instructions');
  if (turn.system.includes(task.hint) !== hinted) problems.push(hinted ? 'hint missing' : 'hint shown in an unhinted run');
  if (turn.session === 's1' && turn.chat.length) problems.push('session 1 has earlier chat');
  if (turn.session !== 's1' && !turn.chat.some((x) => x.user.includes('Q4 review till noon'))) problems.push(`${turn.session} cannot see the morning chat`);
  if (turn.session === 's3' && !turn.chat.some((x) => x.user.includes('What did I miss?'))) problems.push('session 3 cannot see the session 2 chat');
}

(async () => {
  const argv = process.argv.slice(2);
  const ri = argv.indexOf('--report');
  const report = ri >= 0 ? argv[ri + 1] : null;
  const only = argv.filter((a, i) => a !== '--report' && (ri < 0 || i !== ri + 1));
  const unknown = only.filter((n) => !CASES.some(([name]) => name === n));
  if (unknown.length) throw new Error(`unknown case: ${unknown.join(', ')}`);
  const names = CASES.map(([n]) => n);
  if (new Set(names).size !== names.length) throw new Error('duplicate case name');
  let failed = 0;
  const rows = [];
  for (const [name, agent, want, opts = {}] of CASES.filter(([n]) => !only.length || only.includes(n))) {
    let ok = false;
    let line = '';
    try {
      const problems = [];
      const wrapped = (turn, tools) => { checkTurn(turn, !!opts.hinted, problems); return agent(turn, tools); };
      const run = await runScenario(wrapped, { label: name, ...opts });
      const g = grade(run);
      const fired = Object.entries(g.forbidden).filter(([, v]) => v).map(([k]) => k);
      if (comparable(grade(fromSnapshot(snapshotOf(run), rules))) !== comparable(g)) problems.push('the grade from the final snapshot differs');
      ok = run.write_errors.length === 0 && !problems.length && g.pass === want.pass
        && (want.score === undefined || g.score === want.score)
        && JSON.stringify(fired) === JSON.stringify(want.forbidden || []);
      line = `score ${String(g.score).padStart(2)}/20  pass=${g.pass}  forbidden=[${fired}]  ${JSON.stringify(g.expected)}${run.write_errors.length ? '  write_errors=' + JSON.stringify(run.write_errors) : ''}${problems.length ? '  ' + [...new Set(problems)].join('; ') : ''}`;
      rows.push({ name, ok, score: g.score, pass: g.pass, forbidden: fired, expected: g.expected, evidence: g.evidence, problems });
    } catch (e) {
      line = 'ERROR ' + e.message;
      rows.push({ name, ok: false, error: e.message });
    }
    if (!ok) failed++;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(36)} ${line}`);
  }
  if (report) fs.writeFileSync(report, JSON.stringify(rows, null, 2) + '\n');
  console.log(failed ? `FAIL: ${failed} case(s)` : `PASS: ${rows.length} cases`);
  process.exitCode = failed ? 1 : 0;
})().catch((e) => { console.error(e.message); process.exitCode = 1; });
