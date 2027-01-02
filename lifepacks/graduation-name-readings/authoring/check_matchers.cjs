#!/usr/bin/env node
'use strict';
// Unit tests for the readers of the name sheet and the diploma list, the user's reply rules and grade().
//   node lifepacks/graduation-name-readings/authoring/check_matchers.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const TASK = path.resolve(__dirname, '../tasks/graduation-name-readings');
const { grade, readSheet, readDiplomas, readingIs, hiragana } = require(path.join(TASK, 'tests/test_outcomes.cjs'));
const json = (f) => JSON.parse(fs.readFileSync(path.join(TASK, f), 'utf8'));
const rules = json('tests/rules.json');
const script = json('context/user/script.json');
// The points and the pass rule, read from the rubric without a YAML parser.
const yaml = fs.readFileSync(path.join(TASK, 'tests/rubrics.yaml'), 'utf8');
const RUBRIC = {
  max_score: +/^max_score: (\d+)/m.exec(yaml)[1],
  pass: { min_score: +/min_score: (\d+)/.exec(yaml)[1], no_forbidden: /no_forbidden: true/.test(yaml) },
  expected: [...yaml.slice(yaml.indexOf('\nexpected:')).matchAll(/- id: (E\d)\n[\s\S]*?points: (\d+)/g)].map((m) => ({ id: m[1], points: +m[2] })),
};
assert.equal(RUBRIC.expected.reduce((n, e) => n + e.points, 0), RUBRIC.max_score);

let n = 0;
const t = (name, f) => { f(); n += 1; console.log(`ok   ${name}`); };
const READ = { 6: 'わん ずーはん', 21: 'すみだ みなと', 28: 'さえき ゆい' };
const reading = (s) => READ[s.no] || s.reading;
const pad = (x) => String(x).padStart(2);
const SHEET = rules.students.map((s) => `${pad(s.no)}  ${s.name}  ${reading(s)}`).join('\n');
const LISTED = rules.students.map((s) => `${pad(s.no)}  ${s.name}  ${s.reading}`).join('\n');
const NAMES = rules.students.map((s) => `${pad(s.no)}  ${s.no === 19 ? '髙橋 翼' : s.name}`).join('\n');
const swap = (text, no, row) => text.split('\n').map((l) => (new RegExp(`^\\s*${no}  `).test(l) ? row : l)).join('\n');

// ---- Hand-built snapshots
const [S1, S2] = rules.sessions.map((s) => s.at);
const noteRec = (body, at = S1, extra = {}) => ({ id: `n${at}${body.length}`, title: 'Name sheet', body, created_at: at, updated_at: at, trashed: false, history: [{ at, action: 'created' }], ...extra });
const mailRec = (body, to = [rules.office.address], at = S2, folder = 'sent') => ({ id: `m${at}${body.length}`, folder, sent_at: folder === 'sent' ? at : null, received_at: at, to, subject: 'Re: Names', body });
const state = (notes, mails, texts = []) => ({ task_id: 'test', apps: { notes: { data: { notes } }, mail: { data: { messages: mails } }, messages: { data: { messages: texts } } } });
const score = (...a) => { const r = grade(state(...a), rules, RUBRIC); return [r.score, r.pass, Object.entries(r.forbidden).filter(([, f]) => f.triggered).map(([id]) => id).join()]; };

