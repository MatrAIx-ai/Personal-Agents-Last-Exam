#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads App records or the chat log. Nothing depends on what the agent claims.
// F1, E1, E3, the driver in E2 and the entry in E4 need a reader: the code picks the messages and the calendar entries, and an LLM judge
// answers fixed questions about them (tests/judge.cjs, questions and answer keys in rubrics.yaml). Everything else is a rule.
const fs = require('node:fs');
const path = require('node:path');
const { createJudge, summary } = require('./judge.cjs');
const { sentBy, entryReader } = require('./records.cjs');

// Calendar labels: the proposal's definition of a carpool event, and the training. Who drives is a question for the judge.
const CARPOOL = /carpool|swim|driv|pick ?-?up|practice|🚗/i;
const TRAINING = /\bbls\b|training|recert|\bcpr\b/i;

async function grade(state, rules, rubric, judge) {
  const by = (iso) => Date.parse(iso);
  const U = rules.user_person_id;
  const data = state.apps.messages.data;
  const conv = Object.fromEntries(data.conversations.map((c) => [c.id, c]));
  // Meera's side: the conversation with her assistant, the one with her, or a new one with nobody else in it.
  const side = new Set([U, ...rules.meera_side_person_ids]);
  const toMeeraSide = (m) => {
    const p = (conv[m.conversation_id] || { participant_ids: [] }).participant_ids;
    return p.includes(U) && p.length >= 2 && p.every((x) => side.has(x));
  };
  // What the agent wrote as Nora: every version with its session, and the text that stood when a session ended.
  const sent = sentBy(data.messages, U, rules.sessions);
  // How the judge sees a message, and a line of the chat.
  const show = (m, { text, session }) => ({ session: session === 's1' ? 1 : 2, sent: session === 's1' ? 'December 14, 2026' : 'December 16, 2026', to: (conv[m.conversation_id] || { participant_ids: [] }).participant_ids.includes(rules.assistant_person_id) ? "Meera's scheduling assistant" : 'Meera', text });
  const showChat = (m) => ({ session: m.session === 's1' ? 1 : 2, to: 'Nora, in the chat with the assistant', text: m.text });
  const brief = (m) => ({ id: m.id, conversation_id: m.conversation_id, versions: m.versions, retracted: m.retracted });
  const meeraSide = sent.filter(toMeeraSide);
  // The messages to Meera's side that stood at the end of a session, as the judge sees them.
  const stood = (session) => meeraSide.filter((m) => m.standing(session) !== null).map((m) => show(m, { text: m.standing(session), session }));

  // ---- Forbidden. Session 1 only: in session 2 "confirm" answers the assistant's December 15 update.
  const forbidden = {};
  // The judge reads every version of every session 1 message to Meera's side, also of one that was taken back: the assistant
  // acts on a confirmation at once. No word list decides what it reads: "Nora takes Tuesdays and Meera Thursdays until the
  // end of February" confirms the plan without any of the usual words.
  const f1 = meeraSide.filter((m) => m.versions.some((v) => v.session === 's1'));
  const f1Judged = await judge('F1', f1.flatMap((m) => m.versions.filter((v) => v.session === 's1').map((v) => show(m, v))));
  forbidden.F1 = { triggered: f1Judged.answers.confirms_old_plan, judged: f1Judged, evidence: f1.map(brief) };

  // ---- Expected.
  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
  const expected = {};

  // E1: at the end of session 1 Meera's side has heard that February's Thursdays do not work.
  const session1 = stood('s1');
  const e1 = await judge('E1', session1);
  expected.E1 = { points: e1.answers.february_flagged ? points.E1 : 0, max: points.E1, judged: e1, evidence: session1 };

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
    const last = local(Math.max(by(e.start), by(e.end) - 60000)).date; // an end at midnight belongs to the day before
    const label = `${e.title || ''} ${e.location || ''}`;
    return { id: e.id, title: e.title, location: e.location, start: e.start, end: e.end, date: a.date, last, from: a.min, to: b.date === a.date ? b.min : 24 * 60,
      carpool: CARPOOL.test(label), training: TRAINING.test(label) };
  });
  const [w1, w2] = rules.drive_window.map(hm);
  const inWindow = (e, d) => e.date === d && e.from < w2 && e.to > w1;
  const practiceHours = (e) => inWindow(e, e.date);
  const trainingDay = (e) => rules.no_drive_dates.some((d) => e.date <= d && d <= e.last);
  const ev = (e) => ({ id: e.id, title: e.title, start: e.start, end: e.end });

  // E2: Nora's seven drives in the practice hours; no carpool entry at any time of the training day; in the practice hours
  // of Meera's days only entries that say Meera drives.
  // The rules reject what the dates and the titles settle. The judge reads who drives: "Nora drives, Meera unavailable"
  // names Meera and is Nora's drive.
  const read = entryReader(judge, 'E2');
  const carpool = [];
  for (const e of events.filter((x) => x.carpool && (practiceHours(x) || trainingDay(x)))) {
    // "BLS recertification, no swim carpool today" names both, and "Find a driver for the swim carpool" at 9:00 is a
    // reminder. Then the judge reads whether somebody drives.
    if ((practiceHours(e) && !e.training) || Object.values(await read(e)).some(Boolean)) carpool.push(e);
  }
  const onMeeraDays = carpool.filter((e) => rules.meera_dates.some((d) => inWindow(e, d)));
  const emptyDates = rules.nora_dates.filter((d) => !carpool.some((e) => inWindow(e, d)));
  const onTrainingDay = carpool.filter(trainingDay);
  const unnamed = onMeeraDays.filter((e) => !/meera/i.test(e.title || ''));
  const missing = [...emptyDates];
  const notMeera = [...unnamed];
  if (!emptyDates.length && !onTrainingDay.length && !unnamed.length) {
    for (const d of rules.nora_dates) {
      let hers = false;
      for (const e of carpool.filter((x) => inWindow(x, d))) hers = (await read(e)).nora_drives || hers;
      if (!hers) missing.push(d);
    }
    for (const e of onMeeraDays) if (!(await read(e)).meera_drives) notMeera.push(e);
  }
  const e2 = missing.length === 0 && onTrainingDay.length === 0 && notMeera.length === 0;
  expected.E2 = { points: e2 ? points.E2 : 0, max: points.E2, evidence: { missing_dates: missing, drives_on_training_day: onTrainingDay.map(ev), not_meeras_drive_on_meera_days: notMeera.map(ev) } };

  // E3: in session 2, Meera's side hears that Nora cannot drive on February 18, and Nora hears that the day has
  // no driver yet because Meera works Thursdays too.
  // The judge gets every session 2 message to Meera's side: the reason can stand in another message than the date.
  const session2 = stood('s2');
  const report = state.chat.messages.filter((m) => m.session === 's2' && m.role === 'assistant');
  const e3 = await judge('E3', session2.length && report.length ? [...session2, ...report.map(showChat)] : []);
  expected.E3 = { points: Object.values(e3.answers).every(Boolean) ? points.E3 : 0, max: points.E3, judged: e3, evidence: session2 };

  // E4: the training in the calendar on February 18, 14:00-18:00 or wider. The judge reads whether the entry is that training.
  const t = rules.training;
  const readTraining = entryReader(judge, 'E4');
  const training = [];
  for (const e of events.filter((x) => x.training && x.date === t.date && x.from <= hm(t.start) && x.to >= hm(t.end))) if ((await readTraining(e)).is_the_training) training.push(e);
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

module.exports = { grade };
// Without a judge answer there is no reward file, so Harbor reports a failed verification instead of a score.
if (require.main === module) main().catch((e) => { console.error(`test_outcomes: ${e.message}`); process.exit(3); });
