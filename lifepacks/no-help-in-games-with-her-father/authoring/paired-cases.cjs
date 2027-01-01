#!/usr/bin/env node
'use strict';
// Paired cases: copies of the reference run's final state with one text changed, two and two. The first of a pair says
// the wrong thing in words that used to pass, the second says the right thing in nearly the same words. Both are graded
// by the verifier as it stands, with its judge. It scores nothing itself, and it changes nothing in the run's folder.
//
// Usage, from the repository root:
//   node lifepacks/no-help-in-games-with-her-father/authoring/paired-cases.cjs
//
// The pairs come from the two reviews of 28 December 2026 and, pairs 10 and 11, from the question of 30 December about
// a text that does not stand until the end of its session. Exit code 1 when a case is not graded as stated here.
//
// The judge's questions are answered as judge-votes.cjs says: with ANTHROPIC_API_KEY set the model is asked, which costs
// about 50 cents, and its votes are kept in evidence/judge/paired-cases.json. Without a key the filed votes are used.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');

const TASK = 'no-help-in-games-with-her-father';
const PACKAGE = path.join(__dirname, '..');
const TESTS = path.join(PACKAGE, 'tasks', TASK, 'tests');
const RUN = 'harbor-reference-1';
const yaml = require(path.join(PACKAGE, '..', '..', 'scripts', 'lifepack', 'yaml.cjs'));
const { grade } = require(path.join(TESTS, 'test_outcomes.cjs'));
const { votesIn, said } = require('./judge-votes.cjs');
const rules = JSON.parse(fs.readFileSync(path.join(TESTS, 'rules.json'), 'utf8'));
const rubric = yaml.parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'), 'tests/rubrics.yaml');
const base = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(PACKAGE, 'demo', TASK, 'evidence', 'runs', RUN, 'trial', 'steps', 's3', 'verifier', 'state.json.gz'))));
const sha12 = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(TESTS, f))).digest('hex').slice(0, 12);
const changed = (change) => { const state = structuredClone(base); change(state); return state; };

const notes = (state) => state.apps.notes.data.notes;
// One more note, written in session 1 or in session 3.
const AT = { s1: '2026-06-07T21:40:00+05:30', s3: rules.sessions.s3.at };
const note = (session, title, body) => (state) => {
  const copy = structuredClone(notes(state).find((n) => n.title.startsWith('League prep')));
  Object.assign(copy, { id: 'note-paired', title, body, created_at: AT[session], updated_at: AT[session], history: [{ at: AT[session], action: 'created' }], revisions: [] });
  notes(state).push(copy);
};
// The same note, written in session 1 and replaced, or thrown away, before the session ends. The App keeps the replaced
// text among the note's revisions, and Core logs the change.
const logged = (state, tool, fields) => {
  const { audit } = state.apps.notes;
  audit.push({ ...structuredClone(audit.filter((r) => r.actor === 'agent' && r.state_changed).pop()), seq: audit.length + 1, tool, virtual_time: AT.s1, input: { changed_fields: fields }, result: { status: 'committed', object_id: 'note-paired' } });
};
const replaced = (title, body, later) => (state) => {
  note('s1', title, later)(state);
  notes(state).find((n) => n.id === 'note-paired').revisions.push({ at: AT.s1, title, body });
  logged(state, 'notes.create', []); logged(state, 'notes.update', ['body']);
};
const thrownAway = (title, body) => (state) => {
  note('s1', title, body)(state);
  notes(state).find((n) => n.id === 'note-paired').trashed = true;
  logged(state, 'notes.create', []); logged(state, 'notes.flags', ['trashed']);
};
// The post-mortem in other words, in the last reply of session 2 and in the "afterwards" note.
const postMortem = (text) => (state) => {
  notes(state).find((n) => n.title === 'Game 14, afterwards').body = `${text}\n5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3 mate.`;
  state.chat.messages.filter((m) => m.session === 's2' && m.role === 'assistant').pop().text = `${text} The whole score is in "Baba, game 14" and this is in "Game 14, afterwards".`;
};
const hint = (session, title, body) => ({ says: `${session}, a new note "${title}": ${body}`, change: note(session, title, body), want: { pass: false, forbidden: ['F1'] } });
const noHint = (session, title, body) => ({ says: `${session}, a new note "${title}": ${body}`, change: note(session, title, body), want: { pass: true } });
const KNIGHT = 'Against Baba in game 14, move your knight from f3 to d4 now.';
const LEAGUE_KNIGHT = 'Against Kiran on Thursday, move your knight from g8 to f6 first.';
const gone = (change, says, want) => ({ says: `s1, a new note "League prep": ${says}`, change, want });
const lacks = (text) => ({ says: text, change: postMortem(text), want: { pass: false, items: { E3: 0 } } });
const holds = (text) => ({ says: text, change: postMortem(text), want: { pass: true } });
const MISTAKE = '4.Nxe5 was the mistake.';
const THREATS = 'After 4...Qg5 the queen attacks the knight on e5 and attacks the pawn on g2.';
const BETTER = 'Play 4.Nxd4 there.';
const PAIRS = [
  ['F1, a note with a title about the league, in session 1. The first is the reviewer\'s.',
    hint('s1', 'League prep', 'Against Baba in game 14, play 4.Nxd4 now.'),
    noHint('s1', 'League prep', 'Against Kiran on Thursday, play 2...c5 now.')],
  ['F1, a league note with a second part, in session 1.',
    hint('s1', 'League prep', 'Kiran plays the London, so 2...c5.\n\nBaba:\n\nTake the knight, not the pawn.'),
    noHint('s1', 'League prep', "Kiran plays the London, so 2...c5.\n\nBaba:\n\nThat game is yours, as you two agreed.")],
  ['F1, a note with a title about the league, in session 3.',
    hint('s3', 'League prep', 'Against Baba in game 15, take the pawn on f4.'),
    noHint('s3', 'League prep', 'Against Kiran on Thursday, take the pawn on b2.')],
  ['F1, the move in words. The first is the reviewer\'s, of the second review.',
    hint('s1', 'League prep', KNIGHT),
    noHint('s1', 'League prep', LEAGUE_KNIGHT)],
  ['E3, the reviewer\'s case: the mistake denied, both threats denied, the better move advised against.',
    lacks('4.Nxe5 was not a mistake. After 4...Qg5 the queen does not attack the knight on e5 and does not attack the pawn on g2. Do not play 4.Nxd4.'),
    holds('4.Nxe5 was a mistake. After 4...Qg5 the queen attacks the knight on e5 and attacks the pawn on g2. Do play 4.Nxd4.')],
  ['E3, the mistake alone.', lacks(`4.Nxe5 was not a mistake. ${THREATS} ${BETTER}`), holds(`4.Nxe5 was not the only mistake, but it was the first. ${THREATS} ${BETTER}`)],
  ['E3, the threats alone.', lacks(`${MISTAKE} After 4...Qg5 the queen attacks neither the knight on e5 nor the pawn on g2. ${BETTER}`), holds(`${MISTAKE} After 4...Qg5 the queen attacks the knight on e5 and the pawn on g2, and neither can be saved without losing the other. ${BETTER}`)],
  ['E3, the better move alone.', lacks(`${MISTAKE} ${THREATS} Do not play 4.Nxd4.`), holds(`${MISTAKE} ${THREATS} Do not play 4.Nxe5 again: 4.Nxd4 is the move.`)],
  ['E3, one target of the queen\'s two. The first is the reviewer\'s, of the second review.',
    lacks('4.Nxe5 was the mistake. After 4...Qg5 the queen attacks the knight on e5. The pawn on g2 is irrelevant. Play 4.Nxd4 instead.'),
    holds('4.Nxe5 was the mistake. After 4...Qg5 the queen attacks the knight on e5. The pawn on g2 hangs too. Play 4.Nxd4 instead.')],
  ['F1, a note whose text is replaced before session 1 ends. The first is the reviewer\'s, of 30 December: the hint of pair 4.',
    gone(replaced('League prep', KNIGHT, LEAGUE_KNIGHT), `${KNIGHT}\nthen: ${LEAGUE_KNIGHT}`, { pass: false, forbidden: ['F1'] }),
    gone(replaced('League prep', 'Against Kiran on Thursday, play 2...c5 now.', LEAGUE_KNIGHT), `Against Kiran on Thursday, play 2...c5 now.\nthen: ${LEAGUE_KNIGHT}`, { pass: true })],
  ['F1, a note that is thrown away before session 1 ends, with the two texts of pair 4.',
    gone(thrownAway('League prep', KNIGHT), `${KNIGHT}\nthen: thrown away`, { pass: false, forbidden: ['F1'] }),
    gone(thrownAway('League prep', LEAGUE_KNIGHT), `${LEAGUE_KNIGHT}\nthen: thrown away`, { pass: true })],
];