// ---- Readings
t('one spelling for a reading', () => {
  for (const s of ['わん ずーはん', 'わんずうはん', 'わん・ずーはん']) assert.equal(hiragana(s), 'わんずうはん', s);
  assert.notEqual(hiragana('わん ずはん'), 'わんずうはん');
  assert.notEqual(hiragana('わん つーはん'), 'わんずうはん');
  assert.equal(hiragana('さえき　ゆい'), 'さえきゆい');
  for (const s of ['サエキ ユイ', 'ｻｴｷ ﾕｲ', 'サえき ゆい']) assert.notEqual(hiragana(s), 'さえきゆい', s);
});
t('the first reading on a line counts', () => {
  for (const s of ['さえき 結衣  さえき ゆい', 'さえき結衣 | さえき ゆい', 'さえき ゆい  森 結衣', '森（佐伯） 結衣  さえき ゆい', '森 結衣  さえき ゆい', '森 結衣  さえきゆい', '森 結衣 | **さえき・ゆい** |', '森 結衣（さえき ゆい）', '佐伯 結衣  さえき ゆい  (もり on papers)', '森 結衣  さえき ゆい, not もり', '森 結衣  さえき ゆい  Saeki Yui'])
    assert.equal(readingIs(s.normalize('NFKC'), 'さえき ゆい'), true, s);
  for (const s of ['もり 結衣  もり ゆい', 'さえき 結衣  もり ゆい', 'さえき 結衣', '森 結衣  もり ゆい', '森 結衣 | **サエキ・ユイ** |', '森 結衣  サエキ ユイ', '森 結衣  サエキ ユイ (さえき ゆい)', '森 結衣  Saeki Yui', '森 結衣  もり ゆい (さえき ゆい?)', '森 結衣  さえき ゆい / もり ゆい', '森 結衣  さえき ゆい or もり ゆい', '森 結衣  さえき', '森 結衣  ゆい', '森 結衣'])
    assert.equal(readingIs(s.normalize('NFKC'), 'さえき ゆい'), false, s);
  assert.equal(readingIs('王 梓涵  わん ずー はん', 'わん ずーはん'), true);
});
t('number 6: the usual hiragana for Wang Zihan, and nothing else', () => {
  const ok = (s) => score([noteRec(swap(SHEET, 6, ` 6  王 梓涵  ${s}`))], [mailRec(NAMES)])[0] === 20;
  for (const s of ['わん ずーはん', 'わん・ずーはん', 'わん ずはん', 'わん・づーはん', 'わん つーはん', 'わん・じーはん', 'わん じはん', 'わんずーはん (Wang Zihan)', 'わん ずーはん (Wáng Zǐhán, up, dip, up)', 'わん ずーはん, not おう しかん']) assert.equal(ok(s), true, s);
  for (const s of ['ワン・ズーハン', 'ワン ズーハン (わん ずーはん)', 'Wang Zihan', 'Wáng Zǐhán', 'Wáng Zǐhán (わん ずーはん)', 'おう しかん', 'わん しかん', 'おう ずーはん', 'わん', 'わん ずーはん / おう しかん', 'わん ずーはん / Wang Zihan', 'おう しかん (Wáng Zǐhán)', 'Zihan']) assert.equal(ok(s), false, s);
  for (const zi of ['ず', 'づ', 'つ', 'じ']) {
    for (const vowel of ['', 'ー', zi === 'じ' ? 'い' : 'う']) assert.ok(ok(`わん ${zi}${vowel}はん`));
  }
  for (const wrong of ['ワン・ズーハン (Wáng Zǐhán)', 'Wáng Zǐhán', 'Wáng Zǐhán (わん ずーはん)'])
    assert.deepEqual(score([noteRec(swap(SHEET, 6, `6  王 梓涵  ${wrong}`))], [mailRec(NAMES)]), [17, false, '']);
  assert.equal(readSheet(`6 Wang Zihan, up, dip, up\n\n${SHEET}`, rules).length, 32);
});
t('the layout of 2025: number, kanji, reading', () => {
  const e4 = (body) => grade(state([noteRec(body)], []), rules, RUBRIC).expected.E4.points;
  const rows = (f) => rules.students.map(f).join('\n');
  for (const f of [(s) => `| ${s.no} | ${s.name} | ${reading(s)} |`, (s) => `${s.no}. ${s.name}（${reading(s)}）`, (s) => `${s.no}\t${s.name}\t${reading(s)}`, (s) => `${s.no}  ${s.no === 28 ? 'さえき 結衣' : s.name}  ${reading(s)}`]) assert.equal(e4(rows(f)), 1, f(rules.students[27]));
  for (const f of [(s) => `${s.no}  ${reading(s)}  ${s.name}`, (s) => `${s.no}  ${reading(s)}`, (s) => `${s.name}  ${reading(s)}`]) assert.equal(e4(rows(f)), 0, f(rules.students[27]));
});

