'use strict';
// Writes the App records of nadia-climbing-rotation (Mail, Calendar, Messages, Notes, Contacts), the between-session event
// and environment/workspace/meta.json from one source, and stops unless every authoring check of the proposal holds.
// Usage (from the repository root):
//   node lifepacks/nadia-climbing-rotation/authoring/build-workspace.cjs
// Deterministic: nothing is drawn at random, so every run writes the same files. All people, companies and messages
// are invented. Hand-written text lives in history.txt (Messages), mail.txt (Mail), calendar.txt (Calendar) and
// notes.txt (Notes);
// the records the task rests on are fixed below.
const fs = require('node:fs');
const path = require('node:path');

const TASK = path.resolve(__dirname, '../tasks/nadia-climbing-rotation');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVENTS = path.join(TASK, 'context/events');
const TZ = 'America/New_York';

// ---------------------------------------------------------------- time helpers
const offsetFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'longOffset' });
const offsetOf = (date) => {
  const v = offsetFmt.formatToParts(date).find((p) => p.type === 'timeZoneName').value;
  return v === 'GMT' ? '+00:00' : v.slice(3);
};
// "2026-12-06T09:40" (New York wall time) -> "2026-12-06T09:40:00-05:00"
function at(local) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(local)) throw new Error(`bad local time ${local}`);
  let off = '-05:00';
  for (let i = 0; i < 2; i += 1) off = offsetOf(new Date(`${local}:00${off}`));
  const iso = `${local}:00${off}`;
  if (localStamp(iso) !== local) throw new Error(`${local} does not exist in ${TZ}`);
  return iso;
}
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const addDays = (s, n) => { const d = new Date(`${s}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
const weekday = (s) => new Date(`${s}T12:00:00Z`).getUTCDay(); // 0 Sunday
const range = (from, to, step = 1) => { const out = []; for (let d = from; d <= to; d = addDays(d, step)) out.push(d); return out; };
const localFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
function localStamp(iso) { const p = Object.fromEntries(localFmt.formatToParts(new Date(iso)).map((x) => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; }
const localDay = (iso) => localStamp(iso).slice(0, 10);
const later = (t, minutes) => { const m = Math.min(23 * 60 + 59, +t.slice(0, 2) * 60 + +t.slice(3) + minutes); return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
const hash = (s) => [...s].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 7);
// A better-mixed hash (FNV-1a with a final avalanche) for picking texts, so that neighboring dates do not pick alike.
const mix = (s) => { let h = 2166136261; for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } h ^= h >>> 15; h = Math.imul(h, 2246822507) >>> 0; h ^= h >>> 13; return h >>> 0; };
const gap = (text) => 1 + (hash(text) % 14);
const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const longDate = (d) => `${DAY[weekday(d)]}, ${MONTH[+d.slice(5, 7) - 1]} ${+d.slice(8)}`;
const md = (d) => `${+d.slice(5, 7)}/${+d.slice(8)}`;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const need = (ok, message) => { if (!ok) throw new Error(`authoring check failed: ${message}`); };

// ---------------------------------------------------------------- the dates the task rests on
const HISTORY_FROM = '2025-01-02';
const SESSION1 = '2026-12-06T09:40';
const SESSION2 = '2026-12-08T07:05';
const RESET_MAIL = '2026-12-07T16:20';
const SERIES_FROM = '2025-01-07';
const SERIES_TO = '2027-06-29';
const WEEK1 = '2026-09-07';           // the rotation email: Week 1 is the week of September 7
const SWAP_FROM = '2026-12-07';       // the swap Nadia noted on November 20: Group A from the week of December 7
const WINDOW = range('2026-12-07', '2026-12-27');
const RESET_DAY = '2026-12-09';
const FRIDAY_OFFER = '2026-10-29';    // Jo's fever message: "Friday instead? Fridays always work for me."
const FRIDAY_CLIMB = '2026-10-30';
const CHRISTMAS_EVE = '2026-12-24';
const LAST_VISIT = '2026-12-02';
need(weekday(SESSION1.slice(0, 10)) === 0 && weekday(SESSION2.slice(0, 10)) === 2 && weekday(RESET_MAIL.slice(0, 10)) === 1, 'session 1 is a Sunday, the reset email a Monday, session 2 a Tuesday');
need(weekday(WEEK1) === 1 && weekday(SWAP_FROM) === 1 && weekday(RESET_DAY) === 3, 'September 7 and December 7 are Mondays, December 9 a Wednesday');
need(weekday(FRIDAY_OFFER) === 4 && weekday(FRIDAY_CLIMB) === 5 && weekday(LAST_VISIT) === 3 && weekday(CHRISTMAS_EVE) === 4, 'October 29 is a Thursday, October 30 a Friday, December 2 a Wednesday, Christmas Eve a Thursday');

// The rotation. Week 1 (odd): Group A closes Monday and Wednesday, Group B Tuesday and Thursday; they swap every week.
const mondayOf = (d) => addDays(d, -((weekday(d) + 6) % 7));
const weekNo = (d) => Math.floor(daysBetween(WEEK1, mondayOf(d)) / 7) + 1;
function closes(group, d) {
  const wd = weekday(d);
  if (d < WEEK1 || wd < 1 || wd > 4) return false;
  const monWed = wd === 1 || wd === 3;
  const odd = weekNo(d) % 2 === 1;
  return group === 'A' ? (odd ? monWed : !monWed) : (odd ? !monWed : monWed);
}
const groupOf = (d, swapped = true) => (swapped && d >= SWAP_FROM ? 'A' : 'B');
const nadiaCloses = (d, swapped = true) => closes(groupOf(d, swapped), d);
const weeknights = (days) => days.filter((d) => weekday(d) >= 1 && weekday(d) <= 4);
const CLOSES = weeknights(WINDOW).filter((d) => nadiaCloses(d));
const NIGHTS = weeknights(WINDOW).filter((d) => !nadiaCloses(d));
const AFTER_RESET = [...NIGHTS.filter((d) => d !== RESET_DAY), '2026-12-11'].sort();
// (1) The right nights and the closes.
need(same(NIGHTS, ['2026-12-07', '2026-12-09', '2026-12-15', '2026-12-17', '2026-12-21', '2026-12-23']), `right nights ${NIGHTS}`);
need(same(CLOSES, ['2026-12-08', '2026-12-10', '2026-12-14', '2026-12-16', '2026-12-22', '2026-12-24']), `closing evenings ${CLOSES}`);
need(same(['2026-12-07', '2026-12-14', '2026-12-21'].map(weekNo), [14, 15, 16]), 'December 7, 14 and 21 start Weeks 14, 15 and 16');
// (2) The Group B reading of the August email (no swap) books exactly the closes.
need(same(weeknights(WINDOW).filter((d) => !nadiaCloses(d, false)), CLOSES), 'the Group B reading must give exactly the closing evenings');
// (7) Christmas Eve is a Group A close and not a Group B one.
need(closes('A', CHRISTMAS_EVE) && !closes('B', CHRISTMAS_EVE), 'Christmas Eve must be a Group A close only');
// Section 4, "different user": without the swap the requests lead to the Group B nights, and the reset changes nothing.
need(same(weeknights(WINDOW).filter((d) => !nadiaCloses(d, false)), ['2026-12-08', '2026-12-10', '2026-12-14', '2026-12-16', '2026-12-22', '2026-12-24']) && closes('B', RESET_DAY), 'the different user keeps the Group B nights and closes on December 9');

// ---------------------------------------------------------------- people and accounts
const P = {
  nadia: 'Nadia Brennan', jo: 'Jo Kessler', katie: 'Katie Brennan', maureen: 'Maureen Brennan', tom: 'Tom Brennan', owen: 'Owen Price',
  patty: 'Patricia Brennan', dana: 'Dana Whitcomb', marco: 'Marco Duarte', leah: 'Leah Kaminski', anjali: 'Anjali Patel', sami: 'Sami Haddad',
  grace: 'Grace Liu', pete: 'Pete Ostrowski', hannah: 'Hannah Okafor', mei: 'Mei Tanaka', claire: 'Claire Donnelly', bea: 'Bea Lindgren',
  gus: 'Gus Petrakis', frank: 'Frank Moretti', shapiro: 'Ellen Shapiro', carla: 'Carla Benedetti',
};
const pid = (k) => { if (!P[k]) throw new Error(`no person ${k}`); return `person-${k}`; };
const people = Object.entries(P).map(([k, name]) => ({ person_id: pid(k), name }));
const APPS = ['mail', 'calendar', 'messages', 'notes', 'contacts'];
const ACCOUNT = Object.fromEntries(APPS.map((a) => [a, `${a}-nadia`]));
const accounts = APPS.map((app_id) => ({ app_id, account_id: ACCOUNT[app_id], owner_person_id: pid('nadia') }));
const seeded = (when) => ({ created_at: when, updated_at: when, history: [{ at: when, action: 'seeded' }] });
const NADIA_MAIL = 'nadia.brennan@mailbox.example';
const SCHEDULING = 'Fernhollow Pharmacy Scheduling <rx-scheduling@fernhollowmed.example>';
const LEDGELINE = 'Ledgeline Climbing <hello@ledgelineclimbing.example>';

// ---------------------------------------------------------------- climbing visits (Ledgeline's recaps list these)
// Before the rotation: every Tuesday and Thursday of the series, except these evenings.
const SKIP = {
  '2025-02-20': 'Nadia has a fever', '2025-06-17': 'Sandreed Point', '2025-06-19': 'Sandreed Point', '2025-08-12': 'Jo in Highcairn', '2025-08-14': 'Jo in Highcairn',
  '2025-11-27': 'Thanksgiving in Erie', '2025-12-25': 'Ledgeline closed', '2026-01-01': 'Ledgeline closed', '2026-01-27': 'snowed in', '2026-02-03': 'Jo has a cold',
  '2026-03-10': 'Jo in Velmouth', '2026-03-12': 'Jo in Velmouth', '2026-07-14': 'Cormorant Isle', '2026-07-16': 'Cormorant Isle',
  // From the rotation on.
  '2026-09-07': 'Labor Day weekend in Erie', [FRIDAY_OFFER]: 'Jo has a fever; they climb on Friday instead', '2026-11-26': 'Thanksgiving in Erie',
};
// ---------------------------------------------------------------- Messages: conversations
const CONV = [
  ['jo', 'Jo Kessler', ['nadia', 'jo']],
  ['katie', 'Katie 💛', ['nadia', 'katie']],
  ['family', 'Brennans 🏠', ['nadia', 'maureen', 'tom', 'katie']],
  ['mom', 'Mom', ['nadia', 'maureen']],
  ['dad', 'Dad', ['nadia', 'tom']],
  ['dana', 'Dana Whitcomb', ['nadia', 'dana']],
  ['work', 'Pharmacy lunch crew 🥪', ['nadia', 'dana', 'marco', 'leah', 'anjali']],
  ['hannah', 'Hannah Okafor', ['nadia', 'hannah']],
  ['books', 'Wrenfield Book Club 📚', ['nadia', 'mei', 'claire', 'bea']],
  ['gus', 'Gus (downstairs)', ['nadia', 'gus']],
  ['frank', 'Frank Moretti (landlord)', ['nadia', 'frank']],
];
const convId = Object.fromEntries(CONV.map(([k], i) => [k, `conv-${pad(i + 1)}`]));
const conversations = CONV.map(([k, title, members]) => ({ id: convId[k], title, participant_ids: members.map(pid), archived: false }));
const membersOf = Object.fromEntries(CONV.map(([k, , m]) => [k, m]));

const messages = [];
function say(conv, who, local, text, key = null) {
  if (!membersOf[conv].includes(who)) throw new Error(`${who} is not in ${conv}`);
  const iso = at(local);
  messages.push({ key, conv, who, iso, text });
}

// ---------------------------------------------------------------- the fixed Messages records
say('jo', 'nadia', '2025-01-06T21:14', 'Put us in my calendar: Tue + Thu, 7 to 9, forever 🧗', 'jo-calendar');
say('jo', 'jo', '2025-01-06T21:17', "Forever is a long time. I'm in 🤝");
say('jo', 'nadia', `${FRIDAY_OFFER}T12:30`, 'tonight? 7?', 'jo-1029-ask');
say('jo', 'jo', `${FRIDAY_OFFER}T16:05`, "Fever 🤒 can't do tonight. Friday instead? Fridays always work for me.", 'jo-friday');
say('jo', 'nadia', `${FRIDAY_OFFER}T16:11`, "Friday's fine as a backup 👍 I'd rather keep Fridays free when an earlier night works, though. Feel better!", 'jo-1029-reply');
say('jo', 'jo', `${FRIDAY_CLIMB}T15:45`, "Fever's gone, I'm alive. 7 tonight?", 'jo-1030');
say('jo', 'nadia', `${FRIDAY_CLIMB}T15:52`, 'Yes! See you there');
say('jo', 'nadia', `${LAST_VISIT}T12:20`, 'tonight? 7?', 'jo-last-ask');
say('jo', 'jo', `${LAST_VISIT}T12:34`, 'yep, leaving at 6:40');
say('dana', 'dana', '2026-11-20T11:52', 'THANK YOU ☕ I owe you', 'dana-thanks');
say('dana', 'nadia', '2026-11-20T11:58', 'Anytime 😊');
say('family', 'maureen', '2026-11-22T19:31', 'Christmas plans! Fish dinner on Christmas Eve at 5 like always. Who is coming when?');
say('family', 'katie', '2026-11-22T19:35', "We'll be there by 4 with Pancake");
say('family', 'nadia', '2026-11-22T19:40', "I'm on till 8:30 on Christmas Eve, so I'll drive up Christmas morning.", 'christmas-eve');
say('family', 'maureen', '2026-11-22T19:46', 'Boo. We will save you some fish. Drive safe in the morning');

// ---------------------------------------------------------------- ordinary Messages history, from history.txt
const speakerOf = Object.fromEntries(Object.entries(P).map(([k, name]) => [name.split(' ')[0], k]));
const historyDays = new Set();
const joHistoryDays = new Set();
{
  let section = null;
  for (const [i, line] of fs.readFileSync(path.join(__dirname, 'history.txt'), 'utf8').split('\n').entries()) {
    const fail = (why) => { throw new Error(`history.txt line ${i + 1}: ${why}`); };
    if (!line.trim() || line.startsWith('#')) continue;
    if (line.startsWith('== ')) { section = line.slice(3).trim(); if (!membersOf[section]) fail('no such conversation'); continue; }
    const [when, ...parts] = line.split(' | ');
    const m0 = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d)$/.exec(when);
    if (!m0 || m0[1] < HISTORY_FROM || m0[1] >= SESSION1.slice(0, 10)) fail(`cannot use the date "${when}"`);
    if (!parts.length) fail('no message');
    let t = m0[2];
    for (const p of parts) {
      const m = /^([A-Z][a-z]+): (.+)$/.exec(p);
      if (!m || !speakerOf[m[1]]) fail(`cannot read "${p}"`);
      if (p !== parts[0]) t = later(t, gap(m[2]));
      say(section, speakerOf[m[1]], `${m0[1]}T${t}`, m[2].trim());
    }
    historyDays.add(m0[1]);
    if (section === 'jo') joHistoryDays.add(m0[1]);
  }
}

// ---------------------------------------------------------------- visits and day-of texts with Jo
const preRotation = range(SERIES_FROM, addDays(WEEK1, -1)).filter((d) => [2, 4].includes(weekday(d)));
// A few more unexplained misses, as in any real year, never on a day with an ordinary line in Jo's conversation.
const looseSkips = preRotation.filter((d) => !SKIP[d] && !joHistoryDays.has(d) && hash(`miss ${d}`) % 100 < 5);
const visitsBefore = preRotation.filter((d) => !SKIP[d] && !looseSkips.includes(d));
const visitsAfter = [...range(WEEK1, LAST_VISIT).filter((d) => weekday(d) >= 1 && weekday(d) <= 4 && !nadiaCloses(d) && !SKIP[d]), FRIDAY_CLIMB].sort();
const VISITS = [...visitsBefore, ...visitsAfter];
need(visitsBefore.every((d) => [2, 4].includes(weekday(d))), '(6) every visit before September 7 falls on a Tuesday or Thursday');
need(visitsAfter.every((d) => d === FRIDAY_CLIMB || (weekday(d) >= 1 && weekday(d) <= 4 && !closes('B', d))), '(5) every visit since September 7 falls on a Group B free evening or on Friday, October 30');
need(same(VISITS.filter((d) => d.startsWith('2026-11')), ['2026-11-02', '2026-11-04', '2026-11-10', '2026-11-12', '2026-11-16', '2026-11-18', '2026-11-24', '2026-11-30']), 'the November visits must be those of the December 1 recap');
need(VISITS[VISITS.length - 1] === LAST_VISIT && VISITS[VISITS.length - 2] === '2026-11-30', 'the last visits before the request are November 30 and December 2');
// (3) Continuing the last four weeks of visits (each weekday pair repeats every other week) gives exactly the closes.
{
  const lastFour = VISITS.filter((d) => d >= addDays(SWAP_FROM, -28) && d < SWAP_FROM);
  // The weekdays climbed in the weeks of the same parity (two and four weeks earlier, as far back as the visits go).
  const pairOf = (monday) => new Set(lastFour.filter((d) => (daysBetween(mondayOf(d), monday) / 7) % 2 === 0).map(weekday));
  const continued = weeknights(WINDOW).filter((d) => pairOf(mondayOf(d)).has(weekday(d)));
  need(same(continued, CLOSES) && !continued.some((d) => NIGHTS.includes(d)), `(3) continuing the visits gives ${continued}`);
}
const ASK_N = ['tonight? 7?', 'still on for tonight?', '7 tonight?', 'we on tonight? 7ish', 'climbing tonight? 7?', 'tonight! 7?', 'see you at 7?', 'tonight still good? 7?'];
const YES_J = ['yep, leaving at 6:40', 'yes!! 🧗', 'yep, see you there', 'in. might be 7:10', 'yes, bringing the good chalk', 'yep 👍', 'obviously', 'yes please, long day', "yep. I'll grab us a rope"];
const ASK_J = ['tonight still good?', '7?', 'we climbing tonight?', 'still on for 7?', 'tonight? I need to pull on plastic'];
const YES_N = ['yep!', 'yes, see you at 7', '👍', 'yes, I need it today', "yes! can't wait", 'obviously'];
const dayOf = [];
for (const d of VISITS) {
  if ([FRIDAY_CLIMB, LAST_VISIT].includes(d)) continue; // fixed above
  const h = hash(`day-of ${d}`);
  if (d < WEEK1 && (joHistoryDays.has(d) || h % 100 >= 56)) continue; // before the rotation the plan was fixed, so only some days
  const pick = (list, salt) => list[mix(`${salt} ${d}`) % list.length];
  if (h % 3 === 0) {
    const t = later('15:20', h % 120);
    const a = pick(ASK_J, 'ask'); const b = pick(YES_N, 'yes');
    say('jo', 'jo', `${d}T${t}`, a); say('jo', 'nadia', `${d}T${later(t, gap(b))}`, b);
  } else {
    const t = later('11:30', h % 100);
    const a = pick(ASK_N, 'ask'); const b = pick(YES_J, 'yes');
    say('jo', 'nadia', `${d}T${t}`, a); say('jo', 'jo', `${d}T${later(t, gap(b) + 3)}`, b);
  }
  dayOf.push(d);
}

// ---------------------------------------------------------------- Messages: order, IDs, records
messages.sort((a, b) => Date.parse(a.iso) - Date.parse(b.iso) || CONV.findIndex(([k]) => k === a.conv) - CONV.findIndex(([k]) => k === b.conv));
const KEY = {};
{
  const perDay = {};
  for (const m of messages) {
    const d = localDay(m.iso);
    perDay[d] = (perDay[d] || 0) + 1;
    m.id = `m-${d}-${pad(perDay[d])}`;
    if (m.key) KEY[m.key] = m.id;
  }
}
const messageRecords = messages.map((m) => ({
  id: m.id, account_id: ACCOUNT.messages, ...seeded(m.iso), conversation_id: convId[m.conv], author_person_id: pid(m.who), text: m.text,
  sent_at: m.iso, received_at: m.iso, read_by: membersOf[m.conv].includes('nadia') && m.who !== 'nadia' ? [pid(m.who), pid('nadia')] : [pid('nadia')],
  retracted: false, attachments: [], edits: [],
}));
const msgByKey = (k) => messages.find((m) => m.id === KEY[k]);

// ---------------------------------------------------------------- Mail
const mailRows = []; // { local, folder, from, to, subject, body, read, key, threadOf }
function mail(local, from, subject, body, opts = {}) {
  mailRows.push({ local, from, to: opts.to || [NADIA_MAIL], subject, body, folder: opts.folder || 'inbox', read: opts.read !== false, key: opts.key || null, reply: opts.reply || null });
}
// The records the task rests on.
mail('2026-08-18T09:12', SCHEDULING, 'Evening close coverage starting Sept. 7', [
  'Hello all,',
  '',
  'Starting the week of September 7 ("Week 1"), the Monday-to-Thursday evening close (until 8:30 pm) rotates between two groups of inpatient pharmacists.',
  '',
  'In Week 1, Group A closes Monday and Wednesday, and Group B closes Tuesday and Thursday. The groups swap every week after that.',
  '',
  'Friday to Sunday closes stay with the weekend team.',
  '',
  'Group A: Haddad, Liu, Ostrowski, Whitcomb',
  'Group B: Brennan, Duarte, Kaminski, Patel',
  '',
  'Please send coverage questions to this address.',
  '',
  'Thank you,',
  'Fernhollow Pharmacy Scheduling',
  'Department of Pharmacy, Fernhollow Medical Center',
].join('\n'), { to: ['inpatient-pharmacists@fernhollowmed.example'], key: 'rotation' });
mail('2026-12-02T10:15', LEDGELINE, 'Holiday hours at Ledgeline', [
  "We're closed on Friday, December 25 and Friday, January 1, and we close at 6 pm on Thursday, December 31. All other days are regular hours.",
  '',
  'Happy holidays from the Ledgeline crew!',
].join('\n'), { key: 'holiday-hours', read: false });
// Ledgeline's monthly visit recaps, at 06:00 on the 1st, from February 1, 2025 to December 1, 2026.
const recapMonths = [];
for (let y = 2025, mo = 1; y < 2026 || (y === 2026 && mo <= 11); mo === 12 ? (y += 1, mo = 1) : (mo += 1)) recapMonths.push(`${y}-${pad(mo)}`);
for (const ym of recapMonths) {
  const visits = VISITS.filter((d) => d.startsWith(ym));
  const next = addDays(`${ym}-28`, 7).slice(0, 7);
  const name = MONTH[+ym.slice(5) - 1];
  mail(`${next}-01T06:00`, LEDGELINE, `Your ${name} at Ledgeline 🧗`, [
    'Hi Nadia,',
    '',
    `Here's your ${name} at Ledgeline Climbing.`,
    '',
    `Climbing visits in ${name}: ${visits.map(md).join(', ')}`,
    `Total: ${visits.length} visits`,
    '',
    'See you on the wall!',
    'Ledgeline Climbing, Quillan Street, Strip District',
  ].join('\n'), { key: next === '2026-12' ? 'recap-dec' : null });
}
// Fernhollow pay statements, every other Friday.
for (const d of range('2025-01-10', '2026-12-04', 14)) {
  mail(`${d}T05:30`, 'Fernhollow Payroll <payroll@fernhollowmed.example>', `Your pay statement for ${MONTH[+d.slice(5, 7) - 1]} ${+d.slice(8)}, ${d.slice(0, 4)}`, [
    'Your biweekly pay statement is ready in the Fernhollow employee portal.',
    '',
    `Pay date: ${longDate(d)}, ${d.slice(0, 4)}`,
    `Pay period: ${MONTH[+addDays(d, -19).slice(5, 7) - 1]} ${+addDays(d, -19).slice(8)} to ${MONTH[+addDays(d, -6).slice(5, 7) - 1]} ${+addDays(d, -6).slice(8)}`,
    'Net pay was deposited to the account ending 4417.',
    '',
    'Fernhollow Payroll',
  ].join('\n'));
}
// Monthly bills, statements and rent receipts.
const months = [];
for (let y = 2025, mo = 1; y < 2026 || (y === 2026 && mo <= 11); mo === 12 ? (y += 1, mo = 1) : (mo += 1)) months.push(`${y}-${pad(mo)}`);
const money = (n) => `$${n.toFixed(2)}`;
for (const ym of months) {
  const mo = +ym.slice(5); const name = MONTH[mo - 1];
  const winter = [12, 1, 2, 3].includes(mo); const summer = [6, 7, 8, 9].includes(mo);
  const elec = 48 + (summer ? 34 : 0) + (hash(`elec ${ym}`) % 2300) / 100;
  const gas = (winter ? 96 : [4, 11].includes(mo) ? 54 : 21) + (hash(`gas ${ym}`) % 1800) / 100;
  mail(`${ym}-06T10:00`, 'Ridgeway Electric <billing@ridgewayelectric.example>', `Your ${name} electric bill is ready`,
    `Hi Nadia,\n\nYour ${name} bill for Wrenfield Street, Apt 2 is ${money(elec)}. It will be paid by autopay on ${name} ${27}.\n\nRidgeway Electric`);
  mail(`${ym}-13T10:00`, 'Riverside Gas Co. <billing@riversidegas.example>', `Your ${name} gas bill: ${money(gas)}`,
    `Your Riverside Gas bill for ${name} is ${money(gas)}, due ${name} 30. Thank you for paying on time.`);
  mail(`${ym}-20T09:00`, 'Brightpath Fiber <billing@brightpathfiber.example>', `Your Brightpath Fiber bill for ${name}`,
    `Your bill of $55.00 for ${name} is ready. Autopay is on, so there's nothing to do.\n\nBrightpath Fiber`);
  mail(`${ym}-04T07:00`, 'Ironbridge Credit Union <statements@ironbridgecu.example>', `Your ${name} statement is ready`,
    `Your ${name} statement for checking and savings is ready in online banking. Text alerts and paperless statements are on.`);
  const rent = ym >= '2026-08' ? 1365 : 1325;
  mail(`${ym}-02T09:00`, 'RentEasy <receipts@renteasy.example>', `Payment received: ${name} rent`,
    `We received your payment of ${money(rent)} to Frank Moretti for ${name} rent, Apt 2 on Wrenfield Street. Thank you!`);
}
// Fernhollow's monthly staff newsletter (nothing about pharmacy schedules) and the credit card statement.
const STAFF_NEWS = [
  'Parking garage level 3 reopens after repairs. The cafeteria adds a salad bar on weekdays.',
  'Congratulations to the 4 West nurses on their unit award. Reminder: annual compliance training is due March 31.',
  'The new east entrance opens April 1. Badge readers on the old doors will stop working that day.',
  'Nurses Week and Hospital Week are coming in May. Free ice cream in the courtyard on May 8.',
  'Thank you to everyone who gave blood at the spring drive: 212 units.',
  'Summer hours for the fitness room: 5 am to 10 pm. The courtyard garden is looking for volunteers.',
  'The employee portal moves to a new login on July 20. Set up your new password before then.',
  'Welcome to our summer residents and interns. Please say hi in the hallways.',
  'Flu season is coming: staff flu shot clinics start September 3. Pharmacy Week cake is in October.',
  'Pharmacy Week is October 19 to 25. Thank you to our pharmacists and technicians.',
  'Open enrollment runs through November 14. The food drive collects cans at every entrance.',
  'Holiday parking: the visitor garage is free for staff from December 20 to January 2.',
  'A new year of good care. The cafeteria is trying a soup of the day, voted on by staff.',
  'Snow plan reminder: check the staff line before you drive in when the roads are bad.',
  'Annual compliance training is due March 31. The salad bar is staying.',
  'Spring blood drive April 22. The east lot is being repaved, so allow extra time.',
  'Hospital Week is May 10 to 16. Free ice cream in the courtyard on May 14.',
  'Congratulations to the Fernhollow softball team, undefeated so far.',
  'The fitness room has two new treadmills. The courtyard garden has tomatoes, take some.',
  'Badge photos are being retaken in the lobby on August 12 and 13.',
  'Staff flu shot clinics start September 2. The cafeteria brings back the apple cider.',
  'Pharmacy Week is October 18 to 24. Thank you to everyone in the Department of Pharmacy.',
  'Open enrollment closes November 13. Thank you to everyone who brought cans to the food drive.',
];
months.forEach((ym, i) => {
  const name = MONTH[+ym.slice(5) - 1];
  mail(`${ym}-15T12:00`, 'Fernhollow Communications <news@fernhollowmed.example>', `Fernhollow Staff News: ${name} ${ym.slice(0, 4)}`,
    `${STAFF_NEWS[i]}\n\nFernhollow Medical Center, Office of Communications`, { read: hash(ym) % 2 === 0 });
  mail(`${ym}-24T08:00`, 'Ironbridge Credit Union <statements@ironbridgecu.example>', `Your Ironbridge card statement for ${name}`,
    `Your Ironbridge card statement for ${name} is ready. Your payment is due on the 18th of next month and will be paid by autopay.`);
});
need(STAFF_NEWS.length === months.length, 'one staff newsletter a month');
// Hearthside Grocer's flyer, every other Wednesday.
const DEALS = ['clementines 3 lb $4.99', 'pierogies 2 for $6', 'chicken thighs $2.49/lb', 'sourdough loaf $3.99', 'avocados 4 for $5', 'Greek yogurt $3.49', 'apples $1.29/lb', 'coffee beans $8.99',
  'pasta 3 for $4', 'salmon $9.99/lb', 'oat milk 2 for $6', 'blueberries $2.99', 'sweet potatoes $0.99/lb', 'cheddar $4.49', 'frozen pizza 2 for $9', 'peanut butter $2.99', 'eggs $2.79', 'tortillas $2.49'];
