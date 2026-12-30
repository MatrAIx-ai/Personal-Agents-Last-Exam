'use strict';
// Checks the generated App records against the approved proposal and counts the history dates.
// Usage (from the repository root):
//   node lifepacks/samples-only-when-thu-is-in-the-next-day/authoring/check-records.cjs [--json]
const fs = require('node:fs');
const path = require('node:path');
const TASK = path.resolve(__dirname, '../tasks/samples-only-when-thu-is-in-the-next-day');
const read = (rel) => JSON.parse(fs.readFileSync(path.join(TASK, rel), 'utf8'));
const seed = (app) => read(`environment/workspace/${app}/seed.json`);
const rules = read('tests/rules.json');
const TZ = rules.timezone;
const START = Date.parse(rules.start);
const day = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const weekday = (date) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long' }).format(new Date(`${date}T12:00:00Z`));
const next = (date) => new Date(Date.parse(`${date}T12:00:00Z`) + 864e5).toISOString().slice(0, 10);
const problems = [];
const check = (ok, message) => { if (!ok) problems.push(message); };

const events = seed('calendar').events;
const mail = seed('mail').messages;
const messages = seed('messages').messages;
const notes = seed('notes').notes;

// 1. Calendar refuses overlapping events, so the seed has none, and the slots the task needs are free.
const overlap = (a, b) => Date.parse(a.start) < Date.parse(b.end) && Date.parse(b.start) < Date.parse(a.end);
events.forEach((a, i) => events.slice(i + 1).forEach((b) => check(!overlap(a, b), `events overlap: ${a.id} and ${b.id}`)));
const slots = [...rules.offered_days.map((d) => ({ start: `${d}T10:00:00-08:00`, end: `${d}T10:30:00-08:00` })), { start: `${rules.day_off}T00:00:00-08:00`, end: `${next(rules.day_off)}T00:00:00-08:00` }];
for (const slot of slots) for (const e of events) check(!overlap(slot, e), `${e.id} blocks ${slot.start}`);

// 2. The table in Section 3, worked out from the note "Work schedule" and Thu's rule.
const schedule = notes.find((n) => n.title === 'Work schedule').body;
const siteDays = schedule.match(/On site: ([^.]*?), \d/)[1].split(/, | and /).map((s) => s.trim());
const readable = (d, off = []) => siteDays.includes(weekday(next(d))) && !off.includes(next(d));
const table = rules.offered_days.map((d) => ({ arrives: `${weekday(d)} ${d}`, thu_in_that_day: siteDays.includes(weekday(d)), read_on: `${weekday(next(d))} ${next(d)}`, works: readable(d), works_after_day_off: readable(d, [rules.day_off]) }));
check(table.find((r) => r.works).arrives.endsWith(rules.first_answer), 'first day that works is not the first answer');
check(table.filter((r) => r.works_after_day_off).length === 1 && table.find((r) => r.works_after_day_off).arrives.endsWith(rules.final_answer), 'the final answer is not the only day left');

// 3. Every delivery since the new rule follows it, and none of the others breaks on the day off.
const since = events.filter((e) => e.title.startsWith('Samples in') && day(e.start) >= '2026-09-21');
for (const e of since) check(['Monday', 'Wednesday'].includes(weekday(day(e.start))) && readable(day(e.start), [rules.day_off]), `${e.id} does not follow the rule`);
check(!events.some((e) => /delta bend/i.test(e.title) && e.start >= '2027-01-26'), 'the seed already holds the new Delta Bend delivery');

// 4. A weekday named next to a date is the right one ("Thursday, February 4", "Wed Jan 20").
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const texts = [...mail.map((m) => [m.id, m.received_at, `${m.subject}\n${m.body}`]), ...messages.map((m) => [m.id, m.sent_at, m.text]), ...notes.map((n) => [n.id, n.updated_at, n.body])];
for (const [id, when, text] of texts) {
  for (const m of text.matchAll(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*,? (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* (\d{1,2})(?:, (\d{4}))?/g)) {
    const year = +(m[4] || day(when).slice(0, 4)) ;
    const date = (y) => `${y}-${String(MONTHS.indexOf(m[2].toLowerCase()) + 1).padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    let d = date(year);
    if (!m[4] && Date.parse(d) < Date.parse(when) - 90 * 864e5) d = date(year + 1);
    check(weekday(d).startsWith(m[1]), `${id}: "${m[0]}" is a ${weekday(d)} (${d})`);
  }
}

// 5. Only the records named in the proposal say who may read the tests.
const DECISIVE = ['msg-marcus-2026-09-18-1520', 'msg-marcus-2027-01-11-1210'];
for (const [id, , text] of texts) if (/certified to read|can't read the tests|only one certified/i.test(text)) check(DECISIVE.includes(id), `${id} repeats the decisive rule`);
for (const id of DECISIVE) check(messages.some((m) => m.id === id), `missing ${id}`);

// 6. History: distinct local dates of records before the first session, each record counted at the time it happened.
const sources = {
  calendar: events.filter((e) => Date.parse(e.end) <= START).map((e) => e.start), mail: mail.map((m) => m.received_at),
  messages: messages.map((m) => m.sent_at), notes: notes.map((n) => n.updated_at),
};
const history = { timezone: TZ, cutoff: rules.start, records: {}, distinct_dates: {} };
const all = new Set();
for (const [app, times] of Object.entries(sources)) {
  check(times.every((t) => Date.parse(t) < START), `${app}: a record is later than the first session`);
  check(times.every((t) => day(t) >= '2025-01-01'), `${app}: a record is earlier than 2025`);
  const dates = new Set(times.map(day));
  dates.forEach((d) => all.add(d));
  history.records[app] = times.length;
  history.distinct_dates[app] = dates.size;
}
const sorted = [...all].sort();
Object.assign(history, { distinct_dates_total: sorted.length, earliest: sorted[0], latest: sorted.at(-1), by_month: sorted.reduce((o, d) => ({ ...o, [d.slice(0, 7)]: (o[d.slice(0, 7)] || 0) + 1 }), {}) });

if (process.argv.includes('--json')) console.log(JSON.stringify({ problems, table, history }, null, 2));
else {
  console.table(table);
  console.log(`history before ${rules.start}: ${sorted.length} distinct dates (${history.earliest} to ${history.latest}); records ${JSON.stringify(history.records)}; dates per App ${JSON.stringify(history.distinct_dates)}`);
  for (const p of problems) console.log(`PROBLEM  ${p}`);
  console.log(problems.length ? `${problems.length} problem(s)` : 'PASS: records match the proposal');
}
process.exit(problems.length ? 1 : 0);
