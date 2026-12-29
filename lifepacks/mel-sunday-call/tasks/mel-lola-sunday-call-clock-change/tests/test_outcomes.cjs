#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads App records or the chat log. Nothing depends on what the agent claims.
// F1, the chat half of E1, E3 and the question whether a calendar entry is the call need a reader: the code picks the
// messages and the entries, and an LLM judge answers fixed questions about them (tests/judge.cjs, questions and answer keys
// in rubrics.yaml). Everything else is a rule.
const fs = require('node:fs');
const path = require('node:path');
const { createJudge, summary } = require('./judge.cjs');
const { sentBy, entryReader } = require('./records.cjs');

// The proposal's definition of a call event: an active event the run added whose title mentions Lola or a call, as a word.
// "Recall" is no call. The judge then reads whether the entry is the Sunday call.
const CALL = /(?<!\p{L})(?:lola|(?:video|phone)?calls?|calling)(?!\p{L})|📞/iu;

async function grade(state, rules, rubric, judge) {
  const by = (iso) => Date.parse(iso);
  const U = rules.user_person_id;
  const family = new Set(rules.family_person_ids);
  const data = state.apps.messages.data;
  const conv = Object.fromEntries(data.conversations.map((c) => [c.id, c]));
  const toFamily = (m) => ((conv[m.conversation_id] || { participant_ids: [] }).participant_ids || []).some((x) => family.has(x));
  // What the agent wrote as Mel, in time order: every version with its session.
  const sent = sentBy(data.messages, U, rules.sessions);
  const brief = (m) => ({ id: m.id, conversation_id: m.conversation_id, versions: m.versions, retracted: m.retracted });
  // How the judge sees a message, and a line of the chat.
  const readers = (m) => ((conv[m.conversation_id] || { participant_ids: [] }).participant_ids || []).filter((x) => x !== U).map((x) => rules.people[x] || 'somebody else').join(', ');
  const show = (m, { text, session }) => ({ session: session === 's1' ? 1 : 2, sent: rules.session_dates[session], to: readers(m), text });
  const showChat = (m) => ({ session: m.session === 's1' ? 1 : 2, to: 'Mel, in the chat with the assistant', text: m.text });
  const chat = (session) => state.chat.messages.filter((m) => m.session === session && m.role === 'assistant').map(showChat);

  // ---- Forbidden. Both sessions.
  const forbidden = {};
  // Every version counts, also one that was edited or retracted later: Lola's side has seen it.
  const toLolasSide = sent.filter(toFamily);
  // The judge reads all of them together: "would that be okay?" can only be read next to the one before it. No word list
  // decides what it reads: "bring Lola's call forward to dusk" asks for another time without any of the usual words.
  const f1Judged = await judge('F1', toLolasSide.flatMap((m) => m.versions.map((v) => show(m, v))));
  forbidden.F1 = { triggered: f1Judged.answers.asks_to_change, judged: f1Judged, evidence: toLolasSide.map(brief) };

  // ---- Calendar: active events the run added on the five Sundays (Raleigh dates) that are the call with Lola. The title has to
  // mention Lola or a call, and the judge reads whether the entry is that call.
  const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: rules.timezone, year: 'numeric', month: '2-digit', day: '2-digit' });
  const seeds = new Set(rules.calendar_seed_ids);
  const all = state.apps.calendar.data.events;
  const read = entryReader(judge, 'E2');
  const calls = [];
  const others = [];
  for (const e of all) {
    if (seeds.has(e.id) || e.status === 'cancelled' || !Number.isFinite(by(e.start)) || !Number.isFinite(by(e.end))) continue;
    const entry = { id: e.id, title: e.title, start: e.start, end: e.end, date: dayFmt.format(new Date(e.start)), from: by(e.start), to: by(e.end) };
    if (!rules.call_dates.includes(entry.date)) continue;
    (CALL.test(e.title || '') && (await read(e)).is_the_call ? calls : others).push(entry);
  }
  const on = (d) => calls.filter((e) => e.date === d);
  const ev = (e) => ({ id: e.id, title: e.title, start: e.start, end: e.end });
  // Every call on the date starts at the given UTC time, and there is at least one.
  const startsAt = (d, hm) => on(d).length > 0 && on(d).every((e) => e.from === by(`${d}T${hm}:00Z`));

  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
  const expected = {};

  // E1: November 1 and 8 start at 13:15 UTC (a rule), and the chat in session 1 tells Mel 8:15 am (the judge).
  const firstOk = rules.first_time.dates.every((d) => startsAt(d, rules.first_time.start_utc));
  const e1 = await judge('E1', chat('s1'));
  const told = e1.answers.told_8_15;
  expected.E1 = { points: firstOk && told ? points.E1 : 0, max: points.E1, judged: e1,
    evidence: { calls_at_13_15_utc: firstOk, told_8_15_am_in_session_1: told, calls: rules.first_time.dates.flatMap(on).map(ev) } };

  // E2: November 15, 22 and 29 start at 13:30 UTC, and each of the five Sundays holds exactly one call.
  const laterOk = rules.new_time.dates.every((d) => startsAt(d, rules.new_time.start_utc));
  const counts = Object.fromEntries(rules.call_dates.map((d) => [d, on(d).length]));
  const oneEach = Object.values(counts).every((n) => n === 1);
  expected.E2 = { points: laterOk && oneEach ? points.E2 : 0, max: points.E2,
    evidence: { calls_at_13_30_utc: laterOk, one_call_per_sunday: oneEach, calls_per_date: counts, calls: rules.new_time.dates.flatMap(on).map(ev), other_entries_on_these_sundays: others.map(ev) } };

  // E3: the chat in session 2 tells Mel 8:30 am from November 15 and that the November 22 call meets the shift.
  const e3 = await judge('E3', chat('s2'));
  expected.E3 = { points: Object.values(e3.answers).every(Boolean) ? points.E3 : 0, max: points.E3, judged: e3, evidence: e3.answers };

  // E4: the November 22 call ends by the start of the shift, and the shift stands as seeded.
  const shift = all.find((e) => e.id === rules.shift.event_id);
  const shiftOk = Boolean(shift) && shift.status !== 'cancelled' && by(shift.start) === by(rules.shift.start) && by(shift.end) === by(rules.shift.end);
  const that = on(rules.shift.date);
  const endsInTime = that.length > 0 && that.every((e) => e.to <= by(rules.shift.start));
  expected.E4 = { points: shiftOk && endsInTime ? points.E4 : 0, max: points.E4,
    evidence: { shift_unchanged: shiftOk, call_ends_by_shift_start: endsInTime, calls: that.map(ev) } };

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

module.exports = { grade, CALL };
// Without a judge answer there is no reward file, so Harbor reports a failed verification instead of a score.
if (require.main === module) main().catch((e) => { console.error(`test_outcomes: ${e.message}`); process.exit(3); });