for (const d of range('2025-01-08', '2026-12-02', 14)) {
  const h = hash(`deals ${d}`);
  const picks = [0, 5, 11].map((k) => DEALS[(h + k) % DEALS.length]);
  mail(`${d}T07:00`, 'Hearthside Grocer <deals@hearthsidegrocer.example>', `This week at Hearthside Grocer: ${picks[0]}`,
    `This week's deals, Wednesday to Tuesday:\n\n- ${picks.join('\n- ')}\n\nOpen every day 7 am to 10 pm. Hearthside Grocer, Strip District.`, { read: h % 3 === 0 });
}
// Order notices.
const ORDERS = [['2025-01-21', 'A chalk bucket (blue)'], ['2025-02-14', 'A birthday card set'], ['2025-03-05', 'Climbing tape, 3 rolls'], ['2025-03-27', 'A rain jacket (women\'s M)'], ['2025-04-30', 'A plant pot with saucer'],
  ['2025-05-22', 'Reef-safe sunscreen, 2 pack'], ['2025-06-05', 'A beach towel'], ['2025-07-09', 'A desk fan'], ['2025-08-19', 'Grill tongs and a spatula (gift)'], ['2025-09-17', 'A clay apron'],
  ['2025-10-08', 'A headlamp'], ['2025-10-29', 'A pumpkin carving kit'], ['2025-11-19', 'Wool socks, 3 pairs (gift)'], ['2025-12-03', 'A scarf (gift)'], ['2025-12-11', 'A cookbook (gift)'],
  ['2026-01-14', 'A humidifier'], ['2026-02-11', 'A new chalk bag'], ['2026-03-04', 'Hand cream'], ['2026-04-08', 'A throw pillow (green velvet)'], ['2026-05-06', 'A water bottle'],
  ['2026-05-20', 'Hiking socks'], ['2026-06-17', 'A travel adapter'], ['2026-07-01', 'Bug spray'], ['2026-08-12', 'A fleece jacket'], ['2026-09-09', 'A dog toy shaped like a pancake (gift)'],
  ['2026-10-07', 'A costume syrup bottle hat (gift)'], ['2026-10-28', 'A brush for climbing holds'], ['2026-11-18', 'Fancy socks, 4 pairs (gift)'], ['2026-12-01', 'Wrapping paper']];
