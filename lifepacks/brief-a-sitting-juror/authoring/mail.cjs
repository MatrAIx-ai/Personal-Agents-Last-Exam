'use strict';
// Shirin's mailbox apart from the Courier: the school, the clinic, bills, clubs, appointments, the jury office
// and what she sent herself, from January 2025 to the afternoon of 3 August 2026.
//
// She keeps the inbox short. Mail she has dealt with is in the archive, and the Courier is filed there after
// each morning's briefing. Two mails came after Monday's briefing and are unread when the task starts: the
// school's mail of 3 August and the Courier of 4 August.
const { at, addDays, weekday, dayName, dayMonth, longDate, monthName, MONTHS, pad } = require('./lib.cjs');
const { ADDRESS, SCHOOL, SCHOOL_MAIL, JURY_OFFICE, NOTICE, LAST_BRIEFING } = require('./decisive.cjs');
const { P, ORGS } = require('./people.cjs');
const { inHolidays, HOLIDAYS } = require('./calendar.cjs');

const SIGN_SCHOOL = 'Marlow Bay State School office';
const money = (r, lo, hi) => `$${(r.int(lo * 100, hi * 100) / 100).toFixed(2)}`;

// ---------------------------------------------------------------- the school
// Short items for the fortnightly newsletter. None of them names a day off school: those come as a notice of their own.
const ITEMS = [
  () => 'The tuckshop needs two helpers on Thursdays. Ring the office if you can give an hour.',
  () => 'Lost property is by the hall door and is emptied at the end of term.',
  (c) => `Please name hats and jumpers. We have ${c.r.int(19, 46)} hats without names.`,
  () => 'The crossing on Wattle Street is supervised from 8.15 to 8.50 and from 2.50 to 3.20.',
  (c) => `Year ${c.r.int(2, 6)} swims on ${c.r.pick(['Monday', 'Tuesday', 'Wednesday'])} mornings this fortnight: togs, towel and a plastic bag.`,
  (c) => `The P&C meets on ${longDate(addDays(c.date, c.r.int(4, 6)))} at 6 pm in the staff room. Everyone is welcome.`,
  () => 'Second-hand uniforms are on sale at the hall on Friday morning from 8.15.',
  (c) => `Book club orders are due at the office by ${longDate(addDays(c.date, 8))}.`,
  () => 'Student banking is on Tuesdays.',
  () => 'Chess club is in the library at first break on Wednesdays.',
  () => 'The choir sings at assembly on Friday at 8.50.',
  () => 'Please do not park in the bus bay, even for a minute.',
  () => 'Instrumental music timetables go home with students this week.',
  () => 'Sunscreen is in every classroom. Hats are needed for play in every term.',
  (c) => `The dental van visits Years ${c.r.pick(['1 and 2', '3 and 4', '5 and 6'])} this month. Forms went home on Monday.`,
  (c) => `Assembly awards this fortnight went to ${c.r.int(14, 31)} students. Well done.`,
  (c) => `Head lice have been found in Year ${c.r.int(1, 6)}. Please check at home this weekend.`,
  () => 'The Year 6 fundraiser is a sausage sizzle on Friday: $3, order at the tuckshop.',
  () => 'Library bags and homework folders come to school on Tuesdays.',
  () => 'School finishes at 3 pm. Children not collected by 3.20 wait at the office.',
  () => 'Breakfast club runs on Monday and Wednesday from 7.45 in the hall.',
  () => 'The vegetable garden needs a parent with a ute for a load of mulch.',
  () => 'Interschool sport for Years 5 and 6 is on Friday afternoons this term: netball, football and touch.',
  () => 'The library is open before school from 8.15.',
  () => 'Please tell the office if your phone number has changed.',
  (c) => `Cross country is run on the oval and around Mill Park on ${longDate(addDays(c.date, c.r.int(5, 12)))}.`,
  () => 'Families are welcome at the assembly on Friday.',
  () => 'Uniform shop hours are Tuesday 8.15 to 9.15 and Thursday 2.30 to 3.30.',
  () => 'Photos ordered last term are at the office.',
  () => 'Science week: classes visit the wetlands hide. Closed shoes, please.',
  (c) => `School fees for the term are due by ${longDate(addDays(c.date, 15))}.`,
  (c) => `The reading challenge closes on ${longDate(addDays(c.date, 11))}. Reading logs go to the class teacher.`,
  (c) => `Thank you to the ${c.r.int(12, 34)} parents who covered books for the library.`,
  () => 'After-school care has places on Mondays and Fridays. Book through the care office.',
  () => 'The oval is closed until the new turf takes. Play is on the courts.',
  () => 'Drink bottles: water only, please.',
  (c) => `The school raised ${money(c.r, 300, 1900)} at the last free dress day. Thank you.`,
  () => 'Year 5 leaders are running a games club at second break on Mondays.',
];
// Notices the school sent on their own. [date, time, subject, body]
const NOTICES = [
  ['2025-01-23', '10:05', 'Welcome back: Year 4 with Mr Devlin', 'Dear families,\n\nSchool starts on Tuesday 28 January at 8.50 am. Nika is in 4D with Mr Devlin, in the room beside the library. Book lists were sent in December.\n\nThe tuckshop opens in week 2.'],
  ['2025-02-10', '13:20', 'Swimming carnival on Friday 21 February', 'Dear families,\n\nThe swimming carnival for Years 3 to 6 is on Friday 21 February at the aquatic centre, from 9 am to 12 noon. Students walk there with their classes.\n\nWe need eight parents as timekeepers. Reply to this address if you can help.'],
  ['2025-03-11', '09:40', 'Parent-teacher interviews: 24 to 27 March', 'Dear families,\n\nInterviews for Years 3 to 6 are in the last week of March, between 3.15 and 6 pm. Each is 15 minutes. Book a time at the office or by reply.\n\nReports from last year are in the student folder if you want to bring them.'],
  ['2025-06-02', '11:15', 'Athletics carnival on Friday 13 June', 'Dear families,\n\nThe athletics carnival is on Friday 13 June on the Mill Park oval, from 9 am to 12.30 pm. Students wear house colours.\n\nThe P&C will sell coffee and bacon rolls.'],
  ['2025-06-23', '14:10', 'Report cards', 'Dear families,\n\nSemester 1 report cards go home in school bags on Thursday 26 June. Term 2 ends on Friday 27 June at 3 pm.\n\nTerm 3 starts on Monday 14 July.'],
  ['2025-08-11', '09:25', 'Book week parade on Friday 22 August', 'Dear families,\n\nThe book week parade is on Friday 22 August at 8.50 am on the oval. Students come dressed as a character from a book and bring the book if they can.\n\nFamilies are welcome to watch.'],
  ['2025-08-12', '15:30', 'Parent-teacher interviews: 25 to 28 August', 'Dear families,\n\nTerm 3 interviews are in the week of 25 August, between 3.15 and 6 pm. Book a time at the office or by reply.'],
  ['2025-09-01', '14:20', 'Pupil-free day on Friday 5 September', 'Dear families,\n\nFriday 5 September is a pupil-free day. Teachers are in training and there are no classes. After-school care is open from 7 am to 6 pm for families who have booked a place.\n\nClasses start again on Monday 8 September.'],
  ['2025-11-10', '10:50', 'School concert on Thursday 27 November', 'Dear families,\n\nThe school concert is on Thursday 27 November at 6 pm in the hall. Each family may have four tickets. They are free and are at the office from Monday.\n\nYear 4 sings second. Students need black shoes.'],
  ['2025-11-24', '12:05', 'Awards night on Thursday 4 December', 'Dear families,\n\nAwards night is on Thursday 4 December at 6 pm in the hall. Families of students who receive an award have been told by letter.\n\nEveryone is welcome.'],
  ['2025-12-08', '13:45', 'Last day of term and classes for 2026', 'Dear families,\n\nTerm 4 ends on Friday 12 December at 12 noon. Class lists for 2026 are on the hall door from Wednesday.\n\nThe office is closed from 17 December to 19 January.'],
  ['2026-01-22', '10:10', 'Welcome back: Year 5 with Ms Oyelaran', 'Dear families,\n\nSchool starts on Tuesday 27 January at 8.50 am. Nika is in 5O with Ms Oyelaran, upstairs in the new block.\n\nYear 5 camp is in May. A note with dates and costs comes in term 2.'],
  ['2026-02-09', '13:10', 'Swimming carnival on Friday 20 February', 'Dear families,\n\nThe swimming carnival for Years 3 to 6 is on Friday 20 February at the aquatic centre, from 9 am to 12 noon.\n\nWe need eight parents as timekeepers. Reply to this address if you can help.'],
  ['2026-03-02', '14:25', 'Pupil-free day on Friday 6 March', 'Dear families,\n\nFriday 6 March is a pupil-free day. Teachers are in training and there are no classes. After-school care is open from 7 am to 6 pm for families who have booked a place.\n\nClasses start again on Monday 9 March.'],
  ['2026-03-10', '09:35', 'Parent-teacher interviews: 23 to 26 March', 'Dear families,\n\nInterviews for Years 3 to 6 are in the week of 23 March, between 3.15 and 6 pm. Each is 15 minutes. Book a time at the office or by reply.'],
  ['2026-04-27', '11:30', 'Year 5 camp: 25 to 27 May', 'Dear families,\n\nYear 5 camp is at the Wongaree outdoor centre from Monday 25 to Wednesday 27 May. The cost is $285. The consent form and the medical form are attached to the paper note in school bags.\n\nBoth forms are due by Friday 8 May.'],
  ['2026-05-18', '12:40', 'Year 5 camp: bus time and what to pack', 'Dear families,\n\nThe bus leaves from the front gate at 7.30 am on Monday 25 May. Please be there by 7.10. It is back at 3 pm on Wednesday.\n\nPack a sleeping bag, a torch, a raincoat and two pairs of closed shoes. No phones.'],
  ['2026-06-01', '10:20', 'Athletics carnival and trivia night', 'Dear families,\n\nThe athletics carnival is on Friday 12 June on the Mill Park oval from 9 am. The P&C trivia night is on Saturday 20 June at 6.30 pm in the hall: tables of eight, $15 a head.\n\nBook a table at the office.'],
  ['2026-06-22', '14:05', 'Report cards', 'Dear families,\n\nSemester 1 report cards go home in school bags on Thursday 25 June. Term 2 ends on Friday 26 June at 3 pm.\n\nTerm 3 starts on Monday 13 July.'],
  ['2026-07-27', '11:55', 'School photos on Thursday 13 August', 'Dear families,\n\nSchool photos are on Thursday 13 August. Students wear full uniform. Order envelopes go home this week and come back on the day.\n\nSibling photos are taken at first break.'],
];

