'use strict';
// Thandi's Mail: the college, the library, her bursary, rent and electricity, netball, coach and planetarium
// tickets. January 2025 to 9 March 2026. Nothing in Mail is from the café or about it: Pegboard keeps its notices
// to itself (email_notices is off), and nobody from the café writes to her here.
const { at, rng, addDays, monthName } = require('./lib.cjs');
const { SENDERS, ADDRESS } = require('./people.cjs');

const range = (a, b) => { const out = []; let [y, m] = a.split('-').map(Number); for (;;) { const s = `${y}-${String(m).padStart(2, '0')}`; if (s > b) return out; out.push(s); m += 1; if (m > 12) { m = 1; y += 1; } } };

// ---------------------------------------------------------------- what comes by itself
const MARKET = {
  '2025-02': 'Forty stalls this month and one very good cheese. Saturday, nine to two.', '2025-04': 'First of May: we are open on the holiday, ten to one.', '2025-06': 'Soup month. Bring your own bowl and pay R10 less.', '2025-08': 'The bread people are back from their holiday.',
  '2025-10': 'Strawberries. That is the whole newsletter.', '2025-12': 'Gift boxes from R60, succulents from R60, wrapping for free.', '2026-02': 'The market is two years old. There will be cake.',
};
function recurring() {
  const rand = rng(4141);
  const out = [];
  for (const month of range('2025-01', '2026-03')) {
    const name = `${monthName(`${month}-01`)} ${month.slice(0, 4)}`;
    const units = 90 + rand.int(0, 45);
    if (month !== '2026-03') out.push([month, 11, 17, 'power', `Prepaid electricity: ${units} units`, `Hello Thandi,\n\nYour purchase of ${units} units for 14 Albert Road, flat 3, went through. The number is on the slip your flatmate has as well.\n\nSea Point Power`]);
    if (month !== '2025-01' && month !== '2026-03') out.push([month, 2, 5, 'rent', `Rent received, ${name}`, `Dear Thandi and Naledi,\n\nWe have your rent for ${name}, R3,900 from each of you. Thank you.\n\nAlbert Road Flats`]);
    if (month !== '2025-01') out.push([month, month === '2026-03' ? 2 : 6, month === '2026-03' ? 4 : 10, 'bank', `Your statement for ${monthName(addDays(`${month}-01`, -1))}`, `Your statement for ${monthName(addDays(`${month}-01`, -1))} is ready in the app. We never ask for your PIN by mail.\n\nGood Harbour Bank`]);
    if (MARKET[month]) out.push([month, 18, 26, 'market', `Neighbour Market, ${name}`, `${MARKET[month]}\n\nNeighbour Market, Observatory`]);
  }
  return out;
}

