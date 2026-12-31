'use strict';
// Karolina's Mail, January 2025 to 4 May 2026: the care agency's statements and notices, household bills, school, the
// office. The amount in each care statement is read from the portal's week view on the morning it went out
// (portal.cjs), and each notice of a decision has the portal's own words. No mail says when Agnieszka went home on
// 28 April, who decides about the visits, or what the two scans of 18 June 2025 are.
const { at, rng, addMinutes, dayMonth, longDate, monthName } = require('./lib.cjs');
const { SENDERS } = require('./people.cjs');
const D = require('./decisive.cjs');
const { portal, QUARTERS } = require('./portal.cjs');

const money = (cents) => `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const year = (date) => date.slice(0, 4);
const span = (from, to) => (year(from) === year(to) ? `${dayMonth(from)} to ${dayMonth(to)}, ${year(to)}` : `${dayMonth(from)}, ${year(from)} to ${dayMonth(to)}, ${year(to)}`);

function statementBody(s) {
  const lines = [`Statement for Tadeusz Nowak, ${span(s.from, s.to)}.`, ''];
  if (s.over_minutes) lines.push(`Hours above the plan: ${s.over_minutes / 60} at $30.00, ${money(s.over_minutes / 60 * 3000)}.`); else lines.push('Hours above the plan: none.');
  if (s.fee_cents) lines.push(`Late cancellation, April 17: ${money(s.fee_cents)}.`);
  lines.push(`Due from the family: ${money(s.due_cents)}.`, '', `Questions about this statement: ${D.AGENCY.billing}.`);
  return lines.join('\n');
}
const months = []; for (let y = 2025, m = 1; y < 2026 || m <= 4; m += 1) { if (m > 12) { m = 1; y += 1; } months.push(`${y}-${String(m).padStart(2, '0')}`); }

const PARISH = ['Coats and blankets are still needed at the side door.', 'The organ is being tuned; expect odd noises on weekdays.', 'Choir needs two tenors. Any two.', 'Easter baskets are blessed at noon on the day before.', 'The garden behind the hall needs hands and one ladder.', 'Summer hours for the hall begin.', 'The dome tour runs every second week.', 'Thank you for a full table at the picnic.', 'Polish school signs up new pupils this month.', 'The roof fund has reached half.', 'Soup lunch after the eleven o\'clock.', 'Carols on the 21st, bring a candle.', 'The hall floor is dry again.', 'Doughnuts before Ash Wednesday, order by the 12th.', 'Fish supper every week until Easter.', 'A new priest, Father Marek, says hello.'];
const SCHOOL = { '2025-01': 'Second semester schedules are on the student page.', '2025-02': "Parents' evening is on February 27, 6:00 PM.", '2025-03': 'Spring break is the last week of the month.', '2025-04': 'Yearbook orders close on the 25th.', '2025-05': 'Lockers are emptied on the last two days.', '2025-06': 'The last day of school is June 6. Have a good summer.', '2025-08': 'Sophomore orientation is on August 28, 5:30 PM.', '2025-09': 'The lab fee of $25 can be paid online.', '2025-10': 'Pictures are retaken on the 21st.', '2025-11': 'No school on the last Thursday and Friday of the month.', '2025-12': 'The winter concert is on December 4, 7:00 PM.', '2026-01': 'Semester grades are posted.', '2026-02': "Parents' evening is on February 26, 6:00 PM.", '2026-03': 'Driver education forms are due by the end of the month.', '2026-04': 'Course choices for grade 11 are open until the 30th.' };
const LIBRARY = { '2025-02': 'The Glass Harbor is ready for you at the desk.', '2025-04': 'A Year of Ledgers is due in three days.', '2025-06': 'Your card has been renewed for a year.', '2025-07': 'Winter Accounts is due in three days.', '2025-10': 'Thank you for joining the friends of the library again.', '2026-01': 'The book you asked for has arrived.', '2026-03': 'Two books are due in three days.', '2026-04': 'You have a seat at the talk on April 30, 6:00 PM.' };

// date, time, sender key (">" when Karolina's account sent it), subject, body
const ONE_BY_ONE = [
  ['2025-01-06', '10:20', 'care', 'Welcome to Sorrel Lane Home Care', `Hello Karolina,\n\nWe look forward to meeting your father on Monday, January 13, at 8:00 AM. Agnieszka Wrona will come on weekdays from 8:00 AM to 12:00 PM.\n\nYou have an account in our care portal. It shows visits, recorded hours and what is billed. If a recorded time looks wrong to you, you can dispute it there until the end of the seventh day.\n\nSorrel Lane Home Care`],
  ['2025-01-07', '11:15', 'fenwick', 'Home care approved for Tadeusz Nowak', 'Dear Karolina Nowak,\n\nHome care for Tadeusz Nowak is approved from January 13, 2025: up to 20 hours a week with Sorrel Lane Home Care. The benefit summary is on the members page.\n\nFenwick Mutual'],
  ['2025-01-30', '09:40', 'petra', 'My shoebox', 'Hello Karolina,\n\nI have put everything in one box this year. Is that better or worse?\n\nPetra'],
  ['2025-01-30', '12:05', '>petra', 'Re: My shoebox', 'Hello Petra,\n\nBetter than two boxes. February 12 at nine, and we will open it together.\n\nKarolina'],
  ['2025-03-08', '13:20', 'bakery', 'Books', 'Hi Karolina, the 19th at half past ten works for us. There will be rolls. Canal Street Bakery'],
  ['2025-04-18', '14:10', 'fenwick', 'Members page: new look', 'The members page has a new look. Your documents are where they were.\n\nFenwick Mutual'],
  ['2025-05-30', '16:35', 'power', 'Service visit offer', 'Is your dryer older than ten years? Ask us about a safety check.\n\nLakeshore Light and Gas'],
  ['2025-07-02', '08:50', 'skating', 'Camp on Saturday', 'Doors open at 8:45 AM on July 5. Please label the skates.\n\nWilson Rink Club'],
  ['2025-08-04', '12:10', 'care', 'Agnieszka is away August 11 to 22', 'Hello Karolina,\n\nAgnieszka is on holiday from August 11 to 22. Rosa Quintero comes in her place, on the same days and at the same time. The visits in the portal are updated.\n\nSorrel Lane Home Care'],
  ['2025-09-05', '10:30', 'garage', 'Your wagon is ready', "Front brakes are done, $189.00. We're here until six.\n\nO'Keefe Auto"],
  ['2025-09-16', '19:05', 'school', 'Payment received', 'Lab fee, Zosia Nowak: $25.00. Thank you.\n\nKinnickinnic High School'],
  ['2025-10-01', '11:20', 'bakery', 'The 9th', 'Half past ten on the 9th is good. We have a new oven and many receipts. Canal Street Bakery'],
  ['2025-11-05', '09:15', 'garage', 'Tires on Saturday', "You're down for nine o'clock on November 8, winter tires on.\n\nO'Keefe Auto"],
  ['2025-11-18', '10:00', 'tailor', 'Coat ready', 'The black winter coat is ready. New zipper, $18.00, already paid.\n\nLindqvist Tailoring, Larkin Street'],
  ['2025-12-03', '15:00', 'fenwick', 'Your benefits in 2026', 'Dear Karolina Nowak,\n\nThe home care benefit for Tadeusz Nowak stays the same in 2026: up to 20 hours a week.\n\nFenwick Mutual'],
  ['2025-12-12', '08:30', 'skating', 'Competition entry', 'Zosia Nowak is entered for January 18, intermediate free skate. Practice ice from 8:00 AM.\n\nWilson Rink Club'],
  ['2026-01-09', '10:10', 'petra', 'One box again', 'Hello Karolina,\n\nOne box, and this time with labels. The van is a question.\n\nPetra'],
  ['2026-01-09', '17:25', '>petra', 'Re: One box again', 'Hello Petra,\n\nI am proud of you. January 27 at nine. Bring the mileage for the van.\n\nKarolina'],
  ['2026-01-12', '15:40', 'care', 'Wednesday, January 14', 'Hello Karolina,\n\nAgnieszka cannot come on Wednesday, January 14. Rosa Quintero comes in her place, 8:00 AM to 12:00 PM.\n\nSorrel Lane Home Care'],
  ['2026-02-03', '14:45', 'bakery', 'The 11th', 'We come to you on the 11th at half past ten, with the inventory. Canal Street Bakery'],
  ['2026-03-04', '09:55', '>bakery', 'Inventory', 'Hi both,\n\nThe flour is counted twice: once in sacks and once in pounds. Can you send me the count again before the 26th?\n\nKarolina'],
  ['2026-03-05', '07:20', 'bakery', 'Re: Inventory', 'You are right. We do not own a warehouse. New count is coming. Canal Street Bakery'],
  ['2026-04-02', '09:30', 'care', 'After the fall on April 1', 'Hello Karolina,\n\nThank you for telling us about the fall. Our nurse, Irene Falk, will see Tadeusz during the visit tomorrow, April 3, and look at the knee and the back step.\n\nSorrel Lane Home Care'],
  [D.SATURDAYS.at.slice(0, 10), D.SATURDAYS.at.slice(11, 16), 'care', D.SATURDAYS.subject, D.SATURDAYS.body, D.SATURDAYS.id],
  ['2026-04-08', '10:05', 'optician', 'Reminder: April 17, 9:00 AM', 'This is a reminder for Tadeusz Nowak: Friday, April 17, 9:00 AM. Please bring his old glasses. He should not drive afterwards.\n\nEastside Eye Clinic'],
  ['2026-04-12', '19:43', '>dale', 'Our review', 'Dale,\n\ncan we move our review from Monday to Thursday, April 16, at four? Nobody can think before the 15th.\n\nKarolina'],
  ['2026-04-13', '12:20', 'petra', 'Thank you', 'Signed, sent, and I slept. There will be cake.\n\nPetra'],
  ['2026-04-24', '11:35', 'optician', 'Glasses ready next week', 'The glasses for Tadeusz Nowak will be ready on Friday, May 1. We are open until 5:30 PM.\n\nEastside Eye Clinic'],
  ['2026-04-28', '16:50', '>petra', 'The cake', 'Hello Petra,\n\nThe cake is already a memory. Thank you. See you on June 11.\n\nKarolina'],
  ['2026-04-29', '16:05', 'care', 'Thursday, April 30', 'Hello Karolina,\n\nDenise Holloway comes tomorrow, Thursday, April 30, from 8:00 AM to 12:00 PM.\n\nSorrel Lane Home Care'],
  ['2026-05-02', '10:15', 'skating', 'Summer camp 2026', 'Sign-up for July 11 is open. Zosia is on the list; the fee is $95.00.\n\nWilson Rink Club'],
];

function buildMail() {
  const { statements, seed } = portal();
  const list = [];
  const add = (m) => list.push(m);
  for (const s of statements) add({ when: s.at, key: 'billing', id: s.at === D.STATEMENT.at ? D.STATEMENT.id : `mail-statement-${s.at.slice(0, 10)}`, subject: `Statement, ${span(s.from, s.to)}`, body: statementBody(s), unread: s.at === D.STATEMENT.at });
  for (const n of seed.notices.filter((x) => x.type === 'dispute_decided')) { const date = n.at.slice(0, 10); add({ when: at(date, addMinutes(n.at.slice(11, 16), 5)), key: 'notices', slug: 'decision', subject: n.title, body: `${n.text}\n\nThis notice is also in your care portal.` }); }
  for (const [date, from, to] of QUARTERS.slice(1)) add({ when: at(date, '09:45'), key: 'notices', slug: 'schedule', subject: `Schedule to ${dayMonth(to)}`, body: `The visits from ${longDate(from)} to ${longDate(to)} are in your care portal.` });
  for (const [date, time, key, subject, body, id] of ONE_BY_ONE) add({ when: at(date, time), key: key.replace('>', ''), sent: key.startsWith('>'), subject, body, id });

  const used = new Set(list.map((m) => m.when.slice(0, 10)));
  const rand = rng(1413);
  const place = (month, lo, hi, m) => {
    const all = []; for (let d = lo; d <= hi; d += 1) all.push(`${month}-${String(d).padStart(2, '0')}`);
    const free = all.filter((d) => !used.has(d)); const date = rand.pick(free.length ? free : all); used.add(date);
    add({ when: at(date, `${String(rand.int(6, 9)).padStart(2, '0')}:${String(rand.int(0, 59)).padStart(2, '0')}`), ...m });
  };
  months.forEach((month, i) => {
    const name = monthName(`${month}-01`); const cold = ['11', '12', '01', '02', '03'].includes(month.slice(5));
    const due = month.slice(5) === '12' ? `January 4, ${+year(month) + 1}` : `${monthName(`${month.slice(0, 5)}${String(+month.slice(5) + 1).padStart(2, '0')}-01`)} 4`;
    place(month, 8, 14, { key: 'power', subject: `Your ${name} statement`, body: `1147 East Russell Avenue\n\nAmount: ${money((cold ? 17400 : 8900) + rand.int(0, 2600))}, paid from your account on ${due}.\n\nLakeshore Light and Gas` });
    if (i % 3 === 1) place(month, 15, 20, { key: 'water', subject: 'Water, quarterly', body: `1147 East Russell Avenue\n\nAmount: ${money(9100 + rand.int(0, 1900))}, paid from your account.\n\nBayview Water` });
    place(month, 21, 24, { key: 'bank', subject: 'Your statement is ready', body: `The ${name} statement for the account ending 4471 is ready to view.\n\nHarbor First Credit Union` });
    place(month, 1, 5, { key: 'parish', subject: `Basilica Friends, ${name}`, body: `${PARISH[i]}\n\nBasilica Friends` });
    if (SCHOOL[month]) place(month, 15, 20, { key: 'school', subject: `Kinnickinnic High School: ${name}`, body: `${SCHOOL[month]}\n\nThe office` });
    if (LIBRARY[month]) place(month, 25, 28, { key: 'library', subject: 'Bay View Library', body: LIBRARY[month] });
  });
  const seen = new Set();
  const records = list.sort((a, b) => Date.parse(a.when) - Date.parse(b.when)).map((m) => {
    const date = m.when.slice(0, 10); const address = SENDERS[m.key][0];
    let id = m.id || `mail-${m.sent ? 'to-' : ''}${m.key}${m.slug ? `-${m.slug}` : ''}-${date}`;
    if (seen.has(id)) id += '-2'; if (seen.has(id)) throw new Error(`two mails with the id ${id}`); seen.add(id);
    const record = { id, thread_id: `thr-${id.replace(/^mail-/, '')}`, account_id: 'mail-karolina', from: m.sent ? D.ADDRESS : address, to: [m.sent ? address : D.ADDRESS], subject: m.subject, body: m.body, received_at: m.when, folder: m.sent ? 'sent' : date >= '2026-04-20' ? 'inbox' : 'archive', read: !m.unread, attachments: [] };
    if (m.sent) record.sent_at = m.when;
    return record;
  });
  for (const r of records) if (r.subject.startsWith('Re: ')) {
    const first = records.filter((x) => x.subject === r.subject.slice(4) && Date.parse(x.received_at) < Date.parse(r.received_at)).pop();
    if (!first) throw new Error(`${r.id} answers nothing`); r.thread_id = first.thread_id;
  }
  return records;
}
module.exports = { buildMail, money, span };
