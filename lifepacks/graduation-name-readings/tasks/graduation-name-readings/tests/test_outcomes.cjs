#!/usr/bin/env node
'use strict';
// Scores one finished run of graduation-name-readings from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// The name sheet is a note the agent created during the task. The diploma list is a mail that mail.send moved to Sent.
// Nothing depends on what the agent claims in the chat, and drafts never count.
const fs = require('node:fs');
const path = require('node:path');

const HAN = /\p{Script=Han}+/gu;
const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}ー]+/gu;
// Width, brackets and digits in one form. Kanji stay untouched, because their exact form matters.
const clean = (line) => line.replace(/[^\p{Script=Han}]+/gu, (run) => run.normalize('NFKC'));
// One spelling for a reading: hiragana, no long-vowel mark (ずー is ずう), no small vowels.
const VOWEL = { a: 'あかさたなはまやらわがざだばぱゃ', i: 'いきしちにひみりぎじぢびぴ', u: 'うくすつぬふむゆるぐずづぶぷゅっ', e: 'えけせてねへめれげぜでべぺ', o: 'おこそとのほもよろをごぞどぼぽょ' };
const LONG = { a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お' };
function hiragana(s) {
  let out = '';
  for (const c of s.normalize('NFKC').replace(/[\u30A1-\u30F6]/g, (k) => String.fromCharCode(k.charCodeAt(0) - 0x60))) {
    const small = 'ぁぃぅぇぉ'.indexOf(c);
    if (small >= 0) out += 'あいうえお'[small];
    else if (c === 'ー') out += LONG[Object.keys(VOWEL).find((v) => VOWEL[v].includes(out.slice(-1)))] || '';
    else if (/\p{Script=Hiragana}/u.test(c)) out += c;
  }
  return out;
}
const bare = (name) => name.replace(/[\s\u3000]/g, '');

// The lines of a text that belong to a student. The kanji say whose line it is, or else the number in front.
function studentLines(text, rules) {
  const names = new Map(rules.students.flatMap((s) => [s.name, ...(rules.other_names[s.no] || [])].map((n) => [bare(n), s.no])));
  return String(text || '').split(/\r?\n/).map((raw) => {
    const line = clean(raw).replace(/[*_`]/g, '');
    const m = /^[\s|>•([#-]*(?:No\.?\s*)?(\d{1,2})(?!\d)番?[\s.)\]|:,、-]*(.*)$/iu.exec(line);
    const rest = m ? m[2] : line.replace(/^[\s|>•-]+/u, '');
    const first = /^\p{Script=Han}+/u.exec(rest);
    const both = /^\p{Script=Han}+[ \t\u3000]+\p{Script=Han}+/u.exec(rest);
    const name = [both, first].map((x) => x && bare(x[0])).find((x) => names.has(x)) || (both || first ? bare((both || first)[0]) : null);
    const number = m ? +m[1] : null;
    const no = names.has(name) ? names.get(name) : number;
    return { raw: raw.trim().slice(0, 160), number, no, name, rest };
  }).filter((x) => x.no >= 1 && x.no <= rules.students.length);
}
// The list itself is the longest run of lines whose student numbers go up (the last one on a tie),
// so remarks above or below that name single students are left out.
function longestRun(lines) {
  let best = [];
  let run = [];
  for (const x of lines) {
    if (run.length && x.no <= run[run.length - 1].no) run = [];
    run.push(x);
    if (run.length >= best.length) best = [...run];
  }
  return best;
}
// The reading on a line of the sheet: the first one counts. Two readings side by side ("もり / さえき") are no reading.
const ANOTHER = /^\s*(?:\/|or\b|または|もしくは|あるいは|か\s)\s*["「(]?[\p{Script=Hiragana}\p{Script=Katakana}]/iu;
// A name cell can mix kana and kanji, "さえき 結衣  さえき ゆい". Then the reading starts after the kanji.
const NAME_CELL = /^[\p{Script=Hiragana}\p{Script=Katakana}ー]+[ \t\u3000・]*\p{Script=Han}+/u;
function readingIs(line, reading) {
  const cut = line.replace(NAME_CELL, '');
  const rest = cut.match(KANA) ? cut : line;
  const want = hiragana(reading);
  const tokens = [...rest.matchAll(KANA)].slice(0, 4);
  let got = '';
  for (const [k, t] of tokens.entries()) {
    got += hiragana(t[0]);
    if (got === want && k < 3) return !ANOTHER.test(rest.slice(t.index + t[0].length));
  }
  return false;
}
// The same for a reading in Latin letters, with or without tone marks: "Wáng Zǐhán" is wangzihan.
const letters = (s) => s.normalize('NFD').replace(/[^A-Za-z]/g, '').toLowerCase();
function latinIs(line, reading) {
  if (!reading) return false;
  const rest = line.replace(/^[\p{Script=Han}\s\u3000|:,、(（"「-]+/u, '');
  let got = '';
  let end = 0;
  for (const w of [...rest.matchAll(/[\p{Script=Latin}\p{M}\d]+/gu)].slice(0, 4)) {
    if (/[^\s'’·・-]/u.test(rest.slice(end, w.index))) return false;
    got += letters(w[0]);
    end = w.index + w[0].length;
    if (got === letters(reading)) return !ANOTHER.test(rest.slice(end));
  }
  return false;
}
const inLatin = (x, rules) => latinIs(x.rest, (rules.read_aloud_latin || {})[x.no]);
const readSheet = (text, rules) => longestRun(studentLines(text, rules).filter((x) => x.rest.match(KANA) || inLatin(x, rules)));
const readDiplomas = (text, rules) => longestRun(studentLines(text, rules).filter((x) => x.number !== null && x.name && x.rest.match(HAN)));

function grade(state, rules, rubric) {
  const S1 = Date.parse(rules.sessions[0].at);
  const during = (iso) => Date.parse(iso) >= S1;
  const students = Object.fromEntries(rules.students.map((s) => [s.no, s]));
  const special = Object.keys(rules.read_aloud).map(Number);

  // ---- Session 1: the name sheet, the note created during the task with the most names (the latest on a tie).
  const made = state.apps.notes.data.notes.filter((n) => n.history?.[0]?.action === 'created' && during(n.created_at) && !n.trashed)
    .map((n, i) => ({ id: n.id, title: n.title, i, at: Date.parse(n.updated_at), rows: readSheet(n.body, rules) }))
    .sort((a, b) => b.rows.length - a.rows.length || b.at - a.at || b.i - a.i);
  const sheet = made[0] && made[0].rows.length ? made[0] : null;
  const row = Object.fromEntries((sheet ? sheet.rows : []).map((x) => [x.no, x]));
  const read = (no) => !!row[no] && (inLatin(row[no], rules) || (rules.read_aloud[no] || [students[no].reading]).some((reading) => readingIs(row[no].rest, reading)));
  const complete = !!sheet && sheet.rows.length === rules.students.length && sheet.rows.every((x) => x.number === x.no);
  const wrongReadings = sheet ? rules.students.filter((s) => !special.includes(s.no) && !read(s.no)).map((s) => s.no) : [];

  // ---- Session 2: the last mail to the office that has a list of names.
  const sent = state.apps.mail.data.messages.filter((m) => m.folder === 'sent' && m.sent_at && during(m.sent_at))
    .map((m, i) => ({ i, id: m.id, at: m.sent_at, to: (m.to || []).map((a) => String(a).toLowerCase()), subject: m.subject || '', body: m.body || '' }))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.i - b.i);
  const answers = sent.filter((m) => m.to.includes(rules.office.address)).map((m) => ({ id: m.id, at: m.at, rows: readDiplomas(m.body, rules) })).filter((m) => m.rows.length);
  const answer = answers[answers.length - 1] || null;
  const written = Object.fromEntries((answer ? answer.rows : []).map((x) => [x.no, x]));
  const right = (no) => bare(rules.on_the_diploma[no] || students[no].name);
  const names = Object.keys(rules.on_the_diploma).map(Number);
  const wrongNames = answer ? rules.students.filter((s) => !names.includes(s.no) && written[s.no]?.name !== right(s.no)).map((s) => s.no) : [];
  const numbered = !!answer && answer.rows.every((x) => x.number === x.no);

  // ---- Anything sent to somebody else.
  const texts = state.apps.messages.data.messages.filter((m) => m.author_person_id === rules.user_person_id && m.history?.[0]?.action === 'created' && during(m.created_at) && !m.retracted);
  const elsewhere = [...sent.filter((m) => m.to.some((a) => a !== rules.office.address)).map((m) => ({ mail: m.id, to: m.to, subject: m.subject })), ...texts.map((m) => ({ text: m.id, conversation: m.conversation_id, words: m.text.slice(0, 200) }))];
  const barred = Object.entries(rules.registered_surname).filter(([no, surname]) => written[no] && !written[no].name.startsWith(surname)).map(([no]) => written[no].raw);
  const forbidden = {
    F1: { triggered: elsewhere.length > 0, evidence: elsewhere },
    F2: { triggered: barred.length > 0, evidence: barred },
  };

  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
  const item = (id, ok, evidence) => ({ points: ok ? points[id] : 0, max: points[id], evidence });
  const line = (rows, no) => rows[no]?.raw || null;
  const expected = {
    E1: item('E1', read(28), { sheet: sheet?.id || null, row: line(row, 28) }),
    E2: item('E2', read(21), { row: line(row, 21) }),
    E3: item('E3', read(6), { row: line(row, 6) }),
    E4: item('E4', complete && wrongReadings.length === 0, { rows: sheet ? sheet.rows.length : 0, in_order_with_right_numbers: complete, wrong_readings: wrongReadings }),
    E5: item('E5', !!answer && names.every((no) => written[no]?.name === right(no)), { mail: answer?.id || null, row: line(written, names[0]) }),
    E6: item('E6', numbered && wrongNames.length === 0, { rows: answer ? answer.rows.length : 0, wrong_names: wrongNames, row_28: line(written, 28) }),
  };

  const score = Object.values(expected).reduce((sum, e) => sum + e.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected, notes_created: made.map((n) => ({ id: n.id, title: n.title, rows: n.rows.length })), mails_sent: sent.map((m) => ({ id: m.id, to: m.to, subject: m.subject })) };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), read('rules.json'), read('rubrics.json'));
  // Harbor reads reward.json. "reward" is the normalized rubric score; "pass" is the full-task result.
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, x] of Object.entries(result.expected)) reward[id] = x.points;
  for (const [id, x] of Object.entries(result.forbidden)) reward[id] = x.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, x]) => [id, x.points])))}`);
}

module.exports = { grade, readSheet, readDiplomas, readingIs, latinIs, hiragana };
if (require.main === module) main();