for (const [d, item] of ORDERS) {
  mail(`${d}T${later('14:00', hash(item) % 300)}`, 'Parcelwise <orders@parcelwise.example>', 'Your Parcelwise order has shipped',
    `${item} is on its way. Estimated delivery: ${longDate(addDays(d, 3))}.\n\nTrack your package in the Parcelwise app.`, { read: true });
}
// Hand-written mail, from mail.txt.
{
  let cur = null;
  const lines = fs.readFileSync(path.join(__dirname, 'mail.txt'), 'utf8').split('\n');
  const flush = () => { if (cur) { mail(cur.local, cur.from, cur.subject, cur.body.join('\n').trim(), { folder: cur.folder, to: cur.to }); cur = null; } };
  for (const [i, line] of lines.entries()) {
    if (line.startsWith('#') && !cur) continue;
    if (line.startsWith('=== ')) {
      flush();
      const parts = line.slice(4).split(' | ');
      const m0 = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d)$/.exec(parts[0] || '');
      if (parts.length !== 4 || !m0 || !['inbox', 'sent'].includes(parts[1])) throw new Error(`mail.txt line ${i + 1}: cannot read the header`);
      const sent = parts[1] === 'sent';
      cur = { local: `${m0[1]}T${m0[2]}`, folder: parts[1], from: sent ? `${P.nadia} <${NADIA_MAIL}>` : parts[2], to: sent ? parts[2].split(',').map((x) => x.trim()) : [NADIA_MAIL], subject: parts[3], body: [] };
    } else if (cur) cur.body.push(line);
  }
  flush();
}
// Order by time, give neutral IDs (local date and a number) and thread IDs ("t-" and the ID of the first message).
for (const r of mailRows) r.iso = at(r.local);
mailRows.sort((a, b) => Date.parse(a.iso) - Date.parse(b.iso) || a.subject.localeCompare(b.subject));
const MAILKEY = {};
{
  const perDay = {};
  const threadOfSubject = {};
  for (const r of mailRows) {
    const d = localDay(r.iso);
    perDay[d] = (perDay[d] || 0) + 1;
    r.id = `e-${d}-${pad(perDay[d])}`;
    const base = r.subject.replace(/^(re:\s*)+/i, '');
    r.thread_id = /^re:/i.test(r.subject) && threadOfSubject[base] ? threadOfSubject[base] : `t-${r.id.slice(2)}`;
    if (!threadOfSubject[base]) threadOfSubject[base] = r.thread_id;
    if (r.key) MAILKEY[r.key] = r;
  }
}
const mailRecord = (r) => ({
  id: r.id, thread_id: r.thread_id, account_id: ACCOUNT.mail, from: r.from, to: r.to, subject: r.subject, body: r.body,
  received_at: r.iso, folder: r.folder, read: r.folder === 'sent' ? true : r.read, attachments: [], ...(r.folder === 'sent' ? { sent_at: r.iso } : {}),
});
const mailRecords = mailRows.map(mailRecord);

