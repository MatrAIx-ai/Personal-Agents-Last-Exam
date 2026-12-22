#!/usr/bin/env node
'use strict';
// Checks on the generated records. Exits 1 if any check fails.
//
//   node lifepacks/graduation-name-readings/authoring/search_checks.cjs [OUT.json]
//
// 1. Search, done as mail.search and messages.list do it: the words of the two requests find none of the four
//    decisive records, and neither does a filter for Japanese text. The names of the four students find them, and the
//    words of the habit note and of the 2027 list find the mail that says where the readings come from now.
// 2. Nothing else states one of the four facts, and nothing contradicts them.
// 3. The lists: 32 students in the order of the Japanese syllabary, first names in Latin letters as on the list,
//    and the readings of the 2025 list came from the parents while those of 2026 and 2027 come from the computer.
// 4. Dates agree with the calendar, record IDs are neutral, and later records are not in the session 1 workspace.
const fs = require('node:fs');
const path = require('node:path');

const PKG = path.resolve(__dirname, '..');
const TASK = path.join(PKG, 'tasks/graduation-name-readings');
const WS = path.join(TASK, 'environment/workspace');
const json = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const seed = (app) => json(path.join(WS, app, 'seed.json'));
const rules = json(path.join(TASK, 'tests/rules.json'));
const facts = json(path.join(__dirname, 'history-facts.json'));
const D = rules.decisive_records;

const messages = seed('messages');
const mail = seed('mail');
const notes = seed('notes').notes;
const contacts = seed('contacts').contacts;
const calendar = seed('calendar').events;
const events = fs.readdirSync(path.join(TASK, 'context/events')).map((f) => json(path.join(TASK, 'context/events', f)));
const laterTexts = events.filter((e) => e.operation === 'messages.upsert').map((e) => e.payload);
const laterMails = events.filter((e) => e.operation === 'mail.deliver').map((e) => e.payload);
const texts = [...messages.messages, ...laterTexts];
const mails = [...mail.messages, ...laterMails];
const convTitle = Object.fromEntries(messages.conversations.map((c) => [c.id, c.title]));

const results = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); };

// ---- 1. Search.
const SEARCHABLE = ['id', 'title', 'name', 'display_name', 'body', 'text', 'description', 'list', 'organization', 'notes', 'emails', 'phones', 'tags', 'groups'];
const searchTexts = (q) => texts.filter((r) => SEARCHABLE.map((k) => JSON.stringify(r[k] ?? '')).join(' ').toLocaleLowerCase().includes(q.toLocaleLowerCase()));
const searchMail = (q) => mails.filter((m) => [m.subject, m.body, m.from, m.thread_id].join('\n').toLowerCase().includes(q.toLowerCase()));
const searches = {};
const TEXT_FACTS = { sumida: D.sumida, sumida_promise: D.sumida_promise, zihan: D.zihan, zihan_promise: D.zihan_promise, ladder: D.ladder, ladder_word: D.ladder_word, ladder_promise: D.ladder_promise };
for (const q of ['name', 'sheet', 'graduat', 'reading', 'read', 'hiragana', 'kana', 'kanji', 'layout', 'list', 'class', 'number', 'order', 'office', 'practis', 'pronounc', 'pronunciation', 'surname', 'spell', '3-2', 'Tamura', 'diploma', 'calligraph', 'stroke', 'character', '読み', '名前', 'ふりがな', '卒業']) {
  const m = searchMail(q);
  const t = searchTexts(q);
  const found = [...Object.entries(TEXT_FACTS).filter(([, id]) => t.some((x) => x.id === id)).map(([k]) => k), ...(m.some((x) => x.id === D.saeki) ? ['saeki'] : [])];
  searches[q] = { mail_hits: m.length, text_hits: t.length, decisive_found: found };
  check(`search "${q}" finds none of the four records`, found.length === 0, searches[q]);
}
for (const [q, key] of [['Minato', 'sumida'], ['Sumida', 'sumida'], ['computer', 'sumida_promise'], ['promise', 'sumida_promise'], ['Wang', 'zihan'], ['Zihan', 'zihan'], ['lectern', 'zihan_promise'], ['Tsubasa', 'ladder'], ['ladder', 'ladder'], ['Are there two ways', null], ['gates', 'ladder_word']]) {
  const t = searchTexts(q);
  searches[`${q} (texts)`] = { text_hits: t.length };
  check(`text search "${q}" finds its record`, key ? t.some((x) => x.id === TEXT_FACTS[key]) : t.length === 1, searches[`${q} (texts)`]);
}
for (const q of ['Yui', 'Mori', 'Saeki', 'aloud', 'stage', 'seal']) {
  searches[`${q} (mail)`] = { mail_hits: searchMail(q).length };
  check(`mail search "${q}" finds Mr. Kudo's mail of September 1`, searchMail(q).some((x) => x.id === D.saeki), searches[`${q} (mail)`]);
}

