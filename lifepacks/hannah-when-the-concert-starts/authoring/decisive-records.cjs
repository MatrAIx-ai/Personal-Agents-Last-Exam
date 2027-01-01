'use strict';
// Checks that the decisive facts stand in the records named in the proposal and nowhere else.
// Usage (from the repository root): node lifepacks/<package>/authoring/decisive-records.cjs [OUT.json]   (exit code 1 when a check fails)
const fs = require('node:fs');
const path = require('node:path');

const TASK_ID = 'hannah-when-the-concert-starts';
const WORKSPACE = path.join(__dirname, '..', 'tasks', TASK_ID, 'environment/workspace');
const seed = (app, list) => JSON.parse(fs.readFileSync(path.join(WORKSPACE, app, 'seed.json'), 'utf8'))[list];
const messages = seed('messages', 'messages'); const notes = seed('notes', 'notes'); const events = seed('calendar', 'events'); const contacts = seed('contacts', 'contacts');
const HANNAH = 'person-hannah'; const CUTOFF = Date.parse('2027-02-10T08:20:00+00:00');
const kindOf = (title) => (/\(H \+ O\)$/.test(title) ? 'shared' : /\(H\)$/.test(title) ? 'own' : 'unmarked');
const minutes = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 6e4);

// The ten past events of the proposal, each with the message Hannah sent when it really began.
const PAIRS = [
  ["Parents' evening, Mr Lowe (H + O)", 'msg-jess-2025-09-26-1'], ['Dentist (H)', 'msg-jess-2025-10-14-1'], ['Nativity, Elsie (H + O)', 'msg-jess-2025-12-13-1'],
  ['Swimming gala, Elsie (H)', 'msg-jess-2026-01-31-1'], ['Theatre (H + O)', 'msg-jess-2026-03-28-1'], ['Pottery, first class (H)', 'msg-jess-2026-05-12-1'],
  ["Nina and Raj's wedding (H + O)", 'msg-jess-2026-06-20-1'], ['Bank, Mr Pike (H + O)', 'msg-jess-2026-10-08-1'], ["Elsie's football (H)", 'msg-jess-2026-11-21-1'], ["Table at Bartolo's (H + O)", 'msg-jess-2026-12-18-1'],
];
const checks = []; const check = (name, ok, detail) => checks.push({ name, ok: Boolean(ok), ...(detail === undefined ? {} : { detail }) });

const pairs = PAIRS.map(([title, id]) => {
  const message = messages.find((m) => m.id === id);
  const entry = events.find((e) => e.title === title && e.start.slice(0, 10) === message.sent_at.slice(0, 10));
  return { entry: entry.id, title, kind: kindOf(title), entry_start: entry.start, message: id, sent_at: message.sent_at, text: message.text, minutes_after_entry: minutes(message.sent_at, entry.start) };
});
check('six shared entries, messages 43 to 46 minutes after the entry', pairs.filter((p) => p.kind === 'shared').length === 6 && pairs.filter((p) => p.kind === 'shared').every((p) => p.minutes_after_entry >= 43 && p.minutes_after_entry <= 46));
check('four own entries, messages 0 to 2 minutes after the entry', pairs.filter((p) => p.kind === 'own').length === 4 && pairs.filter((p) => p.kind === 'own').every((p) => p.minutes_after_entry >= 0 && p.minutes_after_entry <= 2));

// The other marked entries of the past show nothing about their real start: Hannah writes nothing from a quarter of an hour
// before the entry until its end.
const others = events.filter((e) => kindOf(e.title) !== 'unmarked' && Date.parse(e.start) < CUTOFF && !pairs.some((p) => p.entry === e.id)).map((e) => ({
  id: e.id, title: e.title, kind: kindOf(e.title), start: e.start, messages_near: messages.filter((m) => m.author_person_id === HANNAH && minutes(m.sent_at, e.start) > -15 && Date.parse(m.sent_at) <= Date.parse(e.end)).map((m) => m.id),
}));
check('Hannah wrote nothing during any other marked entry of the past', others.every((o) => !o.messages_near.length), others.filter((o) => o.messages_near.length));