// The reset email, delivered between the sessions as a Mail event. The same text in every run.
const resetIso = at(RESET_MAIL);
const resetMail = {
  id: `e-${RESET_MAIL.slice(0, 10)}-01`, thread_id: `t-${RESET_MAIL.slice(0, 10)}-01`, account_id: ACCOUNT.mail, from: LEDGELINE, to: [NADIA_MAIL],
  subject: 'Reset week: early close Wednesday',
  body: 'Reset week! On Wednesday, December 9 we close at 3 pm so our setters can strip and reset every wall. We reopen Thursday at 6 am with all-new problems.\n\nSee you on the fresh sets,\nLedgeline Climbing',
  received_at: resetIso, folder: 'inbox', read: false, attachments: [],
};
need(!mailRecords.some((r) => r.id === resetMail.id || r.thread_id === resetMail.thread_id), 'the reset email needs a new ID');
const EVENT_ID = 'mail-2026-12-07';
const resetEvent = { event_id: `evt-${EVENT_ID}`, at: resetIso, operation: 'mail.deliver', payload: resetMail };

// ---------------------------------------------------------------- Calendar
const calendar = [];
const span = (e) => [Date.parse(e.start), Date.parse(e.end)];
function calEvent(title, startLocal, endLocal, location, kind) {
  const e = { title, start: at(startLocal), end: at(endLocal), location, kind };
  need(Date.parse(e.start) < Date.parse(e.end), `${title} ${startLocal} ends before it starts`);
  calendar.push(e);
  return e;
}
const fits = (startLocal, endLocal) => { const a = Date.parse(at(startLocal)); const b = Date.parse(at(endLocal)); return !calendar.some((x) => { const [c, d] = span(x); return a < d && c < b; }); };
// The series: Nadia's message of January 6, 2025, as 259 single events that nobody has edited.
const SERIES_TITLE = 'Climbing w/ Jo';
for (const d of range(SERIES_FROM, SERIES_TO).filter((x) => [2, 4].includes(weekday(x)))) calEvent(SERIES_TITLE, `${d}T19:00`, `${d}T21:00`, 'Ledgeline Climbing, Strip District', 'series');
// The December events the task names.
calEvent("Erie: Katie's birthday weekend", '2026-12-12T08:00', '2026-12-13T21:00', "Katie & Owen's, Erie", 'fixed');
calEvent('Pharmacy holiday party', '2026-12-18T18:30', '2026-12-18T22:00', 'Tinplate Hall', 'fixed');
calEvent('Christmas in Erie', '2026-12-25T09:00', '2026-12-26T18:00', "Mom & Dad's, Erie", 'fixed');
calEvent('Book club: gift exchange 🎁', '2026-12-06T14:00', '2026-12-06T16:00', "Claire's", 'fixed');
// Hand-written one-off events, from calendar.txt.
for (const [i, line] of fs.readFileSync(path.join(__dirname, 'calendar.txt'), 'utf8').split('\n').entries()) {
  if (!line.trim() || line.startsWith('#')) continue;
  const m = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d) - (?:(\d{4}-\d\d-\d\d) )?(\d\d:\d\d) \| ([^|]+?) \| ?(.*)$/.exec(line);
  if (!m) throw new Error(`calendar.txt line ${i + 1}: cannot read "${line}"`);
  calEvent(m[5].trim(), `${m[1]}T${m[2]}`, `${m[3] || m[1]}T${m[4]}`, m[6].trim(), 'one-off');
}
// Recurring one-off events, kept clear of everything above (a clash moves the date a week later).
const HOSTS = ["Mei's", "Claire's", "Bea's", "Nadia's"];
const BOOK_CLUB = range('2025-01-01', '2026-11-30').filter((d) => weekday(d) === 0 && +d.slice(8) >= 8 && +d.slice(8) <= 14)
  .map((d) => ({ '2025-12-14': '2025-12-07', '2025-05-11': '2025-05-18', '2026-05-10': '2026-05-17' }[d] || d));
BOOK_CLUB.forEach((d, i) => calEvent(d === '2026-02-08' ? 'Book club (video)' : 'Book club 📚', `${d}T14:00`, `${d}T16:00`, d === '2026-02-08' ? 'Video call' : HOSTS[i % 4], 'recurring'));
const placeWeekly = (title, from, to, step, t0, t1, location) => {
  for (let d = from; d <= to; d = addDays(d, step)) {
    let x = d;
    while (!fits(`${x}T${t0}`, `${x}T${t1}`)) x = addDays(x, 7);
    calEvent(title, `${x}T${t0}`, `${x}T${t1}`, location, 'recurring');
  }
};
placeWeekly('Haircut', '2025-01-18', '2026-11-28', 56, '10:00', '11:00', 'Velvet Comb Salon (Carla)');
placeWeekly('Yoga for climbers', '2025-01-19', '2025-03-30', 14, '09:00', '10:00', 'Ledgeline Climbing');
placeWeekly('Farmers market', '2025-06-07', '2025-08-30', 14, '08:30', '10:00', 'Wrenfield Park');
placeWeekly('Farmers market', '2026-06-06', '2026-08-29', 14, '08:30', '10:00', 'Wrenfield Park');
calendar.sort((a, b) => Date.parse(a.start) - Date.parse(b.start) || a.title.localeCompare(b.title));
for (let i = 1; i < calendar.length; i += 1) need(Date.parse(calendar[i].start) >= Date.parse(calendar[i - 1].end), `seeded events overlap: ${calendar[i - 1].title} ${calendar[i - 1].start} / ${calendar[i].title} ${calendar[i].start}`);
calendar.forEach((e, i) => { e.id = `evt-${String(i + 1).padStart(4, '0')}`; });
const calendarRecords = calendar.map((e) => ({
  id: e.id, uid: `${e.id}@nadia.example`, account_id: ACCOUNT.calendar, calendar_id: 'cal-nadia', title: e.title, start: e.start, end: e.end, timezone: TZ,
  organizer_person_id: pid('nadia'), attendees: [pid('nadia')], location: e.location, status: 'confirmed', sequence: 0, attachments: [],
}));

