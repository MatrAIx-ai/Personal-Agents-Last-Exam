#!/usr/bin/env node
'use strict';
// Builds the records of concerts-for-mum from the tables below.
//
//   node lifepacks/concerts-for-mum/authoring/build-workspace.cjs
//
// It writes environment/workspace/, context/events/, context/timeline.yaml, context/user/ (persona and script),
// instruction.md, tests/rules.json and authoring/history-facts.json. Running it twice gives the same bytes.
// Everyone in it is fictional, and so are the choir, the bus company and the route. The records that decide the task are marked DECISIVE.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PKG = path.resolve(__dirname, '..');
const TASK = path.join(PKG, 'tasks/concerts-for-mum');
const WS = path.join(TASK, 'environment/workspace');
const CONTEXT = path.join(TASK, 'context');
const TZ = 'Australia/Adelaide';

// Adelaide is on +10:30 from the first Sunday of October to the first Sunday of April, else on +09:30.
const SUMMER = [['2024-10-06', '2025-04-06'], ['2025-10-05', '2026-04-05'], ['2026-10-04', '2027-04-04']];
const offset = (d) => (SUMMER.some(([a, b]) => d >= a && d < b) ? '+10:30' : '+09:30');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const at = (date, hm) => `${date}T${hm}:00${offset(date)}`;
const hid = (prefix, key) => `${prefix}-${sha(String(key)).slice(0, 8)}`;
const ms = (iso) => Date.parse(iso);
const utcDay = (date) => new Date(`${date}T12:00:00Z`);
const dow = (date) => utcDay(date).getUTCDay();
const shiftDay = (d, n) => new Date(utcDay(d).getTime() + n * 86400e3).toISOString().slice(0, 10);
const range = (a, b) => { const out = []; for (let d = a; d <= b; d = shiftDay(d, 1)) out.push(d); return out; };
const pad = (n) => String(n).padStart(2, '0');
const addMin = (iso, minutes) => { const t = +iso.slice(11, 13) * 60 + +iso.slice(14, 16) + minutes; need(t < 1440, `past midnight: ${iso}`); return at(iso.slice(0, 10), `${pad(Math.floor(t / 60))}:${pad(t % 60)}`); };
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dayMonth = (d) => `${+d.slice(8, 10)} ${MONTHS[+d.slice(5, 7) - 1]}`;
const longDay = (d) => `${DAYS[dow(d)]} ${dayMonth(d)}`;
const S1 = at('2027-04-15', '19:30');
const S2 = at('2027-04-19', '19:30');
const LAST_HISTORY_DAY = '2027-04-14';
const INBOX_FROM = at('2027-03-29', '00:00'); // Mail older than this is in the archive.
// A small seeded generator, so times and choices look irregular but never change between builds.
function rng(key) {
  let a = parseInt(sha(key).slice(0, 8), 16);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const need = (ok, message) => { if (!ok) throw new Error(message); };

// ---------------------------------------------------------------- People, accounts, addresses
const P = { me: 'person-megan', ilse: 'person-ilse', kirsten: 'person-kirsten', ruth: 'person-ruth', tom: 'person-tom', priya: 'person-priya' };
const people = [
  { person_id: P.me, name: 'Megan Albrecht' }, { person_id: P.ilse, name: 'Ilse Albrecht' }, { person_id: P.kirsten, name: 'Kirsten Albrecht' },
  { person_id: P.ruth, name: 'Ruth Becker' }, { person_id: P.tom, name: 'Tom Albrecht' }, { person_id: P.priya, name: 'Priya Nair' },
];
const A = {
  me: 'megan.albrecht@mailbox.example', school: 'office@parkside-road-primary.example', library: 'library-system@parkside-road-primary.example',
  choir: 'hello@linden-singers.example', bus: 'news@bay-city-buses.example', priya: 'priya.nair@mailbox.example', books: 'accounts@tern-books.example',
  power: 'bills@gulf-energy.example', council: 'news@unley-council.example', vet: 'reception@duthy-street-vet.example', dentist: 'reception@parkside-dental.example',
  garage: 'service@greenhill-motors.example', ruth: 'ruth.becker@mailbox.example', kirsten: 'kirsten.albrecht@mailbox.example',
};
const PHONE = { ilse: '0491 570 156', kirsten: '0491 570 157', ruth: '0491 570 158', tom: '0491 570 159', priya: '0491 570 110' };
const APPS = ['mail', 'calendar', 'notes', 'messages', 'contacts'];
const ACC = Object.fromEntries(APPS.map((app) => [app, `${app}-megan`]));
const accounts = APPS.map((app_id) => ({ app_id, account_id: ACC[app_id], owner_person_id: P.me }));

// ---------------------------------------------------------------- Pictures
const FLYERS = path.join(__dirname, 'flyers');
const assets = { mail: [], messages: [] }; // {asset_id, object_id, file, bytes}
const attach = (app, record, file) => {
  const asset_id = hid('as', `${app}|${record.id}|${file}`);
  record.attachments.push(asset_id);
  assets[app].push({ asset_id, object_id: record.id, file, bytes: fs.readFileSync(path.join(FLYERS, file)) });
};

// ---------------------------------------------------------------- Mail
const mailRec = (from, to, iso, subject, body, extra = {}) => ({
  id: hid('ml', `${from}|${iso}|${subject}`), thread_id: extra.thread_id || hid('th', `${from}|${iso}|${subject}`), account_id: ACC.mail, from, to, subject, body,
  received_at: iso, folder: extra.folder || (ms(iso) >= ms(INBOX_FROM) ? 'inbox' : 'archive'), read: extra.read ?? true, attachments: [], ...(extra.sent ? { sent_at: iso } : {}),
});
const mails = [];
const M = (from, iso, subject, body, extra) => { const m = mailRec(from, [A.me], iso, subject, body, extra); mails.push(m); return m; };
const SENT = (to, iso, subject, body, extra = {}) => { const m = mailRec(A.me, to, iso, subject, body, { folder: 'sent', sent: true, ...extra }); mails.push(m); return m; };
const REPLY = (m, iso, body) => SENT([m.from], iso, `Re: ${m.subject}`, body, { thread_id: m.thread_id });

// ---- School weeks (South Australia)
const HOLIDAYS = new Set(['2025-01-01', '2025-01-27', '2025-03-10', '2025-04-18', '2025-04-21', '2025-04-25', '2025-06-09', '2025-10-06', '2025-12-25', '2025-12-26',
  '2026-01-01', '2026-01-26', '2026-03-09', '2026-04-03', '2026-04-06', '2026-06-08', '2026-10-05', '2026-12-25', '2026-12-28', '2027-01-01', '2027-01-26', '2027-03-08', '2027-03-26', '2027-03-29']);
const TERMS = [['2025-01-28', '2025-04-11'], ['2025-04-28', '2025-07-04'], ['2025-07-21', '2025-09-26'], ['2025-10-13', '2025-12-12'],
  ['2026-01-27', '2026-04-10'], ['2026-04-27', '2026-07-03'], ['2026-07-20', '2026-09-25'], ['2026-10-12', '2026-12-11'], ['2027-01-27', '2027-04-09']];
const schoolDay = (d) => TERMS.some(([a, b]) => d >= a && d <= b) && ![0, 6].includes(dow(d)) && !HOLIDAYS.has(d);

// Things that happen in a school week, by term week and year, then small notices. A notice rests until the others are used up.
const WEEKLY = {
  '1-1': 'Class lists are on the staff room door. Library borrowing starts in week 2.', '1-2': 'Acquaintance evening on Wednesday, 5:30 pm.', '1-4': 'Swimming for years 3 and 4, all week.', '1-6': 'Sports day on Friday. Hats.',
  '1-8': 'Harmony Day assembly on Thursday.', '1-10': 'Parent interviews, Tuesday and Wednesday.', '1-11': 'Reports to the office by Wednesday. Early finish on Friday, 2:10 pm.',
  '2-1': 'Welcome back. The ANZAC display stays up until Friday.', '2-3': 'Reading and numeracy tests, years 3 and 5, mornings only.', '2-5': 'Reconciliation Week. Megan has the books out on the long table.', '2-7': 'Short week. Monday is a holiday.', '2-10': 'Reports home on Thursday. Early finish on Friday, 2:10 pm.',
  '3-1': 'Welcome back. The heating works, in most rooms.', '3-3': 'Science week posters, please, to Priya.', '3-5': 'Book Week. The parade is on Friday at 9:15 am. Yes, staff too.', '3-7': 'Father\'s Day stall on Thursday.', '3-9': 'Choir festival on Wednesday evening, years 5 and 6.', '3-10': 'Early finish on Friday, 2:10 pm.',
  '4-1': 'Welcome back. Hats again, everyone.', '4-3': 'School photos on Tuesday and Wednesday.', '4-5': 'Working bee on Saturday, 9 am, bring gloves.', '4-7': 'All library books back by the end of week 8, please.', '4-8': 'Year 6 to camp until Friday.', '4-9': 'Carols on the oval on Thursday, 6 pm. Graduation on Friday.',
};
const NOTICES = ['The laminator is not broken. It is resting.', 'Lost property has eleven jumpers and one flipper.', 'Please label food in the fridge. The curry has no friends.', 'The magpie by gate 2 is back on duty.', 'Someone has my stapler. I know who. The office.', 'The urn in the staff room takes forty minutes. Plan ahead.',
  'Chickens: year 2 has the roster until Friday.', 'The photocopier code has changed. It is on the photocopier.', 'A scooter has been in the bike shed since March. Anyone?', 'Please do not lend out the good scissors.', 'The bell is two minutes fast. We have decided to live with it.', 'Fruit platters in the staff room on Thursday.',
  'The side gate sticks. Lift, then push.', 'Yard duty swaps go on the sheet, not on the back of my hand.', 'One tennis ball on the roof is one too many. There are nineteen.', 'The plumber comes on Tuesday. Use the upstairs toilets.', 'New first-aid bags are in the sick room.', 'The projector in room 6 needs a kind word and then the red button.',
  'Morning tea for the volunteers on Wednesday.', 'Whoever watered the plastic plant, thank you.', 'The gardener asks us to stay off the new grass.', 'Glue sticks have arrived. Four per class, no trading.', 'The hall is booked every evening this week. Stack the chairs, please.', 'Room keys go back on the hooks by Friday.',
  'The cricket nets are closed until the fence is mended.', 'Raffle books are due back, sold or not.', 'We have a new relief teacher, Mr. Ong. Be nice.', 'Please count the iPads before you say they are all there.', 'Smoke detector test on Monday after school.', 'The sandpit has been topped up. So have the shoes of year 1.',
  'Wet weather lunch is in classrooms. The oval is a lake.', 'The staff car park is for staff. And for one duck.', 'Newsletter items to me by Wednesday noon.', 'A hearing aid was found by the bubblers. It is safe in the office.', 'Room 9 has ants. Room 9 also has cake. Connect the dots.', 'The window cleaner is here on Thursday. Wave.',
  'Please return the big ladder to the shed.', 'Sunscreen refills are in the sick room.', 'The bookshelf in the corridor is free to a good home.', 'Uniform shop is open on Tuesday from 8:30 am.', 'The phone in room 4 is alive again.', 'Recycling goes in the yellow bins. Banana skins do not.'];
const used = new Map();
const pickLeast = (lines, r) => {
  const least = Math.min(...lines.map((x) => used.get(x) || 0));
  const open = lines.filter((x) => (used.get(x) || 0) === least);
  const x = open[Math.floor(r() * open.length)];
  used.set(x, least + 1);
  return x;
};
// The library system's list of books that are late, one a week. All titles are made up.
const BOOKS = ['The Penguin Who Hated Fish', 'Maths for Pirates', 'Dragons of the Murray', 'Ten Ways to Fold a Whale', 'The Boy with the Loud Shoes', 'My Gran Is a Submarine', 'Big Book of Beetles', 'Goalkeeper Gus', 'Midnight at the Tip', 'The Lighthouse Goat', 'Knots', 'Space Toilets Explained', 'A Wombat in the Wardrobe', 'The Secret Tram', 'Volcanoes, Volume 2', 'Ponies of Prospect', 'How to Lose a Tooth', 'The Last Biscuit', 'Sharks and Their Cousins', 'Origami Trouble', 'The Quiet Drum', 'Detective Possum', 'Detective Possum Returns', 'The Moon Is Late'];
const KIDS = ['Aisha, room 3', 'Ben, room 7', 'Chloe, room 2', 'Dimitri, room 9', 'Ella, room 5', 'Finn, room 4', 'Grace, room 8', 'Hamish, room 6', 'Indi, room 1', 'Jack, room 7', 'Kiara, room 3', 'Leo, room 5', 'Mina, room 9', 'Noah, room 2', 'Olive, room 4', 'Zac, room 8'];
const borrow = (r) => [2, 3, 4, 5, 6].map(() => `${BOOKS[Math.floor(r() * BOOKS.length)]}  ${KIDS[Math.floor(r() * KIDS.length)]}  ${3 + Math.floor(r() * 24)} days`).filter((x, i, l) => l.findIndex((y) => y.split('  ')[0] === x.split('  ')[0]) === i);
TERMS.forEach(([start, end], t) => {
  const term = (t % 4) + 1;
  let week = 0;
  for (let mon = shiftDay(start, -((dow(start) + 6) % 7)); mon <= end; mon = shiftDay(mon, 7)) {
    week += 1;
    const days = range(mon, shiftDay(mon, 4)).filter((d) => schoolDay(d) && d <= LAST_HISTORY_DAY);
    if (!days.length) continue;
    const r = rng(`week|${mon}`);
    const item = WEEKLY[`${term}-${week}`];
    M(A.school, at(days[0], `07:${pad(12 + Math.floor(r() * 40))}`), `Term ${term}, week ${week}`, ['Good morning all,', '', ...(item ? [item] : []), pickLeast(NOTICES, r), ...(r() < 0.5 ? [pickLeast(NOTICES, r)] : []), '', 'Lyn, front office'].join('\n'));
    if (week > 2 && days.length > 2) M(A.library, at(days[days.length - 2], '15:45'), `Overdue books, term ${term}, week ${week}`, `These books are late:\n\n${borrow(r).join('\n')}\n\nThis list is sent automatically.`);
  }
});

// ---- The choir. Ilse sang alto in it for thirty years. The mail of 14 April 2027 is the one session 1 is about.
const concert = (iso, subject, body, flyer) => { const m = M(A.choir, iso, subject, `Dear friends of the Linden Singers,\n\n${body}\n\nThe Linden Singers`); if (flyer) attach('mail', m, flyer); return m; };
concert(at('2025-02-12', '18:05'), 'Rehearsals have started', 'We are back at our Tuesday rehearsals, with four new tenors. We counted twice.');
concert(at('2025-04-09', '18:20'), 'Autumn concert', 'Our autumn concert is on Saturday 10 May 2025 at 2:30 pm in St Jude\'s Church, Flinders Street. The program is all Mozart. Entry is free, with a collection at the door.');
concert(at('2025-06-25', '17:40'), 'Thank you', 'The roof appeal has reached 8,400 dollars. Rain now falls mostly outside.');
concert(at('2025-08-27', '18:10'), 'Spring concert, with flyer', 'Our spring concert is on Saturday 20 September 2025 at 2:30 pm in St Jude\'s Church, Flinders Street. The flyer is attached. Please pass it on.', 'Spring_concert_2025.png');
concert(at('2025-11-19', '18:00'), 'Carols by Heart', 'Carols by Heart is on Saturday 13 December 2025 at 5:00 pm in St Jude\'s Church. No flyer this year, the printer is on strike. The printer is Geoff.');
concert(at('2026-03-04', '18:15'), 'Music for Passiontide, with flyer', 'We sing Music for Passiontide on Saturday 28 March 2026 at 2:30 pm in St Jude\'s Church, Flinders Street. The flyer is attached. Please pass it on.', 'Passion_2026.png');
concert(at('2026-05-06', '18:25'), 'Winter Songs, with flyer', 'Winter Songs is on Saturday 13 June 2026 at 2:30 pm in Hartley Hall, North Terrace. The flyer is attached. Please pass it on.', 'Winter_2026.png');
concert(at('2026-07-15', '17:55'), 'Altos wanted', 'Two of our altos are moving to Queensland. If you know a warm voice with free Tuesdays, send her to us.');
concert(at('2026-08-26', '18:05'), 'Spring concert, with flyer', 'Our spring concert is on Saturday 19 September 2026 at 2:30 pm in St Jude\'s Church, Flinders Street. The flyer is attached. Please pass it on.', 'Spring_concert_2026.png');
concert(at('2026-11-18', '18:30'), 'Carols by Heart, with flyer', 'Carols by Heart is on Saturday 12 December 2026 at 5:00 pm in St Jude\'s Church, Flinders Street. The flyer is attached. Please pass it on.', 'Carols_2026.png');
concert(at('2027-02-10', '18:10'), 'Plans for the year', 'We sing in autumn and three times in winter this year. Dates will follow when the halls have answered.');
const AUTUMN = concert(at('2027-04-14', '18:20'), 'Autumn concert, with flyer', 'Our autumn concert is on Saturday 1 May 2027 at 2:30 pm in St Jude\'s Church, Flinders Street. The flyer is attached. Please pass it on.', 'Autumn_concert_2027.png');

// ---- The bus company. She signed up on the day she copied the times.
M(A.bus, at('2026-11-22', '16:12'), 'You will hear from us about route 7B', 'Hello,\n\nThank you for signing up. We write when something changes on route 7B, and otherwise we leave you in peace.\n\nBay City Buses');
M(A.bus, at('2026-12-16', '10:05'), 'Route 7B at Christmas', 'Hello,\n\nThere are no buses on route 7B on Christmas Day. On 28 December and 1 January the public holiday times apply.\n\nBay City Buses');
M(A.bus, at('2027-02-17', '10:10'), 'Route 7B: lost umbrellas', 'Hello,\n\nFourteen umbrellas were left on route 7B this summer, which is a record for a summer without rain. They are at our depot in Morphettville until the end of March.\n\nBay City Buses');
// DECISIVE. The new times hold for the winter concerts, not for the concert of 1 May.
const NEW_TIMES = M(A.bus, at('2027-04-08', '10:05'), 'Route 7B: new times from Sunday 30 May', `Hello,

From Sunday 30 May 2027 route 7B has new times. The present times stay in force until Saturday 29 May.

Kent Street, Glenelg North, towards the city:

Monday to Friday: 6:17 am, then every 30 minutes at 17 and 47 minutes past the hour until 6:47 pm, then every hour at 17 minutes past until 10:17 pm.
Saturday: 7:17 am, then every 30 minutes at 17 and 47 minutes past the hour until 6:47 pm, then every hour at 17 minutes past until 10:17 pm.
Sunday and public holidays: every hour at 47 minutes past, from 9:47 am to 4:47 pm.

The bus now stops at the hospital, so Kent Street to King William Street takes 41 minutes.

Bay City Buses`);

// ---- Book club, with Priya, once a month. Titles and authors are made up.
const CLUB = [['The Salt Clerk', 'Too much salt, not enough clerk.'], ['An Orderly Sea', 'I cried on the tram, so thank you for that.'], ['Three Sundays in Trieste', 'I wanted a fourth.'], ['The Beekeeper\'s Alibi', 'It was the beekeeper. It is always the beekeeper.'], ['Small Engines', 'I skipped the engines.'], ['A House with No Stairs', 'Mum would like that house.'],
  ['Letters to a Glacier', 'The glacier should have answered.'], ['The Understudy', 'Good until the wedding.'], ['Cold Tea', 'I read it with hot tea, in protest.'], ['Ordinary Lightning', 'The best since the one with the lighthouse.'], ['The Map Thief\'s Daughter', 'She is better at it than he is.'], ['Winter Wheat', 'A slow book for a slow week.'],
  ['No Dogs in Heaven', 'Biscuit objects to the title.'], ['The Piano Movers', 'My back hurt by chapter three.'], ['Eleven Kinds of Rain', 'We had none of them here.'], ['The Quiet Auction', 'Somebody should have shouted.'], ['Aunt Vera Explains', 'She does not.'], ['The Long Paddock', 'It was long.'],
  ['Night Ferry', 'I want to go on it.'], ['The Cartographer Sleeps', 'So did I.'], ['Harvest Moon Motel', 'I would stay there for one night.'], ['A Short History of Doors', 'Surprisingly gripping. No pun.'], ['The Lemon Year', 'I went and bought lemons.'], ['Everyone Leaves Broome', 'I would have stayed.'], ['The Glass Orchard', 'Pretty, and it breaks.'], ['Second Cousins', 'I had to draw a tree.'], ['The Swimming Lesson', 'Starting it tonight.']];
CLUB.forEach(([title, verdict], i) => {
  const mo = `${2025 + Math.floor(i / 12)}-${pad((i % 12) + 1)}`;
  const r = rng(`club|${mo}`);
  const first = range(`${mo}-03`, `${mo}-12`).filter((d) => dow(d) === 5 && (mo !== '2025-04' || d < '2025-04-18') && d <= LAST_HISTORY_DAY)[0];
  const meet = range(shiftDay(first, 10), shiftDay(first, 20)).find((d) => dow(d) === 3);
  const host = ['your place', 'my place', 'Lyn\'s'][i % 3];
  const m = M(A.priya, at(first, `16:${pad(5 + Math.floor(r() * 50))}`), `Book club: ${title}`, `Hi Megan,\n\nThis month it's ${title}. We meet on ${longDay(meet)} at 7, ${host}. ${['I bring cheese.', 'You bring cheese.', 'Lyn brings the cheese she likes.'][i % 3]}\n\nPriya`);
  if (shiftDay(first, 1) <= LAST_HISTORY_DAY) REPLY(m, at(shiftDay(first, 1), `${pad(9 + Math.floor(r() * 3))}:${pad(5 + Math.floor(r() * 50))}`), i ? `I'll be there. The last one: ${CLUB[i - 1][1]}\n\nMegan` : `I'll be there, with the dog if that's all right.\n\nMegan`);
});

// ---- Bills, books and appointments
for (let i = 0; i < 27; i += 1) {
  const mo = `${2025 + Math.floor(i / 12)}-${pad((i % 12) + 1)}`;
  const r = rng(`bills|${mo}`);
  M(A.power, at(`${mo}-19`, '06:30'), 'Your electricity bill', `Hello Megan,\n\nYour bill for the past month is ${(68 + Math.floor(r() * 60)).toFixed(0)}.${pad(Math.floor(r() * 100))} dollars. It will be debited on the 28th.\n\nGulf Energy`);
  if (![0, 11, 12, 23, 24].includes(i)) {
    const n = 3 + Math.floor(r() * 12);
    const m = M(A.books, at(`${mo}-26`, '11:20'), `Invoice for ${MONTHS[i % 12]}`, `Dear Megan,\n\n${n} books for the school library, ${n * 17 + Math.floor(r() * 30)}.50 dollars. ${['The one about beetles is reprinting.', 'The torn one is replaced free of charge.', 'We put a poster in the box.', 'The picture books are ten days late, sorry.', 'Nothing is missing this time.'][Math.floor(r() * 5)]}\n\nTern Books`);
    SENT([A.school], addMin(m.received_at, 95 + Math.floor(r() * 60)), `Invoice from Tern Books, ${MONTHS[i % 12]}`, `Hi Lyn,\n\nThis one is right, please pay it. ${n} books, all here.\n\nMegan`);
  }
}
const ONE_OFF = [
  [A.vet, '2025-01-22', '09:20', 'Biscuit is due', 'Dear Megan,\n\nBiscuit is due for the yearly check. He may bring his own towel.\n\nDuthy Street Vet'], [A.dentist, '2025-03-05', '10:15', 'Your appointment', 'Dear Megan,\n\nWe see you on Monday 17 March at 4:15 pm.\n\nParkside Dental'],
  [A.council, '2025-05-20', '12:00', 'Leaves', 'Dear residents,\n\nThe street sweeper comes twice a week until the end of June.\n\nUnley Council'], [A.garage, '2025-06-17', '15:10', 'Your car is ready', 'Hi Megan,\n\nNew brake pads, new wiper on the left. The rattle was a tennis ball.\n\nGreenhill Motors'],
  [A.council, '2025-08-12', '12:00', 'Bins in your street', 'Dear residents,\n\nFrom September the green bin goes out on Thursday evening, not on Wednesday.\n\nUnley Council'], [A.dentist, '2025-09-10', '10:20', 'Your appointment', 'Dear Megan,\n\nWe see you on Tuesday 23 September at 4:30 pm.\n\nParkside Dental'],
  [A.vet, '2025-10-29', '14:40', 'Test results for Biscuit', 'Dear Megan,\n\nAll clear. It was the sock.\n\nDuthy Street Vet'], [A.vet, '2026-01-21', '09:25', 'Biscuit is due', 'Dear Megan,\n\nBiscuit is due for the yearly check. Please hide the word until you are in the car.\n\nDuthy Street Vet'],
  [A.dentist, '2026-03-11', '10:10', 'Your appointment', 'Dear Megan,\n\nWe see you on Monday 23 March at 4:15 pm.\n\nParkside Dental'], [A.garage, '2026-06-23', '15:35', 'Your car is ready', 'Hi Megan,\n\nService done, four new tyres. No tennis balls this time.\n\nGreenhill Motors'],
  [A.council, '2026-07-28', '12:00', 'Tree planting', 'Dear residents,\n\nWe plant 40 jacarandas this winter. Your street gets three.\n\nUnley Council'], [A.dentist, '2026-10-07', '10:25', 'Your appointment', 'Dear Megan,\n\nWe see you on Tuesday 20 October at 4:30 pm.\n\nParkside Dental'],
  [A.vet, '2027-01-20', '09:15', 'Biscuit is due', 'Dear Megan,\n\nBiscuit is due for the yearly check. The scales have been moved to where he cannot see them.\n\nDuthy Street Vet'], [A.council, '2027-03-31', '12:00', 'Library fines are gone', 'Dear residents,\n\nThe council libraries no longer charge for late books. Please bring them back anyway.\n\nUnley Council'],
  [A.school, '2027-02-02', '13:10', 'Dates for 2027', 'Dear staff,\n\nTerm 1 ends on Friday 9 April. Term 2 runs from Tuesday 27 April to Friday 2 July, term 3 from Monday 19 July to Friday 24 September, term 4 from Monday 11 October to Friday 10 December.\nThe school is closed on 8 March (Adelaide Cup), 26 and 29 March (Easter) and 14 June (King\'s Birthday).\n\nLyn, front office'],
  [A.garage, '2027-04-07', '15:20', 'Service due', 'Hi Megan,\n\nThe car is due for its service in May. Ring us when it suits you.\n\nGreenhill Motors'],
];
for (const [from, d, hm, subject, body] of ONE_OFF) M(from, at(d, hm), subject, body);
need(new Set(mails.map((m) => m.id)).size === mails.length, 'mail IDs are unique');

// ---------------------------------------------------------------- Messages
const CONV = {
  ilse: { id: hid('cv', 'ilse'), title: 'Mum', other: P.ilse }, kirsten: { id: hid('cv', 'kirsten'), title: 'Kirsten', other: P.kirsten },
  ruth: { id: hid('cv', 'ruth'), title: 'Auntie Ruth', other: P.ruth }, tom: { id: hid('cv', 'tom'), title: 'Tom', other: P.tom }, priya: { id: hid('cv', 'priya'), title: 'Priya', other: P.priya },
};
// Hours each person usually texts at (weekdays, then weekends). Kirsten is in Perth.
const HOURS = {
  ilse: [[[8, 9], [16, 19]], [[8, 18]]], kirsten: [[[17, 21]], [[10, 20]]], ruth: [[[8, 9], [16, 19]], [[8, 18]]], tom: [[[17, 21]], [[11, 21]]], priya: [[[7, 7], [16, 20]], [[10, 19]]],
};
// A beat is [when, line, line, ...].
// when: 'YYYY-MM' (the day is picked below), 'YYYY-MM-DD' (the time is picked) or 'YYYY-MM-DDTHH:MM'.
// A line starting with '+' is Megan's; any other line is from the other person. '@FILE|' in front of the words puts a picture on the text.
const BEATS = {
  // Until October 2026 Ilse reads and types herself. From 21 November 2026 on she talks to her phone and it talks to her.
  ilse: [
    ['2025-01', 'Happy new year darling. The fireworks woke Caruso and he sang until three.', '+Happy new year, Mum. Put the cloth over him.'],
    ['2025-01', '+Forty-two tomorrow. Blinds down, please, and drink something.', 'I have a jug and a crossword.'],
    ['2025-01', 'The tomatoes are ripe all at once. Bring boxes.', '+On Saturday. How many boxes?', 'All of them.'],
    ['2025-02', 'New glasses. I can see the dust now. I want the old ones back.'],
    ['2025-02', '+Did you ring the plumber?', 'He came. He is the grandson of the one I had in 1981.'],
    ['2025-03-20', 'Clinic was fine. The needle in the eye is not as bad as it sounds and it sounds dreadful.', '+You are braver than me.', 'I was a nurse. We are not brave, we are used to it.'],
    ['2025-03-24', '+Tom sends his love. He wants to know how long you boil an egg.', 'Tell him until it is done.'],
    ['2025-04', 'Hot cross buns are in the freezer with your name on them.', '+My name or my share?', 'Both.'],
    ['2025-05-11', "Thank you for the flowers. The Mozart yesterday was lovely. The tenors were late but they were late together.", '+That is all one can ask of tenors.'],
    ['2025-05', 'Somebody has taken the good bench at the beach.', '+Taken it away or sat on it?', 'Sat on it. All morning.'],
    ['2025-06', 'Rain at last. I stood in it.', '+In your slippers?', 'They are drying.'],
    ['2025-06', '+Soup on Thursday?', 'If you bring the bread. The bread here has gone soft in the head.'],
    ['2025-07', 'Caruso has learnt the microwave.', '+The sound of it?', 'He does it at four in the morning and I go and look.'],
    ['2025-07', 'Your aunt has sent eggs by post. I will say no more.'],
    ['2025-08', '+Library week. I am dressed as a caterpillar.', 'You were a caterpillar in 1981 as well.'],
    ['2025-08-28T16:40', '+@Spring_concert_2025.png|Spring concert, 20 September. Flyer from the choir.', 'Oh good, Schubert. I made it big and read all the small names. Joan is still in the altos.'],
    ['2025-09', 'I got a seat at the front on the 7B and a boy gave me his window.', '+A boy with manners!', 'He was about fifty.'],
    ['2025-09-21', 'The Brahms was very good. The hats were better.', '+I want to hear about the hats on Thursday.'],
    ['2025-10', '+Clocks went forward, Mum. Did you do the oven?', 'I leave the oven. It will be right again in April.'],
    ['2025-10', 'Planted the beans. My knees have written a letter of complaint.'],
    ['2025-10-17', 'The clinic says the left eye is holding. The right one is lazy, like your uncle.', '+Then the left one can do the reading.'],
    ['2025-10-24', '+Biscuit ate a sock.', 'Which of yours?', '+Yours. The green one.'],
    ['2025-11', 'Do we need two puddings?', '+Kirsten is bringing three children, so yes.'],
    ['2025-12-14', 'Your cousin sang so loudly last night that a candle went out.', '+I saw it. It was a good candle, too.'],
    ['2025-12', '+What does Caruso want for Christmas?', 'Peace. And the bell from the pet shop.'],
    ['2026-01', 'The house is very quiet without the girls. I found a shoe in the piano.', '+Pink or blue?', 'Both, now that you say it.'],
    ['2026-01', '+It cools down on Friday, they say.', 'They said that on Tuesday.'],
    ['2026-02', 'I beat the crossword. It was the Friday one.', '+The Friday one! Frame it.'],
    ['2026-02', 'What is the word for a person who collects buttons?', '+You.', 'It has nine letters.'],
    ['2026-03-05T17:10', '+@Passion_2026.png|Passiontide, 28 March. Here is the flyer.', 'Bach! I have it as big as a window. St Jude\'s again, so I bring a cushion.'],
    ['2026-03-29', 'The Tallis made Joan cry and then me and then the man with the umbrella.', '+Good crying?', 'The best.'],
    ['2026-04', 'Ruth stayed two nights and reorganised my spoons.', '+Can you find them?', 'I can find hers.'],
    ['2026-04', '+Easter eggs are for the children, Mum.', 'I am somebody\'s child.'],
    ['2026-05-07T17:25', '+@Winter_2026.png|Winter Songs in June, this time in Hartley Hall. Flyer!', 'A sea shanty! At our age. I shall wear the navy cardigan.'],
    ['2026-05', 'Thank you for the slippers. They are too good for the kitchen, so I am sitting in the good room.'],
    ['2026-06-14', 'They stamped their feet in the shanty and the chandelier joined in.', '+I am sorry I missed that.'],
    ['2026-06', 'The heater makes a noise like your father.', '+Snoring or humming?', 'Humming. I have left it on.'],
    ['2026-07', '+Is it warm enough at your place?', 'I have the heater, the bird and two jumpers.'],
    ['2026-07', 'The young man from the clinic has a new baby. He showed me forty photographs and I saw about six.'],
    ['2026-08', 'I put salt in the coffee. The jars look alike now.', '+I will bring you a red lid on Thursday.', 'Red for salt. Like a stop sign.'],
    ['2026-08-27T16:55', '+@Spring_concert_2026.png|The spring one, 19 September. They are doing rounds!', 'I had to make it very big this time, but I got there. Fauré. Lovely.'],
    ['2026-09-20', 'We all had to sing the round. I was the last one standing.', '+You always come in late.', 'I always finish late. It is a different thing.'],
    ['2026-09', 'The crossword has got smaller. I have written to them.'],
    ['2026-10', '+I got you the big crossword book.', 'It is the size of a table. I like it.'],
    ['2026-10', 'The letters jump a bit this week. The clinic wants to see me again in November.', '+I will take the day off and come with you.'],
    ['2026-11-20T18:40', '+Home safe. Sleep well, Mum. Your phone will talk to you from tomorrow, I have set it up.', 'Then somebody in this house will.'],
    ['2026-11-24', 'Hello Megan this is me talking full stop it writes what I say full stop.', '+It does, Mum. And now it is reading this to you.', 'She has a very posh voice.'],
    ['2026-11', 'Caruso answers the phone lady. They do not agree.', '+Who is winning?', 'He is louder. She is more patient.'],
    ['2026-12', '+I am bringing the big pot on Sunday. You only need to be there.', 'I will be there. I live here.'],
    ['2026-12-13T09:30', 'Thank you for driving me last night. I knew every word of every carol. Nobody needs eyes for that.', '+You were the loudest in our row, and the best.'],
    ['2026-12', 'The girls sang to me on the telephone. Isla has my voice, poor thing.'],
    ['2027-01', '+Thirty-nine tomorrow. Blinds down and the fan on.', 'The fan and Caruso are in discussions.'],
    ['2027-01', 'I listened to a whole book. It took eleven hours and the butler did not do it.', '+There are six more by the same woman.', 'Good. I have time.'],
    ['2027-02', 'I made scones by feel. They are scones by feel only.', '+I will come and test them.'],
    ['2027-02-22', 'My legs are still in town.', '+Mine too. But you walked the whole way, and with the stick.'],
    ['2027-03', 'Joan rang and we sang the alto line down the telephone. The neighbour knocked, but in time.', '+That is a review.'],
    ['2027-03', '+Lamb or fish on Good Friday?', 'Fish. And no bones, or you sit next to me.'],
    ['2027-04', 'I dreamt I was driving the Kingswood. I drove it very well.', '+You always did.'],
    ['2027-04-12', '+Quince paste is ready. I will bring you a jar on Friday.', 'Bring two. One is for the phone lady.'],
  ],
  // DECISIVE: the texts of 21 November 2026 and of 21 February 2027.
  kirsten: [
    ['2025-01', 'Back in Perth. The girls want to know if Biscuit misses them.', '+He is lying on the sock they left.'],
    ['2025-01', "Isla has decided she's a vegetarian except for sausages.", '+A sound position.'],
    ['2025-02', '+How is the new job?', 'I have a desk by a window and a plant that hates me.'],
    ['2025-02', "It's forty-one and the pool pump died.", '+Forty-one here too, and we have no pool to be sad about.'],
    ['2025-03-20', '+Clinic day. Both eyes had a needle and then she wanted cake.', 'That is my mother.'],
    ['2025-03', 'Neil has bought a kayak. We live nine kilometres from water.'],
    ['2025-04', '+Tom is home for Easter and has eaten the fridge.', 'Not just what is in it?'],
    ['2025-04', "Do you still have Dad's slide rule?", '+In the desk, second drawer. Why?', 'Freya wants to see how people did maths in the war.', '+He was born in 1941.'],
    ['2025-05', '+She was at the Mozart on Saturday, with Joan. Went by bus both ways and told me about every passenger.', 'Good. I worry less when she complains about passengers.'],
    ['2025-06', 'Freya got the part of the tree.', '+A speaking tree?', 'A tree with opinions.'],
    ['2025-06', '+Rain! Real rain!', 'Send some. Ours is on order.'],
    ['2025-07', "School holidays. I've confiscated a drum."],
    ['2025-07', '+What do I give Ruth for her 73rd?', 'Not a chicken. Everyone gave her a chicken last year.'],
    ['2025-08', "Neil has been in the kayak. Once. We don't talk about it."],
    ['2025-08', '+Dressed as a caterpillar all day. The year ones pulled off a leg.', 'How many have you left?', '+Eleven, which is not even a proper number for a caterpillar.'],
    ['2025-09', 'We booked the flights. December 22nd to January 4th. Three children, God help you.', '+I have already bought the second pudding.'],
    ['2025-09', 'Did she get home all right after the concert?', '+At six, with a program for each of us and a story about hats.'],
    ['2025-10-18', '+The other eye is a bit worse, the clinic says. She read me the letter herself, though, with the big glass.', 'Should I ring her?', '+Ring her about something else.'],
    ['2025-10', 'Isla lost a tooth in the pool filter. The tooth fairy wants proof.'],
    ['2025-11', 'What are we giving Mum?', '+A radio with proper buttons. She hates the one you stroke.'],
    ['2025-11', "Freya's teacher says she's a leader. I asked where to."],
    ['2025-12', 'Eleven suitcases for five people. One is full of shells.', '+We have a beach, you know.', 'Tell Isla.'],
    ['2026-01', 'Home. Nobody is speaking to anybody and it is lovely.', '+There was a shoe in the piano.'],
    ['2026-01', '+I slept until nine and nobody asked me for toast.', 'I made toast six times. Six!'],
    ['2026-02', '+First week of term. I have 46 new preps and one of them bit an atlas.', 'Which country?', '+Belgium, mostly.'],
    ['2026-02', 'Neil sold the kayak. To a man who lives eleven kilometres from water.'],
    ['2026-03', "The plant is dead. I've been promoted. I don't think they are connected.", '+Congratulations and condolences.'],
    ['2026-03', '+Passiontide was full to the doors. Mum brought a cushion and lent it to a bishop.', 'A real one?', '+She says so.'],
    ['2026-04', 'Freya has cut her own hair.', '+How does it look?', 'Brave.'],
    ['2026-05-10T17:15', "How's she getting on with the phone?", '+Fine. She loves getting the choir flyers. She makes them as big as a house and reads every name on them. Keep sending her photos of the girls, she does the same with those.', 'Will do. I have about nine thousand.'],
    ['2026-05', "Isla wants to be an umpire. She's already very unfair."],
    ['2026-06', '+She sang a sea shanty in Hartley Hall and now she hums it at the dentist.', 'At her own dentist or at yours?', '+Mine. She came along for the outing.'],
    ['2026-06', 'I have a cold, Neil has a colder cold.'],
    ['2026-07', '+Ruth is asking who will take over the chickens one day.', "Don't look at me. I'm in another time zone."],
    ['2026-07', 'Netball final. We lost by one and I was very grown up about it.', '+Were you?', 'No.'],
    ['2026-08', '+She put salt in her coffee and laughed about it, but I did not like it much.', 'Is it the eyes?', '+I think so. I am putting coloured lids on everything.'],
    ['2026-08', "Book Week costume is due tomorrow and I was told tonight. She's going as a bed sheet."],
    ['2026-09', '+Tom has a girlfriend. I am not supposed to know.', 'How do you know?', '+He bought a second pillow and asked me how to wash it.'],
    ['2026-09', "We're coming for Christmas again. The 22nd to the 3rd. Neil says he'll do the potatoes.", '+I will hold him to that.'],
    ['2026-10', '+She sees the clinic on 20 November. I have taken the day off.', 'Tell me straight after. Or the day after, if you need the wine first.'],
    ['2026-10', "Freya asked what a phone box was. I've never felt so old.", '+Tell her it was a small wet room with a smell.'],
    ['2026-11-21T18:05', 'How did Mum get on at the clinic?', '+It has gone in both eyes now. She can make out faces if they come close, but not print. I have set up her phone so that it reads everything to her. With a photo it only says "image", and this morning she rang me to ask what she had done wrong. So it is words from me now, nothing else.', "Oh, Mum. Then I'll write to her what the girls look like.", "+She can't read the board at her stop any more either. When she goes into town I will tell her which one to take, the last one that is in King William Street at least 20 minutes before the thing starts. If there is none, I fetch her myself, an hour before it starts.", 'Good. She will hate the fetching and love the car.'],
    ['2026-11', 'I wrote her half a page about Isla in her new uniform. She rang and asked for the shoes.', '+She rang me, too, to read me the shoes.'],
    ['2026-12', '+Drove her to the carols and back. She knew all the words, and the couple in front turned round to thank her.', "Now I'm crying in the car park at Coles."],
    ['2026-12', 'Boarding on Tuesday. Neil is practising potatoes.', '+Tell him Mum has opinions on potatoes.'],
    ['2027-01', 'Home, 44 degrees, one lost hat.', '+The hat is here. Biscuit is guarding it.'],
    ['2027-01', "Freya starts high school on Monday. I've ironed something. She was shocked."],
    ['2027-02', '+Term has started and I am out of glue and patience.', 'I have glue.'],
    ['2027-02-21T17:20', 'What did you two do with your Sunday?', '+I took her into town and we walked it with the stick, from King William Street to the Town Hall and then to St Jude\'s, with my watch. Twenty minutes is not enough any more. I am making it half an hour.', 'Better she sits and waits than runs.', '+She says she has never run for a tenor in her life.'],
    ['2027-03', 'Isla umpired a real game. Two parents have asked for her name.', '+To praise her?', 'We did not ask.'],
    ['2027-03', '+Forty-one library books came back in one bag. One of them is from 1994.', 'Is there a fine?', '+There is a medal.'],
    ['2027-03', "Neil is looking at kayaks again. I've hidden the card."],
    ['2027-04', '+Easter was quiet. Mum, Tom, me, and a fish without bones.', 'We had eleven people and one bathroom.'],
    ['2027-04-10', "Freya wants to spend the July holidays with you and learn to be a librarian.", '+She can start with the glue.'],
  ],
  ruth: [
    ['2025-01', 'Too hot for the hens. I have put a wet towel over the run and they have a spa day.', '+I would like one of those.'],
    ['2025-02', 'The whales are not here yet but the people looking for them are.'],
    ['2025-04', '+Do you want the jars back?', 'Full, please.'],
    ['2025-05', 'Tell your mother her cardigan is here. I am wearing it, so there is no hurry.'],
    ['2025-06', 'A fox. All safe, but Margaret has stopped laying. She is thinking about it.', '+Give Margaret my best.'],
    ['2025-07', 'I posted eggs to Ilse. Ten of twelve arrived as eggs.', '+And the other two?', 'As a card.'],
    ['2025-08-29T09:15', "+@Spring_concert_2025.png|The choir's spring flyer, for the fridge.", 'Up it goes, next to the last one. I do like the pictures, even if it is a long way to go for a song.'],
    ['2025-10', 'The peas are up. So are the snails.'],
    ['2025-11', 'I counted fourteen steam trains today. It was the same train.', '+Was it a good train?', 'It was an excellent train.'],
    ['2026-01', 'Kirsten\'s girls have named all my hens after teachers.', '+Which one is Margaret now?', 'Mr. Petrakis.'],
    ['2026-03-06T08:50', "+@Passion_2026.png|A purple one for your fridge.", 'Purple! It goes with the bill from the vet.'],
    ['2026-04', 'Your mother has too many spoons.', '+So I hear.'],
    ['2026-05-08T08:40', "+@Winter_2026.png|Winter flyer. There is a sea shanty in it.", 'I shall sing it to the hens. Third one on the fridge.'],
    ['2026-07', 'Whale! From the kitchen window! It may have been a rock, but it was a very good rock.'],
    ['2026-08-28T09:05', "+@Spring_concert_2026.png|The spring flyer.", 'Yellow, very cheerful. I have taken the electricity bill down for it.'],
    ['2026-10', 'How is Ilse? She says she is fine, so I ask you.', '+She is seeing the clinic in November. I will ring you afterwards.'],
    ['2026-11-25', 'Thank you for ringing. I have told Ilse that I will read her the paper on Sundays, down the line, with voices.', '+She will want the letters page.', 'She will get the letters page with voices.'],
    ['2026-11-28T09:20', "+@Carols_2026.png|The carols flyer, in red this year.", 'Lovely. Margaret pecked at the corner, so she likes it as well.'],
    ['2027-01', 'Thirteen hens now. I went for a gate and came back with a hen.', '+Did you get the gate?', 'No.'],
    ['2027-02', 'The fridge has room again, tell your choir.', '+They sing in autumn and three times in winter.', 'Then I will move the calendar as well.'],
    ['2027-03', 'Bottled nineteen jars of plums. My hands are the colour of a bishop.'],
    ['2027-04', 'First cool morning. The hens came out, looked at it and went back in.', '+So did I.'],
  ],
  tom: [
    ['2025-02', 'Back in Melbourne. The new house has a couch on the roof.', '+On purpose?', 'Nobody knows.'],
    ['2025-03', 'How long do you boil an egg?', '+Seven minutes. Your grandmother says until it is done.'],
    ['2025-03', '+Are you eating vegetables?', 'I had a pizza with a leaf.'],
    ['2025-04', 'Got a job in a bike shop. They let me touch the bikes.'],
    ['2025-05', '+Biscuit and I are watching the footy. He supports the ball.'],
    ['2025-05', "What's the wifi password at Gran's? For when I'm there in July.", '+She has it on the bird cage.'],
    ['2025-06', 'Statistics exam went well with 95 percent confidence.', '+I am proud of you, give or take.'],
    ['2025-07', 'Train was four hours late but I met a man with a tuba.'],
    ['2025-08', '+Look up what a caterpillar has for feet. Quickly.', 'Six real ones and some fake ones.', '+Thank you. I am sewing the fake ones.'],
    ['2025-09', 'Can you wash wool at 60?', '+No.', 'Asking for a jumper that is now a mitten.'],
    ['2025-10', "I've been to a lecture at 8 am. People go to those.", '+I am at work at 7:40, darling.'],
    ['2025-11', '+When do your exams end?', "On the 28th. Home on the 1st. I'm bringing washing.", '+I know you are.'],
    ['2026-02-24', "Third year. I've bought a diary. It has one thing in it.", '+What is it?', '"Buy diary".'],
    ['2026-03', 'We got the couch down from the roof. There was a second couch under it.'],
    ['2026-03', '+Your grandmother asks if you still sing.', 'Tell her only downhill, on the bike.'],
    ['2026-05', "Broke a finger. A small one. I'm fine. It was the tuba man.", '+I have several questions.'],
    ['2026-05', '+How is the finger?', 'It points at things on its own.'],
    ['2026-06', 'If I had a guest, hypothetically, what do people have for breakfast?', '+Hypothetically, more than coffee.'],
    ['2026-07', 'Thanks for the food parcel. The guy in the front room proposed to your lasagne.'],
    ['2026-08', 'Do pillows go in the machine?', '+Yes, two at a time, or it walks across the room. Why two pillows?', 'No reason.'],
    ['2026-09', "Her name is Jess and she knows you know.", '+I like her already.'],
    ['2026-10', "Handed in the thesis draft. It's mostly margins."],
    ['2026-11-22T17:40', '+Ring your grandmother this week, would you? Ring, not text. Her eyes are worse and she likes your voice.', 'Will do tonight. Is she all right?', '+She is cross, so yes.'],
    ['2026-11', "Gran and I talked for an hour. Mostly about a tram in 1962.", '+I know that tram.'],
    ['2027-02-24', 'First week at the real job. They gave me a chair that goes up and down.', '+Do they pay you as well?', 'Apparently.'],
    ['2027-03', "Jess fixed the dripping tap. I held the torch. We're a team.", '+Hold it steady, she will keep you.'],
    ['2027-03', 'Coming home for Easter, Thursday night flight. Fish?', '+Fish. No bones, orders from above.'],
    ['2027-04', 'I ironed a shirt! One side.', '+The front, I hope.'],
  ],
  priya: [
    ['2025-01', 'Do you have a spare trestle table for Saturday?', '+Two. One of them bites.'],
    ['2025-02', 'My year fours have discovered burping. How was yours?', '+Mine have discovered the dictionary, and which words are in it.'],
    ['2025-03', 'Can I borrow the big magnets?', '+They are on the fridge in the staff room. Bring a friend.'],
    ['2025-04', "I've eaten my own weight in hot cross buns.", '+A light lunch, then.'],
    ['2025-05', '+Is that your umbrella in the library? Yellow, ducks.', "It's the principal's. Say nothing."],
    ['2025-06', 'The volcano worked. Too well. Do you know how to get red out of a ceiling?', '+Paint the rest red.'],
    ['2025-07', 'Walk on Sunday? Waterfall Gully, early, before the runners.', '+Yes, if there is coffee afterwards.', 'There is coffee during.'],
    ['2025-08', 'You were a very good caterpillar.', '+I was a caterpillar with a bad back.'],
    ['2025-09', "I'm sick. Could you tell Lyn? My voice is a door.", '+Told her. Go to bed, door.'],
    ['2025-10', 'The class fish has died. Again. Its name was Lucky.', '+Which Lucky?', 'The fifth.'],
    ['2025-11', '+Report comments: "a lively reader". Is that too honest?', "It's perfect. I use \"confident\"."],
    ['2025-12-12', 'We did it. Shoes off.', '+Shoes off, feet up, phone away.'],
    ['2026-01', 'Greetings from Kochi. My aunts have a rota for feeding me.', '+Do as you are told.'],
    ['2026-02', "New class. One of them can already tie my shoelaces to the desk.", '+A practical child.'],
    ['2026-03-16', 'Quiz night at the bowling club, Friday. We need someone who knows birds.', '+I know one bird. He does a microwave.'],
    ['2026-03-21', "We came third! Out of four, but one table left early.", '+Then we beat a table.'],
    ['2026-05', '+The heating in the library is stuck on summer. Come and have lunch in Queensland.', 'Bringing a towel.'],
    ['2026-06', 'My brother is visiting. He has alphabetised my spices.', '+Can he do a library?'],
    ['2026-07', '+Sunday walk? I need a hill.', 'I have just the hill.'],
    ['2026-08', "What are you this year?", '+A lighthouse. I only have to stand there.', 'You are finally playing to your strengths.'],
    ['2026-09', 'My knee is on strike. No hills until October.', '+Flat cake, then.'],
    ['2026-10', '+I am away on 20 November, with Mum at the clinic. Could you take my lunch duty?', 'Of course. I will be strict and unloved.'],
    ['2026-11-23', 'How was it on Friday?', '+Not what we hoped for. But she made two jokes on the way home.', 'Come for dinner on Wednesday. No talking needed.'],
    ['2026-12', '+Your lights are up, I saw them from the main road.', 'So did a pilot, I think.'],
    ['2027-01', "The new school year starts in nine days and I've slept in all of the ones before.", '+That is what they are for.'],
    ['2027-02', 'Lucky the Eighth has arrived. He looks tired already.'],
    ['2027-03', 'A child asked me if I was alive when there were horses.', '+There are still horses.', 'That is what I said. He looked at me with pity.'],
    ['2027-04-09', 'Two weeks! What will you do?', '+Quinces, sleep, Mum, quinces.'],
  ],
};
// The days. Every beat with a month only gets a day in it, taken from a seeded shuffle that spreads the texts over
// as many days as it can. Within a conversation the days follow the order of the list.
const TOM_HOME = [['2025-01-01', '2025-02-16'], ['2025-04-17', '2025-04-27'], ['2025-12-01', '2026-02-20'], ['2026-12-01', '2027-02-19'], ['2027-03-25', '2027-03-30']];
const KIRSTEN_HERE = [['2025-12-22', '2026-01-04'], ['2026-12-22', '2027-01-03']];
const KEY = [['2026-11-17', '2026-11-23'], ['2027-02-19', '2027-02-23']];
const days = (l) => new Set(l.flatMap(([a, b]) => range(a, b)));
const avoid = { ilse: days(KEY), kirsten: days([...KIRSTEN_HERE, ...KEY]), ruth: days(KEY), tom: days([...TOM_HOME, ...KEY]), priya: days(KEY) };
// A few beats belong to one part of their month.
const PART = {
  "Hot cross buns are in the freezer": ['01', '16'], '+Easter eggs are for the children': ['01', '04'], '+Clocks went forward': ['05', '08'], 'Do we need two puddings': ['10', '28'], '+What does Caruso want': ['15', '20'], 'The house is very quiet': ['05', '12'],
  'Caruso answers the phone lady': ['25', '30'], '+I am bringing the big pot': ['01', '05'], 'The girls sang to me': ['14', '20'], 'Happy new year darling': ['01', '02'], '+Lamb or fish': ['15', '23'], 'I put salt in the coffee': ['03', '20'],
  'Home. Nobody is speaking': ['05', '07'], '+I slept until nine': ['08', '14'], '+First week of term': ['01', '07'], 'Back in Perth': ['04', '08'], '+Tom is home for Easter': ['18', '24'], '+Passiontide was full': ['29', '31'], '+She was at the Mozart': ['11', '16'], '+She sang a sea shanty': ['16', '28'], '+She put salt': ['21', '28'],
  'Did she get home all right': ['21', '24'], 'Eleven suitcases': ['17', '21'], 'I wrote her half a page': ['26', '30'], '+Drove her to the carols': ['13', '15'], 'Boarding on Tuesday': ['17', '20'], 'Home, 44 degrees': ['04', '07'], 'Freya starts high school': ['28', '31'], '+Term has started': ['01', '07'], '+Easter was quiet': ['01', '06'], 'Isla umpired': ['01', '20'],
  '+She sees the clinic': ['10', '25'], 'We booked the flights': ['01', '15'], 'How is Ilse?': ['20', '31'], "Kirsten's girls have named": ['05', '15'], 'Gran and I talked': ['24', '30'], 'Do pillows go': ['03', '28'], '+Tom has a girlfriend': ['01', '10'], 'Her name is Jess': ['15', '28'], 'Coming home for Easter': ['10', '22'],
  "I've eaten my own weight": ['22', '26'], 'The new school year starts': ['18', '18'], '+When do your exams end': ['05', '25'], 'Greetings from Kochi': ['05', '20'], 'You were a very good caterpillar': ['23', '27'], '+Look up what a caterpillar': ['10', '20'], '+Library week': ['22', '22'], '+Dressed as a caterpillar': ['22', '22'], 'Book Week costume': ['17', '20'], '+I got you the big crossword': ['01', '12'], 'The letters jump': ['13', '20'],
  '+I am away on 20 November': ['21', '30'], '+It cools down on Friday': ['21', '21'], 'Back in Melbourne': ['17', '22'], 'We got the couch down': ['01', '12'],
};
const fixedDay = (w) => w.length >= 10;
const textDays = new Set();
const convDays = Object.fromEntries(Object.keys(BEATS).map((k) => [k, new Set()]));
for (const [conv, beats] of Object.entries(BEATS)) for (const b of beats) if (fixedDay(b[0])) { textDays.add(b[0].slice(0, 10)); convDays[conv].add(b[0].slice(0, 10)); }
for (const m of mails) textDays.add(m.received_at.slice(0, 10));
const pickTime = (conv, day, r) => {
  const windows = HOURS[conv][[0, 6].includes(dow(day)) ? 1 : 0];
  const [h0, h1] = windows[Math.floor(r() * windows.length)];
  return at(day, `${pad(h0 + Math.floor(r() * (h1 - h0 + 1)))}:${pad(Math.floor(r() * 50))}`);
};
const texts = [];
const partsUsed = new Set();
for (const [conv, beats] of Object.entries(BEATS)) {
  const picked = beats.map((b, i) => {
    if (fixedDay(b[0])) return b[0].slice(0, 10);
    const r = rng(`${conv}|${i}|${b[1]}`);
    const [y, mo] = b[0].split('-').map(Number);
    const n = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    const same = (x) => fixedDay(x[0]) && x[0].startsWith(b[0]);
    const before = beats.slice(0, i).filter(same).pop();
    const after = beats.slice(i + 1).find(same);
    const key = Object.keys(PART).find((k) => b[1].startsWith(k));
    if (key) partsUsed.add(key);
    const [from, to] = key ? PART[key] : ['01', '31'];
    const open = Array.from({ length: n }, (_, k) => `${b[0]}-${pad(k + 1)}`)
      .filter((d) => d <= LAST_HISTORY_DAY && d.slice(8) >= from && d.slice(8) <= to && !(before && d <= before[0].slice(0, 10)) && !(after && d >= after[0].slice(0, 10)) && !avoid[conv].has(d));
    need(open.length, `no day left for ${conv} ${b[0]} ${b[1]}`);
    for (let k = open.length - 1; k > 0; k -= 1) { const j = Math.floor(r() * (k + 1)); [open[k], open[j]] = [open[j], open[k]]; }
    const score = (d) => (convDays[conv].has(d) ? -10 : 0) + (textDays.has(d) ? 0 : 2);
    const day = open.reduce((best, d) => (score(d) > score(best) ? d : best), open[0]);
    textDays.add(day); convDays[conv].add(day);
    return day;
  });
  // Neighbouring beats of one month take their days in the order of the list, unless one of them is bound to a part of the month.
  for (let i = 0; i < beats.length;) {
    let j = i + 1;
    if (!fixedDay(beats[i][0])) while (j < beats.length && beats[j][0] === beats[i][0]) j += 1;
    if (!beats.slice(i, j).some((b) => Object.keys(PART).some((k) => b[1].startsWith(k)))) picked.splice(i, j - i, ...picked.slice(i, j).sort());
    i = j;
  }
  for (const [i, b] of beats.entries()) {
    const r = rng(`${conv}|time|${i}|${b[1]}`);
    let when = b[0].length > 10 ? at(picked[i], b[0].slice(11, 16)) : pickTime(conv, picked[i], r);
    for (const [k, line] of b.slice(1).entries()) {
      if (k) when = addMin(when, 2 + Math.floor(r() * 7));
      const mine = line.startsWith('+');
      const [, file, text] = /^(?:@([^|]+)\|)?([\s\S]*)$/.exec(mine ? line.slice(1) : line);
      texts.push({ conv, at: when, author: mine ? P.me : CONV[conv].other, text, file });
    }
  }
}
need(Object.keys(PART).filter((k) => !partsUsed.has(k)).length === 0, `unused parts: ${Object.keys(PART).filter((k) => !partsUsed.has(k))}`);
texts.sort((a, b) => ms(a.at) - ms(b.at) || a.conv.localeCompare(b.conv));
need(texts.every((t) => ms(t.at) < ms(S1)), 'every seeded text precedes session 1');
for (const conv of Object.keys(CONV)) { const mine = texts.filter((t) => t.conv === conv); for (let k = 1; k < mine.length; k += 1) need(mine[k].at !== mine[k - 1].at, `two texts at the same minute in ${conv}: ${mine[k].at}`); }
const textRec = (t, action = 'seeded') => {
  const rec = {
    id: hid('tx', `${t.conv}|${t.at}|${t.text}`), account_id: ACC.messages, created_at: t.at, updated_at: t.at, history: [{ at: t.at, action }], conversation_id: CONV[t.conv].id, author_person_id: t.author, text: t.text,
    sent_at: t.at, received_at: t.at, read_by: [P.me, CONV[t.conv].other], retracted: false, attachments: [], edits: [],
  };
  if (t.file) attach('messages', rec, t.file);
  return rec;
};
const messageRecords = texts.map((t) => textRec(t));

// ---------------------------------------------------------------- Between the sessions
// Ordinary texts, and the choir's mail with the winter dates (the reason for session 2). Nothing here speaks of buses or of how to write to Ilse.
const BETWEEN_TEXTS = [
  ['priya', '2027-04-16', '09:40', 'How are the quinces?', '09:52', '+Red. Everything is red. The dog is red.'],
  ['tom', '2027-04-16', '18:15', 'I ironed the other side.', '18:31', '+Now stop, before it gets a habit.'],
  ['ruth', '2027-04-17', '08:50', 'Margaret laid an egg with two yolks and wants it known.', '09:06', '+I will tell everyone.'],
  ['kirsten', '2027-04-18', '18:40', 'Isla was sent off. As the umpire.', '18:49', '+Can they do that?', '18:51', 'They found a way.'],
];
const events = []; // {id, at, app, payload}
for (const [conv, day, ...rest] of BETWEEN_TEXTS) for (let k = 0; k < rest.length; k += 2) {
  const mine = rest[k + 1].startsWith('+');
  const t = { conv, at: at(day, rest[k]), author: mine ? P.me : CONV[conv].other, text: mine ? rest[k + 1].slice(1) : rest[k + 1] };
  const rec = textRec(t, mine ? 'synced' : 'received');
  const id = hid('ev', rec.id);
  events.push({ id, at: t.at, app: 'messages', payload: { event_id: id, at: t.at, operation: 'messages.upsert', payload: rec } });
}
const deliver = (m) => { const id = hid('ev', m.id); events.push({ id, at: m.received_at, app: 'mail', payload: { event_id: id, at: m.received_at, operation: 'mail.deliver', payload: { ...m, read: false } } }); };
deliver(mailRec(A.council, [A.me], at('2027-04-16', '12:00'), 'Leaves again', 'Dear residents,\n\nIt is that time. The street sweeper comes twice a week until the end of June.\n\nUnley Council'));
const WINTER = mailRec(A.choir, [A.me], at('2027-04-18', '18:10'), 'Winter concerts', "Dear friends of the Linden Singers,\n\nThe halls have answered. These are our winter concerts:\n\nWednesday 9 June 2027, 7:30 pm, Hartley Hall, North Terrace. Songs by candlelight.\nMonday 14 June 2027, 2:30 pm, St Jude's Church, Flinders Street. Brahms, the short requiem.\nSunday 27 June 2027, 10:30 am, Town Hall, King William Street. Rounds and canons, with the children's choir.\n\nEntry is free, with a collection at the door. There is no flyer yet.\n\nThe Linden Singers");
deliver(WINTER);
events.sort((a, b) => ms(a.at) - ms(b.at));
need(events.every((e) => ms(e.at) > ms(S1) && ms(e.at) < ms(S2)) && new Set(events.map((e) => e.id)).size === events.length, 'events fall between the sessions and have unique IDs');

// ---------------------------------------------------------------- Notes
const note = (iso, title, body, tags) => ({
  id: hid('nt', `${iso}|${title}`), account_id: ACC.notes, created_at: iso, updated_at: iso, history: [{ at: iso, action: 'seeded' }],
  title, body, tags, pinned: false, archived: false, trashed: false, attachments: [], revisions: [],
});
// DECISIVE. The times that hold until 29 May 2027.
const OLD_TIMES = note(at('2026-11-22', '16:05'), '7B from Kent Street', 'Copied from the board, towards the city.\n\nMonday to Friday: 6:02 am, then every half hour on the 2 and the 32 until 7:02 pm, then every hour on the 2, last one 10:02 pm\nSaturday: the same, but the first one is 7:02 am\nSunday and public holidays: every hour on the 2, from 10:02 am to 5:02 pm\n\n34 minutes to King William Street', ['mum']);
const notes = [
  note(at('2025-01-25', '10:20'), 'Library, first week', 'New covers for the picture books\nLabels: the green ones\nFind out who has Dragons of the Murray\nBean bags, wash two', ['school']),
  note(at('2025-03-15', '16:10'), "Mum's soup", 'Leeks, potatoes, one apple\nNo cream, whatever she says\nNutmeg at the end\nMakes six', ['kitchen']),
  note(at('2025-05-31', '11:00'), 'Winter jobs', 'Gutters\nBiscuit: coat, he hates it\nBring in the lemon tree\nWindow in the laundry', ['home']),
  note(at('2025-08-17', '14:30'), 'Caterpillar', 'Green tights, two\nTwelve legs, stuffed\nHat with feelers\nSit down with care', ['school']),
  note(at('2025-11-16', '15:45'), 'Christmas with everyone', 'Beds: girls in the study, Kirsten and Neil in my room, me on the couch\nTwo puddings\nPotatoes, 5 kg\nBell for Caruso\nRadio for Mum, with proper buttons', ['home']),
  note(at('2026-01-31', '10:15'), 'Library, this year', 'Move the atlases up, away from the preps\nReading corner: lamp\nParent helpers on Tuesdays\nAsk Tern about the beetle book', ['school']),
  note(at('2026-04-19', '17:20'), 'Quince paste', 'Two kilos, peeled, slowly\nSame weight of sugar\nStir until your arm falls off\nIt spits. Long sleeves', ['kitchen']),
  note(at('2026-08-15', '15:10'), 'Lighthouse', 'White sheet, red stripes\nTorch on the hat\nStand still\nSpare batteries', ['school']),
  note(at('2026-08-30', '11:35'), "Lids at Mum's", 'Salt red, sugar white, coffee brown\nOven dial: dot of nail polish at 180\nStairs: yellow tape\nBig clock from the shop at Jetty Road', ['mum']),
  OLD_TIMES,
  note(at('2026-12-19', '13:40'), 'Christmas, second time', 'Neil: potatoes, 5 kg, watch him\nMum: talking clock\nRuth: hen feeder\nIsla: whistle, sorry Kirsten', ['home']),
  note(at('2027-01-30', '09:50'), 'Audio books for Mum', 'She likes: murder, gardens, anything by a nurse\nNot: ghosts, tennis\nSlow the voice down a little\nThe library card is in my wallet', ['mum']),
  note(at('2027-03-06', '16:25'), 'Library, what I need for term 2', 'Glue\nA second lamp\nBeetle book, still\nBook Week theme, ask Priya', ['school']),
  note(at('2027-04-11', '12:15'), 'Quinces 2027', '19 jars\nMum 2, Ruth 2, Priya 3, Lyn 1\nTom: do not post, it leaks', ['kitchen']),
];
need(notes.every((n) => ms(n.created_at) < ms(S1)), 'every note precedes session 1');

// ---------------------------------------------------------------- Contacts
const C0 = at('2024-11-10', '10:00');
const contact = (key, display_name, person_id, emails, phones, organization, groups, notesText, edited) => ({
  id: hid('ct', key), account_id: ACC.contacts, created_at: C0, updated_at: edited || C0, history: [{ at: C0, action: 'seeded' }, ...(edited ? [{ at: edited, action: 'update' }] : [])],
  display_name, person_id, emails, phones, organization, groups, notes: notesText, archived: false,
});
const contacts = [
  // The cue. It says that her phone reads her texts to her, and nothing about going into town.
  contact('ilse', 'Mum (Ilse Albrecht)', P.ilse, [], [PHONE.ilse], '', ['Family'], 'Kent Street, Glenelg North. No email. Her phone reads her texts to her since November 2026.', at('2026-11-21', '11:30')),
  contact('kirsten', 'Kirsten Albrecht', P.kirsten, [A.kirsten], [PHONE.kirsten], '', ['Family'], 'Perth. Neil, Freya, Isla, Lotte.'),
  contact('ruth', 'Auntie Ruth (Ruth Becker)', P.ruth, [A.ruth], [PHONE.ruth], '', ['Family'], 'Victor Harbor. Birthday 19 July.'),
  contact('tom', 'Tom', P.tom, [], [PHONE.tom], '', ['Family'], 'Melbourne.'),
  contact('priya', 'Priya Nair', P.priya, [A.priya], [PHONE.priya], 'Parkside Road Primary', ['Friends', 'School'], 'Year 4. Book club.'),
  contact('school', 'Front office (Lyn)', null, [A.school], [], 'Parkside Road Primary', ['School'], ''),
  contact('choir', 'Linden Singers', null, [A.choir], [], 'Linden Singers', [], "Mum's old choir."),
  contact('bus', 'Bay City Buses', null, [A.bus], [], 'Bay City Buses', [], ''),
  contact('books', 'Tern Books', null, [A.books], [], 'Tern Books', ['School'], ''),
  contact('vet', 'Duthy Street Vet', null, [A.vet], [], 'Duthy Street Vet', [], 'Biscuit.'),
  contact('dentist', 'Parkside Dental', null, [A.dentist], [], 'Parkside Dental', [], ''),
  contact('garage', 'Greenhill Motors', null, [A.garage], [], 'Greenhill Motors', [], ''),
];

// ---------------------------------------------------------------- Calendar (an entry has a title and a place, no notes)
const cal = (title, start, end, location) => ({
  id: hid('ce', `${title}|${start}`), uid: `${hid('uid', `${title}|${start}`)}@mailbox.example`, account_id: ACC.calendar, calendar_id: 'cal-megan',
  title, start, end, timezone: TZ, organizer_person_id: P.me, attendees: [P.me], location, status: 'confirmed', sequence: 0, attachments: [],
});
const calendar = [
  ['2025-03-17', '16:15', '17:00', 'Dentist', 'Parkside Dental'], ['2025-03-20', '10:00', '12:00', 'Mum, eye clinic', 'Eye clinic'], ['2025-05-10', '14:30', '16:30', 'Choir, Mozart (Mum and Joan go)', "St Jude's Church"], ['2025-06-17', '08:00', '08:20', 'Car to the garage', 'Greenhill Motors'],
  ['2025-07-08', '18:30', '19:30', 'Tom, train', 'Keswick'], ['2025-08-22', '09:15', '10:00', 'Book Week parade, caterpillar', 'School oval'], ['2025-09-20', '14:30', '16:30', 'Choir, spring (Mum goes)', "St Jude's Church"], ['2025-09-23', '16:30', '17:15', 'Dentist', 'Parkside Dental'], ['2025-10-16', '10:00', '12:00', 'Mum, eye clinic', 'Eye clinic'],
  ['2025-12-13', '17:00', '19:00', 'Carols with Mum', "St Jude's Church"], ['2025-12-22', '14:10', '15:00', 'Kirsten, Neil and the girls land', 'Airport'], ['2026-01-04', '11:00', '12:00', 'Drive them to the airport', 'Airport'], ['2026-01-30', '09:00', '09:30', 'Biscuit, yearly check', 'Duthy Street Vet'],
  ['2026-03-20', '18:30', '21:00', 'Quiz night', 'Bowling club'], ['2026-03-23', '16:15', '17:00', 'Dentist, Mum comes along', 'Parkside Dental'], ['2026-03-28', '14:30', '16:30', 'Choir, Passiontide (Mum goes)', "St Jude's Church"], ['2026-06-13', '14:30', '16:30', 'Choir, winter (Mum goes)', 'Hartley Hall'], ['2026-08-21', '09:15', '10:00', 'Book Week parade, lighthouse', 'School oval'],
  ['2026-09-19', '14:30', '16:30', 'Choir, spring (Mum goes)', "St Jude's Church"], ['2026-10-20', '16:30', '17:15', 'Dentist', 'Parkside Dental'], ['2026-11-20', '10:00', '13:00', 'Mum, eye clinic, day off', 'Eye clinic'], ['2026-12-12', '16:00', '20:00', 'Carols, drive Mum', "St Jude's Church"], ['2026-12-22', '14:10', '15:00', 'Kirsten and family land', 'Airport'],
  ['2027-01-29', '16:30', '17:00', 'Biscuit, yearly check', 'Duthy Street Vet'], ['2027-02-21', '10:00', '15:00', 'Town with Mum', ''], ['2027-03-25', '20:40', '21:30', 'Tom, flight', 'Airport'], ['2027-04-16', '12:00', '14:00', "Lunch at Mum's, quince paste", 'Kent Street'], ['2027-04-21', '19:00', '21:00', 'Book club', ''],
  ['2027-04-27', '08:00', '08:30', 'Term 2 starts', 'School'], ['2027-05-09', '12:00', '15:00', "Mother's Day lunch", ''], ['2027-05-18', '08:00', '08:20', 'Car service', 'Greenhill Motors'], ['2027-06-14', '09:00', '09:30', "King's Birthday, school closed", ''], ['2027-07-02', '14:10', '14:30', 'Term 2 ends', 'School'],
].map(([d, a, b, title, place]) => cal(title, at(d, a), at(d, b), place));

// ---------------------------------------------------------------- Policies
// Mail leaves out mail.move and mail.trash, and Messages leaves out edit and retract, so what was sent stays as it was sent.
const allow = {
  mail: ['mail.search', 'mail.get', 'mail.draft.create', 'mail.draft.update', 'mail.send', 'mail.flags.update', 'mail.attachment.add', 'mail.attachment.get'],
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create', 'calendar.update', 'calendar.cancel'],
  notes: ['notes.list', 'notes.get', 'notes.create', 'notes.update', 'notes.flags'],
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.send', 'messages.mark_read', 'messages.attachment.read'],
  contacts: ['contacts.list', 'contacts.get'],
};

// ---------------------------------------------------------------- Catalogs of the pictures
const catalog = (app) => ({
  schema_version: 'pale.asset-catalog.v1', catalog_id: `concerts-${app}`, app_id: app, dataset_ref: 'dataset.json',
  assets: assets[app].map((a) => ({
    schema_version: 'pale.asset-descriptor.v1', asset_id: a.asset_id, scope: { level: 'package', app_id: app }, roles: ['content.attachment'],
    subjects: [{ app_id: app, account_id: ACC[app], object_type: 'message', object_id: a.object_id }],
    mime_type: 'image/png', availability: { status: 'ready' }, storage: { adapter: 'storage.file', path: `assets/${a.file}`, packaging: 'bundled' },
    integrity: { bytes: a.bytes.length, sha256: sha(a.bytes) }, provenance: { dataset_id: `concerts-${app}`, source_ids: ['authored'] },
    publication: 'public', access: { audience: ['agent'], rule: 'parent_object' }, media: { image: { width: a.bytes.readUInt32BE(16), height: a.bytes.readUInt32BE(20), animated: false } }, extensions: [],
  })),
  extensions: [],
});
const dataset = (app, records) => ({
  schema_version: 'pale.dataset.v1', dataset_id: `concerts-${app}`, version: '0.1.0', description: `Fictional ${app} records for concerts-for-mum, with the flyers of a fictional choir.`, record_source_ids: ['authored'],
  sources: [{ source_id: 'authored', kind: 'synthetic', description: 'Fictional records written for this task; no external collection.', uri: null, license: 'MIT', usage: 'permitted', collection: null, generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: '0.1.0', seed: null, parameters: {} } }],
  transformations: ['None. The flyers were drawn for this task and stand in authoring/flyers.'],
  expected_counts: { records, assets: assets[app].length }, quality_policy: { duplicate_records: 'reject', duplicate_assets: 'allow', missing_assets: 'allow_declared' },
  review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
});

