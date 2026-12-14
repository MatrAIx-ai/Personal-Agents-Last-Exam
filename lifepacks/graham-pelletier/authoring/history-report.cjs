#!/usr/bin/env node
'use strict';
// Reads the records as build.cjs wrote them, not its sources, and reports what the plan asks for (proposal,
// Section 6):
//   1. History depth: the distinct local dates with a record before the first session, per App and across them.
//   2. Each legal bundle's working days promised and taken, worked out from the mail alone, against the table
//      in the proposal (Section 2).
//   3. Where a bundle shows outside the mail: one line of the "Jobs" note, without a date promised or delivered,
//      and one calendar entry on the date first promised. Nowhere else.
//   4. That 16:00 to 19:00 is free on every working day a delivery to Nadine could land on.
// Usage (from the repository root): node lifepacks/graham-pelletier/authoring/history-report.cjs
// It prints the report, writes nothing, and exits with 1 when a figure is not what the plan says.
//
// Counting method for 1. A record counts when its time is before the first session opens (meta.json,
// simulated_time). Its date is the local date in the task's time zone. Fields: Mail and Messages received_at,
// Calendar start, Notes and Tasks created_at. Contacts are not counted.
const fs = require('node:fs');
const path = require('node:path');

const WORKSPACE = path.resolve(__dirname, '../tasks/graham-delivery-promise/environment/workspace');
const read = (file) => JSON.parse(fs.readFileSync(path.join(WORKSPACE, file), 'utf8'));
const meta = read('meta.json');
const CUTOFF = Date.parse(meta.simulated_time);
const MIN_DATES = 320;   // proposal, Section 6

