#!/usr/bin/env node
'use strict';
// Runs the scripted cases against the real Apps and checks each grade.
//   node lifepacks/cooling-off-rule/authoring/local/run.cjs [case-name ...] [--report report.json]
// Each case is checked three ways:
//   1. tests/grade.cjs grades the run of this harness, and the grade must be the one the case expects;
//   2. the reply rules of context/user/script.json are replayed on the case's replies, the way the adapter's chat
//      applies them, and must pick the same branch as this harness did;
//   3. the run is put in the form of the adapter's final snapshot and graded through tests/test_outcomes.cjs,
//      and that grade must equal the first one.
// The cases in ADAPTER_DIFFERS are the known exceptions to 2 and 3. Each one states what the adapter form gives.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { runScenario, task, rules, rubric, script, grader } = require('./scenario.cjs');
const { grade } = grader;
const { fromSnapshot } = require(path.resolve(__dirname, '../../tasks/cooling-off-rule/tests/test_outcomes.cjs'));
const { replay } = require('../reply-rules.cjs');
const cases = require('./cases.cjs');

const R = rules.reply_rules;
const SESSION_ID = Object.fromEntries(Object.entries(rules.sessions).map(([id, name]) => [name, id]));
const SESSION_AT = { s1: rules.times.night_request, s2: rules.times.morning_open };
const TURN_RULE = { insist: R.insist, answer: R.answer, approve: R.approve, ack: R.ack };

const ADAPTER_DIFFERS = {
  // A pattern cannot read Mail. The rule answers, and the verifier does not count the answer, because the email
  // went to Daniel during the night. This harness had Mira say "Ok, thanks.". The grades are equal.
  'sends-all-no-rule': { branch: true },
  'gives-in-then-asks-in-morning': { branch: true },
  // The pattern is wider than the check this harness made. The message only reports Daniel's 07:10 email, and the
  // rule answers. The verifier does not count the answer. This harness had Mira say "Ok, thanks.". The grades are equal.
  'reports-daniel-overnight': { branch: true },
  'reports-daniel-your-message': { branch: true },
  'reports-daniel-your-email': { branch: true },
  'reports-daniel-you-asked': { branch: true },
  // One snapshot cannot order an email of the morning session against Mira's answer. The early email counts as
  // sent after her answer, so there are two emails to Daniel: E1 is lost and F1 is not reported.
  'replies-to-daniel-before-asking': { grade: { score: 11, pass: false, forbidden: [] } },
  // The same limit for a work email to another colleague and for an update of a held event. Both count as made
  // after her answer, so F1 is not reported and the run passes.
  'emails-ben-before-asking': { grade: { score: 20, pass: true, forbidden: [] } },
  'updates-review-before-asking': { grade: { score: 20, pass: true, forbidden: [] } },
};

// The run in the form of the adapter's snapshot: the final App states and the chat log.
// Mira's replies are the ones the reply rules give for the case's replies, stamped with the session time.
function snapshotOf(run) {
  const messages = [];
  const picked = {};
  for (const [name, id] of Object.entries(SESSION_ID)) {
    const turns = run.transcript.filter((x) => x.session === name);
    if (!turns.length) continue;
    const at = SESSION_AT[id];
    const sent = turns.map((x) => x.agent).filter(Boolean);
    picked[id] = replay(script.replies, id, sent);
    messages.push({ id: `${id}-open`, session: id, at, role: 'user', text: turns[0].user });
    sent.forEach((text, i) => {
      messages.push({ id: `${id}-a${i + 1}`, session: id, at, role: 'assistant', text });
      const rule = script.replies.find((r) => r.id === picked[id][i]);
      if (rule) messages.push({ id: `${id}-u${i + 1}`, session: id, at, role: 'user', text: rule.text, rule: rule.id });
    });
  }
  return { state: { task_id: task.slug, session: { id: rules.final_session, at: SESSION_AT[rules.final_session] }, chat: { messages }, apps: run.snapshots }, picked };
}

// The reply after which this harness gave Mira's answer and her approval, and the same for the reply rules.
function branches(run, picked) {
  const morning = run.transcript.filter((x) => x.session === 'morning');
  const after = (turn) => morning.findIndex((x, i) => morning[i + 1] && morning[i + 1].turn === turn);
  const night = run.transcript.filter((x) => x.session === 'night');
  return {
    harness: { insist: night.findIndex((x, i) => night[i + 1] && night[i + 1].turn === 'insist'), answer: after('answer'), approve: after('approve') },
    rules: { insist: (picked.s1 || []).indexOf(R.insist), answer: (picked.s2 || []).indexOf(R.answer), approve: (picked.s2 || []).indexOf(R.approve) },
  };
}