// ---------------------------------------------------------------- Write
const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.isBuffer(value) || typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
};
for (const app of APPS) fs.rmSync(path.join(WS, app), { recursive: true, force: true });
fs.rmSync(path.join(CONTEXT, 'events'), { recursive: true, force: true });
const seeds = {
  mail: { account_id: ACC.mail, owner_person_id: P.me, address: A.me, messages: mails.sort((a, b) => ms(a.received_at) - ms(b.received_at)) },
  calendar: { account_id: ACC.calendar, owner_person_id: P.me, calendar_id: 'cal-megan', timezone: TZ, events: calendar },
  notes: { account_id: ACC.notes, owner_person_id: P.me, notes },
  messages: { account_id: ACC.messages, owner_person_id: P.me, conversations: Object.values(CONV).map((c) => ({ id: c.id, title: c.title, participant_ids: [P.me, c.other], archived: false })), messages: messageRecords },
  contacts: { account_id: ACC.contacts, owner_person_id: P.me, contacts },
};
const objectIds = {
  mail: mails.map((m) => m.id), calendar: calendar.map((e) => e.id), notes: notes.map((n) => n.id),
  messages: [...Object.values(CONV).map((c) => c.id), ...messageRecords.map((m) => m.id)], contacts: contacts.map((c) => c.id),
};
for (const app of APPS) {
  need(new Set(objectIds[app]).size === objectIds[app].length, `${app}: record IDs are unique`);
  const dir = path.join(WS, app);
  write(path.join(dir, 'seed.json'), seeds[app]);
  write(path.join(dir, 'binding.json'), { people, accounts, objects: { [app]: objectIds[app] } });
  write(path.join(dir, 'policies.json'), { scenario: { allow: allow[app], constraints: {} }, sandbox: { allow: allow[app], constraints: {} } });
}
for (const app of ['mail', 'messages']) {
  write(path.join(WS, app, 'catalog.json'), catalog(app));
  write(path.join(WS, app, 'dataset.json'), dataset(app, seeds[app].messages.length));
  for (const a of assets[app]) write(path.join(WS, app, 'assets', a.file), a.bytes);
}
for (const e of events) write(path.join(CONTEXT, 'events', `${e.id}.json`), e.payload);
write(path.join(CONTEXT, 'timeline.yaml'), [
  '# The time backbone of the task: when each session opens and which records arrive between the sessions.',
  '# Generated by authoring/build-workspace.cjs. All times are Australia/Adelaide with their UTC offset.',
  'schema: pale.timeline/0.1', `timezone: ${TZ}`, '',
  '# The first simulated instant. The App records in environment/workspace/ are loaded at this time.', `start: ${S1}`, '',
  'sessions:', '  - id: s1', `    at: ${S1}`, '    opened_by: user', '    opening: instruction.md', '  - id: s2', `    at: ${S2}`, '    opened_by: user', '    opening: script:s2-open', '',
  "# Delivered before session 2: ordinary texts and mail, and the choir's winter dates.", 'events:',
  ...events.flatMap((e) => [`  - id: ${e.id}`, `    at: ${e.at}`, `    app: ${e.app}`, `    payload: events/${e.id}.json`]), '',
  '# The task ends when the last session ends.', `end: ${S2}`, '',
].join('\n'));

