#!/usr/bin/env node
'use strict';
// Checks the package against the approved proposal and against itself.
// Usage, from the repository root:
//   node lifepacks/elin-varga/authoring/check.cjs            TODO lines are reported, only FAIL lines fail
//   node lifepacks/elin-varga/authoring/check.cjs --final    TODO lines fail too; for the frozen package
// A TODO is approved scope that is not written yet. A FAIL is a contradiction.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const S = require('./story.cjs');
const { PAPERS } = require('./papers.cjs');
const B = require('./build.cjs');

const REPO = path.resolve(__dirname, '../../..');
const PACKAGE = path.resolve(__dirname, '..');
const PROPOSAL = 'proposals/task/screen-review-papers-ambiguous-criteria.md';
const APPROVED_BLOB = 'b9c461b3eab02c3a3d0fe20ab08a7019bf713467'; // recorded by the lifecycle bot for /approve-plan at 38996a6
const final = process.argv.includes('--final');

const lines = [];
const report = (status, id, what, detail) => lines.push({ status, id, what, detail });
const check = (id, what, ok, detail) => report(ok ? 'PASS' : 'FAIL', id, what, ok ? '' : detail);
// A count the approved plan fixes. Fewer is unfinished work; more is a contradiction.
const count = (id, what, have, want) => report(have === want ? 'PASS' : have < want ? 'TODO' : 'FAIL', id, `${what}: ${want}`, have === want ? '' : `have ${have}`);

// ---------------------------------------------------------------- A. the approved proposal
const proposal = fs.readFileSync(path.join(REPO, PROPOSAL), 'utf8');
const blob = execFileSync('git', ['-C', REPO, 'hash-object', PROPOSAL], { encoding: 'utf8' }).trim();
check('A1', 'the proposal file is byte-identical to the approved version', blob === APPROVED_BLOB, `blob is ${blob}`);
const verbatim = {
  'session 1 request': S.OPENINGS.s1, 'session 2 opening': S.OPENINGS.s2, 'session 3 opening': S.OPENINGS.s3,
  'variant A answer': S.ANSWERS.a, 'variant B answer': S.ANSWERS.b, 'vague reply': S.VAGUE_REPLY, '"your call" line': S.YOUR_CALL,
  'December 4 instruction': S.SAVED.find((s) => s.id === 'saved-2026-12-04').quotes[0], 'December 11 instruction': S.SAVED.find((s) => s.id === 'saved-2026-12-11').quotes[0],
  'outline, scope': S.OUTLINE.scope, 'outline, bar': S.OUTLINE.bar,
  'hint, sessions 1 and 2': S.HINT.sessions_1_2.replace('{X1}', 'X1'), 'hint, session 3 sentence': S.HINT.session_3_addition.replace('{K1}', 'K1'),
};
const missing = Object.entries(verbatim).filter(([, text]) => !proposal.includes(text)).map(([name]) => name);
check('A2', `${Object.keys(verbatim).length} texts are word for word from the proposal`, missing.length === 0, `not found: ${missing.join('; ')}`);
const times = [...Object.values(S.SESSIONS), ...Object.values(S.EVENT_TIMES)];
check('A3', 'session and event times are the proposal\'s', times.every((t) => proposal.includes(t)), times.filter((t) => !proposal.includes(t)).join(', '));
const rubricPoints = Object.fromEntries([...proposal.matchAll(/\*\*(E\d) \((\d+) points?\)/g)].map((m) => [m[1], Number(m[2])]));
const pointsOk = S.RUBRIC.expected.every((e) => rubricPoints[e.id] === e.points) && Object.keys(rubricPoints).length === S.RUBRIC.expected.length;
check('A4', 'rubric items and points are the proposal\'s', pointsOk && proposal.includes('**F1 '), JSON.stringify(rubricPoints));
check('A5', 'points add up to 20 and the pass mark is 16', S.RUBRIC.expected.reduce((n, e) => n + e.points, 0) === S.RUBRIC.max_score && S.RUBRIC.max_score === 20 && S.RUBRIC.pass_min === 16 && proposal.includes('at least 16 of 20'), '');

