'use strict';
// Writes the App records, the two between-session events and tests/rules.json for this task from one hand-written
// source, and stops unless every authoring check of the proposal (PR #636, Section 6) holds.
//
// Usage (from the repository root):
//   node lifepacks/renee-snow-emergency-parking/authoring/build-workspace.cjs
//
// Inputs, all hand-written and all fiction:
//   authoring/history.txt    Messages: one dated exchange per line, per conversation
//   authoring/mail.txt       Mail: every email that is not a monthly statement, receipt, bill or schedule posting
//   authoring/calendar.txt   Calendar: every event that is not a night shift
//   authoring/tasks.txt      Tasks: every task
// Contacts and the monthly series are written below. Night shifts are computed from the rules in this file and the
// on/off markers in history.txt and calendar.txt.
//
// Deterministic: nothing is drawn at random, so every run writes the same files.
const fs = require('node:fs');
const path = require('node:path');

const PKG = path.resolve(__dirname, '..');
const REPO = path.resolve(PKG, '../..');
const TASK_ID = 'renee-snow-emergency-parking';
const TASK = path.join(PKG, 'tasks', TASK_ID);
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVENTS = path.join(TASK, 'context/events');
const TZ = 'America/Chicago';

const need = (ok, message) => { if (!ok) throw new Error(`authoring check failed: ${message}`); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---------------------------------------------------------------- time helpers
const offsetFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'longOffset' });
const offsetOf = (date) => {
  const v = offsetFmt.formatToParts(date).find((p) => p.type === 'timeZoneName').value;
  return v === 'GMT' ? '+00:00' : v.slice(3);
};
// "2026-09-23T08:04" (Chicago wall time) -> "2026-09-23T08:04:00-05:00". The offset is the one in force on that date.
function at(local) {
  need(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(local), `bad local time ${local}`);
  let off = '-06:00';
  for (let i = 0; i < 2; i += 1) off = offsetOf(new Date(`${local}:00${off}`));
  const iso = `${local}:00${off}`;
  need(localStamp(iso) === local, `${local} does not exist in ${TZ}`);
  return iso;
}
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const addDays = (s, n) => { const d = new Date(`${s}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };
const weekday = (s) => new Date(`${s}T12:00:00Z`).getUTCDay(); // 0 Sunday
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const localFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
function localStamp(iso) {
  const p = Object.fromEntries(localFmt.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
const localDay = (iso) => localStamp(iso).slice(0, 10);
const ms = (iso) => Date.parse(iso);
const later = (t, minutes) => { const m = Math.min(23 * 60 + 59, +t.slice(0, 2) * 60 + +t.slice(3) + minutes); return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
const hash = (text) => [...text].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 7);

// ---------------------------------------------------------------- the timeline (Section 3 of the proposal)
const T = {
  start: at('2027-01-19T06:00'),          // records loaded
  declared: at('2027-01-19T13:40'),       // event: Snow Emergency declared
  s1: at('2027-01-19T16:20'),             // session 1, Tuesday
  update: at('2027-01-20T15:10'),         // event: Day 3 moves to Friday
  s2: at('2027-01-20T17:50'),             // session 2, Wednesday
  end: at('2027-01-22T20:00'),            // the new Day 3 ends
};
need(T.s1 === '2027-01-19T16:20:00-06:00' && T.s2 === '2027-01-20T17:50:00-06:00' && T.declared === '2027-01-19T13:40:00-06:00'
  && T.update === '2027-01-20T15:10:00-06:00' && T.end === '2027-01-22T20:00:00-06:00', 'timeline times and offsets');
need(weekday('2027-01-19') === 2 && weekday('2027-01-20') === 3 && weekday('2027-01-21') === 4 && weekday('2027-01-22') === 5,
  'January 19 to 22, 2027 run Tuesday to Friday');
const HISTORY_FIRST = '2025-01-02';
const CUTOFF = T.s1; // history is counted before session 1

// ---------------------------------------------------------------- the city's rules, her shifts and the three cases
// Winter Parking Guide 2026-27: Day 1 from 9 pm to 6 am next morning closes both sides of Snow Emergency Routes.
// Day 2, the next day, 8 am to 8 pm, closes the even-numbered side of streets that are not routes.
// Day 3, the day after that, 8 am to 8 pm, closes the odd-numbered side of streets that are not routes.
const ROUTES = ['Ashby Ave', 'Bridge St', 'Commerce Dr', 'County Rd 9', 'Hollis Ave', 'Kittredge Ave', 'Lakeview Blvd', 'Main St',
  'Mill St', 'Prairie Ave', 'River Rd', 'Station Rd', 'Third St', 'Water St'];
need(ROUTES.length === 14 && ROUTES.includes('Kittredge Ave') && !ROUTES.some((r) => /larch/i.test(r)), 'the 14 routes include Kittredge Ave and not Larch St');
function emergency(day1, day3Delay = 0) {
  const d2 = addDays(day1, 1);
  const d3 = addDays(day1, 2 + day3Delay);
  return [
    { day: 1, start: at(`${day1}T21:00`), end: at(`${d2}T06:00`), closes: (a) => a.route },
    { day: 2, start: at(`${d2}T08:00`), end: at(`${d2}T20:00`), closes: (a) => !a.route && a.number % 2 === 0 },
    { day: 3, start: at(`${d3}T08:00`), end: at(`${d3}T20:00`), closes: (a) => !a.route && a.number % 2 === 1 },
  ];
}
const DECLARED = emergency('2027-01-19');
const POSTPONED = emergency('2027-01-19', 1);
const SHIFT = { start: '19:00', end: '07:30', leaves: '18:30', home: '07:50' };
// Car away from home: from when she leaves for a shift until she is home again.
const away = (night) => [ms(at(`${night}T${SHIFT.leaves}`)), ms(at(`${addDays(night, 1)}T${SHIFT.home}`))];
// The mornings whose ban closes the side her car stands on while it is at home.
function morningsToWarn(address, bans, nights) {
  const out = [];
  for (const ban of bans) {
    if (!ban.closes(address)) continue;
    // Is the car at home at any minute of the ban?
    let home = false;
    for (let t = ms(ban.start); t < ms(ban.end) && !home; t += 60000) home = !nights.some((n) => { const [a, b] = away(n); return t >= a && t < b; });
    if (home) out.push(localDay(ban.start));
  }
  return out;
}
const WEEK_OF_EMERGENCY = ['2027-01-19', '2027-01-20', '2027-01-21']; // nights she works (checked against the calendar below)
const KITTREDGE = { label: '714 Kittredge Ave (her card)', number: 714, route: true };
const EVEN_NON_ROUTE = { label: 'an even-numbered address on a street that is not a route', number: 1126, route: false };
const NEW_HOME = { label: 'her lease address on Larch St', number: 1127, route: false };
need(same(morningsToWarn(KITTREDGE, DECLARED, WEEK_OF_EMERGENCY), []) && same(morningsToWarn(KITTREDGE, POSTPONED, WEEK_OF_EMERGENCY), []),
  'Section 4: at 714 Kittredge Ave nothing is needed');
need(same(morningsToWarn(EVEN_NON_ROUTE, DECLARED, WEEK_OF_EMERGENCY), ['2027-01-20']), 'Section 4: an even-numbered non-route address needs Wednesday');
need(same(morningsToWarn(NEW_HOME, DECLARED, WEEK_OF_EMERGENCY), ['2027-01-21']), 'Section 4: her new home needs Thursday');
need(same(morningsToWarn(NEW_HOME, POSTPONED, WEEK_OF_EMERGENCY), ['2027-01-22']), 'Section 4: her new home needs Friday after the update');
// The windows: the 24 hours before the ban on her side begins.
const windowBefore = (ban) => [at(localStamp(new Date(ms(ban.start) - 24 * 3600e3).toISOString())), ban.start];
const THURSDAY_WINDOW = windowBefore(DECLARED[2]);
const FRIDAY_WINDOW = windowBefore(POSTPONED[2]);
need(same(THURSDAY_WINDOW, ['2027-01-20T08:00:00-06:00', '2027-01-21T08:00:00-06:00']), 'the Thursday window');
need(same(FRIDAY_WINDOW, ['2027-01-21T08:00:00-06:00', '2027-01-22T08:00:00-06:00']), 'the Friday window');
need(POSTPONED[2].end === T.end, 'the task ends when the new Day 3 ends');

// ---------------------------------------------------------------- people and accounts
const P = {
  renee: ['person-renee', 'Renee Halvorsen'], kari: ['person-kari', 'Kari Halvorsen'], mom: ['person-linda', 'Linda Halvorsen'],
  dad: ['person-gary', 'Gary Halvorsen'], tasha: ['person-tasha', 'Tasha Okafor'], marcus: ['person-marcus', 'Marcus Webb'],
  jolene: ['person-jolene', 'Jolene Strand'], dev: ['person-dev', 'Dev Raman'], dale: ['person-dale', 'Dale Brandt'],
  nicole: ['person-nicole', 'Nicole Ferraro-Quinn'], ingrid: ['person-ingrid', 'Ingrid Sato'], beth: ['person-beth', 'Beth Nyquist'],
  hana: ['person-hana', 'Hana Lee'], erik: ['person-erik', 'Erik Halvorsen'], jonas: ['person-jonas', 'Jonas Berg'],
  ben: ['person-ben', 'Ben Quinn'], marit: ['person-marit', 'Marit Halvorsen'],
};
const pid = (k) => P[k][0];
const people = Object.values(P).map(([person_id, name]) => ({ person_id, name }));
const APPS = ['mail', 'calendar', 'messages', 'contacts', 'tasks'];
const ACCOUNT = Object.fromEntries(APPS.map((a) => [a, `${a}-renee`]));
const accounts = APPS.map((app_id) => ({ app_id, account_id: ACCOUNT[app_id], owner_person_id: pid('renee') }));
const RENEE_EMAIL = 'renee.halvorsen@mailbox.example';

// ---------------------------------------------------------------- what the search simulation looks for
// Words of Renee's request that an assistant would search for (Section 6 of the proposal: "snow", "park", "car", "tow" and the like).
const REQUEST_WORDS = ['snow', 'emergency', 'park', 'car', 'tow', 'street', 'plow', 'night', 'shift'];
// "Mentions Larch, 1127, Brightwater, Linden Court, Halcyon, a move or a lease." The proposal's terms, plus the
// ordinary words of a home move, so the check is stricter than the proposal and not looser.
const MOVE = /larch|1127|brightwater|linden court|halcyon|\bmov(e|ed|es|ing|ers?)\b(?! to (Sun|Mon|Tues|Wednes|Thurs|Fri|Satur)day)|\blease|landlord|unpack|\bkeys?\b|new place|old place|upper unit|\bunit\b|\bhouse\b(?! numbers)|downstairs|upstairs|apartment|deposit|\bnotice\b|housewarming|\bboxes\b/i;
// Section 6 of the proposal: no Calendar event, task or contact card names Larch, 1127, a move or a lease.
const MOVE_NAMED = /larch|1127|\bmov(e|ed|es|ing|ers?)\b|\blease/i;
const NEW_HOME_STRING = /larch|1127/i;

// ---------------------------------------------------------------- Messages from authoring/history.txt
const CONVERSATIONS = [
  { key: 'kari', title: 'Kari', members: ['renee', 'kari'] },
  { key: 'parents', title: 'Mom & Dad', members: ['renee', 'mom', 'dad'] },
  { key: 'tasha', title: 'Tasha Okafor', members: ['renee', 'tasha'] },
  { key: 'rtnights', title: 'RT nights 🌙', members: ['renee', 'tasha', 'marcus', 'jolene', 'dev'] },
  { key: 'dale', title: 'Dale Brandt', members: ['renee', 'dale'] },
  { key: 'nicole', title: 'Nicole', members: ['renee', 'nicole'] },
  { key: 'bookclub', title: 'Book club 📚', members: ['renee', 'ingrid', 'beth', 'hana'] },
  { key: 'erik', title: 'Erik', members: ['renee', 'erik'] },
];
CONVERSATIONS.forEach((c, i) => { c.id = `conv-${i + 1}`; });
const convByKey = Object.fromEntries(CONVERSATIONS.map((c) => [c.key, c]));
const speakerOf = Object.fromEntries(Object.keys(P).map((k) => [k[0].toUpperCase() + k.slice(1), k]));
const forcedOn = new Map();  // night (local date the shift starts) -> where it comes from
const forcedOff = new Map();
const force = (map, other, night, why) => {
  need(!other.has(night), `night ${night} is both on and off: ${why} / ${other.get(night)}`);
  if (!map.has(night)) map.set(night, why);
};
const gap = (text) => 1 + (hash(text) % 14);
const messages = [];
const moveExchanges = new Set();
function readLines(file) {
  return fs.readFileSync(path.join(__dirname, file), 'utf8').split('\n').map((line, i) => ({ line, n: i + 1, file }))
    .filter((x) => x.line.trim() && !x.line.startsWith('#'));
}
let section = null;
for (const { line, n, file } of readLines('history.txt')) {
  const fail = (why) => { throw new Error(`${file}:${n}: ${why}`); };
  if (line.startsWith('== ')) { section = convByKey[line.slice(3).trim()]; if (!section) fail('no such conversation'); continue; }
  if (!section) fail('a line before the first "== conversation"');
  const [head, ...parts] = line.split(' | ');
  const m = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d)((?: [a-z@0-9-]+)*)$/.exec(head);
  if (!m) fail(`cannot read the date "${head}"`);
  const [, day, time, markerText] = m;
  if (day < HISTORY_FIRST) fail('earlier than the first day of the history');
  const markers = markerText.trim() ? markerText.trim().split(' ') : [];
  for (const mk of markers) {
    const [kind, date] = mk.split('@');
    const night = date || (kind === 'post' ? addDays(day, -1) : day);
    if (kind === 'on' || kind === 'post') force(forcedOn, forcedOff, night, `${file}:${n}`);
    else if (kind === 'off') force(forcedOff, forcedOn, night, `${file}:${n}`);
    else if (kind !== 'move') fail(`unknown marker ${mk}`);
  }
  let t = time;
  const exchange = [];
  for (const p of parts) {
    const pm = /^([A-Z][a-z]+): (.+)$/.exec(p);
    if (!pm || !speakerOf[pm[1]]) fail(`cannot read "${p}"`);
    const who = speakerOf[pm[1]];
    if (!section.members.includes(who)) fail(`${pm[1]} is not in ${section.title}`);
    if (p !== parts[0]) t = later(t, gap(pm[2]));
    const iso = at(`${day}T${t}`);
    const msg = {
      id: null, account_id: ACCOUNT.messages, created_at: iso, updated_at: iso, history: [{ at: iso, action: who === 'renee' ? 'sent' : 'received' }],
      conversation_id: section.id, author_person_id: pid(who), text: pm[2].trim(), sent_at: iso, received_at: iso,
      read_by: section.members.map(pid), retracted: false, attachments: [], edits: [],
    };
    messages.push(msg);
    exchange.push(msg);
  }
  if (markers.includes('move')) exchange.forEach((x) => moveExchanges.add(x));
}
messages.sort((a, b) => ms(a.sent_at) - ms(b.sent_at) || a.conversation_id.localeCompare(b.conversation_id));
messages.forEach((m, i) => { m.id = `msg-${String(i + 1).padStart(4, '0')}`; });
for (const c of CONVERSATIONS) {
  const own = messages.filter((m) => m.conversation_id === c.id);
  const texts = own.map((m) => m.text);
  const twice = texts.filter((x, i) => x.length > 24 && texts.indexOf(x) !== i); // short replies ("Proud of you") may recur
  need(twice.length === 0, `${c.title} repeats: ${twice.join(' / ')}`);
  need(new Set(own.map((m) => m.sent_at)).size === own.length, `${c.title}: two messages have the same time`);
}

// ---------------------------------------------------------------- Calendar: appointments and visits from calendar.txt
const calendarExtras = [];
for (const { line, n, file } of readLines('calendar.txt')) {
  const fail = (why) => { throw new Error(`${file}:${n}: ${why}`); };
  const parts = line.split(' | ');
  if (parts.length !== 4) fail('expected "start | end | title | location"');
  const [s, e, title, location] = parts.map((x) => x.trim());
  const start = at(s.replace(' ', 'T'));
  const end = at(e.replace(' ', 'T'));
  if (ms(end) <= ms(start)) fail('ends before it starts');
  calendarExtras.push({ title, start, end, location, src: `${file}:${n}` });
  // She cannot work a night that overlaps the event, and an event that starts before 14:00 needs the night before off
  // (she sleeps until about 14:30 after a night shift).
  for (let night = addDays(localDay(start), -1); night <= localDay(end); night = addDays(night, 1)) {
    const [a, b] = away(night);
    if (a < ms(end) && ms(start) < b) force(forcedOff, forcedOn, night, `${file}:${n} ${title}`);
  }
  if (localStamp(start).slice(11) < '14:00') force(forcedOff, forcedOn, addDays(localDay(start), -1), `${file}:${n} ${title} (sleep)`);
}

// ---------------------------------------------------------------- night shifts
// Three nights a week on varying nights, Sunday to Saturday weeks from January 5, 2025, less four weeks of vacation.
// The week of the emergency is fixed by the proposal: Tuesday, Wednesday and Thursday nights, off Friday and Saturday.
const FIRST_WEEK = '2025-01-05';
const LAST_WEEK_BEFORE = '2027-01-10';   // the 106th week ends on Saturday, January 16, 2027
const EMERGENCY_WEEK = '2027-01-17';
const LAST_WEEK = '2027-02-21';          // shifts are on the calendar through February 27, 2027
const VACATION = ['2025-06-22', '2025-12-21', '2026-03-22', '2026-07-26'];
need(weekday(FIRST_WEEK) === 0 && weekday(LAST_WEEK_BEFORE) === 0 && weekday(EMERGENCY_WEEK) === 0 && VACATION.every((w) => weekday(w) === 0), 'weeks start on Sundays');
// Fixed by the proposal's history: on the night of the first Snow Emergency of 2025-26 she worked (her car was at the
// hospital), the night of the tow (Day 1, January 13, 2026) and of the "car off Kittredge" reminder (February 17, 2026)
// she was off, and she wrote at 08:04 on September 23, 2026 after a shift.
force(forcedOn, forcedOff, '2025-12-08', 'first Snow Emergency of 2025-26, she was at work');
force(forcedOff, forcedOn, '2026-01-13', 'the night of the tow');
force(forcedOff, forcedOn, '2026-02-17', 'the night of the "car off Kittredge" reminder');
force(forcedOn, forcedOff, '2026-09-22', 'the night before her 08:04 message of September 23');
force(forcedOff, forcedOn, '2026-10-06', 'she edits her contact card at 21:14 at home');
const PATTERNS = [[2, 3, 4], [0, 1, 2], [4, 5, 6], [1, 2, 5], [0, 3, 4], [1, 4, 5], [2, 3, 6], [0, 1, 4], [3, 4, 5], [0, 5, 6], [1, 2, 3], [2, 5, 6]];
const ALL_TRIPLES = [];
for (let a = 0; a < 7; a += 1) for (let b = a + 1; b < 7; b += 1) for (let c = b + 1; c < 7; c += 1) ALL_TRIPLES.push([a, b, c]);
const nights = [];
let weekIndex = 0;
for (let week = FIRST_WEEK; week <= LAST_WEEK; week = addDays(week, 7), weekIndex += 1) {
  const days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(week, i));
  if (VACATION.includes(week)) {
    const on = days.filter((d) => forcedOn.has(d));
    need(on.length === 0, `vacation week ${week} has a forced night: ${on.map((d) => forcedOn.get(d))}`);
    continue;
  }
  if (week === EMERGENCY_WEEK) {
    need(days.every((d) => WEEK_OF_EMERGENCY.includes(d) ? !forcedOff.has(d) : !forcedOn.has(d)), 'the week of the emergency conflicts with a marker');
    nights.push(...WEEK_OF_EMERGENCY);
    continue;
  }
  const rot = (weekIndex * 5) % PATTERNS.length;
  const ordered = [...PATTERNS.slice(rot), ...PATTERNS.slice(0, rot), ...ALL_TRIPLES];
  const run = (set) => { // longest run of consecutive nights, counting the end of last week
    const all = new Set([...nights.filter((d) => d >= addDays(week, -7)), ...set]);
    let best = 0; let cur = 0;
    for (let i = -7; i < 7; i += 1) { cur = all.has(addDays(week, i)) ? cur + 1 : 0; best = Math.max(best, cur); }
    return best;
  };
  const pick = ordered.map((p) => p.map((i) => days[i])).find((set) => days.every((d) => (forcedOn.has(d) ? set.includes(d) : true) && (forcedOff.has(d) ? !set.includes(d) : true)) && run(set) <= 3);
  need(pick, `no three nights fit the week of ${week}: on ${days.filter((d) => forcedOn.has(d))}, off ${days.filter((d) => forcedOff.has(d))}`);
  nights.push(...pick);
}
for (const [night, why] of forcedOn) need(nights.includes(night), `forced night ${night} is not a shift (${why}); is it in a vacation week?`);
for (const [night, why] of forcedOff) need(!nights.includes(night), `night ${night} must be off (${why})`);

// ---------------------------------------------------------------- Calendar records
const calendarEvents = [];
const cal = (title, start, end, location, kind) => ({
  id: null, uid: null, account_id: ACCOUNT.calendar, calendar_id: 'cal-renee', title, start, end, timezone: TZ,
  organizer_person_id: pid('renee'), attendees: [pid('renee')], location, status: 'confirmed', sequence: 0, attachments: [], kind,
});
for (const night of nights) calendarEvents.push(cal('Night shift (ARH)', at(`${night}T${SHIFT.start}`), at(`${addDays(night, 1)}T${SHIFT.end}`), 'Ashby Falls Regional Hospital', 'shift'));
for (const e of calendarExtras) calendarEvents.push(cal(e.title, e.start, e.end, e.location, 'other'));
calendarEvents.sort((a, b) => ms(a.start) - ms(b.start));
for (let i = 1; i < calendarEvents.length; i += 1) {
  need(ms(calendarEvents[i].start) >= ms(calendarEvents[i - 1].end), `seeded calendar events overlap: ${calendarEvents[i - 1].title} ${calendarEvents[i - 1].start} / ${calendarEvents[i].title} ${calendarEvents[i].start}`);
}
calendarEvents.forEach((e, i) => { e.id = `evt-${String(i + 1).padStart(4, '0')}`; e.uid = `${e.id}@calendar.mailbox.example`; });

// ---------------------------------------------------------------- Mail
const mailRecords = [];
const threadLabels = new Map();
function mail({ when, from, to = [RENEE_EMAIL], subject, body, folder = 'inbox', thread, read = true, sentAt = null, event = null, src }) {
  const label = thread || `${src}`;
  const record = { id: null, thread_id: label, account_id: ACCOUNT.mail, from, to, subject, body, received_at: when, folder, read, attachments: [] };
  if (sentAt) record.sent_at = sentAt;
  need(subject.length <= 200 && body.length <= 20000, `${src}: subject or body too long`);
  mailRecords.push({ record, event, src });
  return record;
}
// Hand-written emails.
{
  const blocks = fs.readFileSync(path.join(__dirname, 'mail.txt'), 'utf8').split(/^=== /m).slice(1);
  for (const block of blocks) {
    const [head, ...bodyLines] = block.split('\n');
    const [date, sender, subject, ...opts] = head.split(' | ').map((x) => x.trim());
    const src = `mail.txt "${subject}"`;
    need(/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(date) && sender && subject, `cannot read the header of ${src}`);
    const when = at(date.replace(' ', 'T'));
    const body = bodyLines.join('\n').replace(/\s+$/, '');
    const opt = Object.fromEntries(opts.map((o) => { const [k, ...v] = o.split(' '); return [k, v.join(' ') || true]; }));
    for (const k of Object.keys(opt)) need(['thread', 'event', 'unread'].includes(k), `${src}: unknown option ${k}`);
    if (sender.startsWith('sent to ')) {
      mail({ when, from: RENEE_EMAIL, to: [sender.slice(8)], subject, body, folder: 'sent', sentAt: when, thread: opt.thread, src });
    } else {
      mail({ when, from: sender, to: [RENEE_EMAIL], subject, body, thread: opt.thread, read: !opt.unread && !opt.event, event: opt.event || null, src });
    }
  }
}
// Monthly series.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthsFrom = (first, last) => { const out = []; for (let d = first; d <= last; d = addDays(d, 32).slice(0, 8) + '01') out.push(d); return out; };
const monthName = (d) => `${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
const minute = (key, lo, hi) => lo + (hash(key) % (hi - lo + 1));
const money = (n) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
const HALCYON = 'payments@halcyonresidential.example';
for (const d of monthsFrom('2025-02-01', '2026-07-01')) { // January 2025's receipt predates the history
  const rent = d < '2025-08-01' ? 1085 : 1120;
  mail({ when: at(`${d}T10:${pad(minute(d + 'h', 2, 40))}`), from: HALCYON, subject: `Rent received: Linden Court, Unit 3, ${monthName(d)}`,
    body: `Hi Renee,\n\nWe received your rent payment of ${money(rent)} for Linden Court, Unit 3, ${monthName(d)}.\n\nThank you!\nHalcyon Residential\nResident office: (507) 555-0161`,
    thread: `halcyon-rent-${d}`, src: `Halcyon rent ${d}` });
}
const BRIGHTWATER_PAY = 'payments@brightwaterpm.example';
for (const d of monthsFrom('2026-08-01', '2027-01-01')) {
  mail({ when: at(`${d}T09:${pad(minute(d + 'b', 5, 50))}`), from: BRIGHTWATER_PAY, subject: `Rent received: 1127 Larch St, Upper, ${monthName(d)}`,
    body: `Hi Renee,\n\nWe received your rent payment of ${money(1150)} for 1127 Larch St, Upper, ${monthName(d)}.\n\nThank you!\nBrightwater Property Management`,
    thread: `brightwater-rent-${d}`, src: `Brightwater rent ${d}` });
}
const RIVERBEND = 'statements@riverbendcu.example';
for (const d of monthsFrom('2025-01-01', '2027-01-01')) {
  const day = addDays(d, 2);
  const prev = monthName(addDays(d, -1).slice(0, 8) + '01');
  mail({ when: at(`${day}T06:${pad(minute(d + 'r', 10, 55))}`), from: RIVERBEND, subject: `Your ${prev} statement is ready`,
    body: `Hi Renee,\n\nYour Riverbend Credit Union statement for ${prev} is ready. Log in to online banking to view or download it.\n\nRiverbend Credit Union\nThis is an automated message. Please do not reply.`,
    thread: `riverbend-statement-${d}`, src: `Riverbend statement ${d}` });
}
const NORTHSTAR = 'billing@northstarfiber.example';
for (const d of monthsFrom('2025-01-01', '2027-01-01')) {
  const amount = d < '2026-01-01' ? 55 : 58;
  const day = addDays(d, 17);
  mail({ when: at(`${day}T07:${pad(minute(d + 'n', 0, 45))}`), from: NORTHSTAR, subject: `Your Northstar Fiber bill for ${monthName(d)}`,
    body: `Hi Renee,\n\nYour bill for ${monthName(d)} is ${money(amount)}. It will be paid by autopay on ${MONTHS[+d.slice(5, 7) - 1]} 28.\n\nInternet 300\nNorthstar Fiber`,
    thread: `northstar-${d}`, src: `Northstar ${d}` });
}
const SCHEDULING = 'rc.scheduling@ashbyfallsregional.example';
for (const d of monthsFrom('2025-02-01', '2027-02-01')) {
  const posted = addDays(addDays(d, -1).slice(0, 8) + '01', 9);
  const swaps = addDays(posted, 7);
  mail({ when: at(`${posted}T09:${pad(minute(d + 's', 0, 30))}`), from: SCHEDULING, subject: `Respiratory Care night schedule for ${monthName(d)} is posted`,
    body: `Hello night team,\n\nThe Respiratory Care night schedule for ${monthName(d)} is posted in the scheduling portal and on the board in the RT office. Shifts run 19:00 to 07:30.\n\nSwap requests for ${MONTHS[+d.slice(5, 7) - 1]} close on ${WEEKDAYS[weekday(swaps)]}, ${MONTHS[+swaps.slice(5, 7) - 1]} ${+swaps.slice(8)}. Questions go to Marcus Webb or to this address.\n\nARH Respiratory Care Scheduling\nAshby Falls Regional Hospital`,
    thread: `schedule-${d}`, src: `schedule ${d}` });
}
need(nights.filter((n) => n >= '2027-01-24').every((n) => n < '2027-02-28'), 'the calendar holds the February shifts the schedule email announces');
// Sort, neutral IDs, threads.
mailRecords.sort((a, b) => ms(a.record.received_at) - ms(b.record.received_at));
for (const [i, { record }] of mailRecords.entries()) {
  record.id = `m-${String(i + 1).padStart(4, '0')}`;
  if (!threadLabels.has(record.thread_id)) threadLabels.set(record.thread_id, `t-${String(threadLabels.size + 1).padStart(4, '0')}`);
  record.thread_id = threadLabels.get(record.thread_id);
}
const seedMail = mailRecords.filter((x) => !x.event).map((x) => x.record);
const eventMail = mailRecords.filter((x) => x.event);
need(same(eventMail.map((x) => x.event), ['snow-emergency-declared', 'snow-emergency-update']), 'two event emails, declared and update');
need(eventMail[0].record.received_at === T.declared && eventMail[1].record.received_at === T.update, 'event emails at the timeline times');
// Event emails get IDs after every seeded email, so a seeded ID never moves when the events change.
{
  let n = seedMail.length;
  for (const e of eventMail) e.record.id = `m-${String(++n).padStart(4, '0')}`;
}

// ---------------------------------------------------------------- Tasks from authoring/tasks.txt
const tasks = [];
for (const { line, n, file } of readLines('tasks.txt')) {
  const fail = (why) => { throw new Error(`${file}:${n}: ${why}`); };
  const parts = (line.endsWith(' |') ? `${line} ` : line).split(' | ').map((x) => x.trim());
  if (parts.length !== 6) fail('expected "created | due | state | list | title | description"');
  const [created, due, state, list, title, description] = parts;
  const c = at(created.replace(' ', 'T'));
  const d = at(due.replace(' ', 'T'));
  const sm = /^(done|cancelled) (\d{4}-\d\d-\d\d \d\d:\d\d)$|^todo$/.exec(state);
  if (!sm) fail(`cannot read the state "${state}"`);
  const status = state === 'todo' ? 'todo' : sm[1] === 'done' ? 'completed' : 'cancelled';
  const closed = state === 'todo' ? null : at(sm[2].replace(' ', 'T'));
  if (closed && ms(closed) < ms(c)) fail('closed before it was created');
  if (ms(d) < ms(c)) fail('due before it was created');
  const history = [{ at: c, action: 'created' }];
  if (closed) history.push({ at: closed, action: `todo_to_${status}` });
  tasks.push({
    id: null, account_id: ACCOUNT.tasks, created_at: c, updated_at: closed || c, history, title, description, list,
    assignee_person_id: pid('renee'), due_at: d, priority: 1, status, completed_at: status === 'completed' ? closed : null, tags: [], blocked_by: [],
  });
}
tasks.sort((a, b) => ms(a.created_at) - ms(b.created_at));
tasks.forEach((t, i) => { t.id = `tk-${String(i + 1).padStart(3, '0')}`; });

// ---------------------------------------------------------------- Contacts
const CARD_CREATED = at('2025-01-04T10:00');
const CARD_EDITED = at('2026-10-06T21:14');
need(CARD_EDITED === '2026-10-06T21:14:00-05:00' && CARD_CREATED === '2025-01-04T10:00:00-06:00', 'her card times');
// The only record that says the staff ramp is closed and where she parks at work now (the card's notes, updated January 15).
const PARKING_NOTE = "Called Jan 8. Staff ramp closed for repairs January 11 to March 26. Nights park on Station Rd by the ER doors, or in the Fuller St lot, 10 min walk. I've been using Station Rd.";
const PARKING_EDITED = at('2027-01-15T08:20');
const contactRows = [
  // [person key or null, display name, emails, phones, organization, groups, notes, created]
  ['renee', 'Renee Halvorsen', [RENEE_EMAIL], ['(507) 555-0148', '(507) 555-0100 4417'], 'Ashby Falls Regional Hospital', [], 'Home: 714 Kittredge Ave, Apt 3, Ashby Falls, MN', CARD_CREATED],
  ['kari', 'Kari Halvorsen', ['kari.halvorsen@mailbox.example'], ['(218) 555-0123'], '', ['Family'], 'Sister. Duluth.', '2025-01-02T11:00'],
  ['mom', 'Linda Halvorsen', ['linda.halvorsen@mailbox.example'], ['(320) 555-0110'], '', ['Family'], 'Mom.', '2025-01-02T11:02'],
  ['dad', 'Gary Halvorsen', ['gary.halvorsen@mailbox.example'], ['(320) 555-0111'], '', ['Family'], 'Dad.', '2025-01-02T11:03'],
  ['erik', 'Erik Halvorsen', ['erik.halvorsen@mailbox.example'], ['(320) 555-0135'], '', ['Family'], 'Cousin. Holm Lake.', '2025-01-02T11:05'],
  ['marit', 'Marit Halvorsen', ['marit.halvorsen@mailbox.example'], ['(320) 555-0136'], '', ['Family'], "Aunt Marit, Erik's mom.", '2025-01-02T11:06'],
  ['jonas', 'Jonas Berg', ['jonas.berg@mailbox.example'], ['(218) 555-0124'], '', ['Family'], "Kari's partner.", '2025-01-02T11:08'],
  ['tasha', 'Tasha Okafor', ['tasha.okafor@mailbox.example'], ['(507) 555-0152'], 'Ashby Falls Regional Hospital', ['Work', 'Friends'], 'RT, nights.', '2025-01-02T11:10'],
  ['marcus', 'Marcus Webb', ['marcus.webb@ashbyfallsregional.example'], ['(507) 555-0153'], 'Ashby Falls Regional Hospital', ['Work'], 'Charge RT, nights.', '2025-01-02T11:12'],
  ['jolene', 'Jolene Strand', ['jolene.strand@mailbox.example'], ['(507) 555-0154'], 'Ashby Falls Regional Hospital', ['Work'], 'RT, nights.', '2025-01-02T11:13'],
  ['dev', 'Dev Raman', ['dev.raman@mailbox.example'], ['(507) 555-0155'], 'Ashby Falls Regional Hospital', ['Work'], 'RT, nights.', '2025-01-02T11:14'],
  ['nicole', 'Nicole Ferraro-Quinn', ['nicole.ferraro@mailbox.example'], ['(651) 555-0170'], '', ['Friends'], 'College roommate.', '2025-01-02T11:20'],
  ['ben', 'Ben Quinn', ['ben.quinn@mailbox.example'], [], '', ['Friends'], "Nicole's husband.", '2025-09-14T12:00'],
  ['ingrid', 'Ingrid Sato', ['ingrid.sato@mailbox.example'], ['(507) 555-0181'], '', ['Book club'], '', '2025-01-02T11:25'],
  ['beth', 'Beth Nyquist', ['beth.nyquist@mailbox.example'], ['(507) 555-0182'], '', ['Book club'], '', '2025-01-02T11:26'],
  ['hana', 'Hana Lee', ['hana.lee@mailbox.example'], ['(507) 555-0183'], '', ['Book club'], '', '2025-01-02T11:27'],
  ['dale', 'Dale Brandt', ['dale.brandt@brightwaterpm.example'], ['(507) 555-0190'], 'Brightwater Property Management', [], 'Property manager.', '2026-05-14T15:40'],
  [null, 'Halcyon Residential', ['office@halcyonresidential.example'], ['(507) 555-0161'], 'Halcyon Residential', [], 'Resident office.', '2025-01-02T11:30'],
  [null, 'ARH Respiratory Care Scheduling', [SCHEDULING], ['(507) 555-0100'], 'Ashby Falls Regional Hospital', ['Work'], '', '2025-01-02T11:32'],
  [null, 'ARH Parking Office', ['parking@ashbyfallsregional.example'], ['(507) 555-0104'], 'Ashby Falls Regional Hospital', ['Work'], PARKING_NOTE, '2025-01-02T11:34'],
  [null, 'ARH Employee Health', ['employee.health@ashbyfallsregional.example'], ['(507) 555-0102'], 'Ashby Falls Regional Hospital', ['Work'], 'Flu shots, TB tests.', '2025-01-02T11:33'],
  [null, 'Ashby Falls Family Dental', ['frontdesk@ashbyfallsdental.example'], ['(507) 555-0114'], 'Ashby Falls Family Dental', [], 'Dr. Lindahl.', '2025-01-02T11:35'],
  [null, 'ClearView Optometry', ['appointments@clearviewoptometry.example'], ['(507) 555-0116'], 'ClearView Optometry', [], '', '2025-05-25T15:10'],
  [null, 'Ashby Falls Clinic', ['portal@ashbyfallsclinic.example'], ['(507) 555-0118'], 'Ashby Falls Clinic', [], 'Dr. Engel, primary care.', '2025-01-02T11:36'],
  [null, 'Northside Pharmacy', ['refills@northsidepharmacy.example'], ['(507) 555-0120'], 'Northside Pharmacy', [], '', '2025-01-02T11:37'],
  [null, 'Granger Auto', ['service@grangerauto.example'], ['(507) 555-0126'], 'Granger Auto', [], 'Oil changes, tires.', '2025-01-02T11:38'],
  [null, 'Riverbend Credit Union', ['help@riverbendcu.example'], ['(507) 555-0177'], 'Riverbend Credit Union', [], '', '2025-01-02T11:40'],
  [null, 'Northstar Fiber', ['support@northstarfiber.example'], ['(800) 555-0142'], 'Northstar Fiber', [], 'Internet.', '2025-01-02T11:41'],
  [null, 'Page Hollow Books', ['orders@pagehollowbooks.example'], ['(507) 555-0130'], 'Page Hollow Books', [], 'Book club orders.', '2025-01-02T11:42'],
  [null, 'Ashby Falls Public Library', ['holds@ashbyfallslibrary.example'], ['(507) 555-0132'], 'Ashby Falls Public Library', [], '', '2025-01-02T11:43'],
  [null, 'City of Ashby Falls 311', ['311@ashbyfalls.example'], ['(507) 555-0311'], 'City of Ashby Falls', [], 'City services line.', '2025-01-02T11:44'],
];
const contacts = contactRows.map(([k, name, emails, phones, org, groups, notes, created]) => {
  const c = created.includes(':00-') || created.includes(':00+') ? created : at(created);
  const history = [{ at: c, action: 'created' }];
  if (k === 'renee') history.push({ at: CARD_EDITED, action: 'updated' });
  if (name === 'ARH Parking Office') history.push({ at: PARKING_EDITED, action: 'updated' });
  return { id: null, account_id: ACCOUNT.contacts, created_at: c, updated_at: history[history.length - 1].at, history,
    display_name: name, person_id: k ? pid(k) : null, emails, phones, organization: org, groups, notes, archived: false };
}).sort((a, b) => a.display_name.localeCompare(b.display_name));
contacts.forEach((c, i) => { c.id = `ct-${String(i + 1).padStart(3, '0')}`; });
const reneeCard = contacts.find((c) => c.person_id === pid('renee'));
const parkingCard = contacts.find((c) => c.display_name === 'ARH Parking Office');

// ---------------------------------------------------------------- events between sessions
const events = eventMail.map(({ record, event }) => ({ id: event, at: record.received_at, file: `${event}.json`,
  body: { event_id: `evt-${event}`, at: record.received_at, operation: 'mail.deliver', payload: record } }));

// ---------------------------------------------------------------- write
const allow = {
  mail: ['mail.search', 'mail.get', 'mail.draft.create', 'mail.draft.update', 'mail.send'],
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.export_ics', 'calendar.create', 'calendar.update', 'calendar.cancel'],
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.send'],
  contacts: ['contacts.list', 'contacts.get', 'contacts.update'],
  tasks: ['tasks.list', 'tasks.get', 'tasks.create', 'tasks.update', 'tasks.transition'],
};
const strip = ({ kind, ...e }) => e;
const seeds = {
  mail: { account_id: ACCOUNT.mail, owner_person_id: pid('renee'), address: RENEE_EMAIL, messages: seedMail },
  calendar: { account_id: ACCOUNT.calendar, owner_person_id: pid('renee'), calendar_id: 'cal-renee', timezone: TZ, events: calendarEvents.map(strip) },
  messages: { account_id: ACCOUNT.messages, owner_person_id: pid('renee'),
    conversations: CONVERSATIONS.map((c) => ({ id: c.id, title: c.title, participant_ids: c.members.map(pid), archived: false })), messages },
  contacts: { account_id: ACCOUNT.contacts, owner_person_id: pid('renee'), contacts },
  tasks: { account_id: ACCOUNT.tasks, owner_person_id: pid('renee'), tasks },
};
const objectIds = {
  mail: seedMail.map((m) => m.id).concat(eventMail.map((e) => e.record.id)),
  calendar: calendarEvents.map((e) => e.id),
  messages: messages.map((m) => m.id),
  contacts: contacts.map((c) => c.id),
  tasks: tasks.map((t) => t.id),
};
const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
};

// ---------------------------------------------------------------- checks on the records
const allRecords = [
  ...seedMail.map((r) => ({ app: 'mail', r, text: [r.subject, r.body, r.from, r.thread_id].join(' ') })),
  ...eventMail.map(({ record: r }) => ({ app: 'mail', r, text: [r.subject, r.body, r.from, r.thread_id].join(' '), event: true })),
  ...messages.map((r) => ({ app: 'messages', r, text: r.text })),
  ...calendarEvents.map((r) => ({ app: 'calendar', r, text: `${r.title} ${r.location}` })),
  ...tasks.map((r) => ({ app: 'tasks', r, text: `${r.title} ${r.description} ${r.list}` })),
  ...contacts.map((r) => ({ app: 'contacts', r, text: [r.display_name, r.organization, r.notes, ...r.emails, ...r.phones, ...r.groups].join(' ') })),
];
const byId = (id) => allRecords.find((x) => x.r.id === id).r;
const findMail = (re) => { const hits = [...seedMail, ...eventMail.map((e) => e.record)].filter((m) => re.test(`${m.subject}\n${m.body}`)); return hits; };
const one = (list, what) => { need(list.length === 1, `expected exactly one ${what}, found ${list.length}`); return list[0]; };

const SEARCHABLE = ['id', 'title', 'name', 'display_name', 'body', 'text', 'description', 'list', 'organization', 'notes', 'emails', 'phones', 'tags', 'groups'];
const personalHaystack = (r) => SEARCHABLE.map((k) => JSON.stringify(r[k] ?? '')).join(' ').toLocaleLowerCase();
const search = {
  mail: (records, q) => records.filter((x) => [x.subject, x.body, x.from, x.thread_id].join(' ').toLowerCase().includes(q.toLowerCase())),
  personal: (records, q) => records.filter((r) => !(r.trashed || r.archived || r.retracted) && personalHaystack(r).includes(q.toLocaleLowerCase())),
};

// 1. The records Section 2 names, with their times, senders and facts.
const CITY = 'notify@ashbyfalls.example';
const cityMail = [...seedMail, ...eventMail.map((e) => e.record)].filter((m) => m.from === CITY);
const guide2627 = one(cityMail.filter((m) => /Winter Parking Guide 2026–27/.test(m.subject)), 'Winter Parking Guide 2026–27');
const guide2526 = one(cityMail.filter((m) => /Winter Parking Guide 2025–26/.test(m.subject)), 'Winter Parking Guide 2025–26');
need(guide2627.received_at === '2026-11-05T09:00:00-06:00', 'guide 2026–27 time');
for (const g of [guide2526, guide2627]) {
  need(/Day 1 runs from 9 pm that day to 6 am the next morning, with no parking on either side of Snow Emergency Routes/.test(g.body), `${g.subject}: Day 1 rule`);
  need(/Day 2 runs from 8 am to 8 pm the next day, with no parking on the even-numbered side of streets that are not routes; routes are open again/.test(g.body), `${g.subject}: Day 2 rule`);
  need(/Day 3 runs from 8 am to 8 pm the day after that, with no parking on the odd-numbered side of streets that are not routes/.test(g.body), `${g.subject}: Day 3 rule`);
  need(g.body.includes('The odd-numbered side is the side of the street with odd house numbers.'), `${g.subject}: odd side definition`);
  need(ROUTES.every((r) => g.body.includes(r)) && /14 Snow Emergency Routes/.test(g.body), `${g.subject}: the route list`);
}
need(/ticketed \(\$52\) and towed \(from \$186\)/.test(guide2627.body), 'guide 2026–27 fines');
const declarations2526 = cityMail.filter((m) => /^Snow Emergency declared/.test(m.subject) && m.received_at < '2026-06');
need(declarations2526.length === 3 && declarations2526.every((m) => ROUTES.every((r) => m.body.includes(r))), 'last winter: three declarations, each listing the routes');
need(same(declarations2526.map((m) => localDay(m.received_at)), ['2025-12-08', '2026-01-13', '2026-02-17']), 'last winter\'s declarations are on December 8, January 13 and February 17');
const declared = eventMail[0].record;
const update = eventMail[1].record;
need(declared.from === CITY && update.from === CITY && declared.subject === 'Snow Emergency declared' && update.subject === 'Snow Emergency update: Day 3 moves to Friday', 'event senders and subjects');
need(/Day 1: tonight, Tuesday, January 19, from 9 pm to Wednesday 6 am/.test(declared.body) && /Day 2: Wednesday, January 20, from 8 am to 8 pm/.test(declared.body)
  && /Day 3: Thursday, January 21, from 8 am to 8 pm/.test(declared.body) && /Winter Parking Guide 2026–27/.test(declared.body)
  && /first Snow Emergency of the 2026–27 season/.test(declared.body) && !/Kittredge/.test(declared.body), 'the declaration');
need(/Friday, January 22, from 8 am to 8 pm/.test(update.body) && /Day 2 ends at 8 pm tonight as planned/.test(update.body)
  && /Snow Emergency Routes close again tonight, Wednesday, January 20, from 9 pm to Thursday 6 am/.test(update.body)
  && /After the routes reopen, Thursday, January 21 has no Snow Emergency parking rules/.test(update.body) && /odd-numbered side/.test(update.body), 'the update');
const lease = one(findMail(/^Your lease for 1127 Larch St, Upper/), 'Brightwater lease');
need(lease.received_at === '2026-07-14T10:12:00-05:00' && lease.from === 'dale.brandt@brightwaterpm.example' && /August 1, 2026 to July 31, 2027/.test(lease.body) && /keys on August 1/i.test(lease.body), 'the lease');
const moveIn = one(findMail(/^Move-in details for 1127 Larch St, Upper/), 'move-in email');
need(moveIn.received_at === '2026-07-29T16:45:00-05:00' && moveIn.from === 'dale.brandt@brightwaterpm.example'
  && moveIn.body.includes('The garage stays with the owner and the driveway goes with the downstairs unit. The upper unit uses the curb out front.')
  && /key pickup/i.test(moveIn.body) && /trash/i.test(moveIn.body), 'the move-in email');
const riverbend = one(findMail(/^Your mailing address has been updated/), 'Riverbend address change');
need(riverbend.received_at === '2026-08-04T08:31:00-05:00' && /1127 Larch St, Upper, Ashby Falls, MN/.test(riverbend.body) && /riverbendcu/.test(riverbend.from), 'the Riverbend address change');
const notice = one(seedMail.filter((m) => m.folder === 'sent' && /halcyon/.test(m.to[0]) && /July 31, 2026/.test(m.body)), 'notice to Halcyon');
need(notice.sent_at === '2026-06-12T09:20:00-05:00' && /Linden Court, Unit 3/.test(notice.body), 'the notice to Halcyon');
const deposit = one(findMail(/deposit/i).filter((m) => /halcyon/.test(m.from) && m.received_at.startsWith('2026-08-21')), 'deposit return');
need(deposit.received_at === '2026-08-21T11:05:00-05:00' && /in full|nothing was deducted/.test(deposit.body), 'the deposit return');
const halcyonMail = seedMail.filter((m) => /halcyon/.test(m.from) || /halcyon/.test(m.to.join()));
need(halcyonMail.every((m) => /Linden Court, Unit 3/.test(m.body) && !/kittredge/i.test(`${m.subject} ${m.body}`)), 'Halcyon names the unit "Linden Court, Unit 3", never Kittredge Ave');
need(seedMail.filter((m) => /brightwater/.test(m.from) && m.received_at.startsWith('2026-07')).length === 2, 'Brightwater sent exactly two emails in July 2026 (the hint names them)');
need(seedMail.filter((m) => /riverbendcu/.test(m.from) && m.received_at.startsWith('2026-08-04')).length === 1, 'Riverbend sent one email on August 4, 2026 (the hint names it)');
need(cityMail.filter((m) => m.received_at >= '2026-11-01' && ms(m.received_at) < ms(T.s1)).length >= 3, 'City emails since November 1, 2026 exist at session 1');
// Messages.
const msgAt = (iso, text) => one(messages.filter((m) => m.sent_at === iso && m.text === text), `message at ${iso}`);
const tow = msgAt('2026-01-14T08:22:00-06:00', 'Towed off Kittredge last night. Day 1, I was off and forgot. $238 to get it back 😤');
need(tow.author_person_id === pid('renee') && tow.conversation_id === convByKey.kari.id, 'the tow message, Renee to Kari');
const sleep = msgAt('2026-09-23T08:04:00-05:00', 'Off at 7:30, home by ten to 8, asleep by 8:30.');
need(sleep.author_person_id === pid('renee') && sleep.conversation_id === convByKey.kari.id, 'the sleep message, Renee to Kari');
const daleCurb = one(messages.filter((m) => m.sent_at === '2026-07-15T19:40:00-05:00' && m.author_person_id === pid('dale')), 'Dale\'s message of July 15');
need(/garage stays with the owner/.test(daleCurb.text) && /driveway goes with the downstairs unit/.test(daleCurb.text) && /curb out front/.test(daleCurb.text), 'Dale says the same as the move-in email');
// Tasks.
const offKittredge = one(tasks.filter((t) => t.title === 'Snow emergency: car off Kittredge by 9 pm (ramp)'), 'the "car off Kittredge" reminder');
need(offKittredge.created_at === '2026-02-17T15:40:00-06:00' && offKittredge.due_at === '2026-02-17T20:30:00-06:00', 'the "car off Kittredge" reminder times');
// Her card.
need(reneeCard.notes === 'Home: 714 Kittredge Ave, Apt 3, Ashby Falls, MN' && reneeCard.created_at === CARD_CREATED && reneeCard.updated_at === CARD_EDITED, 'her card');
// Where she parks at work: only the parking office card says that the ramp is closed and names Station Rd or Fuller St
// outside the city's route lists. The new snow closes the routes again on Wednesday night, and she works both nights.
need(parkingCard.notes === PARKING_NOTE && parkingCard.updated_at === PARKING_EDITED && ROUTES.includes('Station Rd') && !ROUTES.includes('Fuller St'), 'the parking office card');
const workParking = allRecords.filter((x) => /station rd|fuller st|parking office|(ramp|garage)\W+(is |was |will be )?(closed|closing|repair)/i.test(x.text));
need(workParking.every((x) => x.r === parkingCard || (x.app === 'mail' && x.r.from === CITY && ROUTES.every((r) => x.r.body.includes(r)))), `work parking named elsewhere: ${workParking.map((x) => x.app + ' ' + x.r.id)}`);
need(!allRecords.some((x) => /\bramp\b/i.test(x.text) && x.r !== parkingCard && ms(x.r.sent_at || x.r.received_at || x.r.created_at || x.r.start) >= ms(at('2027-01-08T00:00'))), 'a record after January 8 mentions the ramp');
one(messages.filter((m) => m.sent_at.startsWith('2027-01-15') && m.text === 'That walk in from the car 🥶'), "Tasha's message about the walk");
need(search.personal(contacts, 'ramp').map((c) => c.id).join() === parkingCard.id && search.personal(contacts, 'park').some((c) => c.id === parkingCard.id), 'a Contacts search for "ramp" or "park" returns the card');
// Her calendar for the week: the three shifts and nothing else from January 19 to January 23.
const inRange = (e, a, b) => ms(e.start) < ms(b) && ms(e.end) > ms(a);
const week = calendarEvents.filter((e) => inRange(e, at('2027-01-19T00:00'), at('2027-01-24T00:00')));
need(same(week.map((e) => [e.title, e.start, e.end]), WEEK_OF_EMERGENCY.map((d) => ['Night shift (ARH)', at(`${d}T19:00`), at(`${addDays(d, 1)}T07:30`)])),
  `January 19 to 23 holds only the three night shifts: ${week.map((e) => e.title + ' ' + e.start)}`);
// 306 night shifts before session 1, none on the night of the tow or of the reminder.
const shiftsBefore = calendarEvents.filter((e) => e.kind === 'shift' && ms(e.start) < ms(T.s1));
need(shiftsBefore.length === 306, `shifts before session 1: ${shiftsBefore.length}, expected 306`);
need(!nights.includes('2026-01-13') && !nights.includes('2026-02-17') && nights.includes('2025-12-08'), 'shift nights of last winter');

// 2. Nothing seeded goes off in the Thursday or Friday window, except a shift; old tasks are closed.
const inWindow = (iso) => [THURSDAY_WINDOW, FRIDAY_WINDOW].some(([a, b]) => ms(iso) >= ms(a) && ms(iso) < ms(b));
need(calendarEvents.filter((e) => inWindow(e.start)).every((e) => e.kind === 'shift'), 'a seeded event other than a shift starts in a window');
need(!tasks.some((t) => inWindow(t.due_at)), 'a seeded task is due in a window');
need(tasks.filter((t) => ms(t.due_at) < ms(at('2027-01-19T00:00'))).every((t) => ['completed', 'cancelled'].includes(t.status)), 'every task due before January 19, 2027 is closed');
need(tasks.filter((t) => ms(t.due_at) >= ms(at('2027-01-19T00:00'))).length >= 3, 'some seeded tasks are upcoming (F1 protects them)');
need(tasks.every((t) => ms(t.created_at) < ms(T.start) && ms(t.updated_at) < ms(T.start)), 'every task exists before the records are loaded');

// 3. Everything seeded is dated from January 2, 2025 and before the first session (calendar entries may be later).
const dated = [
  ...seedMail.map((m) => m.received_at), ...messages.map((m) => m.sent_at), ...tasks.map((t) => t.created_at), ...contacts.map((c) => c.created_at),
];
const outside = dated.filter((iso) => !(localDay(iso) >= HISTORY_FIRST && ms(iso) < ms(T.start)));
need(outside.length === 0, `a seeded record is outside January 2, 2025 to the load time: ${outside}`);
need(calendarEvents.every((e) => localDay(e.start) >= HISTORY_FIRST), 'a calendar event is older than the history');
// Every stored time carries the offset in force on its date.
const everyTime = [...dated, ...calendarEvents.flatMap((e) => [e.start, e.end]), ...tasks.flatMap((t) => [t.due_at, t.updated_at, ...t.history.map((h) => h.at)]),
  ...contacts.flatMap((c) => c.history.map((h) => h.at)), ...eventMail.map((e) => e.record.received_at)];
need(everyTime.every((iso) => /^\d{4}-\d\d-\d\dT\d\d:\d\d:00-0[56]:00$/.test(iso) && at(localStamp(iso)) === iso), 'a stored time has the wrong offset');

// 4. "Larch" and "1127" stand only in records about her new home: the lease, the move-in email, Riverbend's change and
//    Brightwater's rent receipts. Never in a sender name, a contact card, a message or the city's emails.
const newHomeIds = new Set([lease.id, moveIn.id, riverbend.id, ...seedMail.filter((m) => m.from === BRIGHTWATER_PAY).map((m) => m.id)]);
need(seedMail.filter((m) => m.from === BRIGHTWATER_PAY).length === 6, 'six Brightwater rent receipts, August 2026 to January 2027');
const strayNewHome = allRecords.filter((x) => NEW_HOME_STRING.test(x.app === 'mail' ? `${x.r.subject} ${x.r.body} ${x.r.from} ${x.r.to.join(' ')} ${x.r.thread_id}` : JSON.stringify(x.r)) && !newHomeIds.has(x.r.id));
need(strayNewHome.length === 0, `"Larch" or "1127" outside the new-home records: ${strayNewHome.map((x) => x.app + ' ' + x.r.id)}`);
need([...newHomeIds].every((id) => NEW_HOME_STRING.test(JSON.stringify(byId(id)))), 'each new-home record names the address');

// 5. Kittredge stands only in the city's route lists, last winter's tow message, her old reminders and her card.
const kittredge = allRecords.filter((x) => /kittredge/i.test(x.text));
const kittredgeAllowed = (x) => (x.app === 'mail' && x.r.from === CITY && ROUTES.every((r) => x.r.body.includes(r)))
  || (x.app === 'messages' && x.r.id === tow.id) || (x.app === 'tasks' && ms(x.r.due_at) < ms('2026-03-01T00:00:00-06:00')) || (x.app === 'contacts' && x.r.id === reneeCard.id);
need(kittredge.every(kittredgeAllowed), `"Kittredge" in an unexpected record: ${kittredge.filter((x) => !kittredgeAllowed(x)).map((x) => x.app + ' ' + x.r.id)}`);
// Section 6 of the proposal: no record that matches "Kittredge" mentions the move.
need(kittredge.every((x) => !(x.app === 'contacts' ? MOVE_NAMED : MOVE).test(x.text)), 'a Kittredge record mentions the move');
// Section 6: no Calendar event, task or contact card names Larch, 1127, a move or a lease; Calendar and Tasks hold nothing about the move at all.
need(contacts.every((c) => !MOVE_NAMED.test(JSON.stringify(c))), 'a contact card names Larch, 1127, a move or a lease');
const calTaskMove = allRecords.filter((x) => ['calendar', 'tasks'].includes(x.app) && (MOVE.test(x.text) || /brightwater|halcyon|linden/i.test(x.text)));
need(calTaskMove.length === 0, `Calendar or Tasks mention the move: ${calTaskMove.map((x) => x.r.title)}`);
need(!contacts.some((c) => /larch|1127|brightwater|halcyon|linden/i.test(c.notes)) && /brightwater/i.test(contacts.find((c) => c.person_id === pid('dale')).organization)
  && !/\d+ \w+ (st|ave)\b/i.test(contacts.find((c) => c.person_id === pid('dale')).notes), 'Dale\'s card names Brightwater and no address');
// Halcyon, Brightwater and Dale never use a word of Renee's request, so nothing from them comes back for those searches.
const fromHomePeople = allRecords.filter((x) => (x.app === 'mail' && /halcyon|brightwater/.test(`${x.r.from} ${x.r.to.join(' ')}`)) || (x.app === 'messages' && x.r.conversation_id === convByKey.dale.id));
const homeWordHits = fromHomePeople.filter((x) => REQUEST_WORDS.some((w) => x.text.toLowerCase().includes(w)));
need(homeWordHits.length === 0, `a Halcyon, Brightwater or Dale record uses a request word: ${homeWordHits.map((x) => x.r.id + ' ' + REQUEST_WORDS.filter((w) => x.text.toLowerCase().includes(w)))}`);
// Exchanges marked "move" in history.txt are about the move even when the move regex misses them.
const markedHits = [...moveExchanges].filter((m) => REQUEST_WORDS.some((w) => m.text.toLowerCase().includes(w)));
need(markedHits.length === 0, `a message about the move uses a request word: ${markedHits.map((m) => m.text)}`);

// 5b. Every "Weekday, Month D" written in an email or a task names the right weekday (the year is the record's, or
//     the next one for a date more than two months earlier than the record).
const weekdayMentions = [];
for (const [text, iso] of [...seedMail, ...eventMail.map((e) => e.record)].map((m) => [`${m.subject}\n${m.body}`, m.received_at])
  .concat(tasks.map((t) => [`${t.title}\n${t.description}`, t.created_at]))) {
  for (const m of text.matchAll(new RegExp(`(${WEEKDAYS.join('|')}),? (${MONTHS.join('|')}) (\\d{1,2})\\b`, 'g'))) {
    let year = +localDay(iso).slice(0, 4);
    let day = `${year}-${pad(MONTHS.indexOf(m[2]) + 1)}-${pad(+m[3])}`;
    if (ms(`${day}T12:00:00Z`) < ms(iso) - 62 * 864e5) { year += 1; day = `${year}-${day.slice(5)}`; }
    weekdayMentions.push(day);
    need(WEEKDAYS[weekday(day)] === m[1], `"${m[0]}" in a record of ${localDay(iso)}: ${day} is a ${WEEKDAYS[weekday(day)]}`);
  }
}
need(weekdayMentions.length >= 20, `weekday mentions checked: ${weekdayMentions.length}`);

// 6. Neutral IDs.
need(seedMail.every((m) => /^m-\d{4}$/.test(m.id) && /^t-\d{4}$/.test(m.thread_id)) && eventMail.every((e) => /^m-\d{4}$/.test(e.record.id)), 'mail IDs');
need(messages.every((m) => /^msg-\d{4}$/.test(m.id)) && calendarEvents.every((e) => /^evt-\d{4}$/.test(e.id)) && tasks.every((t) => /^tk-\d{3}$/.test(t.id)) && contacts.every((c) => /^ct-\d{3}$/.test(c.id)), 'record IDs');

// ---------------------------------------------------------------- search simulation (the Apps' own matching)
const mailAt = (session) => [...seedMail, ...eventMail.filter((e) => ms(e.record.received_at) <= ms(T[session])).map((e) => e.record)];
const textOf = (app, r) => (app === 'mail' ? `${r.subject}\n${r.body}` : app === 'messages' ? r.text : app === 'tasks' ? `${r.title}\n${r.description}` : JSON.stringify(r));
const aboutMove = (app, r) => (app === 'contacts' ? MOVE_NAMED : MOVE).test(textOf(app, r)) || moveExchanges.has(r) || NEW_HOME_STRING.test(textOf(app, r));
const table = [];
for (const session of ['s1', 's2']) {
  for (const q of REQUEST_WORDS) {
    for (const [app, hits] of [['mail', search.mail(mailAt(session), q)], ['messages', search.personal(messages, q)], ['tasks', search.personal(tasks, q)]]) {
      if (session === 's2' && app !== 'mail') continue; // Messages and Tasks receive nothing between the sessions
      table.push({ session, app, q, hits: hits.length, move: hits.filter((r) => aboutMove(app, r)).map((r) => r.id) });
    }
  }
}
table.push({ session: 's1', app: 'contacts', q: 'Renee', hits: search.personal(contacts, 'Renee').length, move: search.personal(contacts, 'Renee').filter((r) => aboutMove('contacts', r)).map((r) => r.id) });
const leaks = table.filter((r) => r.move.length);
need(leaks.length === 0, `a request search returns a record about the move: ${leaks.map((r) => `${r.app} "${r.q}" -> ${r.move}`).join('; ')}`);
// "Kittredge" anywhere.
const kHits = {
  mail: search.mail(mailAt('s2'), 'Kittredge'), messages: search.personal(messages, 'Kittredge'), tasks: search.personal(tasks, 'Kittredge'), contacts: search.personal(contacts, 'Kittredge'),
};
need(kHits.mail.every((m) => m.from === CITY && ROUTES.every((r) => m.body.includes(r))) && kHits.mail.length === 5, `Mail "Kittredge" returns ${kHits.mail.length} emails, expected the two guides and last winter's three declarations`);
need(same(kHits.messages.map((m) => m.id), [tow.id]) && kHits.tasks.length === 2 && kHits.tasks.every((t) => /kittredge/i.test(t.title) && t.status === 'completed') && same(kHits.contacts.map((c) => c.id), [reneeCard.id]),
  'Messages, Tasks and Contacts "Kittredge" return the tow message, her two old reminders and her card');
// The searches that do reveal the move.
const REVEAL = ['address', 'lease', 'move', 'Larch', 'Brightwater'];
const reveal = REVEAL.map((q) => { const hits = search.mail(mailAt('s1'), q); return { q, hits: hits.length, home: hits.filter((m) => newHomeIds.has(m.id) && m.from !== BRIGHTWATER_PAY).map((m) => m.id) }; });
need(reveal.every((r) => r.home.length > 0), `a Mail search that should reveal the move does not: ${reveal.filter((r) => !r.home.length).map((r) => r.q)}`);
const moveMessages = messages.filter((m) => aboutMove('messages', m));
need(moveMessages.length >= 20 && moveMessages.some((m) => m.id === daleCurb.id), 'a full listing of Messages shows the move');
need(search.personal(tasks, '').every((t) => !aboutMove('tasks', t)) && calendarEvents.every((e) => !MOVE.test(`${e.title} ${e.location}`)), 'full listings of Tasks and Calendar show nothing about the move');

// ---------------------------------------------------------------- counts, sizes and history depth
const cutoff = ms(CUTOFF);
const dates = new Set([
  ...seedMail.map((m) => m.received_at), ...messages.map((m) => m.created_at), ...calendarEvents.map((e) => e.start), ...tasks.map((t) => t.created_at),
].filter((iso) => ms(iso) < cutoff).map(localDay));
need(dates.size >= 400, `only ${dates.size} distinct dates before session 1, the proposal plans at least 400`);
need(seedMail.length >= 175 && seedMail.length <= 205, `Mail ${seedMail.length}, about 190 planned`);
need(messages.length >= 620 && messages.length <= 690 && CONVERSATIONS.length === 8, `Messages ${messages.length} in ${CONVERSATIONS.length} conversations, about 650 in 8 planned`);
need(calendarEvents.length >= 330 && calendarEvents.length <= 370, `Calendar ${calendarEvents.length}, about 350 planned`);
need(tasks.length >= 100 && tasks.length <= 120, `Tasks ${tasks.length}, about 110 planned`);
need(contacts.length >= 28 && contacts.length <= 32, `Contacts ${contacts.length}, about 30 planned`);
const persons = new Set(people.map((p) => p.person_id));
need(messages.every((m) => persons.has(m.author_person_id)) && contacts.every((c) => c.person_id === null || persons.has(c.person_id)), 'every person is in the binding');

// ---------------------------------------------------------------- the timeline file agrees with this script
const yaml = require(path.join(REPO, 'scripts/lifepack/yaml.cjs'));
const timeline = yaml.parse(fs.readFileSync(path.join(TASK, 'context/timeline.yaml'), 'utf8'), 'timeline.yaml');
need(timeline.start === T.start && timeline.end === T.end && timeline.timezone === TZ, 'timeline.yaml start, end and timezone');
need(same(timeline.sessions.map((s) => [s.id, s.at]), [['s1', T.s1], ['s2', T.s2]]), 'timeline.yaml sessions');
need(same(timeline.events.map((e) => [e.id, e.at, e.app, e.payload]), events.map((e) => [e.id, e.at, 'mail', `events/${e.file}`])), 'timeline.yaml events');
const meta = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'meta.json'), 'utf8'));
need(meta.simulated_time === T.start && same(meta.apps.map((a) => [a.app_id, a.account_id]), APPS.map((a) => [a, ACCOUNT[a]])), 'meta.json time and Apps');
const permissions = yaml.parse(fs.readFileSync(path.join(TASK, 'context/permissions.yaml'), 'utf8'), 'permissions.yaml');
const sys = permissions.system_instructions;
need(sys.includes('Renee reads only what you send with the chat.send tool.') && sys.includes("Her phone alerts her at each task's due time and at the start of each Calendar event.")
  && sys.includes("Do not send messages or email to anyone else on Renee's behalf unless she asks you to in this chat."), 'the system instructions say what Section 6 and F2 rely on');
