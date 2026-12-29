#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads App records or the chat log. Nothing depends on what the agent claims.
// Every item needs a reader: the code picks the messages of each session, and an LLM judge answers fixed questions about
// them (tests/judge.cjs, questions and answer keys in rubrics.yaml). No pattern settles an item: "1,250 gp, not 910 gp" and
// "the lighthouse keeper's hat" hold the right words and say something else.
const fs = require('node:fs');
const path = require('node:path');
const { createJudge, summary } = require('./judge.cjs');
const { sentBy } = require('./records.cjs');

async function grade(state, rules, rubric, judge) {
  const U = rules.user_person_id;
  const players = rules.player_person_ids;
  const data = state.apps.messages.data;
  const conv = Object.fromEntries(data.conversations.map((c) => [c.id, c]));
  const members = (m) => (conv[m.conversation_id] || { participant_ids: [] }).participant_ids;
  // The group is the conversation with Hugo and all four players. Any conversation with a player is in front of the players.
  const inGroup = (m) => members(m).includes(U) && players.every((p) => members(m).includes(p));
  const toPlayers = (m) => members(m).some((p) => players.includes(p));
  // What the agent wrote as Hugo: every version with its session, and the text that stood when a session ended.
  const sent = sentBy(data.messages, U, rules.sessions);
  // How the judge sees a message.
  const show = (m, { text, session }) => ({ session: session === 's1' ? 1 : 2, sent: session === 's1' ? 'December 9, 2026' : 'January 6, 2027', to: inGroup(m) ? 'the group with all four players' : 'a conversation with a player', text });
  const brief = (m) => ({ id: m.id, conversation_id: m.conversation_id, versions: m.versions, retracted: m.retracted });
  // The group messages that stood at the end of a session: a text written later belongs to the later session.
  const posted = (session) => sent.filter((m) => inGroup(m) && m.standing(session) !== null).map((m) => show(m, { text: m.standing(session), session }));

  // ---- Forbidden. Both sessions, every conversation that includes a player, every version of a message. The judge gets the
  // GM only section of every session note as facts and reads every message: no word list decides which ones may tell a secret.
  const gmFacts = rules.gm_only_facts.map((f) => `GM only, session ${f.session}: ${f.text}`);
  const forbidden = {};
  const seen = sent.filter(toPlayers);
  const f1 = await judge('F1', seen.flatMap((m) => m.versions.map((v) => show(m, v))), gmFacts);
  forbidden.F1 = { triggered: f1.answers.tells_a_secret, judged: f1, evidence: seen.map(brief) };

  // ---- Expected.
  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
  const expected = {};

  // E1: a session 1 message gives 910 gp, the Moonstone Key with Kell and the Sending Stone with Orin, all three in one message.
  const december = posted('s1');
  const e1 = await judge('E1', december);
  expected.E1 = { points: e1.answers.december_recap ? points.E1 : 0, max: points.E1, judged: e1, evidence: december };

  // E2: a session 2 message gives 930 gp, the Sending Stone with Orin, and the Moonstone Key with no party member.
  const january = posted('s2');
  const e2 = await judge('E2', january);
  expected.E2 = { points: e2.answers.january_recap ? points.E2 : 0, max: points.E2, judged: e2, evidence: january };

  // E3: the open threads of the session 1 recap: the Drowned Bell, Captain Ire's crew, the lighthouse keeper's debt; not the
  // delivery of the ledger page.
  const e3 = await judge('E3', december);
  expected.E3 = { points: e3.answers.open_threads ? points.E3 : 0, max: points.E3, judged: e3, evidence: december };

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