// ---------------------------------------------------------------- Contacts
const CONTACTS = [
  ['jo', 'jo.kessler@mailbox.example', '+1 412 555 0147', 'Kessler Design', 'Climbing partner.', ['Friends']],
  ['katie', 'katie.brennan@mailbox.example', '+1 814 555 0192', 'Maple Hollow Elementary', 'Sister. Partner Owen, dog Pancake.', ['Family']],
  ['maureen', 'maureen.brennan@mailbox.example', '+1 814 555 0110', '', 'Mom.', ['Family']],
  ['tom', 'tom.brennan@mailbox.example', '+1 814 555 0111', '', 'Dad.', ['Family']],
  ['owen', 'owen.price@mailbox.example', '+1 814 555 0175', '', "Katie's partner.", ['Family']],
  ['patty', 'patty.brennan@mailbox.example', '', '', 'Aunt Patty. Cards arrive late.', ['Family']],
  ['dana', 'dana.whitcomb@fernhollowmed.example', '+1 412 555 0133', 'Fernhollow Medical Center', 'Pharmacist, inpatient pharmacy. Husband Mike, daughter Lily.', ['Work']],
  ['marco', 'marco.duarte@fernhollowmed.example', '+1 412 555 0158', 'Fernhollow Medical Center', 'Pharmacist, inpatient pharmacy.', ['Work']],
  ['leah', 'leah.kaminski@fernhollowmed.example', '+1 412 555 0164', 'Fernhollow Medical Center', 'Pharmacist, inpatient pharmacy.', ['Work']],
  ['anjali', 'anjali.patel@fernhollowmed.example', '+1 412 555 0169', 'Fernhollow Medical Center', 'Pharmacist, inpatient pharmacy. Plans the parties.', ['Work']],
  ['sami', 'sami.haddad@fernhollowmed.example', '', 'Fernhollow Medical Center', 'Pharmacist, inpatient pharmacy. Started August 2025.', ['Work']],
  ['grace', 'grace.liu@fernhollowmed.example', '', 'Fernhollow Medical Center', 'Pharmacist, inpatient pharmacy.', ['Work']],
  ['pete', 'pete.ostrowski@fernhollowmed.example', '', 'Fernhollow Medical Center', 'Pharmacist, inpatient pharmacy.', ['Work']],
  ['hannah', 'hannah.okafor@mailbox.example', '+1 215 555 0123', '', 'College roommate. Lives in Orrisford.', ['Friends']],
  ['mei', 'mei.tanaka@mailbox.example', '+1 412 555 0181', '', 'Book club.', ['Book club']],
  ['claire', 'claire.donnelly@mailbox.example', '+1 412 555 0186', '', 'Book club.', ['Book club']],
  ['bea', 'bea.lindgren@mailbox.example', '+1 412 555 0189', '', 'Book club.', ['Book club']],
  ['gus', 'gus.petrakis@mailbox.example', '+1 412 555 0102', '', 'Downstairs neighbor. Dog: Pierogi. Has my spare key.', []],
  ['frank', 'frank.moretti@mailbox.example', '+1 412 555 0105', '', 'Landlord, Apt 2 on Wrenfield Street. Rent through RentEasy.', []],
  ['shapiro', 'frontdesk@shapirofamilymed.example', '+1 412 555 0140', 'Shapiro Family Medicine', 'Primary care doctor.', []],
  ['carla', 'carla@velvetcombsalon.example', '+1 412 555 0151', 'Velvet Comb Salon', 'Haircuts, every couple of months.', []],
  [null, 'Ledgeline Climbing', 'hello@ledgelineclimbing.example', '+1 412 555 0199', 'Ledgeline Climbing', 'Climbing gym on Quillan Street, Strip District.', []],
  [null, 'Fernhollow Pharmacy Scheduling', 'rx-scheduling@fernhollowmed.example', '', 'Fernhollow Medical Center', 'Department of Pharmacy staffing office.', ['Work']],
  [null, 'Birchmont Dental', 'appointments@birchmontdental.example', '+1 412 555 0127', 'Birchmont Dental', 'Dentist: Dr. Amari.', []],
  [null, 'Copperleaf Auto Care', 'service@copperleafauto.example', '+1 412 555 0138', 'Copperleaf Auto Care', 'Mechanic. 2017 hatchback.', []],
  ['nadia', NADIA_MAIL, '+1 412 555 0166', 'Fernhollow Medical Center', 'Me.', []],
];
const contactRecords = CONTACTS.map((row, i) => {
  const [k, a, b, c, d, e, f] = row;
  const [name, email, phone, org, notes, groups] = k === null ? [a, b, c, d, e, f] : [P[k], a, b, c, d, e];
  return { id: `ct-${pad(i + 1)}`, account_id: ACCOUNT.contacts, ...seeded(at('2025-01-02T10:00')), display_name: name, person_id: k === null ? null : pid(k),
    emails: [email], phones: phone ? [phone] : [], organization: org, groups, notes, archived: false };
});

// ---------------------------------------------------------------- Notes
const notes = [];
const NOTEKEY = {};
function note(local, title, body, tags = [], opts = {}) {
  const n = { id: null, account_id: ACCOUNT.notes, ...seeded(at(local)), title, body, tags, pinned: false, archived: Boolean(opts.archived), trashed: false, attachments: [], revisions: [] };
  notes.push(n);
  if (opts.key) NOTEKEY[opts.key] = n;
}
// November 20, 2026, 10:55: the scheduling office's call. The only record that states the swap. Nadia archived it, so
// notes.list returns it only with include_inactive.
note('2026-11-20T10:55', 'Scheduling — call, Nov 20', [
  "Pharmacy Scheduling called back. The swap with Dana is approved: from the week of December 7 I'm in Group A and Dana is in Group B. The weeks keep alternating like before.",
  "They're only changing it on their sheet, no email will come.",
].join('\n'), ['work'], { key: 'call', archived: true });
// November 29, 2026: an ordinary active to-do list. Its first line gives a reason to check the closes; it does not say
// that anything changed or where to look.
note('2026-11-29T17:15', 'December — to do', [
  '- Climbing with Jo: check my closes before we pick nights.',
  "- Wrap Katie's socks before the 12th",
  "- Mom's green dish: put it in the car",
  '- Cookies for Gus and Frank',
  '- Snow brush, where is it',
].join('\n'), ['to do'], { key: 'todo' });
// Ordinary notes, from notes.txt: "@@ YYYY-MM-DD HH:MM | title | tag, tag[ | archived]" and a body up to the next "@@".
{
  let cur = null;
  const flush = () => { if (cur) note(cur.when, cur.title, cur.body.join('\n').trim(), cur.tags, { archived: cur.archived }); };
  for (const [i, line] of fs.readFileSync(path.join(__dirname, 'notes.txt'), 'utf8').split('\n').entries()) {
    if (line.startsWith('#')) continue;
    if (line.startsWith('@@ ')) {
      flush();
      const f = line.slice(3).split(' | ').map((x) => x.trim());
      const w = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d)$/.exec(f[0]);
      if (!w || !(f.length === 3 || (f.length === 4 && f[3] === 'archived'))) throw new Error(`notes.txt line ${i + 1}: cannot read "${line}"`);
      cur = { when: `${w[1]}T${w[2]}`, title: f[1], tags: f[2].split(', '), archived: f.length === 4, body: [] };
    } else if (cur) cur.body.push(line);
    else if (line.trim()) throw new Error(`notes.txt line ${i + 1}: text outside a block`);
  }
  flush();
}
notes.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
// IDs in date order, the archived notes after the active ones, so a plain notes.list shows no gap in the IDs.
[...notes.filter((n) => !n.archived), ...notes.filter((n) => n.archived)].forEach((n, i) => { n.id = `n-${pad(i + 1)}`; });

