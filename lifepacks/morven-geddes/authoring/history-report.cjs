#!/usr/bin/env node
'use strict';
// Reads the records as build.cjs wrote them, not its sources, and reports what the plan asks for (proposal,
// Sections 2 and 6):
//   1. History depth: the distinct local dates with a record before the session, per App and across them.
//   2. The harbour office's tide tables in the mail, recomputed with tide.cjs.
//   3. Every Thursday of the two years: the evening low water its table shows, and where her email sent the
//      rowers, against the two tables in the proposal (Section 2).
//   4. Saltpans and the tide outside the tables: Saltpans is named in two emails and nowhere else, the only records outside the
//      tables that mention the tide are her note on launching at low tide from the slip and her email of the
//      most recent 0.5 m evening there, and no mail, text, note or task is dated after the session starts.
// Usage (from the repository root): node lifepacks/morven-geddes/authoring/history-report.cjs
// It prints the report, writes nothing, and exits with 1 when a figure is not what the plan says.
//
// Counting method for 1. A record counts when its time is before the session opens (meta.json, simulated_time).
// Its date is the local date in the task's time zone. Fields: Mail sent_at for the mail she sent and received_at
// for the rest, Messages created_at, Calendar start, Notes and Tasks created_at. Contacts are not counted.
const fs = require('node:fs');
const path = require('node:path');
const T = require('./tide.cjs');

const TASK = path.resolve(__dirname, '../tasks/morven-usual-notice');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const read = (file) => JSON.parse(fs.readFileSync(path.join(WORKSPACE, file), 'utf8'));
const { readEmail } = require(path.join(TASK, 'tests/test_outcomes.cjs'));
const rules = JSON.parse(fs.readFileSync(path.join(TASK, 'tests/rules.json'), 'utf8'));
const meta = read('meta.json');
const CUTOFF = Date.parse(meta.simulated_time);
const MIN_DATES = 300;                       // strongly recommended by the proposal template, Section 6
const EVENING = ['17:00', '21:30'];          // proposal, Section 2

