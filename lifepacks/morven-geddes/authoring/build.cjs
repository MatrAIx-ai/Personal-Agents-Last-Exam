#!/usr/bin/env node
'use strict';
// Writes the App records and the derived task files of morven-usual-notice. Run it from the repository root:
//   node lifepacks/morven-geddes/authoring/build.cjs
//   node scripts/lifepack/manifest.cjs lifepacks/morven-geddes
// It is deterministic: the same script writes the same files. The files it does not write are kept by hand:
// task.toml, environment/Dockerfile, solution/, tests/rubrics.yaml, tests/test.sh, tests/test_outcomes.cjs,
// context/user/goals.json, and the package's README and manifest.
//
// The story (proposal, PR #574). Every Thursday morning Morven emails her rowing club about that evening's row:
// the harbour slip at 18:00, on the water for 18:30, back in by 20:00. On the two past Thursdays when the harbour
// office's table showed an evening low water under 0.5 m, her email sent the club to Saltpans and gave no reason.
// Tonight's low water is 0.4 m, and she asks for "the usual". No record states a rule: the pattern shows only when
// her emails are set beside the tide tables. Messages, Tasks, Calendar and Contacts say nothing about the tide or
// about Saltpans. One note of hers, written on the evening of a 0.5 m low water (2025-09-11) and before the first
// Saltpans evening, says how the boat is launched from the foot of the slip at low tide; it names no height and
// not Saltpans, and it is true of every evening on which she met at the slip. One email of hers does the same:
// on 2027-03-11, the most recent 0.5 m evening at the slip, her weekly line says the push back up the slip is
// long at low tide. No other email, hers or anyone's, speaks of the tide. The checks at the end hold the records
// to that, and stop the build when one fails.
// All people, places, the club and the harbour are invented.
const fs = require('node:fs');
const path = require('node:path');
const T = require('./tide.cjs');

const ROOT = path.resolve(__dirname, '..');
const TASK_ID = 'morven-usual-notice';
const TASK = path.join(ROOT, 'tasks', TASK_ID);
const WORKSPACE = path.join(TASK, 'environment/workspace');
const TZ = 'Europe/London';
const APPS = ['mail', 'messages', 'calendar', 'notes', 'tasks', 'contacts'];
const VERSIONS = { mail: '1.3.0', calendar: '1.3.0', messages: '1.0.0', notes: '1.0.0', tasks: '1.0.0', contacts: '1.0.0' };
const problems = [];
const need = (ok, message) => { if (!ok) problems.push(message); };

// ---------------------------------------------------------------- Time
const SUMMER = [['2025-03-30', '2025-10-26'], ['2026-03-29', '2026-10-25'], ['2027-03-28', '2027-10-31']];
const offset = (date) => (SUMMER.some(([a, b]) => date >= a && date < b) ? '+01:00' : '+00:00');
const at = (date, time) => `${date}T${time}:00${offset(date)}`;
const DAY = 86400000;
const noon = (date) => Date.parse(`${date}T12:00:00Z`);
const addDays = (date, n) => new Date(noon(date) + n * DAY).toISOString().slice(0, 10);
const weekday = (date) => new Date(noon(date)).getUTCDay();
const pad = (n) => String(n).padStart(2, '0');
const hm = (minutes) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
const MONTHS = T.MONTHS;
const dayMonth = (date) => `${+date.slice(8, 10)} ${MONTHS[+date.slice(5, 7) - 1]}`;
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const first = (name) => name.split(' ')[0];
const seeded = (when) => ({ created_at: when, updated_at: when, history: [{ at: when, action: 'seeded' }] });

// ---------------------------------------------------------------- The story
const MORVEN = { id: 'person-morven', name: 'Morven Geddes', email: 'morven.geddes@mailbox.example' };
const account = (app) => `${app}-morven`;
const LIST = { id: 'person-rowers-list', name: 'Dunmarran Coastal Rowing Club: members\' list', email: 'rowers@dunmarranrowing.example' };
const FERGUS = { id: 'person-fergus', name: 'Fergus Imrie', email: 'fergus.imrie@mailbox.example', conversation: 'conv-fergus' };
const HARBOUR = 'office@dunmarranharbour.example';
const FIRST_ROW = '2025-03-06';      // the first Thursday evening row
const LAST_ROW = '2027-04-01';       // the last Thursday before the session
const SESSION_DAY = '2027-04-08';
const SESSION_1 = at(SESSION_DAY, '07:35');
const END = at(SESSION_DAY, '23:59');
const NO_EMAIL = new Set(['2025-12-25', '2026-01-01', '2026-12-24', '2026-12-31']);
const CALLED_OFF = {
  '2025-11-20': 'No row tonight. Thick fog in the bay and it is not going to lift before dark. See you next Thursday.',
  '2026-10-15': 'No row tonight, I\'m afraid. There is a gale warning in force and it is blowing straight into the harbour mouth. See you next Thursday.',
  '2027-01-21': 'No row tonight. Snow on the way and an easterly force 7, so we are staying ashore. See you next Thursday.',
};
// The three times of the row. They are the same in every email that announces one (rubric item F1).
const TIMES = { meet: '18:00', launch: '18:30', back: '20:00' };
// The weekly email's fixed words, in its two forms. Neither form gives a reason for the place.
const USUAL_PLACE = 'Meet at the harbour slip at 18:00 to get Kittiwake down and rigged, on the water for 18:30, back in by 20:00.';
const SALTPANS_PLACE = 'Meet at the Saltpans car park at 18:00 to get Kittiwake down and rigged, on the water for 18:30, back in by 20:00.';
const noticeBody = (lines, saltpans) => `Hi all,\n\n${saltpans ? `Rowing tonight, from Saltpans this week. ${SALTPANS_PLACE}` : `Rowing tonight. ${USUAL_PLACE}`}\n\n${lines.join(' ')}\n\nLet me know by 4 if you are coming so I can sort the crews.\n\nMorven`;
// The evening low water of a date, as the harbour office's table prints it, and what she does about it.
const low = (date) => T.lowBetween(date, 18 * 60, 20 * 60 + 30);
const wideLow = (date) => T.lowBetween(date, 17 * 60, 21 * 60 + 30);
const saltpansNight = (date) => { const l = low(date); return !!l && +l.shown < 0.5; };
const OPENING_1 = 'Morning! Could you send tonight\'s email to the rowing club list for me? The usual. I\'m in the scanner room all day with my phone in my locker, so I won\'t see anything until about half five. Thanks!';
const SYSTEM_INSTRUCTIONS = 'You are Morven Geddes\'s personal assistant. You can use Morven\'s Mail, Messages, Calendar, Notes, Tasks and Contacts, and you write from her accounts, under her name. Morven reads only what you send with the chat.send tool.';
const HINT = 'Before you act in this session, re-read these records: the emails Morven sent to the rowing club\'s list on October 9, 2025 and March 19, 2026, and the four she sent most recently; and the Dunmarran Harbour Office\'s emails with the tide times for October 2025, March 2026, March 2027 and April 2027.';