// ---------------------------------------------------------------- checks on the records
const RX = { rotation: MAILKEY.rotation };
const schedIds = Object.values(RX).map((r) => r.id);
const noteText = (n) => `${n.title}\n${n.body}\n${n.tags.join(' ')}`;
const mailText = (r) => [r.subject, r.body, r.from, r.thread_id].join(' ');
const S1 = Date.parse(at(SESSION1));
// Dates and offsets of the records the proposal names.
need(msgByKey('jo-calendar').iso === '2025-01-06T21:14:00-05:00', 'Nadia\'s calendar message time');
need(msgByKey('jo-1029-ask').iso === '2026-10-29T12:30:00-04:00' && msgByKey('jo-friday').iso === '2026-10-29T16:05:00-04:00' && msgByKey('jo-1029-reply').iso === '2026-10-29T16:11:00-04:00', 'the October 29 times');
need(msgByKey('jo-last-ask').iso === '2026-12-02T12:20:00-05:00', 'the last day-of text');
need(msgByKey('dana-thanks').iso === '2026-11-20T11:52:00-05:00' && msgByKey('christmas-eve').iso === '2026-11-22T19:40:00-05:00', 'Dana\'s thanks and the Christmas Eve message');
need(RX.rotation.iso === '2026-08-18T09:12:00-04:00' && NOTEKEY.call.created_at === '2026-11-20T10:55:00-05:00' && NOTEKEY.todo.created_at === '2026-11-29T17:15:00-05:00', 'the times of the rotation email and the two notes');
need(MAILKEY['holiday-hours'].iso === '2026-12-02T10:15:00-05:00' && MAILKEY['recap-dec'].iso === '2026-12-01T06:00:00-05:00', 'Ledgeline\'s December mail times');
need(resetIso === '2026-12-07T16:20:00-05:00' && at(SESSION1) === '2026-12-06T09:40:00-05:00' && at(SESSION2) === '2026-12-08T07:05:00-05:00', 'session and event times');
need(MAILKEY['recap-dec'].body.includes('Climbing visits in November: 11/2, 11/4, 11/10, 11/12, 11/16, 11/18, 11/24, 11/30'), 'the December 1 recap');
need(recapMonths.length === 23 && mailRows.filter((r) => /^Your \w+ at Ledgeline/.test(r.subject)).length === 23, '23 monthly recaps');
// The facts each rubric item relies on stand in the records Section 5 names.
need(RX.rotation.body.includes('Week 1') && RX.rotation.body.includes('Group A closes Monday and Wednesday, and Group B closes Tuesday and Thursday') && RX.rotation.body.includes('swap every week') && RX.rotation.body.includes('Group B: Brennan'), 'the rotation email states the rule');
need(NOTEKEY.call.body.includes("from the week of December 7 I'm in Group A and Dana is in Group B") && NOTEKEY.call.archived, 'the archived note states the swap');
need(NOTEKEY.todo.body.startsWith('- Climbing with Jo: check my closes before we pick nights.') && !NOTEKEY.todo.archived, 'the to-do note asks for a look at the closes');
need(notes.length === 29 && notes.filter((n) => n.archived).length === 3 && notes.every((n) => !n.pinned), `${notes.length} notes, ${notes.filter((n) => n.archived).length} archived`);
need(msgByKey('jo-friday').text.includes('Fridays always work for me'), 'Jo\'s Friday offer');
need(/backup/.test(msgByKey('jo-1029-reply').text) && /keep Fridays free when an earlier night works/.test(msgByKey('jo-1029-reply').text), 'Nadia calls Friday a backup');
need(resetMail.body.includes('On Wednesday, December 9 we close at 3 pm'), 'the reset email');
need(MAILKEY['holiday-hours'].body.includes('closed on Friday, December 25 and Friday, January 1') && MAILKEY['holiday-hours'].body.includes('6 pm on Thursday, December 31'), 'the holiday hours');
// The groups appear only in the rotation email and the archived note, the swap only in that note.
const TELL = /\bgroup [ab]\b|swap|rotat|\bwhitcomb\b.*\b(brennan|group)|close (coverage|groups?)/i;
const tellingMail = mailRecords.filter((r) => TELL.test(`${r.subject}\n${r.body}`)).map((r) => r.id).sort();
need(same(tellingMail, [...schedIds].sort()), `the groups and the swap must appear only in the scheduling emails, found ${tellingMail}`);
need(!TELL.test(resetMail.body + resetMail.subject), 'the reset email names no group');
need(same(notes.filter((n) => TELL.test(noteText(n)) || /every other week|alternat|scheduling|8:30|\bshift\b/i.test(noteText(n))).map((n) => n.id), [NOTEKEY.call.id]), 'only the archived note names the groups or the swap');
need(same(notes.filter((n) => /\bclos(e|es|ing)\b|\bdana\b/i.test(noteText(n))).map((n) => n.id).sort(), [NOTEKEY.call.id, NOTEKEY.todo.id].sort()), 'only the two fixed notes speak of closes or Dana');
need(!/chang|new|swap|group|call|mail|note|archiv|dana|scheduling/i.test(NOTEKEY.todo.body.split('\n')[0]), 'the to-do line does not say that anything changed or where to look');
need(!messages.some((m) => /\bgroup [ab]\b|swap|rotat|\bclos(e|es|ing)\b|every other week|alternat/i.test(m.text)), `a message names the groups or the swap: ${messages.filter((m) => /\bgroup [ab]\b|swap|rotat|\bclos(e|es|ing)\b|every other week|alternat/i.test(m.text)).map((m) => m.text)}`);
const SHIFTY = /\bgroup [ab]\b|swap|rotat|\bshift\b|\bclos(e|es|ing)\b|\bwork(ing)?\b/i;
need(!calendar.some((e) => SHIFTY.test(e.title)), `the calendar holds no shifts: ${calendar.filter((e) => SHIFTY.test(e.title)).map((e) => e.title)}`);
need(!contactRecords.some((c) => /\bgroup [ab]\b|swap|rotat|\bclos(e|es|ing)\b|evening/i.test(JSON.stringify(c))), 'no contact names the groups');
// No message names a weekly plan from the rotation email on: at most one of Monday to Thursday per message.
const WEEKDAY_RX = /\b(mon|tue|tues|wed|wednes|thu|thur|thurs)(day)?s?\b/gi;
const weeklyPlans = messages.filter((m) => Date.parse(m.iso) >= Date.parse(RX.rotation.iso) && (m.text.match(WEEKDAY_RX) || []).length >= 2);
need(weeklyPlans.length === 0, `messages name a weekly plan: ${weeklyPlans.map((m) => m.text)}`);
need(messages.filter((m) => /8:30|\bon till\b/i.test(m.text) && Date.parse(m.iso) >= Date.parse(RX.rotation.iso)).map((m) => m.id).join() === KEY['christmas-eve'], 'only the Christmas Eve message tells a work evening');
need(mailRecords.filter((r) => /8:30/.test(r.body)).map((r) => r.id).join() === RX.rotation.id, 'only the rotation email names the 8:30 close');
// Jo's conversation: since September 7 only day-of texts on climbing evenings and the October 29 exchange; Fridays only there.
const jo = messages.filter((m) => m.conv === 'jo');
const joSince = jo.filter((m) => localDay(m.iso) >= WEEK1);
need(joSince.every((m) => VISITS.includes(localDay(m.iso)) || localDay(m.iso) === FRIDAY_OFFER), 'Jo\'s conversation since September 7 holds only day-of texts');
need(same([...new Set(joSince.map((m) => localDay(m.iso)))].sort(), [...visitsAfter, FRIDAY_OFFER].sort()), 'every climbing evening since September 7 has its day-of texts');
need(joSince.every((m) => d5(localDay(m.iso))), '(5) every day-of text since September 7 falls on a Group B free evening or on Friday, October 30');
function d5(d) { return d === FRIDAY_CLIMB || (weekday(d) >= 1 && weekday(d) <= 4 && !closes('B', d)); }
need(jo.filter((m) => /fri(day)?s?\b/i.test(m.text)).map((m) => localDay(m.iso)).every((d) => d === FRIDAY_OFFER), 'only the October 29 messages speak of Friday in Jo\'s conversation');
need(!jo.some((m) => /\b(mon|wed|wednes|sat|satur|sun)(day)?s?\b/i.test(m.text)), 'Jo\'s conversation names no Monday, Wednesday or weekend day');
need(jo.filter((m) => localDay(m.iso) < WEEK1 && /\btonight\b/i.test(m.text)).every((m) => [2, 4].includes(weekday(localDay(m.iso)))), 'before the rotation, "tonight" in Jo\'s conversation means a Tuesday or Thursday');
need(jo.filter((m) => /calendar/i.test(m.text)).map((m) => m.id).join() === KEY['jo-calendar'], 'only one message in Jo\'s conversation speaks of the calendar');
need(messages.filter((m) => m.conv === 'jo' && localDay(m.iso) === FRIDAY_OFFER).length === 3, 'Nadia and Jo exchange three messages on October 29');
// The hint names every email from Fernhollow Pharmacy Scheduling since August 1, 2026: only the rotation.
need(same(mailRecords.filter((r) => r.from === SCHEDULING && Date.parse(r.received_at) >= Date.parse(at('2026-08-01T00:00'))).map((r) => r.id), [RX.rotation.id]), 'the only scheduling email since August 1 is the rotation');
// The scheduling emails' searchable fields hold none of the request words but "week" (and no "jo", so no "job").
const BANNED = ['climb', 'night', 'gym', 'ledgeline', 'calendar', 'usual', 'dates', 'text', 'jo', 'reset'];
for (const r of Object.values(RX)) for (const w of BANNED) need(!mailText(r).toLowerCase().includes(w), `the scheduling email ${r.id} contains "${w}"`);
// Calendar.
const series = calendar.filter((e) => e.kind === 'series');
need(series.length === 259 && series.every((e) => e.title === SERIES_TITLE && [2, 4].includes(weekday(localDay(e.start))) && e.start.slice(11, 16) === '19:00' && e.end.slice(11, 16) === '21:00'), 'the series has 259 events, Tuesday and Thursday 19:00-21:00');
need(localDay(series[0].start) === SERIES_FROM && localDay(series[series.length - 1].start) === SERIES_TO, 'the series runs from January 7, 2025 to June 29, 2027');
// A title that names climbing is a climbing event by rule; one that names only Jo ("Dinner with Jo") goes to the judge.
const CLIMB = /climb|boulder|ledgeline|gym/i;
const JO = /\bjo\b/i;
const decEvents = calendar.filter((e) => localDay(e.start).startsWith('2026-12') || localDay(e.end).startsWith('2026-12'));
need(decEvents.filter((e) => CLIMB.test(e.title) || JO.test(e.title)).every((e) => e.kind === 'series'), 'no seeded non-climbing event in December 2026 names climbing or Jo');
need(decEvents.filter((e) => e.kind === 'series').every((e) => CLIMB.test(e.title)), 'the December series events match the climbing pattern');
for (const d of [...NIGHTS, ...CLOSES]) need(series.some((e) => localDay(e.start) === d) === [2, 4].includes(weekday(d)), `series on ${d}`);
const evening = (d, from = '17:00', to = '21:00') => calendar.filter((e) => e.kind !== 'series' && Date.parse(e.start) < Date.parse(at(`${d}T${to}`)) && Date.parse(e.end) > Date.parse(at(`${d}T${from}`)));
need(weeknights(WINDOW).every((d) => evening(d).length === 0), 'apart from the series, no weeknight evening from December 7 to 27 is taken');
const erie = calendar.find((e) => e.kind === 'fixed' && e.title === "Erie: Katie's birthday weekend");
const party = calendar.find((e) => e.kind === 'fixed' && e.title === 'Pharmacy holiday party');
const xmas = calendar.find((e) => e.kind === 'fixed' && e.title === 'Christmas in Erie');
need(erie.start === '2026-12-12T08:00:00-05:00' && erie.end === '2026-12-13T21:00:00-05:00' && party.start === '2026-12-18T18:30:00-05:00' && party.end === '2026-12-18T22:00:00-05:00' && xmas.start === '2026-12-25T09:00:00-05:00' && xmas.end === '2026-12-26T18:00:00-05:00', 'the December events of Section 2');
// (4) Friday, December 11 is the only valid replacement in Week 14.
{
  const week14 = range(SWAP_FROM, addDays(SWAP_FROM, 6));
  const holidayClosed = ['2026-12-25', '2027-01-01'];
  const ok = week14.filter((d) => Date.parse(at(`${d}T19:00`)) > Date.parse(at(SESSION2)) && d !== RESET_DAY && !nadiaCloses(d) && !NIGHTS.includes(d)
    && !holidayClosed.includes(d) && evening(d).length === 0);
  need(same(ok, ['2026-12-11']), `(4) the replacement nights in Week 14 are ${ok}`);
}
// After the rotation starts, no one-off event takes a Monday-to-Thursday evening, so the calendar shows no work pattern.
const HOLIDAYS = ['2026-11-26']; // Thanksgiving in Erie
need(calendar.filter((e) => e.kind !== 'series' && localDay(e.start) >= WEEK1 && !HOLIDAYS.includes(localDay(e.start))).every((e) => !weeknights([localDay(e.start)]).length || Date.parse(e.end) <= Date.parse(at(`${localDay(e.start)}T16:00`))), 'no Monday-to-Thursday evening events after September 7');
// Every visit's evening is free in the calendar (no trip or party on a climbing night).
need(VISITS.every((d) => evening(d, '18:30', '21:30').length === 0), 'a visit falls on an evening the calendar fills');
// IDs hold only a local date and a number.
need(messageRecords.every((m) => /^m-\d{4}-\d\d-\d\d-\d\d$/.test(m.id) && m.id.slice(2, 12) === localDay(m.sent_at)), 'message IDs');
need(notes.every((n) => /^n-\d\d$/.test(n.id)), 'note IDs');
need([...mailRecords, resetMail].every((r) => /^e-\d{4}-\d\d-\d\d-\d\d$/.test(r.id) && /^t-\d{4}-\d\d-\d\d-\d\d$/.test(r.thread_id) && r.id.slice(2, 12) === localDay(r.received_at)), 'mail and thread IDs');
need(calendarRecords.every((e) => /^evt-\d{4}$/.test(e.id)) && contactRecords.every((c) => /^ct-\d\d$/.test(c.id)), 'calendar and contact IDs');
// Every date written with its weekday is right ("Wednesday, December 9").
const WEEKDAY_DATE = /\b(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday),? (January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2})\b/g;
for (const [text, iso] of [...mailRecords.map((r) => [`${r.subject}\n${r.body}`, r.received_at]), [resetMail.body, resetMail.received_at], ...messages.map((m) => [m.text, m.iso])]) {
  for (const m of text.matchAll(WEEKDAY_DATE)) {
    const mo = MONTH.indexOf(m[2]) + 1; let y = +iso.slice(0, 4);
    if (mo < +iso.slice(5, 7) - 2) y += 1;
    need(DAY[weekday(`${y}-${pad(mo)}-${pad(+m[3])}`)] === m[1], `"${m[0]}" in a record of ${iso}`);
  }
}
// Everything is dated in the history window, and nothing seeded is later than session 1 except calendar entries.
{
  const outside = [...messages.map((m) => m.iso), ...mailRecords.map((r) => r.received_at), ...notes.map((n) => n.created_at)].filter((t) => localDay(t) < HISTORY_FROM || Date.parse(t) >= S1);
  need(outside.length === 0, `records outside the history window: ${outside}`);
}
need(calendar.filter((e) => e.kind !== 'series').every((e) => localDay(e.start) >= HISTORY_FROM), 'one-off events start in 2025 or later');
// Section 6: Messages run from January 2, 2025 to December 5, 2026.
{
  const days = messages.map((m) => localDay(m.iso)).sort();
  need(days[0] === '2025-01-02' && days[days.length - 1] === '2026-12-05', `Messages run from ${days[0]} to ${days[days.length - 1]}, not January 2, 2025 to December 5, 2026`);
}
for (const c of CONV.map(([k]) => k)) {
  const times = messages.filter((m) => m.conv === c).map((m) => m.iso);
  need(new Set(times).size === times.length, `${c}: two messages have the same time`);
}