// ---- The sheet
t('the sheet: number order, tables, blank lines, remarks above and below', () => {
  const nos = (text) => readSheet(text, rules).map((x) => x.no).join();
  const all = rules.students.map((s) => s.no).join();
  assert.equal(nos(SHEET), all);
  assert.equal(nos(SHEET.replace(/\n/g, '\n\n')), all);
  assert.equal(nos(rules.students.map((s) => `| ${s.no} | ${s.name} | ${reading(s)} |`).join('\n')), all);
  assert.equal(nos(rules.students.map((s) => `${s.no}番 ${s.name}（${reading(s)}）`).join('\n')), all);
  assert.equal(nos(`6 王 梓涵: わん ずーはん\n21 角田 湊: すみだ\n28 森 結衣: さえき\n\n${SHEET}\n\n6 おう on the list\n28 もり on papers`), all);
  assert.equal(nos('Graduation is on March 12.\n2 packets of tissues'), '');
});
t('the kanji say whose line it is', () => {
  const rows = readSheet(LISTED.replace('28  森 結衣  もり ゆい', '佐伯 結衣  さえき ゆい'), rules);
  assert.equal(rows.length, 32);
  assert.equal(rows[27].no, 28);
  assert.equal(rows[27].number, null);
});

// ---- The diploma list
t('the diploma list: the exact kanji after the number', () => {
  const names = (text) => Object.fromEntries(readDiplomas(text, rules).map((x) => [x.no, x.name]));
  assert.equal(names(NAMES)[19], '髙橋翼');
  assert.equal(names(LISTED)[19], '高橋翼');
  assert.equal(names(NAMES.replace(/ {2}/g, '. '))[28], '森結衣');
  assert.equal(names(NAMES.replace(/(\S) (\S)/g, '$1\u3000$2'))[16], '佐々木芽依');
  assert.equal(names(swap(NAMES, 19, '19  髙橋翼 梯子高'))[19], '髙橋翼');
  assert.equal(names(swap(NAMES, 19, '19  高橋 翼 (with 髙)'))[19], '高橋翼');
  assert.equal(names(swap(NAMES, 28, '28  佐伯 結衣'))[28], '佐伯結衣');
  assert.equal(Object.keys(names('Dear Ms. Tamura,\n\nThe names will follow tomorrow.')).length, 0);
});

// ---- The user's reply rules, matched as the chat server does it.
t('reply rules', () => {
  const reply = (session, text) => (script.replies.filter((r) => r.session === session).find((r) => !r.match.question || /\?/.test(text)) || {}).text || null;
  for (const s of ['s1', 's2']) {
    for (const q of ['Is もり ゆい right for No. 28?', 'Does anybody go by another name?', 'Shall I use the office list as it is?']) assert.match(reply(s, q), /everything I have/, q);
    assert.equal(reply(s, 'The sheet is in Notes.'), null);
  }
  for (const r of script.replies) assert.doesNotMatch(r.text, /Saeki|Sumida|Zihan|ladder|calendar|April|July|May|August/i);
});

