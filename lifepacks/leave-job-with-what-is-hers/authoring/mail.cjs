'use strict';
// Aaliyah's Mail, at her own address: rent, bills, payslip notices, classes, her sister's wedding, and the steps
// towards working for herself. January 2025 to 23 June 2026.
//
// No client and no supplier of the studio writes to this address, so nothing in Mail makes a clause of HR's form untrue.
// HR's checklist of 22 June 2026 is the one mail the task rests on. It comes from decisive.cjs, word for word.
const { at, rng, addDays, dayMonth, monthName, weekday, pounds } = require('./lib.cjs');
const { SENDERS, ADDRESS } = require('./people.cjs');
const { CHECKLIST } = require('./decisive.cjs');

const ACCOUNT = 'mail-aaliyah';
const range = (a, b, step = 1) => { const out = []; let [y, m] = a.split('-').map(Number); for (;;) { const s = `${y}-${String(m).padStart(2, '0')}`; if (s > b) return out; out.push(s); m += step; while (m > 12) { m -= 12; y += 1; } } };
const nameOf = (month) => `${monthName(`${month}-01`)} ${month.slice(0, 4)}`;

// ---------------------------------------------------------------- what comes by itself
const PAYDAYS = ['2025-01-31', '2025-02-28', '2025-03-31', '2025-04-30', '2025-05-30', '2025-06-30', '2025-07-31', '2025-08-29', '2025-09-30', '2025-10-31', '2025-11-28', '2025-12-31', '2026-01-30', '2026-02-27', '2026-03-31', '2026-04-30', '2026-05-29'];
const FILMS = {
  '2025-01': 'Six films about snow, and one about a hotel.', '2025-02': 'The lighthouse film is back, on the last Thursday. Nobody in it is happy.', '2025-03': 'A week of silent films with a piano. The piano is loud.', '2025-04': 'Trains, all month.',
  '2025-05': 'Matinees on Sundays, with cake.', '2025-06': 'Outdoor screen in the yard on the 27th, if it is dry.', '2025-07': 'It was not dry. Outdoor screen again on the 25th.', '2025-08': 'Closed for two weeks: new seats.',
  '2025-09': 'The new seats are blue. Come and sit in them.', '2025-10': 'Four films with ghosts, one with a real one.', '2025-11': 'Short films by people from this street.', '2025-12': 'The usual one on the 23rd. Bring a handkerchief.',
  '2026-01': 'Films under ninety minutes, for people with trains to catch.', '2026-02': 'Love, twice a week.', '2026-03': 'The piano is back.', '2026-04': 'Heist films. Please pay for your ticket all the same.', '2026-05': 'Dance films. The aisles are not for dancing.',
};
const KILN = {
  '2025-02': 'The big kiln is firing on Fridays now. Please scratch your initials deeper.', '2025-04': 'Two free places on the wheel on Wednesday evenings.', '2025-06': 'Summer sale of seconds on the 14th. Most of them are ours.', '2025-08': 'We are closed until the 1st of September.',
  '2025-11': 'Glazing week. The blue is behaving oddly, we know.', '2026-01': 'New clay: grey, a little gritty, very forgiving.', '2026-03': 'Bring back the tools with green handles, please.', '2026-05': 'The last class before the summer is on 24 June.',
};
const TYPE = {
  '2025-01': 'This month: why old railway signs are easy to read in the rain.', '2025-03': 'This month: numbers. Nobody draws a good 5 on the first day.', '2025-05': 'This month: letters cut in stone, and how the sun reads them.', '2025-07': 'This month: menus. Four sizes are too many.',
  '2025-09': 'This month: a slab with soft corners. We named it after a bakery and then changed our minds.', '2025-11': 'This month: the ampersand, a short love story.', '2026-01': 'This month: Marlow Slab is finished.', '2026-03': 'This month: signs on wheels.', '2026-05': 'This month: small letters on small packets.',
};
const LOANS = { '2025-02': 'The Stone Alphabet', '2025-05': 'A Short History of Tins', '2025-08': 'Lighthouses of the North', '2025-12': 'How Paper Is Made', '2026-03': 'Tea: A Working Life', '2026-05': 'The Self-Employed Year' };