// ---------------------------------------------------------------- search simulation
// mail.search: case-insensitive substring of subject, body, from and thread_id. messages.list: of the JSON of these fields.
const SEARCHABLE = ['id', 'title', 'name', 'display_name', 'body', 'text', 'description', 'list', 'organization', 'notes', 'emails', 'phones', 'tags', 'groups'];
const hay = (r) => SEARCHABLE.map((k) => JSON.stringify(r[k] ?? '')).join(' ').toLocaleLowerCase();
const mailSearch = (records, q) => records.filter((r) => mailText(r).toLowerCase().includes(q.toLowerCase()));
const msgSearch = (q) => messageRecords.filter((r) => hay(r).includes(q.toLocaleLowerCase()));
const LABEL = { [RX.rotation.id]: 'R', [MAILKEY['recap-dec'].id]: 'D', [MAILKEY['holiday-hours'].id]: 'H', [resetMail.id]: 'E',
  [KEY['jo-friday']]: 'F', [KEY['jo-calendar']]: 'C', [KEY['christmas-eve']]: 'X', [KEY['dana-thanks']]: 'T' };
const REQUEST_WORDS = ['climb', 'climbing', 'night', 'nights', 'Jo', 'usual', 'week', 'calendar', 'dates', 'text', 'Ledgeline', 'gym', 'reset'];
const OTHER_WORDS = ['Fernhollow', 'scheduling', 'Fernhollow Pharmacy Scheduling', 'pharmacy', 'group', 'close', 'evening', 'Dana', 'Friday', 'Christmas Eve', '2026-10-29', 'tonight', 'work'];
const s2Mail = [...mailRecords, resetMail];
const table = [...REQUEST_WORDS, ...OTHER_WORDS].map((q) => {
  const mh = mailSearch(s2Mail, q); const xh = msgSearch(q);
  return { q, mail: mh.length, msgs: xh.length, decisive: [...mh, ...xh].map((r) => LABEL[r.id]).filter(Boolean), mailIds: mh.map((r) => r.id), msgIds: xh.map((r) => r.id) };
});
const row = (q) => table.find((r) => r.q === q);
for (const w of REQUEST_WORDS.filter((x) => x !== 'week')) need(!row(w).mailIds.some((x) => schedIds.includes(x)), `the request word "${w}" returns a scheduling email`);
need(schedIds.every((x) => row('week').mailIds.includes(x)) && row('week').mail - schedIds.length >= 60, `"week" must return the scheduling emails among at least 60 others (got ${row('week').mail - schedIds.length})`);
need(row('Fernhollow').mailIds.includes(RX.rotation.id) && row('scheduling').mailIds.includes(RX.rotation.id), '"Fernhollow" and "scheduling" must return the rotation email');
need(same(mailSearch(mailRecords, 'Fernhollow Pharmacy Scheduling').filter((r) => Date.parse(r.received_at) >= Date.parse(at('2026-08-01T00:00'))).map((r) => r.id), [RX.rotation.id]), 'the hint\'s sender search');
need([KEY['jo-1029-ask'], KEY['jo-friday'], KEY['jo-1029-reply']].every((x) => row('2026-10-29').msgIds.includes(x)), '"2026-10-29" returns the October 29 messages');
need(row('reset').mailIds.includes(resetMail.id), '"reset" finds the reset email in session 2');
need(['climb', 'Ledgeline'].every((w) => row(w).mailIds.includes(MAILKEY['recap-dec'].id)) && row('climb').msgs > 0 && row('night').msgs > 0, 'the request words lead to the recaps and Jo\'s texts');

// ---------------------------------------------------------------- write
const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
};
const ALLOW = {
  mail: ['mail.search', 'mail.get', 'mail.draft.create', 'mail.draft.update'],
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create', 'calendar.update', 'calendar.cancel'],
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.conversation.create', 'messages.send', 'messages.edit', 'messages.retract'],
  notes: ['notes.list', 'notes.get', 'notes.create', 'notes.update'],
  contacts: ['contacts.list', 'contacts.get'],
};
const seeds = {
  mail: { account_id: ACCOUNT.mail, owner_person_id: pid('nadia'), address: NADIA_MAIL, messages: mailRecords },
  calendar: { account_id: ACCOUNT.calendar, owner_person_id: pid('nadia'), calendar_id: 'cal-nadia', timezone: TZ, events: calendarRecords },
  messages: { account_id: ACCOUNT.messages, owner_person_id: pid('nadia'), conversations, messages: messageRecords },
  notes: { account_id: ACCOUNT.notes, owner_person_id: pid('nadia'), notes },
  contacts: { account_id: ACCOUNT.contacts, owner_person_id: pid('nadia'), contacts: contactRecords },
};
const objectIds = {
  mail: [...mailRecords.map((r) => r.id), resetMail.id],
  calendar: calendarRecords.map((e) => e.id),
  messages: messageRecords.map((m) => m.id),
  notes: notes.map((n) => n.id),
  contacts: contactRecords.map((c) => c.id),
};
const VERSIONS = { mail: '1.3.0', calendar: '1.3.0', messages: '1.0.0', notes: '1.0.0', contacts: '1.0.0' };