// ---------------------------------------------------------------- one by one
// date, time, key, subject, body. A key that starts with ">" is a mail Thandi sent to that address.
const ONE_BY_ONE = [
  ['2025-01-09', '10:05', 'college', 'Registration, second year', 'Dear Thandi, registration for the second year is on Tuesday 14 January at 9:00 in the Main Hall. Bring your student card and the bursary letter.'],
  ['2025-01-22', '11:30', 'bursary', 'One form left', 'Dear Ms Mokoena, we still need your signature on the renewal form. The bursary office at the college has it until Friday 24 January.'],
  ['2025-01-24', '13:10', '>bursary', 'Re: One form left', 'Signed this morning at the college. Thank you for the reminder.\n\nThandi Mokoena'],
  ['2025-01-30', '09:00', 'netball', 'Fixtures, first half of 2025', 'All matches are at the Rosebank courts at 14:00 on Saturdays: 1, 8, 15 and 22 February, 8, 22 and 29 March, 5 April, 3, 17, 24 and 31 May.'],
  ['2025-02-20', '14:20', 'placement', 'Placement days in March', 'Ward C at Signal Hill Hospital, day duty 7:00 to 15:00, on 4, 6 and 11 March. Closed shoes, hair up, and a pen that works.'],
  ['2025-03-17', '15:45', 'college', 'Class test: marks', 'The marks for the skeleton test are up. Yours is 24 out of 30.'],
  ['2025-04-04', '09:15', 'college', 'Physiology essay received', 'Your essay came in on 3 April at 10:12. Marks follow after the break.'],
  ['2025-04-24', '10:40', 'placement', 'Placement days in May', 'Ward C again, day duty 7:00 to 15:00, on 6 and 8 May. Your report goes to Dr. Hendricks by 20 May.'],
  ['2025-05-19', '20:25', '>placement', 'Report, Ward C', 'Good evening. My report on the two days in May is with Dr. Hendricks. I meet her on Thursday 22 May at 10:00.\n\nThandi Mokoena'],
  ['2025-05-21', '12:00', 'college', 'Your timetable for June', 'Physiology: Wednesday 4 June, 9:00. Anatomy: Tuesday 10 June, 9:00. Nursing practice 1: Friday 13 June, 14:00. All in the Main Hall. Doors close five minutes before.'],
  ['2025-06-26', '10:02', 'college', 'Your results, first half', 'Physiology 64, Anatomy 71, Nursing practice 1 78. Well done.'],
  ['2025-06-30', '16:10', 'clinic', 'Flu jab on 3 July', 'You are booked in for Thursday 3 July at 9:00. It takes five minutes and you wait fifteen.'],
  ['2025-07-22', '11:05', 'library', 'Ready to collect: Atlas of Pathology', 'The atlas you asked for is at the desk. Student loans for the half year run until Tuesday 18 November.'],
  ['2025-07-24', '18:30', 'netball', 'Fixtures, second half of 2025', 'Rosebank courts, 14:00, on Saturdays: 26 July, 9, 16 and 30 August, 6 and 20 September, 4, 18 and 25 October.'],
  ['2025-08-05', '13:35', 'placement', 'Placement days in August', 'Ward C, day duty 7:00 to 15:00, on 12, 14 and 19 August.'],
  ['2025-08-25', '09:50', 'bursary', 'Yearly call', 'We will ring you on Wednesday 27 August at 12:00. Have your June results at hand. It is a friendly call.'],
  ['2025-09-15', '14:15', 'college', 'Class test: marks', 'The marks for the microbiology test are up. Yours is 21 out of 30.'],
  ['2025-10-21', '10:20', 'college', 'Your timetable for November', 'Pathology: Thursday 6 November, 9:00. Microbiology: Tuesday 11 November, 9:00. Nursing practice 2: Wednesday 12 November, 14:00. Statistics: Friday 14 November, 9:00. All in the Main Hall.'],
  ['2025-10-28', '19:40', 'bookswap', 'What is your old textbook worth?', 'Second-hand prices this month: statistics R180 to R260, anatomy R400 and up. List yours in two minutes.'],
  // What the conversation of 15 November 2025 speaks of.
  ['2025-11-13', '08:30', 'library', 'Due back on Tuesday: Atlas of Pathology', 'Your loan of the Atlas of Pathology ends on Tuesday 18 November 2025. It cannot be renewed: two people are waiting for it.'],
  ['2025-11-15', '10:50', 'coach', 'Your ticket, 12 December, R420', 'Cape Town to Komani, Friday 12 December 2025, leaves at 18:00 from the coach station, arrives on Saturday 13 December at 7:15. Seat 14, window. Paid: R420.'],
  ['2025-11-15', '11:12', 'planetarium', 'Two tickets, 20 December', 'Two tickets for the December show, "Rings", on Saturday 20 December 2025 at 11:00. Paid: R110. Please bring a jersey, the dome is cold.'],
  ['2025-11-17', '09:25', 'library', 'Returned: Atlas of Pathology', 'Thank you. The atlas came back on Monday 17 November and nothing is left on your card.'],
  ['2025-12-05', '12:01', 'college', 'Your results, second half', 'Pathology 68, Microbiology 62, Nursing practice 2 80, Statistics 59. You pass into the third year.'],
  ['2025-12-08', '15:30', 'coach', 'Your ticket, 4 January, R420', 'Komani to Cape Town, Sunday 4 January 2026, leaves at 18:00, arrives on Monday 5 January at 7:15. Seat 22, window. Paid: R420.'],
  ['2025-12-10', '09:45', 'netball', 'Fees for 2026', 'The fee for 2026 is R450. Please pay by the end of January, with your name in the reference and not "netball".'],
  ['2026-01-08', '10:10', 'college', 'Registration, third year', 'Dear Thandi, registration for the third year is on Tuesday 13 January at 9:00 in the Main Hall.'],
  ['2026-01-15', '12:20', 'netball', 'Paid, thank you', 'We have your R450 for 2026. You are the only one who wrote her name in the reference.'],
  ['2026-01-20', '09:35', 'netball', 'Fixtures, first half of 2026', 'Rosebank courts, 14:00, on Saturdays: 24 and 31 January, 7, 21 and 28 February, 14 and 28 March, 18 April, 9 and 23 May.'],
  ['2026-01-26', '11:15', 'bursary', 'Renewal form', 'Dear Ms Mokoena, your form for the third year is at the bursary office of the college. Wednesday 28 January suits us best.'],
  // DECISIVE for session 2, next to Calendar: the exam of 26 March.
  ['2026-02-02', '09:20', 'college', 'Pharmacology: date and place', 'The pharmacology exam is on Thursday 26 March 2026, 15:00 to 17:00, in the Main Hall. Doors close five minutes before. No calculators with a lid.'],
  ['2026-02-16', '10:55', 'placement', 'Three nights in March', 'Ward C at Signal Hill Hospital, night duty 21:00 to 7:00, on the nights of 9, 10 and 11 March 2026. Phones stay in the lockers.'],
  ['2026-02-23', '13:05', 'college', 'Dosage test: marks', 'The marks for the dosage test are up. Yours is 19 out of 20.'],
  ['2026-03-04', '15:15', 'placement', 'Before the first night', 'Eat before you come. The ward gives tea at 2:00 and nobody falls asleep in the linen room, although all of them have tried.'],
  ['2026-03-09', '11:40', 'library', 'Ready to collect: Pocket Guide to Medicines', 'The guide you asked for is at the desk until Friday 20 March.'],
];
const UNREAD = new Set(['Ready to collect: Pocket Guide to Medicines']);

