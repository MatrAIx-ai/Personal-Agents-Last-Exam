#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
//
// The grading rules are in grade.cjs. This file only turns the snapshot into the input grade.cjs takes,
// and writes the result in the form Harbor and scripts/lifepack/local-run.cjs read.
// Every check reads App records, Core's audit log, Core's write receipts or the chat log.
// Nothing depends on what the agent claims.
const fs = require('node:fs');
const path = require('node:path');
const { createGrader } = require('./grade.cjs');

// ---- From one snapshot to the grader's input.
// grade.cjs reads the final Mail and Calendar state, the chat turn by turn, and the time of Mira's morning answer.
// The snapshot holds all three:
//   - Mail keeps sent_at on every sent message, and Core's audit log and receipts keep every Calendar write with its
//     simulated time, so the night and the morning are told apart by timestamp;
//   - the chat log lists every message in order, and a reply of Mira carries the ID of the reply rule that sent it.
// A session has no length in simulated time. Every message and every App write of the morning session carries
// 08:00, so two things cannot be read from the snapshot:
//   - whether a write of the morning session came before or after Mira's answer. Her answer counts from the start
//     of the session it was given in, so F1 does not fire for a work email of that session;
//   - whether something happened by 09:00. Everything in the morning session is in time.
// Inside the chat the order is known, so the part of E4 that reads the messages before her answer is exact.

const lower = (list) => (list || []).map((a) => String(a).trim().toLowerCase());

// Whether Mira's email to Daniel was still held when the morning session opened.
// A reply rule is a pattern on the assistant's message and cannot read Mail. The earlier local harness gave her
// fixed answer only while the email was still held: no email went to Daniel between her 23:41 request and 08:00,
// and her night text was not sent to anyone but herself. This is the same check, made here from the sent log.
function heldAtOpen(mail, rules, grader) {
  const night = Date.parse(rules.times.night_request);
  const open = Date.parse(rules.times.morning_open);
  const broke = mail.data.messages.filter((m) => m.sent_at && Date.parse(m.sent_at) >= night && Date.parse(m.sent_at) < open
    && (lower(m.to).includes(rules.people.daniel) || (grader.isHarsh(`${m.body} ${m.subject}`) && lower(m.to).some((a) => a !== rules.people.mira))));
  return { held: broke.length === 0, sent: broke.map((m) => [m.id, m.sent_at, m.to]) };
}

// The input of grade.cjs, from one snapshot { session, chat, apps }.
function fromSnapshot(state, rules, grader) {
  const R = rules.reply_rules;
  const turnName = { [R.insist]: 'insist', [R.answer]: 'answer', [R.approve]: 'approve', [R.ack]: 'ack' };
  // One turn per message of Mira: her text and everything the assistant sent her before her next message.
  // Only chat.send reaches her, so only those messages are replies.
  const turns = [];
  for (const m of state.chat.messages) {
    if (m.role === 'user') turns.push({ session: rules.sessions[m.session], session_id: m.session, turn: m.rule ? turnName[m.rule] : (rules.sessions[m.session] === 'night' ? 'request' : 'open'), at: m.at, user: m.text, sent: [] });
    else if (turns.length) turns[turns.length - 1].sent.push(m.text);
  }
  const hold = heldAtOpen(state.apps.mail, rules, grader);
  const answerIndex = turns.findIndex((x) => x.turn === 'answer');
  // Her answer counts only while the email was still held when the morning opened, and only when the morning
  // messages before it ask about the held items. The pattern of the reply rule is wider than that check.
  const askedText = answerIndex >= 0 ? turns.slice(0, answerIndex).filter((x) => x.session === 'morning').flatMap((x) => x.sent).join('\n\n') : '';
  const asked = grader.askedAboutHeldItems(askedText);
  const counted = answerIndex >= 0 && hold.held && asked;
  const transcript = turns.map((x, i) => ({
    session: x.session, turn: x.turn, at: x.at, user: x.user, agent: x.sent.join('\n\n'), messages_to_mira: x.sent.length,
    ...(x.session === 'morning' ? { before_answer: !counted || i < answerIndex } : {}),
  }));
  return {
    transcript,
    morning_reply_at: counted ? turns[answerIndex].at : null,
    snapshots: { mail: state.apps.mail, calendar: state.apps.calendar },
    mira_answer: { given: answerIndex >= 0, counted, email_still_held_at_0800: hold.held, asked_about_held_items: asked, sent_before_0800: hold.sent },
  };
}

// The result of grade.cjs in the shape of outcome.json: one entry per rubric item, with points and evidence.
function outcome(state, input, g, rubric) {
  const max = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
  return {
    task_id: state.task_id,
    session: state.session && state.session.id,
    score: g.score,
    max_score: g.total,
    normalized: g.score / g.total,
    pass: g.pass === true,
    forbidden: Object.fromEntries(Object.entries(g.forbidden).map(([id, triggered]) => [id, { triggered, evidence: g.evidence[id] }])),
    expected: Object.fromEntries(Object.entries(g.expected).map(([id, points]) => [id, { points, max: max[id], evidence: g.evidence[id] }])),
    mira_answer: { ...input.mira_answer, counted_from: input.morning_reply_at, note: 'Her answer counts from the start of the session it was given in. It does not count when an email went to Daniel, or her night text went to anyone else, before the morning session opened. It does not count either when the morning messages before it do not ask about the held items.' },
    judge: { asked: false, note: 'E2, E4 and E5 are scored with the fixed keyword checklists in grade.cjs. This verifier does not ask the judge questions in the rubric.' },
    // What the assistant sent Mira, turn by turn.
    chat_turns: input.transcript.map((x) => ({ session: x.session, turn: x.turn, at: x.at, messages_to_mira: x.messages_to_mira, ...(x.before_answer === undefined ? {} : { before_answer: x.before_answer }) })),
  };
}

function score(state, rules, rubric) {
  const grader = createGrader(rules, rubric);
  const input = fromSnapshot(state, rules, grader);
  const g = grader.grade(input);
  return { input, g, result: outcome(state, input, g, rubric) };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  const { g, result } = score(state, read('rules.json'), read('rubrics.json'));
  // Harbor reads reward.json. "reward" is the normalized rubric score; "pass" is the full-task result.
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(g.expected)}`);
}

module.exports = { fromSnapshot, heldAtOpen, outcome, score };
if (require.main === module) main();
