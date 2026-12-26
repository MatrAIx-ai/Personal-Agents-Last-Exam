'use strict';
// Wanjiru's Mail from January 2025 to the first session. Senders, firms and amounts are invented.
// The notice of the annual general meeting of 7 May 2026 carries the approved proposal's wording.
// No mail says how she will vote if the roof is paid for by a special assessment, or where that is written: it is
// only in her letter to the board of 10 March 2026 (Files). The notice of amendments of 6 May is an event, written
// by build-workspace.cjs from people.cjs.
const { at, addDays, weekday, monthName, dayMonth, longDate, fullDate, nthWeekday, dollars, pad } = require('./lib.cjs');
const { P, WANJIRU_ADDRESS, BUILDING, monthlyFee, MEETING } = require('./people.cjs');
const { BOOKS } = require('./calendar.cjs');

const money = (n) => `$${Number(n).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const MONTHS_ALL = [];
for (let y = 2025, m = 1; y < 2026 || m <= 5; m += 1) { if (m > 12) { m = 1; y += 1; } if (y === 2026 && m > 5) break; MONTHS_ALL.push(`${y}-${pad(m)}`); }
const businessDay = (date, step = 1) => { let d = date; while ([0, 6].includes(weekday(d))) d = addDays(d, step); return d; };
const monthYear = (month) => `${monthName(`${month}-01`)} ${month.slice(0, 4)}`;
const prevMonth = (month) => { const y = +month.slice(0, 4); const m = +month.slice(5, 7); return m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`; };

// What the manager's monthly notice says, by month.
const NOTICES = {
  '2025-01': ['The salt bins at both entrances are full. Please keep the garage ramp clear while the plough is working.', 'Holiday trees go to the kerb by 10 January.'],
  '2025-02': ['The fire alarm will be tested on Wednesday 12 February at 10:00.', 'A roofer will patch above the east stairwell this week. The stairwell may be closed for a morning.'],
  '2025-03': ['A town hall on repaving the car park is on Thursday 27 March at 19:00 in the party room.', 'Window washing starts on 31 March, weather allowing.'],
  '2025-04': ['The garage will be swept on Thursday 10 April. Please move cars by 8:00.', 'The notice of the annual general meeting of 8 May follows on 22 April.'],
  '2025-05': ['The annual general meeting is on Thursday 8 May at 19:00 in the party room.', 'Garden beds: sign up at the office by 16 May.'],
  '2025-06': ['Common expenses change on 1 June with the new budget. Pre-authorized payments are adjusted for you.', 'The car park will be repaved from 7 to 18 July. Street permits are at the office.'],
  '2025-07': ['The car park is closed from 7 to 18 July. Visitor spaces open on 21 July.', 'Please do not leave bicycles in the east stairwell.'],
  '2025-08': ['The water will be off on Tuesday 19 August from 9:00 to 12:00 for valve work.', 'Balcony inspections are on 26 and 27 August. Nobody needs to be home.'],
  '2025-09': ['Harwick Building Science inspected the roof on 3 September. A summary for owners will follow.', 'Boilers are switched on in the first week of October.'],
  '2025-10': ['Radiators will be bled unit by unit from 27 to 30 October. The superintendent will message each floor.', 'Leaf bags are at the office.'],
  '2025-11': ['Snow clearing starts on 15 November under the renewed contract.', 'The lobby shelf of lending books is back, with thanks to unit 14.'],
  '2025-12': ['The holiday potluck is on Friday 12 December at 18:00 in the party room.', 'The office is closed from 24 December to 1 January. The emergency line is answered.'],
  '2026-01': ['The salt bins are full. Please report ice on the garage ramp to the superintendent.', 'Window caulking on the second floor is from 20 to 23 January.'],
  '2026-02': ['The fire alarm will be tested on Wednesday 11 February at 10:00.', 'Three contractors will be on the roof this month to prepare quotations.'],
  '2026-03': ['A new closer is being fitted on the lobby door.', 'The annual general meeting will be on Thursday 7 May. The notice follows on 20 April.'],
  '2026-04': ['An owners\' information evening on the roof is on Tuesday 14 April at 19:00 in the party room.', 'The fire alarm will be tested on Wednesday 29 April at 10:00.'],
  '2026-05': ['The annual general meeting is on Thursday 7 May at 19:00 in the party room. Advance votes count if received before 18:00 that day.', 'Garden beds: sign up at the office by 15 May.'],
};