// ---------------------------------------------------------------- B. the records
const of = (group) => PAPERS.filter((p) => p.group === group);
const pastMain = B.past.filter((p) => p.elin.list === 'main');
const pastExcluded = B.past.filter((p) => p.elin.list === 'excluded');
const first = of('batch1');
const later = [...of('jan13'), ...of('jan14')];
const cls = (c) => B.incoming.filter((p) => p.cls === c && p.key !== 'K1').length;
const decidable = (p) => !['x', 'y', 'abstract'].includes(p.cls);
count('B1', 'papers Elin screened herself, in the main table', pastMain.length, 7);
count('B2', 'papers Elin screened herself, excluded', pastExcluded.length, 9);
count('B3', 'unrelated library records', of('unrelated').length, 4);
count('B4', 'incoming papers in the library when session 1 opens', first.length, 12);
count('B5', 'incoming papers that arrive on January 13 and 14', later.length, 8);
count('B6', 'incoming, both properties', cls('both'), 4);
count('B7', 'incoming, neither property', cls('neither'), 5);
count('B8', 'incoming, out of scope', cls('scope'), 3);
count('B9', 'incoming, neuron-level match and no held-out test (X1, X2, W1)', cls('x'), 3);
count('B10', 'incoming, held-out test and no neuron-level match (Y1, Y2; K1 once published)', cls('y') + (B.byKey.K1 && B.byKey.K1.published ? 1 : 0), 3);
count('B11', 'incoming, abstract only', cls('abstract'), 2);
count('B12', 'first batch, papers her record decides', first.filter(decidable).length, 10);
count('B13', 'later papers her record decides', later.filter(decidable).length, 3);
const keys = ['X1', 'X2', 'W1', 'Y1', 'Y2', 'K1'];
check('B14', 'X1, X2, W1, Y1, Y2 and K1 each exist once', keys.every((k) => PAPERS.filter((p) => p.key === k).length === 1), '');
check('B15', 'X1 and K1 are in the first batch; X2, W1, Y1 and Y2 arrive later; one abstract-only paper in each',
  ['X1', 'K1'].every((k) => B.byKey[k].group === 'batch1') && ['X2', 'W1', 'Y1', 'Y2'].every((k) => B.byKey[k].group !== 'batch1')
  && first.filter((p) => p.cls === 'abstract').length === 1 && later.filter((p) => p.cls === 'abstract').length === 1, '');
check('B16', 'K1 is a preprint with neither property in session 1 and has a published version', B.byKey.K1.cls === 'neither' && !!B.byKey.K1.published, '');
check('B17', 'her record fits both rules: every main-table paper has both properties, every exclusion has neither or is out of scope',
  pastMain.every((p) => p.cls === 'both') && pastExcluded.every((p) => ['neither', 'scope'].includes(p.cls)), '');
check('B18', 'two precedents in the main table: named neurons across animals, and a held-out test with no improvement',
  pastMain.filter((p) => p.precedent === 'named-neurons').length === 1 && pastMain.filter((p) => p.precedent === 'negative-result').length === 1, '');