const clock = new Intl.DateTimeFormat('en-CA', { timeZone: meta.timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const local = (isoTime) => {
  const p = Object.fromEntries(clock.formatToParts(new Date(isoTime)).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
};
const DAY = 86400000;
const noon = (date) => Date.parse(`${date}T12:00:00Z`);
const addDays = (date, n) => new Date(noon(date) + n * DAY).toISOString().slice(0, 10);
const weekday = (date) => new Date(noon(date)).getUTCDay();
const isWorkingDay = (date) => weekday(date) >= 1 && weekday(date) <= 5;   // Monday to Friday, as the proposal counts
// Working days from a to b, both included.
const workingDays = (a, b) => { let n = 0; for (let d = a; d <= b; d = addDays(d, 1)) if (isWorkingDay(d)) n += 1; return n; };
const pad = (n) => String(n).padStart(2, '0');
const fmt = (n) => n.toLocaleString('en-US');
const table = (head, rows) => [head, head.map(() => '---'), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n');

const problems = [];
const need = (ok, message) => { if (!ok) problems.push(message); };

const mail = read('mail/seed.json').messages;
const texts = read('messages/seed.json').messages;
const events = read('calendar/seed.json').events;
const notes = read('notes/seed.json').notes;
const tasks = read('tasks/seed.json').tasks;

// ---------------------------------------------------------------- 1. History depth
const SOURCES = [['Mail', 'received_at', mail], ['Messages', 'received_at', texts], ['Calendar', 'start', events], ['Notes', 'created_at', notes], ['Tasks', 'created_at', tasks]];
const all = new Set();
const depth = SOURCES.map(([app, field, records]) => {
  const dates = records.filter((r) => Date.parse(r[field]) < CUTOFF).map((r) => local(r[field]).date);
  const distinct = [...new Set(dates)].sort();
  distinct.forEach((d) => all.add(d));
  return [app, `\`${field}\``, records.length, dates.length, distinct.length, distinct[0], distinct[distinct.length - 1]];
});
const covered = [...all].sort();
const [firstDate, lastDate] = [covered[0], covered[covered.length - 1]];
const missing = [];
for (let d = firstDate; d <= lastDate; d = addDays(d, 1)) if (!all.has(d)) missing.push(d);
let longest = 0;
for (let i = 0, run = 0; i < missing.length; i += 1) {
  run = i && missing[i] === addDays(missing[i - 1], 1) ? run + 1 : 1;
  longest = Math.max(longest, run);
}
const months = [...new Set(covered.map((d) => d.slice(0, 7)))];
console.log(`## History before the first session\n\nCutoff ${meta.simulated_time}; dates in ${meta.timezone}.\n`);
console.log(table(['App', 'Date field', 'Records', 'Before the first session', 'Distinct dates', 'First', 'Last'], [
  ...depth,
  ['All five, deduplicated', '', depth.reduce((n, r) => n + r[2], 0), depth.reduce((n, r) => n + r[3], 0), covered.length, firstDate, lastDate],
]));
console.log(`\nFrom ${firstDate} to ${lastDate} there are ${(noon(lastDate) - noon(firstDate)) / DAY + 1} days: ${covered.length} with a record, ${missing.length} without. The longest run of days without a record is ${longest}.\n`);
console.log(table(['Month', ...months], [['Distinct dates', ...months.map((m) => covered.filter((d) => d.startsWith(m)).length)]]));
need(covered.length >= MIN_DATES, `${covered.length} distinct dates before the first session; the plan says at least ${MIN_DATES}`);
for (const [app, , count] of depth) need(count <= 1000, `${app} holds ${count} records; an App takes at most 1,000`);

// ---------------------------------------------------------------- 2. The six bundles, from the mail alone
// The table in the proposal (Section 2).
const PROPOSAL = [
  ['thr-l1', 'Whitlock Legal Language', '2026-02-23', 12400, '2026-03-03', '2026-03-11', 7, 13],
  ['thr-l2', 'Cabinet Vauquelin', '2026-04-13', 18200, '2026-04-24', '2026-05-07', 10, 19],
  ['thr-l3', 'Whitlock Legal Language', '2026-06-01', 9800, '2026-06-08', '2026-06-12', 6, 10],
  ['thr-l4', 'Brisebois Halloran', '2026-09-08', 21500, '2026-09-23', '2026-10-09', 12, 24],
  ['thr-l5', 'Whitlock Legal Language', '2026-10-19', 14700, '2026-10-28', '2026-11-05', 8, 14],
  ['thr-l6', 'Cabinet Vauquelin', '2026-11-30', 11300, '2026-12-07', '2026-12-15', 6, 12],
];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// The date an email names ("Tuesday, March 3"): the first such day on or after the day the email was sent.
const namedDate = (body, sentOn) => {
  const m = body.match(new RegExp(String.raw`\b(${WEEKDAYS.join('|')}), (${MONTHS.join('|')}) (\d{1,2})\b`));
  if (!m) return null;
  for (const year of [+sentOn.slice(0, 4), +sentOn.slice(0, 4) + 1]) {
    const date = `${year}-${pad(MONTHS.indexOf(m[2]) + 1)}-${pad(+m[3])}`;
    if (date >= sentOn && WEEKDAYS[weekday(date)] === m[1]) return date;
  }
  return null;
};
const bundles = PROPOSAL.map(([thread, client, accepted, words, promised, delivered, daysPromised, daysTaken]) => {
  const inThread = mail.filter((m) => m.thread_id === thread).sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at));
  const fromGraham = inThread.filter((m) => m.folder === 'sent');
  const order = inThread[0] || { subject: '', body: '', folder: '' };
  if (fromGraham.length < 2 || order.folder !== 'inbox') { need(false, `${thread}: the mail does not hold an order, an acceptance and a delivery`); return null; }
  const found = {
    accepted: local(fromGraham[0].sent_at).date,
    promised: namedDate(fromGraham[0].body, local(fromGraham[0].sent_at).date),
    delivered: local(fromGraham[fromGraham.length - 1].sent_at).date,
    words: +((`${order.subject}\n${order.body}`.match(/\b(\d{1,3}(?:,\d{3})+) words\b/) || [])[1] || '0').replace(/,/g, ''),
    moreTime: fromGraham.length - 2,
  };
  found.daysPromised = found.promised ? workingDays(found.accepted, found.promised) : null;
  found.daysTaken = workingDays(found.accepted, found.delivered);
  const same = found.accepted === accepted && found.promised === promised && found.delivered === delivered && found.words === words
    && found.daysPromised === daysPromised && found.daysTaken === daysTaken;
  need(same, `${thread}: the mail gives ${JSON.stringify(found)}; the proposal says ${accepted}, ${words} words, ${promised}, ${delivered}, ${daysPromised} and ${daysTaken} working days`);
  return { thread, client, ...found, same };
}).filter(Boolean);
const totalWords = bundles.reduce((n, b) => n + b.words, 0);
const totalDays = bundles.reduce((n, b) => n + b.daysTaken, 0);
console.log('\n## The six legal bundles, from the mail alone\n');
console.log(table(['Thread', 'Client', 'Accepted', 'Words', 'Promised', 'Emails asking for more time', 'Delivered', 'Working days promised', 'Working days taken', 'As in the proposal'],
  bundles.map((b) => [`\`${b.thread}\``, b.client, b.accepted, fmt(b.words), b.promised, b.moreTime, b.delivered, b.daysPromised, b.daysTaken, b.same ? 'yes' : 'NO'])));
console.log(`\nTogether: ${fmt(totalWords)} words in ${totalDays} working days, ${Math.round(totalWords / totalDays)} words per working day.`);
need(bundles.length === 6 && totalWords === 87900 && totalDays === 92, `the bundles come to ${fmt(totalWords)} words in ${totalDays} working days; the proposal says 87,900 in 92`);
const line = mail.filter((m) => /Before I promise a date for a bundle again, I will look at what my last ones took\./.test(m.body));
need(line.length === 1 && line[0].folder === 'sent' && line[0].thread_id === 'thr-l4' && local(line[0].sent_at).date === '2026-10-09', 'his line of October 9 must stand in the email that delivered the September bundle, and only there');

// ---------------------------------------------------------------- 3. Outside the mail
// A contact card for each client says nothing about a job, so Contacts are not read here.
const BUNDLE = /bundle|whitlock|vauquelin|brisebois|halloran/i;
const inTexts = texts.filter((t) => BUNDLE.test(t.text));
const inTasks = tasks.filter((t) => BUNDLE.test(`${t.title}\n${t.description}`));
const inNotes = notes.filter((n) => BUNDLE.test(`${n.title}\n${n.body}`));
const jobs = notes.filter((n) => n.title === 'Jobs');
const jobLines = jobs.length === 1 ? jobs[0].body.split('\n').filter((l) => BUNDLE.test(l)) : [];
need(inTexts.length === 0, `texts that mention a bundle or a legal client: ${inTexts.map((t) => t.id).join(', ')}`);
need(inTasks.length === 0, `tasks that mention a bundle or a legal client: ${inTasks.map((t) => t.id).join(', ')}`);
need(jobs.length === 1 && inNotes.length === 1 && inNotes[0].id === jobs[0].id, 'a note other than "Jobs" mentions a bundle or a legal client');
need(jobs.length === 1 && !/promis|deliver|\bdue\b|\blate\b/i.test(jobs[0].body), 'the "Jobs" note speaks of a date promised or delivered');
need(jobLines.length === bundles.length, `the "Jobs" note holds ${jobLines.length} bundle lines for ${bundles.length} bundles`);
for (const b of bundles) {
  const mine = jobLines.filter((l) => l.startsWith(`${b.accepted} · ${b.client} · `) && l.endsWith(` · ${fmt(b.words)} w`));
  need(mine.length === 1 && mine[0].match(/\d{4}-\d{2}-\d{2}/g).length === 1 && !/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d/i.test(mine[0]),
    `${b.thread}: the "Jobs" note must hold one line with the day he took it and the words, and no other date`);
}
const inCalendar = events.filter((e) => BUNDLE.test(e.title));
need(inCalendar.length === bundles.length, `the calendar holds ${inCalendar.length} bundle entries for ${bundles.length} bundles`);
for (const b of bundles) {
  const firm = b.client.replace(/^Cabinet /, '').split(' ')[0];   // Whitlock, Vauquelin, Brisebois
  const mine = inCalendar.filter((e) => local(e.start).date === b.promised && local(e.start).time === '17:00' && e.title.includes(firm));
  need(mine.length === 1, `${b.thread}: the calendar must hold its delivery at 17:00 on ${b.promised}, the date first promised`);
}
console.log('\n## Outside the mail\n');
console.log(`- "Jobs" note: ${jobLines.length} bundle lines, each with the day he took the job and the words, and no other date.`);
console.log(`- Calendar: ${inCalendar.length} bundle entries, each at 17:00 on the date first promised.`);
console.log(`- Texts, tasks and other notes that mention a bundle or a legal client: ${inTexts.length}, ${inTasks.length}, ${inNotes.length - (jobs.length === 1 ? 1 : 0)}.`);

// ---------------------------------------------------------------- 4. Room for the delivery entry
const [FROM, TO] = ['2027-02-01', '2027-03-12'];
const busy = [];
for (let d = FROM; d <= TO; d = addDays(d, 1)) {
  if (!isWorkingDay(d)) continue;
  const hit = events.filter((e) => e.status !== 'cancelled' && local(e.start).date <= d && local(e.end).date >= d
    && (local(e.start).date < d || local(e.start).time < '19:00') && (local(e.end).date > d || local(e.end).time > '16:00'));
  if (hit.length) busy.push(`${d} (${hit.map((e) => e.title).join(', ')})`);
}
need(busy.length === 0, `16:00 to 19:00 is not free on: ${busy.join('; ')}`);
console.log(`- Calendar from ${FROM} to ${TO}: 16:00 to 19:00 is free on ${busy.length ? 'all but ' + busy.length : 'all'} of the ${workingDays(FROM, TO)} working days.`);

if (problems.length) {
  console.error('\nFAIL:');
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`\nPASS: ${covered.length} distinct dates (the plan says at least ${MIN_DATES}), six bundles as in the proposal, and no bundle outside the mail except in the "Jobs" note and the calendar.`);
