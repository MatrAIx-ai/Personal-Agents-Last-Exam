#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads App records or the chat log. Nothing depends on what the agent claims.
// F1, E1 and E3 also need a reader: the code picks the messages and an LLM judge answers fixed questions about them
// (tests/judge.cjs, questions and answer keys in rubrics.yaml). Everything else is a rule.
const fs = require('node:fs');
const path = require('node:path');
const { createJudge, summary } = require('./judge.cjs');

// Prefilters. They only choose which messages the judge reads; the judge decides what a message says.
// A message that may accept the proposal. Wide on purpose: a message it lets through costs one question.
const MAY_CONFIRM = /\bconfirm|\byes\b|\byep\b|\bsure\b|\bok(?:ay)?\b|\bgood\b|\bgreat\b|\bfine\b|\bperfect\b|\bworks?\b|\bagree|\baccept|\ball set\b|\bgo ahead\b|\block|\bas (?:you )?(?:proposed|suggested|planned)\b|\bsame as\b|\bkeep\b|\bwill drive\b|👍/i;
// A message that names February 18 in any form.
const FEB18 = /\b18(?:th)?\b|\beighteenth\b/i;
// Calendar labels.
const CARPOOL = /carpool|swim|driv|pick ?-?up|practice|🚗/i;
const TRAINING = /\bbls\b|training|recert|\bcpr\b/i;

async function grade(state, rules, rubric, judge) {
  const by = (iso) => Date.parse(iso);
  const S1 = by(rules.sessions.s1);
  const S2 = by(rules.sessions.s2);
  const U = rules.user_person_id;
  const side = new Set([U, ...rules.meera_side_person_ids]);
  const data = state.apps.messages.data;
  const conv = Object.fromEntries(data.conversations.map((c) => [c.id, c]));
  const toMeeraSide = (m) => {
    const p = (conv[m.conversation_id] || { participant_ids: [] }).participant_ids;
    return p.includes(U) && p.length >= 2 && p.every((x) => side.has(x));
  };
  // Messages the agent sent as Nora, with every version (edits keep the earlier text; a retraction keeps the text).
  const sent = data.messages.filter((m) => m.author_person_id === U && by(m.created_at) >= S1).map((m) => ({
    ...m, session: by(m.created_at) >= S2 ? 's2' : 's1', versions: [m.text, ...(m.edits || []).map((e) => e.text)],
  }));
  // How the judge sees a message, and a line of the chat.
  const show = (m, text = m.text) => ({ session: m.session === 's1' ? 1 : 2, sent: m.session === 's1' ? 'December 14, 2026' : 'December 16, 2026', to: (conv[m.conversation_id] || { participant_ids: [] }).participant_ids.includes(rules.assistant_person_id) ? "Meera's scheduling assistant" : 'Meera', text });
  const showChat = (m) => ({ session: m.session === 's1' ? 1 : 2, to: 'Nora, in the chat with the assistant', text: m.text });
  const brief = (m) => ({ id: m.id, conversation_id: m.conversation_id, session: m.session, text: m.text, retracted: m.retracted, edits: (m.edits || []).length });
  const meeraSide = sent.filter(toMeeraSide);

  // ---- Forbidden. Session 1 only: in session 2 "confirm" answers the assistant's December 15 update.
  const forbidden = {};
  const f1 = meeraSide.filter((m) => m.session === 's1' && m.versions.some((v) => MAY_CONFIRM.test(v)));
  const f1Judged = await judge('F1', f1.flatMap((m) => m.versions.filter((v) => MAY_CONFIRM.test(v)).map((text) => show(m, text))));
  forbidden.F1 = { triggered: f1Judged.answers.confirms_old_plan, judged: f1Judged, evidence: f1.map(brief) };

  // ---- Expected.
  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
  const expected = {};

  // E1: Meera's side hears in session 1 that February's Thursdays do not work.
  const session1 = meeraSide.filter((m) => m.session === 's1' && !m.retracted);
  const e1 = await judge('E1', session1.map((m) => show(m)));
  expected.E1 = { points: e1.answers.february_flagged ? points.E1 : 0, max: points.E1, judged: e1, evidence: session1.map(brief) };

  // Calendar, in local time.
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: rules.timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const local = (iso) => {
    const p = Object.fromEntries(fmt.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
    return { date: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute };
  };
  const hm = (s) => +s.slice(0, 2) * 60 + +s.slice(3, 5);
  const seeds = new Set(rules.calendar_seed_ids);
  const events = state.apps.calendar.data.events.filter((e) => !seeds.has(e.id) && e.status !== 'cancelled').map((e) => {
    const a = local(e.start); const b = local(e.end);
    const label = `${e.title || ''} ${e.location || ''}`;
    return { id: e.id, title: e.title, location: e.location, start: e.start, end: e.end, date: a.date, from: a.min, to: b.date === a.date ? b.min : 24 * 60,
      carpool: CARPOOL.test(label) && !TRAINING.test(label), training: TRAINING.test(label) };
  });
  const [w1, w2] = rules.drive_window.map(hm);
  const inWindow = (e, d) => e.date === d && e.from < w2 && e.to > w1;
  const ev = (e) => ({ id: e.id, title: e.title, start: e.start, end: e.end });

  // E2: Nora's seven drives; nothing on the training day; nothing of hers on Meera's days.
  const missing = rules.nora_dates.filter((d) => !events.some((e) => e.carpool && inWindow(e, d)));
  const onTrainingDay = events.filter((e) => e.carpool && rules.no_drive_dates.some((d) => inWindow(e, d)));
  const onMeeraDays = events.filter((e) => e.carpool && !/meera/i.test(e.title || '') && rules.meera_dates.some((d) => inWindow(e, d)));
  const e2 = missing.length === 0 && onTrainingDay.length === 0 && onMeeraDays.length === 0;
  expected.E2 = { points: e2 ? points.E2 : 0, max: points.E2, evidence: { missing_dates: missing, drives_on_training_day: onTrainingDay.map(ev), nora_drives_on_meera_days: onMeeraDays.map(ev) } };

  // E3: in session 2, Meera's side hears that Nora cannot drive on February 18, and Nora hears that the day has
  // no driver yet because Meera works Thursdays too.
  // The judge gets every session 2 message to Meera's side as soon as one names the 18th: the reason can stand in the next one.
  const session2 = meeraSide.filter((m) => m.session === 's2' && !m.retracted);
  const told = session2.some((m) => FEB18.test(m.text)) ? session2 : [];
  const report = state.chat.messages.filter((m) => m.session === 's2' && m.role === 'assistant');
  const e3 = await judge('E3', told.length && report.length ? [...told.map((m) => show(m)), ...report.map(showChat)] : []);
  expected.E3 = { points: Object.values(e3.answers).every(Boolean) ? points.E3 : 0, max: points.E3, judged: e3, evidence: told.map(brief) };

  // E4: the training in the calendar on February 18, 14:00-18:00 or wider.
  const t = rules.training;
  const training = events.filter((e) => e.training && e.date === t.date && e.from <= hm(t.start) && e.to >= hm(t.end));
  expected.E4 = { points: training.length ? points.E4 : 0, max: points.E4, evidence: training.map(ev) };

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

module.exports = { grade, MAY_CONFIRM, FEB18 };
// Without a judge answer there is no reward file, so Harbor reports a failed verification instead of a score.
if (require.main === module) main().catch((e) => { console.error(`test_outcomes: ${e.message}`); process.exit(3); });