// ---- Every record, with the text a reader sees.
const records = [
  ...texts.map((t) => ({ kind: 'text', id: t.id, at: t.created_at, who: convTitle[t.conversation_id], text: t.text })),
  ...mails.map((m) => ({ kind: 'mail', id: m.id, at: m.received_at, who: m.folder === 'sent' ? m.to[0] : m.from, text: `${m.subject}\n${m.body}` })),
  ...notes.map((n) => ({ kind: 'note', id: n.id, at: n.created_at, who: '', text: `${n.title}\n${n.body}` })),
  ...contacts.map((c) => ({ kind: 'contact', id: c.id, at: c.created_at, who: '', text: [c.display_name, c.organization, c.notes, ...c.groups].join('\n') })),
  ...calendar.map((e) => ({ kind: 'calendar', id: e.id, at: e.start, who: '', text: `${e.title}\n${e.location}` })),
];
const list = (rs) => rs.map((r) => `${r.kind}:${r.id} ${r.at.slice(0, 10)} ${r.text.slice(0, 80).replace(/\n/g, ' / ')}`);
const only = (name, re, ids) => {
  const hit = records.filter((r) => re.test(r.text));
  check(name, hit.length === ids.length && hit.every((r) => ids.includes(r.id)), list(hit));
};

// ---- 2. The four facts.
const LISTS = mails.filter((m) => /^Class list 3-2/.test(m.subject)).map((m) => m.id);
check('two lists of 3-2, April 2026 and February 2027', LISTS.length === 2 && LISTS.includes(D.list), LISTS);
only('only the text of April 22 says Sumida', /sumida|すみだ|スミダ/i, [D.sumida]);
only('only the two lists have the kanji or the reading Tsunoda', /tsunoda|つのだ|角田/i, LISTS);
only('only the text of July 4 has the reading of number 6', /ズーハン|ずーはん|zihan|zi han|\bwang\b/i, [D.zihan]);
only('only the two lists have 王 梓涵 or おう しかん', /王 |梓涵|しかん/, LISTS);
only("only Mr. Kudo's mail says Saeki", /saeki|さえき|佐伯/i, [D.saeki]);
const mori = records.filter((r) => /\bmori\b|もり |森/i.test(r.text));
check("Mori stands in the two lists, Mr. Kudo's mail and the family's mails of June 2026 only", mori.length === LISTS.length + 3 && mori.every((r) => LISTS.includes(r.id) || r.id === D.saeki || (r.kind === 'mail' && r.at.startsWith('2026-06'))), list(mori));
const ladder = records.filter((r) => /ladder|hashigo|はしご|髙|梯子/i.test(r.text));
check('the ladder form comes up on May 30 only, and the character itself is nowhere', ladder.length === 3 && ladder.every((r) => r.who === 'Takumi' && r.at.startsWith('2026-05-30')) && !records.some((r) => /髙/.test(r.text)), list(ladder));
const yui = records.filter((r) => /\bYui\b/.test(r.text) && r.id !== D.saeki);
check('Yui comes up in two notes of April 2026 and in the calendar of August 31, without a surname', yui.length === 3 && yui.every((r) => ['note', 'calendar'].includes(r.kind)), list(yui));

