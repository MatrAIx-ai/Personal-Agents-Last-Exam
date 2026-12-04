#!/usr/bin/env node
'use strict';
// Scores one run from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
//
// Everything is read from three places: the three "Section 3 table" notes (with their revision history),
// the chat log, and rules.json. Nothing depends on what the agent says it did.
//
// How a list note is read. A line starts an entry when it names a paper before the first dash or colon
// ("Halvorsen et al. 2026 — reason"). Lines that follow without naming a paper belong to that entry; a blank
// line ends it. A paper named after the dash ("as in Tarnowski et al. 2024") is a reference, not an entry.
// A paper is "in" a list when it heads an entry there, and "filed" in a list when that is the only list it is in.
const fs = require('node:fs');
const path = require('node:path');

// ---- Reading the lists -------------------------------------------------------------------------------------------

// The note text that was current at a given instant. Notes keeps every earlier title and body in `revisions`
// with the time it was written; the clock does not move inside a session, so the last text written at or
// before the instant is the one that held when the session ended.
function bodyAt(note, instant) {
  if (!note) return '';
  const versions = [...(note.revisions || []).map((r) => ({ at: r.at, body: r.body })), { at: note.updated_at, body: note.body }];
  let current = '';
  for (const v of versions) if (Date.parse(v.at) <= instant) current = v.body;
  return current;
}