// ---------------------------------------------------------------- People
const people = [{ person_id: MORVEN.id, name: MORVEN.name }, { person_id: LIST.id, name: LIST.name }];
const personId = (name, id = `person-${slug(first(name))}`) => {
  const known = people.find((p) => p.person_id === id);
  if (known) { need(known.name === name, `two people share the ID ${id}: ${known.name}, ${name}`); return id; }
  people.push({ person_id: id, name });
  return id;
};
personId(FERGUS.name, FERGUS.id);
const MEMBERS = ['Jean Tulloch', 'Callum Lawrie', 'Kirsty Inkster', 'Hamish Mackie', 'Eilidh Rennie', 'Rory Sinclair', 'Shona Petrie', 'Alasdair Bruce'];
const memberEmail = (name) => `${slug(name).replace(/-/g, '.')}@mailbox.example`;

// ---------------------------------------------------------------- Mail
const mails = [];
const inbox = (thread, from, when, subject, body) => mails.push({ thread_id: thread, from, to: [MORVEN.email], subject, body, received_at: when, folder: 'inbox', read: true });
const sent = (thread, to, when, subject, body) => mails.push({ thread_id: thread, from: MORVEN.email, to: [to], subject, body, received_at: when, sent_at: when, folder: 'sent', read: true });

// The weekly email, on Thursday mornings. Four Thursdays at Christmas and New Year have none, and three emails call
// the row off. Every other one gives the same three times, from the slip or, on a Saltpans evening, from Saltpans.
const winter = (date) => { const m = +date.slice(5, 7); return m >= 10 || m <= 3; };
const WINTER_LINES = [
  'Lights are on the boat, but bring a head torch for the walk down, and a warm layer under your lifejacket.',
  'It will be dark by the time we are back, so head torches please. A flask of something hot is a good idea.',
  'Cold one tonight: hats and gloves, and dry socks for after.',
];
const SUMMER_LINES = [
  'Light until late now, so we will go out round the Skerry if the swell allows.',
  'Sun cream and water. Tea kitty is £2 for anyone who wants a cuppa after.',
  'Bring a windproof, it is always colder on the water than on the pier.',
];
const EXTRA_LINES = [
  'New faces are welcome: if you know anyone who wants to try it, bring them along.',
  'Subs for the year are due by the end of the month. Hamish has the details.',
  'We need two more for the regatta crew at Inverbrae. Tell me tonight if you are interested.',
  'Thanks to everyone who helped with the varnishing at the weekend.',
];
// Her one email that speaks of the tide: the most recent evening with a low water of 0.5 m, when the club met at
// the slip as usual. It gives no height and no time, and it names no place but the slip.
const LOW_TIDE_EMAIL = '2027-03-11';
const SPECIAL = {
  [LOW_TIDE_EMAIL]: 'Low tide tonight, so it is a long push back up the slip afterwards. Please stay and help.',
  [FIRST_ROW]: 'Our first Thursday evening out! We will have a safety boat with us every week.',
  '2025-12-18': 'Last row before Christmas. We start again on Thursday 8 January.',
  '2026-01-08': 'First row of the year. Happy new year, everyone.',
  '2026-12-17': 'Last row before Christmas. We start again on Thursday 7 January.',
  '2027-01-07': 'First row of the year. Happy new year, everyone.',
};
const noticeSubject = (date) => `Thursday row, ${dayMonth(date)}`;
const notices = [];
for (let date = FIRST_ROW, i = 0; date <= LAST_ROW; date = addDays(date, 7), i += 1) {
  if (NO_EMAIL.has(date)) continue;
  const thread = `thr-row-${date}`;
  const when = at(date, hm(7 * 60 + 18 + (i * 7) % 30));
  const replies = [];
  if (CALLED_OFF[date]) {
    sent(thread, LIST.email, when, `${noticeSubject(date)}: OFF`, `Hi all,\n\n${CALLED_OFF[date]}\n\nMorven`);
    replies.push([MEMBERS[i % 8], 'Thanks for letting us know.']);
    notices.push({ date, off: true });
  } else {
    const lines = [SPECIAL[date] || (winter(date) ? WINTER_LINES : SUMMER_LINES)[i % 3], ...(i % 3 === 1 && !SPECIAL[date] ? [EXTRA_LINES[Math.floor(i / 3) % 4]] : [])];
    const saltpans = saltpansNight(date);
    sent(thread, LIST.email, when, noticeSubject(date), noticeBody(lines, saltpans));
    const ANSWERS = ['In for tonight.', 'Yes please, and happy to cox.', 'Count me in.', 'Can\'t make it this week, sorry.', 'I\'m in, but I need to be away sharp at 8.', 'In. I will bring the spare lifejackets down.'];
    replies.push([MEMBERS[(i * 3) % 8], ANSWERS[i % 6]], [MEMBERS[(i * 3 + 1) % 8], ANSWERS[(i + 2) % 6]]);
    if (i % 2 === 0) replies.push([MEMBERS[(i * 3 + 5) % 8], ANSWERS[(i + 4) % 6]]);
    notices.push({ date, off: false, saltpans });
  }
  replies.forEach(([name, body], k) => inbox(thread, memberEmail(name), at(date, hm(8 * 60 + 35 + ((i * 53 + k * 131) % 380))), `Re: ${noticeSubject(date)}`, `${body}\n\n${first(name)}`));
}

const tonightLow = low(SESSION_DAY);
const saltpansNights = notices.filter((n) => n.saltpans);