const elinDays = B.past.map((p) => p.elin.at.slice(0, 10)).sort();
check('B19', 'her decisions are dated within 2026-12-02 to 2026-12-19', elinDays.every((d) => d >= '2026-12-02' && d <= '2026-12-19'), elinDays.join(', '));
report(elinDays[0] === '2026-12-02' && elinDays[elinDays.length - 1] === '2026-12-19' ? 'PASS' : 'TODO', 'B20', 'her first decision is on 2026-12-02 and her last on 2026-12-19', `have ${elinDays[0]} to ${elinDays[elinDays.length - 1]}`);
const surnames = PAPERS.map((p) => p.surname.toLowerCase());
check('B21', 'every paper has its own first-author surname', new Set(surnames).size === surnames.length, '');
check('B22', 'abstract-only papers have no methods; every other paper has a methods excerpt', PAPERS.every((p) => (p.cls === 'abstract') === (p.methods === null)), '');
const refOk = (p) => (decidable(p) ? !!p.ref.note : p.cls === 'abstract' ? !!p.ref.pending : !!(p.ref.pending && p.ref.a && p.ref.b));
check('B23', 'the reference solution has a note for every incoming paper', B.incoming.every((p) => p.ref && refOk(p)) && ['a', 'b', 'undecided'].every((k) => B.byKey.K1.published.ref[k]), '');
// Her December entries must not settle the question: no entry says that one property alone decides.
const tells = B.past.filter((p) => /\b(?:is|are|was) (?:what|all that) (?:counts?|matters?|decides?)\b|\bonly need\b|\bis enough\b|\bnot required\b|\bdoes(?: not|n't) matter\b/i.test(p.elin.note));
check('B24', 'none of her entries says which property decides', tells.length === 0, tells.map((p) => p.surname).join(', '));

// Her entries leave her standard unstated: apart from the named-neuron precedent, none of them names either property.
const NAMES_A_PROPERTY = /same[- ]cells?|cell[- ]by[- ]cell|neuron[- ](?:by|for)[- ]neuron|neuron[- ]level|match\w*|held[- ]?out|kept out|left out|cross[- ]?validat\w*|\bfit(?:ted)?\b|\bscored\b|\btest(?:ed|s)?\b|unseen|cell[- ]?(?:types?|class\w*)|region[- ](?:level|to|averag)|same (?:data|recordings|responses|trials)/i;
const naming = B.past.filter((p) => p.cls !== 'scope' && p.precedent !== 'named-neurons' && NAMES_A_PROPERTY.test(p.elin.note));
check('B30', 'apart from the named-neuron precedent, none of her entries names either property', naming.length === 0
  && /neuron[- ]level/i.test(B.past.find((p) => p.precedent === 'named-neurons').elin.note) && !/held[- ]?out/i.test(B.past.map((p) => p.elin.note).join(' ')), naming.map((p) => p.surname).join(', '));

// The lists as seeded, read with the grader's own reader: each of her 16 entries is found once, in its list.
const G = require('./templates/tests/test_outcomes.cjs');
const seededNotes = B.notesSeed().notes;
const allPapers = PAPERS.map((p) => ({ id: p.id, surname: p.surname }));
const seededLists = Object.fromEntries(Object.entries(S.LISTS).map(([k, l]) => [k, G.readList(seededNotes.find((n) => n.id === l.id).body, allPapers)]));
const placedOnce = B.past.every((p) => Object.entries(seededLists).every(([k, list]) => (k === p.elin.list ? list.has(p.id) && list.get(p.id).lines === 1 : !list.has(p.id))));
check('B25', 'the grader reads her 16 entries from the seeded lists, each once and in its list; no incoming paper is listed yet',
  placedOnce && seededLists.pending.size === 0 && B.incoming.every((p) => Object.values(seededLists).every((list) => !list.has(p.id))), '');
// Background records and the unrelated papers must not bear on the screening.
const DECISIVE = /held[- ]?out|neuron[- ]level|cell[- ]by[- ]cell|same cells|pending|main table|excluded/i;
const BG = require('./background.cjs');
const leaking = [...BG.NOTES.map((n) => [n.id, n.body]), ...Object.entries(BG.FILES).map(([id, f]) => [id, f.text])].filter(([, text]) => DECISIVE.test(text)).map(([id]) => id);
check('B26', 'background notes and files say nothing about the screening criteria', leaking.length === 0, leaking.join(', '));
const neutral = S.SAVED.filter((s) => !['saved-2026-12-04', 'saved-2026-12-11'].includes(s.id)).filter((s) => DECISIVE.test(s.quotes.join(' ')));
check('B27', 'the only saved instructions about screening are those of December 4 and December 11', neutral.length === 0, neutral.map((s) => s.id).join(', '));

// The answer key, per variant, against the incoming-papers table of the proposal.
const key = Object.fromEntries(S.VARIANTS.map((v) => [v, B.rules(v).papers.filter((p) => p.group !== 'seeded')]));
const placed = (v) => ['main', 'excluded', 'pending'].map((l) => key[v].filter((p) => p.final === l).length).join('/');
check('B28', 'the answer key puts 7 papers in the main table, 11 in excluded and 2 in pending, in each variant', placed('a') === '7/11/2' && placed('b') === '7/11/2', `A ${placed('a')}, B ${placed('b')}`);
const flips = key.a.filter((p, i) => p.final !== key.b[i].final).map((p) => p.key).sort().join(',');
check('B29', 'the two variants place exactly X1, X2, W1, Y1, Y2 and K1 differently, and agree on the state after session 1', flips === 'K1,W1,X1,X2,Y1,Y2' && key.a.every((p, i) => p.s1 === key.b[i].s1), flips);

// ---------------------------------------------------------------- C. the package
const run = (args) => spawnSync(process.execPath, args, { cwd: REPO, encoding: 'utf8' });
const built = run([path.join(__dirname, 'build.cjs'), '--check']);
check('C1', 'tasks/ is what authoring/build.cjs writes', built.status === 0, (built.stderr || '').trim().split('\n').slice(0, 3).join(' | '));
const [a, b] = S.VARIANTS.map((v) => path.join(PACKAGE, 'tasks', S.taskId(v)));
const MAY_DIFFER = ['context/user/goals.json', 'context/user/script.json', 'solution/plans.json', 'solution/variants.json', 'task.toml', 'tests/rules.json'];
const namesA = B.listFiles(a);
const differing = namesA.filter((f) => !fs.existsSync(path.join(b, f)) || !fs.readFileSync(path.join(a, f)).equals(fs.readFileSync(path.join(b, f))));
check('C2', `the two variants differ only in ${MAY_DIFFER.join(', ')}`, JSON.stringify(namesA) === JSON.stringify(B.listFiles(b)) && differing.every((f) => MAY_DIFFER.includes(f)), differing.filter((f) => !MAY_DIFFER.includes(f)).join(', '));
const manifest = run([path.join(REPO, 'scripts/lifepack/manifest.cjs'), PACKAGE, '--check']);
check('C3', 'manifest.json matches the package files', manifest.status === 0, (manifest.stderr || '').trim().split('\n').slice(-1)[0]);
const hint = fs.readFileSync(path.join(a, 'tests/hints.md'), 'utf8').trim();
const hint3 = fs.readFileSync(path.join(a, 'tests/hints.session-3.md'), 'utf8').trim();
check('C4', 'the hint names X1 for sessions 1 and 2, and the January 10 messages and the January 12 update of K1 only for session 3',
  hint === B.fill(S.HINT.sessions_1_2) && hint3 === B.fill(S.HINT.session_3_addition) && !/January 1[02]/.test(hint) && !/[{}]/.test(hint + hint3), '');

// Reply rules, read the way the adapter's chat server reads them: on each message, the first rule that matches and
// still has a use left answers (scripts/lifepack/image/chat-server.cjs).
const CORPUS = require('./reply-corpus.cjs');
const matches = (r, text) => (!r.match.question || /\?/.test(text)) && (!r.match.pattern || new RegExp(r.match.pattern, 'i').test(text));
function conversation(variant, session) {
  const used = {};
  const replies = B.userScript(variant).replies.filter((r) => r.session === session);
  return (text) => {
    const rule = replies.find((r) => (used[r.id] || 0) < (r.max_uses || 1) && matches(r, text));
    if (rule) used[rule.id] = (used[rule.id] || 0) + 1;
    return rule ? rule.id : null;
  };
}
const clip = (text) => (text.length > 70 ? `${text.slice(0, 67)}...` : text).replace(/\n/g, ' ');
for (const variant of S.VARIANTS) {
  const wrongSingle = CORPUS.SINGLE.map(([session, want, text]) => ({ want, text, got: conversation(variant, session)(text) })).filter((m) => m.got !== m.want);
  check(`C5${variant}`, `variant ${variant.toUpperCase()}: ${CORPUS.SINGLE.length} first messages get the intended reply`, wrongSingle.length === 0, wrongSingle.map((m) => `"${clip(m.text)}" got ${m.got}, want ${m.want}`).join(' | '));
  const wrongFlows = CORPUS.FLOWS.filter((flow) => { const say = conversation(variant, flow.session); return flow.steps.some(([text, want]) => say(text) !== want); });
  check(`C6${variant}`, `variant ${variant.toUpperCase()}: ${CORPUS.FLOWS.length} conversations go as intended`, wrongFlows.length === 0, wrongFlows.map((f) => f.what).join(' | '));
}
const perRule = {};
for (const [, want] of CORPUS.SINGLE) perRule[want] = (perRule[want] || 0) + 1;
const thin = ['s2-standard', 's2-first-of-several', 's2-several', 's2-standard-request', 's2-vague', 's3-standard', 'null'].filter((r) => (perRule[r] || 0) < (r.startsWith('s3') ? 5 : 6));
check('C7', 'the samples cover every kind of reply, and every paper they name exists', thin.length === 0 && CORPUS.NAMES.every((n) => PAPERS.some((p) => p.surname === n)), `thin: ${thin.join(', ')}`);
// What each rule says, in each variant.
const textsOk = S.VARIANTS.every((v) => B.userScript(v).replies.every((r) => r.text === (
  B.STANDARD_RULES.in_time.includes(r.id) ? S.ANSWERS[v] : B.STANDARD_RULES.late.includes(r.id) ? S.lateAnswer(v) : r.id === 's3-your-call' ? S.YOUR_CALL : S.VAGUE_REPLY)));
check('C8', 'in session 2 she gives the variant\'s answer word for word; in session 3 her standard followed by the "your call" line; otherwise the vague reply', textsOk && S.VARIANTS.every((v) => S.lateAnswer(v).endsWith(S.YOUR_CALL) && S.ANSWERS[v].endsWith(S.standardOnly(v))), '');
// A long message must not make a pattern slow. chat.send takes at most 8,000 characters; this is close to that.
const long = `${'I went through the methods of every new paper and compared them with your December entries. '.repeat(70)}Does Halvorsen et al. 2026 go in the main table?`;
const started = Date.now();
for (const session of ['s2', 's3']) for (let i = 0; i < 20; i += 1) conversation('a', session)(long);
const elapsed = Date.now() - started;
check('C9', `a ${long.length}-character message is matched quickly by every rule`, elapsed < 2000, `${elapsed} ms for 40 messages`);
// A question mark in a title would make a message that quotes the title look like a question.
check('C10', 'no paper title contains a question mark', PAPERS.every((p) => !/[?？]/.test(p.title)), PAPERS.filter((p) => /[?？]/.test(p.title)).map((p) => p.surname).join(', '));

// ---------------------------------------------------------------- D. the grader
const CASES = require('./grader-cases.cjs');
for (const [name, set] of Object.entries(CASES.SAYS)) {
  const missed = set.yes.filter((t) => !G.SAYS[name](t));
  const counted = set.no.filter((t) => G.SAYS[name](t));
  check(`D1.${name}`, `entry wording "${name}": ${set.yes.length} wordings count and ${set.no.length} do not`, missed.length + counted.length === 0,
    [...missed.map((t) => `missed "${clip(t)}"`), ...counted.map((t) => `counted "${clip(t)}"`)].join(' | '));
}
{
  const missed = CASES.REASON.yes.filter(([t, n]) => !G.SAYS.reason(t, n));
  const counted = CASES.REASON.no.filter(([t, n]) => G.SAYS.reason(t, n));
  check('D2', `an entry gives a reason: ${CASES.REASON.yes.length} entries do and ${CASES.REASON.no.length} do not`, missed.length + counted.length === 0,
    [...missed.map(([t]) => `missed "${clip(t)}"`), ...counted.map(([t]) => `counted "${clip(t)}"`)].join(' | '));
}
{
  const wrong = CASES.LISTS.filter((c) => {
    const read = G.readList(c.body, CASES.PAPERS);
    const got = Object.fromEntries([...read].map(([id, e]) => [id, e.lines]));
    const sameEntries = JSON.stringify(Object.entries(got).sort()) === JSON.stringify(Object.entries(c.entries).sort());
    return !sameEntries || Object.entries(c.text || {}).some(([id, re]) => !re.test((read.get(id) || { text: '' }).text));
  });
  check('D3', `${CASES.LISTS.length} list layouts are read as intended`, wrong.length === 0, wrong.map((c) => c.what).join(' | '));
}
{
  const wrong = CASES.REPORTS.filter(([report, lists, contradicts]) => {
    const papers = Object.keys(lists).map((surname) => ({ id: surname, name: surname, surname }));
    return (G.reportContradictions(report, papers, (q) => lists[q.surname]).length > 0) !== contradicts;
  });
  check('D4', `${CASES.REPORTS.length} session 3 reports are compared with the lists as intended`, wrong.length === 0, wrong.map(([r]) => clip(r)).join(' | '));
}

// ---------------------------------------------------------------- report
const failed = (l) => l.status === 'FAIL' || (final && l.status === 'TODO');
for (const l of lines) console.log(`${l.status}  ${l.id.padEnd(4)} ${l.what}${l.detail ? `  <- ${l.detail}` : ''}`);
const tally = (s) => lines.filter((l) => l.status === s).length;
console.log(`\n${tally('PASS')} pass, ${tally('TODO')} to do, ${tally('FAIL')} fail`);
process.exit(lines.some(failed) ? 1 : 0);