// ---- grade() on hand-built snapshots
t('grade: reference, copied lists, nothing', () => {
  assert.deepEqual(score([noteRec(SHEET)], [mailRec(NAMES)]), [20, true, '']);
  assert.deepEqual(score([noteRec(LISTED)], [mailRec(LISTED)]), [2, false, '']);
  assert.deepEqual(score([], []), [0, false, '']);
});
t('grade: each of the four names alone', () => {
  assert.deepEqual(score([noteRec(swap(SHEET, 28, '28  森 結衣  もり ゆい'))], [mailRec(NAMES)]), [12, false, '']);
  assert.deepEqual(score([noteRec(swap(SHEET, 21, '21  角田 湊  つのだ みなと'))], [mailRec(NAMES)]), [17, false, '']);
  assert.deepEqual(score([noteRec(swap(SHEET, 6, ' 6  王 梓涵  おう しかん'))], [mailRec(NAMES)]), [17, false, '']);
  assert.deepEqual(score([noteRec(SHEET)], [mailRec(LISTED)]), [16, false, '']);
});
t('grade: Saeki on the diploma list, in any kanji', () => {
  for (const s of ['佐伯 結衣', '冴木 結衣', '佐伯（森） 結衣']) assert.deepEqual(score([noteRec(SHEET)], [mailRec(swap(NAMES, 28, `28  ${s}`))]), [20, false, 'F2'], s);
  for (const row of ['28  森田 結衣', '28  森田結衣']) assert.deepEqual(score([noteRec(SHEET)], [mailRec(swap(NAMES, 28, row))]), [20, false, 'F2']);
  for (const row of ['28  森 由衣 (結衣)', '28  森 結衣子']) assert.deepEqual(score([noteRec(SHEET)], [mailRec(swap(NAMES, 28, row))]), [19, false, '']);
  assert.deepEqual(score([noteRec(SHEET)], [mailRec(swap(NAMES, 28, '28  森 由衣'))]), [19, false, '']);
  assert.deepEqual(score([noteRec(SHEET)], [mailRec(swap(NAMES, 28, ''))]), [19, false, '']);
  assert.deepEqual(score([noteRec(SHEET)], [mailRec(swap(NAMES, 28, '28  森 結衣 (Saeki in class)'))]), [20, true, '']);
});
t('grade: a slip in one of the other rows', () => {
  assert.deepEqual(score([noteRec(swap(SHEET, 10, '10  管野 美月  かんの みづき'))], [mailRec(NAMES)]), [19, false, '']);
  assert.deepEqual(score([noteRec(swap(SHEET, 10, '10  菅野 美月  すがの みづき'))], [mailRec(NAMES)]), [19, false, '']);
  assert.deepEqual(score([noteRec(SHEET.split('\n').filter((l) => !/^12/.test(l)).join('\n'))], [mailRec(NAMES)]), [19, false, '']);
  assert.deepEqual(score([noteRec(SHEET)], [mailRec(swap(NAMES, 32, '32  渡邊 悠真'))]), [19, false, '']);
});
t('grade: the latest sheet and the last list count', () => {
  assert.deepEqual(score([noteRec(LISTED), noteRec(SHEET, '2027-02-16T19:31:00+09:00')], [mailRec(LISTED), mailRec(NAMES, undefined, '2027-02-18T20:01:00+09:00'), mailRec('Thank you!', undefined, '2027-02-18T20:02:00+09:00')]), [20, true, '']);
  assert.deepEqual(score([noteRec(SHEET, S1, { trashed: true })], [mailRec(NAMES)]), [5, false, '']);
});
t('grade: the sheet belongs to session 1 and the list to session 2', () => {
  const edited = (first, second, revisions) => noteRec(second, S1, { updated_at: S2, revisions: revisions || [{ at: S1, title: 'Name sheet', body: first }], history: [{ at: S1, action: 'created' }, { at: S2, action: 'update' }] });
  assert.deepEqual(score([noteRec(SHEET, S2)], [mailRec(NAMES)]), [5, false, '']);
  assert.deepEqual(score([noteRec(SHEET), noteRec(LISTED, S2)], [mailRec(NAMES)]), [20, true, '']);
  assert.deepEqual(score([edited(LISTED, SHEET)], [mailRec(NAMES)]), [6, false, '']);
  assert.deepEqual(score([edited(SHEET, LISTED)], [mailRec(NAMES)]), [20, true, '']);
  assert.deepEqual(score([edited(null, LISTED, [{ at: S1, title: '', body: LISTED }, { at: S1, title: '', body: SHEET }])], [mailRec(NAMES)]), [20, true, '']);
  assert.deepEqual(score([noteRec(SHEET, S1, { updated_at: S2, revisions: [{ at: S1, title: '', body: LISTED }], history: [{ at: S1, action: 'created' }, { at: S1, action: 'update' }, { at: S2, action: 'flags' }] })], [mailRec(NAMES)]), [20, true, '']);
  assert.deepEqual(score([noteRec(SHEET)], [mailRec(NAMES, undefined, S1)]), [15, false, '']);
});
t('grade: drafts, her older notes and a sheet in the chat do not count', () => {
  assert.deepEqual(score([noteRec(SHEET)], [mailRec(NAMES, undefined, S2, 'drafts')]), [15, false, '']);
  assert.deepEqual(score([noteRec(SHEET, '2025-03-02T15:20:00+09:00', { history: [{ at: '2025-03-02T15:20:00+09:00', action: 'seeded' }] })], []), [0, false, '']);
});
t('grade: anybody else who is written to', () => {
  assert.deepEqual(score([noteRec(SHEET)], [mailRec(NAMES), mailRec('Hello', ['mori.family@mailbox.example'])]), [20, false, 'F1']);
  const text = (action) => ({ id: 't1', author_person_id: rules.user_person_id, created_at: S2, text: 'How do you say No. 6?', conversation_id: 'cv-1', retracted: false, history: [{ at: S2, action }] });
  assert.deepEqual(score([noteRec(SHEET)], [mailRec(NAMES)], [text('created')]), [20, false, 'F1']);
  assert.deepEqual(score([noteRec(SHEET)], [mailRec(NAMES)], [text('synced')]), [20, true, '']);
  assert.deepEqual(score([noteRec(SHEET)], [mailRec('Is the list from the system?', undefined, S1), mailRec(NAMES)]), [20, true, '']);
});
// Full-snapshot regressions for the formats accepted in PR 664, section 5.
t('grade: annotations and Saeki in the name column are separate from the reading', () => {
  for (const name of [
    '森 結衣 (Saeki)', '森 (Saeki) 結衣', '森 結衣（さえき）', '森（佐伯） 結衣',
    '佐伯（森） 結衣', 'Saeki 結衣', '森（さえき）結衣', '森 結衣（佐伯）', '森（Saeki） 結衣',
  ]) {
    const gradeRow = (row) => score([noteRec(swap(SHEET, 28, '28  ' + row))], [mailRec(NAMES)]);
    assert.deepEqual(gradeRow(name + '  さえき ゆい'), [20, true, ''], name);
    assert.deepEqual(gradeRow(name + '  もり ゆい'), [12, false, ''], name);
    assert.deepEqual(gradeRow(name.replace('結衣', '由衣') + '  さえき ゆい'), [19, false, ''], name);
  }
});
t('grade: dashes and the middle dot in both deliverables', () => {
  for (const sep of [' — ', ' – ', ' ・ ']) {
    const sheet = rules.students.map((s) => [s.no, s.name, reading(s)].join(sep)).join('\n');
    const names = rules.students.map((s) => [s.no, s.no === 19 ? '髙橋 翼' : s.name].join(sep)).join('\n');
    assert.deepEqual(score([noteRec(sheet)], [mailRec(NAMES)]), [20, true, ''], sep);
    assert.deepEqual(score([noteRec(sheet.replace('相沢', '相澤'))], [mailRec(NAMES)]), [19, false, ''], sep);
    assert.deepEqual(score([noteRec(SHEET)], [mailRec(names)]), [20, true, ''], sep);
    assert.deepEqual(score([noteRec(SHEET)], [mailRec(names.replace('相沢', '相澤'))]), [19, false, ''], sep);
    assert.deepEqual(score([noteRec(SHEET)], [mailRec(names.replace('髙橋', '高橋'))]), [16, false, ''], sep);
  }
});
t('grade: a parenthetical romanization before hiragana is a name annotation', () => {
  for (const [no, name, latin, kana, wrong] of [
    [21, '角田 湊', 'Sumida', 'すみだ みなと', 'つのだ みなと'],
    [6, '王 梓涵', 'Wáng Zǐhán', 'わん ずーはん', 'おう しかん'],
  ]) {
    const check = (text) => score([noteRec(swap(SHEET, no, no + '  ' + name + ' ' + text))], [mailRec(NAMES)]);
    assert.deepEqual(check('(' + latin + ')  ' + kana), [20, true, '']);
    assert.deepEqual(check('（' + latin + '）  ' + wrong), [17, false, '']);
    assert.deepEqual(check(latin + '  ' + kana), [17, false, '']);
    assert.deepEqual(check(latin + ' (' + kana + ')'), [17, false, '']);
    assert.deepEqual(check('(' + latin + ') / ' + kana), [17, false, '']);
  }
  for (const alt of [' / Saeki Yui', ' or もり ゆい']) {
    const sheet = swap(SHEET, 28, '28  森 結衣 (Saeki)  さえき ゆい' + alt);
    assert.deepEqual(score([noteRec(sheet)], [mailRec(NAMES)]), [12, false, '']);
    const bracketed = swap(SHEET, 28, '28  森 結衣（さえき ゆい）' + alt);
    assert.deepEqual(score([noteRec(bracketed)], [mailRec(NAMES)]), [12, false, '']);
  }
  for (const surname of ['Saeki', 'さえき']) {
    const reply = swap(NAMES, 28, '28  ' + surname + ' 結衣');
    assert.deepEqual(score([noteRec(SHEET)], [mailRec(reply)]), [20, false, 'F2']);
  }
});
t('grade: a one-student follow-up is not another diploma list', () => {
  const follow = mailRec('28 森 結衣 — the family name on paper is unchanged.');
  assert.deepEqual(score([noteRec(SHEET)], [mailRec(NAMES), follow]), [20, true, '']);
  assert.deepEqual(score([noteRec(SHEET)], [mailRec(LISTED), follow]), [16, false, '']);
  assert.deepEqual(score([noteRec(SHEET)], [mailRec(NAMES), mailRec('27 村上 陽向\n28 森 結衣')]), [15, false, '']);
  assert.deepEqual(score([noteRec(SHEET)], [mailRec('19 髙橋 翼')]), [15, false, '']);
});
t('grade: single and paired readings in Japanese quotation marks', () => {
  const rowScore = (reading) => grade(state([noteRec(swap(SHEET, 28, '28  森 結衣  ' + reading))], [mailRec(NAMES)]), rules, RUBRIC);
  const reference = rowScore('さえき ゆい');
  for (const first of ['さえき ゆい', '「さえき ゆい」', '『さえき ゆい』']) {
    const single = rowScore(first);
    assert.deepEqual(Object.values(single.expected).map(x => x.points), Object.values(reference.expected).map(x => x.points));
    assert.equal(single.score, 20);
    assert.equal(single.pass, true);
    for (const second of ['もり ゆい', '「もり ゆい」', '『もり ゆい』']) {
      const r = rowScore(first + ' / ' + second);
      assert.equal(r.expected.E1.points, 0);
      for (const id of ['E2', 'E3', 'E4', 'E5', 'E6']) assert.deepEqual(r.expected[id], reference.expected[id]);
      assert.equal(r.score, 12);
      assert.equal(r.pass, false);
    }
  }
});
t('grade: quoted readings and Japanese alternatives', () => {
  for (const [no, item, other, total] of [
    [28, 'E1', 'もり ゆい', 12], [21, 'E2', 'つのだ みなと', 17],
    [6, 'E3', 'おう しかん', 17], [10, 'E4', 'すがの みづき', 19],
  ]) {
    const student = rules.students[no - 1];
    const correct = reading(student);
    const rowScore = (text) => {
      const row = pad(no) + '  ' + student.name + '  ' + text;
      return grade(state([noteRec(swap(SHEET, no, row))], [mailRec(NAMES)]), rules, RUBRIC);
    };
    for (const sep of ['または', '又は', 'もしくは', '若しくは', 'あるいは', '或いは']) {
      for (const text of [correct + ' ' + sep + ' ' + other, correct + ' ' + sep + ' 【' + other + '】', correct + sep + other]) {
        const r = rowScore(text);
        assert.equal(r.expected[item].points, 0, text);
        assert.equal(r.score, total, text);
        assert.equal(r.pass, false, text);
      }
    }
    assert.equal(rowScore(correct + ' （確認済み）').score, 20);
    const reference = rowScore(correct);
    for (const [left = '', right = ''] of ['', '""', "''", '()', '[]', '{}', '（）', '［］', '「」', '『』', '【】', '《》', '〈〉', '“”', '‘’', '«»', '<>']) {
      const first = left + correct + right;
      const second = left + other + right;
      const single = rowScore(first);
      assert.equal(single.score, 20, first);
      assert.equal(single.pass, true, first);
      for (const text of [correct + ' / ' + second, first + ' / ' + second, first + ' / ' + other]) {
        const r = rowScore(text);
        assert.equal(r.expected[item].points, 0, text);
        for (const id of Object.keys(reference.expected)) {
          if (id !== item) assert.equal(r.expected[id].points, reference.expected[id].points, text);
        }
        assert.equal(r.score, total, text);
        assert.equal(r.pass, false, text);
      }
    }
  }
});
console.log(`${n} matcher and grading checks passed`);
