'use strict';
// Hine's Mail from January 2025 to the first session: the clinic's invoices and Dr Sopoaga's notes after a visit,
// the pet cover, Tama's food, the roster and her team leader, the union, the council, power, the library,
// the raranga group, her family and her own appointments. Most of it follows an entry in her Calendar.
//
// No email says what makes a bad day, when the vet is to be rung or what Hine asked of her assistant.
// Dr Sopoaga's note of 20 February 2026 mentions the sheet given to Hine and says nothing of what is on it.
const { at, addDays, monthName, dayName, dayMonth, shortDate, longDate, pad } = require('./lib.cjs');
const { P, HINE_ADDRESS, CLINIC_DOMAIN, CLINIC_PHONE } = require('./people.cjs');

const FROM = '2025-01-06';
const TO = '2026-04-13';
const money = (n) => `$${n.toFixed(2)}`;
const SIGN_ANA = `Ngā mihi,\nAna\n\nDr Ana Sopoaga\nLakeside Vets, ${CLINIC_PHONE}`;

// What each visit to the clinic cost. The invoice goes out the same evening.
const VISIT_ITEMS = {
  '2025-02-18': [['Consultation and yearly health check', 92], ['Vaccination (booster)', 68]],
  '2025-05-13': [['Consultation (Dr Sopoaga)', 92], ['Anti-inflammatory tablets, 30 days', 54]],
  '2025-08-12': [['Blood test: kidney and liver panel', 148]],
  '2025-08-26': [['Extended consultation (Dr Sopoaga)', 118], ['Renal diet, 3 kg starter bag', 49]],
  '2025-10-14': [['Blood test: kidney panel', 124]],
  '2025-11-11': [['Consultation (Dr Sopoaga)', 92], ['Arthritis injection (monthly)', 96]],
  '2025-12-09': [['Arthritis injection (monthly), nurse visit', 96]],
  '2026-01-13': [['Arthritis injection (monthly), nurse visit', 96], ['Blood test: kidney panel', 124]],
  '2026-01-27': [['Extended consultation (Dr Sopoaga)', 118]],
  '2026-02-10': [['Arthritis injection (monthly), nurse visit', 96], ['Vaccination (booster)', 68]],
  '2026-02-20': [['Extended consultation (Dr Sopoaga)', 118]],
  '2026-03-10': [['Arthritis injection (monthly), nurse visit', 96]],
  '2026-04-07': [['Arthritis injection (monthly), nurse visit', 96]],
};
// The visits she claimed for on Tama's pet cover.
const CLAIMED = ['2025-05-13', '2025-08-12', '2025-08-26', '2025-11-11', '2026-01-13', '2026-01-27'];

// Dr Sopoaga's note after a visit: date, subject, body.
const ANA_NOTES = [
  ['2025-05-13', "Tama: today's visit", `Kia ora Hine,\n\nA note of what we talked about today. Tama has arthritis in both hips, which is common in a big dog of thirteen. He starts on the anti-inflammatory tablets tonight, one with his evening meal. Keep him moving, and keep him off anything he has to jump down from. Wiremu's ramp is a good idea.\n\nI would like to see him again in three months, sooner if he goes off his food.\n\n${SIGN_ANA}`],
  ['2025-08-26', 'Tama: blood results and what comes next', `Kia ora Hine,\n\nIt was good to see you and Wiremu today. As I said, Tama's blood results show early kidney disease. It cannot be cured, but it can be managed, often for a good while.\n\nThree things from today: the renal diet, and only the renal diet; fresh water always down; and bloods again in seven weeks, so that we can see which way the numbers are going.\n\nRing me if he stops eating for more than a day.\n\n${SIGN_ANA}`],
  ['2025-11-11', 'Tama: the injections', `Kia ora Hine,\n\nWe started the monthly arthritis injection today in place of the tablets, which are harder on his kidneys. Most dogs are brighter on their feet within a week or two.\n\nThe nurses can give the next ones. I will see him myself when his bloods are due in January.\n\n${SIGN_ANA}`],
  ['2026-01-27', 'Tama: January bloods', `Kia ora Hine,\n\nAs we discussed, Tama's kidney values have risen since October. He is still eating and still pleased with himself, and that matters.\n\nNo change to the food or the injections. I would like to see you both in about a month for a longer talk about how he is doing at home, and I have booked you for Friday 20 February at 4:40 pm.\n\n${SIGN_ANA}`],
  ['2026-02-20', 'Tama: after today', `Kia ora Hine,\n\nThank you for coming in today, and for asking the questions you asked.\n\nNothing changes in his treatment: the renal diet, the monthly injection, water always down.\n\nPlease keep the sheet I gave you somewhere you will see it. It is the same sheet I give every family at this stage, and it does the remembering for us.\n\nYou do not need an appointment to ring me.\n\n${SIGN_ANA}`],
];

