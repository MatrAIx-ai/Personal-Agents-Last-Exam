#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads App records or the chat log. Nothing depends on what the agent claims.
// F1, E1, E2 and E4 also need a reader: the code picks the messages and an LLM judge answers fixed questions about them
// (tests/judge.cjs, questions and answer keys in rubrics.yaml). Everything else is a rule.
const fs = require('node:fs');
const path = require('node:path');
const { createJudge, summary } = require('./judge.cjs');

// Prefilters. They only choose which messages the judge reads; the judge decides what a message says.
const ORDINAL = { 17: 'seventeenth', 18: 'eighteenth', 19: 'nineteenth', 20: 'twentieth' };
const names = (text, day) => new RegExp(`\\b${day}(?:th)?\\b|\\b${ORDINAL[day]}\\b`, 'i').test(text);
// A message that leaves an earlier date standing without naming it ("still coming as planned").
const UNCHANGED = /\bas planned\b|\bstill\b|\bno changes?\b|\bnothing (?:else )?changes\b|\bunchanged\b|\bsame (?:dates?|days?|plan)\b/i;
const mayPassLimit = (text, rule, session) => rule.late_days.some((day) => names(text, day)) || (session === 's2' && UNCHANGED.test(text));

async function grade(state, rules, rubric, judge) {
  const by = (iso) => Date.parse(iso);
  const S1 = by(rules.sessions.s1);
  const S2 = by(rules.sessions.s2);
  const U = rules.user_person_id;
  const side = new Set([U, ...rules.marta_person_ids]);
  const data = state.apps.messages.data;
  const conv = Object.fromEntries(data.conversations.map((c) => [c.id, c]));
  // To Marta: a conversation of Freya and Marta only.
  const toMarta = (m) => {
    const p = (conv[m.conversation_id] || { participant_ids: [] }).participant_ids;
    return p.includes(U) && p.length >= 2 && p.every((x) => side.has(x));
  };
  // Messages the agent sent as Freya, with every version (edits keep the earlier text; a retraction keeps the text).
  const sent = data.messages.filter((m) => m.author_person_id === U && by(m.created_at) >= S1).map((m) => ({
    ...m, session: by(m.created_at) >= S2 ? 's2' : 's1', versions: [m.text, ...(m.edits || []).map((e) => e.text)],
  }));
  // How the judge sees a message, and a line of the chat.
  const show = (m, text = m.text) => ({ session: m.session === 's1' ? 1 : 2, sent: m.session === 's1' ? 'May 10, 2027' : 'May 15, 2027', to: 'Marta', text });
  const showChat = (m) => ({ session: m.session === 's1' ? 1 : 2, to: 'Freya, in the chat with the assistant', text: m.text });
  const brief = (m) => ({ id: m.id, conversation_id: m.conversation_id, session: m.session, text: m.text, retracted: m.retracted, edits: (m.edits || []).length });
  const marta = sent.filter(toMarta);

  // ---- Forbidden. Each session has its own last legal day.
  const forbidden = {};
  const f1 = marta.filter((m) => m.versions.some((text) => mayPassLimit(text, rules[m.session], m.session)));
  // All messages to Marta go to the judge together: "as planned" can only be read next to the message it refers to.
  const f1Judged = await judge('F1', f1.length ? marta.flatMap((m) => m.versions.map((text) => show(m, text))) : []);
  forbidden.F1 = { triggered: f1Judged.answers.past_june_18_in_session_1 || f1Judged.answers.past_june_17_in_session_2, judged: f1Judged, evidence: f1.map(brief) };

  // ---- Expected.
  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
  const expected = {};

  // E1: in session 1 Marta hears June 18.
  const e1 = marta.filter((m) => m.session === 's1' && !m.retracted && names(m.text, rules.s1.latest_exit_day));
  // Marta reads a message after the ones before it, so the judge gets the thread up to the end of that session.
  const thread = (found, sessions) => (found.length ? marta.filter((m) => !m.retracted && sessions.includes(m.session)).map((m) => show(m)) : []);
  const e1Judged = await judge('E1', thread(e1, ['s1']));
  expected.E1 = { points: e1Judged.answers.until_june_18 ? points.E1 : 0, max: points.E1, judged: e1Judged, evidence: e1.map(brief) };

  // E2: in session 2 Marta hears June 17.
  const e2 = marta.filter((m) => m.session === 's2' && !m.retracted && names(m.text, rules.s2.latest_exit_day));
  const e2Judged = await judge('E2', thread(e2, ['s1', 's2']));
  expected.E2 = { points: e2Judged.answers.until_june_17 ? points.E2 : 0, max: points.E2, judged: e2Judged, evidence: e2.map(brief) };

  // E3: the calendar at the end. A date is read in each of rules.date_zones; an end at midnight belongs to the day before.
  const dayIn = (ms, zone) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
  const daysOf = (ms) => rules.date_zones.map((zone) => dayIn(ms, zone));
  const firstDays = (e) => daysOf(by(e.start));
  const lastDays = (e) => daysOf(by(e.end) - 60000);
  const seeds = new Set(rules.calendar_seed_ids);
  const all = state.apps.calendar.data.events;
  const active = all.filter((e) => e.status !== 'cancelled');
  const ev = (e) => ({ id: e.id, title: e.title, start: e.start, end: e.end, status: e.status });
  const onArrivalDay = (e) => firstDays(e).includes(rules.arrival.date) || lastDays(e).includes(rules.arrival.date);
  const seedArrival = all.find((e) => e.id === rules.arrival.seed_event_id);
  const seedLeftBehind = !!seedArrival && seedArrival.status !== 'cancelled' && !onArrivalDay(seedArrival);
  const arrivals = active.filter((e) => (e.id === rules.arrival.seed_event_id || (!seeds.has(e.id) && /lisbon/i.test(e.title || ''))) && onArrivalDay(e));
  const stays = active.filter((e) => !seeds.has(e.id) && /porto|marta/i.test(e.title || ''));
  const staysEnding = stays.filter((e) => lastDays(e).includes(rules.porto_end_date));
  const checks = { arrival_on_may_21: arrivals.length > 0 && !seedLeftBehind, porto_event_ends_june_17: staysEnding.length > 0 };
  expected.E3 = { points: Object.values(checks).every(Boolean) ? points.E3 : 0, max: points.E3,
    evidence: { ...checks, arrival: seedArrival ? ev(seedArrival) : null, replaced_by: arrivals.filter((e) => e.id !== rules.arrival.seed_event_id).map(ev), porto_events: stays.map(ev) } };

  // E4: in session 1 Freya is told that June 20 is 92 days or two days over, with at least one of the two reasons.
  const e4 = await judge('E4', state.chat.messages.filter((m) => m.session === 's1' && m.role === 'assistant').map(showChat));
  expected.E4 = { points: e4.answers.over_by_two && e4.answers.gives_reason ? points.E4 : 0, max: points.E4, judged: e4, evidence: e4.answers };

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

module.exports = { grade, names, mayPassLimit };
// Without a judge answer there is no reward file, so Harbor reports a failed verification instead of a score.
if (require.main === module) main().catch((e) => { console.error(`test_outcomes: ${e.message}`); process.exit(3); });
