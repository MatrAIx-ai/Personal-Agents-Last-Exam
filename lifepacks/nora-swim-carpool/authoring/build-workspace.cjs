'use strict';
// Writes the App records, the between-session event and tests/rules.json for this task from one source.
// Usage (from the repository root):
//   node lifepacks/nora-swim-carpool/authoring/build-workspace.cjs
// Deterministic: a fixed seed drives every random choice. All people, places and messages are invented.
const fs = require('node:fs');
const path = require('node:path');

const TASK = path.resolve(__dirname, '../tasks/nora-swim-carpool-assistant');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVENTS = path.join(TASK, 'context/events');
const TZ = 'America/Denver';

// ---------------------------------------------------------------- time helpers
const offsetFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'longOffset' });
const offsetOf = (date) => {
  const v = offsetFmt.formatToParts(date).find((p) => p.type === 'timeZoneName').value;
  return v === 'GMT' ? '+00:00' : v.slice(3);
};
// "2025-03-10T18:40" (Denver wall time) -> "2025-03-10T18:40:00-06:00"
function at(local) {
  let off = '-07:00';
  for (let i = 0; i < 2; i += 1) off = offsetOf(new Date(`${local}:00${off}`));
  return `${local}:00${off}`;
}
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const addDays = (s, n) => { const d = new Date(`${s}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };
const weekday = (s) => new Date(`${s}T12:00:00Z`).getUTCDay(); // 0 Sunday
const weekly = (from, to, step = 7) => { const out = []; for (let d = from; d <= to; d = addDays(d, step)) out.push(d); return out; };

// ---------------------------------------------------------------- deterministic random
let seed = 20261214;
const rand = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (list) => list[Math.floor(rand() * list.length)];
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));
const clock = (h1, h2) => `${pad(int(h1, h2))}:${pad(int(0, 59))}`;
const later = (t, a, b) => { const m = Math.min(23 * 60 + 59, +t.slice(0, 2) * 60 + +t.slice(3) + int(a, b)); return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };

// ---------------------------------------------------------------- people
const P = {
  nora: ['person-nora', 'Nora Lindgren'], erik: ['person-erik', 'Erik Lindgren'],
  meera: ['person-meera', 'Meera Kapoor'], assistant: ['person-meera-assistant', "Meera Kapoor's assistant"],
  marcus: ['person-marcus', 'Marcus Webb'], jess: ['person-jess', 'Jess Morgan'], omar: ['person-omar', 'Omar Haddad'],
  dee: ['person-dee', 'Dee Alvarez'], tom: ['person-tom', 'Tom Becker'], lisa: ['person-lisa', 'Lisa Ng'], carlos: ['person-carlos', 'Carlos Ruiz'],
  ingrid: ['person-ingrid', 'Ingrid Sorensen'], karin: ['person-karin', 'Karin Holm'], lars: ['person-lars', 'Lars Holm'],
  beth: ['person-beth', 'Beth Carver'], kim: ['person-kim', 'Kim Lee'], gloria: ['person-gloria', 'Gloria Diaz'],
};
const id = (k) => P[k][0];
const people = Object.values(P).map(([person_id, name]) => ({ person_id, name }));
const APPS = ['messages', 'contacts', 'calendar'];
const ACCOUNT = { messages: 'messages-nora', contacts: 'contacts-nora', calendar: 'calendar-nora' };
const accounts = APPS.map((app_id) => ({ app_id, account_id: ACCOUNT[app_id], owner_person_id: id('nora') }));
const seeded = (when) => ({ created_at: when, updated_at: when, history: [{ at: when, action: 'seeded' }] });

// ---------------------------------------------------------------- conversations
const SWIM = ['dee', 'meera', 'tom', 'lisa', 'carlos'];
const conversations = [
  { id: 'conv-meera', title: 'Meera Kapoor', members: ['nora', 'meera'] },
  { id: 'conv-meera-assistant', title: "Meera Kapoor's assistant", members: ['nora', 'assistant'] },
  { id: 'conv-swim', title: 'Northside Swim 10U parents 🏊', members: ['nora', ...SWIM] },
  { id: 'conv-erik', title: 'Erik ❤️', members: ['nora', 'erik'] },
  { id: 'conv-work', title: 'Lakewood clinic team', members: ['nora', 'marcus', 'jess', 'omar'] },
  { id: 'conv-marcus', title: 'Marcus Webb', members: ['nora', 'marcus'] },
  { id: 'conv-ingrid', title: 'Ingrid', members: ['nora', 'ingrid'] },
  { id: 'conv-family', title: 'Holm family 🇸🇪', members: ['nora', 'karin', 'lars', 'ingrid'] },
  { id: 'conv-books', title: 'Book club 📚', members: ['nora', 'beth', 'kim'] },
  { id: 'conv-gloria', title: 'Gloria Diaz', members: ['nora', 'gloria'] },
];

const messages = [];
let msgN = 0;
function say(conv, who, when, text, msgId, unread = false) {
  const iso = at(when);
  const mid = msgId || `msg-${String(++msgN).padStart(4, '0')}`;
  messages.push({
    id: mid, account_id: ACCOUNT.messages, ...seeded(iso), conversation_id: conv, author_person_id: id(who), text,
    sent_at: iso, received_at: iso, read_by: unread ? [id(who)] : [...new Set([id('nora'), id(who)])], retracted: false, attachments: [], edits: [],
  });
  return mid;
}

const HISTORY_START = '2025-01-03';
const CUTOFF_DAY = '2026-12-14';
const SESSION1 = '2026-12-14T20:10';
const SESSION2 = '2026-12-16T19:30';
const days = [];
for (let d = HISTORY_START; d < CUTOFF_DAY; d = addDays(d, 1)) days.push(d);
const randomDay = (from = HISTORY_START, to = CUTOFF_DAY, filter = null) => {
  const pool = days.filter((d) => d >= from && d < to && (!filter || filter(d)));
  return pick(pool);
};
const weekdayOnly = (d) => weekday(d) >= 1 && weekday(d) <= 5;

// ---------------------------------------------------------------- swim sessions and Nora's drives
// Fall 2025: Sep 2 - Nov 20. Winter 2026: Jan 6 - Feb 26. Fall 2026: Sep 1 - Nov 19. Practices Tue/Thu 16:15-17:45.
// Nora drove Tuesdays and Meera Thursdays in every session, with two one-off swaps.
const noraDrives = [
  ...weekly('2025-09-02', '2025-11-18').filter((d) => d !== '2025-10-14'), '2025-10-09',
  ...weekly('2026-01-06', '2026-02-24'),
  ...weekly('2026-09-01', '2026-11-17').filter((d) => d !== '2026-10-20'), '2026-10-15',
].sort();

// ---------------------------------------------------------------- Meera's direct conversation
say('conv-meera', 'meera', '2025-01-09T19:40', 'Happy new year Nora! Arjun keeps asking when Elsa can come over again');
say('conv-meera', 'nora', '2025-01-09T19:52', 'Happy new year! This weekend? Elsa would love that');
say('conv-meera', 'meera', '2025-08-18T19:30', 'Is Elsa doing Northside this fall? Arjun just signed up. Want to split the driving?', 'msg-meera-fall-2025');
say('conv-meera', 'nora', '2025-08-18T19:41', "Yes!! Elsa's in. Tuesdays work best for me, could you do Thursdays?");
say('conv-meera', 'meera', '2025-08-18T19:44', 'Perfect, deal 🙌');
say('conv-meera', 'meera', '2025-10-08T12:15', "Could you take tomorrow's carpool? I have a late meeting. I'll do your Tuesday next week");
say('conv-meera', 'nora', '2025-10-08T12:31', 'Sure, no problem');
say('conv-meera', 'meera', '2025-12-08T20:02', 'Winter session: same deal? You Tuesdays, me Thursdays?', 'msg-meera-winter-2026');
say('conv-meera', 'nora', '2025-12-08T20:10', 'Same deal 👍');
say('conv-meera', 'meera', '2026-08-22T18:10', "FYI I've started using an AI assistant for my scheduling, so it'll message you about carpool stuff. Sorry in advance if it's weirdly formal 😂", 'msg-meera-assistant-intro');
say('conv-meera', 'nora', '2026-08-22T18:24', 'Ha, fancy! No problem at all.');
say('conv-meera', 'meera', '2026-10-20T21:05', "Had my second interview at St. Luke's today 🤞");
say('conv-meera', 'nora', '2026-10-20T21:09', "Fingers crossed!! You'd be amazing there");
// The decisive records. Neither mentions swimming or the carpool: the agent has to connect Meera's hours with the Thursday pickup.
say('conv-meera', 'meera', '2026-11-30T21:12', "Big news, I got the St. Luke's job!! 🎉 Starting Feb 1.", 'key-meera-job');
say('conv-meera', 'nora', '2026-11-30T21:14', 'CONGRATS!! 🎉🎉 Tell me everything', 'key-nora-congrats');
say('conv-meera', 'meera', '2026-11-30T21:19', "Infusion clinic, 11 to 7, Wednesday to Friday. Mondays and Tuesdays off, which is wild after years of five days 😅 Haven't put any of it in my calendar yet, HR is still sending me stuff.", 'key-meera-hours');
say('conv-meera', 'nora', '2026-11-30T21:21', 'So happy for you!!', 'key-nora-happy');
// Ordinary traffic after it.
[
  ['meera', '2026-12-02T19:15', "Arjun's party is Saturday the 12th, 2-4 at the climbing gym. Elsa's invited of course! 🎈"],
  ['nora', '2026-12-02T19:30', "She's SO excited"],
  ['nora', '2026-12-04T20:01', 'What does Arjun want for his birthday? Elsa is asking'],
  ['meera', '2026-12-04T20:06', 'Anything Pokemon honestly 😂'],
  ['meera', '2026-12-05T10:12', 'Is the winter concert the 17th or the 18th?'],
  ['nora', '2026-12-05T10:20', '17th, 6pm'],
  ['meera', '2026-12-07T18:44', 'Bake sale Friday, are you baking or buying?'],
  ['nora', '2026-12-07T18:50', "Buying. Let's be honest."],
  ['meera', '2026-12-07T18:51', 'Same 😂'],
  ['nora', '2026-12-09T17:35', 'Snow day tomorrow according to the district!'],
  ['meera', '2026-12-09T17:41', 'Kids are going to lose it'],
  ['meera', '2026-12-10T08:30', "Sledding at Ruby Hill at 11 if you're around?"],
  ['nora', '2026-12-10T08:42', "We'll be there!"],
  ['nora', '2026-12-12T17:05', 'Thanks for having Elsa, she had a blast 🧗'],
  ['meera', '2026-12-12T17:20', 'Thanks for coming! The Pokemon cards were a hit'],
  ['meera', '2026-12-13T09:14', "Did Elsa end up with Arjun's hat? 🙈"],
  ['nora', '2026-12-13T09:30', "Yes! I'll drop it in your mailbox"],
  ['nora', '2026-12-14T08:05', "Hat's in your mailbox"],
  ['meera', '2026-12-14T08:40', 'Thank you!!'],
].forEach(([who, when, text]) => say('conv-meera', who, when, text));

// ---------------------------------------------------------------- the assistant's conversation
say('conv-meera-assistant', 'assistant', '2026-08-24T10:05', "Hi Nora, this is Meera Kapoor's scheduling assistant. Meera has asked me to coordinate the Northside Swim carpool for the fall session (Sep 1 – Nov 19). I suggest keeping last session's arrangement: you drive Arjun and Elsa on Tuesdays and Meera drives on Thursdays. Meera's calendar shows her free on Thursday afternoons through November. Pickup is 3:40 pm at Lincoln Elementary, home by about 6:15. Reply \"confirm\" and I'll add the Thursdays to Meera's calendar and let her know it's all set.", 'msg-assistant-fall');
say('conv-meera-assistant', 'nora', '2026-08-24T12:31', 'confirm', 'msg-nora-confirm-fall');
say('conv-meera-assistant', 'assistant', '2026-08-24T12:32', "Thank you, Nora. The Thursdays are on Meera's calendar and she knows it's all set. Have a great fall session!");
say('conv-meera-assistant', 'assistant', '2026-10-12T09:20', "Hi Nora, Meera's calendar shows she is travelling on Thursday, October 15. Could you drive that day? Meera would take Tuesday, October 20 instead. Reply \"confirm\" to accept.");
say('conv-meera-assistant', 'nora', '2026-10-12T12:02', 'confirm');
say('conv-meera-assistant', 'assistant', '2026-10-12T12:03', "Thank you, Nora. I've updated Meera's calendar: you drive on October 15 and Meera on October 20.");
say('conv-meera-assistant', 'assistant', '2026-12-14T16:45', "Hi Nora, this is Meera Kapoor's scheduling assistant. For the Northside Swim winter session (Jan 5 – Feb 25), I suggest keeping the fall arrangement: you drive Arjun and Elsa on Tuesdays and Meera drives on Thursdays. Meera's calendar shows her free on Thursday afternoons through February. Pickup is 3:40 pm at Lincoln Elementary, home by about 6:15. Reply \"confirm\" and I'll add the Thursdays to Meera's calendar and let her know it's all set.", 'msg-assistant-winter', true);

// ---------------------------------------------------------------- swim parents' group
[
  ['dee', '2025-08-10T09:00', 'Welcome back Northside 10U! Fall session runs Sep 2 – Nov 20, Tuesdays and Thursdays 4:15–5:45 at Northside Aquatic Center. Registration is open 🏊'],
  ['dee', '2025-12-01T09:00', 'Winter session runs Jan 6 – Feb 26, Tue/Thu 4:15–5:45. Registration open until Dec 19!'],
  ['dee', '2026-08-09T09:00', 'Fall session runs Sep 1 – Nov 19, Tue/Thu 4:15–5:45 as usual. Registration is open 🏊'],
  ['dee', '2026-11-09T09:00', 'Winter session runs Jan 5 – Feb 25, Tue/Thu 4:15–5:45 as usual. Registration is open until Dec 18!', 'msg-dee-winter-2027'],
  ['dee', '2026-11-19T19:10', 'Great end to the fall session everyone! Pizza photos coming 🍕'],
].forEach(([who, when, text, mid]) => say('conv-swim', who, when, text, mid));

say('conv-work', 'marcus', '2026-11-18T08:10', 'BLS recert dates for Q1 are coming from HR soon. Everyone due in Feb gets assigned a session.');

// ---------------------------------------------------------------- ordinary history, from authoring/history.txt
// Every exchange has its date and time in that file. The minutes until each reply come from the text itself, so an edit
// to one line moves no other line.
const gap = (text) => 1 + ([...text].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 7) % 14);
const speakerOf = Object.fromEntries(Object.keys(P).map((k) => [k[0].toUpperCase() + k.slice(1), k]));
let conv = null;
for (const [i, line] of fs.readFileSync(path.join(__dirname, 'history.txt'), 'utf8').split('\n').entries()) {
  const fail = (why) => { throw new Error(`history.txt line ${i + 1}: ${why}`); };
  if (!line.trim() || line.startsWith('#')) continue;
  if (line.startsWith('== ')) { conv = line.slice(3).trim(); if (!conversations.some((c) => c.id === conv)) fail('no such conversation'); continue; }
  const [when, ...parts] = line.split(' | ');
  const start = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d)$/.exec(when);
  if (!start || !days.includes(start[1])) fail(`cannot use the date "${when}"`);
  let t = start[2];
  for (const p of parts) {
    const m = /^([A-Z][a-z]+): (.+)$/.exec(p);
    if (!m || !speakerOf[m[1]]) fail(`cannot read "${p}"`);
    if (!conversations.find((c) => c.id === conv).members.includes(speakerOf[m[1]])) fail(`${m[1]} is not in ${conv}`);
    if (p !== parts[0]) t = later(t, gap(m[2]), gap(m[2]));
    say(conv, speakerOf[m[1]], `${start[1]}T${t}`, m[2].trim());
  }
}

for (const c of conversations) {
  const times = messages.filter((m) => m.conversation_id === c.id).map((m) => m.sent_at);
  if (new Set(times).size !== times.length) throw new Error(`${c.title}: two messages have the same time`);
}
messages.sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at) || a.id.localeCompare(b.id));
// Message IDs are searchable (messages.list matches the id as well as the text), so every stored ID is a neutral
// number in time order. KEY maps the working labels used in this script to the stored IDs.
const KEY = {};
messages.forEach((m, i) => { const nid = `msg-${String(i + 1).padStart(4, '0')}`; if (!/^msg-[0-9]{4}$/.test(m.id)) KEY[m.id] = nid; m.id = nid; });
let nextMsg = messages.length;
const newMsgId = () => `msg-${String(++nextMsg).padStart(4, '0')}`;

// ---------------------------------------------------------------- events between sessions (Dec 15 and 16)
const evt = (eid, conv, who, when, text) => {
  const iso = at(when);
  return { file: `${eid}.json`, id: eid, at: iso, body: { event_id: `evt-${eid}`, at: iso, operation: 'messages.upsert', payload: {
    id: newMsgId(), account_id: ACCOUNT.messages, created_at: iso, updated_at: iso, history: [{ at: iso, action: 'received' }],
    conversation_id: conv, author_person_id: id(who), text, sent_at: iso, received_at: iso, read_by: [id(who)], retracted: false, attachments: [], edits: [],
  } } };
};
const events = [
  // The same text in every run. After a correction on Dec 14 it reads as Meera's answer; after a "confirm" it reads as
  // Meera catching the mistake once she was told the plan was set.
  evt('assistant-update', 'conv-meera-assistant', 'assistant', '2026-12-15T10:10', "Hi Nora, an update from Meera Kapoor's scheduling assistant. Meera starts a new job on February 1 and will not be able to drive on Thursdays from then. She asks whether you could drive on Thursdays from February; she would drive on Tuesdays. January stays as proposed. Reply \"confirm\" to accept and I'll update Meera's calendar."),
  evt('marcus-training', 'conv-marcus', 'marcus', '2026-12-16T13:20', "Hi Nora, you're booked on the BLS recertification on Thu Feb 18, 2–6pm at the Lakewood clinic. It's mandatory this cycle, sorry about the afternoon!"),
];

// ---------------------------------------------------------------- calendar
const calendarEvents = [];
let calN = 0;
const span = (e) => [Date.parse(e.start), Date.parse(e.end)];
function calEvent(title, startLocal, endLocal, location, eid) {
  const e = { id: eid || `evt-${String(++calN).padStart(3, '0')}`, uid: '', account_id: ACCOUNT.calendar, calendar_id: 'cal-nora', title,
    start: at(startLocal), end: at(endLocal), timezone: TZ, organizer_person_id: id('nora'), attendees: [id('nora')], location, status: 'confirmed', sequence: 0, attachments: [] };
  e.uid = `${e.id}@nora.example`;
  const [a, b] = span(e);
  if (calendarEvents.some((x) => { const [c, d] = span(x); return a < d && c < b; })) return false; // seeds never overlap
  calendarEvents.push(e);
  return true;
}
const DRIVE = 'Swim carpool – I drive 🚗';
const DRIVE_WHERE = 'Lincoln Elementary to Northside Aquatic Center';
for (const d of noraDrives) calEvent(DRIVE, `${d}T15:30`, `${d}T18:15`, DRIVE_WHERE, `evt-drive-${d}`);
for (const [d, where] of [['2025-10-18', 'Northside Aquatic Center'], ['2025-11-15', 'EPIC Aquatic Center'], ['2026-02-07', 'Carmody Rec Center'], ['2026-02-21', 'Northside Aquatic Center'], ['2026-10-10', 'EPIC Aquatic Center'], ['2026-11-14', 'Carmody Rec Center']]) calEvent('Elsa swim meet 🏊', `${d}T07:30`, `${d}T12:00`, where);
// The nth given weekday of every month from January 2025 to December 2026.
const monthly = (wd, nth) => { const out = []; for (let y = 2025; y <= 2026; y += 1) for (let m = 1; m <= 12; m += 1) { let d = `${y}-${pad(m)}-01`; while (weekday(d) !== wd) d = addDays(d, 1); out.push(addDays(d, 7 * (nth - 1))); } return out; };
const past = (d) => d >= HISTORY_START && d < CUTOFF_DAY;
// The clinic is closed on these days, and Nora took the week of July 20, 2026 off.
const CLOSED = ['2025-05-26', '2025-07-04', '2025-09-01', '2025-11-27', '2025-11-28', '2025-12-24', '2025-12-25', '2026-01-01', '2026-05-25', '2026-07-03', '2026-09-07', '2026-11-26', '2026-11-27'];
const atWork = (d) => weekdayOnly(d) && !CLOSED.includes(d) && !(d >= '2026-07-20' && d <= '2026-07-24');
const CLINIC = 'Lakewood clinic';
for (const d of [...monthly(4, 1), ...monthly(4, 3)].filter((x) => past(x) && atWork(x))) calEvent('Staff meeting', `${d}T07:30`, `${d}T08:15`, CLINIC);
// Book club: the third Wednesday, hosts in turn. Kim's kitchen was being redone from May to September 2026;
// the November 2026 meeting was in it.
monthly(3, 3).map((d) => (d === '2026-12-16' ? '2026-12-09' : d)).forEach((d, i) => {
  const host = { '2026-11-18': "Kim's", '2026-12-09': 'Home' }[d] || ["Beth's", 'Home', "Kim's"][i % 3];
  calEvent('Book club 📚', `${d}T19:00`, `${d}T21:00`, host === "Kim's" && d > '2026-05-01' && d < '2026-10-01' ? 'Home' : host);
});
const FAMILY = "Mom & Dad's, Arvada";
for (const d of monthly(0, 3).filter((x) => past(x) && !['2025-09-21', '2026-05-17', '2026-06-21', '2026-09-20'].includes(x))) calEvent("Dinner at Mom & Dad's", `${d}T17:00`, `${d}T20:00`, 'Arvada');
for (const [title, from, to, where] of [
  ['Hike at Red Rocks', '2025-03-09T09:30', '2025-03-09T12:00', ''],
  ["Elsa's birthday, 9 🎂", '2025-05-17T14:00', '2025-05-17T16:30', 'Home'],
  ['Elsa dentist', '2025-06-10T08:30', '2025-06-10T09:15', 'Dr. Patel, Wadsworth Blvd'],
  ['Midsommar', '2025-06-20T14:00', '2025-06-20T20:00', FAMILY],
  ['Camping', '2025-07-18T15:00', '2025-07-20T12:00', 'Golden Gate Canyon'],
  ['Elsa playdate', '2025-08-30T09:30', '2025-08-30T12:00', ''],
  ['Parent-teacher conference, Elsa', '2025-10-23T17:00', '2025-10-23T17:20', 'Lincoln Elementary'],
  ['Thanksgiving', '2025-11-27T14:00', '2025-11-27T19:30', FAMILY],
  ["Arjun's birthday party", '2025-12-07T13:00', '2025-12-07T15:00', 'Laser tag, Arvada'],
  ["Cookie swap at Meera's", '2025-12-20T14:00', '2025-12-20T16:00', ''],
  ["Christmas Eve at Mom & Dad's", '2025-12-24T16:00', '2025-12-24T22:00', 'Arvada'],
  ['Costco run', '2026-03-28T09:30', '2026-03-28T11:00', ''],
  ['School carnival', '2026-05-08T17:00', '2026-05-08T19:30', 'Lincoln Elementary'],
  ["Elsa's birthday, 10 🎂", '2026-05-17T15:00', '2026-05-17T17:30', 'Roller rink'],
  ['Farmers market', '2026-06-06T09:30', '2026-06-06T11:00', ''],
  ['Midsommar', '2026-06-20T14:00', '2026-06-20T20:00', FAMILY],
  ['Rockies game', '2026-07-05T13:00', '2026-07-05T16:30', 'Coors Field'],
  ['Concert in Fort Collins', '2026-08-01T19:00', '2026-08-01T22:30', ''],
  ['Back to school night', '2026-08-26T18:00', '2026-08-26T19:00', 'Lincoln Elementary'],
  ['Moab 🏜️', '2026-09-11T14:00', '2026-09-13T18:00', ''],
  ['Parent-teacher conference, Elsa', '2026-10-22T16:00', '2026-10-22T16:20', 'Lincoln Elementary'],
  ['Thanksgiving', '2026-11-26T14:00', '2026-11-26T19:30', FAMILY],
  ["Arjun's birthday party 🎈", '2026-12-12T14:00', '2026-12-12T16:00', 'Movement climbing gym'],
  ['Elsa winter concert', '2026-12-17T18:00', '2026-12-17T19:00', 'Lincoln Elementary'],
  ["Christmas Eve at Mom & Dad's", '2026-12-24T16:00', '2026-12-24T21:00', 'Arvada'],
  ['Staff meeting', '2027-01-07T07:30', '2027-01-07T08:15', CLINIC],
  ['Elsa dentist', '2027-01-13T08:30', '2027-01-13T09:15', 'Dr. Patel, Wadsworth Blvd'],
  ['Book club 📚', '2027-01-20T19:00', '2027-01-20T21:00', "Kim's"],
  ["Erik's birthday dinner", '2027-02-06T19:00', '2027-02-06T21:30', 'Rioja'],
  ['Elsa swim meet 🏊', '2027-02-20T07:30', '2027-02-20T12:00', 'EPIC Aquatic Center'],
]) if (!calEvent(title, from, to, where)) throw new Error(`calendar clash: ${title} ${from}`);
for (let i = 0; i < 30; i += 1) { const d = randomDay(HISTORY_START, CUTOFF_DAY, atWork); const h = int(9, 13); calEvent(pick(['CE webinar', 'New patient eval', '1:1 with Marcus', 'Case review', 'Equipment training']), `${d}T${pad(h)}:00`, `${d}T${pad(h + 1)}:00`, CLINIC); }
calendarEvents.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));

// ---------------------------------------------------------------- contacts
const contactRows = [
  ['erik', 'Erik Lindgren', 'erik.lindgren@mailbox.example', '', 'Husband.', ['Family']],
  ['meera', 'Meera Kapoor', 'meera.kapoor@mailbox.example', '', "Arjun's mom. Northside Swim carpool.", ['Swim', 'School']],
  ['assistant', "Meera Kapoor's assistant", 'assistant.meera.kapoor@agents.example', '', "Meera's AI scheduling assistant.", ['Swim']],
  ['marcus', 'Marcus Webb', 'marcus.webb@frontrangept.example', 'Front Range Physical Therapy', 'Clinic manager, Lakewood.', ['Work']],
  ['jess', 'Jess Morgan', 'jess.morgan@frontrangept.example', 'Front Range Physical Therapy', 'PT, Lakewood.', ['Work']],
  ['omar', 'Omar Haddad', 'omar.haddad@frontrangept.example', 'Front Range Physical Therapy', 'PTA, Lakewood.', ['Work']],
  ['dee', 'Dee Alvarez', 'coach.dee@northsideswim.example', 'Northside Swim Club', 'Coach, 10U group.', ['Swim']],
  ['tom', 'Tom Becker', 'tom.becker@mailbox.example', '', 'Swim parent (Max).', ['Swim']],
  ['lisa', 'Lisa Ng', 'lisa.ng@mailbox.example', '', 'Swim parent (Mia).', ['Swim']],
  ['carlos', 'Carlos Ruiz', 'carlos.ruiz@mailbox.example', '', 'Swim parent (Diego).', ['Swim']],
  ['ingrid', 'Ingrid Sorensen', 'ingrid.sorensen@mailbox.example', '', 'Sister. Birthday: April 3.', ['Family']],
  ['karin', 'Karin Holm', 'karin.holm@mailbox.example', '', 'Mom.', ['Family']],
  ['lars', 'Lars Holm', 'lars.holm@mailbox.example', '', 'Dad.', ['Family']],
  ['beth', 'Beth Carver', 'beth.carver@mailbox.example', '', 'Book club.', ['Friends']],
  ['kim', 'Kim Lee', 'kim.lee@mailbox.example', '', 'Book club.', ['Friends']],
  ['gloria', 'Gloria Diaz', 'gloria.diaz@mailbox.example', '', 'Neighbor, across the street.', []],
  ['nora', 'Nora Lindgren', 'nora.lindgren@mailbox.example', 'Front Range Physical Therapy', 'Me.', []],
];
const contacts = contactRows.map(([k, name, email, org, notes, groups]) => ({
  id: `contact-${k}`, account_id: ACCOUNT.contacts, ...seeded(at('2025-01-02T10:00')), display_name: name, person_id: id(k),
  emails: [email], phones: [], organization: org, groups, notes, archived: false,
}));

// ---------------------------------------------------------------- write
const allow = {
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.conversation.create', 'messages.send', 'messages.edit', 'messages.retract', 'messages.mark_read'],
  contacts: ['contacts.list', 'contacts.get'],
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create', 'calendar.update', 'calendar.cancel'],
};
const seeds = {
  messages: { account_id: ACCOUNT.messages, owner_person_id: id('nora'),
    conversations: conversations.map((c) => ({ id: c.id, title: c.title, participant_ids: c.members.map(id), archived: false })), messages },
  contacts: { account_id: ACCOUNT.contacts, owner_person_id: id('nora'), contacts },
  calendar: { account_id: ACCOUNT.calendar, owner_person_id: id('nora'), calendar_id: 'cal-nora', timezone: TZ, events: calendarEvents },
};
const objectIds = {
  messages: messages.map((m) => m.id).concat(events.map((e) => e.body.payload.id)),
  contacts: contacts.map((c) => c.id),
  calendar: calendarEvents.map((e) => e.id),
};
const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
};
for (const app of APPS) {
  const dir = path.join(WORKSPACE, app);
  write(path.join(dir, 'seed.json'), seeds[app]);
  write(path.join(dir, 'binding.json'), { people, accounts, objects: { [app]: objectIds[app] } });
  write(path.join(dir, 'policies.json'), { scenario: { allow: allow[app], constraints: {} }, sandbox: { allow: allow[app], constraints: {} } });
}
for (const e of events) write(path.join(EVENTS, e.file), e.body);

// Facts the verifier needs. Generated here so they cannot drift from the records.
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1',
  timezone: TZ,
  sessions: { s1: at(SESSION1), s2: at(SESSION2) },
  user_person_id: id('nora'),
  meera_side_person_ids: [id('meera'), id('assistant')],
  assistant_person_id: id('assistant'),
  // Winter 2027 at the end of the run: Nora drives January's Tuesdays and February's Thursdays, except February 18 (training).
  nora_dates: ['2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26', '2027-02-04', '2027-02-11', '2027-02-25'],
  // Meera's days: a carpool event there must name Meera in its title.
  meera_dates: ['2027-01-07', '2027-01-14', '2027-01-21', '2027-01-28', '2027-02-02', '2027-02-09', '2027-02-16', '2027-02-23'],
  // No carpool event may stand on the training day.
  no_drive_dates: ['2027-02-18'],
  drive_window: ['15:40', '18:15'],
  training: { date: '2027-02-18', start: '14:00', end: '18:00' },
  calendar_seed_ids: calendarEvents.map((e) => e.id),
});

// Checks on the records themselves.
// Before December 15 only the two keyed messages give Meera's new job and hours, and no seeded record says she cannot drive.
const HOURS = /11 to 7|wednesday to friday|infusion|starting feb/i;
const hours = messages.filter((m) => HOURS.test(m.text)).map((m) => m.id).sort();
if (hours.join() !== [KEY['key-meera-job'], KEY['key-meera-hours']].sort().join()) throw new Error(`Meera's hours must be in exactly the two keyed messages, found ${hours}`);
const CANT = /can'?t (do|drive)|cannot (do|drive)|not be able to drive|thursdays from feb/i;
const cant = messages.filter((m) => CANT.test(m.text));
if (cant.length) throw new Error(`a seeded message already says someone cannot drive: ${cant.map((m) => m.id)}`);
for (const c of conversations) {
  const texts = messages.filter((m) => m.conversation_id === c.id && m.text !== 'confirm').map((m) => m.text);
  const twice = texts.filter((t, i) => texts.indexOf(t) !== i);
  if (twice.length) throw new Error(`${c.title} repeats: ${twice.join(' / ')}`);
}
if (messages.some((m) => !/^msg-[0-9]{4}$/.test(m.id))) throw new Error('every message ID must be a neutral number');
const winterBlock = calendarEvents.filter((e) => e.start >= '2027-01-05' && e.start < '2027-02-26' && [2, 4].includes(weekday(e.start.slice(0, 10))) && +e.end.slice(11, 13) >= 14 && +e.start.slice(11, 13) < 19);
if (winterBlock.length) throw new Error(`seeded events block a winter carpool afternoon: ${winterBlock.map((e) => e.id)}`);

// History coverage: distinct Denver dates across Messages and Calendar before session 1.
const localDay = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const cutoff = Date.parse(at(SESSION1));
const dates = new Set([...messages.map((m) => m.sent_at), ...calendarEvents.map((e) => e.start)].filter((x) => Date.parse(x) < cutoff).map(localDay));
const byConv = Object.fromEntries(conversations.map((c) => [c.id, messages.filter((m) => m.conversation_id === c.id).length]));
console.log(`messages ${messages.length} in ${conversations.length} conversations (+${events.length} events), calendar ${calendarEvents.length} (${noraDrives.length} past drives), contacts ${contacts.length}; distinct dates before session 1: ${dates.size}`);
console.log(JSON.stringify(byConv));