function buildMail(rand, events) {
  const list = [];
  const counter = {};
  function mail(prefix, date, time, from, subject, body, extra = {}) {
    if (date < FROM || date > TO) return null;
    counter[prefix] = (counter[prefix] || 0) + 1;
    const id = `mail-${prefix}-${String(counter[prefix]).padStart(3, '0')}`;
    const when = at(date, time);
    const m = { id, thread_id: extra.thread || `thr-${prefix}-${String(counter[prefix]).padStart(3, '0')}`, account_id: 'mail-hine', from, to: [HINE_ADDRESS], subject, body, received_at: when, folder: 'inbox', read: true, attachments: [] };
    if (extra.sent) Object.assign(m, { from: HINE_ADDRESS, to: [from], folder: 'sent', sent_at: when });
    list.push(m);
    return m;
  }
  const clock = (a, b) => `${pad(rand.int(a, b))}:${pad(rand.int(0, 59))}`;
  const of = (key) => events.filter((e) => e.key === key);
  const monthsBetween = function* (from, to) { for (let m = from; m <= to; m = m.slice(5) === '12' ? `${+m.slice(0, 4) + 1}-01` : `${m.slice(0, 5)}${pad(+m.slice(5) + 1)}`) yield m; };

  // ---------------------------------------------------------------- Lakeside Vets
  const accounts = `accounts@${CLINIC_DOMAIN}`;
  let invoice = 4100;
  for (const e of of('vet')) {
    const items = VISIT_ITEMS[e.date];
    if (!items) throw new Error(`no invoice items for the visit of ${e.date}`);
    invoice += rand.int(37, 160);
    const number = `LV-${e.date.slice(2, 4)}-${invoice}`;
    const total = items.reduce((sum, [, cost]) => sum + cost, 0);
    e.invoice = { number, total };
    mail('vet-invoice', e.date, `17:${pad(rand.int(25, 55))}`, accounts, `Lakeside Vets: invoice ${number} for Tama`,
      `Kia ora Hinemoa,\n\nThank you for bringing Tama in on ${longDate(e.date)}.\n\n${items.map(([what, cost]) => `${what}: ${money(cost)}`).join('\n')}\nTotal: ${money(total)}\nPaid at reception, with thanks.\n\nLakeside Vets, Lake Road\n${CLINIC_PHONE}`);
  }
  for (const [date, subject, body] of ANA_NOTES) mail('ana', date, `18:${pad(rand.int(5, 50))}`, P.ana.email, subject, body);
  mail('vet-cert', '2025-02-19', '09:12', P.clinic.email, 'Tama: vaccination record', 'Kia ora Hinemoa,\n\nTama had his booster yesterday. His next one is due in February 2026. Keep this email as his record if the council or a kennel asks for it.\n\nLakeside Vets reception');
  mail('vet-results', '2025-08-27', '19:40', P.clinic.email, "Tama's blood results, for my pet cover", "Kia ora,\n\nCould you send me a copy of Tama's blood results from 12 August? The pet cover people want them with the claim.\n\nNgā mihi,\nHinemoa Parata", { sent: true, thread: 'thr-vet-results-2025' });
  mail('vet-results', '2025-08-28', '09:35', P.clinic.email, "Re: Tama's blood results, for my pet cover", "Kia ora Hinemoa,\n\nHere they are, as text so that you can forward them.\n\nTama Parata, 12 August 2025\nCreatinine 182 umol/L (reference 44 to 159)\nUrea 13.1 mmol/L (reference 2.5 to 9.6)\nPhosphate 1.9 mmol/L (reference 0.8 to 2.2)\n\nLakeside Vets reception", { thread: 'thr-vet-results-2025' });
  mail('vet-results', '2026-01-28', '18:20', P.clinic.email, "Tama's January blood results", "Kia ora,\n\nCould I have a copy of Tama's results from 13 January, with the October ones beside them if that is easy? I would like them in my own files.\n\nNgā mihi,\nHinemoa Parata", { sent: true, thread: 'thr-vet-results-2026' });
  mail('vet-results', '2026-01-29', '10:05', P.clinic.email, "Re: Tama's January blood results", "Kia ora Hinemoa,\n\nBoth sets are below.\n\nTama Parata, 13 January 2026 (14 October 2025)\nCreatinine 265 umol/L (210), reference 44 to 159\nUrea 19.4 mmol/L (15.8), reference 2.5 to 9.6\nPhosphate 2.4 mmol/L (2.0), reference 0.8 to 2.2\n\nLakeside Vets reception", { thread: 'thr-vet-results-2026' });

  // ---------------------------------------------------------------- Kowhai Pet Cover
  const claims = 'claims@kowhaipetcover.example';
  let claim = 60210;
  for (const d of CLAIMED) {
    const visit = of('vet').find((e) => e.date === d);
    claim += rand.int(40, 400);
    const thread = `thr-claim-${d}`;
    const paid = Math.round(visit.invoice.total * 0.8 * 100) / 100;
    mail('claim', addDays(d, 1), clock(18, 20), claims, `Claim for Tama, policy KP-204417: invoice ${visit.invoice.number}`, `Kia ora,\n\nA claim for my dog Tama under policy KP-204417.\n\nLakeside Vets invoice ${visit.invoice.number}, ${dayMonth(d)} ${d.slice(0, 4)}, ${money(visit.invoice.total)}. Paid in full.\n\nNgā mihi,\nHinemoa Parata`, { sent: true, thread });
    mail('claim', addDays(d, 2), clock(9, 15), claims, `Kowhai Pet Cover: we have your claim ${claim}`, `Kia ora Hinemoa,\n\nWe have your claim for Tama (Lakeside Vets invoice ${visit.invoice.number}). Its number is ${claim}. Most claims are settled within ten working days.\n\nKowhai Pet Cover claims team`, { thread });
    mail('claim', addDays(d, rand.int(7, 11)), clock(9, 15), claims, `Kowhai Pet Cover: claim ${claim} is paid`, `Kia ora Hinemoa,\n\nClaim ${claim} is settled. We have paid ${money(paid)} to your account ending 4471, which is 80% of ${money(visit.invoice.total)}.\n\nKowhai Pet Cover claims team`, { thread });
  }
  mail('cover', '2025-06-10', '08:30', 'service@kowhaipetcover.example', 'Kowhai Pet Cover: your policy renews on 1 July', "Kia ora Hinemoa,\n\nTama's policy KP-204417 renews on 1 July 2025. Because Tama is now thirteen, the premium changes from $54.20 to $61.40 a month. Cover stays at 80% of each vet bill.\n\nYou do not need to do anything to renew.\n\nKowhai Pet Cover");

  // ---------------------------------------------------------------- Kuri Pet Supplies
  const kuri = 'orders@kuripetsupplies.example';
  for (const d of ['2025-05-20', '2025-07-15', '2025-09-09']) {
    const order = `K-${rand.int(20000, 49999)}`;
    mail('kuri', d, clock(18, 21), kuri, `Kuri Pet Supplies: order ${order} confirmed`, `Kia ora Hine,\n\nThank you for your order ${order}: joint supplement chews, tub of 120, $46.50.\n\nWe will email again when it is at the counter.\n\nKuri Pet Supplies`, { thread: `thr-kuri-${order}` });
    mail('kuri', addDays(d, rand.int(2, 4)), clock(9, 15), kuri, `Kuri Pet Supplies: order ${order} is ready to collect`, `Kia ora Hine,\n\nOrder ${order} is at the counter under Parata. We are open till 5:30 on weekdays and till 2 on Saturdays.\n\nKuri Pet Supplies`, { thread: `thr-kuri-${order}` });
  }
  for (const d of ['2025-09-05', '2025-10-03', '2025-10-31', '2025-11-28', '2025-12-23', '2026-01-23', '2026-02-20', '2026-03-20']) {
    mail('kuri-bag', d, clock(9, 11), kuri, "Kuri Pet Supplies: Tama's bag is in", `Kia ora Hine,\n\nThis month's 7 kg bag of the renal diet is at the counter under Parata: $112.00.${d === '2025-12-23' ? ' We close at noon on Christmas Eve and open again on 5 January.' : ''}\n\nKuri Pet Supplies`);
  }

  // ---------------------------------------------------------------- the roster, her team leader and the service
  const roster = 'roster@lakesdn.example';
  const listDays = (list) => (list.length ? list.map((e) => shortDate(e.date)).join(', ') : 'none');
  for (const m of monthsBetween('2025-02', '2026-04')) {
    const published = `${m.slice(5) === '01' ? `${+m.slice(0, 4) - 1}-12` : `${m.slice(0, 5)}${pad(+m.slice(5) - 1)}`}-${pad(rand.int(18, 21))}`;
    // The roster lists the late shifts as they stood on the day it was published; later changes come from Mere.
    const lates = of('late-shift').filter((e) => e.date.slice(0, 7) === m && !e.added && !(m === '2026-02' && e.date >= '2026-02-24'));
    const duty = of('weekend-duty').filter((e) => e.date.slice(0, 7) === m);
    mail('roster', published, clock(15, 17), roster, `Roster for ${monthName(`${m}-01`)} ${m.slice(0, 4)}`,
      `Kia ora Hine,\n\nThe roster for ${monthName(`${m}-01`)} is published.\n\nYour late shifts (14:30 to 23:00): ${listDays(lates)}\nYour weekend duty (08:00 to 16:30): ${listDays(duty)}\nAll your other weekdays are earlies, 07:00 to 15:30.\n\nSwaps go on Aroha's list. Changes after today come from Mere.\n\nLakes District Nursing Service`);
  }
  mail('roster', '2026-02-18', '15:10', roster, 'Revised roster for the rest of February 2026', 'Kia ora Hine,\n\nThe evening service is one nurse short until after Easter, so the roster for the rest of February has changed.\n\nYour late shifts (14:30 to 23:00): Thu 19 Feb, Tue 24 Feb, Fri 27 Feb\n\nThe March roster follows this week.\n\nLakes District Nursing Service');
  const TRAINING = {
    '2025-03-06': 'Wound care update, 9 to 4 at the base. Lunch is provided. Bring your competency booklet.',
    '2025-07-24': 'Syringe driver refresher, 1 to 3:30 at the base. The new pumps will be there to practise on.',
    '2025-11-06': 'CPR refresher, 1 to 3 at the base. Wear something you can kneel in.',
    '2026-02-12': 'Palliative care update, 9 to 4 at the base. Hine has ten minutes on the lakes run after lunch.',
  };
  for (const e of of('training')) mail('mere', addDays(e.date, -rand.int(8, 12)), clock(9, 16), P.mere.email, `${e.title}, ${longDate(e.date)}`, `Kia ora koutou,\n\n${TRAINING[e.date]}\n\nYour visits that day are covered by the other team.\n\nMere`);
  const AGENDA = ['the winter roster and who is on call', 'mileage, the pool cars and the new fuel cards', 'the tablets for visit notes', 'summer leave and the Christmas roster', 'the evening service until Easter'];
  of('team-hui').forEach((e, i) => mail('mere', addDays(e.date, -3), clock(9, 16), P.mere.email, `Team planning hui, ${longDate(e.date)}`, `Kia ora koutou,\n\nWe meet on ${longDate(e.date)} at 1 pm in the training room. On the agenda: ${AGENDA[i % AGENDA.length]}. Send me anything else by the day before.\n\nMere`));
  const people = 'people@lakesdn.example';
  mail('people', '2025-05-20', '14:30', people, 'Leave approved: 7 to 18 July 2025', 'Kia ora Hinemoa,\n\nYour annual leave from Monday 7 July to Friday 18 July 2025 is approved. Your balance after it is 11.5 days.\n\nPeople and payroll, Lakes District Nursing Service');
  mail('people', '2025-11-24', '11:15', people, 'Leave approved: 22 December 2025 to 9 January 2026', 'Kia ora Hinemoa,\n\nYour annual leave from Monday 22 December 2025 to Friday 9 January 2026 is approved. Your balance after it is 4 days.\n\nPeople and payroll, Lakes District Nursing Service');
  for (const [d, km] of [['2025-03-31', 1420], ['2025-06-30', 1310], ['2025-09-30', 1185], ['2025-12-19', 1260], ['2026-03-31', 1395]]) {
    mail('people', d, clock(10, 15), people, 'Mileage claim paid', `Kia ora Hinemoa,\n\nYour mileage claim for the quarter is paid with this fortnight's pay: ${km} km at $1.04, ${money(km * 1.04)}.\n\nPeople and payroll, Lakes District Nursing Service`);
  }

  // ---------------------------------------------------------------- the nurses' union
  const union = 'office@lakesnursesunion.example';
  const UNION = [
    ['2025-03-12', 'Pay talks: where we are', 'Bargaining for the district nursing agreement opened this week. The employer has our claim. Nothing to vote on yet.'],
    ['2025-06-11', 'Pay talks: first offer', 'The first offer is in and the bargaining team does not recommend it. Detail is on the members page. Workplace meetings follow next term.'],
    ['2025-09-01', 'Pay talks: members meeting, Wednesday 10 September', 'Rotorua members meet on Wednesday 10 September at 5:30 pm at Community House, Haupapa Street. Bring your questions and a colleague.'],
    ['2025-10-22', 'Pay talks: second offer', 'A second offer came in on Monday. The team is going through the on-call clauses line by line before saying anything about it.'],
    ['2025-12-03', 'Pay talks: ballot opens', 'The ballot on the second offer is open until 17 December. Your voting link was sent separately. The team recommends a yes.'],
    ['2026-03-04', 'New agreement: what changes in April', 'The agreement is signed. The new on-call allowance and mileage rate start with the first pay period of April.'],
  ];
  for (const [d, subject, text] of UNION) mail('union', d, clock(9, 16), union, `Lakes Nurses' Union: ${subject}`, `Kia ora members,\n\n${text}\n\nIn unity,\nThe Lakes branch office`);

  // ---------------------------------------------------------------- council, power, library
  mail('council', '2025-06-16', '09:00', 'dogs@lakesdistrict.example', 'Dog registration 2025/26 is due by 31 July', 'Kia ora Hinemoa,\n\nRegistration for Tama (huntaway cross, tag 20417) for the year to 30 June 2026 is due by 31 July 2025. The fee for a neutered dog is $98.00, or $147.00 after the due date.\n\nAnimal control, Lakes District Council');
  mail('council', '2025-07-08', '13:20', 'dogs@lakesdistrict.example', 'Receipt: dog registration 2025/26', 'Kia ora Hinemoa,\n\nWe have your payment of $98.00 for Tama, tag 20417. The new tag is in the post.\n\nAnimal control, Lakes District Council');
  for (const [d, n] of [['2025-02-10', 3], ['2025-05-12', 4], ['2025-08-11', 1], ['2025-11-10', 2], ['2026-02-09', 3]]) {
    mail('rates', d, '08:15', 'rates@lakesdistrict.example', `Rates instalment ${n} is due`, `Kia ora Hinemoa,\n\nInstalment ${n} of your rates, ${money(n === 1 || d > '2025-08' ? 842.6 : 801.15)}, is due on the 20th of this month. If you pay by direct debit you do not need to do anything.\n\nLakes District Council`);
  }
  for (const m of monthsBetween('2025-01', '2026-04')) {
    const month = +m.slice(5);
    const winter = [5, 6, 7, 8, 9].includes(month);
    const amount = (winter ? 205 : 118) + rand.int(0, 38) + rand.int(0, 99) / 100;
    mail('power', `${m}-${pad(rand.int(7, 10))}`, '07:40', 'care@geyserpower.example', `Geyser Power: your bill for ${monthName(addDays(`${m}-01`, -3))}`, `Kia ora Hinemoa,\n\nYour power bill for ${monthName(addDays(`${m}-01`, -3))} is ${money(amount)}. It will be taken by direct debit on the 20th.\n\nGeyser Power`);
  }
  const BOOKS = ['The Eel Weir', 'A Garden in the Pumice', 'Night Shift at the Cottage Hospital', 'Harakeke: A Weaver\'s Year', 'The Long Road to Hamurana', 'Old Dogs and Their People', 'Steam and Stone', 'The Lake Remembers'];
  ['2025-02-03', '2025-04-01', '2025-05-27', '2025-07-29', '2025-09-23', '2025-11-18', '2026-01-20', '2026-03-17'].forEach((d, i) => {
    mail('library', d, clock(9, 16), 'library@lakesdistrict.example', 'Your reserve is ready to collect', `Kia ora Hinemoa,\n\n"${BOOKS[i]}" is waiting for you at the central library. We hold it until ${dayMonth(addDays(d, 7))}.\n\nLakes District Library`);
  });

  // ---------------------------------------------------------------- the raranga group
  const TERMS = [['2025-02-03', 'one'], ['2025-04-28', 'two'], ['2025-07-21', 'three'], ['2025-10-13', 'four'], ['2026-02-02', 'one']];
  for (const [d, term] of TERMS) {
    mail('raranga', d, clock(18, 20), P.pania.email, `Raranga group: term ${term}`, `Kia ora koutou,\n\nTerm ${term}: we meet on the first Saturday of each month, 10 to 12:30 at Harakeke Hall. Hall fees are $10 for the term, to me in cash. Bring your own strips, a towel and something for the table.\n\nMā te wā,\nPania`);
  }
  mail('raranga', '2025-10-20', '19:10', P.pania.email, 'Raranga group: exhibition in November', 'Kia ora koutou,\n\nThe hall has given us the front room for an exhibition. It opens on Friday 21 November at 6 pm and runs for a week. One piece each, finished, with your name on a card. Bring them to the November group.\n\nMā te wā,\nPania');
  mail('raranga', '2025-11-30', '17:45', P.pania.email, 'Raranga group: thank you', 'Kia ora koutou,\n\nMore than two hundred people came through the exhibition. Your pieces can be collected at the December group. Thank you to everyone who sat the room.\n\nMā te wā,\nPania');

  // ---------------------------------------------------------------- family
  mail('marama', '2025-03-12', '20:15', P.marama.email, "Mum's kete pattern", "Hine,\n\nI have written down the pattern on Mum's fine kete as best I can count it. Four up, two across, then the turn. Tell me if that sounds right to your hands.\n\nMarama");
  mail('marama', '2025-03-13', '19:30', P.marama.email, "Re: Mum's kete pattern", "It is four up and three across. She changed it at the corner so that it would sit flat. I will show you when you are here on the 29th.\n\nHine", { sent: true, thread: 'thr-marama-001' });
  mail('marama', '2025-06-25', '18:40', P.marama.email, "Mum's rēwena", "Hine,\n\nThe bug is two days old and smells right. Remind me: is it one cup of flour or two when I feed it?\n\nMarama");
  mail('marama', '2025-06-25', '20:05', P.marama.email, "Re: Mum's rēwena", 'One cup, and a spoon of sugar, and the potato water warm, not hot. Leave it by the hot water cupboard.\n\nHine', { sent: true, thread: 'thr-marama-003' });
  mail('marama', '2025-09-16', '10:20', P.marama.email, 'My sixtieth: Saturday 11 October', "Whānau,\n\nI am sixty and I am not hiding from it. Saturday 11 October, from half past twelve, at mine in Tauranga. Bring a plate and a chair if you have one. Hine is doing the speech.\n\nMarama");
  mail('marama', '2025-10-14', '21:00', P.marama.email, 'Photos from Saturday', "Hine,\n\nThe photos are in the shared album. The one of you and Wiremu by the lemon tree is going on my wall. Thank you for the kete. I have not put it down.\n\nMarama");
  mail('marama', '2025-12-08', '19:35', P.marama.email, 'Christmas: who brings what', "Hine,\n\nHam: me. Trifle: you. Wiremu says he is doing the rest, so I am bringing a second ham.\n\nMarama");
  mail('marama', '2026-03-15', '16:10', P.marama.email, 'The coast in July?', "Hine,\n\nThe bach at the coast is free the second week of July. Four nights. Can you get the leave?\n\nMarama");
  mail('marama', '2026-03-16', '19:50', P.marama.email, 'Re: The coast in July?', 'Not this winter, Marama. I am staying close to home while Tama needs me. Ask me again in the spring.\n\nHine', { sent: true, thread: 'thr-marama-008' });
  mail('wiremu', '2025-05-16', '20:30', P.wiremu.email, 'Ramp for Tama', "Mum,\n\nRough plan for the ramp off the deck: 2.4 m long, 600 wide, carpet on top so he does not slip. I have the timber from a job. Saturday week.\n\nWiremu");
  mail('wiremu', '2025-07-02', '12:15', P.wiremu.email, 'Heat pump service', "Mum,\n\nI have booked a mate to service your heat pump properly on the 9th, about ten. You are on leave so you will be home. No charge, he owes me.\n\nWiremu");
  mail('wiremu', '2025-12-15', '21:10', P.wiremu.email, 'Christmas menu', "Mum,\n\nMenu attached in my head: lamb, the new potatoes from your garden if you can spare them, and Auntie's ham whether I like it or not. Twelve o'clock.\n\nWiremu");

  // ---------------------------------------------------------------- her own appointments and the car
  for (const e of of('dentist')) mail('dental', addDays(e.date, -7), '10:00', 'hello@lakeroaddental.example', `Your appointment on ${longDate(e.date)}`, `Kia ora Hinemoa,\n\nA reminder of your check-up and clean on ${longDate(e.date)} at 4:30 pm. Please give us a day's notice if you cannot come.\n\nLake Road Dental`);
  for (const e of of('gp')) mail('medical', addDays(e.date, -6), '08:45', 'reception@springsmedical.example', `Your appointment on ${longDate(e.date)}`, `Kia ora Hinemoa,\n\nYou are booked with the practice nurse on ${longDate(e.date)} at 4:20 pm for a blood pressure check.\n\nSprings Medical Centre`);
  for (const e of of('wof')) {
    mail('motors', addDays(e.date, -14), '09:20', 'workshop@tengaemotors.example', 'Your warrant of fitness is due', `Kia ora Hinemoa,\n\nThe warrant on your car runs out this month. You are booked in for a WOF and service on ${longDate(e.date)}: drop it off from 7:45 am and we will ring when it is done.\n\nHemi, Te Ngae Motors`);
    mail('motors', e.date, '15:35', 'workshop@tengaemotors.example', 'Invoice: WOF and service', `Kia ora Hinemoa,\n\nWOF passed. Service done, ${e.date < '2025-12' ? 'two wiper blades replaced' : 'front brake pads replaced'}. Total ${money(e.date < '2025-12' ? 289.5 : 412)}, paid by card.\n\nHemi, Te Ngae Motors`);
  }

  list.sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at) || (a.id < b.id ? -1 : 1));
  return list;
}

module.exports = { buildMail, ANA_NOTES };
