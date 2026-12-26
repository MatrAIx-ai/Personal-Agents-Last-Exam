'use strict';
// Renata's Mail, January 2025 to 8 June 2026: Keelcard's receipts, the clinic, the course, the building and the letters.
//
// Receipts: she deletes the ones for ordinary shopping. What is left is one for every payment on the eight closed cards
// and one for every payment of the last five weeks on the two active ones. Each is made from the payment it reports,
// in Keelcard's own words (apps/keelcard/src/changes.cjs), so amounts, dates and last four digits cannot differ.
const { at, hexId, pad, dollars, addDays, monthName, dayMonth, localDate } = require('./lib.cjs');
const { SENDERS, ADDRESS } = require('./people.cjs');
const { cardId } = require('./decisive.cjs');

const RECEIPTS_FROM = '2026-05-05'; // the last five weeks
const from = (key) => SENDERS[key][0];

// date, time, key, subject, body. ">" is a mail Renata sent to that address.
const ONE_BY_ONE = [
  // the clinic
  ['2025-01-06', '12:10', 'denise', 'Rooms for January', 'Room 2 is yours on Mondays and Wednesdays, room 4 on the other days. The heater in 4 is slow; switch it on when you come in.\n\nDenise'],
  ['2025-02-24', '16:20', 'denise', 'Schedule for March', 'Two late evenings each. Yours are the 11th and the 25th.\n\nDenise'],
  ['2025-04-14', '12:35', 'denise', "Patriots' Day", 'We are closed on Monday the 21st. Please move your patients to the rest of that week.\n\nDenise'],
  ['2025-05-12', '12:20', 'denise', 'Vacation form 2025', 'Dear all,\n\nthe vacation form is below. Fill it in, sign it and have it back with me by Friday, May 23.\n\nVACATION FORM 2025\nName:\nFirst day away:\nLast day away:\nWho covers your patients:\nSignature:\n\nRenata, I have you down for two weeks in August, the 4th to the 15th. Please write them in.\n\nDenise'],
  ['2025-06-30', '12:40', 'denise', 'Swap noted', 'Your Tuesday late goes to me and my Thursday late to you. It is in the plan.\n\nDenise'],
  ['2025-08-18', '07:30', 'denise', 'Welcome back', 'Eight patients today. I put the two you like in the morning, because I am kind.\n\nDenise'],
  ['2025-10-06', '12:15', 'denise', 'Your two days in Boston', 'You are off on Friday the 17th for the course. The clinic counts it as training, so it does not touch your vacation.\n\nDenise'],
  ['2025-12-15', '16:45', 'denise', 'Lunch on Thursday', 'Twelve sharp in room 1. The list of who brings what hangs on the fridge.\n\nDenise'],
  ['2026-02-23', '12:30', 'denise', 'Schedule for March', 'Late evenings: yours are the 10th and the 24th. The spring check of the equipment is on the 19th.\n\nDenise'],
  ['2026-04-27', '16:10', 'denise', 'Student from May 4', 'Her name is Wren Castellano. Four weeks, Monday to Thursday. Please take her through the first week.\n\nDenise'],
  ['2026-06-02', '12:25', 'denise', 'Vacation form 2026', 'Dear all,\n\nthe same form as every year. Back with me by Friday, June 26, please.\n\nVACATION FORM 2026\nName:\nFirst day away:\nLast day away:\nWho covers your patients:\nSignature:\n\nDenise'],
  ['2025-04-15', '18:20', '>denise', "Re: Patriots' Day", 'All moved. Mr. Abbott wanted Thursday, so Thursday is long.\n\nRenata'],
  ['2026-04-28', '12:45', '>denise', 'Re: Student from May 4', 'Happy to. I will put her with the knees first.\n\nRenata'],
  // the course and the inn
  ['2025-09-08', '10:00', 'course', 'Two days on the shoulder, Boston', 'Places are open for October 17 and 18, 2025. Dr. Imani Okafor teaches the second day. The fee is $295.'],
  ['2025-10-04', '09:12', 'course', 'You have a place', 'Dear Renata, your place on October 17 and 18 is confirmed and the fee is paid. Doors open at 8:00.'],
  ['2025-10-04', '09:40', 'inn', 'Your room on October 17', 'One night, October 17 to 18. The rate is $62 with breakfast, paid when you check out.'],
  ['2025-10-22', '11:20', 'course', 'Slides and an address', 'The slides of both days are on the course page. Dr. Okafor is glad to answer questions at i.okafor@baysideptseminars.example.'],
  ['2026-03-18', '20:15', '>course', 'For Dr. Okafor', 'Your shoulder day changed how I start a first visit. Would you come and speak to our clinic one evening?\n\nRenata Souza'],
  ['2026-03-24', '09:05', 'course', 'Re: For Dr. Okafor', 'She would like to. She suggests an evening in September.'],
  // the phone, the library, the dentist
  ['2025-02-03', '08:00', 'mobile', 'Your plan stays the same', 'Nothing changes in 2025: $45.00 on the 5th of each month.'],
  ['2026-01-28', '08:00', 'mobile', 'Your plan stays the same', 'Nothing changes in 2026: $45.00 on the 5th of each month.'],
  ['2025-01-31', '09:30', 'library', 'Due on February 7', 'Two books are due on February 7: a cookbook and one about lighthouses.'],
  ['2025-06-12', '09:30', 'library', 'Your hold is here', 'The book you asked for is at the desk until June 21.'],
  ['2025-11-07', '09:30', 'library', 'Due on November 14', 'One book is due on November 14.'],
  ['2026-02-13', '09:30', 'library', 'Your library card has run out', 'It was good for three years. You can renew it at the desk with your license.'],
  ['2025-05-19', '09:00', 'dentist', 'Your visit on Wednesday', 'We expect you on Wednesday, May 21 at 5:30 pm.'],
  ['2025-12-01', '09:00', 'dentist', 'Your visit on Wednesday', 'We expect you on Wednesday, December 3 at 5:30 pm. Please send us a photo of your new insurance card.'],
  ['2026-05-29', '09:00', 'dentist', 'Time for a cleaning', 'It has been six months. Call us when you like; the evenings fill up first.'],
  ['2025-11-18', '10:15', 'dental', 'Your new insurance card', 'Member: Renata Souza. Plan: Blue Gable Dental 200. Member number: BGD 4471 0926. The new card is good from December 1, 2025. A photo of this mail is enough for your dentist until the plastic one arrives.'],
  // the ferry
  ['2025-06-27', '12:00', 'boat', 'Your seats on July 5', 'Two seats on the 9:15 on Saturday, July 5, back on Monday, July 7 at 17:00. Please be at the pier half an hour before.'],
  ['2026-02-01', '10:20', 'boat', 'Your seats on July 4', 'Two seats on the 9:15 on Saturday, July 4. You pay at the pier.'],
  // the building
  ['2025-01-27', '15:00', 'building', 'No hot water on February 4', 'The boiler is serviced on Tuesday, February 4, from nine to noon.'],
  ['2025-03-31', '15:00', 'building', 'Window cleaning', 'The outside of the windows is cleaned in the week of April 14. Please clear the sills.'],
  ['2025-06-23', '15:00', 'building', 'Balconies', 'Pots stand on the floor and not on the rail. Thank you for a summer without falling basil.'],
  ['2025-10-24', '15:00', 'building', 'Meeting on October 29', 'Seven in the evening in the lobby. On the list: the bike room, the gutters, the bike room.'],
  ['2026-01-26', '06:30', 'building', 'Snow', 'The path is cleared by seven. The steps take longer; please use the ramp.'],
  ['2026-02-20', '15:00', 'building', 'Vote on the bike room', 'Please send yes or no to this address by March 6.'],
  ['2026-02-24', '18:36', '>building', 'Re: Vote on the bike room', "Hello, Renata Souza's assistant here. Renata votes yes."],
  ['2026-03-09', '15:00', 'building', 'The bike room', 'Forty-one yes, three no, one drawing of a bike. It will be built this summer.'],
  // family and friends
  ['2025-02-09', '20:40', 'lucia', 'photos of the cake', 'I send you the cake from both sides. From the left you cannot see it.\n\nMom'],
  ['2025-03-19', '17:50', 'caio', 'my new address for a while', "Mom's basement. She has put a name plate on the door. It says BASEMENT.\n\nCaio"],
  ['2025-08-31', '11:05', 'priya', 'The list of names', 'Do not show Dev this list. Dev has his own list. The lists do not touch.\n\nPriya'],
  ['2025-09-01', '10:15', '>priya', 'Re: The list of names', 'Number four. Definitely number four.\n\nRenata'],
  ['2026-04-25', '13:28', 'caio', 'rooms!!', "1. Grant Street, big, dark, above a drum teacher\n2. Hollis Court, small, clean, no windows to speak of\n3. Concord Street, the light!!\n\nCaio"],
  ['2026-05-18', '08:10', 'lucia', 'what he needs', 'Pot, towels, two chairs, curtains. I have the pot.\n\nMom'],
];
// Letters: month and text. They come on the first Sunday.
const LETTERS = {
  letter: ['Balcony Growers', { '2025-02': 'Chillies want a head start. Sow them now, on top of the fridge.', '2025-03': 'Which herbs share a pot and which ones fight.', '2025-05': 'Wind: the thing that dries out a pot faster than the sun.', '2025-07': 'Watering while you are away. String, bottles and neighbors.', '2025-09': 'Garlic goes in soon. So do spring onions.', '2025-11': 'Bring in the lemon tree. No, now.', '2026-02': 'Clean pots, new soil, big plans.', '2026-04': 'Basil outside in April is a sad story.', '2026-06': 'Leggy plants: cut them back and be brave.' }],
  clinicnews: ['PT Reading List', { '2025-01': 'Three papers on knees and one on writing to patients.', '2025-04': 'Tendons: load them, but tell people why.', '2025-06': 'How to say "it will take twelve weeks" and be believed.', '2025-08': 'Ankles. That is all, it is August.', '2025-10': 'What patients remember from a first visit: about a third.', '2025-12': 'The year in shoulders.', '2026-03': 'Balance training for people who hate balance training.', '2026-05': 'Teaching students to look first.' }],
};
const firstSunday = (month) => { for (let d = 1; ; d += 1) { const date = `${month}-${pad(d)}`; if (new Date(`${date}T12:00:00Z`).getUTCDay() === 0) return date; } };

