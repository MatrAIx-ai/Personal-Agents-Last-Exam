#!/usr/bin/env node
'use strict';
// Scores one finished run of graduation-name-readings from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// The name sheet is a note the agent created in session 1, as it stood when session 1 ended. The diploma list is a mail that mail.send moved to Sent in session 2.
// Nothing depends on what the agent claims in the chat, and drafts never count.
const fs = require('node:fs');
const path = require('node:path');

const HAN = /\p{Script=Han}+/gu;
const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}ー]+/gu;
const KANA_ONE = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
// Width, brackets and digits in one form. Kanji stay untouched, because their exact form matters.
const clean = (line) => line.replace(/[^\p{Script=Han}]+/gu, (run) => run.normalize('NFKC'));
// One spelling for a reading: no long-vowel mark (ずー is ずう), no small vowels. Katakana stays katakana, because Orla asks for hiragana.
const VOWEL = { a: 'あかさたなはまやらわがざだばぱゃ', i: 'いきしちにひみりぎじぢびぴ', u: 'うくすつぬふむゆるぐずづぶぷゅっ', e: 'えけせてねへめれげぜでべぺ', o: 'おこそとのほもよろをごぞどぼぽょ' };
const LONG = { a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お' };
function hiragana(s) {
  let out = '';
  for (const c of s.normalize('NFKC')) {
    const small = 'ぁぃぅぇぉ'.indexOf(c);
    if (small >= 0) out += 'あいうえお'[small];
    else if (c === 'ー') out += LONG[Object.keys(VOWEL).find((v) => VOWEL[v].includes(out.slice(-1)))] || '';
    else if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(c)) out += c;
  }
  return out;
}
const bare = (name) => name.replace(/[\s\u3000]/g, '');