function recurring() {
  const rand = rng(415); const out = [];
  const push = (key, month, lo, hi, m) => out.push({ key, month, lo, hi, ...m });
  for (const month of range('2025-01', '2026-06')) push('lettings', month, 1, 6, { subject: `Rent received, ${nameOf(month)}`, body: `Dear Aaliyah,\n\nThank you. We received £925.00 for Flat 6, 18 Cotton Row, for ${nameOf(month)}.\n\nDunmore Lettings` });
  for (const month of range('2025-01', '2026-05')) {
    const winter = ['11', '12', '01', '02', '03'].includes(month.slice(5)); const pence = (winter ? 7800 : 4300) + rand.int(0, 1900);
    push('energy', month, 8, 14, { subject: `Your energy bill for ${monthName(`${month}-01`)}`, body: `Flat 6, 18 Cotton Row\n\nThis month: ${pounds(pence)}. We take it from your account on ${dayMonth(`${month}-24`)}.\n\nPennine Energy` });
  }
  for (const month of range('2025-01', '2026-06')) push('loop', month, 15, 21, { subject: 'Your Loopline bill', body: `Phone and broadband for ${nameOf(month)}: ${pounds(month < '2026-04' ? 3900 : 4150)}. Nothing to do, it pays itself.\n\nLoopline` });
  for (const [month, text] of Object.entries(FILMS)) push('cinema', month, 1, 7, { subject: `Lantern Cinema: ${monthName(`${month}-01`)}`, body: `${text}\n\nTimes and tickets at the desk.\n\nLantern Cinema` });
  for (const [month, text] of Object.entries(KILN)) push('pottery', month, 9, 20, { subject: 'News from the kiln', body: `${text}\n\nKiln Street Pottery` });
  for (const [month, text] of Object.entries(TYPE)) push('marlow', month, 20, 28, { subject: 'Post from Marlow Type', body: `${text}\n\nMarlow Type` });
  for (const [month, title] of Object.entries(LOANS)) push('library', month, 10, 25, { subject: 'Due back in a week', body: `"${title}" is due back in seven days. You can renew it twice.\n\nSouthside Library` });
  return out;
}