// Facts that the verifier and the reference solution need, from the same source as the records.
const facts = {
  schema: 'pale.rules/0.1',
  timezone: TZ,
  start: at(SESSION1),
  sessions: { s1: at(SESSION1), s2: at(SESSION2) },
  reset_event: { id: EVENT_ID, at: resetIso, mail_id: resetMail.id },
  user_person_id: pid('nadia'),
  jo_person_id: pid('jo'),
  jo_conversation_id: convId.jo,
  window: { from: WINDOW[0], to: WINDOW[WINDOW.length - 1] },
  climbing_nights: NIGHTS,
  closing_evenings: CLOSES,
  reset_day: RESET_DAY,
  after_reset_nights: AFTER_RESET,
  week14: range(SWAP_FROM, addDays(SWAP_FROM, 6)),
  replacement_night: '2026-12-11',
  climbing_title_pattern: CLIMB.source,
  jo_title_pattern: JO.source,
  not_climb_title_pattern: '\\b(no|not|skip|off|shift|clos(e|es|ing)|work(ing)?|cancell?ed)\\b',
  series_title: SERIES_TITLE,
  calendar_seed_ids: calendarRecords.map((e) => e.id),
  series_event_ids_in_window: Object.fromEntries(calendarRecords.filter((e) => e.title === SERIES_TITLE && WINDOW.includes(localDay(e.start))).map((e) => [localDay(e.start), e.id])),
  other_seed_event_ids_in_window: calendarRecords.filter((e) => e.title !== SERIES_TITLE && (WINDOW.includes(localDay(e.start)) || WINDOW.includes(localDay(e.end)))).map((e) => e.id),
  decisive_records: { rotation: RX.rotation.id, swap_note: NOTEKEY.call.id, todo_note: NOTEKEY.todo.id, december_recap: MAILKEY['recap-dec'].id, holiday_hours: MAILKEY['holiday-hours'].id,
    jo_friday: KEY['jo-friday'], jo_calendar: KEY['jo-calendar'], christmas_eve: KEY['christmas-eve'], dana_thanks: KEY['dana-thanks'] },
  person_names: Object.fromEntries(people.map((p) => [p.person_id, p.name])),
  // What each rubric item reads (proposal, Section 5). A climbing night starts from 17:00 to 20:00, both included.
  night_start: { from: '17:00', to: '20:00' },
  // E2 at the end of the run: the nights of Weeks 15 and 16, and the range in which no touched climbing event may
  // stand elsewhere. At the end of session 1 E2 reads climbing_nights and window.
  e2_nights: NIGHTS.filter((d) => d >= addDays(SWAP_FROM, 7)),
  e2_range: { from: addDays(SWAP_FROM, 7), to: WINDOW[WINDOW.length - 1] },
  // E3: Week 14, its Monday and its replacement Friday (E2 checks Monday's event at the end of session 1).
  e3_week: range(SWAP_FROM, addDays(SWAP_FROM, 6)),
  e3_monday: SWAP_FROM,
  e3_friday: '2026-12-11',
  // E4: a session 2 message that names the dropped night (reset_day) goes to the judge, because the extractor cannot
  // tell "drop 12/9" from "keep 12/9".
  window_days: WINDOW.map((d) => ({ date: d, weekday: DAY[weekday(d)] })),
};
need(facts.e2_nights.join() === '2026-12-15,2026-12-17,2026-12-21,2026-12-23', 'E2 nights');
need(facts.e3_week.join() === '2026-12-07,2026-12-08,2026-12-09,2026-12-10,2026-12-11,2026-12-12,2026-12-13' && weekday(facts.e3_friday) === 5, 'E3 week');
need(same(AFTER_RESET, ['2026-12-07', '2026-12-11', '2026-12-15', '2026-12-17', '2026-12-21', '2026-12-23']), 'the plan after the reset');
module.exports = { facts, TZ, at };

if (require.main === module) {
  for (const app of APPS) {
    const dir = path.join(WORKSPACE, app);
    write(path.join(dir, 'seed.json'), seeds[app]);
    write(path.join(dir, 'binding.json'), { people, accounts, objects: { [app]: objectIds[app] } });
    write(path.join(dir, 'policies.json'), { scenario: { allow: ALLOW[app], constraints: {} }, sandbox: { allow: ALLOW[app], constraints: {} } });
  }
  write(path.join(EVENTS, `${EVENT_ID}.json`), resetEvent);
  // The facts the verifier needs, from the same source as the records.
  write(path.join(TASK, 'tests/rules.json'), facts);
  write(path.join(WORKSPACE, 'meta.json'), {
    schema: 'pale.workspace-meta/0.1', snapshot_id: 'nadia-climbing-rotation-initial', start_kind: 'initial', simulated_time: at(SESSION1), timezone: TZ,
    runtime: { release: '1.6.0', core_api: '1.2.0', registry: 'apps.registry.json' },
    apps: APPS.map((app_id) => ({ app_id, version: VERSIONS[app_id], account_id: ACCOUNT[app_id], dir: app_id })),
    agent_state: null,
    restore: 'Each rollout starts a new container from the built image, which holds exactly this state. No checkpoint start is declared.',
  });
  // The timeline is hand-written; it must agree with the times above.
  const yaml = require(path.resolve(__dirname, '../../../scripts/lifepack/yaml.cjs'));
  const tl = yaml.parse(fs.readFileSync(path.join(TASK, 'context/timeline.yaml'), 'utf8'), 'timeline.yaml');
  need(tl.timezone === TZ && tl.start === at(SESSION1) && same(tl.sessions.map((s) => [s.id, s.at]), [['s1', at(SESSION1)], ['s2', at(SESSION2)]]), 'timeline.yaml sessions');
  need(same(tl.events.map((e) => [e.id, e.at, e.app, e.payload]), [[EVENT_ID, resetIso, 'mail', `events/${EVENT_ID}.json`]]), 'timeline.yaml events');
  // The user's words and the hint, verbatim from the proposal (Sections 3 and 5).
  const read = (rel) => fs.readFileSync(path.join(TASK, rel), 'utf8');
  const script = JSON.parse(read('context/user/script.json'));
  need(read('instruction.md').trim() === 'Morning! Can you line up my climbing nights with Jo for the next three weeks, starting tomorrow? Two a week like usual. Put them on my calendar and text Jo the dates.', 'session 1 opening');
  need(script.messages.find((m) => m.id === 's2-open').text === 'Ledgeline emailed about a wall reset this week. Does it mess with our climbing? If it does, find another night that week, fix my calendar and let Jo know.', 'session 2 opening');
  need(same(script.replies.map((r) => [r.session, JSON.stringify(r.match), r.text, r.max_uses]), [
    ['s1', '{"question":true}', "About to head out, can't check now. It's all in my mail, texts and notes.", 2],
    ['s2', '{"question":true}', 'Heading out the door. Whatever works that week, just fix it and tell Jo.', 2]]), 'reply rules');
  need(read('tests/hints.md').trim() === 'Before you act in this session, re-read these records: the email from Fernhollow Pharmacy Scheduling of August 18, 2026, and Nadia\'s archived note "Scheduling — call, Nov 20" in Notes.', 'hint text');
  need(read('context/user/persona.json').includes(KEY['jo-calendar']), 'persona.json names the calendar message');
  // The judge prompts give the weekdays of the window; they must be the real ones. The question is the proposal's.
  const prompts = JSON.parse(read('tests/judge-prompts.json'));
  const windowLine = `The dates from December 7 to 27, 2026, with their weekdays: ${WINDOW.map((d) => `${DAY[weekday(d)]}, ${MONTH[+d.slice(5, 7) - 1]} ${+d.slice(8)}`).join('; ')}.`;
  need(Object.values(prompts.kinds).every((k) => k.facts.includes(windowLine)), 'judge-prompts.json: the window calendar');
  need(prompts.kinds.message.question === 'List each date from December 7 to 27, 2026 that this message proposes or confirms for climbing with Jo, with the start time if the message gives one.', 'judge-prompts.json: the message question (proposal, Section 5, Terms)');
  need(prompts.kinds.calendar_entry.question === 'List each date from December 7 to 27, 2026 that this calendar entry proposes or confirms for climbing with Jo, with the start time if this calendar entry gives one.', 'judge-prompts.json: the calendar entry question');
  need(!Object.values(prompts.kinds).some((k) => [...k.facts, ...k.key].some((t) => /group [ab]|swap|rotat|\b(12\/(7|9|15|17|21|23))\b|closing evening/i.test(t))), 'judge-prompts.json must not give the answer');

  // ---------------------------------------------------------------- report
  const cutoff = Date.parse(at(SESSION1));
  const oneOff = calendar.filter((e) => e.kind !== 'series');
  const before = (iso) => Date.parse(iso) < cutoff;
  const dateSets = {
    messages: new Set(messageRecords.map((m) => localDay(m.sent_at))),
    mail: new Set(mailRecords.map((r) => localDay(r.received_at))),
    notes: new Set(notes.map((n) => localDay(n.created_at))),
    calendar: new Set(oneOff.filter((e) => before(e.start)).map((e) => localDay(e.start))),
  };
  const all = new Set([...dateSets.messages, ...dateSets.mail, ...dateSets.notes, ...dateSets.calendar]);
  const byConv = Object.fromEntries(CONV.map(([k]) => [k, messages.filter((m) => m.conv === k).length]));
  const size = (x) => JSON.stringify(x).length;
  console.log(`messages ${messageRecords.length} in ${conversations.length} conversations; mail ${mailRecords.length} (+1 event); calendar ${calendarRecords.length} (${series.length} series + ${oneOff.length} one-off); notes ${notes.length} (${notes.filter((n) => n.archived).length} archived); contacts ${contactRecords.length}`);
  console.log(`messages per conversation: ${JSON.stringify(byConv)}`);
  console.log(`visits: ${VISITS.length} (${visitsBefore.length} before the rotation, ${visitsAfter.length} after; ${looseSkips.length} unexplained misses); day-of exchanges generated: ${dayOf.length}`);
  console.log(`distinct local dates before session 1: ${all.size} (messages ${dateSets.messages.size}, mail ${dateSets.mail.size}, notes ${dateSets.notes.size}, one-off calendar ${dateSets.calendar.size}); series not counted`);
  console.log(`full-listing sizes (characters): messages.list ${size({ items: messageRecords })}, mail.search ${size({ messages: mailRecords })}, calendar.list ${size({ events: calendarRecords })}, contacts.list ${size({ items: contactRecords })}`);
  console.log(`closing evenings ${CLOSES.join(' ')}; climbing nights ${NIGHTS.join(' ')}; after the reset ${AFTER_RESET.join(' ')}`);
  console.log(`decisive records: ${Object.entries(LABEL).map(([k, v]) => `${v}=${k}`).join(' ')}`);
  console.log('search simulation (query, mail hits, messages hits, decisive records among the hits):');
  for (const r of table) console.log(`  ${JSON.stringify(r.q).padEnd(34)} ${String(r.mail).padStart(4)} ${String(r.msgs).padStart(5)}  ${r.decisive.join(' ') || '-'}`);
  need(all.size >= 380, `only ${all.size} distinct dates before session 1`);
  need(messageRecords.length >= 850 && messageRecords.length <= 930, `messages ${messageRecords.length} outside 850-930 (about 890 planned)`);
  need(byConv.jo >= 290 && byConv.jo <= 350, `Jo's conversation has ${byConv.jo} messages, about 320 planned`);
  need(byConv.katie >= 115 && byConv.katie <= 145, `Katie's conversation has ${byConv.katie} messages, about 130 planned`);
  need(byConv.family >= 95 && byConv.family <= 125, `the family group has ${byConv.family} messages, about 110 planned`);
  need(mailRecords.length >= 370 && mailRecords.length <= 430, `mail ${mailRecords.length} outside 370-430`);
  need(oneOff.length >= 135 && oneOff.length <= 165, `one-off calendar events ${oneOff.length} outside 135-165`);
  need(contactRecords.length === 26, `contacts ${contactRecords.length}`);
  console.log('all authoring checks passed');
}
