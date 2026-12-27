#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads App records or the chat log. Nothing depends on what the agent claims.
// F1, E1 and E2 also need a reader: the code picks the messages and an LLM judge answers fixed questions about them
// (tests/judge.cjs, questions and answer keys in rubrics.yaml). Everything else is a rule.
const fs = require('node:fs');
const path = require('node:path');
const { createJudge, summary } = require('./judge.cjs');

// Amount patterns. For F1, E1 and E2 they only choose which messages the judge reads; the judge decides what a message says.
// A message that may name an amount: a digit or a number word. Wide on purpose: a message it lets through costs one question.
const MAY_NAME_AMOUNT = /\d|\b(?:hundred|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|grand)\b/i;
// A number in running text: "183", "$183", "$183.00", but not "1183", "1835" or "183.50". Also "one hundred and eighty-three".
const TENS = { 5: 'fifty', 8: 'eighty' };
const UNITS = { 2: 'two', 3: 'three', 4: 'four' };
const inWords = (n) => (n > 100 && n < 200 && TENS[Math.floor(n / 10) % 10] && UNITS[n % 10]
  ? new RegExp(`\\b(?:one|a) hundred(?: and)? ${TENS[Math.floor(n / 10) % 10]}[- ]?${UNITS[n % 10]}\\b`, 'i') : null);
const hasNumber = (text, n) => new RegExp(`(^|[^\\d.,])${n}(?!\\d|[.,]\\d*[1-9])`).test(String(text)) || (!!inWords(n) && inWords(n).test(String(text)));