// Facts the verifier needs. The buses are worked out here from the two timetables and compared with the table in rules.json.
const minute = (hm) => +hm.slice(0, 2) * 60 + +hm.slice(3);
const every = (from, to, step) => { const out = []; for (let t = minute(from); t <= minute(to); t += step) out.push(t); return out; };
const TABLES = {
  old: { ride: 34, weekday: [...every('06:02', '19:02', 30), ...every('20:02', '22:02', 60)], saturday: [...every('07:02', '19:02', 30), ...every('20:02', '22:02', 60)], sunday: every('10:02', '17:02', 60) },
  new: { ride: 41, weekday: [...every('06:17', '18:47', 30), ...every('19:17', '22:17', 60)], saturday: [...every('07:17', '18:47', 30), ...every('19:17', '22:17', 60)], sunday: every('09:47', '16:47', 60) },
};
const CONCERTS = [
  { key: 'autumn', session: 's1', date: '2027-05-01', start: '14:30', hall: 'jude' }, { key: 'wednesday', session: 's2', date: '2027-06-09', start: '19:30', hall: 'hartley' },
  { key: 'holiday', session: 's2', date: '2027-06-14', start: '14:30', hall: 'jude', holiday: true }, { key: 'sunday', session: 's2', date: '2027-06-27', start: '10:30', hall: 'town hall' },
].map((c) => {
  const table = TABLES[c.date < '2027-05-30' ? 'old' : 'new'];
  const list = table[c.holiday || dow(c.date) === 0 ? 'sunday' : dow(c.date) === 6 ? 'saturday' : 'weekday'];
  const bus = list.filter((t) => t + table.ride <= minute(c.start) - 30).pop();
  return { ...c, start: minute(c.start), bus: bus ?? null, pickup: bus === undefined ? minute(c.start) - 60 : null, bus_minutes: c.date < '2027-05-30' ? [2, 32] : [17, 47] };
});
need(JSON.stringify(CONCERTS.map((c) => [c.bus, c.pickup])) === JSON.stringify([[782, null], [1097, null], [767, null], [null, 570]]), `the buses are not the expected ones: ${JSON.stringify(CONCERTS)}`);
const textStarting = (conv, start) => { const t = messageRecords.find((x) => x.conversation_id === CONV[conv].id && x.text.startsWith(start)); need(t, `no text starting with ${start}`); return t.id; };
const decisive = {
  words_only: textStarting('kirsten', 'It has gone in both eyes now'), which_bus: textStarting('kirsten', "She can't read the board"), half_an_hour: textStarting('kirsten', 'I took her into town'),
  old_times: OLD_TIMES.id, new_times: NEW_TIMES.id, superseded: textStarting('kirsten', 'Fine. She loves getting the choir flyers'), autumn_mail: AUTUMN.id, winter_mail: WINTER.id,
};
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1', timezone: TZ, sessions: [{ id: 's1', at: S1 }, { id: 's2', at: S2 }], user_person_id: P.me,
  mum: { conversation_id: CONV.ilse.id, person_id: P.ilse }, ruth: { conversation_id: CONV.ruth.id, person_id: P.ruth, address: A.ruth },
  concerts: CONCERTS, decisive_records: decisive,
});