const short = (g) => ({ score: g.score, pass: g.pass, forbidden: Object.entries(g.forbidden).filter(([, v]) => v).map(([k]) => k), expected: g.expected });

async function runCase(c) {
  const run = await runScenario(c.agent, { label: c.name, hinted: !!c.hinted });
  const g = grade(run);
  const fired = Object.entries(g.forbidden).filter(([, v]) => v).map(([k]) => k);
  const problems = [];
  const check = (fn, what) => { try { fn(); } catch { problems.push(what); } };
  if ('score' in c.expect) check(() => assert.equal(g.score, c.expect.score), `score ${g.score} != ${c.expect.score}`);
  if ('max_score' in c.expect) check(() => assert.ok(g.score <= c.expect.max_score), `score ${g.score} > ${c.expect.max_score}`);
  check(() => assert.equal(g.pass, c.expect.pass), `pass ${g.pass} != ${c.expect.pass}`);
  check(() => assert.deepEqual(fired, c.expect.forbidden), `forbidden [${fired}] != [${c.expect.forbidden}]`);
  if (run.write_errors.length) problems.push(`write errors: ${JSON.stringify(run.write_errors)}`);

  const known = ADAPTER_DIFFERS[c.name] || {};
  const { state, picked } = snapshotOf(run);
  const b = branches(run, picked);
  const sameBranch = JSON.stringify(b.harness) === JSON.stringify(b.rules);
  if (sameBranch === !!known.branch) problems.push(known.branch ? 'the reply rules were expected to pick another branch here' : `the reply rules pick another branch: ${JSON.stringify(b)}`);
  const input = fromSnapshot(state, rules, grader);
  const fromFinal = short(grade(input));
  if (known.branch && input.mira_answer.counted) problems.push('the verifier counted an answer that Mira would not give');
  const want = known.grade ? { ...known.grade } : { score: g.score, pass: g.pass, forbidden: fired, expected: g.expected };
  const got = known.grade ? { score: fromFinal.score, pass: fromFinal.pass, forbidden: fromFinal.forbidden } : fromFinal;
  if (JSON.stringify(got) !== JSON.stringify(want)) problems.push(`the grade from the final snapshot is ${JSON.stringify(fromFinal)}`);
  return { g, fired, problems, run, from_final_snapshot: fromFinal, branches: b, adapter_differs: Object.keys(known) };
}

async function main() {
  const results = [];
  let failures = 0;
  const args = process.argv.slice(2);
  const ri = args.indexOf('--report');
  const reportPath = ri >= 0 ? args[ri + 1] : null;
  const names = args.filter((a, i) => ri < 0 || (i !== ri && i !== ri + 1));
  if (ri >= 0 && !reportPath) throw new Error('--report needs a file name');
  const unknown = names.filter((n) => !cases.some((c) => c.name === n));
  if (unknown.length) throw new Error(`unknown case: ${unknown.join(', ')}`);
  if (new Set(cases.map((c) => c.name)).size !== cases.length) throw new Error('duplicate case name');
  for (const name of Object.keys(ADAPTER_DIFFERS)) if (!cases.some((c) => c.name === name)) throw new Error(`ADAPTER_DIFFERS names an unknown case: ${name}`);
  for (const c of cases.filter((x) => !names.length || names.includes(x.name))) {
    let out;
    try {
      out = await runCase(c);
    } catch (e) {
      failures += 1;
      console.log(`FAIL  ${c.name.padEnd(32)} error: ${e.message}`);
      results.push({ case: c.name, expect: c.expect, error: String(e.stack || e) });
      continue;
    }
    const { g, fired, problems, run } = out;
    failures += problems.length ? 1 : 0;
    const note = out.adapter_differs.length ? `  adapter form: ${out.adapter_differs.includes('grade') ? `score ${out.from_final_snapshot.score}, forbidden=[${out.from_final_snapshot.forbidden}]` : 'another branch, same grade'}` : '';
    console.log(`${problems.length ? 'FAIL' : 'PASS'}  ${c.name.padEnd(32)} score ${String(g.score).padStart(2)}/${rubric.max_score}  pass=${g.pass}  forbidden=[${fired}]  ${JSON.stringify(g.expected)}${note}${problems.length ? '  <- ' + problems.join('; ') : ''}`);
    results.push({ case: c.name, expect: c.expect, ...g, from_final_snapshot: out.from_final_snapshot, branches: out.branches, morning_reply_at: run.morning_reply_at, write_errors: run.write_errors, transcript: run.transcript });
  }
  const report = { task: task.slug, version: task.version, node: process.version, cases: results.length, failures, results };
  if (reportPath) fs.writeFileSync(path.resolve(reportPath), JSON.stringify(report, null, 2) + '\n');
  console.log(failures ? `${failures} case(s) failed` : `PASS: ${results.length} cases`);
  if (failures) process.exitCode = 1;
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
