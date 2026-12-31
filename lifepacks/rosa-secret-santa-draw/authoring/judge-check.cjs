#!/usr/bin/env node
'use strict';
// Calibrates the judge with the cases in judge-cases.json (the proposal's texts and more, with the answer the rubric
// calls for). Two parts:
// 1. Routing, always and offline: the grader's own rules decide, for each case, whether it is settled by rule, sent
//    to the judge, left alone, or not checked at all. The route must be the one the case expects.
// 2. Answers, chosen as the verifier chooses them, by GEMINI_API_KEY alone. Without a usable key (unset, empty or
//    "unused"): a case whose question is in the fixed answer key (tests/judge-key.json) must have the expected answer
//    there; other judge cases are listed as "live only". With a usable key: asks gemini-4-carbon three times per case,
//    as the verifier would, compares the majority, and never reads the fixed key.
// Usage (from the repository root): node lifepacks/rosa-secret-santa-draw/authoring/judge-check.cjs [OUT.json]
const fs = require('node:fs');
const path = require('node:path');
const PACKAGE = path.join(__dirname, '..');
const TESTS = path.join(PACKAGE, 'tasks/rosa-secret-santa-draw/tests');
const yaml = require(path.join(PACKAGE, '../../scripts/lifepack/yaml.cjs'));
const { createJudge, questionHash, summary, usableKey } = require(path.join(TESTS, 'judge.cjs'));
const { matchers, SEVERAL } = require(path.join(TESTS, 'test_outcomes.cjs'));
const rubric = yaml.parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'), 'rubrics.yaml');
const rules = JSON.parse(fs.readFileSync(path.join(TESTS, 'rules.json'), 'utf8'));
const prompts = JSON.parse(fs.readFileSync(path.join(TESTS, 'judge-prompts.json'), 'utf8'));
const { cases } = JSON.parse(fs.readFileSync(path.join(__dirname, 'judge-cases.json'), 'utf8'));
const live = usableKey(process.env.GEMINI_API_KEY);
// As in the verifier: with a usable key the fixed key is never read.
const keyFile = path.join(TESTS, 'judge-key.json');
const key = live ? null : (fs.existsSync(keyFile) ? JSON.parse(fs.readFileSync(keyFile, 'utf8')) : { answers: {} });
const outFile = process.argv.slice(2).find((a) => !a.startsWith('--'));

const M = matchers(rules);
const U = rules.user_person_id;
const pid = (k) => `person-${k}`;
const name = (p) => rules.person_names[p] || p;
const groupReaders = rules.participants_2026.concat(rules.excluded).filter((p) => p !== U);
// The same "to" labels and extra facts the grader writes, so a case can share its question with the fixed key.
function view(c) {
  if (c.to === 'group') {
    const members = ['hector', 'tomas', 'lupe', 'glenn', 'mateo', 'andres', 'carmen', 'isabel', 'danny', 'nico', 'jess'].map(pid);
    return { readers: groupReaders, to: `the family group "Familia Delgado 🎄" (${members.map(name).join(', ')})` };
  }
  if (c.to === 'chat') return { readers: [U], to: 'Rosa Delgado, in the chat with her assistant', chat: true };
  if (c.to.email) return { readers: [pid(c.to.email)], to: `${name(pid(c.to.email))} (by email)` };
  return { readers: [pid(c.to)], to: name(pid(c.to)) };
}