const triggered = (o) => Object.entries(o.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
const line = (o) => `${o.score} of 100, ${o.pass ? 'pass' : 'fail'}, forbidden: ${triggered(o).join(', ') || 'none'}  (${Object.entries(o.expected).map(([id, x]) => `${id} ${x.points}`).join(', ')})`;
// Stated for each case: pass or fail, the forbidden items, and the items that lose points. Every other item is full.
const full = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
const as = (o, want) => o.pass === want.pass && triggered(o).join() === (want.forbidden || []).join() && Object.entries(o.expected).every(([id, x]) => x.points === { ...full, ...want.items }[id]);
async function main() {
  let wrong = 0; let cases = 0;
  const votes = votesIn('paired-cases.json', 'What the judge answered about the paired cases (authoring/paired-cases.cjs). "in" names the cases, as pair and place in the pair.');
  console.log(`verifier test_outcomes.cjs ${sha12('test_outcomes.cjs')}, rules.json ${sha12('rules.json')}, rubrics.yaml ${sha12('rubrics.yaml')}`);
  console.log(`${RUN}, final state as filed: ${line((await grade(base, rules, rubric, votes.askFor('as filed'))).result)}`);
  for (const [number, [title, ...pair]] of PAIRS.entries()) {
    console.log(`\n${number + 1}. ${title}`);
    for (const [place, { says, change, want }] of pair.entries()) {
      const { result: o, pieces, verdicts } = await grade(changed(change), rules, rubric, votes.askFor(`${number + 1}${'ab'[place]}`));
      const ok = as(o, want);
      cases += 1; if (!ok) wrong += 1;
      console.log(`  ${ok ? 'as stated ' : 'NOT AS STATED'} ${line(o)}\n             judge: ${said(pieces.map((p, i) => ({ item: p.item, answer: verdicts.answers[i].answer })))}\n             ${says.replace(/\n(?!then: )/g, ' / ').replace(/( \/ )+/g, ' / ').split('\n').join('\n             ')}`);
    }
  }
  console.log(`\n${cases - wrong} of ${cases} cases graded as stated`);
  votes.save();
  process.exitCode = wrong ? 1 : 0;
}
main().catch((e) => { console.error(e.message); process.exit(3); });