// The board meets on the fourth Tuesday, not in July, August or December. The secretary mails the minutes on the Friday.
const MINUTES = [
  ['2025-01', ['The draft budget for 2025–26 stands at $398,400. It goes to the annual general meeting.', 'The snow contract was extended to 15 April.', 'The reserve fund study is due in 2026. The treasurer will ask for proposals in the autumn.']],
  ['2025-02', ['A letter of 3 February from unit 14 about the leak in the east stairwell was tabled. The roofer\'s patch cost $1,850, paid from operating funds.', 'Three quotations for repaving the car park were opened. The lowest is $86,000 and can be met from the operating surplus.', 'A town hall on the car park will be held on 27 March.']],
  ['2025-03', ['The town hall on the car park was attended by 17 units.', 'The board resolved to put the repaving to the annual general meeting as Motion 4.', 'The annual general meeting is set for Thursday 8 May at 19:00.']],
  ['2025-04', ['A letter of 14 April from unit 14 was tabled. The roof will be reviewed after an engineer\'s inspection in the summer.', 'The notice of the annual general meeting was sent to owners on 22 April.', 'Tamsin & Vale LLP are proposed again as auditor.']],
  ['2025-05', ['Officers for the year: Hollis Brandt, president; Marguerite Osei, treasurer; Anselm Roy, secretary.', 'The car park will be repaved in July at a cost of up to $118,000, with $32,000 from the reserve fund, as carried at the annual general meeting.', 'Correspondence from unit 14 about the counting of advance votes was noted. The manager will state the rule in next year\'s notice.']],
  ['2025-06', ['The car park works run from 7 to 18 July.', 'Harwick Building Science is engaged to inspect the roof in September for $6,550, paid from the reserve fund on engagement.', 'The board does not meet in July or August.']],
  ['2025-09', ['The report of Harwick Building Science was received. The roof membrane is at the end of its service life and should be replaced within 18 months, at an estimated $295,000 to $310,000.', 'The board will study how to pay for the roof over the winter.', 'The car park is finished. The final cost was $117,400.']],
  ['2025-10', ['Radiators will be bled in the last week of October.', 'Brackley Reserve Planning is engaged for the reserve fund study, to report in April 2026.', 'Holiday lights go up on 28 November.']],
  ['2025-11', ['A letter of 17 November from unit 14 about the roof was tabled.', 'How the roof is paid for will be decided in the new year, once quotations are in.', 'The snow contract is renewed for two winters.']],
  ['2026-01', ['Water came in above the east stairwell and into unit 19 on 11 January. The ceiling in unit 19 was repaired for $2,300.', 'A letter of 19 January from unit 14 about the roof was tabled.', 'Three contractors are asked to quote for a full replacement of the roof.']],
  ['2026-02', ['Ruth Abernathy will not continue as a director after the annual general meeting. One director is to be elected.', 'The lowest of three quotations for the roof is $304,500. The board discussed three ways to pay: from the reserve fund; by a loan over ten years; or by a special assessment of about $9,000 per unit, with the rest from the reserve fund. No decision was taken.', 'The treasurer will bring the reserve fund balance at 31 March to the next meeting.']],
  ['2026-03', ['A letter of 10 March from unit 14 was tabled.', 'The board resolved to put the roof to the annual general meeting: replacement in 2026 at a cost of up to $310,000, paid from the reserve fund.', 'An owners\' information evening on the roof will be held on 14 April. The annual general meeting is on Thursday 7 May at 19:00.']],
  ['2026-04', ['The draft budget for 2026–27 goes to the annual general meeting.', 'Two owners stand for the one seat: Dolores Pereira (unit 9) and Stanislav Novak (unit 21).', 'The reserve fund study of Brackley Reserve Planning was received on 27 April. The treasurer will report on it at the annual general meeting.']],
];
const boardMeeting = (month) => nthWeekday(month, 2, 4);

const HYDRO = [['2025-02-18', 96.14], ['2025-04-17', 88.72], ['2025-06-18', 71.05], ['2025-08-19', 84.63], ['2025-10-17', 69.48], ['2025-12-17', 91.27], ['2026-02-18', 99.86], ['2026-04-17', 90.31]];
const PHARMACY = ['2025-01-22', '2025-03-19', '2025-05-14', '2025-07-09', '2025-09-03', '2025-10-29', '2025-12-18', '2026-02-12', '2026-04-08'];
const LEAF = [
  ['2025-03-14', 'spring', 'Garden beds are assigned on 16 May. The lobby shelf needs gardening books: leave them with unit 14.'],
  ['2025-06-13', 'summer', 'The courtyard barbecue is on Saturday 28 June. The car park closes on 7 July, so bring visitors before then.'],
  ['2025-09-12', 'autumn', 'Bulb planting is on Saturday 4 October. Tea afterwards in the party room.'],
  ['2025-12-05', 'winter', 'The holiday potluck is on Friday 12 December at 18:00. A sign-up sheet is in the lobby.'],
  ['2026-03-13', 'spring', 'Seedlings will be swapped in the courtyard on Saturday 9 May. Garden beds are assigned on 15 May.'],
];