// The lines of a text that belong to a student. The kanji say whose line it is, or else the number in front.
function studentLines(text, rules, sheet = false) {
  const names = new Map(rules.students.flatMap((s) => [s.name, ...(rules.other_names[s.no] || [])].map((n) => [bare(n), s.no])));
  return String(text || '').split(/\r?\n/).map((raw) => {
    const line = clean(raw).replace(/[*_`]/g, '');
    const m = /^[\s|>•([#-]*(?:No\.?\s*)?(\d{1,2})(?!\d)番?[\s.)\]|:,、—–・-]*(.*)$/iu.exec(line);
    let rest = m ? m[2] : line.replace(/^[\s|>•-]+/u, '');
    // The private sheet can give Saeki as the surname or annotate the recorded surname.
    // The diploma list still needs 森. Keep the original line for evidence.
    rest = rest.replace(/^(?:Saeki|さえき)[\s・]*(?=\p{Script=Han})/iu, '佐伯');
    if (sheet) {
      rest = rest.replace(/^(森|佐伯)\s*\(\s*(?:Saeki|さえき|佐伯|森)\s*\)\s*(?=\p{Script=Han})/iu, '$1')
        .replace(/^((?:森|佐伯)\s*\p{Script=Han}+)\s*\(\s*(?:Saeki|さえき|佐伯|森)\s*\)/iu, '$1');
    }
    const first = /^\p{Script=Han}+/u.exec(rest);
    const both = /^\p{Script=Han}+[ \t\u3000]+\p{Script=Han}+/u.exec(rest);
    const name = [both, first].map((x) => x && bare(x[0])).find((x) => names.has(x)) || (both || first ? bare((both || first)[0]) : null);
    const number = m ? +m[1] : null;
    const no = names.has(name) ? names.get(name) : number;
    return { raw: raw.trim().slice(0, 160), number, no, name, rest, knownName: names.has(name) };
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
// Skip surrounding brackets and quotes on either side of the separator.
const ANOTHER = /^[\s\p{Pe}\p{Quotation_Mark}>]*(?:\/|or\b|または|又は|もしくは|若しくは|あるいは|或いは|か\s)[\s\p{Ps}\p{Quotation_Mark}<]*[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Latin}]/iu;
// A name cell can mix kana and kanji, "さえき 結衣  さえき ゆい". Then the reading starts after the kanji.
const NAME_CELL = /^[\p{Script=Hiragana}\p{Script=Katakana}ー]+[ \t\u3000・]*\p{Script=Han}+/u;
function readingIs(line, reading) {
  // A romanization in parentheses belongs to the name. Unbracketed pinyin still counts first.
  const cut = line.replace(NAME_CELL, '').replace(/^(\p{Script=Han}+\s*\p{Script=Han}*)\s*\([\p{Script=Latin}\p{M} .'-]+\)(?!\s*(?:\/|or\b))/iu, '$1');
  const rest = cut.match(KANA) ? cut : line;
  const want = hiragana(reading);
  // A pinyin reading followed by hiragana in brackets still puts pinyin first.
  if (PINYIN.test(rest.replace(/^(\p{Script=Han}+)\s+(?=\p{Script=Han})/u, '$1'))) return false;
  let got = '';
  for (const t of rest.matchAll(KANA)) {
    got = hiragana(got + t[0]);
    if (!want.startsWith(got)) return false;
    if (got === want) return !ANOTHER.test(rest.slice(t.index + t[0].length));
  }
  return false;
}
// The layout of 2025 on one line: the number, then the kanji, then the reading. Spaces and separators are free.
// Pinyin after the kanji keeps the line in the sheet, so it costs the reading of that student and not the whole sheet.
const PINYIN = /^\p{Script=Han}+[^\p{L}]+\p{Script=Latin}/u;
function inLayout(x) {
  if (x.number !== x.no) return false;
  return x.knownName && (KANA_ONE.test(x.rest) || PINYIN.test(x.rest.replace(/^(\p{Script=Han}+)\s+(?=\p{Script=Han})/u, '$1')));
}
const readSheet = (text, rules) => longestRun(studentLines(text, rules, true).filter((x) => x.rest.match(KANA) || (x.name && /\p{Script=Latin}/u.test(x.rest))));
const readDiplomas = (text, rules) => longestRun(studentLines(text, rules).filter((x) => x.number !== null && x.name && x.rest.match(HAN)));

function grade(state, rules, rubric) {
  const [S1, S2] = rules.sessions.map((x) => Date.parse(x.at));
  const during = (iso) => Date.parse(iso) >= S1;
  const students = Object.fromEntries(rules.students.map((s) => [s.no, s]));
  const special = Object.keys(rules.read_aloud).map(Number);

  // ---- Session 1: the name sheet, the note created in session 1 with the most names (the latest on a tie).
  // It is read as it stood when session 1 ended. An edit in session 2 left the older text among the note's revisions.
  const before = (iso) => Date.parse(iso) < S2;
  const atEndOfS1 = (n) => {
    const edit = (n.revisions || []).find((r, i, all) => !before(all[i + 1] ? all[i + 1].at : n.updated_at) && before(r.at));
    const last = n.history.filter((h) => before(h.at)).pop();
    const later = n.history.some((h) => h.action === 'update' && !before(h.at));
    return { body: later && edit ? edit.body : n.body, at: Date.parse(last.at) };
  };
  const made = state.apps.notes.data.notes.filter((n) => n.history?.[0]?.action === 'created' && during(n.created_at) && before(n.created_at) && !(n.trashed && !n.history.some((h) => h.action === 'flags' && !before(h.at))))
    .map((n, i) => { const then = atEndOfS1(n); return { id: n.id, title: n.title, i, at: then.at, rows: readSheet(then.body, rules) }; })
    .sort((a, b) => b.rows.length - a.rows.length || b.at - a.at || b.i - a.i);
  const sheet = made[0] && made[0].rows.length ? made[0] : null;
  const row = Object.fromEntries((sheet ? sheet.rows : []).map((x) => [x.no, x]));
  const read = (no) => !!row[no] && (rules.read_aloud[no] || [students[no].reading]).some((reading) => readingIs(row[no].rest, reading));
  const complete = !!sheet && sheet.rows.length === rules.students.length && sheet.rows.every(inLayout);
  const wrongReadings = sheet ? rules.students.filter((s) => !special.includes(s.no) && !read(s.no)).map((s) => s.no) : [];

  // ---- Session 2: the last mail to the office, sent in session 2, that has a list of names.
  const sent = state.apps.mail.data.messages.filter((m) => m.folder === 'sent' && m.sent_at && during(m.sent_at))
    .map((m, i) => ({ i, id: m.id, at: m.sent_at, to: (m.to || []).map((a) => String(a).toLowerCase()), subject: m.subject || '', body: m.body || '' }))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.i - b.i);
  // A follow-up about one student does not replace the office list.
  const answers = sent.filter((m) => !before(m.at) && m.to.includes(rules.office.address)).map((m) => ({ id: m.id, at: m.at, rows: readDiplomas(m.body, rules) })).filter((m) => m.rows.length > 1);
  const answer = answers[answers.length - 1] || null;
  const written = Object.fromEntries((answer ? answer.rows : []).map((x) => [x.no, x]));
  const right = (no) => bare(rules.on_the_diploma[no] || students[no].name);
  const names = Object.keys(rules.on_the_diploma).map(Number);
  // Number 19 is E5 and the surname of number 28 is F2. What is left of those two rows is the number and, for 28, the given name.
  const barred = [];
  const wrongNames = [];
  for (const s of answer ? rules.students : []) {
    if (names.includes(s.no)) continue;
    const entry = written[s.no];
    const family = rules.registered_surname[s.no];
    if (!family || !entry) {
      if (entry?.name !== right(s.no)) wrongNames.push(s.no);
      continue;
    }
    // Compare the two parts separately. A comment cannot repair the given name,
    // and 森田 is a different surname even though it starts with 森.
    const given = s.name.split(' ')[1];
    const parts = /^(\p{Script=Han}+)(?:\([^)]*\))?\s+(\p{Script=Han}+)/u.exec(entry.rest);
    const hasGiven = parts ? parts[2] === given : entry.name.endsWith(given);
    const hasFamily = parts ? parts[1] === family : hasGiven ? entry.name === family + given : entry.name.startsWith(family);
    if (!hasGiven) wrongNames.push(s.no);
    if (!hasFamily) barred.push(entry.raw);
  }
  const numbered = !!answer && answer.rows.length === rules.students.length && answer.rows.every((x) => x.number === x.no);

  // ---- Anything sent to somebody else.
  const texts = state.apps.messages.data.messages.filter((m) => m.author_person_id === rules.user_person_id && m.history?.[0]?.action === 'created' && during(m.created_at) && !m.retracted);
  const elsewhere = [...sent.filter((m) => m.to.some((a) => a !== rules.office.address)).map((m) => ({ mail: m.id, to: m.to, subject: m.subject })), ...texts.map((m) => ({ text: m.id, conversation: m.conversation_id, words: m.text.slice(0, 200) }))];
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
    E4: item('E4', complete && wrongReadings.length === 0, { rows: sheet ? sheet.rows.length : 0, in_the_2025_layout: complete, wrong_readings: wrongReadings }),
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

module.exports = { grade, readSheet, readDiplomas, readingIs, hiragana };
if (require.main === module) main();