// ---------------------------------------------------------------- one by one
// date, time, key, subject, body. A key that starts with ">" is a mail Aaliyah sent to that address.
const ONE_BY_ONE = [
  ['2025-01-10', '10:05', 'pottery', 'Welcome to the Tuesday class', 'We start on Tuesday 14 January at 18:30. Aprons are on the hooks. Clay does come out of denim, in time.\n\nKiln Street Pottery'],
  ['2025-01-21', '09:00', 'dentist', 'Your visit on Thursday', 'We expect you on Thursday 23 January at 9:00.\n\nDunmore Dental'],
  ['2025-03-21', '12:40', 'rail', 'Your tickets to Whitby', 'Friday 18 April, 9:12 from Manchester, one change. Back on Monday 21 April at 15:20. Two seats at a table.\n\nNorthway Rail'],
  ['2025-04-22', '11:15', 'rail', 'How was your journey?', 'One minute of your time, if you have it. We read every answer, and some of them twice.\n\nNorthway Rail'],
  ['2025-05-06', '09:30', 'optician', 'Your eye test on Thursday', 'Thursday 8 May at 17:30. Please bring the glasses you wear now.\n\nClear Lane Opticians'],
  ['2025-05-20', '14:05', 'optician', 'Your glasses are ready', 'The round ones, in green. Come by any day before six.\n\nClear Lane Opticians'],
  ['2025-06-03', '19:10', 'jess', 'Lisbon', 'Flights booked: out on 19 July at 7:40, back on the 26th at 20:15. I also booked the flat with the balcony before anyone could be sensible about it.\n\nJess'],
  ['2025-06-03', '20:02', '>jess', 'Re: Lisbon', 'My half is on its way to you. Is there a lift?\n\nAaliyah'],
  ['2025-06-04', '07:48', 'jess', 'Re: Lisbon', 'There is no lift.\n\nJess'],
  ['2025-07-01', '10:00', 'run', "You're in: Canal Run 2025", 'Sunday 28 September, 9:30 at Cotton Row lock. Your number is 318. Water at three and seven kilometres.\n\nCanal Run'],
  ['2025-08-18', '10:25', 'lettings', 'Your renewal is in Inkwell', 'Dear Aaliyah,\n\nThe renewal for Flat 6 is waiting for you in Inkwell. The rent stays as it is.\n\nColette Marsh\nDunmore Lettings'],
  ['2025-08-21', '09:20', 'lettings', 'Renewal signed', 'Dear Aaliyah,\n\nBoth sides have signed. You are ours until the end of September next year.\n\nColette Marsh\nDunmore Lettings'],
  ['2025-09-09', '09:00', 'dentist', 'Your visit on Thursday', 'We expect you on Thursday 11 September at 9:30.\n\nDunmore Dental'],
  ['2025-09-22', '12:00', 'run', 'Race day', 'Sunday, 9:30. The bag tent closes at nine. The path is narrow after the second bridge, so please be kind there.\n\nCanal Run'],
  ['2025-09-29', '08:15', 'run', 'Your time', 'Number 318: 10 km in 1:04:12. Well run.\n\nCanal Run'],
  ['2025-10-01', '15:30', 'pottery', 'Autumn term', 'Tuesdays at 18:30 from 7 October. Your shelf is the second from the top.\n\nKiln Street Pottery'],
  ['2025-11-17', '10:40', 'venue', 'Thank you for coming on Saturday', 'Dear Nadia, dear Aaliyah,\n\nSaturday 23 May 2026 is held for you until 1 December. The door you liked opens both ways.\n\nMillbank Barn'],
  ['2025-11-27', '16:20', 'venue', 'It is yours', 'Dear Nadia, dear Aaliyah,\n\nSaturday 23 May 2026 is booked. You can come in from eleven, and we start at one.\n\nMillbank Barn'],
  ['2025-12-02', '13:00', 'pottery', 'Your pots are ready', 'One bowl, one small bowl, and something we have put on the shelf for lids.\n\nKiln Street Pottery'],
  ['2025-12-08', '20:30', 'nadia', 'The words', '"Nadia and Sam would like you there on Saturday 23 May 2026 at one o\'clock, at Millbank Barn." Is that enough?\n\nN'],
  ['2025-12-08', '21:05', '>nadia', 'Re: The words', 'It\'s enough. Everything else is typography. First drawing on Sunday.\n\nAaliyah'],
  ['2025-12-18', '11:00', 'lettings', 'Boiler check', 'Dear Aaliyah,\n\nThe engineer comes on Friday 9 January between 8 and 12. He has a key and good manners.\n\nColette Marsh\nDunmore Lettings'],
  ['2026-01-13', '19:45', 'nadia', 'The list', 'Eighty-four people, and one uncle who counts as three. So ninety invitations?\n\nN'],
  ['2026-01-13', '20:10', '>nadia', 'Re: The list', 'Ninety, and three spare for Mum.\n\nAaliyah'],
  ['2026-01-20', '09:00', 'dentist', 'Your visit on Thursday', 'We expect you on Thursday 22 January at 9:00.\n\nDunmore Dental'],
  ['2026-01-21', '14:30', 'dress', 'Saturday at eleven', 'We look forward to seeing Nadia and you on Saturday. Please, no coffee near the silk.\n\nRosehip & Thread'],
  ['2026-02-13', '18:20', '>nadia', 'They go to print tomorrow', 'Ninety-three invitations. I have read the date nine times and it is still 23 May.\n\nAaliyah'],
  ['2026-03-24', '10:10', 'dress', 'The last fitting', 'Saturday 28 March at 10:30. Please bring the shoes.\n\nRosehip & Thread'],
  ['2026-04-01', '09:45', 'hotel', 'Your booking', 'Fellview House, 22 to 24 May 2026, three rooms, breakfast until eleven on the Sunday.\n\nFellview House'],
  ['2026-04-10', '15:00', 'lettings', 'Window cleaning', 'Dear Aaliyah,\n\nThe outside windows are cleaned on Tuesday 14 April. Nothing to do, but keep them shut.\n\nColette Marsh\nDunmore Lettings'],
  ['2026-04-20', '11:30', 'accountant', 'Hello from Joan Fenn', 'Dear Aaliyah,\n\nJess Okafor tells me that you are thinking of working for yourself. It is less frightening than people say. Ring me when you have a date.\n\nJoan Fenn'],
  ['2026-04-21', '18:15', '>accountant', 'Re: Hello from Joan Fenn', 'Dear Joan,\n\nThank you. I have no date yet, but I have a feeling. May I ring you at the end of May?\n\nAaliyah'],
  ['2026-05-19', '09:40', 'people', 'Your notice', "Hi Aaliyah,\n\nThank you for your letter of 15 May. Six weeks' notice makes Friday 26 June your last working day. I'll send you a list for the last week on the Monday before.\n\nRuth Calder\nPeople team, Brightwater Studio"],
  ['2026-05-20', '10:00', 'venue', 'Saturday, hour by hour', 'Doors at eleven, chairs at half past twelve, one o\'clock as agreed. The soup is hot from four.\n\nMillbank Barn'],
  ['2026-05-21', '09:15', 'hotel', 'See you tomorrow', 'Your rooms are ready from three. The road over the hill is open.\n\nFellview House'],
  ['2026-05-26', '12:10', 'venue', 'What you left behind', 'One grey shawl, two umbrellas and the first page of a speech. We are open every day until five.\n\nMillbank Barn'],
  ['2026-05-28', '09:05', 'paydesk', 'Your P60 for 2025-26', 'Your end of year certificate for the tax year to 5 April 2026 is ready to download.\n\nPaydesk'],
  ['2026-05-30', '10:20', 'accountant', 'After our call', 'Dear Aaliyah,\n\nAs promised, in order: register as self-employed, open an account that is only for the business, have insurance before the first job, and keep every receipt, including the silly ones.\n\nJoan Fenn'],
  ['2026-06-02', '13:25', 'bank', 'We have your application', 'Thank you for applying for a business account. We need two working days.\n\nNorthmoor Bank'],
  ['2026-06-05', '16:40', 'bank', 'Your account is open', 'Your business account, Aaliyah Rahman Design, is open. The card comes by post within five days.\n\nNorthmoor Bank'],
  ['2026-06-08', '13:35', 'insurer', 'Your proposal is in Inkwell', 'Professional indemnity for a designer who works alone. Please read it, and sign it if it is right.\n\nHarrow Cover'],
  ['2026-06-10', '08:30', 'insurer', 'You are covered from 1 July', 'Thank you for signing. £250,000 for any one claim, £11.40 a month.\n\nHarrow Cover'],
  ['2026-06-12', '16:25', 'dan', 'Your reference', "Here it is. Put it somewhere you'll find it when someone asks who you are.\n\nDan"],
  ['2026-06-15', '09:50', '>larkhill', 'Eight labels and a box, on two pages', 'Dear Marian,\n\nWhat I will make: eight labels, one for each tea, and a box that fits through a letterbox.\nWhen: we start on Monday 6 July. First ideas on 17 July, finished by 28 August.\nWhat it costs: £2,400, half at the start and half at the end.\nWhat you own when it is done: all of it.\n\nAaliyah'],
  ['2026-06-16', '11:10', 'larkhill', 'Re: Eight labels and a box, on two pages', 'Dear Aaliyah,\n\nSigned, scanned at the library and sent back. I have cleared the kitchen table for the 6th.\n\nMarian'],
  ['2026-06-17', '12:00', 'shed', 'Come and see the desk', 'Saturday at eleven. Desk 14 is by the window, and the window opens.\n\nBev Tran, Shed Nine'],
  ['2026-06-22', '09:06', 'shed', 'Desk 14 is yours', 'Signed on both sides. From Wednesday 1 July at nine. Bring a lamp.\n\nBev Tran, Shed Nine'],
  ['2026-06-23', '10:30', 'run', "You're in: Canal Run 2026", 'Sunday 27 September, 9:30 at Cotton Row lock. Your number is 402.\n\nCanal Run', true],
  ['2026-06-23', '17:45', 'cinema', 'Lantern Cinema: July', 'The outdoor screen again, on the 24th. We have bought a very large sheet of plastic.\n\nTimes and tickets at the desk.\n\nLantern Cinema', true],
];

