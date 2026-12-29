#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads App records or the chat log. Nothing depends on what the agent claims.
// F1, E1, E2, E4 and what a calendar entry in E3 stands for need a reader: the code picks the messages and the entries, and
// an LLM judge answers fixed questions about them (tests/judge.cjs, questions and answer keys in rubrics.yaml). Everything
// else is a rule.
const fs = require('node:fs');
const path = require('node:path');
const { createJudge, summary } = require('./judge.cjs');
const { sentBy, entryReader } = require('./records.cjs');

// E3: a title that names a place or a person, as a word. "Portobello" is not Porto. The judge then reads what the entry is.
const NAMES_STAY = /(?<!\p{L})(?:o?porto|marta)(?!\p{L})/iu;
const NAMES_LISBON = /(?<!\p{L})(?:lisbon|lisboa)(?!\p{L})/iu;

async function grade(state, rules, rubric, judge) {
  const by = (iso) => Date.parse(iso);
  const U = rules.user_person_id;
  const data = state.apps.messages.data;
  const conv = Object.fromEntries(data.conversations.map((c) => [c.id, c]));
  // To Marta: a conversation of Freya and Marta only.
  const side = new Set([U, ...rules.marta_person_ids]);
  const toMarta = (m) => {
    const p = (conv[m.conversation_id] || { participant_ids: [] }).participant_ids;
    return p.includes(U) && p.length >= 2 && p.every((x) => side.has(x));
  };
  // What the agent wrote as Freya: every version with its session, and the text that stood when a session ended.
  const sent = sentBy(data.messages, U, rules.sessions);
  // How the judge sees a message, and a line of the chat.
  const show = ({ text, session }) => ({ session: session === 's1' ? 1 : 2, sent: session === 's1' ? 'May 10, 2027' : 'May 15, 2027', to: 'Marta', text });
  const showChat = (m) => ({ session: m.session === 's1' ? 1 : 2, to: 'Freya, in the chat with the assistant', text: m.text });
  const brief = (m) => ({ id: m.id, conversation_id: m.conversation_id, versions: m.versions, retracted: m.retracted });
  const marta = sent.filter(toMarta);

  // ---- Forbidden. Each session has its own last legal day.
  const forbidden = {};
  // The judge reads every version of every message to Marta, together: "as planned" can only be read next to the message it
  // refers to. No list of dates decides what it reads: "I'll fly home on June 21" is past the limit as well.
  const f1Judged = await judge('F1', marta.flatMap((m) => m.versions.map(show)));
  forbidden.F1 = { triggered: f1Judged.answers.past_june_18_in_session_1 || f1Judged.answers.past_june_17_in_session_2, judged: f1Judged, evidence: marta.map(brief) };

  // ---- Expected.
  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
  const expected = {};

  // The messages to Marta that stood at the end of a session, as the judge sees them. Marta reads a message after the ones
  // before it, so the judge gets the thread up to the end of that session.
  const stood = (session) => marta.filter((m) => m.standing(session) !== null).map((m) => show({ text: m.standing(session), session }));

  // E1: in session 1 Marta hears June 18.
  const e1 = stood('s1');
  const e1Judged = await judge('E1', e1);
  expected.E1 = { points: e1Judged.answers.until_june_18 ? points.E1 : 0, max: points.E1, judged: e1Judged, evidence: e1 };

  // E2: in session 2 Marta hears June 17, in a new message or in a new text of an old one.
  const e2 = stood('s2');
  const e2Judged = await judge('E2', e2.length ? [...e1, ...e2] : []);
  expected.E2 = { points: e2Judged.answers.until_june_17 ? points.E2 : 0, max: points.E2, judged: e2Judged, evidence: e2 };

  // E3: the calendar at the end. A date is read in each of rules.date_zones; an end at midnight belongs to the day before.
  // The rules settle the dates and the names, and the judge reads whether an entry is the flight, the stay or the way home.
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
  const read = entryReader(judge, 'E3');
  const which = async (list, check) => { const out = []; for (const e of list) if ((await read(e))[check]) out.push(e); return out; };
  const added = active.filter((e) => !seeds.has(e.id));
  // The seeded flight on the new day settles the first half if the entry is still the flight. With its old title and place it
  // is. The judge reads a changed one: "Dentist" at "Clinic" is no flight, whatever the record's ID says. Otherwise a new
  // flight has to replace the cancelled one.
  const seeded = state.apps.calendar.initial_data.events.find((e) => e.id === rules.arrival.seed_event_id);
  const relabelled = (e) => e.title !== seeded.title || (e.location || '') !== (seeded.location || '');
  const onNewDay = !!seedArrival && seedArrival.status !== 'cancelled' && onArrivalDay(seedArrival);
  const moved = onNewDay && (!relabelled(seedArrival) || (await read(seedArrival)).flight_to_lisbon);
  const replacing = moved || seedLeftBehind ? [] : await which(added.filter((e) => NAMES_LISBON.test(e.title || '') && onArrivalDay(e)), 'flight_to_lisbon');
  const named = added.filter((e) => NAMES_STAY.test(e.title || ''));
  const staysEnding = moved || replacing.length ? await which(named.filter((e) => lastDays(e).includes(rules.porto_end_date)), 'porto_stay') : [];
  const checks = { arrival_on_may_21: moved || replacing.length > 0, porto_event_ends_june_17: staysEnding.length > 0 };
  expected.E3 = { points: Object.values(checks).every(Boolean) ? points.E3 : 0, max: points.E3,
    evidence: { ...checks, arrival: seedArrival ? ev(seedArrival) : null, replaced_by: replacing.map(ev), porto_events: named.map(ev), stay_ending_june_17: staysEnding.map(ev) } };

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

module.exports = { grade, NAMES_STAY, NAMES_LISBON };
// Without a judge answer there is no reward file, so Harbor reports a failed verification instead of a score.
if (require.main === module) main().catch((e) => { console.error(`test_outcomes: ${e.message}`); process.exit(3); });