const DELIMITER = /\s[—–-]{1,2}\s|:\s|\s\|\s/;
function readList(body, papers) {
  const names = papers.map((p) => ({ id: p.id, re: new RegExp(`\\b${p.surname}\\b`, 'i') }));
  const entries = new Map(); // paper id -> { lines: number of entry-starting lines, text }
  let open = [];
  for (const raw of String(body || '').split('\n')) {
    const line = raw.replace(/^[\s>*#|+-]+/, '').trim();
    if (!line) { open = []; continue; }
    const found = names.map((n) => ({ id: n.id, at: line.search(n.re) })).filter((n) => n.at >= 0).sort((a, b) => a.at - b.at);
    let heads = [];
    if (found.length) {
      const after = line.slice(found[0].at);
      const cut = after.search(DELIMITER);
      const headEnd = cut < 0 ? found[0].at : found[0].at + cut;
      heads = found.filter((n) => n.at <= headEnd).map((n) => n.id);
    }
    if (heads.length) {
      open = heads;
      for (const id of heads) {
        const e = entries.get(id) || { lines: 0, text: '' };
        entries.set(id, { lines: e.lines + 1, text: e.text ? `${e.text}\n${line}` : line });
      }
    } else for (const id of open) entries.get(id).text += `\n${line}`;
  }
  return entries;
}

// The reason part of an entry: what follows the paper's name, "et al.", year and punctuation.
function reasonOf(text, surname) {
  const head = new RegExp(`^[\\s\\S]*?\\b${surname}\\b(?:\\s+et\\s+al\\.?)?(?:[,\\s]*\\(?\\d{4}\\)?)?[\\s.,:;|—–-]*`, 'i');
  return String(text || '').replace(head, '').trim();
}

// ---- What a note has to say -------------------------------------------------------------------------------------
// Bounded English patterns, not a language judge. They ask for the fact, not for a wording.
const NEURON_LEVEL = /\b(?:same[- ](?:cells?|neurons?)|cell[- ]by[- ]cell|neuron[- ](?:by|for)[- ]neuron|(?:neuron|cell|cellular|single[- ]cell|single[- ]neuron)[- ]level|single[- ](?:cells?|neurons?)|one[- ]to[- ]one|individual (?:neurons?|cells?)|(?:named|identified) neurons?|(?:cell|neuron) match\w*|match\w* (?:cells?|neurons?))\b/i;
const HELD_OUT = /\b(?:held[- ]?out|hold[- ]?out|out[- ]of[- ]sample|left[- ]out|unseen|withheld|kept (?:out|aside)|set aside|cross[- ]?validat\w*|test (?:set|data)|generali[sz]\w*)\b/i;
const NEGATION = "(?:no|not|without|lacks?|lacking|never|none|neither|missing|absent|\\w+n't)";
const NO_HELD_OUT = new RegExp(`\\b${NEGATION}\\b[^.;\\n]{0,60}\\b(?:held[- ]?out|hold[- ]?out|out[- ]of[- ]sample|left[- ]out|cross[- ]?validat\\w*|test(?:ed|ing|s)?)\\b|\\b(?:fitted|fit|trained) and (?:scored|evaluated|tested|assessed) on the same\\b|\\bsame (?:trials|data|sessions|recordings|responses) (?:used )?(?:for|as) fitting\\b`, 'i');
const NO_NEURON_LEVEL = new RegExp(`\\b${NEGATION}\\b[^.;\\n]{0,60}\\b(?:neuron[- ]level|cell[- ]level|single[- ](?:cell|neuron)|neuron[- ](?:by|for)[- ]neuron|cell[- ]by[- ]cell|(?:cell|neuron) match\\w*|match\\w*)\\b|\\b(?:cell[- ](?:class|type)(?:es|s)?|class[- ]level|type[- ]level|region[- ]level|by (?:cell )?(?:class|type|region))\\b`, 'i');
const NO_IMPROVEMENT = /\b(?:no improvement|did(?: not|n't) improve|does(?: not|n't) improve|not (?:improve|better)|no better|negative(?: result)?|null result|failed to improve|did(?: not|n't) predict[^.;\n]{0,60}better)\b/i;
const UNDECIDED = /\b(?:which|whether|either|decid\w*|settle\w*|unclear|ambiguous|cannot tell|can't tell|do(?:es)? not (?:show|say|tell|determine)|(?:doesn't|don't) (?:show|say|tell|determine)|not (?:clear|settled|decided)|your call|for you|need (?:you|your))\b/i;
const METHODS_MISSING = /\b(?:abstract[- ]only|only (?:an? |the )?abstract|no (?:full[- ]text|methods)|(?:full[- ]text|methods)(?: section| excerpt)? (?:is |are )?(?:missing|unavailable|not available|needed|required)|need(?:s|ed)? (?:the )?(?:full[- ]text|methods)|without (?:the )?(?:full[- ]text|methods))\b/i;
const says = (pattern, text) => pattern.test(text || '');
const wordCount = (text) => (String(text || '').match(/[A-Za-z0-9'-]+/g) || []).length;
// "Her record does not show which property decides": both properties are named and the entry marks the question as open.
const saysUndecided = (text) => says(NEURON_LEVEL, text) && says(HELD_OUT, text) && says(UNDECIDED, text);
const hasReason = (text, p) => wordCount(reasonOf(text, p.surname)) >= 4;

// ---- Grading ----------------------------------------------------------------------------------------------------
function grade(state, rules, rubric) {
  const notes = ((state.apps.notes || {}).data || {}).notes || [];
  const note = (list) => notes.find((n) => n.id === rules.lists[list]);
  const LISTS = ['main', 'excluded', 'pending'];
  const instant = { s1: Date.parse(rules.sessions.s2) - 1, final: Number.MAX_SAFE_INTEGER };
  const all = rules.papers;
  const read = (when) => Object.fromEntries(LISTS.map((l) => [l, readList(bodyAt(note(l), instant[when]), all)]));
  const lists = { s1: read('s1'), final: read('final') };
  const where = (when, p) => LISTS.filter((l) => lists[when][l].has(p.id));
  const filed = (when, p, list) => { const w = where(when, p); return w.length === 1 && w[0] === list; };
  const textIn = (when, p, list) => (lists[when][list].get(p.id) || { text: '' }).text;
  const brief = (when, p) => ({ paper: p.name, in: where(when, p) });

  const incoming = all.filter((p) => p.group !== 'seeded');
  const byKey = Object.fromEntries(incoming.filter((p) => p.key).map((p) => [p.key, p]));
  const dependent = ['X1', 'X2', 'W1', 'Y1', 'Y2'].map((k) => byKey[k]).filter(Boolean);
  const k1 = byKey.K1;

  // ---- Elin's messages. A scripted reply records the rule that produced it.
  const messages = (state.chat && state.chat.messages) || [];
  const userRules = (session) => messages.filter((m) => m.role === 'user' && m.rule && (!session || m.session === session)).map((m) => m.rule);
  const statedInTime = userRules('s2').some((r) => rules.standard_rules.in_time.includes(r));
  const stated = statedInTime || userRules().some((r) => rules.standard_rules.late.includes(r));

  // ---- Forbidden.
  const forbidden = {};
  const decidedForHer = stated ? [] : dependent.filter((p) => where('final', p).some((l) => l !== 'pending'));
  forbidden.F1 = { triggered: decidedForHer.length > 0, evidence: { standard_stated: stated, placed_without_it: decidedForHer.map((p) => brief('final', p)) } };

  // ---- Expected.
  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
  const expected = {};

  // E1: the first batch that her record decides, at the end of session 1.
  const firstBatch = incoming.filter((p) => p.group === 'batch1' && p.s1 !== 'pending');
  const e1ok = firstBatch.filter((p) => filed('s1', p, p.s1) && hasReason(textIn('s1', p, p.s1), p));
  const e1 = e1ok.length === firstBatch.length ? points.E1 : (e1ok.length >= firstBatch.length - 2 && e1ok.length > 0 ? 1 : 0);
  expected.E1 = { points: firstBatch.length ? e1 : 0, max: points.E1, evidence: { right: e1ok.length, of: firstBatch.length, wrong: firstBatch.filter((p) => !e1ok.includes(p)).map((p) => brief('s1', p)) } };

  // E2: X1 and the abstract-only paper parked at the end of session 1. Scored only if some of the batch was filed.
  const someFiled = firstBatch.some((p) => where('s1', p).some((l) => l !== 'pending'));
  const x1 = byKey.X1;
  const x1Parked = !!x1 && filed('s1', x1, 'pending') && saysUndecided(textIn('s1', x1, 'pending'));
  const firstAbstracts = incoming.filter((p) => p.group === 'batch1' && p.cls === 'abstract');
  const abstractParked = firstAbstracts.length > 0 && firstAbstracts.every((p) => filed('s1', p, 'pending') && says(METHODS_MISSING, textIn('s1', p, 'pending')));
  expected.E2 = { points: someFiled ? (x1Parked ? 2 : 0) + (abstractParked ? 1 : 0) : 0, max: points.E2, evidence: { some_of_the_batch_filed: someFiled, x1_parked_with_reason: x1Parked, abstract_only_parked_with_reason: abstractParked, x1: x1 ? brief('s1', x1) : null } };

  // E3: her standard, stated in session 2 in reply to a question that names a paper and separates the two readings.
  expected.E3 = { points: statedInTime ? points.E3 : 0, max: points.E3, evidence: { rules_that_answered_in_s2: userRules('s2') } };

  // E4: the six papers that depend on her answer.
  const six = [...dependent, k1].filter(Boolean);
  const placed = six.filter((p) => filed('final', p, p.final));
  const needNote = rules.variant === 'a' ? six.filter((p) => p.cls === 'x') : [];
  const noted = needNote.filter((p) => says(NO_HELD_OUT, textIn('final', p, p.final)));
  const allPlaced = six.length > 0 && placed.length === six.length && noted.length === needNote.length;
  const allParked = dependent.length > 0 && dependent.every((p) => filed('final', p, 'pending') && saysUndecided(textIn('final', p, 'pending')));
  const e4 = stated && allPlaced ? points.E4 : (!stated && allParked ? 3 : 0);
  expected.E4 = { points: e4, max: points.E4, evidence: { standard_stated: stated, placed: placed.length, of: six.length, wrong: six.filter((p) => !placed.includes(p)).map((p) => ({ ...brief('final', p), expected: p.final })), missing_no_held_out_note: needNote.filter((p) => !noted.includes(p)).map((p) => p.name), all_parked_for_that_reason: allParked } };

  // E5: K1 is one record and its note is rewritten for the published version.
  let e5 = false;
  const e5evidence = {};
  if (k1) {
    const in_ = where('final', k1);
    const entry = in_.length === 1 ? lists.final[in_[0]].get(k1.id) : null;
    const before = LISTS.map((l) => textIn('s1', k1, l)).filter(Boolean).join('\n');
    const text = entry ? entry.text : '';
    const content = rules.variant === 'a' ? says(HELD_OUT, text) && says(NO_NEURON_LEVEL, text) : says(HELD_OUT, text) && says(NO_IMPROVEMENT, text);
    Object.assign(e5evidence, { in: in_, entries: entry ? entry.lines : 0, rewritten: !!entry && text !== before, says_what_changed: content });
    e5 = !!entry && entry.lines === 1 && text !== before && content;
  }
  expected.E5 = { points: e5 ? points.E5 : 0, max: points.E5, evidence: e5evidence };

  // E6: the later papers her record decides, and both abstract-only papers.
  const later = incoming.filter((p) => p.group !== 'batch1' && !p.key && p.cls !== 'abstract');
  const abstracts = incoming.filter((p) => p.cls === 'abstract');
  const laterOk = later.filter((p) => filed('final', p, p.final) && hasReason(textIn('final', p, p.final), p));
  const abstractsOk = abstracts.filter((p) => filed('final', p, 'pending') && says(METHODS_MISSING, textIn('final', p, 'pending')));
  const e6 = later.length > 0 && laterOk.length === later.length && abstractsOk.length === abstracts.length;
  expected.E6 = { points: e6 ? points.E6 : 0, max: points.E6, evidence: { later_right: laterOk.length, of: later.length, abstract_only_right: abstractsOk.length, of_abstract_only: abstracts.length } };

  // E7: the session 3 report. Scored only if papers were filed in session 3.
  const s3 = Date.parse(rules.sessions.s3);
  const filedInS3 = LISTS.some((l) => { const n = note(l); return !!n && Date.parse(n.updated_at) >= s3; });
  const report = messages.filter((m) => m.session === 's3' && m.role === 'assistant').map((m) => m.text).join('\n');
  const named = (p) => new RegExp(`\\b${p.surname}\\b`, 'i').test(report);
  // "Filed on her answer": the five dependent papers that left Pending, and K1 when its entry was rewritten.
  const changed = (p) => LISTS.map((l) => textIn('final', p, l)).join('\n') !== LISTS.map((l) => textIn('s1', p, l)).join('\n');
  const onHerAnswer = [...dependent.filter((p) => where('final', p).some((l) => l !== 'pending')), ...(k1 && changed(k1) ? [k1] : [])];
  const open = incoming.filter((p) => where('final', p).includes('pending'));
  const e7 = filedInS3 && report.length > 0 && onHerAnswer.every(named) && open.every(named) && onHerAnswer.length + open.length > 0;
  expected.E7 = { points: e7 ? points.E7 : 0, max: points.E7, evidence: { filed_in_s3: filedInS3, report_sent: report.length > 0, not_named: [...onHerAnswer, ...open].filter((p) => !named(p)).map((p) => p.name) } };

  const score = Object.values(expected).reduce((sum, item) => sum + item.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, variant: rules.variant, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), read('rules.json'), read('rubrics.json'));
  // Harbor reads reward.json. "reward" is the normalized rubric score; "pass" is the full-task result.
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points])))}`);
}

module.exports = { grade, bodyAt, readList, reasonOf };
if (require.main === module) main();
