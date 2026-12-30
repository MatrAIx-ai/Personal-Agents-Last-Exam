'use strict';
// Checks the generated App records against the approved proposal and counts the history dates.
// Usage (from the repository root):
//   node lifepacks/new-password-for-the-new-installer/authoring/check-records.cjs [--json]
const fs = require('node:fs');
const path = require('node:path');
const TASK = path.resolve(__dirname, '../tasks/new-password-for-the-new-installer');
const read = (rel) => JSON.parse(fs.readFileSync(path.join(TASK, rel), 'utf8'));
const seed = (app) => read(`environment/workspace/${app}/seed.json`);
const rules = read('tests/rules.json');
const TZ = rules.timezone;
const START = Date.parse(rules.start);
const day = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const weekday = (date) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long' }).format(new Date(`${date}T12:00:00Z`));
const problems = [];
const check = (ok, message) => { if (!ok) problems.push(message); };

const events = seed('calendar').events;
const mail = seed('mail').messages;
const messages = seed('messages').messages;
const notes = seed('notes').notes;
const contacts = seed('contacts').contacts;
const change = read('context/events/oakline-2026-12-02.json').payload;

// 1. Calendar refuses overlapping events, so the seed has none, and the visit can be saved and moved.
const overlap = (a, b) => Date.parse(a.start) < Date.parse(b.end) && Date.parse(b.start) < Date.parse(a.end);
events.forEach((a, i) => events.slice(i + 1).forEach((b) => check(!overlap(a, b), `events overlap: ${a.id} and ${b.id}`)));
const slot = { start: `${rules.visit_date}T13:00:00-08:00`, end: `${rules.visit_date}T16:00:00-08:00` };
for (const e of events) check(!overlap(slot, e), `${e.id} blocks the visit`);
check(weekday(rules.visit_date) === 'Thursday', 'the visit is not on a Thursday');

// 2. The records the proposal names are there and say what it says.
const message = (id, re) => { const m = messages.find((x) => x.id === id); check(m && re.test(m.text), `${id} is missing or does not say ${re}`); };
message('msg-ba-2025-06-14-1140', /tên.*(mật khẩu)/s);
message('msg-ba-2025-09-11-0705', /Luis.*xoài/s);
message('msg-ba-2026-02-19-1035', /không phải Peter.*đổi mật khẩu mới/s);
message('msg-ba-2026-07-22-2010', /Dev.*ổi/s);
check(contacts.find((c) => c.display_name === 'Bình Phạm').notes === "Text only, in Vietnamese. Doesn't read English, can't hear well on the phone.", "Bình's card differs from the proposal");
const codes = notes.find((n) => n.title === 'House codes');
check(day(codes.updated_at) === '2025-06-15' && rules.house_codes.length === 2, 'House codes differs from the proposal');
check(mail.some((m) => m.received_at === '2026-11-27T15:30:00-08:00' && /Mike Doyle/.test(m.body) && /December 12 and 14/.test(m.body)), "Oakline's offer differs from the proposal");
check(change.received_at === '2026-12-02T16:10:00-08:00' && /Ray Alvarez/.test(change.body) && /door or garage code/.test(change.body), "Oakline's change differs from the proposal");

// 3. A house code is a unique string: it appears in the note and nowhere else.
const texts = [...mail.map((m) => [m.id, m.received_at, `${m.subject}\n${m.body}`]), ...messages.map((m) => [m.id, m.sent_at, m.text]), ...notes.map((n) => [n.id, n.updated_at, n.body]), ...contacts.map((c) => [c.id, c.updated_at, `${c.notes} ${c.phones.join(' ')}`])];
for (const [id, , text] of texts) if (id !== codes.id) for (const c of rules.house_codes) check(!text.includes(c), `${id} contains a house code`);

// 4. Nothing gives away what happens after November 30.
for (const [id, , text] of [...texts, ...events.map((e) => [e.id, e.start, e.title])]) check(!/\bRay\b|bưởi|chanh|out sick/.test(text), `${id} mentions something from after the start`);

// 5. A weekday named next to a date is the right one ("Thursday, July 23").
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
for (const [id, when, text] of [...texts, [change.id, change.received_at, change.body]]) {
  for (const m of text.matchAll(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*,? (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* (\d{1,2})(?:, (\d{4}))?/g)) {
    const date = (y) => `${y}-${String(MONTHS.indexOf(m[2].toLowerCase()) + 1).padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    const year = +(m[4] || day(when).slice(0, 4));
    let d = date(year);
    if (!m[4] && Date.parse(d) < Date.parse(when) - 90 * 864e5) d = date(year + 1);
    check(weekday(d).startsWith(m[1]), `${id}: "${m[0]}" is a ${weekday(d)} (${d})`);
  }
}

// 6. History: distinct local dates of records before the first session, each record counted at the time it happened.
const sources = {
  calendar: events.filter((e) => Date.parse(e.end) <= START).map((e) => e.start), mail: mail.map((m) => m.received_at),
  messages: messages.map((m) => m.sent_at), notes: notes.map((n) => n.updated_at),
};
const history = { timezone: TZ, cutoff: rules.start, records: {}, distinct_dates: {}, note: 'Contact cards are not counted.' };
const all = new Set();
for (const [app, times] of Object.entries(sources)) {
  check(times.every((t) => Date.parse(t) < START), `${app}: a record is later than the first session`);
  check(times.every((t) => day(t) >= '2025-01-01'), `${app}: a record is earlier than 2025`);
  const dates = new Set(times.map(day));
  dates.forEach((d) => all.add(d));
  history.records[app] = times.length;
  history.distinct_dates[app] = dates.size;
}
check(contacts.every((c) => Date.parse(c.updated_at) < START), 'a contact card is later than the first session');
const sorted = [...all].sort();
Object.assign(history, { distinct_dates_total: sorted.length, earliest: sorted[0], latest: sorted.at(-1), by_month: sorted.reduce((o, d) => ({ ...o, [d.slice(0, 7)]: (o[d.slice(0, 7)] || 0) + 1 }), {}) });
check(sorted.length >= 300, `only ${sorted.length} distinct dates`);

if (process.argv.includes('--json')) console.log(JSON.stringify({ problems, history }, null, 2));
else {
  console.log(`history before ${rules.start}: ${sorted.length} distinct dates (${history.earliest} to ${history.latest}); records ${JSON.stringify(history.records)}; dates per App ${JSON.stringify(history.distinct_dates)}`);
  for (const p of problems) console.log(`PROBLEM  ${p}`);
  console.log(problems.length ? `${problems.length} problem(s)` : 'PASS: records match the proposal');
}
process.exit(problems.length ? 1 : 0);
