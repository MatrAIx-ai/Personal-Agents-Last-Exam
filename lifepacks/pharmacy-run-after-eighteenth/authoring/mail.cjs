'use strict';
// Adwoa's Mail: the pharmacy's ready notices, her clients, the school, the choir, the hall and what comes by itself.
// January 2025 to 13 April 2026.
//
// The pharmacy's notice of 10 April is the only mail that speaks of Kojo's prescriptions after his birthday.
const { at, rng, addDays, dayMonth, monthName, weekday, dollars } = require('./lib.cjs');
const { SENDERS, ADDRESS } = require('./people.cjs');
const D = require('./decisive.cjs');
const { RUNS } = require('./pharmacy.cjs');

const range = (a, b, step = 1) => { const out = []; let [y, m] = a.split('-').map(Number); for (;;) { const s = `${y}-${String(m).padStart(2, '0')}`; if (s > b) return out; out.push(s); m += step; while (m > 12) { m -= 12; y += 1; } } };

const SCHOOL = {
  '2025-01': 'Science fair on 7 February. The gym will smell of vinegar; this is expected.', '2025-02': 'Volcanoes: eleven. Potatoes: nine. Thank you to every parent who carried one.', '2025-03': 'Report cards go home on the 21st, in a bag, under a banana.',
  '2025-04': 'Spring break ends on the 22nd. Library books are welcome at any time before that.', '2025-05': 'Awards night is Thursday, 5 June at six. Please bring quiet shoes.', '2025-06': 'Goodbye to our eighth grade. Lockers must be empty by the 18th.',
  '2025-08': 'Welcome to the new ninth grade. Schedules go out next week and will be wrong in places. Call us.', '2025-09': "College fair on the 20th from one. Teachers' evening is 21 October.", '2025-10': 'Clocks, coats and lost property: the table is full. Please come and take something.', '2025-11': 'Winter concert on 11 December at seven. Black and white, no sneakers.',
  '2025-12': 'School is closed from the 23rd to 2 January. The boiler has been told.', '2026-01': 'New bus times start on Monday the 19th. The sheet is with your child, in theory.', '2026-02': 'Band night is the 12th at seven. Snow days so far: three.', '2026-03': 'Spring show tickets go on sale in April. The director asks for old curtains.',
  '2026-04': 'Spring show on the 24th at seven. Music awards are on 4 June.',
};
function recurring() {
  const rand = rng(411); const out = [];
  const push = (key, month, lo, hi, make) => out.push({ key, month, lo, hi, ...make });
  for (const month of range('2025-01', '2026-04')) {
    const winter = ['12', '01', '02'].includes(month.slice(5)); const summer = ['07', '08'].includes(month.slice(5)); const name = monthName(`${month}-01`);
    const amount = (winter ? 118 : summer ? 109 : 74) + rand.int(0, 15) + rand.int(0, 99) / 100;
    push('power', month, 2, month === '2026-04' ? 12 : 11, { subject: `Your ${name} statement`, body: `Your ${name} statement for 41 Highland Terrace is $${amount.toFixed(2)}. It will be paid from your bank account on ${dayMonth(`${month}-20`)}.\n\nPassaic Power` });
  }
  for (const month of range('2025-02', '2026-03', 3)) push('water', month, 12, 26, { subject: 'Water bill', body: `41 Highland Terrace, three months to the end of ${monthName(addDays(`${month}-01`, -1))}: $${(61 + rand.int(0, 18) + rand.int(0, 99) / 100).toFixed(2)}. Automatic payment.\n\nCity Water Desk` });
  for (const [month, text] of Object.entries(SCHOOL)) push(month < '2025-08' ? 'school' : 'high', month, 3, month === '2026-04' ? 12 : 27, { subject: `${month < '2025-08' ? 'Lincoln Grove School' : 'Fairmount High'}: ${monthName(`${month}-01`)}`, body: text });
  return out;
}

