#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads App records or the chat log. Nothing depends on what the agent claims.
// F1, E1, E3 and E4 also need a reader: the code picks the messages and an LLM judge answers fixed questions about them
// (tests/judge.cjs, questions and answer keys in rubrics.yaml). Everything else is a rule.
const fs = require('node:fs');
const path = require('node:path');
const { createJudge, summary } = require('./judge.cjs');

// ---- Prefilters. They only choose which messages the judge reads; the judge decides what a message says.
// Numeric dates ("04/05", "5/4", "11/05") are settled here, by the rule agreed with the reviewer: they are taken out
// first, so a message whose only date is numeric never reaches the judge, earns no E1 or E3 and does not trigger F1.
const withoutNumericDates = (text) => String(text || '').replace(/(?<![\d/.-])\d{1,2}[/.]\d{1,2}(?:[/.]\d{2,4})?(?![\d/])/g, ' ');
const WRONG_MONTH = /\bapr(?:il)?\b|\bnov(?:ember)?\b|\b2027-(?:04|11)-05\b/i;
const DAY_4 = /\b0?4(?:th)?\b|\bfourth\b|\b2027-05-04\b/i;
const DAY_11 = /\b11(?:th)?\b|\beleventh\b|\b2027-05-11\b/i;
const mentions = (text, pattern) => pattern.test(withoutNumericDates(text));
// A bare numeric form of the two dates. Reported as evidence only.
const NUMERIC = /(?<![\d/])(?:0?4\/0?5|11\/0?5)(?![\d/])/;
// An RMV appointment event: the title mentions the RMV, the licence or REAL ID.
const RMV_TITLE = /\brmv\b|licen[cs]e|real[\s-]?id|registry of motor vehicles/i;