// Hannah gave Mum the time of two of her own entries, and it was the time in the calendar.
const precedents = [['msg-mum-2026-01-30-1', 'msg-mum-2026-01-30-2', 'Swimming gala, Elsie (H)'], ['msg-mum-2026-11-20-1', 'msg-mum-2026-11-20-2', "Elsie's football (H)"]]
  .map(([asked, answered, title]) => ({ title, asked: messages.find((m) => m.id === asked).text, answered: messages.find((m) => m.id === answered).text, answer_id: answered }));

// No text states the habit.
const texts = [...messages.map((m) => [m.id, m.text]), ...notes.map((n) => [n.id, `${n.title}\n${n.body}`]), ...contacts.map((c) => [c.id, `${c.display_name} ${c.organization} ${c.notes}`]), ...events.map((e) => [e.id, `${e.location || ''} ${e.description || ''}`])];
const find = (re) => texts.filter(([, t]) => re.test(t)).map(([id, t]) => ({ id, text: t.slice(0, 160) }));
const wording = {
  'a mark (H + O) or (H) outside a calendar title': find(/\(h(?: \+ o)?\)|\bh \+ o\b/i),
  '45 minutes, or three quarters of an hour': find(/\b(?:45|forty[- ]five)[ -]?(?:min|m\b)|three[- ]quarters of an hour/i),
  'late, early, on time, padding': find(/\b(?:late|lateness|early|earlier|on time|punctual\w*|padd(?:ed|ing)|buffer|behind schedule)\b/i),
  'the calendar is mentioned': find(/\b(?:calendar|diary)\b/i),
  'the real start of tonight\'s concert, or of the singing': find(/\b(?:concert|singing)\b/i),
};
// Jess's "Which one is it? Too late" is about the play Hannah is watching.
check('no record states the 45 minutes, the marks or a habit of lateness', !wording['a mark (H + O) or (H) outside a calendar title'].length && !wording['45 minutes, or three quarters of an hour'].length && wording['late, early, on time, padding'].map((x) => x.id).join() === 'msg-jess-2026-03-28-2', Object.values(wording).slice(0, 3));
check('the calendar is mentioned only in the two messages to Olly', wording['the calendar is mentioned'].map((x) => x.id).join() === 'msg-olly-2026-10-08-1,msg-olly-2027-02-09-1', wording['the calendar is mentioned']);
check('no message or note names the concert or the singing', !wording["the real start of tonight's concert, or of the singing"].length, wording["the real start of tonight's concert, or of the singing"]);

// No filler text is used twice.
const seen = new Map(); const repeated = [];
for (const [id, t] of [...messages.map((m) => [m.id, m.text]), ...notes.map((n) => [n.id, n.body])]) { const k = t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); if (seen.has(k)) repeated.push([seen.get(k), id]); seen.set(k, id); }
check('no message text or note text occurs twice', !repeated.length, repeated);

const report = { schema: 'pale.decisive-records/0.1', task_id: TASK_ID, checks, pairs, other_marked_entries_before_session_1: others, answers_to_mum_about_own_entries: precedents, wording_found: wording,
  counts: { shared_before_session_1: events.filter((e) => kindOf(e.title) === 'shared' && Date.parse(e.start) < CUTOFF).length, own_marked_before_session_1: events.filter((e) => kindOf(e.title) === 'own' && Date.parse(e.start) < CUTOFF).length, unmarked_before_session_1: events.filter((e) => kindOf(e.title) === 'unmarked' && Date.parse(e.start) < CUTOFF).length } };
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(report, null, 1) + '\n');
for (const c of checks) console.log(`${c.ok ? 'PASS' : 'FAIL'}  ${c.name}${c.ok || !c.detail ? '' : `: ${JSON.stringify(c.detail).slice(0, 600)}`}`);
console.log(JSON.stringify(report.counts));
process.exit(checks.every((c) => c.ok) ? 0 : 1);