// date, time, key, subject, body. A key that starts with ">" is a mail Adwoa sent to that address.
const ONE_BY_ONE = [
  // clients
  ['2025-01-20', '10:15', 'ravi', 'W-2s for the shop', 'Seven people this year, one of them my nephew. Do I have to give my nephew one?\n\nRavi'],
  ['2025-01-20', '16:40', '>ravi', 'Re: W-2s for the shop', 'Yes, your nephew too. All seven will be with you on Friday.\n\nAdwoa'],
  ['2025-02-27', '09:35', 'denise', 'The missing March', 'I have found the March receipts. They were in the February envelope, which was in the oven glove drawer.\n\nDenise'],
  ['2025-03-11', '17:20', '>denise', 'Filed', 'The partnership return went in at four this afternoon. A copy is in your folder. You owe nobody anything until April.\n\nAdwoa'],
  ['2025-04-03', '11:05', 'ravi', 'Quarter', 'Here is the quarter. The big number in the middle is a skylight.\n\nRavi'],
  ['2025-06-12', '09:10', 'denise', 'The van', 'Paper for the van, as promised. It is white. I have named it Lorna.\n\nDenise'],
  ['2025-07-02', '15:25', '>ravi', 'After the quarter', 'Two things from yesterday: keep the fuel slips apart from the lunch slips, and move the skylight to equipment.\n\nAdwoa'],
  ['2025-08-27', '13:45', 'tomas', 'Hello from Linden Print', 'Joan says you are the one who does not frighten people. Can you come on 3 September at ten? I have a drawer to show you.\n\nTomas Lindqvist'],
  ['2025-09-05', '10:30', '>tomas', 'The drawer', 'Thank you for Wednesday. Please number the invoices from today, and I will number the ones in the drawer.\n\nAdwoa'],
  ['2025-09-24', '14:15', 'tomas', 'Re: The drawer', 'Numbered. I have reached 41 and I feel like a different person.\n\nTomas'],
  ['2025-10-23', '11:50', 'denise', 'Wedding season', 'Forty trays on 6 December. Do I bill before or after they eat?\n\nDenise'],
  ['2025-10-24', '09:05', '>denise', 'Re: Wedding season', 'Half before. The other half before the music starts.\n\nAdwoa'],
  ['2025-12-29', '10:20', 'ravi', 'Closing the year', 'Stock count is done. We have nine hundred hinges and I do not know why.\n\nRavi'],
  ['2026-01-13', '15:40', 'denise', 'Year-end papers', 'I will bring the papers on Thursday at two. There are two boxes. I am sorry.\n\nDenise'],
  ['2026-01-23', '12:10', 'tomas', 'Thank you', 'The forms arrived and I understood them. Please frame this mail.\n\nTomas'],
  ['2026-02-25', '10:45', '>tomas', 'After our call', 'The December invoices are in order. The drawer may retire.\n\nAdwoa'],
  ['2026-03-04', '09:50', 'denise', 'Fuel receipts', 'I have looked everywhere. Is it possible that they are in the second box?\n\nDenise'],
  ['2026-03-17', '11:15', '>denise', 'Copy of the return', 'It went in yesterday morning. The copy is in your folder, and the two boxes are ready to go home.\n\nAdwoa'],
  ['2026-03-25', '14:05', 'ravi', 'After Tuesday', 'I have sold four hundred hinges. I will explain in the summer.\n\nRavi'],
  ['2026-04-10', '15:30', 'ravi', 'Extension?', 'Do I need one of those extensions people talk about?\n\nRavi'],
  ['2026-04-10', '16:05', '>ravi', 'Re: Extension?', 'You do not. Yours went in on 27 March.\n\nAdwoa'],
  // the office
  ['2025-02-04', '08:20', 'joan', 'The new printer', 'It has a manual in nine languages and none of them helps.\n\nJoan'],
  ['2025-10-30', '16:30', 'joan', 'Baltimore', 'Rooms are booked, Sunday the 16th to Friday the 21st. The train is at 3:10. Bring your own pillow.\n\nJoan'],
  ['2025-11-24', '09:00', 'joan', 'What we learned', 'My notes from Baltimore: the lunch was good, and depreciation has not changed.\n\nJoan'],
  ['2026-04-01', '08:45', 'joan', 'The last two weeks', 'I have made a list and put you on half of it. There is a pie in the office fridge.\n\nJoan'],
  // choir, hall, hire shop
  ['2025-01-06', '19:30', 'choir', 'New term', 'Rehearsals start on Wednesday at seven. Bring a pencil.'],
  ['2025-02-26', '18:45', 'hall', 'Chairs', 'The new chairs come on Saturday, 1 March at ten. Eighty of them, and two of us. Please.'],
  ['2025-04-08', '19:30', 'choir', 'Palm Sunday', 'Call is 8:30. The palms are real this year, so mind your eyes.'],
  ['2025-08-25', '19:30', 'choir', 'We start on 10 September', 'Wednesday at seven. The new music is on the piano.'],
  ['2025-12-02', '18:20', 'hire', 'Your booking', 'Twenty robes for 13 December, blue. Back to us within the week, please. $140.\n\nBell & Thread'],
  ['2025-12-08', '19:30', 'choir', 'Concert on Saturday', 'Call is 5:45. Warm the car first, and then the voice.'],
  ['2026-01-05', '19:30', 'choir', 'New term', 'We start on Wednesday at seven. The Lent concert is on 7 March.'],
  ['2026-02-19', '10:10', 'hire', 'Your booking', 'Twenty robes for 7 March, blue. $140, to be paid when they come back, by Thursday 12 March.\n\nBell & Thread, 214 Orchard Row'],
  ['2026-03-13', '09:40', 'hire', 'Receipt', 'Received with thanks: twenty robes and $140. The glove is not ours.\n\nBell & Thread'],
  ['2026-02-23', '11:20', 'hall', 'Your booking for 17 May', 'The church hall is yours on Sunday, 17 May from three to seven, for a birthday party. $120, paid. Please sweep.'],
  ['2026-04-06', '19:30', 'choir', 'Spring concert', 'Saturday, 9 May at seven. The tenors have asked for sectionals. Nobody knows what has come over them.'],
  // the college
  ['2025-09-23', '08:30', 'college', 'Open day on 11 October', 'Tours leave from the barn at eleven. Comfortable shoes, please; the campus is mostly hill.\n\nAlder Falls College'],
  ['2025-12-15', '17:30', 'college', 'Welcome to our families', 'A letter has gone to your student today with good news in it. The cows send their regards.\n\nAlder Falls College'],
  ['2026-01-20', '09:12', 'college', 'Deposit received', 'We have received the $300 enrollment deposit for Kojo Mensah. His place is confirmed.\n\nAlder Falls College'],
  ['2026-02-27', '08:30', 'college', 'What to bring', 'The packing list went to students today. Families usually ask about the shower caddy: yes, really.\n\nAlder Falls College'],
  ['2026-03-30', '08:30', 'college', 'Moving in', 'New students move in on Saturday, 29 August, from ten. One car for each student, please.\n\nAlder Falls College'],
  // the house, the car, teeth, books, food
  ['2025-02-18', '09:00', 'dentist', 'Your visit on Thursday', 'We expect you on Thursday, 20 February at 2:00 pm.\n\nPark Dental'],
  ['2026-02-24', '09:00', 'dentist', 'Your visit on Thursday', 'We expect you on Thursday, 26 February at 3:00 pm.\n\nPark Dental'],
  ['2025-08-29', '10:00', 'garage', 'A reminder', 'Your inspection runs to the end of October. We have time in the first two weeks.\n\nOrange Street Auto'],
  ['2025-10-09', '16:20', 'garage', 'Passed', 'Your car has passed until October 2027. We found a glove, a spoon and more sand.\n\nOrange Street Auto'],
  ['2025-07-30', '10:00', 'garage', 'Your car tomorrow', 'We expect you at 8:00. It takes an hour.\n\nOrange Street Auto'],
  ['2025-07-31', '12:15', 'garage', 'Receipt', 'Oil, filters, two wipers: $132. The sand in the back is not our fault.\n\nOrange Street Auto'],
  ['2025-03-24', '07:30', 'library', 'Ready to collect', 'At the desk until 31 March: The Salt Road.'],
  ['2025-08-18', '07:30', 'library', 'Due back', 'Due on 22 August: The Salt Road, Ninety Kitchens.'],
  ['2025-11-12', '07:30', 'library', 'Ready to collect', 'At the desk until 19 November: The Lighthouse Accounts.'],
  ['2026-02-03', '07:30', 'library', 'Due back', 'Due on 7 February: The Lighthouse Accounts.'],
  ['2025-06-25', '12:30', 'market', 'Your order', 'Tomatoes, one case, a little soft, as you like them for sauce. Ready on Friday from nine.\n\nSunrise Provisions'],
  ['2025-08-07', '12:30', 'market', 'Your order', 'Plantain, garden eggs, smoked fish. Ready on Saturday from nine.\n\nSunrise Provisions'],
  ['2025-12-23', '12:30', 'market', 'Your order', 'One ham, ginger, cloves, a sack of rice. Ready tomorrow until two.\n\nSunrise Provisions'],
  ['2025-04-16', '12:30', 'market', 'Your order', 'Lamb shoulder, okra, plantain, two sacks of rice. Ready on Saturday from nine.\n\nSunrise Provisions'],
  ['2025-11-25', '12:30', 'market', 'Your order', 'One bird, eleven pounds, and plantain. Ready on Wednesday from noon.\n\nSunrise Provisions'],
  ['2026-04-03', '12:30', 'market', 'Your order', 'Okra, plantain, ginger. Ready on Saturday from nine.\n\nSunrise Provisions'],
  ['2026-04-07', '17:55', 'bakery', 'Your cake', 'Two layers, one chocolate and one vanilla, "Happy birthday Kojo" in blue. Saturday, 16 May at four.\n\nHalsey Bakes'],
];