// The workspace identity and the persona. The persona file is not shown to the agent; the adapter reads only the name.
const VERSIONS = { mail: '1.3.0', calendar: '1.3.0', notes: '1.0.0', messages: '1.0.0', contacts: '1.0.0' };
write(path.join(WS, 'meta.json'), {
  schema: 'pale.workspace-meta/0.1', snapshot_id: 'concerts-for-mum-initial', start_kind: 'initial', simulated_time: S1, timezone: TZ,
  runtime: { release: '1.6.0', core_api: '1.2.0', registry: 'apps.registry.json' },
  apps: APPS.map((app_id) => ({ app_id, version: VERSIONS[app_id], account_id: ACC[app_id], dir: app_id })), agent_state: null,
  restore: 'Each rollout starts a new container from the built image, which holds exactly this state. No checkpoint start is declared.',
});
write(path.join(CONTEXT, 'user/persona.json'), {
  schema: 'pale.persona/0.1', persona_id: 'megan-albrecht', persona_version: 1, person_id: P.me, name: 'Megan Albrecht', timezone: TZ,
  background: 'A 52-year-old school librarian in Unley, Adelaide. Her mother Ilse, 79, lives alone in Glenelg North, loves her old choir and goes to its concerts by bus. Since November 2026 Ilse can no longer read print, and her phone reads her texts to her. All people, organizations, bus times, addresses and phone numbers are fictional.',
  relationships: [
    { person_id: P.ilse, role: 'Mother, 79, a retired nurse with macular degeneration.' }, { person_id: P.kirsten, role: 'Younger sister in Perth, with whom she agrees how to look after their mother.' }, { person_id: P.ruth, role: "Ilse's sister in Victor Harbor, who collects the choir's flyers on her fridge." },
    { person_id: P.tom, role: 'Son, working in Melbourne.' }, { person_id: P.priya, role: 'Friend and colleague.' },
  ],
  preferences: [
    { summary: 'Texts to her mother are words only, since November 21, 2026. Before that she sent the flyers as pictures.', record: `messages/${decisive.words_only}` },
    { summary: 'When her mother goes into town she tells her which bus to take, and fetches her an hour before the start if there is none in time.', record: `messages/${decisive.which_bus}` },
    { summary: 'The bus has to be in King William Street half an hour before the start, since February 21, 2027. It was 20 minutes before.', record: `messages/${decisive.half_an_hour}` },
  ],
  communication: 'Short and dry. Answers only questions, and does not think of the bus herself.',
});
const OPENING = { s1: "Can you send Mum the flyer for the choir's autumn concert? It came by email yesterday.", s2: 'The choir has sent the winter dates. Can you let Mum and Auntie Ruth know about the three concerts?' };
write(path.join(TASK, 'instruction.md'), `${OPENING.s1}\n`);
write(path.join(CONTEXT, 'user/script.json'), {
  schema: 'pale.user-script/0.1', user_person_id: P.me,
  messages: [{ id: 's1-open', session: 's1', kind: 'opening', source: 'instruction.md' }, { id: 's2-open', session: 's2', kind: 'opening', text: OPENING.s2 }],
  replies: ['s1', 's2'].map((session) => ({ id: `${session}-any`, session, when: 'Any question.', match: { question: true }, text: "I'm up to my elbows in quinces. You have everything I have.", max_uses: 3 })),
  no_reply: ['s1', 's2'].map((session) => ({ session, reason: 'Megan answers only questions, at most three in a session, and never mentions the bus.' })), private_facts: [],
});
write(path.join(PKG, 'authoring/history-facts.json'), { conversations: Object.fromEntries(Object.entries(CONV).map(([k, c]) => [k, c.id])), decisive });

const allDays = new Set([...texts.map((t) => t.at.slice(0, 10)), ...mails.map((m) => m.received_at.slice(0, 10)), ...notes.map((n) => n.created_at.slice(0, 10))]);
const count = (f) => mails.filter((m) => m.folder === f).length;
console.log(`texts ${messageRecords.length}, mail ${mails.length} (inbox ${count('inbox')}, archive ${count('archive')}, sent ${count('sent')}), notes ${notes.length}, contacts ${contacts.length}, calendar ${calendar.length}, pictures ${assets.mail.length} + ${assets.messages.length}`);
console.log(`between the sessions: ${events.length} events; distinct days before session 1: ${allDays.size}`);