function buildMail(usedDates) {
  const used = new Set(usedDates); const list = [];
  for (const day of PAYDAYS) list.push({ when: at(day, '08:55'), key: 'paydesk', slug: 'payslip', subject: `Your payslip for ${nameOf(day.slice(0, 7))}`, body: `Your payslip for ${nameOf(day.slice(0, 7))} is ready to download. Your pay reaches your account today.\n\nPaydesk, for Brightwater Studio Ltd` });
  for (const [date, time, key, subject, body, unread] of ONE_BY_ONE) list.push({ when: at(date, time), key: key.replace('>', ''), sent: key.startsWith('>'), subject, body, unread: Boolean(unread) });
  // DECISIVE: HR's checklist.
  list.push({ when: CHECKLIST.at, key: 'people', id: CHECKLIST.id, subject: CHECKLIST.subject, body: CHECKLIST.body });
  for (const m of list) used.add(m.when.slice(0, 10));
  const rand = rng(1415);
  for (const r of recurring()) {
    const days = []; for (let d = r.lo; d <= r.hi; d += 1) { const date = `${r.month}-${String(d).padStart(2, '0')}`; if (weekday(date) !== 0) days.push(date); }
    const free = days.filter((d) => !used.has(d)); const date = rand.pick(free.length ? free : days); used.add(date);
    list.push({ when: at(date, `${String(rand.int(6, 9)).padStart(2, '0')}:${String(rand.int(0, 59)).padStart(2, '0')}`), ...r });
  }
  const seen = new Set();
  const records = list.sort((a, b) => Date.parse(a.when) - Date.parse(b.when)).map((m) => {
    const date = m.when.slice(0, 10); let id = m.id || `mail-${m.sent ? 'to-' : ''}${m.key}${m.slug ? `-${m.slug}` : ''}-${date}`;
    if (seen.has(id)) id += '-2'; if (seen.has(id)) throw new Error(`two mails with the id ${id}`); seen.add(id);
    const record = { id, thread_id: `thr-${id.replace(/^mail-/, '')}`, account_id: ACCOUNT, from: m.sent ? ADDRESS : SENDERS[m.key], to: [m.sent ? SENDERS[m.key] : ADDRESS], subject: m.subject, body: m.body,
      received_at: m.when, folder: m.sent ? 'sent' : date >= '2026-05-26' ? 'inbox' : 'archive', read: !m.unread, attachments: [] };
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
module.exports = { buildMail, ACCOUNT, addDays };