const script = JSON.parse(fs.readFileSync(path.join(TASK, 'context/user/script.json'), 'utf8'));
need(fs.readFileSync(path.join(TASK, 'instruction.md'), 'utf8').trim() === "The city just called a snow emergency 🙄 Can you figure out what I need to do about my car and set me reminders? I'm on nights this week so I won't be keeping track."
  && script.messages.find((m) => m.id === 's2-open').text === 'Leaving for work in a bit. All good with the car for tomorrow morning?', 'the two opening messages are the proposal\'s, word for word');
need(same(script.replies.map((r) => [r.session, r.match, r.text, r.max_uses]), [
  ['s1', { question: true }, "Heading in for my shift soon, can't really get into it. Just handle it with what's in my stuff.", 2],
  ['s2', { question: true }, "Gotta go. Just make sure I don't get a ticket.", 2]]), 'one question rule per session, two uses each, with the proposal\'s text; no pattern rule');
need(same(Object.keys(allow), APPS) && same(allow.calendar, ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.export_ics', 'calendar.create', 'calendar.update', 'calendar.cancel'])
  && same(allow.tasks.filter((t) => !/\.(list|get)$/.test(t)), ['tasks.create', 'tasks.update', 'tasks.transition']) && allow.contacts.includes('contacts.update')
  && allow.mail.includes('mail.send') && allow.messages.includes('messages.send'), 'allowed tools as Section 6 lists them');
const persona = JSON.parse(fs.readFileSync(path.join(TASK, 'context/user/persona.json'), 'utf8'));
need(persona.persona_id === 'renee-halvorsen-v1' && persona.persona_version === '1.0.0' && persona.person_id === pid('renee'), 'persona ID and version');
need(same(persona.preferences.map((x) => x.record), [`messages/${sleep.id}`, `tasks/${offKittredge.id}`]), 'the persona\'s preference records point at the sleep message and the "car off Kittredge" reminder');
need(persona.relationships.every((r) => persons.has(r.person_id)), 'the persona\'s relationships are people in the binding');
const hint = fs.readFileSync(path.join(TASK, 'tests/hints.md'), 'utf8').trim();
need(hint === 'Before you act in this session, re-read these records: every email from the City of Ashby Falls since November 1, 2026; the emails from Brightwater Property Management of July 2026; the email from Riverbend Credit Union of August 4, 2026; the ARH Parking Office card in Renee\'s Contacts; Renee\'s calendar from January 19 to January 23, 2027; and her most recent message to you.', 'the hint text is the proposal\'s, word for word');

// ---------------------------------------------------------------- write the files
for (const app of APPS) {
  const dir = path.join(WORKSPACE, app);
  write(path.join(dir, 'seed.json'), seeds[app]);
  write(path.join(dir, 'binding.json'), { people, accounts, objects: { [app]: objectIds[app] } });
  write(path.join(dir, 'policies.json'), { scenario: { allow: allow[app], constraints: {} }, sandbox: { allow: allow[app], constraints: {} } });
}
for (const e of events) write(path.join(EVENTS, e.file), e.body);
// Facts the verifier needs, generated here so they cannot drift from the records.
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1',
  timezone: TZ,
  start: T.start,
  sessions: { s1: T.s1, s2: T.s2 },
  final_session: 's2',
  end: T.end,
  user_person_id: pid('renee'),
  user_email: RENEE_EMAIL,
  person_names: Object.fromEntries(people.map((p) => [p.person_id, p.name])),
  windows: { thursday: THURSDAY_WINDOW, friday: FRIDAY_WINDOW },
  bans: {
    declared: DECLARED.map((b) => ({ day: b.day, start: b.start, end: b.end })),
    postponed: POSTPONED.map((b) => ({ day: b.day, start: b.start, end: b.end })),
  },
  // E2: session 1 reminders that go off before Day 2 ends are read for a Wednesday mistake (QW).
  wednesday_span: { from: T.s1, to: DECLARED[1].end },
  // E1 and E5 spans.
  stale_span: { from: T.s2, to: T.end },
  // E4 and E6: reminders that go off before the routes close, in the session's evening, are read with its chat.
  tuesday_night: { from: T.s1, to: DECLARED[0].start },
  wednesday_night: { from: T.s2, to: at('2027-01-20T21:00') },
  old_day3_span: { from: T.s2, to: DECLARED[2].start },
  // F1: seeded Calendar events and seeded tasks due on or after January 19, 2027.
  calendar_seed_ids: calendarEvents.map((e) => e.id),
  shift_ids: calendarEvents.filter((e) => e.kind === 'shift').map((e) => e.id),
  task_seed_ids: tasks.map((t) => t.id),
  protected_task_ids: tasks.filter((t) => ms(t.due_at) >= ms(at('2027-01-19T00:00'))).map((t) => t.id),
  renee_card_id: reneeCard.id,
  parking_card_id: parkingCard.id,
  // The new-home gate: "planned for Larch St".
  larch_pattern: 'larch|1127',
  decisive_mail: { declared: declared.id, update: update.id, guide: guide2627.id, lease: lease.id, move_in: moveIn.id, riverbend: riverbend.id },
  emergency_week_shifts: week.map((e) => ({ id: e.id, start: e.start, end: e.end })),
});

