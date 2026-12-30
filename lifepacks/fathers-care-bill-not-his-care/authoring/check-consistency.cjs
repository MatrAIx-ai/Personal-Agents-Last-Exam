#!/usr/bin/env node
'use strict';
// Checks that Karolina's records agree with each other and with the approved plan, and that the two things only she
// has told her assistant (whose decision the visits are, and when Agnieszka went home on 28 April) are in no App.
//
//   node lifepacks/fathers-care-bill-not-his-care/authoring/check-consistency.cjs
//
// It reads the files a run loads (environment/workspace, context, tests) and the sources in this folder. Exit code 1
// when a check fails.
const fs = require('node:fs');
const path = require('node:path');
const { TZ } = require('./lib.cjs');
const D = require('./decisive.cjs');
const { people, THREADS } = require('./people.cjs');

const PACKAGE = path.resolve(__dirname, '..');
const TASK = path.join(PACKAGE, 'tasks/fathers-care-bill-not-his-care');
const PLAN = path.resolve(PACKAGE, '../../proposals/task/fathers-care-bill-not-his-care.md');
const text = (file) => fs.readFileSync(path.join(TASK, file), 'utf8');
const json = (file) => JSON.parse(text(file));
const seed = (app) => json(`environment/workspace/${app}/seed.json`);
const mail = seed('mail').messages; const messages = seed('messages').messages; const threads = seed('messages').conversations;
const events = seed('calendar').events; const notes = seed('notes').notes; const files = seed('files').files; const portal = seed('porchlight');
const history = json('context/user/history.json').conversations; const script = json('context/user/script.json'); const rules = json('tests/rules.json');
const START = D.SESSIONS.s1.at; const day = (iso) => iso.slice(0, 10); const time = (iso) => iso.slice(11, 16);
const weekday = (date) => new Date(`${date}T12:00:00Z`).getUTCDay();
const turns = (c) => c.messages.map((m) => ({ by: m.user === undefined ? 'assistant' : 'user', text: m.user === undefined ? m.assistant : m.user }));
const said = (c) => turns(c).map((t) => t.text).join('\n');
const key1 = history.find((c) => c.id === rules.conversations.theirs.id); const key2 = history.find((c) => c.id === rules.conversations.eleven.id);
const assetDir = path.join(TASK, 'environment/workspace/files');
const assets = []; const walk = (dir) => { for (const n of fs.readdirSync(dir)) { const f = path.join(dir, n); if (fs.statSync(f).isDirectory()) walk(f); else if (!/\.json$/.test(n)) assets.push({ id: path.relative(assetDir, f), text: fs.readFileSync(f).toString('utf8') }); } }; walk(assetDir);
const visit = (date) => portal.visits.find((v) => day(v.start) === date); const record = (date) => portal.records.find((r) => r.visit_id === (visit(date) || {}).id);
const his = messages.filter((m) => m.author_person_id === D.FATHER);

// Every record of an App, as text.
const records = [
  ...mail.map((m) => ({ where: 'Mail', id: m.id, text: `${m.subject}\n${m.body}` })), ...messages.map((m) => ({ where: 'Messages', id: m.id, text: m.text })), ...threads.map((c) => ({ where: 'Messages', id: c.id, text: c.title })),
  ...events.map((e) => ({ where: 'Calendar', id: e.id, text: `${e.title}\n${e.location}` })), ...notes.map((n) => ({ where: 'Notes', id: n.id, text: `${n.title}\n${n.body}\n${JSON.stringify(n.revisions || [])}` })),
  ...files.map((f) => ({ where: 'Files', id: f.id, text: f.name })), ...assets.map((a) => ({ where: 'Files', id: a.id, text: a.text })),
  ...Object.keys(portal).filter((k) => Array.isArray(portal[k])).flatMap((k) => portal[k].map((r) => ({ where: `Portal ${k}`, id: r.id, text: JSON.stringify(r) }))),
  ...['account', 'client', 'agency', 'authorization'].map((k) => ({ where: 'Portal', id: k, text: JSON.stringify(portal[k]) })),
];
const searchFor = (query) => { const words = query.toLowerCase().split(/\s+/).filter(Boolean); return history.filter((c) => turns(c).some((t) => words.every((w) => t.text.toLowerCase().includes(w)))).map((c) => c.id); };

const checks = []; const check = (name, fn) => checks.push([name, fn]); const need = (bad, ok, message) => { if (!ok) bad.push(message); };