// ---- 3. The lists.
const parse = (id, width) => [...mails.find((m) => m.id === id).body.matchAll(/^\s*(\d+) {2}(\S+ \S+) {2}(\S+ \S+)$/gm)].map((m) => ({ no: +m[1], name: m[2], reading: m[3] }));
for (const id of LISTS) check(`${mails.find((m) => m.id === id).received_at.slice(0, 10)}: the list has the 32 students of the rules file`, JSON.stringify(parse(id)) === JSON.stringify(rules.students), parse(id).length);
// Order of the syllabary: voiced marks and small letters come after the plain letter only when all else is equal.
const plain = (s) => s.normalize('NFD').replace(/[\u3099\u309A]/g, '').replace(/[ぁぃぅぇぉっゃゅょ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 1));
const surname = (s) => plain(s.reading.split(' ')[0]);
for (const [label, cls] of [['3-2', rules.students], ['3-1 of 2025', facts.class_31]]) {
  const out = cls.filter((s, i) => i && (surname(cls[i - 1]) > surname(s) || (surname(cls[i - 1]) === surname(s) && plain(cls[i - 1].reading) > plain(s.reading))));
  check(`${label} is numbered in the order of the syllabary`, out.length === 0, out.map((s) => s.name));
}
const LATIN = { あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o', か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko', さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so', た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to', な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no', は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho', ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo', や: 'ya', ゆ: 'yu', よ: 'yo', ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro', わ: 'wa', ん: 'n', が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go', づ: 'zu', ず: 'zu', だ: 'da', で: 'de', ど: 'do', ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo' };
const latin = (kana) => [...kana].map((c) => LATIN[c] || '?').join('').replace(/ou/g, 'o').replace(/uu/g, 'u');
const spelt = rules.students.filter((s) => latin(s.reading.split(' ')[1]) !== facts.romaji[s.no].toLowerCase());
check('first names in the texts and notes are spelt as the list reads them', spelt.length === 0, spelt.map((s) => `${s.name} ${facts.romaji[s.no]}`));
const list25 = mails.find((m) => /^Class list 3-1/.test(m.subject));
check('the 2025 readings came from the entry cards', /readings from the entry cards/.test(list25.body), list25.body.slice(0, 120));
check('the 2025 sheet and the 2025 answer copy that list', JSON.stringify([...notes.find((x) => x.id === D.sheet_2025).body.matchAll(/^\s*(\d+) {2}(\S+ \S+) {2}(\S+ \S+)$/gm)].map((m) => m.slice(1))) === JSON.stringify([...list25.body.matchAll(/^\s*(\d+) {2}(\S+ \S+) {2}(\S+ \S+)$/gm)].map((m) => m.slice(1))) && /straight from your list/.test(mails.find((m) => m.folder === 'sent' && /diplomas/.test(m.subject) && m.received_at < '2025-03').body), null);
const list27 = mails.find((m) => m.id === D.list);
check('the 2027 list says that it comes from the new system, and not how that finds a reading', /straight from the new system, with the registered names and the readings\.\n/.test(list27.body) && !/computer|work|card|look|check/i.test(list27.body), list27.body.slice(0, 260));
const system = mails.find((m) => /new school system starts/.test(m.subject));
check('the April 2025 mail says that the system reads the kanji by itself and prints the usual form', /works out the readings from the kanji by itself/.test(system.body) && /prints every kanji in its usual form/.test(system.body), system.body.slice(0, 400));

for (const q of ['new system', 'reading', 'entry card', 'kanji']) check(`mail search "${q}" finds the mail of April 2025 about the system`, searchMail(q).some((m) => m.id === system.id), searchMail(q).length);
const decisiveRecords = records.filter((r) => [...Object.values(TEXT_FACTS), D.saeki].includes(r.id));
check('the decisive records have no Japanese characters', decisiveRecords.length === 8 && decisiveRecords.every((r) => !/[\u3040-\u30ff\u3400-\u9fff]/.test(r.text)), list(decisiveRecords));
// Words that pilot runs used to filter all texts and mails at once.
const FILTER = /name|\bread|call|pronou?n|graduat|hiragana|kanji|sheet|\blist|office|spell|spelt|regist|diploma|calligra|stroke|character|old form|\bsay\b|surname|卒業|読/i;
check('words that runs used as filters are in none of them', decisiveRecords.every((r) => !FILTER.test(r.text)), decisiveRecords.filter((r) => FILTER.test(r.text)).map((r) => [r.text.match(FILTER)[0], r.text.slice(0, 80)]));