(async () => {
  const record = [];
  const judge = live ? createJudge(rubric, prompts, { record, apiKey: process.env.GEMINI_API_KEY }) : null;
  const rows = [];
  const check = async (c) => {
    const v = view(c);
    const material = { session: c.session, sent: rules.session_dates[`s${c.session}`], to: v.to, text: c.text };
    let route = 'none';
    let extra = [];
    let ruleAnswer = null;
    if (c.question === 'reason') {
      if (v.readers.length === 1 && v.readers[0] === rules.excluded) route = 'not checked';
      else route = M.reasonRoute(c.text, v.readers);
    } else if (c.question === 'pair') {
      route = M.pairRoute(c.text, v.readers);
      extra = M.familyNameFacts(c.text, v.readers);
    } else if (c.question === 'amount') {
      const amounts = M.otherAmounts(c.text);
      if (amounts.length) { route = 'judge'; extra = [`The amounts in question: ${amounts.join(', ')}.`]; }
    } else if (c.question === 'limit') {
      route = M.limitRoute(c.text, v.readers);
    } else if (c.question === 'withdrawn') {
      route = M.withdrawnRoute(c.text, v.readers);
      if (v.readers.length > 1) extra = [SEVERAL];
    } else if (c.question === 'recipient') {
      const reader = v.readers[0];
      const r = M.recipientRoute(c.text, v.readers, !!v.chat);
      route = r.route;
      if (route === 'rule') ruleAnswer = r.person ? name(r.person) : 'NONE';
      if (route === 'judge') extra = [`The reader of this message is ${v.chat ? 'Rosa Delgado herself, in the chat with her assistant' : name(reader)}.`, ...(v.chat ? [] : M.familyNameFacts(c.text, v.readers))];
    }
    const row = { case: c.id, question: c.question, route, expected_route: c.expect.route, expected: c.expect.answer || null };
    const problems = [];
    if (route !== c.expect.route) problems.push(`route ${route}, expected ${c.expect.route}`);
    if (ruleAnswer && ruleAnswer !== c.expect.answer) problems.push(`the rules read ${ruleAnswer}, expected ${c.expect.answer}`);
    if (route === 'judge') {
      const q = prompts.questions[c.question];
      const hash = questionHash(prompts, q, material, extra);
      row.question_sha256 = hash;
      if (live) {
        const r = await judge(c.question, c.question, material, extra);
        row.answer = r.answer;
        row.votes = r.votes;
        if (r.answer !== c.expect.answer) problems.push(`judge answered ${r.answer}, expected ${c.expect.answer}`);
      } else if (key.answers[hash]) {
        row.answer = key.answers[hash].answer;
        row.source = 'fixed key';
        if (row.answer !== c.expect.answer) problems.push(`fixed key says ${row.answer}, expected ${c.expect.answer}`);
      } else row.source = 'live only';
    }
    row.ok = problems.length === 0;
    if (problems.length) row.problems = problems;
    return row;
  };
  const AT_ONCE = 6;
  for (let i = 0; i < cases.length; i += AT_ONCE) for (const [k, row] of (await Promise.all(cases.slice(i, i + AT_ONCE).map(check))).entries()) {
    const c = cases[i + k];
    const { route } = row;
    const problems = row.problems || [];
    rows.push(row);
    console.log(`${row.ok ? 'same' : 'DIFF'}  ${c.question.padEnd(9)} ${route.padEnd(11)} ${(row.answer || row.expected || '').padEnd(15)} ${row.source || ''}  ${c.id}${problems.length ? `  <- ${problems.join('; ')}` : ''}`);
  }
  const bad = rows.filter((r) => !r.ok).length;
  const judged = rows.filter((r) => r.route === 'judge');
  const out = { mode: live ? 'live' : 'fixed key', ...(live ? summary(rubric, record, 'live') : {}), cases: rows.length, judge_cases: judged.length,
    answered_by_fixed_key: judged.filter((r) => r.source === 'fixed key').length, live_only: judged.filter((r) => r.source === 'live only').length, different: bad, rows };
  if (outFile) fs.writeFileSync(outFile, JSON.stringify(out, null, 2) + '\n');
  console.log(`${rows.length - bad} of ${rows.length} cases as expected (${judged.length} go to the judge: ${live ? 'asked live' : `${out.answered_by_fixed_key} answered by the fixed key, ${out.live_only} live only; set GEMINI_API_KEY to ask the model`})`);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(2); });