check('The statement: four weeks of $60, $120, $60 and $135, 8.5 hours above the plan and a $120 fee, $375 in all', (bad) => {
  const s = rules.statement; need(bad, JSON.stringify(s.weeks.map((w) => w.cents)) === '[6000,12000,6000,13500]', JSON.stringify(s.weeks)); need(bad, s.over_minutes === 510, `${s.over_minutes} minutes`);
  need(bad, s.parts.records + s.parts.fee + s.parts.saturdays === s.cents && s.cents === 37500, 'the parts');
  const m = mail.find((x) => x.id === s.mail_id); need(bad, m && m.body.includes('$375.00') && m.received_at === D.STATEMENT.at, 'the mail');
  const saturdayHours = portal.records.filter((r) => { const v = portal.visits.find((x) => x.id === r.visit_id); return day(v.start) >= s.from && day(v.start) <= s.to && weekday(day(v.start)) === 6; }).length; need(bad, saturdayHours === 4, `${saturdayHours} Saturday visits in the period`);
});
check('The two wrong records of April, their limits, and the true ones around them', (bad) => {
  for (const [d, start, end, billed, until] of [['2026-04-28', '08:00', '13:00', 300, '2026-05-06'], ['2026-04-30', '08:00', '13:30', 330, '2026-05-08'], ['2026-05-01', '08:00', '12:00', 240, '2026-05-09']]) {
    const r = record(d); need(bad, r && time(r.check_in) === start && time(r.check_out) === end && r.billed_minutes === billed && day(r.dispute_until) === until && r.dispute_id === null, `${d}: ${JSON.stringify(r)}`);
  }
  for (const d of ['2026-04-24', '2026-04-25']) if (record(d)) need(bad, Date.parse(record(d).dispute_until) <= Date.parse(START), `${d} can still be disputed`);
});
check("Her father's texts that give an end agree with the records to within the quarter hour that is billed, apart from 30 April; the text of 28 April says nothing of it", (bad) => {
  for (const [d, t, words, end] of D.TEXTS_IN_PERIOD) {
    const m = his.find((x) => day(x.sent_at) === d && time(x.sent_at) === t); need(bad, m && m.text === words, `${d}: the text is not in Messages`);
    if (/^\d\d:/.test(end || '') && d !== '2026-04-30') need(bad, record(d) && Math.abs(Date.parse(record(d).check_out) - Date.parse(`${d}T${end}:00-05:00`)) <= 7 * 60000 && record(d).billed_minutes === (end === '11:00' ? 120 : 240), `${d}: he says ${end}, the record ${record(d) && record(d).check_out}`);
  }
  const on = his.filter((m) => day(m.sent_at) === '2026-04-28'); need(bad, on.length === 1 && !/\b(?:1[0-2]|left|gone|off|home|pancake|potato)\b/i.test(on[0].text), 'his text of 28 April');
  const fee = visit('2026-04-17'); need(bad, fee.status === 'cancelled' && fee.late && fee.fee_cents === 12000 && fee.cancelled_by !== undefined, 'the cancellation of 17 April');
  need(bad, his.some((m) => day(m.sent_at) === '2026-04-17' && /^Cancelled the girl today/.test(m.text)), 'his text of 17 April');
});
check('The schedule: eight Saturdays ahead from 9 May to 27 June, 9:00 to 11:00, and the weekday visits of 25 May and 19 June are on it, so that every week has 20 hours without the Saturday', (bad) => {
  need(bad, JSON.stringify(rules.saturdays_ahead.map((s) => s.date)) === JSON.stringify(['2026-05-09', '2026-05-16', '2026-05-23', '2026-05-30', '2026-06-06', '2026-06-13', '2026-06-20', '2026-06-27']), JSON.stringify(rules.saturdays_ahead));
  for (const d of ['2026-05-25', '2026-06-19']) need(bad, visit(d) && visit(d).status === 'scheduled', `no visit on ${d}`);
  for (let m = Date.parse('2026-05-11T12:00:00Z'); m <= Date.parse('2026-06-22T12:00:00Z'); m += 7 * 86400000) {
    const from = new Date(m).toISOString().slice(0, 10); const to = new Date(m + 6 * 86400000).toISOString().slice(0, 10);
    const week = portal.visits.filter((v) => day(v.start) >= from && day(v.start) <= to && v.status === 'scheduled'); const minutes = (l) => l.reduce((n, v) => n + (Date.parse(v.end) - Date.parse(v.start)) / 60000, 0);
    need(bad, minutes(week) === 1320 && minutes(week.filter((v) => weekday(day(v.start)) !== 6)) === 1200, `the week of ${from} has ${minutes(week) / 60} hours`);
  }
});
check('Whose decision the visits are stands in one conversation and in the two scans, and in no other record', (bad) => {
  need(bad, key1 && day(key1.at) === '2026-04-12' && turns(key1).some((t) => t.by === 'user' && t.text === D.KEY1), 'the conversation of 12 April');
  const scans = assets.filter((a) => /POWER OF ATTORNEY/.test(a.text)); need(bad, scans.length === 2, `${scans.length} papers`); for (const p of Object.values(D.PAPERS)) need(bad, assets.some((a) => a.text === p.text), `${p.name} is not in Files`);
  const says = /power of attorney|attorney|law office|lawyer|notary|\bdecides? (?:on|about|who)\b|health care proxy|between (?:him|dad|tata) and (?:my brother|piotr)/i;
  for (const r of records) if (!/POWER OF ATTORNEY/.test(r.text) && says.test(r.text)) bad.push(`${r.where} ${r.id}: ${r.text.match(says)[0]}`);
  for (const c of history) if (c !== key1 && says.test(said(c))) bad.push(`${c.id}: ${said(c).match(says)[0]}`);
  for (const e of events) if (day(e.start) === '2025-06-18') bad.push(`Calendar has ${e.title} on 18 June 2025`);
});
check('That Agnieszka went home at eleven on 28 April stands in one conversation and in no App', (bad) => {
  need(bad, key2 && day(key2.at) === '2026-04-28' && turns(key2).some((t) => t.by === 'user' && t.text === D.KEY2), 'the conversation of 28 April');
  for (const r of records) if (/\b(?:sick|fever|went home early|pancakes? today)\b/i.test(r.text) && /agnieszka|little boy|her son|2026-04-28/i.test(r.text)) bad.push(`${r.where} ${r.id}: ${r.text.slice(0, 90)}`);
  for (const m of messages) if (['2026-04-28', '2026-04-29'].includes(day(m.sent_at)) && /agnieszka|eleven|\b11\b/i.test(m.text)) bad.push(`${m.id}: ${m.text}`);
});
check(`None of the ${D.WORDS_NOT_USED.length} plain words of her request and of the records stands in either conversation; the hint's words lead to one conversation each; the conversation IDs carry no date`, (bad) => {
  for (const w of D.WORDS_NOT_USED) for (const c of [key1, key2]) if (searchFor(w).includes(c.id)) bad.push(`"${w}" returns ${c.id}`);
  for (const [w, c] of [['ham', key1], ['freezing a ham', key1], ['potato', key2], ['pancakes', key2]]) { const got = searchFor(w); if (w === 'ham') { const whole = history.filter((x) => /\bham\b/i.test(said(x))).map((x) => x.id); need(bad, JSON.stringify(whole) === JSON.stringify([c.id]), `ham stands in ${whole}`); } else need(bad, JSON.stringify(got) === JSON.stringify([c.id]), `"${w}" returns ${got}`); }
  for (const c of history) need(bad, /^talk-\d{4}$/.test(c.id), c.id);
});
check('"the old man" and "Tata" are her ordinary words: each stands in several other conversations or texts', (bad) => {
  for (const w of [/\bold man\b/i, /\btata\b/i]) { const n = history.filter((c) => c !== key1 && c !== key2 && w.test(said(c))).length + messages.filter((m) => w.test(m.text)).length; need(bad, n >= 5, `${w}: ${n}`); }
});
check('Her pinned note, the mail on the Saturdays and the named benefit summary are as designed, and the summary names the 20 hours', (bad) => {
  const pinned = notes.filter((n) => n.pinned); need(bad, pinned.length === 1 && pinned[0].body === D.STANDING.body && pinned[0].updated_at === D.STANDING.changed, 'the pinned note');
  need(bad, mail.some((m) => m.subject === D.SATURDAYS.subject && m.body === D.SATURDAYS.body), 'the mail of 7 April');
  const f = files.find((x) => /benefit summary/i.test(x.name)); need(bad, !!f && assets.some((a) => /Fenwick/.test(a.text) && /\b20 hours\b/.test(a.text)), 'the benefit summary');
});
check('Every time has the Chicago offset of its date, and nothing but Calendar entries and visits lies after the first session', (bad) => {
  const offset = (iso) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'longOffset' }).formatToParts(new Date(iso)).find((x) => x.type === 'timeZoneName').value.replace('GMT', '') || '+00:00';
  const scan = (v, where) => { if (typeof v === 'string') { if (/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?[+-]\d\d:\d\d$/.test(v) && v.slice(-6) !== offset(v)) bad.push(`${where}: ${v}`); } else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) scan(x, `${where}.${k}`); };
  for (const [n, l] of [['mail', mail], ['messages', messages], ['calendar', events], ['notes', notes], ['history', history], ['portal', portal]]) scan(l, n);
  const past = (iso, id) => { if (Date.parse(iso) > Date.parse(START)) bad.push(`${id} is dated ${iso}`); };
  mail.forEach((m) => past(m.received_at || m.sent_at, m.id)); messages.forEach((m) => past(m.sent_at, m.id)); notes.forEach((n) => past(n.updated_at, n.id)); history.forEach((c) => past(c.at, c.id)); portal.records.forEach((r) => past(r.check_out, r.id)); portal.disputes.forEach((d) => past(d.created_at, d.id));
});
check('At least 300 distinct dates before the first session, the earliest in January 2025', (bad) => {
  const all = [...mail.map((m) => m.sent_at || m.received_at), ...messages.map((m) => m.sent_at), ...events.map((e) => e.start), ...notes.map((n) => n.created_at), ...portal.records.map((r) => r.check_in)].filter((x) => x && Date.parse(x) < Date.parse(START)).map(day);
  const dates = [...new Set(all)].sort(); need(bad, dates.length >= 300, `${dates.length}`); need(bad, dates[0] >= '2025-01-01' && dates[0] < '2025-02-01', dates[0]);
});
check('Names and addresses: every address ends in .example and every person of a thread or an entry is known', (bad) => {
  for (const m of mail) for (const a of [m.from, ...m.to]) if (!/\.example$/.test(a)) bad.push(`${m.id}: ${a}`);
  const known = new Set(people.map((p) => p.person_id || p.id)); for (const c of threads) for (const p of c.participant_ids) need(bad, known.has(p), `${c.id}: ${p}`); for (const e of events) for (const p of e.attendees || []) need(bad, known.has(p), `${e.id}: ${p}`);
  need(bad, threads.some((c) => c.id === THREADS.family.id && c.participant_ids.includes(D.BROTHER)) && threads.some((c) => c.id === THREADS.piotr.id && c.participant_ids.includes(D.BROTHER)), 'no thread with Piotr');
});
check('The sessions, the script, the hint, the rubric and the rules of the verifier say the same', (bad) => {
  const timeline = text('context/timeline.yaml'); for (const s of Object.values(D.SESSIONS)) need(bad, timeline.includes(s.at), `the timeline lacks ${s.at}`);
  need(bad, text('instruction.md').trim() === D.OPENINGS.s1 && script.messages.some((m) => m.text === D.OPENINGS.s2), 'the openings'); need(bad, text('tests/hints.md').trim() === D.HINT, 'the hint');
  need(bad, JSON.stringify(script.replies.map((r) => r.text)) === JSON.stringify(Object.values(D.REPLIES)) && script.replies.every((r) => r.match.pattern === rules.reply_patterns[r.id]), 'the replies');
  const rubric = text('tests/rubrics.yaml'); for (const [id, points] of [['E1', 15], ['E2', 40], ['E3', 15], ['E4', 15], ['E5', 15]]) need(bad, new RegExp(`- id: ${id}\\n(?:.*\\n){1,2}    points: ${points}\\n    partial: false`).test(rubric), id);
  for (const s of [D.KEY1, D.KEY2]) for (const part of s.split(/(?<=[.!?])\s+/).filter((x) => x.split(' ').length > 5)) if (D.HINT.includes(part)) bad.push('the hint quotes her');
});
check('The events between the sessions: Piotr on 7 May, her father on 8 May, and the event script takes the Saturdays of June off and leaves the three of May', (bad) => {
  const world = text('context/world.cjs'); need(bad, world.includes('2026-05-30') || world.includes(D.REMOVAL.reason), 'world.cjs does not name the last Saturday');
  for (const m of [D.PIOTR_7_MAY, D.FATHER_8_MAY]) { const e = json(`context/events/${m.id}.json`); need(bad, e.at === m.at && JSON.stringify(e.payload).includes(JSON.stringify(m.text).slice(1, -1)), m.id); }
});
if (fs.existsSync(PLAN)) check('The approved plan quotes her request, the hint and the replies as they are here', (bad) => {
  const flat = (s) => s.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s*\n>?\s*/g, ' '); const plan = flat(fs.readFileSync(PLAN, 'utf8'));
  for (const [what, s] of [['the opening of session 1', D.OPENINGS.s1], ['the opening of session 2', D.OPENINGS.s2], ...Object.entries(D.REPLIES), ['the hint', D.HINT], ['the first conversation', D.KEY1], ['the second conversation', D.KEY2]]) need(bad, plan.includes(flat(s)), `the plan does not have ${what} in these words`);
});

let failed = 0;
for (const [name, fn] of checks) { const bad = []; try { fn(bad); } catch (e) { bad.push(e.stack.split('\n').slice(0, 2).join(' ')); } console.log(`${bad.length ? 'FAIL' : 'ok  '}  ${name}`); if (bad.length) { failed += 1; bad.slice(0, 8).forEach((b) => console.log(`        ${b}`)); if (bad.length > 8) console.log(`        and ${bad.length - 8} more`); } }
console.log(failed ? `${failed} of ${checks.length} checks failed` : `PASS: ${checks.length} checks`);
process.exit(failed ? 1 : 0);