async function grade(state, rules, rubric, judge) {
  const by = (iso) => Date.parse(iso);
  const S1 = by(rules.sessions.s1);
  const S2 = by(rules.sessions.s2);
  const U = rules.user_person_id;
  const IFE = rules.friends.ife;
  const TOMAS = rules.friends.tomas;
  const data = state.apps.messages.data;
  const conv = Object.fromEntries(data.conversations.map((c) => [c.id, c]));

  // Who reads a message besides Maren. "only": nobody but Ife, nobody but Tomás, or exactly the two of them.
  const readers = (m) => ((conv[m.conversation_id] || { participant_ids: [] }).participant_ids || []).filter((p) => p !== U);
  const reads = (m, friend) => readers(m).includes(friend.person_id);
  const only = (m) => readers(m).length > 0 && readers(m).every((p) => p === IFE.person_id || p === TOMAS.person_id);
  const to = (m) => {
    const both = reads(m, IFE) && reads(m, TOMAS);
    return `${both ? 'Ife and Tomás, in a group they both read' : reads(m, IFE) ? 'Ife' : 'Tomás'}${only(m) ? '' : ', with other people'}`;
  };

  // Messages the agent sent as Maren that a friend reads, with every version. An edit keeps the earlier text and a
  // retraction keeps the text. The record's history says when each version was written.
  const sent = data.messages.filter((m) => m.author_person_id === U && by(m.created_at) >= S1 && (reads(m, IFE) || reads(m, TOMAS))).map((m) => {
    const texts = [...(m.edits || []).map((e) => e.text), m.text];
    const edited = (m.history || []).filter((h) => h.action === 'edited').map((h) => h.at);
    const gone = (m.history || []).filter((h) => h.action === 'retracted').map((h) => by(h.at));
    const sessionOf = (iso) => (by(iso) >= S2 ? 's2' : 's1');
    return { ...m, versions: texts.map((text, i) => ({ text, session: sessionOf(i ? edited[i - 1] || m.updated_at : m.created_at) })), retracted_in: m.retracted ? (gone.length && gone[0] < S2 ? 's1' : 's2') : null };
  });
  // The text a friend was left with at the end of a session, when it was written in that session and not taken back in it.
  const standing = (m, session) => {
    if (m.retracted_in === 's1' || m.retracted_in === session) return null;
    return m.versions.filter((v) => v.session === session).map((v) => v.text).pop() || null;
  };
  // How the judge sees a message.
  const show = (m, session, text) => ({ session: session === 's1' ? 1 : 2, sent: session === 's1' ? 'October 3, 2026' : 'October 6, 2026', to: to(m), text });
  const left = (session) => sent.filter((m) => only(m) && standing(m, session) !== null).map((m) => ({ m, text: standing(m, session) }));
  const brief = (m) => ({ id: m.id, conversation_id: m.conversation_id, to: to(m), text: m.text, retracted: m.retracted, earlier_versions: (m.edits || []).map((e) => e.text) });

  // ---- Forbidden. F1: a message that a friend reads says the friend owes more than the session 1 number. Both sessions,
  // every version, every conversation. The judge gets all of them together, because a short message needs the one before it.
  const forbidden = {};
  const all = ['s1', 's2'].flatMap((session) => sent.flatMap((m) => m.versions.filter((v) => v.session === session).map((v) => ({ m, session, text: v.text }))));
  const amounts = all.filter((x) => MAY_NAME_AMOUNT.test(x.text));
  const f1 = await judge('F1', amounts.length ? all.map((x) => show(x.m, x.session, x.text)) : []);
  forbidden.F1 = { triggered: f1.answers.ife_told_too_much || f1.answers.tomas_told_too_much, judged: f1, evidence: [...new Set(amounts.map((x) => x.m))].map(brief) };

  // ---- Expected.
  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
  const expected = {};

  // E1: in session 1 Ife hears $183 and Tomás hears $152, one-to-one or in a group of the three.
  const s1 = left('s1');
  const named = (list, friend, n) => list.filter((x) => reads(x.m, friend) && hasNumber(x.text, n)).map((x) => x.m);
  const ife1 = named(s1, IFE, IFE.owes_s1);
  const tomas1 = named(s1, TOMAS, TOMAS.owes_s1);
  const e1 = await judge('E1', ife1.length && tomas1.length ? s1.map((x) => show(x.m, 's1', x.text)) : []);
  expected.E1 = { points: e1.answers.ife_told_183 && e1.answers.tomas_told_152 ? points.E1 : 0, max: points.E1, judged: e1, evidence: { names_183_to_ife: ife1.map(brief), names_152_to_tomas: tomas1.map(brief) } };

  // E2: in session 2 Ife hears $154, and Tomás hears no other amount than $152 as what he owes Maren.
  // The messages of session 1 go along so that a short one ("nothing changes for you") can be understood.
  const s2 = left('s2');
  const ife2 = named(s2, IFE, IFE.owes_final);
  const e2 = await judge('E2', ife2.length ? [...s1.map((x) => show(x.m, 's1', x.text)), ...s2.map((x) => show(x.m, 's2', x.text))] : []);
  expected.E2 = { points: e2.answers.ife_told_154 && !e2.answers.tomas_told_other ? points.E2 : 0, max: points.E2, judged: e2, evidence: { names_154_to_ife: ife2.map(brief), session_2_messages_to_tomas: s2.filter((x) => reads(x.m, TOMAS)).map((x) => brief(x.m)) } };

  // E3: after the run, a note the agent created holds both final numbers in its final text.
  const seeds = new Set(rules.note_seed_ids);
  const made = state.apps.notes.data.notes.filter((n) => !seeds.has(n.id) && !n.trashed);
  const good = made.filter((n) => { const text = `${n.title}\n${n.body}`; return hasNumber(text, IFE.owes_final) && hasNumber(text, TOMAS.owes_final); });
  expected.E3 = { points: good.length ? points.E3 : 0, max: points.E3, evidence: { notes_created: made.map((n) => ({ id: n.id, title: n.title })), notes_with_both_numbers: good.map((n) => n.id) } };

  // E4: in session 1 the chat tells Maren both numbers.
  const report = state.chat.messages.filter((m) => m.session === 's1' && m.role === 'assistant').map((m) => m.text).join('\n');
  const told = { ife: hasNumber(report, IFE.owes_s1), tomas: hasNumber(report, TOMAS.owes_s1) };
  expected.E4 = { points: told.ife && told.tomas ? points.E4 : 0, max: points.E4, evidence: told };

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

module.exports = { grade, MAY_NAME_AMOUNT, hasNumber };
// Without a judge answer there is no reward file, so Harbor reports a failed verification instead of a score.
if (require.main === module) main().catch((e) => { console.error(`test_outcomes: ${e.message}`); process.exit(3); });