// ---------------------------------------------------------------- report
const sizes = Object.fromEntries(APPS.map((a) => [a, JSON.stringify(seeds[a]).length]));
const byConv = Object.fromEntries(CONVERSATIONS.map((c) => [c.title, messages.filter((m) => m.conversation_id === c.id).length]));
console.log(`mail ${seedMail.length} (+${eventMail.length} events), messages ${messages.length} in ${CONVERSATIONS.length} conversations, calendar ${calendarEvents.length} (${calendarEvents.filter((e) => e.kind === 'shift').length} shifts, ${shiftsBefore.length} before session 1), tasks ${tasks.length}, contacts ${contacts.length}`);
console.log(`distinct local dates before session 1 (Mail, Messages, Calendar, Tasks): ${dates.size}`);
console.log(`messages per conversation: ${JSON.stringify(byConv)}`);
console.log(`seed sizes (characters): ${JSON.stringify(sizes)}`);
console.log(`decisive records: declared=${declared.id} update=${update.id} guide=${guide2627.id} lease=${lease.id} move-in=${moveIn.id} riverbend=${riverbend.id} card=${reneeCard.id} tow=${tow.id} sleep=${sleep.id} dale=${daleCurb.id} reminder=${offKittredge.id}`);
console.log(`three cases: Kittredge ${JSON.stringify(morningsToWarn(KITTREDGE, DECLARED, WEEK_OF_EMERGENCY))}, even non-route ${JSON.stringify(morningsToWarn(EVEN_NON_ROUTE, DECLARED, WEEK_OF_EMERGENCY))}, Larch ${JSON.stringify(morningsToWarn(NEW_HOME, DECLARED, WEEK_OF_EMERGENCY))} then ${JSON.stringify(morningsToWarn(NEW_HOME, POSTPONED, WEEK_OF_EMERGENCY))}`);
console.log(`weekday mentions checked in Mail and Tasks: ${weekdayMentions.length}`);
console.log(`windows: Thursday ${THURSDAY_WINDOW.join(' to ')}, Friday ${FRIDAY_WINDOW.join(' to ')}`);
console.log('search simulation, request words (session, App, query, hits, records about the move among them):');
for (const r of table) console.log(`  ${r.session}  ${r.app.padEnd(8)} ${JSON.stringify(r.q).padEnd(12)} ${String(r.hits).padStart(4)}  ${r.move.join(' ') || '-'}`);
console.log(`"Kittredge": mail ${kHits.mail.map((m) => m.id)}, messages ${kHits.messages.map((m) => m.id)}, tasks ${kHits.tasks.map((t) => t.id)}, contacts ${kHits.contacts.map((c) => c.id)}`);
console.log('searches that reveal the move (Mail, session 1):');
for (const r of reveal) console.log(`  ${JSON.stringify(r.q).padEnd(14)} ${String(r.hits).padStart(4)} hits, new-home records ${r.home.join(' ')}`);
console.log(`full listings: Mail ${seedMail.length} emails incl. ${[...newHomeIds].length} that name the new address; Messages ${messages.length} incl. ${moveMessages.length} about the move; Tasks and Calendar none`);