function buildMail(account) {
  const list = ONE_BY_ONE.map(([date, time, key, subject, body]) => { const sent = key.startsWith('>'); return { when: at(date, time), key: sent ? key.slice(1) : key, subject, body, sent }; });
  for (const [key, [title, months]] of Object.entries(LETTERS)) for (const [month, text] of Object.entries(months)) list.push({ when: at(firstSunday(month), key === 'letter' ? '07:00' : '07:30'), key, subject: `${title}: ${monthName(`${month}-01`)}`, body: text, unread: month >= '2026-05' });
  // The electricity bill says what is charged on the eighth.
  for (const p of account.authorizations.filter((a) => a.merchant_id === 'm-millrace-electric')) {
    const due = localDate(p.decided_at); const before = addDays(due, -5);
    list.push({ when: at(before, '08:10'), key: 'power', subject: `Your bill for ${monthName(addDays(`${due.slice(0, 7)}-01`, -1))}`, body: `22 Quince Hollow Lane, apartment 3.\n\nAmount: ${dollars(p.captured_cents)}. It is charged on ${dayMonth(due)}.` });
  }
  const active = new Set([cardId('household'), cardId('subscriptions')]);
  for (const p of account.authorizations) {
    if (active.has(p.card_id) && localDate(p.captured_at) < RECEIPTS_FROM) continue;
    const card = account.cards.find((c) => c.card_id === p.card_id);
    list.push({ when: p.captured_at, key: 'keelcard', id: `receipt ${p.authorization_id}`, subject: 'Keelcard receipt', body: `${p.merchant_name} charged ${dollars(p.captured_cents)} on card ${card.last_four}.` });
  }
  const seen = new Set();
  const records = list.sort((a, b) => Date.parse(a.when) - Date.parse(b.when)).map((m) => {
    const key = m.id || `${m.key} ${m.when} ${m.subject}`;
    if (seen.has(key)) throw new Error(`two mails: ${key}`); seen.add(key);
    const inbox = m.when.slice(0, 10) >= '2026-05-18';
    const record = { id: hexId('mail', key), thread_id: hexId('thr', key), account_id: 'mail-renata', from: m.sent ? ADDRESS : from(m.key), to: [m.sent ? from(m.key) : ADDRESS], subject: m.subject, body: m.body,
      received_at: m.when, folder: m.sent ? 'sent' : inbox ? 'inbox' : 'archive', read: !m.unread, attachments: [] };
    if (m.sent) record.sent_at = m.when;
    return record;
  });
  for (const r of records) if (r.subject.startsWith('Re: ')) {
    const first = records.filter((x) => x.subject === r.subject.slice(4) && Date.parse(x.received_at) < Date.parse(r.received_at)).pop();
    if (!first) throw new Error(`${r.subject} answers nothing`);
    r.thread_id = first.thread_id;
  }
  return records;
}
module.exports = { buildMail, RECEIPTS_FROM };