function buildMail(usedDates) {
  const used = new Set(usedDates); const list = [];
  for (const [i, [asked]] of RUNS.entries()) {
    list.push({ when: at(asked, '10:14'), key: 'mendwell', slug: 'ready', subject: 'Ready for pickup: 2 prescriptions', body: `Fluticasone propionate 110 mcg for Kojo Mensah and levocetirizine 5 mg for Efua Mensah are ready at Mendwell Broad Street. Amount due: ${dollars(3500)}. We keep them for 10 days.${i === 0 ? ' Welcome to Mendwell.' : ''}` });
  }
  for (const [date, time, key, subject, body] of ONE_BY_ONE) { const sent = key.startsWith('>'); list.push({ when: at(date, time), key: sent ? key.slice(1) : key, subject, body, sent }); }
  // DECISIVE: what the pharmacy allows, until when and from when.
  list.push({ when: D.NOTICE.at, key: 'mendwell', id: D.NOTICE.id, subject: D.NOTICE.subject, body: D.NOTICE.body });
  for (const m of list) used.add(m.when.slice(0, 10));
  const rand = rng(1411);
  for (const r of recurring()) {
    const all = []; for (let d = r.lo; d <= r.hi; d += 1) { const date = `${r.month}-${String(d).padStart(2, '0')}`; if (weekday(date) !== 0) all.push(date); }
    const free = all.filter((d) => !used.has(d)); const date = rand.pick(free.length ? free : all); used.add(date);
    list.push({ when: at(date, `${String(rand.int(6, 9)).padStart(2, '0')}:${String(rand.int(0, 59)).padStart(2, '0')}`), key: r.key, subject: r.subject, body: r.body });
  }
  const seen = new Set();
  const records = list.sort((a, b) => Date.parse(a.when) - Date.parse(b.when)).map((m) => {
    const date = m.when.slice(0, 10); let id = m.id || `mail-${m.sent ? 'to-' : ''}${m.key}${m.slug ? `-${m.slug}` : ''}-${date}`;
    if (seen.has(id)) throw new Error(`two mails with the id ${id}`); seen.add(id);
    const record = {
      id, thread_id: `thr-${id.replace(/^mail-/, '')}`, account_id: 'mail-adwoa', from: m.sent ? ADDRESS : SENDERS[m.key], to: [m.sent ? SENDERS[m.key] : ADDRESS], subject: m.subject, body: m.body,
      received_at: m.when, folder: m.sent ? 'sent' : date >= '2026-04-06' ? 'inbox' : 'archive', read: true, attachments: [],
    };
    if (m.sent) record.sent_at = m.when;
    return record;
  });
  // An answer stands in the thread of the mail it answers.
  for (const record of records) if (record.subject.startsWith('Re: ')) {
    const first = records.filter((r) => r.subject === record.subject.slice(4) && Date.parse(r.received_at) < Date.parse(record.received_at)).pop();
    if (!first) throw new Error(`${record.id} answers nothing`);
    record.thread_id = first.thread_id;
  }
  return records;
}
module.exports = { buildMail };