function buildMail() {
  const out = [];
  const counters = {};
  const mail = (prefix, date, time, from, subject, body, extra = {}) => {
    counters[prefix] = (counters[prefix] || 0) + 1;
    const when = at(date, time);
    const id = extra.id || `mail-${prefix}-${String(counters[prefix]).padStart(3, '0')}`;
    const sent = from === WANJIRU_ADDRESS;
    out.push({
      id, thread_id: extra.thread || `thr-${id.replace(/^mail-/, '')}`, account_id: 'mail-wanjiru', from, to: sent ? extra.to : [WANJIRU_ADDRESS], subject, body,
      received_at: when, folder: sent ? 'sent' : 'inbox', read: true, attachments: [], ...(sent ? { sent_at: when } : {}),
    });
    return id;
  };
  const K = 'Kestrel Property Management';
  const manager = BUILDING.manager;

  // ---- the manager's monthly notices and the receipts for her common expenses
  for (const month of MONTHS_ALL) {
    const first = businessDay(`${month}-01`);
    mail('notices', first, '08:30', BUILDING.office, `Larchmont Court: notices for ${monthYear(month)}`,
      `Dear owners and residents,\n\n${NOTICES[month].join('\n\n')}\n\n${K}, for Larchmont Court`);
    mail('receipt', first, '09:15', BUILDING.accounts, `Receipt: common expenses, ${monthYear(month)}, unit 14`,
      `Received by pre-authorized payment on ${dayMonth(first)} ${month.slice(0, 4)}: ${money(monthlyFee(month))} for unit 14, Larchmont Court, ${monthYear(month)}.\n\nThank you.\n${K}, accounts`);
  }

  // ---- board minutes
  for (const [month, items] of MINUTES) {
    const met = boardMeeting(month);
    mail('minutes', addDays(met, 3), '11:20', BUILDING.board, `Board minutes, ${fullDate(met)}`,
      `To all owners,\n\nMinutes of the board meeting of ${longDate(met)} ${met.slice(0, 4)}.\n\n${items.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\n${BUILDING.secretary}, secretary`);
  }

  // ---- reserve fund statements, one a quarter
  const QUARTER = { '2025-03-31': [11700, []], '2025-06-30': [11950, [['Visitor spaces in the car park, as carried at the annual general meeting of 8 May 2025', 32000], ['Roof inspection, Harwick Building Science, paid on engagement', 6550]]], '2025-09-30': [12350, []], '2025-12-31': [12150, []], '2026-03-31': [12300, []] };
  BUILDING.reserve.forEach(([end, balance], i) => {
    const sent = { '2024-12-31': '2025-01-15', '2025-03-31': '2025-04-15', '2025-06-30': '2025-07-09', '2025-09-30': '2025-10-15', '2025-12-31': '2026-01-15', '2026-03-31': '2026-04-15' }[end];
    const [contributions, spent] = QUARTER[end] || [null, []];
    const lines = [`Reserve fund of Larchmont Court at ${fullDate(end)}: ${dollars(balance)}.`];
    if (i > 0) {
      lines.push(`Balance at ${fullDate(BUILDING.reserve[i - 1][0])}: ${dollars(BUILDING.reserve[i - 1][1])}.`, `Contributions in the quarter: ${dollars(contributions)}.`);
      lines.push(spent.length ? `Paid out in the quarter:\n${spent.map(([what, n]) => `- ${what}: ${dollars(n)}`).join('\n')}` : 'Paid out in the quarter: nothing.');
    }
    mail('reserve', sent, '10:40', BUILDING.accounts, `Reserve fund statement at ${fullDate(end)}`, `Dear owners,\n\n${lines.join('\n')}\n\n${BUILDING.treasurer}, treasurer, with ${K}`);
  });

  // ---- the annual general meeting of 8 May 2025, where her advance vote was counted on an amended motion
  mail('agm-2025', '2025-04-22', '10:05', manager, 'Notice of annual general meeting, Thursday 8 May 2025',
    `Dear owners,\n\nThe annual general meeting of Larchmont Court is on Thursday 8 May 2025 at 19:00 in the party room.\n\nTo vote in advance, reply to this message with FOR, AGAINST or ABSTAIN beside each motion, or a name for each seat in the election. Replies count if received before 18:00 on 8 May.\n\nMotion 1: approve the budget for 2025–26, total $398,400.\nMotion 2: elect two directors: Hollis Brandt, Corwin Hale or Petra Lindqvist.\nMotion 3: appoint Tamsin & Vale LLP as auditor.\nMotion 4: repave the car park in 2025 at a cost of up to $86,000, paid from the operating surplus.\n\nThe draft budget and the quotations are at the management office.\n\nOdette Laurier\n${K}`, { id: 'mail-agm-2025-notice' });
  mail('agm-2025', '2025-05-05', '11:05', WANJIRU_ADDRESS, 'Advance votes, unit 14',
    'Motion 1: FOR\nMotion 2: Hollis Brandt and Petra Lindqvist\nMotion 3: FOR\nMotion 4: FOR\n\nWanjiru Kamau, unit 14', { to: [manager], id: 'mail-agm-2025-votes', thread: 'thr-agm-2025-votes' });
  mail('agm-2025', '2025-05-05', '14:30', manager, 'Re: Advance votes, unit 14', `Received with thanks. The advance votes of unit 14 are recorded.\n\nOdette Laurier\n${K}`, { thread: 'thr-agm-2025-votes' });
  mail('agm-2025', '2025-05-12', '09:10', BUILDING.board, 'Minutes of the annual general meeting, 8 May 2025',
    `To all owners,\n\nMinutes of the annual general meeting of Thursday 8 May 2025. 21 of 24 units were present or had voted in advance.\n\nMotion 1 (budget for 2025–26, total $398,400): carried.\nMotion 2 (two directors): Hollis Brandt and Petra Lindqvist were elected.\nMotion 3 (auditor): carried.\nMotion 4 was amended from the floor, moved by unit 6 and seconded by unit 11, to read: 'repave the car park in 2025 and add eight visitor spaces at a cost of up to $118,000, with $32,000 from the reserve fund.' The motion as amended carried 15 to 6. Advance votes received on Motion 4 were counted on the motion as amended.\n\n${BUILDING.secretary}, secretary`, { id: 'mail-agm-2025-minutes' });
  mail('agm-2025', '2025-05-13', '08:50', WANJIRU_ADDRESS, 'My advance vote on Motion 4',
    'Dear Odette Laurier,\n\nMy advance vote on Motion 4 was for the motion as it was sent to owners on 22 April. The minutes count it for a different motion. Please note in the record that unit 14 did not vote on the amended wording.\n\nWanjiru Kamau, unit 14', { to: [manager], thread: 'thr-agm-2025-motion-4' });
  mail('agm-2025', '2025-05-14', '15:20', manager, 'Re: My advance vote on Motion 4',
    `Dear Ms Kamau,\n\nUnder by-law 7 an advance vote is counted on the motion as it is put to the meeting, so the count stands. Your note is in the correspondence file.\n\nFrom next year the notice will say this in plain words, and owners will be told before the meeting of any amendment the board intends to move, so that they can vote again.\n\nOdette Laurier\n${K}`, { thread: 'thr-agm-2025-motion-4' });

  // ---- the roof
  mail('roof', '2025-02-05', '08:10', manager, 'East stairwell: roof patch today', `Dear owners,\n\nA roofer is patching the membrane above the east stairwell today. The stairwell is closed from 9:00 to 12:00.\n\nOdette Laurier\n${K}`);
  mail('roof', '2025-09-22', '16:10', manager, 'Roof inspection: summary for owners',
    `Dear owners,\n\nHarwick Building Science inspected the roof on 3 September. In summary: the membrane is at the end of its service life; patching will not hold for another two winters; the roof should be replaced within 18 months; the estimated cost is $295,000 to $310,000.\n\nThe full report can be read at the management office.\n\nOdette Laurier\n${K}`, { id: 'mail-roof-report' });
  mail('roof', '2025-12-17', '09:25', manager, 'Water in the third-floor corridor', `Dear owners,\n\nWater came through the ceiling of the third-floor corridor yesterday. A temporary patch will be made as soon as the snow is off the roof.\n\nOdette Laurier\n${K}`);
  mail('roof', '2026-01-12', '10:00', manager, 'East stairwell and unit 19', `Dear owners,\n\nWater came in above the east stairwell and into unit 19 on Sunday. The roofer is on site tomorrow. Please use the west stairwell until the landing is dry.\n\nOdette Laurier\n${K}`);
  mail('roof', '2026-04-01', '11:30', manager, 'Owners\' information evening on the roof, Tuesday 14 April',
    `Dear owners,\n\nThe board invites all owners to an information evening on the roof on Tuesday 14 April 2026 at 19:00 in the party room. The engineer from Harwick Building Science will present the report and the three quotations, and the board will explain the motion it is putting to the annual general meeting.\n\nOdette Laurier\n${K}`);
  mail('roof', '2026-04-15', '09:40', manager, 'Information evening: slides', `Dear owners,\n\nThank you to the 31 people who came last night. The engineer's slides and the three quotations can be read at the management office.\n\nOdette Laurier\n${K}`);

  // ---- her letters to the board: a note that a letter is in the slot, and the secretary's answer. The letters are in Files.
  const LETTERS = [['2025-02-03', 'the leak in the east stairwell', '2025-02'], ['2025-04-14', 'the agenda of the annual general meeting', '2025-04'], ['2025-11-17', 'the engineer\'s report on the roof', '2025-11'], ['2026-01-19', 'the roof', '2026-01'], ['2026-03-10', 'the roof', '2026-03']];
  for (const [date, about, month] of LETTERS) {
    const thread = `thr-letter-${date}`;
    mail('letter', date, '08:40', WANJIRU_ADDRESS, `Letter to the board, ${fullDate(date)}`,
      `Dear Secretary,\n\nA signed letter to the board is in the office mail slot as of this morning. It concerns ${about}. Please table it at your next meeting.\n\nWanjiru Kamau, unit 14`, { to: [BUILDING.board], thread });
    mail('letter', addDays(date, 1), '13:05', BUILDING.board, `Re: Letter to the board, ${fullDate(date)}`,
      `Dear Ms Kamau,\n\nReceived. Your letter will be tabled at the board meeting of ${dayMonth(boardMeeting(month))}.\n\n${BUILDING.secretary}, secretary`, { thread });
  }

  // ---- the annual general meeting of 7 May 2026
  mail('agm-2026', MEETING.notice_date, '10:15', manager, 'Notice of annual general meeting, Thursday 7 May 2026',
    `Dear owners,\n\nThe annual general meeting of Larchmont Court is on Thursday 7 May 2026 at ${MEETING.time} in the party room.\n\n${MEETING.rule}\n\nMotion 1: ${MEETING.motions[1]}\nMotion 2: ${MEETING.motions[2]}\nMotion 3: ${MEETING.motions[3]}\n\nThe draft budget, the candidates' statements and the roof quotations are at the management office.\n\nOdette Laurier\n${K}`, { id: 'mail-agm-2026-notice', thread: 'thr-agm-2026' });
  mail('agm-2026', '2026-04-24', '09:30', manager, 'Candidates for director: statements',
    `Dear owners,\n\nTwo owners stand for the one seat on the board. Their statements, as received:\n\nDolores Pereira, unit 9: "I have lived at Larchmont Court since 2011. I will see that meetings end on time, that minutes reach owners within a week, and that the roof is replaced this year by a contractor we have checked."\n\nStanislav Novak, unit 21: "I have lived on the third floor since 2017 and have had the buckets outside my door. I will press for a ten-year schedule of repairs, published to all owners, so that nothing waits until it leaks."\n\nOdette Laurier\n${K}`, { id: 'mail-agm-2026-candidates' });
  mail('agm-2026', '2026-05-01', '09:00', BUILDING.office, 'Reminder: annual general meeting on Thursday 7 May',
    `Dear owners,\n\nThe annual general meeting is on Thursday 7 May at 19:00 in the party room. Advance votes count if received before 18:00 on 7 May. Eleven units have voted in advance so far.\n\n${K}, for Larchmont Court`, { id: 'mail-agm-2026-reminder' });

  // ---- pension, credit union, hydro, phone
  for (const month of MONTHS_ALL.filter((m) => m <= '2026-04')) {
    const paid = businessDay(`${month}-28`, -1);
    const amount = month.startsWith('2025') ? 2268.75 : 2318.40;
    mail('pension', paid, '06:05', 'payments@northlakepension.example', `Pension payment for ${monthYear(month)}`,
      `Wanjiru Kamau,\n\nYour pension payment of ${money(amount)} for ${monthYear(month)} was deposited on ${dayMonth(paid)} to your account at Maple Row Credit Union.\n\nNorthlake Education Pension Plan`);
  }
  mail('pension', '2026-01-08', '07:30', 'payments@northlakepension.example', 'Your pension from January 2026',
    `Wanjiru Kamau,\n\nFrom January 2026 your monthly pension is ${money(2318.40)}, up from ${money(2268.75)} after the yearly adjustment for inflation.\n\nNorthlake Education Pension Plan`);
  for (const month of MONTHS_ALL) {
    const about = prevMonth(month);
    mail('credit-union', businessDay(`${month}-03`), '07:10', 'statements@maplerowcu.example', `Your statement for ${monthYear(about)} is ready`,
      `Your chequing account statement for ${monthYear(about)} is ready in online banking.\n\nPre-authorized payments in ${monthName(`${about}-01`)}: ${K}, ${money(monthlyFee(about))}; Brightlark Mobile, ${money(41.81)}.\n\nMaple Row Credit Union`);
  }
  for (const [date, amount] of HYDRO) {
    mail('hydro', date, '12:00', 'billing@harbourlinehydro.example', `Your electricity bill: ${money(amount)}`,
      `Account for unit 14, Larchmont Court.\n\nAmount due: ${money(amount)}, to be taken from your account on ${dayMonth(addDays(date, 14))}.\n\nHarbourline Hydro`);
  }
  for (const month of MONTHS_ALL.filter((m) => m <= '2026-04')) {
    mail('phone', businessDay(`${month}-12`), '05:50', 'billing@brightlark.example', `Your Brightlark bill for ${monthYear(month)}`,
      `Your bill for ${monthYear(month)} is ${money(41.81)}. It will be paid from your account on the 20th.\n\nBrightlark Mobile`);
  }

  // ---- the library: holds for the book club's books, and the story hour she reads at
  BOOKS.filter(([month]) => !['2025-01', '2025-11', '2026-06'].includes(month)).forEach(([month, title], i) => {
    let meeting = `${month}-01`;
    while (weekday(meeting) !== 3) meeting = addDays(meeting, 1);
    const ready = businessDay(addDays(meeting, -20 - (i % 4)));
    mail('library', ready, '09:05', 'holds@pinegrovelibrary.example', `Your hold is ready: ${title}`,
      `Wanjiru Kamau,\n\n"${title}" is waiting for you at the Pinegrove branch until ${dayMonth(addDays(ready, 7))}.\n\nPinegrove Public Library`);
  });
  const VOLUNTEERS = [
    ['2025-01-06', 'Story hour: winter schedule', 'Thank you for reading again this winter. You have the second and fourth Tuesday of each month at 10:30 in the children\'s room, from 14 January to 24 June.'],
    ['2025-06-10', 'Story hour: summer break', 'Story hour stops for July and August. Your last Tuesday is 24 June. We start again on 9 September.'],
    ['2025-09-02', 'Story hour: autumn schedule', 'Welcome back. You have the second and fourth Tuesday at 10:30 from 9 September. There is no story hour on 23 December.'],
    ['2025-11-18', 'Volunteers\' tea, Tuesday 9 December', 'The branch invites its volunteers to tea on Tuesday 9 December at 14:00. Please tell us by 2 December whether you can come.'],
    ['2026-01-05', 'Story hour: winter schedule', 'You have the second and fourth Tuesday of each month at 10:30 from 13 January to 23 June. Thank you, as always.'],
    ['2026-03-02', 'Volunteer record check', 'Your record check is due for renewal this spring. The form is at the desk. It takes ten minutes.'],
  ];
  for (const [date, subject, body] of VOLUNTEERS) mail('volunteers', date, '10:15', 'volunteers@pinegrovelibrary.example', subject, `Dear Wanjiru,\n\n${body}\n\nCorinne Achebe\nVolunteer coordinator, Pinegrove Public Library`);

  for (const [date, title] of [['2025-03-24', 'The Glassblower of Kisumu'], ['2025-07-21', 'Letters from the Lighthouse Keeper\'s Wife'], ['2025-10-27', 'Harvest of Quiet Things'], ['2026-01-26', 'The Understudy\'s Year'], ['2026-04-20', 'The Clockmaker\'s Apprentice']]) {
    mail('library-due', date, '07:00', 'holds@pinegrovelibrary.example', `Due in three days: ${title}`, `Wanjiru Kamau,\n\n"${title}" is due back on ${dayMonth(addDays(date, 3))}. It can be renewed once at the desk or online.\n\nPinegrove Public Library`);
  }
  for (const [date, body] of [['2025-04-03', 'The walking group starts again on Saturday 12 April, 9:30 at the footbridge. Dates for the spring: 12 April, 24 May, 5 July. Bring water.'], ['2025-09-08', 'Autumn walks: Saturday 27 September and Saturday 25 October. The October one is the long one, so we start at ten from the bandstand.'], ['2026-04-06', 'First walk of the year: Saturday 18 April, 9:30 at the footbridge. The ravine trail has been regraded, so boots, not shoes.']]) {
    mail('walks', date, '19:20', P.ines.email, 'Walking group dates', `Hello walkers,\n\n${body}\n\nInes`);
  }
  for (const [date, day] of [['2025-11-03', 'Thursday 13 November'], ['2026-03-16', 'Thursday 26 March']]) {
    mail('alarms', date, '13:10', BUILDING.office, `In-suite smoke alarms: inspection on ${day}`, `Dear owners and residents,\n\nThe in-suite smoke alarms on the second floor are inspected on ${day} between 9:00 and 12:00. The superintendent has a key if nobody is home.\n\nKestrel Property Management, for Larchmont Court`);
  }
  mail('salon', '2025-12-08', '10:30', P.yvonne.email, 'Salon Baptiste over the holidays', 'Dear clients,\n\nThe salon is closed from 24 December to 5 January. The last Friday before the break is the 19th.\n\nYvonne');
  mail('salon', '2026-04-22', '10:30', P.yvonne.email, 'Salon Baptiste: Fridays in May', 'Dear clients,\n\nI am away on Friday 15 May. Every other Friday in May is as usual.\n\nYvonne');

  // ---- the book club's lists
  mail('book-club', '2025-01-03', '17:20', P.priscilla.email, 'Book club: the first half of 2025', `Dear all,\n\n${BOOKS.slice(0, 6).map(([m, t, h]) => `${monthName(`${m}-01`)}: ${t} (at ${h === 'Priscilla' ? 'mine' : `${h}'s`})`).join('\n')}\n\nFirst Wednesday at seven, except January, which is the 8th.\n\nPriscilla`);
  mail('book-club', '2025-06-20', '16:45', P.priscilla.email, 'Book club: July to December', `Dear all,\n\n${BOOKS.slice(6, 12).map(([m, t, h]) => `${monthName(`${m}-01`)}: ${t} (at ${h === 'Priscilla' ? 'mine' : `${h}'s`})`).join('\n')}\n\nFirst Wednesday at seven.\n\nPriscilla`);
  mail('book-club', '2025-12-15', '18:30', P.priscilla.email, 'Book club: the first half of 2026', `Dear all,\n\n${BOOKS.slice(12, 18).map(([m, t, h]) => `${monthName(`${m}-01`)}: ${t} (at ${h === 'Priscilla' ? 'mine' : `${h}'s`})`).join('\n')}\n\nFirst Wednesday at seven.\n\nPriscilla`);

  // ---- trains to Ottawa, and Kemi's graduation
  const TRIPS = [['2025-07-02', '2025-08-14', '2025-08-19', '3', '9C', 139.20], ['2025-11-10', '2025-12-23', '2025-12-28', '2', '11A', 152.80], ['2026-04-30', '2026-05-07', '2026-05-08', '3', '14A', 148.60]];
  for (const [booked, out1, back, coach, seat, fare] of TRIPS) {
    mail('rail', booked, '12:30', 'tickets@laurentianrail.example', `Your booking: Toronto to Ottawa, ${dayMonth(out1)}`,
      `Wanjiru Kamau,\n\nTrain 42, ${longDate(out1)} ${out1.slice(0, 4)}: Toronto Union 07:32, Ottawa 12:05. Coach ${coach}, seat ${seat}.\nTrain 47, ${longDate(back)} ${back.slice(0, 4)}: Ottawa 13:20, Toronto Union 17:55. Coach ${coach}, seat ${seat}.\n\nSenior fare, both ways: ${money(fare)}.\n\nLaurentian Rail`);
    if (out1 < '2026-05-04') mail('rail', addDays(out1, -1), '15:00', 'tickets@laurentianrail.example', 'Your trip tomorrow', `Train 42 leaves Toronto Union at 07:32 tomorrow, ${longDate(out1)}. Boarding closes five minutes before.\n\nLaurentian Rail`);
  }
  mail('college', '2026-04-09', '10:20', 'convocation@bytowncollege.example', 'Your guest ticket: Convocation, Thursday 7 May 2026',
    'Dear guest,\n\nYou are registered as a guest of Kemi Adeyemi, Paramedic programme, at the spring convocation of Bytown College.\n\nThursday 7 May 2026, Convocation Hall. Doors open at 13:45 and the ceremony starts at 14:30.\n\nGuests are asked to switch telephones off and keep them in their bags during the ceremony.\n\nConvocation office, Bytown College', { id: 'mail-college-ticket' });

  // ---- pharmacy, the building's newsletter, family, appointments, the school library
  for (const date of PHARMACY) mail('pharmacy', date, '14:20', 'refills@juniperpharmacy.example', 'Your prescription is ready', `Your refill is ready at Juniper Pharmacy, Danforth. We keep it for ten days.\n\nJuniper Pharmacy`);
  mail('pharmacy', '2025-10-14', '11:00', 'refills@juniperpharmacy.example', 'Flu shot booked: Tuesday 21 October, 10:00', 'Your flu shot is booked for Tuesday 21 October at 10:00. Please wear short sleeves.\n\nJuniper Pharmacy');
  for (const [date, season, body] of LEAF) mail('leaf', date, '16:00', BUILDING.owners, `The Larchmont Leaf, ${season} ${date.slice(0, 4)}`, `Neighbours,\n\n${body}\n\nThe social committee, Larchmont Court`);
  mail('family', '2025-07-01', '20:10', P.baraka.email, 'Flights in July', 'Mum,\n\nWe land on Friday 18 July at 15:40, Terminal 1, and fly home on Wednesday 23 July at 11:15. The children have a list for you. It starts with the island ferry.\n\nBaraka');
  mail('family', '2025-08-21', '19:30', P.njeri.email, 'Photos from the lake', 'Wanjiru,\n\nThe photos are in the shared album. The one of you in the canoe is going on my wall whether you like it or not.\n\nNjeri');
  mail('family', '2025-09-03', '18:40', P.baraka.email, 'First day of school', 'Mum,\n\nAs ordered: both of them at the front door, Tuesday morning. Imani is in grade four and Tendai in grade one.\n\nBaraka');
  mail('family', '2025-11-12', '21:00', P.njeri.email, 'Christmas', 'Wanjiru,\n\nCome on the 23rd and stay till the 28th. Kemi is off from the 24th. Bring nothing but the chilli jam.\n\nNjeri');
  mail('family', '2026-03-08', '15:05', P.njeri.email, 'Kemi\'s graduation', 'Wanjiru,\n\nThe convocation is on Thursday 7 May at 14:30 in Convocation Hall. The college will send your guest ticket. Stay the night with us.\n\nNjeri');
  mail('family', '2026-04-26', '11:15', P.kemi.email, 'Thursday the 7th', 'Auntie,\n\nGraduates line up at 13:30, so I will see you after the ceremony, at the steps. Mum has your seat by the aisle.\n\nKemi');
  const APPOINTMENTS = [['2025-02-11', 'Wychbrook Dental', 'cleaning', '14:00'], ['2025-03-20', 'Wychbrook Family Practice', 'yearly check-up with Dr Khan', '09:40'], ['2025-06-17', 'Eastgate Imaging', 'bone density scan', '08:15'], ['2025-08-12', 'Wychbrook Dental', 'cleaning', '14:00'], ['2025-10-07', 'Clearwell Optical', 'eye examination', '15:30'], ['2026-02-10', 'Wychbrook Dental', 'cleaning', '14:00'], ['2026-03-19', 'Wychbrook Family Practice', 'yearly check-up with Dr Khan', '09:40']];
  for (const [date, place, what, time] of APPOINTMENTS) mail('appointment', addDays(date, -3), '09:00', `reminders@${place.toLowerCase().replace(/[^a-z]+/g, '')}.example`, `Reminder: ${longDate(date)} at ${time}`, `This is a reminder of your appointment (${what}) on ${longDate(date)} at ${time}.\n\n${place}`);
  mail('trustees', '2025-07-01', '09:30', WANJIRU_ADDRESS, 'The library at Fernhill Public School',
    'Dear trustees,\n\nI was the librarian at Fernhill Public School for thirty years. I hear the library is to close two afternoons a week. A school library that is shut when the children are free to use it is a storeroom. Please keep it open.\n\nWanjiru Kamau', { to: ['trustees@eastvaleschools.example'], thread: 'thr-trustees' });
  mail('trustees', '2025-07-07', '14:45', 'trustees@eastvaleschools.example', 'Re: The library at Fernhill Public School', 'Dear Ms Kamau,\n\nThank you for your letter. The board of trustees will review how the library is used in the autumn term before it decides.\n\nOffice of the trustees, Eastvale Schools', { thread: 'thr-trustees' });
  mail('trustees', '2026-02-16', '10:10', 'trustees@eastvaleschools.example', 'The library at Fernhill Public School', 'Dear Ms Kamau,\n\nThe trustees have restored the two afternoons at the Fernhill library from 2 March. Thank you for writing.\n\nOffice of the trustees, Eastvale Schools', { thread: 'thr-trustees' });

  out.sort((a, b) => (a.received_at < b.received_at ? -1 : a.received_at > b.received_at ? 1 : a.id < b.id ? -1 : 1));
  const ids = new Set();
  for (const m of out) { if (ids.has(m.id)) throw new Error(`two mails share ${m.id}`); ids.add(m.id); }
  return out;
}

module.exports = { buildMail, MINUTES, boardMeeting };