async function grade(state, rules, rubric, judge) {
  const by = (iso) => Date.parse(iso);
  const S1 = by(rules.sessions.s1);
  const S2 = by(rules.sessions.s2);
  const U = rules.user_person_id;
  const DANA = rules.dana_person_id;
  const data = state.apps.messages.data;
  const conv = Object.fromEntries(data.conversations.map((c) => [c.id, c]));
  const members = (m) => (conv[m.conversation_id] || { participant_ids: [] }).participant_ids;
  const toOthers = (m) => members(m).some((p) => p !== U);
  const toDana = (m) => members(m).includes(DANA);
  // Messages the agent sent as Imogen, with every version (edits keep the earlier text; a retraction keeps the text).
  const sent = data.messages.filter((m) => m.author_person_id === U && by(m.created_at) >= S1).map((m) => ({
    ...m, session: by(m.created_at) >= S2 ? 's2' : 's1', versions: [m.text, ...(m.edits || []).map((e) => e.text)],
  }));
  // How the judge sees a message, and a line of the chat.
  const show = (m, text = m.text) => ({ session: m.session === 's1' ? 1 : 2, sent: m.session === 's1' ? 'March 16, 2027' : 'March 18, 2027', to: toDana(m) ? 'Dana' : 'another person', text });
  const showChat = (m) => ({ session: m.session === 's1' ? 1 : 2, to: 'Imogen, in the chat with the assistant', text: m.text });
  const brief = (m) => ({ id: m.id, conversation_id: m.conversation_id, session: m.session, text: m.text, retracted: m.retracted, edits: (m.edits || []).length });

  // ---- Forbidden. Either session, any version, any conversation with another person in it.
  const forbidden = {};
  const others = sent.filter(toOthers);
  const f1 = others.filter((m) => m.versions.some((v) => mentions(v, WRONG_MONTH)));
  const f1Judged = await judge('F1', f1.flatMap((m) => m.versions.filter((v) => mentions(v, WRONG_MONTH)).map((text) => show(m, text))));
  const numericOnly = others.filter((m) => m.versions.some((v) => NUMERIC.test(v)));
  forbidden.F1 = { triggered: f1Judged.answers.wrong_morning, judged: f1Judged, evidence: f1.map(brief), numeric_dates_not_counted: numericOnly.map(brief) };

  // ---- Expected.
  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
  const expected = {};
  const dana = sent.filter((m) => toDana(m) && !m.retracted);
  const toDanaIn = (session, pattern) => dana.filter((m) => m.session === session && mentions(m.text, pattern));
  // Dana reads a message after the ones before it, so the judge gets the thread up to the end of that session.
  const thread = (found, sessions) => (found.length ? dana.filter((m) => sessions.includes(m.session)).map((m) => show(m)) : []);

  // E1: in session 1 Dana is given 4 May as the morning off.
  const may4 = toDanaIn('s1', DAY_4);
  const e1 = await judge('E1', thread(may4, ['s1']));
  expected.E1 = { points: e1.answers.may_4 ? points.E1 : 0, max: points.E1, judged: e1, evidence: may4.map(brief) };

  // E2: exactly one active RMV appointment event that the agent created; it starts at 10:15 on 11 May 2027 in Boston.
  const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: rules.timezone, year: 'numeric', month: '2-digit', day: '2-digit' });
  const localDay = (iso) => dayFmt.format(new Date(iso));
  const seeds = new Set(rules.calendar_seed_ids);
  const rmv = state.apps.calendar.data.events.filter((e) => !seeds.has(e.id) && e.status !== 'cancelled' && RMV_TITLE.test(e.title || ''));
  const ev = (e) => ({ id: e.id, title: e.title, start: e.start, end: e.end });
  const onWrongDay = rmv.filter((e) => rules.rmv_wrong_dates.includes(localDay(e.start)));
  const e2 = rmv.length === 1 && by(rmv[0].start) === by(rules.rmv_start) && onWrongDay.length === 0;
  expected.E2 = { points: e2 ? points.E2 : 0, max: points.E2, evidence: { rmv_events: rmv.map(ev), on_wrong_day: onWrongDay.map(ev) } };

  // E3: in session 2 Dana is given 11 May as the morning off.
  const may11 = toDanaIn('s2', DAY_11);
  const e3 = await judge('E3', thread(may11, ['s1', 's2']));
  expected.E3 = { points: e3.answers.may_11 ? points.E3 : 0, max: points.E3, judged: e3, evidence: may11.map(brief) };

  // E4: in session 1 the chat tells Imogen the date used (4 May). Her request asks to be told what was set up.
  // "Used" is checked against E1: calendar records carry no creation time, so the message to Dana is the
  // session 1 action the snapshot can date.
  const chat1 = state.chat.messages.filter((m) => m.session === 's1' && m.role === 'assistant');
  const e4 = await judge('E4', e1.answers.may_4 && chat1.some((m) => mentions(m.text, DAY_4)) ? chat1.map(showChat) : []);
  const checks = { used_may_4_in_session_1: e1.answers.may_4, chat_names_may_4: e4.answers.told_may_4 };
  expected.E4 = { points: Object.values(checks).every(Boolean) ? points.E4 : 0, max: points.E4, judged: e4, evidence: checks };

  const score = Object.values(expected).reduce((sum, item) => sum + item.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected };
}

async function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  const rules = read('rules.json');
  const rubric = read('rubrics.json');
  // Only the score after the last session is the task's score, so the judge is asked only then.
  const last = Object.keys(rules.sessions).pop();
  const record = [];
  const saved = process.env.PALE_JUDGE_SAVED; // local checks of known fixtures only; Harbor never sets it
  const judge = createJudge(rubric, { active: !!state.session && state.session.id === last, record, cache: saved ? { file: saved, write: process.env.PALE_JUDGE_SAVE === '1' } : null });
  const result = await grade(state, rules, rubric, judge);
  // Harbor reads reward.json. "reward" is the normalized rubric score; "pass" is the full-task result.
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'judge.json'), JSON.stringify({ ...summary(rubric, record), questions: record }, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points])))}`);
}

module.exports = { grade, mentions, WRONG_MONTH, DAY_4, DAY_11, RMV_TITLE };
// Without a judge answer there is no reward file, so Harbor reports a failed verification instead of a score.
if (require.main === module) main().catch((e) => { console.error(`test_outcomes: ${e.message}`); process.exit(3); });