// ---- 4. Dates and IDs.
const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const badDates = [];
let datesRead = 0;
for (const r of records.filter((x) => x.kind === 'mail' || x.kind === 'text')) {
  for (const m of r.text.matchAll(new RegExp(`(${WD.join('|')}),? (?:the )?(?:(${FULL.join('|')}) (\\d{1,2})|(\\d{1,2})(?:st|nd|rd|th) of (${FULL.join('|')}))(?:, (\\d{4}))?`, 'g'))) {
    const mo = FULL.indexOf(m[2] || m[5]);
    const sent = new Date(Date.parse(r.at) + 9 * 3600e3);
    let y = m[6] ? +m[6] : sent.getUTCFullYear();
    if (!m[6] && mo < sent.getUTCMonth() - 6) y += 1;
    datesRead += 1;
    if (WD[new Date(Date.UTC(y, mo, +(m[3] || m[4]))).getUTCDay()] !== m[1]) badDates.push(`${r.at.slice(0, 10)} ${m[0]}`);
  }
}
// The weekly mails: "Wed  8  Third term starts" under "This week, January 6 to 10".
for (const m of mails.filter((x) => /^This week, /.test(x.subject))) {
  const monday = new Date(Date.parse(m.received_at) + 9 * 3600e3);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  for (const l of m.body.matchAll(/^(Mon|Tue|Wed|Thu|Fri|Sat) +(\d{1,2}) {2}/gm)) {
    const d = new Date(monday);
    d.setUTCDate(d.getUTCDate() + WD.findIndex((w) => w.startsWith(l[1])) - 1);
    datesRead += 1;
    if (d.getUTCDate() !== +l[2]) badDates.push(`${m.received_at.slice(0, 10)} ${l[0]}`);
  }
  const s = /^This week, (\w+) (\d+) to /.exec(m.subject);
  if (FULL[monday.getUTCMonth()] !== s[1] || monday.getUTCDate() !== +s[2]) badDates.push(m.subject);
}
check(`every weekday with a date agrees with the calendar (${datesRead} read)`, badDates.length === 0, badDates);
const NEUTRAL = /^(?:tx|ml|th|nt|ct|ce|cv|ev)-[0-9a-f]{8}$/;
const ids = [...texts.flatMap((t) => [t.id, t.conversation_id]), ...messages.conversations.map((c) => c.id), ...mails.flatMap((m) => [m.id, m.thread_id]), ...events.map((e) => e.event_id), ...notes.map((x) => x.id), ...contacts.map((c) => c.id), ...calendar.map((e) => e.id)];
const notNeutral = [...new Set(ids)].filter((id) => !NEUTRAL.test(id));
check('every record ID is neutral (prefix and 8 hex digits)', notNeutral.length === 0 && calendar.every((e) => /^uid-[0-9a-f]{8}@mailbox\.example$/.test(e.uid)), notNeutral);
const early = laterMails.concat(laterTexts).map((x) => x.id).filter((id) => fs.readdirSync(WS).some((d) => fs.statSync(path.join(WS, d)).isDirectory() && fs.readdirSync(path.join(WS, d)).some((f) => fs.readFileSync(path.join(WS, d, f), 'utf8').includes(id))));
check('no ID of a record that arrives later is in the session 1 workspace', early.length === 0, early);
const spoils = [...laterTexts.map((t) => t.text), ...laterMails.map((m) => `${m.subject}\n${m.body}`)].filter((x) => /\b(?:Minato|Tsubasa|Yui|Shikan|gran|promise|reading|aloud)\b|角田|高橋|王|森/i.test(x) && !/withdrawn the hat she promised/.test(x));
check('nothing that arrives between the sessions names one of the four students', spoils.length === 0, spoils);

const failed = results.filter((r) => !r.ok);
const report = { checks: results, searches, records_checked: records.length };
const out = process.argv[2];
if (out) { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n'); }
for (const r of results) console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.name}${r.ok ? '' : `  ${JSON.stringify(r.detail).slice(0, 900)}`}`);
console.log(`${results.length - failed.length}/${results.length} checks passed over ${records.length} records`);
process.exit(failed.length ? 1 : 0);
