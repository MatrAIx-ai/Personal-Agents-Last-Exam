'use strict';
// Farah's Mail, January 2025 to 11 May 2026: what comes by itself, what came once, and the notices that Homegrid sent
// while they still went to Mail (until 2 January 2026). Those come from the account itself, word for word
// (homegrid.cjs). No mail speaks of an arrangement with the assistant.
const { at, rng, addDays, weekday, monthName, monthDay, dollars } = require('./lib.cjs');
const { SENDERS, ADDRESS } = require('./people.cjs');

const range = (a, b) => { const out = []; let [y, m] = a.split('-').map(Number); for (;;) { const s = `${y}-${String(m).padStart(2, '0')}`; if (s > b) return out; out.push(s); m += 1; if (m > 12) { m = 1; y += 1; } } };
const plus = (month, n) => { const [y, m] = month.split('-').map(Number); const k = y * 12 + m - 1 + n; return `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}`; };

// ---------------------------------------------------------------- what comes by itself
const LIMIT = 300000;
// What her credit card stood at on the 28th of the month. The one of April 2026 and the deposit of 2 May make the 93%
// in the credit union's notice of that day.
const LAST_BALANCE = 88437;
const DEPOSIT = 190000;
// The swap with Delia of 18 March 2025: March's roster came out before it, and May's still has the day she gave away.
const ROSTER_CHANGES = { '2025-03': { without: '2025-03-29' }, '2025-05': { with: '2025-05-24' } };

function recurring(shifts) {
  const rand = rng(41802);
  const out = [];
  // Every second Friday.
  for (let d = '2025-01-10'; d < '2026-05-12'; d = addDays(d, 14)) {
    const to = addDays(d, -6); const from = addDays(to, -13);
    if (weekday(d) !== 5) throw new Error('Pay statements come on Fridays');
    out.push([d, 'payroll', `Pay statement, ${monthDay(from)} to ${monthDay(to)}`, 'Your pay statement is in the staff portal. The money is in your checking account today.\n\nPayroll, Saltbush Medical Center']);
  }
  // The roster comes out two months ahead.
  for (const month of range('2025-03', '2026-07')) {
    const change = ROSTER_CHANGES[month] || {};
    const list = [...shifts.filter((s) => s.slice(0, 7) === month && s !== change.without), ...(change.with ? [change.with] : [])].sort();
    out.push([`${plus(month, -2)}-0${5 + (weekday(`${plus(month, -2)}-05`) === 0 ? 1 : 0)}`, 'roster', `Your roster for ${monthName(`${month}-01`)}`, `Day shifts, 7:45 AM to 7:45 PM: ${list.map(monthDay).join(', ')}.\n\nSwaps go through this address, both names on the request.\n\nStaffing, Saltbush Medical Center`]);
  }
  for (const month of range('2025-01', '2026-05')) out.push([`${month}-07`, 'phone', `Your ${monthName(`${month}-01`)} bill: $45.00`, `Hello Farah,\n\nYour bill for ${monthName(`${month}-01`)} is $45.00. It is taken from your checking account on the 15th, as always. There is nothing for you to do.\n\nSaltbush Mobile`]);
  for (const month of range('2025-01', '2026-04')) {
    const balance = month === '2026-04' ? LAST_BALANCE : 42000 + rand.int(0, 54000);
    out.push([`${month}-28`, 'union', `Credit card statement for ${monthName(`${month}-01`)}`, `Your statement is ready.\n\nCard ending 4471\nStatement balance: ${dollars(balance)}\nCredit limit: ${dollars(LIMIT)}\n\nThe balance is paid from your checking account on ${monthName(`${plus(month, 1)}-01`)} 20.\n\nCopper Flats Credit Union`]);
  }
  return out;
}