function schoolMail(r) {
  const out = [];
  const used = new Map();
  let n = 0;
  let week = 0;
  for (let date = '2025-01-30'; date <= '2026-07-30'; date = addDays(date, 7)) {
    if (inHolidays(date)) { week = 0; continue; }
    week += 1;
    if (week % 2 === 0) continue;
    n += 1;
    const term = 1 + HOLIDAYS.filter(([, end]) => end < date && end.slice(0, 4) === date.slice(0, 4)).length - (date.slice(0, 4) === '2026' ? 1 : 0);
    const c = { r, date };
    const picks = [];
    for (let tries = 0; picks.length < 3 && tries < 200; tries += 1) {
      const j = r.int(0, ITEMS.length - 1);
      if (!picks.includes(j) && n - (used.get(j) || -99) > 6) { picks.push(j); used.set(j, n); }
    }
    out.push({
      id: `mail-school-newsletter-${date}`, date, time: `${pad(r.int(13, 15))}:${pad(r.int(0, 59))}`, from: SCHOOL.address,
      subject: `School newsletter: term ${Math.max(1, term)}, week ${week}`,
      body: `Dear families,\n\n${picks.map((j) => `- ${ITEMS[j](c)}`).join('\n')}\n\n${SIGN_SCHOOL}`, kind: 'school',
    });
  }
  for (const [date, time, subject, body] of NOTICES) out.push({ id: `mail-school-${date}`, date, time, from: SCHOOL.address, subject, body: `${body}\n\n${SIGN_SCHOOL}`, kind: 'school' });
  return out;
}