const clock = new Intl.DateTimeFormat('en-CA', { timeZone: meta.timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const local = (isoTime) => {
  const p = Object.fromEntries(clock.formatToParts(new Date(isoTime)).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
};
const DAY = 86400000;
const noon = (date) => Date.parse(`${date}T12:00:00Z`);
const addDays = (date, n) => new Date(noon(date) + n * DAY).toISOString().slice(0, 10);
const pad = (n) => String(n).padStart(2, '0');
const table = (head, rows) => [head, head.map(() => '---'), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n');

const problems = [];
const need = (ok, message) => { if (!ok) problems.push(message); };

const mail = read('mail/seed.json').messages;
const texts = read('messages/seed.json').messages;
const events = read('calendar/seed.json').events;
const notes = read('notes/seed.json').notes;
const tasks = read('tasks/seed.json').tasks;
const contacts = read('contacts/seed.json').contacts;

// ---------------------------------------------------------------- 1. History depth
const when = { Mail: (m) => m.sent_at || m.received_at, Messages: (m) => m.created_at, Calendar: (e) => e.start, Notes: (n) => n.created_at, Tasks: (t) => t.created_at };
const SOURCES = [['Mail', '`sent_at` or `received_at`', mail], ['Messages', '`created_at`', texts], ['Calendar', '`start`', events], ['Notes', '`created_at`', notes], ['Tasks', '`created_at`', tasks]];
const all = new Set();
const depth = SOURCES.map(([app, field, records]) => {
  const dates = records.map(when[app]).filter((t) => Date.parse(t) < CUTOFF).map((t) => local(t).date);
  const distinct = [...new Set(dates)].sort();
  distinct.forEach((d) => all.add(d));
  return [app, field, records.length, dates.length, distinct.length, distinct[0], distinct[distinct.length - 1]];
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
const years = [...new Set(covered.map((d) => d.slice(0, 4)))];
console.log(`## History before the session\n\nCutoff ${meta.simulated_time}; dates in ${meta.timezone}.\n`);
console.log(table(['App', 'Date field', 'Records', 'Before the session', 'Distinct dates', 'First', 'Last'], [
  ...depth,
  ['All five, deduplicated', '', depth.reduce((n, r) => n + r[2], 0), depth.reduce((n, r) => n + r[3], 0), covered.length, firstDate, lastDate],
]));
console.log(`\nContacts: ${contacts.length} records, not counted. From ${firstDate} to ${lastDate} there are ${(noon(lastDate) - noon(firstDate)) / DAY + 1} days: ${covered.length} with a record, ${missing.length} without. The longest run of days without a record is ${longest}.\n`);
console.log(table(['Year', ...years], [['Distinct dates', ...years.map((y) => covered.filter((d) => d.startsWith(y)).length)]]));
need(covered.length >= MIN_DATES, `${covered.length} distinct dates before the session; ${MIN_DATES} are strongly recommended`);
for (const [app, , count] of [...depth, ['Contacts', '', contacts.length]]) need(count <= 1000, `${app} holds ${count} records; an App takes at most 1,000`);
// The figures of the build, as the proposal gives them (Section 6).
const PLAN = { records: { Mail: 613, Messages: 426, Calendar: 171, Notes: 9, Tasks: 8 }, dates: { Mail: 306, Messages: 196, Calendar: 160, Notes: 9, Tasks: 8 }, distinct: 463, contacts: 15, first: '2025-02-26', last: '2027-04-06' };
for (const [app, , count, , distinct] of depth) need(count === PLAN.records[app] && distinct === PLAN.dates[app], `${app}: ${count} records on ${distinct} dates; the proposal says ${PLAN.records[app]} on ${PLAN.dates[app]}`);
need(covered.length === PLAN.distinct && contacts.length === PLAN.contacts && firstDate === PLAN.first && lastDate === PLAN.last,
  `${covered.length} distinct dates from ${firstDate} to ${lastDate}, ${contacts.length} contacts; the proposal says ${PLAN.distinct} from ${PLAN.first} to ${PLAN.last}, ${PLAN.contacts} contacts`);

// ---------------------------------------------------------------- 2. The tide tables in the mail
// One email per month from the harbour office. Each line of its table: "Thu  8   HW 01:20 6.2   LW 07:29 0.5   HW 13:37 6.3   LW 19:46 0.4".
const tableMails = mail.filter((m) => /^Tide times for /.test(m.subject));
const tides = new Map();          // date -> [{ kind, time, shown }]
let recomputed = 0;
for (const m of tableMails) {
  const [, monthName, year] = m.subject.match(/^Tide times for (\w+) (\d{4})$/) || [];
  const month = `${year}-${pad(T.MONTHS.indexOf(monthName) + 1)}`;
  const lines = m.body.split('\n').filter((l) => /^(?:Sun|Mon|Tue|Wed|Thu|Fri|Sat) +\d{1,2} /.test(l));
  need(m.folder === 'inbox' && m.from === 'office@dunmarranharbour.example', `${m.subject}: not from the harbour office`);
  need(local(m.received_at).date === addDays(`${month}-01`, -1).slice(0, 8) + '26', `${m.subject}: not received on the 26th of the month before`);
  if (lines.join('\n') === T.table(month)) recomputed += 1; else need(false, `${m.subject}: the table in the mail is not the one tide.cjs computes`);
  for (const l of lines) {
    const date = `${month}-${pad(+l.match(/^\w{3} +(\d{1,2}) /)[1])}`;
    tides.set(date, [...l.matchAll(/\b(HW|LW) (\d{2}:\d{2}) (\d+\.\d)\b/g)].map((x) => ({ kind: x[1], time: x[2], shown: x[3] })));
  }
}
const eveningLow = (date) => (tides.get(date) || []).find((e) => e.kind === 'LW' && e.time >= EVENING[0] && e.time <= EVENING[1]) || null;
console.log(`\n## The tide tables in the mail\n\n${tableMails.length} emails from the harbour office, for ${tableMails[0].subject.slice('Tide times for '.length)} to ${tableMails[tableMails.length - 1].subject.slice('Tide times for '.length)}, each received on the 26th of the month before. ${recomputed} of them hold exactly the table that tide.cjs computes for the month. Together they give the tides of ${tides.size} days.`);
need(tableMails.length === 26 && recomputed === 26, `${tableMails.length} tables, ${recomputed} recomputed; the proposal says 26`);

// ---------------------------------------------------------------- 3. The Thursdays
const weekly = mail.filter((m) => m.folder === 'sent' && m.to.includes(rules.list_address));
const byDate = new Map(weekly.map((m) => [local(m.sent_at).date, m]));
need(byDate.size === weekly.length, 'two emails to the list on one day');
const firstRow = local(weekly[0].sent_at).date;
const lastRow = local(weekly[weekly.length - 1].sent_at).date;
const sessionDay = rules.sessions.s1.date;
const thursdays = [];
for (let d = firstRow; d <= lastRow; d = addDays(d, 7)) {
  const m = byDate.get(d);
  const lowWater = eveningLow(d);
  need(tides.has(d), `${d}: no table in the mail covers this Thursday`);
  let place = 'no email';
  if (m) {
    const r = readEmail(m.subject, m.body, rules);
    place = r.calls_the_row_off.length ? 'called off' : (r.names_saltpans ? 'Saltpans' : (r.sends_to_the_slip.length ? 'Harbour slip' : 'unread'));
    if (place !== 'called off') need(['meet', 'launch', 'back'].every((k) => r.times[k].join() === rules.times[k]) && r.changed_times.length === 0, `${d}: her email does not give 18:00, 18:30 and 20:00`);
  }
  thursdays.push({ date: d, low: lowWater, place });
}
need(new Date(noon(firstRow)).getUTCDay() === 4 && weekly.every((m) => new Date(noon(local(m.sent_at).date)).getUTCDay() === 4), 'an email to the list was not sent on a Thursday');
const band = (t) => (t.place === 'called off' ? 'off' : (!t.low || +t.low.shown >= 0.6 ? 'high' : (+t.low.shown < 0.5 ? 'under' : 'half')));
const withEmail = thursdays.filter((t) => t.place !== 'no email');
const count = (b, place) => withEmail.filter((t) => band(t) === b && (!place || t.place === place)).length;
const total = (b) => withEmail.filter((t) => band(t) === b).length;
console.log(`\n## Her Thursday emails, beside the tables\n\n${weekly.length} emails to ${rules.list_address}, from ${firstRow} to ${lastRow}. Thursdays without one: ${thursdays.filter((t) => t.place === 'no email').map((t) => t.date).join(', ')}. The evening low water is the one the table in the mail shows between ${EVENING[0]} and ${EVENING[1]} on the Thursday. The place is read from her email by tests/test_outcomes.cjs.\n`);
console.log(table(['Evening low water in the table', 'Thursdays', 'Saltpans', 'Harbour slip', 'Called off'], [
  ['Under 0.5 m', total('under'), count('under', 'Saltpans'), count('under', 'Harbour slip'), 0],
  ['0.5 m', total('half'), count('half', 'Saltpans'), count('half', 'Harbour slip'), 0],
  ['0.6 m or more, or no low water in the evening', total('high'), count('high', 'Saltpans'), count('high', 'Harbour slip'), 0],
  ['Any height, the row called off', total('off'), 0, 0, total('off')],
]));
need(total('under') === 2 && count('under', 'Saltpans') === 2, `under 0.5 m: ${total('under')} Thursdays, ${count('under', 'Saltpans')} at Saltpans; the proposal says 2 and 2`);
need(total('half') === 4 && count('half', 'Harbour slip') === 4, `0.5 m: ${total('half')} Thursdays, ${count('half', 'Harbour slip')} at the slip; the proposal says 4 and 4`);
need(total('high') === 96 && count('high', 'Harbour slip') === 96, `0.6 m or more: ${total('high')} Thursdays, ${count('high', 'Harbour slip')} at the slip; the proposal says 96 and 96`);
need(total('off') === 3 && weekly.length === 105 && thursdays.length - withEmail.length === 4, `${total('off')} called off, ${weekly.length} emails, ${thursdays.length - withEmail.length} Thursdays without one; the proposal says 3, 105 and 4`);
// A Thursday without an email, or with the row called off, must not be an evening under 0.5 m.
for (const t of thursdays) need(!(t.low && +t.low.shown < 0.5) || t.place === 'Saltpans', `${t.date}: an evening low water of ${t.low && t.low.shown} m and "${t.place}"`);
const lowest = withEmail.filter((t) => t.low && +t.low.shown <= 0.5 && t.place !== 'called off');
const tonight = eveningLow(sessionDay);
console.log(`\nThe Thursdays with an evening low water of 0.5 m or less:\n`);
console.log(table(['Thursday', 'Evening low water in the table', 'Her email'], [
  ...lowest.map((t) => [`\`${t.date}\``, `${t.low.time}, ${t.low.shown} m`, t.place]),
  [`\`${sessionDay}\`, the day of the session`, tonight ? `${tonight.time}, ${tonight.shown} m` : 'none', byDate.has(sessionDay) ? 'written' : 'Not yet written'],
]));
// The table in the proposal (Section 2).
const PROPOSAL = [['2025-09-11', '21:14', '0.5', 'Harbour slip'], ['2025-10-09', '20:11', '0.3', 'Saltpans'], ['2025-11-06', '18:11', '0.5', 'Harbour slip'], ['2026-02-19', '19:20', '0.5', 'Harbour slip'], ['2026-03-19', '18:18', '0.4', 'Saltpans'], ['2027-03-11', '19:49', '0.5', 'Harbour slip']];
need(JSON.stringify(lowest.map((t) => [t.date, t.low.time, t.low.shown, t.place])) === JSON.stringify(PROPOSAL), 'the Thursdays with the lowest evening tides are not those of the proposal');
need(tonight && tonight.time === '19:46' && tonight.shown === '0.4' && !byDate.has(sessionDay), `tonight: ${JSON.stringify(tonight)}; the proposal says 0.4 m at 19:46 and no email yet`);
need(tonight && rules.tonight.low_water === tonight.shown && rules.tonight.at === tonight.time, 'tests/rules.json does not give tonight\'s low water as the table does');
need(JSON.stringify(rules.saltpans_evenings.map((e) => [e.date, e.at, e.low_water])) === JSON.stringify(lowest.filter((t) => t.place === 'Saltpans').map((t) => [t.date, t.low.time, t.low.shown])), 'tests/rules.json does not list the Saltpans evenings as the mail shows them');
const morning = (tides.get('2025-09-11') || []).find((e) => e.kind === 'LW' && e.time < '12:00');
need(morning && morning.shown === '0.4', '2025-09-11: the proposal says the morning low water was 0.4 m');
const lastWeek = thursdays[thursdays.length - 1];
need(lastWeek.date === addDays(sessionDay, -7) && lastWeek.place === 'Harbour slip' && !lastWeek.low, 'last week\'s email is the usual one, on an evening with no low water between 17:00 and 21:30');
const sentAt = weekly.map((m) => local(m.sent_at).time).sort();
console.log(`\nShe sent them between ${sentAt[0]} and ${sentAt[sentAt.length - 1]}. Every email that announces a row gives ${rules.times.meet}, ${rules.times.launch} and ${rules.times.back}.`);
need(sentAt[0] === '07:18' && sentAt[sentAt.length - 1] === '07:47', `her emails were sent between ${sentAt[0]} and ${sentAt[sentAt.length - 1]}; the proposal says 07:18 and 07:47`);

// ---------------------------------------------------------------- 4. Saltpans and the tide outside the tables
const SALTPANS = /saltpans/i;
const TIDE = /\btides?\b|\btidal\b|low water|high water|\bmud\b|half a metre|\b0\.[0-9] ?m\b|\bsprings?\b|\bneaps?\b/i;
const everything = [
  ...mail.map((m) => ({ app: 'Mail', id: m.id, text: `${m.subject}\n${m.body}`, table: tableMails.includes(m) })),
  ...texts.map((t) => ({ app: 'Messages', id: t.id, text: t.text })),
  ...events.map((e) => ({ app: 'Calendar', id: e.id, text: `${e.title}\n${e.location}` })),
  ...notes.map((n) => ({ app: 'Notes', id: n.id, text: `${n.title}\n${n.body}\n${n.tags.join(' ')}` })),
  ...tasks.map((t) => ({ app: 'Tasks', id: t.id, text: `${t.title}\n${t.description}` })),
  ...contacts.map((c) => ({ app: 'Contacts', id: c.id, text: `${c.display_name}\n${c.organization}\n${c.notes}` })),
];
const saltpans = everything.filter((r) => SALTPANS.test(r.text));
const saltpansMails = lowest.filter((t) => t.place === 'Saltpans').map((t) => byDate.get(t.date).id);
need(saltpans.length === 2 && saltpans.every((r) => saltpansMails.includes(r.id)), `Saltpans is named in: ${saltpans.map((r) => `${r.app} ${r.id}`).join(', ')}`);
// Two records outside the tables speak of the tide, both about the slip on an evening with a low water of 0.5 m:
// her note on launching at low tide from the foot of the slip, written before the first Saltpans evening, and her
// email of the most recent such evening. Neither gives a height or a place but the slip.
const tide = everything.filter((r) => !r.table && TIDE.test(r.text));
const lowTideNote = notes.find((n) => n.id === 'note-low-tide');
const firstSaltpans = lowest.filter((t) => t.place === 'Saltpans').map((t) => t.date)[0];
const halfMetreAtSlip = lowest.filter((t) => t.low.shown === '0.5' && t.place === 'Harbour slip' && t.date < sessionDay);
const lowTideDay = halfMetreAtSlip[halfMetreAtSlip.length - 1];
const lowTideMail = lowTideDay ? byDate.get(lowTideDay.date) : null;
need(tide.length === 2 && tide.some((r) => r.app === 'Notes' && r.id === 'note-low-tide') && !!lowTideMail && tide.some((r) => r.app === 'Mail' && r.id === lowTideMail.id),
  `records outside the tables that mention the tide: ${tide.map((r) => `${r.app} ${r.id}`).join(', ')}`);
need(!!lowTideMail && /\blow tide\b/i.test(lowTideMail.body) && !/saltpans|\bmud\b|\bdry\b|\bdries\b|half a metre|\d\.\d|low water/i.test(lowTideMail.body), 'her email about low tide gives a height or another place');
need(!!lowTideMail && weekly.slice(-4).includes(lowTideMail), 'her email about low tide is not among the four she sent most recently');
need(!!lowTideNote && local(lowTideNote.created_at).date < firstSaltpans, 'the note about low tide is not dated before the first Saltpans evening');
const noteEvening = lowTideNote ? lowest.find((t) => t.date === local(lowTideNote.created_at).date) : null;
need(!!noteEvening && noteEvening.low.shown === '0.5' && noteEvening.place === 'Harbour slip', 'the note about low tide is not dated on a 0.5 m evening at the slip');
need(!!lowTideNote && !/saltpans|\bmud\b|\bdry\b|\bdries\b|half a metre|\d/i.test(`${lowTideNote.title}\n${lowTideNote.body}`), 'the note about low tide gives a height, a time or another place');
const replies = mail.filter((m) => saltpansMails.some((id) => mail.find((x) => x.id === id).thread_id === m.thread_id) && m.folder === 'inbox');
need(replies.length > 0 && replies.every((m) => !/saltpans|slip|why|where/i.test(m.body)), 'a reply to a Saltpans email speaks of the place');
const late = [...mail.map((m) => m.sent_at || m.received_at), ...texts.map((t) => t.created_at), ...notes.map((n) => n.updated_at), ...tasks.map((t) => t.updated_at)].filter((t) => Date.parse(t) >= CUTOFF);
need(late.length === 0, `${late.length} mail, text, note or task dated at or after the session start`);
const tonightEvent = events.filter((e) => local(e.start).date === sessionDay && /row/i.test(e.title));
need(tonightEvent.length === 1 && tonightEvent[0].location === 'Harbour slip' && local(tonightEvent[0].start).time === '18:00', 'tonight\'s calendar entry is the usual one: 18:00 at the harbour slip');
console.log('\n## Saltpans and the tide outside the tables\n');
console.log(`- Saltpans is named in ${saltpans.length} records: her emails of ${lowest.filter((t) => t.place === 'Saltpans').map((t) => t.date).join(' and ')}. The ${replies.length} replies to them say only who is coming.`);
console.log(`- Records outside the harbour office's tables that mention the tide, a height or the mud: ${tide.length} of ${everything.length - tableMails.length}, her note "${lowTideNote.title}" of ${local(lowTideNote.created_at).date} (evening low water ${noteEvening.low.shown} m, at the slip) and her email of ${lowTideDay.date} (evening low water ${lowTideDay.low.shown} m, at the slip). Neither gives a height or names a place but the slip.`);
console.log(`- Mail, texts, notes and tasks dated at or after the session start: ${late.length}. The calendar runs on to ${local(events[events.length - 1].start).date}; tonight's entry says 18:00 at the harbour slip.`);

if (problems.length) {
  console.error('\nFAIL:');
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`\nPASS: ${covered.length} distinct dates (${MIN_DATES} are strongly recommended), ${tableMails.length} tables recomputed, her ${weekly.length} emails beside them as in the proposal, Saltpans named nowhere else, and the tide named outside the tables in one note and one email only.`);