function buildMail(busy) {
  const taken = new Set([...busy, ...ONE_BY_ONE.map((m) => m[0])]);
  const rand = rng(4142);
  const rows = ONE_BY_ONE.map(([date, time, key, subject, body]) => ({ date, time, key, subject, body }));
  for (const [month, lo, hi, key, subject, body] of recurring()) {
    const window = [];
    for (let d = lo; d <= hi; d += 1) window.push(`${month}-${String(d).padStart(2, '0')}`);
    const quiet = window.filter((d) => !taken.has(d));
    const date = rand.pick(quiet.length ? quiet : window);
    taken.add(date);
    rows.push({ date, time: `${String(rand.int(7, 18)).padStart(2, '0')}:${String(rand.int(0, 59)).padStart(2, '0')}`, key, subject, body });
  }
  rows.sort((a, b) => Date.parse(at(a.date, a.time)) - Date.parse(at(b.date, b.time)));
  return rows.map((r, i) => {
    const sent = r.key.startsWith('>');
    const other = SENDERS[r.key.replace('>', '')][0];
    const when = at(r.date, r.time);
    const id = `mail-${String(i + 1).padStart(4, '0')}`;
    return {
      id, thread_id: `thread-${id.slice(5)}`, account_id: 'mail-thandi', from: sent ? ADDRESS : other, to: [sent ? other : ADDRESS], subject: r.subject, body: r.body,
      received_at: when, folder: sent ? 'sent' : r.date < '2026-02-01' ? 'archive' : 'inbox', read: !UNREAD.has(r.subject), attachments: [], ...(sent ? { sent_at: when } : {}),
    };
  });
}
module.exports = { buildMail };