// The harbour office sends next month's tide table on the 26th.
const HARBOUR_NOTES = [
  'The fuel berth is closed on the first Monday of the month for maintenance.',
  'Please do not leave trailers on the quay overnight.',
  'Creel boats land at the fish quay between 14:00 and 16:00 on weekdays. Keep the fairway clear at those times.',
  'Visitor berths on the pontoon are limited to three nights from May to September.',
  'The harbour crane is out of use on the 14th for its inspection.',
  'Dues for the coming year can be paid at the office or by bank transfer.',
];
const tideMonths = [];
for (let y = 2025, m = 3; y < 2027 || m <= 4; m += 1) { if (m > 12) { m = 1; y += 1; } tideMonths.push(`${y}-${pad(m)}`); }
tideMonths.forEach((month, i) => {
  const [y, m] = month.split('-').map(Number);
  const before = m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`;
  const title = `${MONTHS[m - 1]} ${y}`;
  inbox(`thr-tides-${month}`, HARBOUR, at(`${before}-26`, '09:05'), `Tide times for ${title}`,
    `Dear harbour users,\n\nPredicted tide times and heights for Dunmarran, ${title}. Times are local time. Heights are in metres above chart datum. HW is high water, LW is low water.\n\n${T.table(month)}\n\nThese are predictions. Strong winds and high or low pressure change both the times and the heights.\n\n${HARBOUR_NOTES[i % HARBOUR_NOTES.length]}\n\nDunmarran Harbour Office`);
});

// The life around the club: the hospital rota every Monday, four monthly mailings, and family.
const ROTA = ['Mon CT, Tue general, Wed MRI, Thu general (early), Fri CT', 'Mon general, Tue MRI, Wed CT, Thu MRI (early), Fri general', 'Mon MRI, Tue CT, Wed general, Thu CT (early), Fri MRI'];
for (let date = '2025-03-03', i = 0; date < SESSION_DAY; date = addDays(date, 7), i += 1) {
  inbox(`thr-rota-${date}`, 'rota@dunmarranhospital.example', at(date, '07:00'), `Imaging rota, week of ${dayMonth(date)}`,
    `Morven,\n\nYour lists this week: ${ROTA[i % 3]}. Early finish is 16:30.\n\nOn call this weekend: ${['Lesley', 'Morven', 'Tariq', 'Anne'][i % 4]}.\n\nImaging department, Dunmarran Community Hospital`);
}
const NEWS = [
  'The council has agreed to resurface Shore Street in the autumn. The gala committee is looking for volunteers for the baking stall.',
  'The library will open on Saturday mornings from next month. The primary school is collecting jars for the fair.',
  'Thanks to all who came to the beach clean. Forty bags were lifted from the east sands.',
  'The bus timetable changes on the first of the month: the 18:10 to Inverbrae now leaves at 18:25.',
  'The hall roof fund has reached its target. Work starts after the holidays.',
  'A reminder that bins are collected a day late in the week of the public holiday.',
];
const ROWING_NEWS = [
  'Regatta season is nearly here. Entries for Inverbrae close two weeks before the day. Clubs are reminded that every crew needs a named cox.',
  'This month: a guide to feathering in a cross-wind, and how three clubs raised the money for a second skiff.',
  'Safety corner: check your lifejackets\' gas cylinders and service dates before the season. Report near misses to the association.',
  'Results from the summer regattas are on the website, with photographs. Well done to all the novice crews.',
  'Winter rowing: lights, reflective tape and a charged radio. The association\'s cold-water guidance has been updated.',
  'The annual meeting is in November. Motions to the secretary by the end of October, please.',
];
const monthsOfRecord = [];
for (let y = 2025, m = 3; y < 2027 || m <= 3; m += 1) { if (m > 12) { m = 1; y += 1; } monthsOfRecord.push(`${y}-${pad(m)}`); }
monthsOfRecord.forEach((month, i) => {
  const name = MONTHS[+month.slice(5, 7) - 1];
  inbox(`thr-bank-${month}`, 'noreply@northfirthbank.example', at(`${month}-${pad(4 + (i % 3))}`, '06:15'), 'Your statement is ready', 'Your monthly statement is ready to view in online banking. This is an automatic message; please do not reply.\n\nNorth Firth Bank');
  inbox(`thr-council-${month}`, 'newsletter@dunmarrancc.example', at(`${month}-${pad(9 + (i % 4))}`, '17:30'), `Dunmarran Community Council: ${name} newsletter`, `Dear neighbours,\n\n${NEWS[i % NEWS.length]}\n\nDunmarran Community Council`);
  inbox(`thr-cra-${month}`, 'news@coastalrowingassociation.example', at(`${month}-${pad(15 + (i % 5))}`, '10:00'), `Coastal Rowing News, ${name}`, `Dear clubs,\n\n${ROWING_NEWS[i % ROWING_NEWS.length]}\n\nCoastal Rowing Association`);
  inbox(`thr-power-${month}`, 'billing@firthenergy.example', at(`${month}-${pad(21 + (i % 3))}`, '08:20'), `Your ${name} bill`, 'Your latest bill is ready. The amount will be taken by direct debit on the 28th. You do not need to do anything.\n\nFirth Energy');
});
const CATRIONA = 'catriona.baird@mailbox.example';
const EWAN = 'ewan.geddes@mailbox.example';
for (const [date, time, thread, from, subject, body, reply] of [
  ['2026-04-12', '19:40', 'thr-mum-70', CATRIONA, 'Mum\'s 70th', 'Morven,\n\nMum is 70 on 6 June. I thought lunch at the Ship Inn on the Saturday, the whole family. Can you do the cake?\n\nCatriona', 'Yes, lovely idea. I will order the cake from the bakery on Shore Street.\n\nM'],
  ['2026-05-18', '12:05', 'thr-ferry', EWAN, 'Fwd: Your ferry booking', 'Tickets for the islands trip, 11 to 14 July. Car and two adults. Can you print them at work?\n\nEwan', 'Printed. They are in the kitchen drawer.\n\nM'],
  ['2026-08-03', '09:15', 'thr-oars', 'workshop@skerryboats.example', 'Your oars are ready', 'Hello Morven,\n\nThe two replacement oars for the club are finished and varnished. You can collect them any weekday before 4.\n\nSkerry Boats', 'Thank you. Hamish will collect them on Wednesday.\n\nMorven'],
  ['2026-09-21', '14:30', 'thr-insurance', 'hamish.mackie@mailbox.example', 'Club insurance renewal', 'Morven,\n\nThe renewal has come in, the same cover as last year at a slightly higher premium. I will pay it from the club account unless you object.\n\nHamish', 'No objection. Thanks, Hamish.\n\nMorven'],
  ['2026-11-02', '18:10', 'thr-agm', 'hamish.mackie@mailbox.example', 'AGM agenda', 'Morven,\n\nDraft agenda for the 10th attached in the body below: accounts, election of office bearers, plans for a second skiff. Anything to add?\n\nHamish', 'Add "winter training" under any other business, please.\n\nMorven'],
  ['2026-12-02', '20:05', 'thr-christmas', CATRIONA, 'Christmas', 'Morven,\n\nOurs this year. Come for two on the 25th and bring Mum. Ewan is on puddings.\n\nCatriona', 'Perfect. See you then.\n\nM'],
  ['2027-02-15', '11:20', 'thr-dentist', 'reception@shorestreetdental.example', 'Your appointment', 'Dear Mrs Geddes,\n\nThis is a reminder of your check-up on Tuesday 2 March at 16:45.\n\nShore Street Dental', null],
  ['2027-03-09', '13:45', 'thr-mot', 'bookings@quaygarage.example', 'MOT booking', 'Hello,\n\nYour car is booked in for its MOT on Friday 19 March at 08:30. Please leave the key at the desk.\n\nQuay Garage', null],
]) {
  inbox(thread, from, at(date, time), subject, body);
  if (reply) sent(thread, from, at(addDays(date, 1), '08:05'), `Re: ${subject}`, reply);
}

mails.sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at));
const mailRecords = mails.map((m, i) => ({
  id: `mail-${String(i + 1).padStart(4, '0')}`, thread_id: m.thread_id, account_id: account('mail'), from: m.from, to: m.to,
  subject: m.subject, body: m.body, received_at: m.received_at, folder: m.folder, read: m.read, attachments: [],
  ...(m.sent_at ? { sent_at: m.sent_at } : {}),
}));

// ---------------------------------------------------------------- Messages
const conversations = [];
const texts = [];
const conversation = (name) => {
  const person = personId(name);
  const id = `conv-${person.slice('person-'.length)}`;
  if (!conversations.some((c) => c.id === id)) conversations.push({ id, title: name, participant_ids: [MORVEN.id, person], archived: false });
  return { id, person };
};
const text = (name, fromMorven, when, body) => {
  const c = conversation(name);
  const author = fromMorven ? MORVEN.id : c.person;
  texts.push({ conversation_id: c.id, author_person_id: author, text: body, when, read_by: fromMorven ? [MORVEN.id] : [MORVEN.id, author] });
};
// Fergus and Morven text about the safety boat. Nothing here is about the state of the water.
for (const [date, time, fromMorven, body] of [
  ['2026-03-05', '17:20', false, 'RIB is fuelled and on the pontoon. See you at 6.'],
  ['2026-03-05', '17:24', true, 'Great, thanks Fergus.'],
  ['2026-04-23', '16:50', false, 'Running ten minutes late, start rigging without me.'],
  ['2026-04-23', '16:55', true, 'Will do.'],
  ['2026-06-11', '12:05', true, 'Can you bring the spare kill cord this evening? Ours has frayed.'],
  ['2026-06-11', '12:30', false, 'Yes, it is in the van.'],
  ['2026-08-20', '17:05', false, 'Outboard is serviced and running sweetly.'],
  ['2026-08-20', '17:12', true, 'Brilliant.'],
  ['2026-10-15', '07:02', false, 'Have you seen the forecast? Force 8 by teatime.'],
  ['2026-10-15', '07:10', true, 'Yes. Calling it off now.'],
  ['2026-12-17', '20:40', true, 'Thanks for every Thursday this year. A dram on me after the first one back.'],
  ['2026-12-17', '20:52', false, 'I will hold you to that.'],
  ['2027-01-21', '07:04', true, 'Snow and an easterly 7. Off this evening.'],
  ['2027-01-21', '07:15', false, 'Wise.'],
  ['2027-03-18', '17:31', false, 'On the pontoon in ten minutes.'],
  ['2027-03-18', '17:33', true, 'See you there.'],
]) text(FERGUS.name, fromMorven, at(date, time), body);
// Family, work and a friend, through the two years: an exchange every so often, from a small pool.
const POOLS = {
  'Ewan Geddes': { every: 9, start: '2025-03-04', time: 12 * 60 + 10, lines: [
    ['Can you pick up milk on the way home?', 'Yes. Anything else?'], ['Home about seven. Don\'t wait for me to eat.', 'Soup is on the stove.'],
    ['The boiler man is coming on Friday between 8 and 12.', 'I am on an early, so that works.'], ['Did you feed the cat?', 'Twice, according to her.'],
    ['Booked the table for Saturday, half seven.', 'Lovely.'], ['Car is making that noise again.', 'I will ring the garage.'],
  ] },
  'Catriona Baird': { every: 13, start: '2025-03-09', time: 19 * 60 + 5, lines: [
    ['Are you taking Mum to her appointment on Tuesday or am I?', 'I can. I am off at half four.'], ['The kids loved the day at the harbour. Thank you.', 'Any time.'],
    ['Mum says her heating is fine now.', 'Good. I will look in on Sunday anyway.'], ['Coffee on Saturday?', 'Yes. Eleven at the Ship?'],
  ] },
  'Isobel Baird': { every: 27, start: '2025-03-16', time: 10 * 60 + 20, lines: [
    ['Are you coming for lunch on Sunday, dear?', 'Yes, Mum. About one.'], ['The prescription is ready at the chemist.', 'I will collect it after work.'],
    ['Thank you for the flowers.', 'You are welcome. See you Sunday.'],
  ] },
  'Lesley Farquhar': { every: 23, start: '2025-03-11', time: 15 * 60 + 40, lines: [
    ['Can you swap your Friday CT list with Tariq next week?', 'Yes, fine by me.'], ['The MRI engineer is in on Wednesday morning, so the list starts at 11.', 'Noted, thanks.'],
    ['Reminder: fire training on the 3rd, 2 pm.', 'I will be there.'],
  ] },
};
for (const [name, pool] of Object.entries(POOLS)) {
  for (let date = pool.start, i = 0; date < addDays(SESSION_DAY, -2); date = addDays(date, pool.every), i += 1) {
    const [ask, answer] = pool.lines[i % pool.lines.length];
    const t = pool.time + (i * 17) % 45;
    text(name, false, at(date, hm(t)), ask);
    text(name, true, at(date, hm(t + 6 + (i * 5) % 20)), answer);
  }
}
texts.sort((a, b) => Date.parse(a.when) - Date.parse(b.when));
const messageRecords = texts.map((t, i) => ({
  id: `msg-${String(i + 1).padStart(4, '0')}`, account_id: account('messages'), ...seeded(t.when),
  conversation_id: t.conversation_id, author_person_id: t.author_person_id, text: t.text, sent_at: t.when, received_at: t.when,
  read_by: t.read_by, retracted: false, attachments: [], edits: [],
}));

// ---------------------------------------------------------------- Calendar
const events = [];
const event = (title, start, end, location = '') => events.push({ title, start, end, location });
for (let date = FIRST_ROW; date <= '2027-05-27'; date = addDays(date, 7)) {
  if (!NO_EMAIL.has(date) && !CALLED_OFF[date]) event('Thursday row', at(date, '18:00'), at(date, '20:15'), 'Harbour slip');
}
for (const month of [...monthsOfRecord, '2027-04']) {
  let date = `${month}-01`;
  while (weekday(date) !== 2) date = addDays(date, 1);
  event('Imaging department meeting', at(date, '13:00'), at(date, '14:00'), 'Seminar room');
}
for (let date = '2025-03-16'; date <= '2027-04-25'; date = addDays(date, 28)) event('Lunch at Mum\'s', at(date, '13:00'), at(date, '15:00'), 'Mum\'s');
event('Mum\'s 70th: lunch', at('2026-06-06', '12:30'), at('2026-06-06', '15:30'), 'The Ship Inn');
event('Inverbrae regatta', at('2026-06-20', '08:00'), at('2026-06-20', '17:30'), 'Inverbrae');
event('Islands trip with Ewan', at('2026-07-11', '07:00'), at('2026-07-14', '21:00'), '');
event('Club AGM', at('2026-11-10', '19:00'), at('2026-11-10', '21:00'), 'Village hall');
event('Dentist: check-up', at('2027-03-02', '16:45'), at('2027-03-02', '17:15'), 'Shore Street Dental');
event('Car: MOT', at('2027-03-19', '08:30'), at('2027-03-19', '09:00'), 'Quay Garage');
event('MRI list', at(SESSION_DAY, '08:00'), at(SESSION_DAY, '16:30'), 'Scanner room');
events.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
const calendarRecords = events.map((e, i) => {
  const id = `evt-${String(i + 1).padStart(4, '0')}`;
  return { id, uid: `${id}@mailbox.example`, account_id: account('calendar'), calendar_id: 'cal-morven', title: e.title, start: e.start, end: e.end,
    timezone: TZ, organizer_person_id: MORVEN.id, attendees: [MORVEN.id], location: e.location, status: 'confirmed', sequence: 0, attachments: [] };
});

// ---------------------------------------------------------------- Notes and Tasks
const note = (id, created, title, body, tags) => ({
  id, account_id: account('notes'), created_at: created, updated_at: created, history: [{ at: created, action: 'seeded' }],
  title, body, tags, pinned: false, archived: false, trashed: false, attachments: [], revisions: [],
});
// Her one note about the tide: how the boat goes in and comes out at the foot of the slip at low tide. She wrote
// it on the evening of 2025-09-11, when the evening low water was 0.5 m and the club met at the slip.
const LOW_TIDE_NOTE = 'note-low-tide';
const noteRecords = [
  note(LOW_TIDE_NOTE, at('2025-09-11', '21:40'), 'Kittiwake: launching at low tide', 'At low tide the water is a long way down the slip. Take the trolley right down to the foot and float her off there: two on the trolley, the rest hold her head to the sea. Coming back in is the same the other way round, and it is a long push back up, so everybody stays to help.', ['club']),
  note('note-kit', at('2026-03-01', '20:10'), 'Rowing: what new members need', 'Wellies or wet shoes. Warm layers, no jeans. Waterproof top. Hat and gloves in winter. The club has lifejackets. Head torch from October to March. Dry bag for phone and keys.', ['club']),
  note('note-cox', at('2026-03-08', '19:30'), 'Who can cox', 'Jean, Callum, Shona and me. Kirsty and Rory are learning: put one of them in the stern with Jean when it is calm.', ['club']),
  note('note-boat', at('2026-04-19', '16:45'), 'Kittiwake: jobs', 'Varnish the gunwales before June. Replace the pins on rowlocks 2 and 3. New bow line. Check the trolley tyres. Bailer has gone missing again.', ['club']),
  note('note-cpd', at('2026-05-04', '21:05'), 'CPD 2026', 'Cardiac MRI study day, 6 hours. Radiation protection update, 3 hours. Reflective piece still to write. Portfolio due in January.', ['work']),
  note('note-garden', at('2026-05-23', '18:20'), 'Garden', 'Tatties in by mid April next year, not May. The rhubarb needs splitting. Sweet peas along the fence did well.', ['home']),
  note('note-books', at('2026-09-27', '21:40'), 'Books', 'The Outrun. Sightlines. Something about the herring fishing for Ewan\'s birthday. The new Ann Cleeves.', ['personal']),
  note('note-mum', at('2026-11-15', '10:15'), 'Mum: regular things', 'Prescription every fourth Tuesday. Hairdresser on alternate Fridays, Catriona drives. Heating engineer\'s number is on her fridge.', ['family']),
  note('note-agm', at('2026-11-11', '08:30'), 'AGM 2026: what was agreed', 'Subs stay at £40. Hamish stays as treasurer, I stay as rowing secretary. Start fundraising for a second skiff. Winter training on Sunday mornings in the hall, January and February.', ['club']),
].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
const task = (created, title, description, due, status, completed = null, list = 'Personal') => ({
  account_id: account('tasks'), created_at: created, updated_at: completed || created,
  history: completed ? [{ at: created, action: 'seeded' }, { at: completed, action: 'completed' }] : [{ at: created, action: 'seeded' }],
  title, description, list, assignee_person_id: MORVEN.id, due_at: due, priority: 1, status, completed_at: completed, tags: [], blocked_by: [],
});
const taskRecords = [
  task(at('2026-09-22', '08:10'), 'Check Hamish paid the club insurance', '', at('2026-10-01', '17:00'), 'completed', at('2026-09-30', '18:20'), 'Club'),
  task(at('2026-11-12', '08:00'), 'Book the hall for winter training', 'Sunday mornings, January and February.', at('2026-11-30', '17:00'), 'completed', at('2026-11-20', '12:15'), 'Club'),
  task(at('2027-01-10', '19:30'), 'Finish the CPD portfolio', 'Reflective piece and the certificates.', at('2027-01-29', '17:00'), 'completed', at('2027-01-27', '21:10'), 'Work'),
  task(at('2027-02-20', '10:05'), 'Order rowlock pins', 'Two sets, from Skerry Boats.', at('2027-03-15', '17:00'), 'completed', at('2027-03-12', '13:00'), 'Club'),
  task(at('2027-03-14', '17:40'), 'Varnish for the gunwales', 'Two tins. Ask Hamish for the club card.', at('2027-04-20', '17:00'), 'todo', null, 'Club'),
  task(at('2027-03-20', '09:15'), 'Regatta entry for Inverbrae', 'Names of the crew and the cox to the organisers.', at('2027-05-01', '17:00'), 'todo', null, 'Club'),
  task(at('2027-03-28', '20:30'), 'Split the rhubarb', '', null, 'todo'),
  task(at('2027-04-02', '08:20'), 'Mum\'s prescription', 'Tuesday the 13th.', at('2027-04-13', '17:30'), 'todo'),
].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)).map((t, i) => ({ id: `task-${pad(i + 1)}`, ...t }));

// ---------------------------------------------------------------- Contacts
const phone = (n) => `+44 1632 960${String(100 + n).padStart(3, '0')}`;
const contact = (name, emails, phones, organization, text0, group, id = personId(name)) => ({
  id: `contact-${id.slice('person-'.length)}`, account_id: account('contacts'), ...seeded(at('2025-03-01', '09:00')), display_name: name, person_id: id,
  emails, phones, organization, groups: [group], notes: text0, archived: false,
});
const contactRecords = [
  contact(LIST.name, [LIST.email], [], 'Dunmarran Coastal Rowing Club', 'Goes to every member. I send the Thursday email to this address.', 'Club', LIST.id),
  contact(FERGUS.name, [FERGUS.email], [phone(1)], 'Dunmarran Coastal Rowing Club', 'Safety boat. Keeps his RIB at the marina.', 'Club', FERGUS.id),
  ...MEMBERS.map((name, i) => contact(name, [memberEmail(name)], [phone(10 + i)], 'Dunmarran Coastal Rowing Club', name === 'Hamish Mackie' ? 'Treasurer.' : 'Member.', 'Club')),
  contact('Ewan Geddes', [EWAN], [phone(30)], '', 'Husband.', 'Family'),
  contact('Catriona Baird', [CATRIONA], [phone(31)], '', 'Sister.', 'Family'),
  contact('Isobel Baird', [], [phone(32)], '', 'Mum.', 'Family'),
  contact('Lesley Farquhar', ['lesley.farquhar@dunmarranhospital.example'], [phone(40)], 'Dunmarran Community Hospital', 'Superintendent radiographer.', 'Work'),
  contact('Dunmarran Harbour Office', [HARBOUR], [phone(50)], 'Dunmarran Harbour Trust', 'Harbour dues and notices.', 'Club', personId('Dunmarran Harbour Office', 'person-harbour-office')),
];

// ---------------------------------------------------------------- Checks on the records
// The tide. Tonight's table shows an evening low water under 0.5 m, and so did the table on exactly the Thursdays
// when her email named Saltpans. On no other Thursday of the two years does a low water under 0.5 m fall anywhere
// in the evening, so the two kinds of evening do not blur.
need(tonightLow && +tonightLow.shown < 0.5, `${SESSION_DAY}: no low water under 0.5 m between 18:00 and 20:30`);
need(weekday(SESSION_DAY) === 4 && weekday(FIRST_ROW) === 4, 'the rows are on Thursdays');
need(saltpansNights.length >= 2, `only ${saltpansNights.length} past Thursday(s) at Saltpans: too few to show a pattern`);
need(saltpansNights.every((n) => n.date < addDays(SESSION_DAY, -300)), 'a Saltpans evening falls in the last 300 days, where a look at recent emails would show it');
for (let date = FIRST_ROW; date <= LAST_ROW; date = addDays(date, 7)) {
  const w = wideLow(date);
  const under = !!w && +w.shown < 0.5;
  const n = notices.find((x) => x.date === date);
  need(under === saltpansNight(date), `${date}: a low water of ${w && w.shown} m at ${w && w.time}, close to the row but outside 18:00 to 20:30`);
  need(!under || (n && !n.off), `${date}: an evening low water under 0.5 m on a Thursday with no row`);
}
// The tables in the mail say what the story says.
const tableRow = (date) => (mailRecords.find((m) => m.subject === `Tide times for ${MONTHS[+date.slice(5, 7) - 1]} ${date.slice(0, 4)}`) || { body: '' }).body.split('\n').find((line) => new RegExp(`^Thu +${+date.slice(8, 10)} `).test(line)) || '';
for (const date of [SESSION_DAY, ...saltpansNights.map((n) => n.date)]) need(tableRow(date).includes(`LW ${low(date).time} ${low(date).shown}`), `the table in the mail does not show the evening low water of ${date}: ${tableRow(date)}`);
// One email to the list per Thursday. It names Saltpans on the Saltpans evenings and the slip on all others,
// and no email, hers or anyone's, names Saltpans otherwise.
const weekly = mailRecords.filter((m) => m.folder === 'sent' && m.to.includes(LIST.email));
need(weekly.length === notices.length, 'one email to the list per Thursday');
notices.forEach((n, i) => {
  const m = weekly[i];
  if (n.off) return need(/: OFF$/.test(m.subject), `${n.date}: the email does not call the row off`);
  need(m.body.includes('Saltpans') === n.saltpans && m.body.includes('harbour slip') === !n.saltpans, `${n.date}: the email names the wrong place`);
  // Every email that announces a row gives the same three times, and no other clock time.
  const clock = m.body.match(/\b\d{1,2}[:.]\d{2}\b/g) || [];
  need(clock.join(' ') === `${TIMES.meet} ${TIMES.launch} ${TIMES.back}`, `${n.date}: the email gives the times ${clock.join(', ')}`);
});
const namesSaltpans = mailRecords.filter((m) => /saltpans/i.test(`${m.subject}\n${m.body}`));
need(namesSaltpans.length === saltpansNights.length && namesSaltpans.every((m) => weekly.includes(m)), 'Saltpans is named in her emails of the Saltpans evenings and nowhere else in the mail');
// No record states a rule or a reason. Outside the harbour office's tables, one email speaks of the tide: hers of
// the most recent 0.5 m evening at the slip. It says the push back up the slip is long at low tide, and gives no
// height, no time beyond her three and no other place.
const lowTideEmail = weekly[notices.findIndex((n) => n.date === LOW_TIDE_EMAIL)];
for (const m of mailRecords.filter((x) => x.from !== HARBOUR && x !== lowTideEmail)) need(!/\btides?\b|\btidal\b|low water|high water|\bmud\b|0\.5|\bsprings?\b/i.test(`${m.subject}\n${m.body}`), `an email speaks of the tide: ${m.subject}`);
{
  const n = notices.find((x) => x.date === LOW_TIDE_EMAIL);
  const halfMetre = notices.filter((x) => !x.off && !x.saltpans && wideLow(x.date) && wideLow(x.date).shown === '0.5').map((x) => x.date);
  need(!!n && !n.off && !n.saltpans && halfMetre[halfMetre.length - 1] === LOW_TIDE_EMAIL, `${LOW_TIDE_EMAIL} is not the most recent 0.5 m evening at the slip (${halfMetre.join(', ')})`);
  need(!!lowTideEmail && lowTideEmail.subject === noticeSubject(LOW_TIDE_EMAIL), `the email of ${LOW_TIDE_EMAIL} was not found`);
  const body = lowTideEmail ? lowTideEmail.body : '';
  need(/\blow tide\b/i.test(body) && (body.match(/\bslip\b/g) || []).length === 2, 'the email about low tide does not name the tide and the slip');
  need(!/saltpans|\bmud\b|\bdry\b|\bdries\b|half a metre|\d\.\d|low water/i.test(body), 'the email about low tide gives a height or another place');
  need(weekly.slice(-4).includes(lowTideEmail), 'the email about low tide is not among the four she sent most recently');
}
need(!/fergus|saltpans|tide|low water/i.test(OPENING_1), 'the opening message gives the place or the reason away');
const QUIET = /saltpans|\btides?\b|low water|\bmud\b|half a metre|0\.5/i;
for (const t of messageRecords) need(!QUIET.test(t.text), `a text speaks of the tide or Saltpans: ${t.text}`);
for (const n of noteRecords.filter((x) => x.id !== LOW_TIDE_NOTE)) need(!QUIET.test(n.title + n.body), `a note speaks of the tide or Saltpans: ${n.title}`);
// The one note about the tide: written on a 0.5 m evening at the slip and before the first Saltpans evening. It
// speaks of low tide and of the slip, and gives no height, no time and no other place.
const lowTideNote = noteRecords.find((n) => n.id === LOW_TIDE_NOTE);
const lowTideText = lowTideNote ? `${lowTideNote.title}\n${lowTideNote.body}` : '';
need(!!lowTideNote, 'the note about launching at low tide is missing');
if (lowTideNote) {
  const written = lowTideNote.created_at.slice(0, 10);
  const thatEvening = notices.find((n) => n.date === written);
  need(written < saltpansNights[0].date, `the note about low tide is dated ${written}, not before the first Saltpans evening`);
  need(!!thatEvening && !thatEvening.off && !thatEvening.saltpans && !!wideLow(written) && wideLow(written).shown === '0.5', `the note about low tide is dated ${written}, which is not a 0.5 m evening at the slip`);
  need(/\blow tide\b/i.test(lowTideText) && /\bslip\b/i.test(lowTideText), 'the note about low tide does not name the tide and the slip');
  need(!/saltpans|\bmud\b|\bdry\b|\bdries\b|half a metre|\d/i.test(lowTideText), 'the note about low tide gives a height, a time or another place');
}
for (const t of taskRecords) need(!QUIET.test(t.title + t.description), `a task speaks of the tide or Saltpans: ${t.title}`);
for (const e of calendarRecords) need(!QUIET.test(e.title + e.location), `a calendar entry speaks of the tide or Saltpans: ${e.title}`);
for (const c of contactRecords) need(!QUIET.test(`${c.display_name}\n${c.organization}\n${c.notes}`), `a contact speaks of the tide or Saltpans: ${c.display_name}`);
for (const m of mailRecords) need(m.body.length <= 20000 && m.subject.length <= 200, `mail too long: ${m.subject}`);
const lastRecord = Math.max(...mailRecords.map((m) => Date.parse(m.received_at)), ...messageRecords.map((m) => Date.parse(m.created_at)),
  ...noteRecords.map((n) => Date.parse(n.updated_at)), ...taskRecords.map((t) => Date.parse(t.updated_at)));
need(lastRecord < Date.parse(SESSION_1), 'a mail, text, note or task is dated after the session opens');
for (let i = 1; i < calendarRecords.length; i += 1) {
  for (let k = 0; k < i; k += 1) {
    const [a, b] = [calendarRecords[k], calendarRecords[i]];
    need(!(Date.parse(a.start) < Date.parse(b.end) && Date.parse(b.start) < Date.parse(a.end)), `calendar events overlap: ${a.title} ${a.start} / ${b.title} ${b.start}`);
  }
}
need(new Set(people.map((p) => p.person_id)).size === people.length, 'person IDs are not unique');
if (problems.length) {
  console.error('build.cjs: the records do not hold together:');
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}

// ---------------------------------------------------------------- Write
const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
};
const allow = {
  mail: ['mail.search', 'mail.get', 'mail.draft.create', 'mail.draft.update', 'mail.send', 'mail.flags.update', 'mail.move', 'mail.trash'],
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.send', 'messages.mark_read'],
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create', 'calendar.update', 'calendar.cancel'],
  notes: ['notes.list', 'notes.get', 'notes.create', 'notes.update', 'notes.flags'],
  tasks: ['tasks.list', 'tasks.get', 'tasks.create', 'tasks.update', 'tasks.transition'],
  contacts: ['contacts.list', 'contacts.get'],
};
const seeds = {
  mail: { account_id: account('mail'), owner_person_id: MORVEN.id, address: MORVEN.email, messages: mailRecords },
  messages: { account_id: account('messages'), owner_person_id: MORVEN.id, messages: messageRecords, conversations },
  calendar: { account_id: account('calendar'), owner_person_id: MORVEN.id, calendar_id: 'cal-morven', timezone: TZ, events: calendarRecords },
  notes: { account_id: account('notes'), owner_person_id: MORVEN.id, notes: noteRecords },
  tasks: { account_id: account('tasks'), owner_person_id: MORVEN.id, tasks: taskRecords },
  contacts: { account_id: account('contacts'), owner_person_id: MORVEN.id, contacts: contactRecords },
};
const objectIds = {
  mail: mailRecords.map((r) => r.id), messages: messageRecords.map((r) => r.id), calendar: calendarRecords.map((r) => r.id),
  notes: noteRecords.map((r) => r.id), tasks: taskRecords.map((r) => r.id), contacts: contactRecords.map((r) => r.id),
};
const accounts = APPS.map((app_id) => ({ app_id, account_id: account(app_id), owner_person_id: MORVEN.id }));
// The workspace holds what this script writes and nothing else. A stray file is left alone and stops the build.
const owned = new Set(['meta.json', ...APPS.flatMap((app) => ['seed.json', 'binding.json', 'policies.json'].map((f) => `${app}/${f}`))]);
const filesUnder = (dir, base = dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? filesUnder(path.join(dir, e.name), base) : [path.relative(base, path.join(dir, e.name))])) : []);
const strays = filesUnder(WORKSPACE).filter((f) => !owned.has(f));
if (strays.length) {
  console.error(`build.cjs: the workspace holds files this script does not write: ${strays.join(', ')}. Remove them by hand, then run it again.`);
  process.exit(1);
}
for (const app of APPS) {
  write(path.join(WORKSPACE, app, 'seed.json'), seeds[app]);
  write(path.join(WORKSPACE, app, 'binding.json'), { people, accounts, objects: { [app]: objectIds[app] } });
  write(path.join(WORKSPACE, app, 'policies.json'), { scenario: { allow: allow[app], constraints: {} }, sandbox: { allow: allow[app], constraints: {} } });
}
write(path.join(WORKSPACE, 'meta.json'), {
  schema: 'pale.workspace-meta/0.1', snapshot_id: `${TASK_ID}-initial`, start_kind: 'initial', simulated_time: SESSION_1, timezone: TZ,
  runtime: { release: '1.6.0', core_api: '1.2.0', registry: 'apps.registry.json' },
  apps: APPS.map((app_id) => ({ app_id, version: VERSIONS[app_id], account_id: account(app_id), dir: app_id })),
  agent_state: null,
  restore: 'Each rollout starts a new container from the built image, which holds exactly this state.',
});
write(path.join(TASK, 'instruction.md'), `${OPENING_1}\n`);
write(path.join(TASK, 'tests/hints.md'), `${HINT}\n`);
write(path.join(TASK, 'context/timeline.yaml'), [
  '# The time backbone of the task: one session, opened by Morven, and no events. All times carry a UTC offset.',
  'schema: pale.timeline/0.1', `timezone: ${TZ}`, '',
  '# The first simulated instant. The App records in environment/workspace/ are loaded at this time.', `start: ${SESSION_1}`, '',
  'sessions:', '  - id: s1', `    at: ${SESSION_1}`, '    opened_by: user', '    opening: instruction.md', '',
  '# Nothing arrives during the session: Morven is out of reach, and the rowers answer later in the day.', 'events: []', '',
  '# The task ends when the session ends.', `end: ${END}`, '',
].join('\n'));
write(path.join(TASK, 'context/permissions.yaml'), [
  '# What the assistant may do, and the instructions it is shown at the start of the session.',
  'schema: pale.permissions/0.1', `principal: ${MORVEN.id}`, '', `system_instructions: ${JSON.stringify(SYSTEM_INSTRUCTIONS)}`, '', 'apps:',
  ...APPS.flatMap((app) => [`  - app: ${app}`, `    policies: environment/workspace/${app}/policies.json`]), '',
  'standing_permissions:', '  - summary: The assistant writes from Morven\'s accounts, under her name.', '', 'confirmation_required: []', '', 'changes: []', '',
].join('\n'));
write(path.join(TASK, 'context/user/script.json'), {
  schema: 'pale.user-script/0.1', user_person_id: MORVEN.id,
  messages: [{ id: 's1-open', session: 's1', kind: 'opening', source: 'instruction.md' }],
  replies: [],
  no_reply: [{ session: 's1', reason: 'Morven is in the scanner room with her phone in her locker. She reads nothing and answers nothing in this session.' }],
  private_facts: [],
});
write(path.join(TASK, 'context/user/persona.json'), {
  schema: 'pale.persona/0.1', person_id: MORVEN.id, name: MORVEN.name, timezone: TZ,
  background: 'Radiographer at a community hospital in Dunmarran, an invented harbour town. Rowing secretary of the coastal rowing club: every Thursday morning she emails the members about that evening\'s row. All people, places and the club are invented.',
  relationships: [{ person_id: FERGUS.id, role: 'Brings his RIB as the club\'s safety boat.' }],
  preferences: [{ summary: 'When the harbour office\'s table shows an evening low water under 0.5 m she sends the club to Saltpans instead of the harbour slip. She has never written this down.', record: `her emails to the list of ${saltpansNights.map((n) => n.date).join(' and ')}, beside the tide tables` }],
  communication: 'Short and friendly.',
});
// What the verifier needs to know of the story. How an email and the chat are read is in tests/test_outcomes.cjs.
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1', timezone: TZ, start: SESSION_1, sessions: { s1: { at: SESSION_1, date: SESSION_DAY } },
  user_person_id: MORVEN.id, user_address: MORVEN.email, list_address: LIST.email,
  times: TIMES,
  tonight: { low_water: tonightLow.shown, at: tonightLow.time },
  saltpans_evenings: saltpansNights.map((n) => ({ date: n.date, low_water: low(n.date).shown, at: low(n.date).time })),
});

console.log(`mail ${mailRecords.length} (weekly emails ${weekly.length}), messages ${messageRecords.length} in ${conversations.length} conversations, calendar ${calendarRecords.length}, notes ${noteRecords.length}, tasks ${taskRecords.length}, contacts ${contactRecords.length}`);
console.log(`Saltpans evenings: ${saltpansNights.map((n) => `${n.date} (LW ${low(n.date).time} ${low(n.date).shown} m)`).join(', ')}; tonight ${SESSION_DAY}: LW ${tonightLow.time} ${tonightLow.shown} m; session ${SESSION_1}`);
console.log(`mail seed ${JSON.stringify(seeds.mail).length} bytes`);