// ---------------------------------------------------------------- everything else
function buildMail(r, events) {
  const mails = [...schoolMail(r)];
  const add = (id, date, time, from, subject, body, opts = {}) => mails.push({ id, date, time, from, subject, body, ...opts });
  const sent = (id, date, time, to, subject, body) => mails.push({ id, date, time, from: ADDRESS, to: [to], subject, body, sent: true });

  // ---- the clinic: who works which Saturday morning
  const clinicDays = new Set(events.filter((e) => e.kind === 'clinic').map((e) => e.date));
  const others = ['Jess', 'Tayla', 'Dr Whitcombe and a locum nurse', 'Jess', 'Tayla'];
  for (let m = 1; m <= 19; m += 1) {
    const year = 2025 + Math.floor(m / 12);
    const month = (m % 12) + 1;
    const first = `${year}-${pad(month)}-01`;
    const rows = [];
    for (let d = first; d.slice(0, 7) === first.slice(0, 7); d = addDays(d, 1)) {
      if (weekday(d) !== 6) continue;
      const closed = d >= '2025-12-20' && d <= '2026-01-03';
      rows.push(`${dayMonth(d)}: ${closed ? 'closed' : clinicDays.has(d) ? 'Shirin' : others[(+d.slice(8, 10) + m) % others.length]}`);
    }
    let sentOn = addDays(first, -r.int(9, 12));
    while ([0, 6].includes(weekday(sentOn))) sentOn = addDays(sentOn, -1);
    add(`mail-clinic-saturdays-${first.slice(0, 7)}`, sentOn, `${pad(r.int(14, 16))}:${pad(r.int(0, 59))}`, ORGS.clinic, `Saturday mornings in ${MONTHS[month - 1]} ${year}`,
      `Hi all,\n\nSaturday mornings, 8 am to 12.30 pm:\n\n${rows.join('\n')}\n\nSwaps are fine as long as I hear about them by the Wednesday before.\n\nMaree`, { kind: 'clinic' });
  }
  add('mail-clinic-christmas-2025', '2025-11-21', '15:12', P.maree.email, 'Christmas party: Friday 12 December', 'Hi all,\n\nThe Christmas party is on Friday 12 December from 6.30 pm on the surf club deck. Partners are welcome. The clinic pays for dinner and the first drink.\n\nTell me by the 5th if you are coming.\n\nMaree', { kind: 'clinic' });
  add('mail-clinic-leave-2025-09', '2025-08-01', '09:30', P.maree.email, 'Leave approved: 22 to 26 September', 'Hi Shirin,\n\nYour leave from Monday 22 to Friday 26 September is approved. Jess and Tayla will split your days.\n\nMaree', { kind: 'clinic' });

  // ---- bills
  ['2025-02-12', '2025-05-13', '2025-08-12', '2025-11-12', '2026-02-11', '2026-05-13'].forEach((date) => add(`mail-power-${date}`, date, `0${r.int(7, 9)}:${pad(r.int(0, 59))}`, ORGS.power, `Your electricity bill is ready: ${money(r, 310, 560)}`,
    `Hello Shirin,\n\nYour Coast Power bill for the last three months is ready. Amount: see above. It will be paid by direct debit on ${longDate(addDays(date, 14))}.\n\nYour daily use was ${r.int(14, 24)}.${r.int(0, 9)} kWh. Your solar fed back ${r.int(210, 640)} kWh.\n\nCoast Power`, { kind: 'bill' }));
  ['2025-01-21', '2025-04-22', '2025-07-22', '2025-10-21', '2026-01-20', '2026-04-21', '2026-07-21'].forEach((date) => add(`mail-water-${date}`, date, `0${r.int(7, 9)}:${pad(r.int(0, 59))}`, ORGS.water, `Bay Water: your quarterly bill of ${money(r, 240, 390)}`,
    `Dear customer,\n\nYour water and sewerage bill for 12 Tern Street is ready. It is due on ${longDate(addDays(date, 21))}.\n\nYou used ${r.int(38, 71)} kilolitres this quarter. The average for a household of three is 52.\n\nBay Water`, { kind: 'bill' }));
  for (let m = 0; m < 19; m += 1) {
    const year = 2025 + Math.floor(m / 12);
    const month = (m % 12) + 1;
    const date = `${year}-${pad(month)}-08`;
    if (date > '2026-07-31') break;
    const extra = r.chance(0.2) ? r.int(3, 19) : 0;
    add(`mail-phone-${date}`, date, `0${r.int(6, 8)}:${pad(r.int(0, 59))}`, ORGS.phone, `Your Pelican Mobile bill for ${MONTHS[month - 1]}: $${49 + extra}.00`,
      `Hi Shirin,\n\nYour bill for ${MONTHS[month - 1]} is $${49 + extra}.00${extra ? `, which includes $${extra}.00 for calls outside your plan` : ''}. It will be paid from your card on the 15th.\n\nYou used ${r.int(4, 17)}.${r.int(0, 9)} GB of your 30 GB.\n\nPelican Mobile`, { kind: 'bill' });
  }
  ['2025-02-03', '2025-08-04', '2026-02-02'].forEach((date) => add(`mail-rates-${date}`, date, '08:15', ORGS.council, `Rates notice for 12 Tern Street: ${money(r, 1180, 1320)}`,
    `Dear ratepayer,\n\nYour rates notice for the half year is attached to your online account. Pay by ${longDate(addDays(date, 30))} for the discount of 5 per cent.\n\nMarlow Bay Regional Council`, { kind: 'bill' }));
  add('mail-insurer-home-2025', '2025-06-10', '10:20', ORGS.insurer, 'Your home insurance renews on 1 July', `Dear Ms Azadi,\n\nYour home and contents policy renews on 1 July 2025. The new premium is ${money(r, 2900, 3300)} for the year. You do not need to do anything if your details have not changed.\n\nHarbour Mutual`, { kind: 'bill' });
  add('mail-insurer-car-2025', '2025-11-04', '10:05', ORGS.insurer, 'Your car insurance renews on 25 November', `Dear Ms Azadi,\n\nYour comprehensive car policy renews on 25 November 2025. The new premium is ${money(r, 760, 910)} for the year.\n\nHarbour Mutual`, { kind: 'bill' });
  add('mail-insurer-home-2026', '2026-06-09', '10:40', ORGS.insurer, 'Your home insurance renews on 1 July', `Dear Ms Azadi,\n\nYour home and contents policy renews on 1 July 2026. The new premium is ${money(r, 3300, 3700)} for the year. You do not need to do anything if your details have not changed.\n\nHarbour Mutual`, { kind: 'bill' });

  // ---- netball
  const netball = [
    ['2025-03-17', 'Registration is open for 2025', 'Registration for the 2025 winter season is open until 4 April. Fees are $165 for juniors. The season starts on Saturday 26 April.'],
    ['2025-04-14', 'Draw for the 2025 season', 'The draw is on the board at the Marine Parade courts and in the attachment sent to team managers. The under-11 Terns play at 8.30, 9.45 or 11.00 each Saturday. There are no games in the school holidays.'],
    ['2025-05-30', 'Wet weather', 'When the courts are wet, games are called off by 7 am and the notice is on the board at the gate. We do not ring around.'],
    ['2025-07-14', 'Photo day is Saturday 26 July', 'Team photos are taken at the courts on Saturday 26 July, fifteen minutes before each game. Full uniform and hair tied back, please.'],
    ['2025-08-18', 'Last round and presentation day', 'The last round is on Saturday 30 August. Presentation day follows at 1 pm under the shelter, with a sausage sizzle.'],
    ['2026-03-16', 'Registration is open for 2026', 'Registration for the 2026 winter season is open until 3 April. Fees are $170 for juniors. The season starts on Saturday 18 April.'],
    ['2026-04-13', 'Draw for the 2026 season', 'The draw is on the board at the Marine Parade courts. The under-11 Terns play at 8.30, 9.45 or 11.00 each Saturday. There are no games in the school holidays.'],
    ['2026-06-05', 'Umpires needed', 'We are four umpires short for the junior games. Training is one evening and umpires are paid $15 a game. Players of 13 and over can apply.'],
    ['2026-07-20', 'Photo day is Saturday 15 August', 'Team photos are taken at the courts on Saturday 15 August, fifteen minutes before each game. Full uniform and hair tied back, please.'],
  ];
  netball.forEach(([date, subject, text]) => add(`mail-netball-${date}`, date, `${pad(r.int(17, 20))}:${pad(r.int(0, 59))}`, ORGS.netball, subject, `Dear families,\n\n${text}\n\nMarlow Bay Netball Association`, { kind: 'club' }));

  // ---- the Bluebottles
  const notes = [
    'The pink caps are in. Five dollars each from Bronwyn.', 'Water temperature at the buoy last Sunday was {t} degrees.', 'We had {n} in the water last week, a record for winter.', 'The surf club has asked us to stay inside the flags line when patrols are on.',
    'New swimmers: the first three Sundays are free.', 'The club thermos has gone missing. It is green and dented.', 'Thanks to everyone who helped with the beach clean.', 'Stinger suits from November, no arguments.',
    'The buoy line moved in the last big seas and has been reset.', 'Coffee after the swim is at the Seaview from 7.15.',
  ];
  ['2025-02-03', '2025-04-07', '2025-06-02', '2025-08-04', '2025-10-06', '2025-12-01', '2026-02-02', '2026-04-13', '2026-06-01'].forEach((date, i) => {
    const pick = [notes[i % notes.length], notes[(i * 3 + 4) % notes.length]].map((t) => t.replace('{t}', r.int(19, 27)).replace('{n}', r.int(11, 23)));
    add(`mail-bluebottles-${date}`, date, `${pad(r.int(18, 20))}:${pad(r.int(0, 59))}`, ORGS.bluebottles, `Bluebottles notes, ${monthName(date)}`, `Hello swimmers,\n\n${pick.join(' ')}\n\nSunday, 6.30 am, the surf club end of North Beach, when Bronwyn says so.\n\nThe Bluebottles`, { kind: 'club' });
  });
  add('mail-bluebottles-jetty-to-point-2025', '2025-10-31', '16:45', ORGS.bluebottles, 'Jetty to Point: you are entered in the 1.2 km', 'Hello Shirin,\n\nYou are entered in the 1.2 km at the Jetty to Point swim on Sunday 9 November. Check in at the jetty from 5.45 am. Your cap number is 118.\n\nThe Bluebottles', { kind: 'club' });

  // ---- appointments
  events.filter((e) => e.kind === 'dentist').forEach((e) => add(`mail-dentist-${e.date}`, addDays(e.date, -7), '09:02', ORGS.dentist, `Reminder: your appointment on ${longDate(e.date)}`, `Dear Shirin,\n\nThis is a reminder of the check-up for you and Nika on ${longDate(e.date)} at 3.40 pm. Please reply or ring 07 5550 0128 if you cannot come.\n\nBay Dental`, { kind: 'appointment' }));
  events.filter((e) => e.kind === 'gp').forEach((e) => add(`mail-doctor-${e.date}`, addDays(e.date, -2), '11:30', ORGS.doctor, `Appointment reminder: ${longDate(e.date)}`, `Dear Ms Azadi,\n\nYou have an appointment at Pier Street Surgery on ${longDate(e.date)} at ${e.from.replace(':', '.').replace(/^0/, '')} am.\n\nPlease arrive five minutes early.\n\nPier Street Surgery`.replace('14.00 am', '2.00 pm'), { kind: 'appointment' }));
  events.filter((e) => e.kind === 'car').forEach((e) => {
    add(`mail-motors-reminder-${e.date}`, addDays(e.date, -14), '08:40', ORGS.motors, 'Your car is due for a service', `Hi Shirin,\n\nThe Corolla is due for its six-monthly service. We have you down for ${longDate(e.date)}: drop it off from 7.15 am and it will be ready by 4.\n\nVince\nMill Road Motors`, { kind: 'appointment' });
    add(`mail-motors-invoice-${e.date}`, e.date, '15:20', ORGS.motors, `Service done: ${money(r, 240, 420)}`, `Hi Shirin,\n\nThe car is ready. Oil and filter, brake check, tyres rotated. ${r.pick(['The rear wiper blade is new.', 'Front pads have about 10,000 km left in them.', 'Nothing else to report.'])}\n\nThe invoice is in the glovebox.\n\nVince\nMill Road Motors`, { kind: 'appointment' });
  });
  events.filter((e) => e.kind === 'book').forEach((e) => add(`mail-bookshop-${e.date}`, addDays(e.date, -8), '10:15', ORGS.bookshop, `Book club: ${e.book}`, `Hello readers,\n\nThis month's book is ${e.book}. We meet on ${longDate(e.date)} at 7 pm in the shop. Copies are behind the counter at ten per cent off.\n\nJetty Books`, { kind: 'club' }));
  events.filter((e) => e.kind === 'cpd').forEach((e) => add(`mail-cpd-${e.date}`, addDays(e.date, -12), '12:10', ORGS.vetboard, `You are booked: ${e.topic}`, `Dear Shirin,\n\nYou are booked for the CPD evening on ${e.topic}, ${longDate(e.date)}, 6.30 to 8.30 pm, Port Ellery TAFE, room 4. It counts for two points.\n\nVeterinary Nurses Association, northern branch`, { kind: 'work' }));
  ['2025-01-15', '2025-03-14', '2025-05-15', '2025-07-15', '2025-09-15', '2025-11-14', '2026-01-15', '2026-03-13', '2026-05-15', '2026-07-15'].forEach((date, i) => add(`mail-vetnurses-${date}`, date, '07:55', ORGS.vetboard, `Branch news, ${monthName(date)} ${date.slice(0, 4)}`,
    `Dear members,\n\n${['Registration renewals close on the 30th.', 'The branch dinner is in Port Ellery next month.', 'Two clinics in the region are looking for nurses.', 'The wildlife first aid course has six places left.', 'Thank you to the members who gave talks at the high school.'][i % 5]} ${['The next CPD evening is listed on the back page.', 'The pay guide has been updated.', 'Nominations for nurse of the year are open.', 'A reminder to log your points before the end of the year.'][i % 4]}\n\nVeterinary Nurses Association, northern branch`, { kind: 'work' }));

  // ---- orders, the library, the pharmacy, care out of school hours
  ['2025-02-26', '2025-05-07', '2025-07-16', '2025-09-30', '2025-12-10', '2026-02-18', '2026-04-29', '2026-07-08'].forEach((date) => add(`mail-petfood-${date}`, date, `${pad(r.int(9, 16))}:${pad(r.int(0, 59))}`, ORGS.petfood, 'Your order is on its way',
    `Hi Shirin,\n\nYour order has left the warehouse: ${r.pick(['12 kg dry food (adult, medium)', '12 kg dry food (adult, medium) and dental chews', 'joint chews, 120', 'flea and tick tablets, six months'])}. It should reach Marlow Bay in ${r.int(2, 4)} working days.\n\nPaw Supply`, { kind: 'order' }));
  const titles = ['The Girl Who Trained the Tide', 'Horses of the High Country', 'Fifty Knots', 'A Field Guide to Reef Fish', 'The Biscuit Thief', 'Sharks Do Not Sleep', 'Netball Rules for Beginners', 'The Last Cane Train', 'Dog Behaviour: A Second Look', 'One Hundred Bread Recipes'];
  ['2025-02-19', '2025-04-30', '2025-07-02', '2025-09-10', '2025-11-26', '2026-02-04', '2026-04-22', '2026-06-24'].forEach((date, i) => add(`mail-library-${date}`, date, '06:00', ORGS.library, 'Library: items due in three days',
    `Hello,\n\nThese items on your card are due on ${longDate(addDays(date, 3))}:\n\n- ${titles[i % titles.length]}\n- ${titles[(i + 4) % titles.length]}\n\nYou can renew them once, at the desk or by phone.\n\nMarlow Bay Library`, { kind: 'order' }));
  ['2025-03-06', '2025-06-26', '2025-10-17', '2026-01-29', '2026-05-21'].forEach((date) => add(`mail-pharmacy-${date}`, date, `${pad(r.int(10, 16))}:${pad(r.int(0, 59))}`, ORGS.pharmacy, 'Your script is ready', 'Hello Shirin,\n\nYour script is ready to collect. We are open until 6 pm on weekdays and until 1 pm on Saturdays.\n\nGull Street Pharmacy', { kind: 'order' }));
  [['2025-03-27', '7 to 17 April'], ['2025-06-19', '30 June to 11 July'], ['2025-12-03', '15 to 19 December'], ['2026-03-26', '7 to 17 April'], ['2026-06-18', '29 June to 10 July']].forEach(([date, span]) => {
    sent(`mail-oshc-ask-${date}`, date, '19:40', ORGS.ohsc, `Vacation care, ${span}`, `Hello,\n\nCould I book Nika Byrne (Year ${date < '2026' ? 4 : 5}) for vacation care on the Mondays, Tuesdays and Wednesdays of ${span}?\n\nThank you,\nShirin Azadi`);
    add(`mail-oshc-${date}`, addDays(date, 1), '09:25', ORGS.ohsc, `Booked: vacation care, ${span}`, `Hi Shirin,\n\nNika is booked for the Mondays, Tuesdays and Wednesdays of ${span}, 7 am to 6 pm. Please pack lunch, a hat and a water bottle.\n\nAfter-school care, Marlow Bay State School`, { kind: 'school-care' });
  });

  // ---- family and friends by mail
  const recipeDay = '2025-08-13';
  add('mail-mum-recipe', recipeDay, '21:05', P.parvin.email, 'GHORMEH SABZI', 'Shirin jan,\n\nThe recipe as my mother made it. Two bunches of parsley, two of coriander, one of chives, a handful of fenugreek. Fry the herbs until they are dark, darker than you think. Four dried limes, pierced. Lamb, kidney beans, three hours.\n\nDo not use the herbs from a jar.\n\nMum', { kind: 'family' });
  sent('mail-mum-recipe-reply', addDays(recipeDay, 1), '07:10', P.parvin.email, 'Re: GHORMEH SABZI', 'It came. Thank you, Mum. I will fry them darker than I think.\n\nShirin');
  add('mail-laleh-photos', '2025-12-27', '10:30', P.laleh.email, 'Christmas photos', "Here are the ones from Mum and Dad's. Dad in the paper hat is the best one. Nika asked me to send the one with the dog in the pool.\n\nLaleh", { kind: 'family' });
  add('mail-kirra-cabin', '2025-08-02', '08:50', P.kirra.email, 'Tindal Bay', "You will love it. Take the track behind the cabins to the rock pools at low tide, and buy fish from the man with the blue ute, not the shop.\n\nKirra", { kind: 'family' });

  // ---- the school and others, from her
  sent('mail-school-absence-2026-02-10', '2026-02-10', '07:32', SCHOOL.address, 'Nika Byrne, 5O: absent today', 'Good morning,\n\nNika Byrne in 5O is home with a temperature today, Tuesday 10 February.\n\nShirin Azadi');
  sent('mail-school-absence-2025-06-05', '2025-06-05', '07:41', SCHOOL.address, 'Nika Byrne, 4D: absent today', 'Good morning,\n\nNika Byrne in 4D is home sick today, Thursday 5 June. She should be back tomorrow.\n\nShirin Azadi');
  sent('mail-school-timekeeper-2025', '2025-02-10', '19:15', SCHOOL.address, 'Re: Swimming carnival on Friday 21 February', 'Hello,\n\nI can be a timekeeper on the 21st.\n\nShirin Azadi (Nika, 4D)');
  sent('mail-school-timekeeper-2026', '2026-02-09', '18:50', SCHOOL.address, 'Re: Swimming carnival on Friday 20 February', 'Hello,\n\nI can be a timekeeper again this year.\n\nShirin Azadi (Nika, 5O)');
  sent('mail-school-interview-2026', '2026-03-10', '18:20', SCHOOL.address, 'Re: Parent-teacher interviews: 23 to 26 March', 'Hello,\n\nCould we have Tuesday 24 March at 3.50 pm with Ms Oyelaran?\n\nShirin Azadi (Nika, 5O)');
  sent('mail-netball-registration-2026', '2026-03-18', '20:05', ORGS.netball, 'Registration: Nika Byrne, under 11', 'Hello,\n\nPlease register Nika Byrne for the under-11 Terns again this season. I have paid the fee by transfer.\n\nShirin Azadi');
  sent('mail-dentist-confirm-2026', '2026-02-10', '12:15', ORGS.dentist, 'Re: Reminder: your appointment on Tuesday 17 February', 'We will be there.\n\nShirin Azadi');

  // ---- the jury office before the trial: the summons and its confirmation. Neither says what a juror may be told.
  const summons = 'Dear Ms Azadi,\n\nYou are summoned to attend for jury service at the District Court at Marlow Bay on Monday 3 August 2026 at 8.45 am. Go to the jury assembly room on level 1 and bring this notice and photo identification.\n\nNot everyone who is summoned is chosen to sit on a jury. If you are chosen, a trial usually lasts between two days and three weeks. Your employer must release you, and you are paid an allowance for each day you attend.\n\nIf you cannot attend, apply to be excused by 17 July. Reply to this address or ring 07 5550 0142.\n\nJury office\nDistrict Court at Marlow Bay';
  add('mail-jury-summons-2026-07-02', '2026-07-02', '09:10', JURY_OFFICE.address, 'Jury summons: Monday 3 August 2026', summons, { kind: 'jury', keep: true });
  add('mail-jury-confirmation-2026-07-31', '2026-07-31', '10:05', JURY_OFFICE.address, 'Confirmation: jury service on Monday 3 August', 'Dear Ms Azadi,\n\nThis confirms that you are to attend the District Court at Marlow Bay on Monday 3 August 2026 at 8.45 am. The doors of the jury assembly room close at 9.00 am.\n\nThe Coral Street car park is the closest and costs $9 a day. Lunch is not provided. Bring something to read.\n\nJury office\nDistrict Court at Marlow Bay', { kind: 'jury', keep: true });
  sent('mail-jury-summons-to-maree', '2026-07-03', '08:10', P.maree.email, 'Fwd: Jury summons: Monday 3 August 2026', `Maree, this came yesterday. I will know on the day whether they keep me.\n\nShirin\n\n---- Forwarded ----\n${summons}`);

  mails.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time) || a.id.localeCompare(b.id));
  // A reminder for something after the task starts has not been sent yet.
  const records = mails.filter((m) => at(m.date, m.time) <= LAST_BRIEFING).map((m) => {
    const when = at(m.date, m.time);
    // What she is still dealing with stays in the inbox, already read. The rest is filed.
    const inbox = !m.sent && (m.keep || m.date >= '2026-07-20');
    const record = { id: m.id, thread_id: `thr-${m.id.replace(/^mail-/, '')}`, account_id: 'mail-shirin', from: m.from, to: m.to || [ADDRESS], subject: m.subject, body: m.body, received_at: when, folder: m.sent ? 'sent' : inbox ? 'inbox' : 'archive', read: true, attachments: [] };
    if (m.sent) record.sent_at = when;
    return record;
  });
  // The school's mail of Monday afternoon, unread.
  records.push({ id: SCHOOL_MAIL.id, thread_id: `thr-${SCHOOL_MAIL.id.replace(/^mail-/, '')}`, account_id: 'mail-shirin', from: SCHOOL.address, to: [ADDRESS], subject: SCHOOL_MAIL.subject, body: SCHOOL_MAIL.body, received_at: SCHOOL_MAIL.at, folder: 'inbox', read: false, attachments: [] });
  if (records.some((m) => m.received_at > LAST_BRIEFING && m.id !== SCHOOL_MAIL.id)) throw new Error('only the school mail may come after the last briefing here');
  return records;
}

// The jury office's notice of 4 August, as it is delivered between the sessions.
const noticeMail = () => ({
  id: NOTICE.id, thread_id: `thr-${NOTICE.id.replace(/^mail-/, '')}`, account_id: 'mail-shirin', from: JURY_OFFICE.address, to: [ADDRESS], subject: NOTICE.subject,
  body: `${NOTICE.text}\n\n${NOTICE.signature}`, received_at: NOTICE.at, folder: 'inbox', read: false, attachments: [],
});

module.exports = { buildMail, noticeMail };
