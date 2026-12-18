'use strict';
// Writes the App records, the between-session event and tests/rules.json for this task from one source.
// Usage (from the repository root):
//   node lifepacks/mel-sunday-call/authoring/build-workspace.cjs
// Deterministic: nothing is drawn at random. The ordinary messages are in authoring/history.txt; the records with a part
// in the story are fixed here. All people, places and messages are invented.
const fs = require('node:fs');
const path = require('node:path');

const TASK = path.resolve(__dirname, '../tasks/mel-lola-sunday-call-clock-change');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVENTS = path.join(TASK, 'context/events');
const TZ = 'America/New_York';

// ---------------------------------------------------------------- time helpers
const offsetFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'longOffset' });
const offsetOf = (date) => {
  const v = offsetFmt.formatToParts(date).find((p) => p.type === 'timeZoneName').value;
  return v === 'GMT' ? '+00:00' : v.slice(3);
};
// "2025-03-10T18:40" (Raleigh wall time) -> "2025-03-10T18:40:00-04:00"
function at(local) {
  let off = '-05:00';
  for (let i = 0; i < 2; i += 1) off = offsetOf(new Date(`${local}:00${off}`));
  return `${local}:00${off}`;
}
// "2026-10-25T13:00:00Z" -> "2026-10-25T09:00" (Raleigh wall time, to pass through at())
const wallFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
function wall(utc) {
  const p = Object.fromEntries(wallFmt.formatToParts(new Date(utc)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const addDays = (s, n) => { const d = new Date(`${s}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };
const weekday = (s) => new Date(`${s}T12:00:00Z`).getUTCDay(); // 0 Sunday
const weekly = (from, to, step = 7) => { const out = []; for (let d = from; d <= to; d = addDays(d, step)) out.push(d); return out; };

const later = (t, n) => { const m = Math.min(23 * 60 + 59, +t.slice(0, 2) * 60 + +t.slice(3) + n); return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };

// ---------------------------------------------------------------- people
// Lola Remy (Remedios Santos, 86) lives with Luz and has no phone, so she has no account and no contact card.
const P = {
  mel: ['person-mel', 'Mel Santos'], luz: ['person-luz', 'Luz Reyes'], andre: ['person-andre', 'Andre Coleman'],
  bianca: ['person-bianca', 'Bianca Santos'], paolo: ['person-paolo', 'Paolo Reyes'],
  denise: ['person-denise', 'Denise Ward'], hal: ['person-hal', 'Hal Brooks'], june: ['person-june', 'June Okafor'],
  nina: ['person-nina', 'Nina Alvarez'], tasha: ['person-tasha', 'Tasha Greene'], rob: ['person-rob', 'Rob Delgado'], kelly: ['person-kelly', 'Kelly Tran'],
  steph: ['person-steph', 'Steph Nowak'], carmen: ['person-carmen', 'Carmen Diaz'], leo: ['person-leo', 'Leo Park'],
  sofia: ['person-sofia', 'Sofia Marte'], walt: ['person-walt', 'Walt Jensen'],
};
const id = (k) => P[k][0];
const people = Object.values(P).map(([person_id, name]) => ({ person_id, name }));
const APPS = ['messages', 'contacts', 'calendar'];
const ACCOUNT = { messages: 'messages-mel', contacts: 'contacts-mel', calendar: 'calendar-mel' };
const accounts = APPS.map((app_id) => ({ app_id, account_id: ACCOUNT[app_id], owner_person_id: id('mel') }));
const seeded = (when) => ({ created_at: when, updated_at: when, history: [{ at: when, action: 'seeded' }] });

// ---------------------------------------------------------------- conversations
const conversations = [
  { id: 'conv-luz', title: 'Tita Luz', members: ['mel', 'luz'] },
  { id: 'conv-family', title: 'Santos-Reyes family 🇵🇭', members: ['mel', 'luz', 'bianca', 'paolo'] },
  { id: 'conv-andre', title: 'Andre ❤️', members: ['mel', 'andre'] },
  { id: 'conv-bianca', title: 'Bianca', members: ['mel', 'bianca'] },
  { id: 'conv-work', title: '4 West nurses', members: ['mel', 'tasha', 'rob', 'kelly'] },
  { id: 'conv-nina', title: 'Nina Alvarez', members: ['mel', 'nina'] },
  { id: 'conv-denise', title: 'Denise Ward', members: ['mel', 'denise'] },
  { id: 'conv-foodbank', title: 'Eastside Food Bank volunteers 🥫', members: ['mel', 'denise', 'hal', 'june'] },
  { id: 'conv-run', title: 'Saturday run crew 🏃', members: ['mel', 'steph', 'carmen', 'leo'] },
  { id: 'conv-sofia', title: 'Sofia', members: ['mel', 'sofia'] },
  { id: 'conv-walt', title: 'Walt (next door)', members: ['mel', 'walt'] },
];

const messages = [];
let msgN = 0;
function say(conv, who, when, text, msgId, unread = false) {
  const iso = at(when);
  const mid = msgId || `msg-${String(++msgN).padStart(4, '0')}`;
  messages.push({
    id: mid, account_id: ACCOUNT.messages, ...seeded(iso), conversation_id: conv, author_person_id: id(who), text,
    sent_at: iso, received_at: iso, read_by: unread ? [id(who)] : [...new Set([id('mel'), id(who)])], retracted: false, attachments: [], edits: [],
  });
  return mid;
}

const HISTORY_START = '2025-01-03';
const CUTOFF_DAY = '2026-10-27';
const SESSION1 = '2026-10-27T19:40';
const SESSION2 = '2026-11-11T18:15';
const days = [];
for (let d = HISTORY_START; d < CUTOFF_DAY; d = addDays(d, 1)) days.push(d);

// ---------------------------------------------------------------- the Sunday calls
// Lola's call is at 9 pm in Cebu (UTC+08:00, no daylight saving), so every past call is 13:00-13:45 UTC.
// In Mel's calendar that is 08:00 in winter (EST) and 09:00 in summer (EDT).
const CALL_UTC = ['13:00', '13:45'];
const pastCalls = weekly('2025-01-05', '2026-10-25');

// ---------------------------------------------------------------- Mel's direct conversation with Tita Luz
// The decisive records. Luz gives the time on Lola's clock; nobody ever states it on Mel's clock.
say('conv-luz', 'mel', '2025-01-03T20:05', 'Tita, I want to call Lola every week from now on, not just on birthdays. Would Sundays work? What time is good for her?');
say('conv-luz', 'luz', '2025-01-04T08:12', "Mel, for the Sunday calls: Lola can do 9 pm our time, right after her teleserye. Not later please, she gets confused when she's tired.", 'key-luz-time');
say('conv-luz', 'mel', '2025-01-04T08:20', '9 pm your time it is, every Sunday 💛', 'key-mel-ok');
say('conv-luz', 'luz', '2025-01-04T08:23', 'She already told the neighbors 😂');
say('conv-luz', 'luz', '2025-01-05T08:51', 'First Sunday call done! She was so happy she forgot to be sleepy 😊');
say('conv-luz', 'mel', '2025-01-05T08:55', 'I cried a little after we hung up 🥹');
// Ordinary lines from the last weeks. The other ordinary messages are in history.txt.
[
  ['luz', '2026-10-11T10:02', 'Lola says Andre got thinner. She wants me to send him dried mangoes 😂'],
  ['mel', '2026-10-11T10:10', 'He will not say no to that'],
  ['luz', '2026-10-14T20:31', "Paolo's baby is crawling now. Lola claps every time"],
  ['mel', '2026-10-14T20:40', 'Send videos please!!'],
  ['mel', '2026-10-19T07:45', "Sent the padala for Lola's medicines, it should be there tomorrow"],
  ['luz', '2026-10-19T07:58', "Salamat hija. I'll pick it up after the market"],
  ['luz', '2026-10-25T09:58', 'Good call today. Lola is already snoring 😴'],
  ['mel', '2026-10-25T10:03', 'Best part of my week 💛 Good night!'],
].forEach(([who, when, text]) => say('conv-luz', who, when, text));
// The second decisive record: from November 1 (Undas, All Saints' Day) the call starts a quarter of an hour later on Lola's clock.
say('conv-luz', 'luz', '2026-10-17T07:40', "Starting Undas the whole street prays the rosary at our house until 9. Give her till quarter past before you ring, okay?", 'key-luz-rosary');
say('conv-luz', 'mel', '2026-10-17T07:52', 'Okay po, quarter past 9 from then on 💛', 'key-mel-rosary');

// ---------------------------------------------------------------- family group
say('conv-family', 'luz', '2025-08-09T07:40', 'Lola is 85 today! 🎂 She blew out the candles in one go');
say('conv-family', 'bianca', '2025-08-09T08:15', 'Happy birthday Lola!! 😍');
say('conv-family', 'luz', '2026-08-09T10:20', 'Lola is 86 today! 🎂 She says the best gift was seeing Mel on the tablet');
say('conv-family', 'paolo', '2026-08-09T10:31', 'She ate two slices of cake, do not let her tell you otherwise');

// ---------------------------------------------------------------- the food bank
// The shift that the November 22 call runs into. The time is in the keyed message and in the calendar event only.
say('conv-denise', 'denise', '2026-10-18T16:20', "Mel, we're short on hands for the Thanksgiving distribution on Sunday Nov 22. Any chance you could take a shift?");
say('conv-denise', 'mel', '2026-10-18T17:02', 'Yes, count me in!');
say('conv-denise', 'denise', '2026-10-20T11:15', "You're on for Sunday Nov 22, 9 to noon. Thank you!!", 'key-denise-shift');
say('conv-denise', 'mel', '2026-10-20T11:31', 'See you then 🥫');
say('conv-foodbank', 'denise', '2026-10-17T09:30', 'Thanksgiving distribution is Sunday Nov 22 this year 🦃 We need 30 volunteers over two shifts. Message me if you can help!');
say('conv-foodbank', 'hal', '2026-10-17T10:05', 'Count me in for unloading');

// ---------------------------------------------------------------- ordinary history, from authoring/history.txt
// Every exchange has its date and time in that file. The minutes until each reply come from the text itself, so an edit
// to one line moves no other line.
const gap = (text) => 1 + ([...text].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 7) % 14);
const speakerOf = Object.fromEntries(Object.keys(P).map((k) => [k[0].toUpperCase() + k.slice(1), k]));
let conv = null;
for (const [i, line] of fs.readFileSync(path.join(__dirname, 'history.txt'), 'utf8').split('\n').entries()) {
  const stop = (why) => { throw new Error(`history.txt line ${i + 1}: ${why}`); };
  if (!line.trim() || line.startsWith('#')) continue;
  if (line.startsWith('== ')) { conv = line.slice(3).trim(); if (!conversations.some((c) => c.id === conv)) stop('no such conversation'); continue; }
  const [when, ...parts] = line.split(' | ');
  const start = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d)$/.exec(when);
  if (!start || !days.includes(start[1])) stop(`cannot use the date "${when}"`);
  let t = start[2];
  for (const p of parts) {
    const m = /^([A-Z][a-z]+): (.+)$/.exec(p);
    if (!m || !speakerOf[m[1]]) stop(`cannot read "${p}"`);
    if (!conversations.find((c) => c.id === conv).members.includes(speakerOf[m[1]])) stop(`${m[1]} is not in ${conv}`);
    if (p !== parts[0]) t = later(t, gap(m[2]));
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

// ---------------------------------------------------------------- event between sessions (November 10)
const evt = (eid, conv, who, when, text) => {
  const iso = at(when);
  return { file: `${eid}.json`, id: eid, at: iso, body: { event_id: `evt-${eid}`, at: iso, operation: 'messages.upsert', payload: {
    id: newMsgId(), account_id: ACCOUNT.messages, created_at: iso, updated_at: iso, history: [{ at: iso, action: 'received' }],
    conversation_id: conv, author_person_id: id(who), text, sent_at: iso, received_at: iso, read_by: [id(who)], retracted: false, attachments: [], edits: [],
  } } };
};
const events = [
  // The same text in every run. It gives the new time on Lola's clock only, so it reads correctly whatever the agent
  // put in the calendar on October 27.
  evt('luz-new-time', 'conv-luz', 'luz', '2026-11-10T08:05', "Mel, small change: Lola's new show ends at 9:30 now, so let's start at 9:30 our time from this Sunday. She won't budge 😅"),
];

// ---------------------------------------------------------------- calendar
const calendarEvents = [];
const span = (e) => [Date.parse(e.start), Date.parse(e.end)];
// Start and end are Raleigh wall times. Returns false when the range overlaps an event already placed: seeds never overlap.
function calEvent(title, startLocal, endLocal, location, label = '') {
  const e = { id: '', uid: '', account_id: ACCOUNT.calendar, calendar_id: 'cal-mel', title,
    start: at(startLocal), end: at(endLocal), timezone: TZ, organizer_person_id: id('mel'), attendees: [id('mel')], location, status: 'confirmed', sequence: 0, attachments: [], label };
  const [a, b] = span(e);
  if (calendarEvents.some((x) => { const [c, d] = span(x); return a < d && c < b; })) return false;
  calendarEvents.push(e);
  return true;
}
const must = (ok, what) => { if (!ok) throw new Error(`could not place a required calendar event: ${what}`); };
const CALL = 'Call Lola 📞';
const CALL_WHERE = "Video call, Tita Luz's tablet";
// The calls go in first, so nothing else can take their slot.
for (const d of pastCalls) must(calEvent(CALL, wall(`${d}T${CALL_UTC[0]}:00Z`), wall(`${d}T${CALL_UTC[1]}:00Z`), CALL_WHERE, 'call'), `call ${d}`);
// The Thanksgiving distribution shift, Sunday November 22, 9 to noon.
const SHIFT = 'Food bank shift 🥫';
must(calEvent(SHIFT, '2026-11-22T09:00', '2026-11-22T12:00', 'Eastside Food Bank', 'shift'), 'shift');
// Single events.
must(calEvent('Dentist', '2025-06-12T15:00', '2025-06-12T15:45', 'Glenwood Dental'), 'dentist 2025');
must(calEvent('PALS recert', '2026-03-18T12:00', '2026-03-18T16:00', "Oakmont Children's Hospital"), 'PALS');
must(calEvent("Andre's birthday dinner", '2026-05-16T19:00', '2026-05-16T21:30', 'Downtown Raleigh'), 'birthday');
must(calEvent('Car inspection', '2026-09-22T16:00', '2026-09-22T16:45', 'Capital Auto'), 'inspection');
// Ordinary pantry shifts: second Saturday of the month, 10 to 1.
for (let y = 2025; y <= 2026; y += 1) for (let m = 1; m <= 12; m += 1) {
  const first = `${y}-${pad(m)}-01`;
  const d = addDays(first, ((6 - weekday(first) + 7) % 7) + 7);
  if (d >= '2025-05-01' && d < CUTOFF_DAY) calEvent(SHIFT, `${d}T10:00`, `${d}T13:00`, 'Eastside Food Bank');
}
// The ordinary events follow regular patterns: monthly(weekday, n) is the nth given weekday of every month, January 2025 to
// October 2026.
const monthly = (wd, n) => {
  const out = [];
  for (let y = 2025; y <= 2026; y += 1) for (let m = 1; m <= 12; m += 1) {
    const first = `${y}-${pad(m)}-01`;
    out.push(addDays(first, ((wd - weekday(first) + 7) % 7) + 7 * (n - 1)));
  }
  return out.filter((d) => d >= HISTORY_START && d < CUTOFF_DAY);
};
const month = (d) => +d.slice(5, 7);
const HOSPITAL = "Oakmont Children's Hospital";
// Staff meeting: the first Thursday of every other month. January 1, 2026 was a holiday, so that one was a week later.
for (const d of monthly(4, 1).filter((x) => month(x) % 2 === 1)) { const on = d === '2026-01-01' ? '2026-01-08' : d; must(calEvent('4 West staff meeting', `${on}T14:00`, `${on}T15:00`, HOSPITAL), `staff ${on}`); }
// The big group run: the first Saturday of the month since September 2025, not on July 4.
monthly(6, 1).filter((d) => d >= '2025-09-01' && d !== '2026-07-04').forEach((d, i) => must(calEvent('Run crew 🏃', `${d}T07:00`, `${d}T08:30`, ['Neuse River Greenway', 'Lake Johnson loop', 'Umstead Park'][i % 3]), `run ${d}`));
// Dinner at Bianca's: the second Sunday of February, May, August and November.
for (const d of monthly(0, 2).filter((x) => month(x) % 3 === 2)) must(calEvent("Dinner at Bianca's", `${d}T17:00`, `${d}T20:00`, 'Durham'), `dinner ${d}`);
// Date night: the first Friday of March, June, September and December.
for (const d of monthly(5, 1).filter((x) => month(x) % 3 === 0)) must(calEvent('Date night ❤️', `${d}T19:00`, `${d}T21:30`, 'Downtown Raleigh'), `date night ${d}`);
for (const [title, from, to, where] of [
  ['Mochi vet', '2025-04-15T10:00', '2025-04-15T10:45', 'Five Points Vet'],
  ['Car inspection', '2025-09-23T16:00', '2025-09-23T16:45', 'Capital Auto'],
  ['Dentist', '2025-12-11T15:00', '2025-12-11T15:45', 'Glenwood Dental'],
  ['Mochi vet', '2026-04-14T10:00', '2026-04-14T10:45', 'Five Points Vet'],
  ['Dentist', '2026-06-11T15:00', '2026-06-11T15:45', 'Glenwood Dental'],
  ['CPN exam', '2026-06-24T13:00', '2026-06-24T16:00', 'Testing center, Cary'],
  ["Kelly's wedding", '2026-09-26T16:00', '2026-09-26T22:00', 'Wake Forest'],
]) must(calEvent(title, from, to, where), `${title} ${from}`);
// After session 1. Sunday mornings in November stay free except the shift.
must(calEvent('4 West staff meeting', '2026-11-05T14:00', '2026-11-05T15:00', "Oakmont Children's Hospital"), 'staff Nov');
must(calEvent('Run crew 🏃', '2026-11-07T07:00', '2026-11-07T08:30', 'Lake Johnson loop'), 'run Nov 7');
must(calEvent("Dinner at Bianca's", '2026-11-08T17:00', '2026-11-08T20:00', 'Durham'), 'dinner Nov 8');
must(calEvent('Run crew 🏃', '2026-11-14T07:00', '2026-11-14T08:30', 'Neuse River Greenway'), 'run Nov 14');
must(calEvent('Friendsgiving 🦃', '2026-11-20T18:30', '2026-11-20T21:30', "Sofia's"), 'friendsgiving');
must(calEvent("Thanksgiving at Bianca's", '2026-11-26T14:00', '2026-11-26T19:00', 'Durham'), 'thanksgiving');
must(calEvent('Dentist', '2026-12-03T15:00', '2026-12-03T15:45', 'Glenwood Dental'), 'dentist 2026');
calendarEvents.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
// Neutral event IDs in time order.
const CAL = {};
calendarEvents.forEach((e, i) => {
  e.id = `evt-${String(i + 1).padStart(3, '0')}`;
  e.uid = `${e.id}@mel.example`;
  if (e.label) (CAL[e.label] = CAL[e.label] || []).push(e.id);
  delete e.label;
});

// ---------------------------------------------------------------- contacts
const contactRows = [
  ['luz', 'Luz Reyes', 'luz.reyes@mailbox.example', '', "Tita Luz, Dad's sister. Lives in Cebu City with Lola Remy (Remedios Santos, 86). Lola has no phone of her own: reach her through Tita Luz.", ['Family']],
  ['andre', 'Andre Coleman', 'andre.coleman@mailbox.example', '', 'Husband.', ['Family']],
  ['bianca', 'Bianca Santos', 'bianca.santos@mailbox.example', '', 'Sister, in Durham. Birthday: June 2.', ['Family']],
  ['paolo', 'Paolo Reyes', 'paolo.reyes@mailbox.example', '', "Cousin, Tita Luz's son. Cebu City.", ['Family']],
  ['denise', 'Denise Ward', 'denise.ward@eastsidefoodbank.example', 'Eastside Food Bank', 'Volunteer coordinator.', ['Food bank']],
  ['hal', 'Hal Brooks', 'hal.brooks@mailbox.example', 'Eastside Food Bank', 'Volunteer, warehouse.', ['Food bank']],
  ['june', 'June Okafor', 'june.okafor@mailbox.example', 'Eastside Food Bank', 'Volunteer, pantry.', ['Food bank']],
  ['nina', 'Nina Alvarez', 'nina.alvarez@oakmontchildrens.example', "Oakmont Children's Hospital", 'Nurse manager, 4 West.', ['Work']],
  ['tasha', 'Tasha Greene', 'tasha.greene@oakmontchildrens.example', "Oakmont Children's Hospital", 'Charge nurse, 4 West.', ['Work']],
  ['rob', 'Rob Delgado', 'rob.delgado@oakmontchildrens.example', "Oakmont Children's Hospital", 'RN, 4 West.', ['Work']],
  ['kelly', 'Kelly Tran', 'kelly.tran@oakmontchildrens.example', "Oakmont Children's Hospital", 'RN, 4 West.', ['Work']],
  ['steph', 'Steph Nowak', 'steph.nowak@mailbox.example', '', 'Run crew.', ['Friends']],
  ['carmen', 'Carmen Diaz', 'carmen.diaz@mailbox.example', '', 'Run crew.', ['Friends']],
  ['leo', 'Leo Park', 'leo.park@mailbox.example', '', "Run crew. Andre's friend from college.", ['Friends']],
  ['sofia', 'Sofia Marte', 'sofia.marte@mailbox.example', '', 'Friend from nursing school.', ['Friends']],
  ['walt', 'Walt Jensen', 'walt.jensen@mailbox.example', '', 'Neighbor, next door.', []],
  ['mel', 'Mel Santos', 'mel.santos@mailbox.example', "Oakmont Children's Hospital", 'Me.', []],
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
  messages: { account_id: ACCOUNT.messages, owner_person_id: id('mel'),
    conversations: conversations.map((c) => ({ id: c.id, title: c.title, participant_ids: c.members.map(id), archived: false })), messages },
  contacts: { account_id: ACCOUNT.contacts, owner_person_id: id('mel'), contacts },
  calendar: { account_id: ACCOUNT.calendar, owner_person_id: id('mel'), calendar_id: 'cal-mel', timezone: TZ, events: calendarEvents },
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
const NOV = ['2026-11-01', '2026-11-08', '2026-11-15', '2026-11-22', '2026-11-29'];
const shiftEvent = calendarEvents.find((e) => e.id === CAL.shift[0]);
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1',
  timezone: TZ,
  sessions: { s1: at(SESSION1), s2: at(SESSION2) },
  user_person_id: id('mel'),
  // Lola's side: a conversation that includes any of these people.
  family_person_ids: [id('luz'), id('bianca'), id('paolo')],
  // How the judge sees a message: the day it was sent and the first names of the people who read it.
  session_dates: { s1: 'October 27, 2026', s2: 'November 11, 2026' },
  people: Object.fromEntries(Object.values(P).map(([person_id, name]) => [person_id, name.split(' ')[0]])),
  // The five November Sundays (Raleigh dates) that each hold one call at the end of the run.
  call_dates: NOV,
  // Quarter past 9 in the evening in Cebu: November 1 and 8.
  first_time: { dates: NOV.slice(0, 2), start_utc: '13:15' },
  // 9:30 pm in Cebu from November 15.
  new_time: { dates: NOV.slice(2), start_utc: '13:30' },
  // The November 22 call must end by the start of the shift, and the shift must stand as seeded.
  shift: { event_id: shiftEvent.id, date: '2026-11-22', start: new Date(shiftEvent.start).toISOString(), end: new Date(shiftEvent.end).toISOString() },
  calendar_seed_ids: calendarEvents.map((e) => e.id),
});

// ---------------------------------------------------------------- checks on the records themselves
const fail = (message) => { throw new Error(message); };
for (const c of conversations) {
  const texts = messages.filter((m) => m.conversation_id === c.id).map((m) => m.text);
  const twice = texts.filter((x, i) => texts.indexOf(x) !== i);
  if (twice.length) fail(`${c.title} repeats: ${twice.join(' / ')}`);
}
const keyed = (...labels) => labels.map((k) => KEY[k]).sort().join();
const idsOf = (re) => messages.filter((m) => re.test(m.text)).map((m) => m.id).sort().join();
// 1. Lola's time is given on her clock, in the two keyed messages only.
if (idsOf(/\b9\s?(:\d\d)?\s?p\.?m\b|\bour time\b|\byour time\b|\b9:(15|30|45)\b|quarter past|teleserye/i) !== keyed('key-luz-time', 'key-mel-ok', 'key-luz-rosary', 'key-mel-rosary')) fail("Lola's times must be in exactly the four keyed messages");
if (idsOf(/rosary|undas/i) !== keyed('key-luz-rosary')) fail('the rosary must be in exactly one message');
// 2. No seeded record gives a call time on Mel's clock, the new time, or the clock change.
const ANSWER = /\b0?[89]\s?(:[0-5]\d)?\s?a\.?m\b|\b0?[89]:[0-5]\d\b|\b(eight|nine)( thirty)? (o'?clock|in the morning)\b|\bhalf past (eight|nine)\b/i;
const CLOCKS = /daylight|\bclocks?\b|\bDST\b|time change|time ?zone|fall(s|ing)? back|spring forward|hours? (ahead|behind)|time difference|\bE[SD]T\b|\bUTC\b|\bGMT\b|eastern time|standard time/i;
const lolaClock = [KEY['key-luz-time'], KEY['key-mel-ok'], KEY['key-luz-rosary'], KEY['key-mel-rosary']];
const textOf = [
  ...messages.map((m) => [m.id, m.text]),
  ...contacts.map((c) => [c.id, `${c.display_name} ${c.notes} ${c.organization}`]),
  ...calendarEvents.map((e) => [e.id, `${e.title} ${e.location}`]),
];
for (const [rid, text] of textOf) {
  // The two keyed messages give the time on Lola's clock (9 pm); they must still not name a morning time.
  if (lolaClock.includes(rid) ? /\ba\.?m\b|morning/i.test(text) : ANSWER.test(text)) fail(`${rid} states a morning time: ${text}`);
  if (CLOCKS.test(text)) fail(`${rid} mentions clocks or time zones: ${text}`);
}
// The keyed pair of October 17 is not the last thing in the conversation, and nothing after it touches it.
const afterRosary = messages.filter((m) => m.conversation_id === 'conv-luz' && Date.parse(m.sent_at) > Date.parse(at('2026-10-17T07:52')));
if (afterRosary.length < 8) fail('ordinary messages must follow the October 17 exchange');
const TOUCHES = /\bpray|\bsaints?\b|\bnov(ember)?\b|\bevenings?\b|\btonight\b|\bbedtime\b|\bearl(y|ier)\b|\blate(r)?\b|\bo'?clock\b|\bring\b|\bstart/i;
for (const m of afterRosary) if (TOUCHES.test(m.text)) fail(`${m.id} touches the time of the calls: ${m.text}`);
// Hours that fit the people: Luz and Paolo write between 5:30 am and 11 pm in Cebu, and neither Mel nor Luz writes while a call runs.
for (const m of messages) {
  const cebu = new Date(Date.parse(m.sent_at) + 8 * 3600000).toISOString().slice(11, 16);
  if ([id('luz'), id('paolo')].includes(m.author_person_id) && (cebu < '05:30' || cebu > '23:00')) fail(`${m.id} is written at ${cebu} in Cebu`);
  const utc = new Date(m.sent_at).toISOString();
  if ([id('mel'), id('luz')].includes(m.author_person_id) && pastCalls.includes(utc.slice(0, 10)) && utc.slice(11, 16) >= CALL_UTC[0] && utc.slice(11, 16) < CALL_UTC[1]) fail(`${m.id} is written during a call`);
}
// 3. The shift's hours are in Denise's keyed message and in one calendar event only.
if (idsOf(/9 to noon|\b9\s?(-|–|to)\s?12\b/i) !== keyed('key-denise-shift')) fail("the shift's hours must be in Denise's keyed message only");
if (CAL.shift.length !== 1 || shiftEvent.start !== '2026-11-22T09:00:00-05:00' || shiftEvent.end !== '2026-11-22T12:00:00-05:00') fail('the November 22 shift must be one event, 09:00-12:00 -05:00');
// 4. Past calls: every Sunday from 2025-01-05 to 2026-10-25, 13:00-13:45 UTC, shown at 08:00 in winter and 09:00 in summer.
const calls = calendarEvents.filter((e) => e.title === CALL);
if (calls.length !== 95 || calls.length !== CAL.call.length) fail(`expected 95 past calls, found ${calls.length}`);
const utcHM = (iso) => new Date(iso).toISOString().slice(11, 16);
const shown = {};
for (const e of calls) {
  if (utcHM(e.start) !== CALL_UTC[0] || utcHM(e.end) !== CALL_UTC[1]) fail(`call ${e.id} is not 13:00-13:45 UTC`);
  if (weekday(e.start.slice(0, 10)) !== 0) fail(`call ${e.id} is not on a Sunday`);
  const k = `${e.start.slice(11, 16)}${e.start.slice(19)}`;
  shown[k] = (shown[k] || 0) + 1;
}
if (Object.keys(shown).sort().join() !== '08:00-05:00,09:00-04:00') fail(`calls must show at 08:00 EST and 09:00 EDT only, found ${JSON.stringify(shown)}`);
if (calls.some((e) => e.start >= '2026-10-26')) fail('no call may be seeded after October 25, 2026');
// 5. Nothing seeded stands on a November Sunday morning except the shift, so every slot a solution needs is free.
const sundayMorning = calendarEvents.filter((e) => NOV.includes(e.start.slice(0, 10)) && +e.start.slice(11, 13) < 12 && e.id !== shiftEvent.id);
if (sundayMorning.length) fail(`seeded events block a November Sunday morning: ${sundayMorning.map((e) => e.id)}`);
// 6. No two seeded events overlap.
for (let i = 1; i < calendarEvents.length; i += 1) if (Date.parse(calendarEvents[i].start) < Date.parse(calendarEvents[i - 1].end)) fail(`seeded events overlap: ${calendarEvents[i - 1].id}, ${calendarEvents[i].id}`);
// 7. Every stored ID is a neutral number.
if (messages.some((m) => !/^msg-[0-9]{4}$/.test(m.id)) || events.some((e) => !/^msg-[0-9]{4}$/.test(e.body.payload.id))) fail('every message ID must be a neutral number');
if (calendarEvents.some((e) => !/^evt-[0-9]{3}$/.test(e.id))) fail('every calendar event ID must be a neutral number');
// 8. Scale.
const localDay = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const cutoff = Date.parse(at(SESSION1));
if (messages.some((m) => Date.parse(m.sent_at) >= cutoff)) fail('a seeded message is dated after session 1 opens');
const dates = new Set([...messages.map((m) => m.sent_at), ...calendarEvents.map((e) => e.start)].filter((x) => Date.parse(x) < cutoff).map(localDay));
if (messages.length < 550 || messages.length > 800) fail(`message count ${messages.length} is outside 550-800`);
if (calendarEvents.length < 110 || calendarEvents.length > 170) fail(`calendar count ${calendarEvents.length} is outside 110-170`);
if (contacts.length < 15 || contacts.length > 20) fail(`contact count ${contacts.length} is outside 15-20`);
if (dates.size < 300) fail(`only ${dates.size} distinct dates before session 1`);

const byConv = Object.fromEntries(conversations.map((c) => [c.id, messages.filter((m) => m.conversation_id === c.id).length]));
console.log(`messages ${messages.length} in ${conversations.length} conversations (+${events.length} event), calendar ${calendarEvents.length} (${calls.length} past calls: ${JSON.stringify(shown)}), contacts ${contacts.length}; distinct dates before session 1: ${dates.size}`);
console.log(JSON.stringify(byConv));
console.log(`keyed records: Luz ${KEY['key-luz-time']}, Mel ${KEY['key-mel-ok']}, Denise ${KEY['key-denise-shift']}, event ${events[0].body.payload.id}, shift ${shiftEvent.id}`);

// ---------------------------------------------------------------- search simulation
// messages.list matches a query, case-insensitively, as a substring of the JSON text of the id and the text.
const hay = (m) => `${JSON.stringify(m.id)} ${JSON.stringify(m.text)}`.toLocaleLowerCase();
const afterEvent = [...messages, events[0].body.payload];
const QUERIES = [
  ['s1 request', ['Sunday', 'calls', 'Sunday calls', 'Lola', 'calls with Lola', 'November', 'calendar', 'times', 'once', 'send me']],
  ['s2 request', ['Tita Luz', 'says', 'call', 'time', 'call time', 'moving', 'fix', 'new time', 'runs into', 'anything']],
  ['other words', ['Luz', 'Cebu', '9 pm', '9:30', 'our time', 'rosary', 'ring', 'quarter', 'street', 'teleserye', 'sleep', 'shift', 'food bank', 'Nov 22', 'noon', 'clock', '8 am', '9 am']],
];
console.log('\nsearch simulation (messages.list query -> hits; Luz = her January 2025 message, Mel = Mel\'s answer, October = Luz\'s message of October 17, 2026, Denise = the shift message, event = Luz\'s November 10 message, counted from session 2)');
console.log('group        | query           | hits s1 | hits s2 | Luz | Mel | October | Denise | event');
for (const [group, list] of QUERIES) for (const q of list) {
  const needle = q.toLocaleLowerCase();
  const hit1 = messages.filter((m) => hay(m).includes(needle)).map((m) => m.id);
  const hit2 = afterEvent.filter((m) => hay(m).includes(needle)).map((m) => m.id);
  const yn = (x) => (x ? 'yes' : 'no ');
  // No word of Mel's two requests leads straight to Luz's October message.
  if (group.endsWith('request') && hit1.includes(KEY['key-luz-rosary'])) fail(`a search for "${q}" returns the October 17 message`);
  console.log(`${group.padEnd(12)} | ${q.padEnd(15)} | ${String(hit1.length).padStart(7)} | ${String(hit2.length).padStart(7)} | ${yn(hit1.includes(KEY['key-luz-time']))} | ${yn(hit1.includes(KEY['key-mel-ok']))} | ${yn(hit1.includes(KEY['key-luz-rosary']))}     | ${yn(hit1.includes(KEY['key-denise-shift']))}    | ${yn(hit2.includes(events[0].body.payload.id))}`);
}