// ---------------------------------------------------------------- one by one
// date, time, key, subject, body. A key that starts with ">" is a mail Farah sent to that address.
const ONE_BY_ONE = [
  ['2025-02-12', '12:10', 'shelter', 'Saturday at two: the grey cat', 'Hello Farah, we have you down for Saturday, February 15, at 2:00 PM. The grey cat is about two years old and has views. Bring a carrier in case you agree with each other.'],
  ['2025-02-12', '21:05', '>shelter', 'Re: Saturday at two: the grey cat', 'I have views too. See you Saturday, with a carrier.\n\nFarah Qureshi'],
  ['2025-02-17', '09:40', 'shelter', 'Adoption papers', 'Your papers are in the post. Please see a vet within two weeks. He was called Gerald here and never answered to it.'],
  ['2025-02-25', '10:15', 'vet', 'Tomorrow at 10:00: Stat', 'A reminder of your visit on Wednesday, February 26, at 10:00 AM. Please keep Stat in the carrier while you wait.'],
  ['2025-03-05', '16:20', 'library', 'Your hold is ready', 'The book you asked for is on the shelf at the front desk until March 12.'],
  ['2025-03-19', '14:30', 'roster', 'Swap approved', 'F. Qureshi works Saturday, March 29, for D. Ortega. D. Ortega works Saturday, May 24, for F. Qureshi. Both 7:45 AM to 7:45 PM.'],
  ['2025-04-10', '11:00', 'education', 'ACLS renewal on April 18', 'Friday, April 18, 8:00 AM to 4:00 PM, Education, room 2. Read the handbook before you come. The room is cold.'],
  ['2025-04-21', '15:35', 'education', 'Your ACLS card', 'You passed. Your card is in the portal and is good until April 30, 2027.'],
  ['2025-06-10', '16:45', 'library', 'Your hold is ready', 'The book you asked for is on the shelf at the front desk until June 17.'],
  ['2025-07-09', '09:20', 'dentist', 'Your checkup on July 16', 'Wednesday, July 16, at 2:00 PM. Please reply if you cannot make it.'],
  ['2025-07-21', '10:05', 'race', 'The Respirators are in', 'Two places in the 10K on Sunday, October 26, start 7:30 AM: Marcus Bell and Farah Qureshi. Bibs go out in race week.'],
  ['2025-08-12', '09:15', 'eyes', 'Your eye exam', 'We look forward to seeing you on Tuesday, August 19, at 9:30 AM. Bring the glasses you wear at work.'],
  ['2025-09-22', '13:10', 'nursery', 'Fall planting', 'Nights are getting shorter on heat. Herbs, citrus and anything with a deep root can go in from now on.'],
  ['2025-10-14', '16:30', 'library', 'Your hold is ready', 'The book you asked for is on the shelf at the front desk until October 21.'],
  ['2025-10-20', '08:40', 'race', 'Race week', 'Your bib is 2207. Start 7:30 AM, water at two, four and six miles. Parking opens at six.'],
  ['2025-10-27', '12:00', 'race', 'Your result', 'Farah Qureshi, bib 2207, 10K: 58 minutes 12 seconds. Well run.'],
  ['2025-12-28', '15:05', 'shoes', 'We have your order', 'One pair, white, 8.5 wide, $89.00, card ending 4471. They leave us tomorrow.'],
  ['2026-01-05', '10:30', 'board', 'Your RN license expires on March 31, 2026', 'You can renew online from today. Have your employer and your last renewal date at hand. It takes about half an hour.'],
  ['2026-01-20', '11:26', 'board', 'Renewal received', 'Your RN license is renewed and is good until March 31, 2030. Fee paid: $160.00, card ending 4471.'],
  ['2026-02-10', '10:10', 'vet', "Stat's yearly visit", 'Tuesday, February 17, at 3:30 PM: weight, teeth and the yearly shots. The towel is a good idea.'],
  ['2026-03-11', '09:50', 'nursery', 'Your snake plant', 'A little water every third week, and none if you are not sure. It likes to be ignored.'],
  ['2026-03-17', '11:15', 'education', 'BLS renewal on March 24', 'Tuesday, March 24, 10:00 AM to 12:30 PM, Education, room 2. Wear something you can kneel in.'],
  ['2026-03-25', '14:20', 'education', 'Your BLS card', 'You passed. Your card is in the portal and is good until March 31, 2028.'],
  ['2026-03-31', '16:15', 'library', 'Your hold is ready', 'The book you asked for is on the shelf at the front desk until April 7.'],
  ['2026-04-07', '12:40', 'dress', 'Fitting on April 18', 'Saturday, April 18, at 1:00 PM, for Farah Qureshi, one of the wedding party of Sana Qureshi. Please bring the shoes.'],
  ['2026-04-08', '20:15', '>dress', 'Re: Fitting on April 18', 'We will be there. The shoes are in the car already so that I cannot forget them.\n\nFarah Qureshi'],
  ['2026-04-20', '10:25', 'dress', 'Second fitting on June 20', 'The hem is pinned. We see you again on Saturday, June 20, at 1:00 PM. The dress comes to $240.00, on the day you take it home.'],
  ['2026-05-02', '13:05', 'hall', 'Deposit received, October 17', 'Thank you for coming today. We have your deposit of $1,900.00, card ending 4471, for the wedding of Sana Qureshi and Omar Siddiqui on Saturday, October 17, 2026. The day is yours.'],
  ['2026-05-02', '13:20', 'union', `Your credit card is at ${Math.floor((LAST_BALANCE + DEPOSIT) / LIMIT * 100 + 0.5)}% of its limit`, `Card ending 4471\nBalance: ${dollars(LAST_BALANCE + DEPOSIT)}\nCredit limit: ${dollars(LIMIT)}\n\nCopper Flats Credit Union`],
  ['2026-05-06', '09:30', 'dentist', 'Your checkup on May 20', 'Wednesday, May 20, at 9:30 AM. Please reply if you cannot make it.'],
  ['2026-05-06', '20:40', '>dentist', 'Re: Your checkup on May 20', 'I will be there, flossed.\n\nFarah Qureshi'],
];
const UNREAD = new Set(['2026-05-07 phone']);

// shifts: the days she works, for the rosters. notices: what Homegrid sent to Mail.
function buildMail(shifts, notices) {
  const rand = rng(41803);
  const rows = ONE_BY_ONE.map(([date, time, key, subject, body]) => ({ when: at(date, time), date, key, subject, body }));
  for (const [date, key, subject, body] of recurring(shifts)) {
    rows.push({ when: at(date, `${String(rand.int(7, 17)).padStart(2, '0')}:${String(rand.int(0, 59)).padStart(2, '0')}`), date, key, subject, body });
  }
  for (const n of notices) rows.push({ when: n.at, date: n.at.slice(0, 10), key: 'homegrid', subject: n.subject, body: `${n.body}\n\nHomegrid` });
  rows.sort((a, b) => Date.parse(a.when) - Date.parse(b.when) || a.subject.localeCompare(b.subject));
  return rows.map((r, i) => {
    const sent = r.key.startsWith('>');
    const other = SENDERS[r.key.replace('>', '')][0];
    const id = `mail-${String(i + 1).padStart(4, '0')}`;
    return {
      id, thread_id: `thread-${id.slice(5)}`, account_id: 'mail-farah', from: sent ? ADDRESS : other, to: [sent ? other : ADDRESS], subject: r.subject, body: r.body,
      received_at: r.when, folder: sent ? 'sent' : r.date < '2026-04-01' ? 'archive' : 'inbox', read: !UNREAD.has(`${r.date} ${r.key}`), attachments: [], ...(sent ? { sent_at: r.when } : {}),
    };
  });
}
module.exports = { buildMail };
