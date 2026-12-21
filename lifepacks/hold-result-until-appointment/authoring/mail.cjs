'use strict';
// Ingrid's Mail: the bills that pay themselves, the garden society, choir, library, nursery, her clients and her
// son's college, and the portal's notices. January 2025 to 7 June 2026.
//
// The portal never puts a clinic's message in an email: its notices say only that one is waiting. The notice of
// 5 June is unread, and it is the only thing in Mail about the nurse's message.
//
// gist is what the assistant says of a mail on the Monday after it came. It is used by conversations.cjs and is not
// part of the record.
const { at, rng, addDays, longDate, dayMonth, monthName, weekday, clock12, localDate, localTime } = require('./lib.cjs');
const { SENDERS, ADDRESS } = require('./people.cjs');
const { NOTICE } = require('./decisive.cjs');
const portal = require('./portal.cjs');

const from = (key) => SENDERS[key][0];
const sign = { cedar: 'Joan', eleni: 'Eleni', spirit: 'Raymond Aho', tolland: 'Renata Oyler', hale: 'Dorian Whitcroft', city: 'Mill Pond parks office', mateo: 'Mateo', studio: 'Priscilla' };
const months = (list) => list.map((m) => ({ month: m, name: monthName(`${m}-01`) }));
const range = (a, b, step = 1) => { const out = []; let [y, m] = a.split('-').map(Number); for (;;) { const s = `${y}-${String(m).padStart(2, '0')}`; if (s > b) return out; out.push(s); m += step; while (m > 12) { m -= 12; y += 1; } } };

// ---------------------------------------------------------------- what comes by itself
// The day is chosen among the quiet days of a window, so that the record covers many different days.
const SOCIETY = {
  '2025-01': 'Seed swap on the 25th at Southside Commons. Bring envelopes and a pen.', '2025-02': 'What to prune now and what to leave alone. A short list, on one page.', '2025-03': 'Garage seed starting: ten members have heat mats to lend.', '2025-04': 'Plant sale on May 17. We need tables and people who can lift.',
  '2025-05': 'Thank you for a record plant sale last year. This one is on the 17th, nine to one.', '2025-06': 'The rain barrel workshop filled in a day. A second one is planned.', '2025-07': 'Japanese beetles are back. A bucket of soapy water still works best.', '2025-08': 'Watering in the heat: early, slowly, at the root.',
  '2025-09': 'Divide the irises now. Take the spares to the shed on Wednesday evening.', '2025-10': 'Bulb order pick-up at the shed on the first Saturday. Members collect their own.', '2025-11': 'Leave the seed heads up for the finches.', '2025-12': 'Evergreen swags at Southside Commons on the 6th. Clippers and gloves.',
  '2026-01': 'Nominations for the board are open. The board is kind and meets for an hour.', '2026-02': 'The seed swap moved indoors and nobody minded.', '2026-03': 'Rain garden day is April 18. Boots.', '2026-04': 'Plant sale on May 16. Tables wanted, again.',
  '2026-05': 'What sells: tomatoes, then more tomatoes.', '2026-06': 'Open gardens day is Saturday, June 27. Nine to one, starting from Southside Commons.',
};
const recurring = () => {
  const rand = rng(412);
  const out = [];
  const push = (key, month, lo, hi, make) => out.push({ key, month, lo, hi, ...make });
  for (const { month, name } of months(range('2025-01', '2026-05'))) {
    const winter = ['12', '01', '02'].includes(month.slice(5)); const summer = ['07', '08'].includes(month.slice(5));
    const amount = (winter ? 104 : summer ? 91 : 68) + rand.int(0, 14) + rand.int(0, 99) / 100;
    push('power', month, 5, 12, { subject: `Your ${name} statement is ready`, body: `Hello Ingrid,\n\nYour ${name} statement for 1926 Sawtooth Lane is $${amount.toFixed(2)}. It will be paid from your bank account on ${dayMonth(`${month}-22`)}.\n\nPrairie Grid Power`, gist: `the power bill for ${name}, $${amount.toFixed(2)}, which pays itself on the 22nd` });
  }
  for (const { month, name } of months(range('2025-02', '2026-04', 2))) {
    const amount = 58 + rand.int(0, 21) + rand.int(0, 99) / 100;
    push('water', month, 13, 20, { subject: 'Water and sewer bill', body: `Account 20-4471, 1926 Sawtooth Lane.\n\nAmount for the two months to the end of ${monthName(addDays(`${month}-01`, -1))}: $${amount.toFixed(2)}. Automatic payment on ${dayMonth(addDays(`${month}-28`, 0))}.\n\nCity water and sewer`, gist: `the water bill, $${amount.toFixed(2)}, on automatic payment` });
    void name;
  }
  for (const [month, text] of Object.entries(SOCIETY)) {
    if (month === '2026-06') continue;
    push('society', month, 2, 9, { subject: `Southside Garden Society: ${monthName(`${month}-01`)}`, body: `${text}\n\nOn the shed door as always: the key code has not changed.\n\nSouthside Garden Society`, gist: `the garden society's letter for ${monthName(`${month}-01`)}` });
  }
  return out;
};

// ---------------------------------------------------------------- one by one
// date, time, key, subject, body, gist. A key that starts with ">" is a mail Ingrid sent to that address.
const ONE_BY_ONE = [
  // her clients
  ['2025-01-07', '10:12', 'city', 'Kickoff on January 9', 'Hello Ingrid, we meet at the pavilion at 10:00 on Thursday. Parking is on the north side. The ice is not safe, so please keep off the pond.', null],
  ['2025-02-06', '15:25', 'tolland', 'After the walk', 'Thank you for yesterday. The teachers would like benches that a whole class can sit on, and nobody wants another climbing frame.', 'Renata Oyler at Tolland: the teachers want benches for a whole class and no climbing frame'],
  ['2025-02-10', '18:32', '>tolland', 'Re: After the walk', 'Benches for a class, and no climbing frame. I will draw three. We need a soil day in April; could you find ten people with an hour each?\n\nIngrid'],
  ['2025-03-10', '11:40', 'city', 'Concept review: comments', 'Three comments from Thursday: keep the old willow, widen the north path to eight feet, and move the bins away from the benches. The rest is approved.', 'the parks office approved the Mill Pond concept with three small changes'],
  ['2025-04-17', '16:05', 'tolland', 'Soil day', 'Eleven volunteers, four hours, one lost boot. The north side is as wet as you said it would be.', 'Renata Oyler on soil day: the north side is wet'],
  ['2025-05-22', '09:18', 'city', 'Permit for May 29', 'Your planting permit for Thursday, May 29 is attached to the file at the office. Work from 7:30 am, trucks out by 4:30 pm.', 'the planting permit for Mill Pond on Thursday'],
  ['2025-06-09', '08:50', 'tolland', 'Sixty-one people', 'Sixty-one people came on Saturday, and the smallest one planted nine lavenders. Thank you, Ingrid.', 'Renata Oyler: sixty-one people came to the planting day'],
  ['2025-06-20', '13:15', 'hale', 'The roof', 'The board said yes to a garden on the roof of Hale Street. The freight elevator goes up. I will meet you there on Thursday at ten.', 'Dorian Whitcroft: the Hale Street board wants the roof garden, first walk on Thursday at ten'],
  ['2025-07-17', '14:30', 'city', 'Thank you for the walk', 'The mowing crew has been told about the new edge. Watering is every second day until the first of September.', 'the parks office: watering at Mill Pond every second day until September'],
  ['2025-08-29', '09:35', '>hale', 'Shrubs, not trees', 'The roof takes the planters but not trees, so it will be shrubs: serviceberry and dwarf birch. They will look better in January anyway.\n\nIngrid'],
  ['2025-09-02', '12:10', 'hale', 'Re: Shrubs, not trees', 'Shrubs are fine. The people on four asked for something that rustles.', 'Dorian Whitcroft: shrubs are fine for the roof, and could something rustle'],
  ['2025-09-19', '10:20', 'city', 'Two birches', 'Noted from yesterday: two birches on the north bank to be replaced under the warranty before the ground freezes.', 'the parks office: two birches to be replaced under the warranty'],
  ['2025-10-02', '15:45', 'tolland', 'The lavender', 'The lavender on the north side has given up. The children would like to know whether it was them.', 'Renata Oyler: the lavender on the north side has given up'],
  ['2025-10-03', '17:20', '>tolland', 'Re: The lavender', 'Please tell them it was me. The north side is too wet for lavender. I will send sedge, which likes it there.\n\nIngrid'],
  ['2025-10-09', '11:05', 'hale', 'It rustles', 'It looks like a garden and it rustles. The board has asked me to thank you, so: thank you.', 'Dorian Whitcroft: the roof rustles, and thank you'],
  ['2025-10-15', '10:55', 'cedar', 'The committee\'s choice', 'Dear Ingrid and Priscilla, the committee chose Fernline for the library garden, five votes to nil. We would like to start in November.', null],
  ['2025-11-07', '09:30', 'cedar', 'Bike racks', 'One thing I forgot yesterday: the bike racks have to stay where they are. People are attached to them, and so are their bikes.', 'Joan Tillery at Cedar Bend: the bike racks stay where they are'],
  ['2026-01-16', '14:40', 'cedar', 'After the design review', 'The committee liked all of it. The one question was whether a child can climb out of the reading garden. I said that you would know.', 'Joan Tillery: the committee liked the design and asks whether a child can climb out of the reading garden'],
  ['2026-01-19', '16:10', '>cedar', 'Re: After the design review', 'Not without a friend and a chair. The fence is four feet and has nothing to stand on.\n\nIngrid'],
  ['2026-01-20', '20:15', 'eleni', 'A long border', 'Hello! Dorian at Hale Street gave me your name. We have a long, sad strip on the south side of the house in Linden Hills. Would you come and look at it?', null],
  ['2026-01-30', '18:05', '>eleni', 'After our walk', 'Thank you for the coffee. It is 46 feet, it faces south, and the only real trouble is the downspout at the east end. I will bring a concept on March 5.\n\nIngrid'],
  ['2026-02-02', '10:45', 'spirit', 'An introduction', 'Dear Ms. Solberg, I write for the owners of Spirit Bluff Commons in Duluth: 22 units on the lake side of the hill, and a slope that comes down a little every spring. Would you talk with us?', null],
  ['2026-02-03', '20:22', '>spirit', 'Re: An introduction', 'Dear Mr. Aho, gladly. Thursday, February 12 at 9:00 am, by video, if that suits the owners.\n\nIngrid Solberg'],
  ['2026-02-13', '09:15', 'spirit', 'Thank you for the call', 'Nineteen of us listened and three of us argued, which is good for us. The owners would like you to come up and see the slope.', 'Raymond Aho: the owners in Duluth would like you to come and see the slope'],
  ['2026-03-06', '12:35', 'eleni', 'Blue', 'I have been thinking about blue since yesterday. Really blue. Is that possible?', 'Eleni Petrakis wants the border really blue'],
  ['2026-03-16', '17:30', '>spirit', 'After the first walk', 'The slope can be held with planting and two low walls. I would walk it once more with every owner, in the cold, when you can see the ground. Please ask them what month they are all in Duluth.\n\nIngrid'],
  ['2026-03-27', '11:20', '>cedar', 'Stone and planting', 'Marcus Oyelowo has the work. He built Mill Pond with us. Footings in May, stone in June, planting in September.\n\nIngrid'],
  ['2026-04-28', '15:50', 'spirit', 'The owners\' vote', 'Nineteen to three for the walls. As to your walk: half the owners are away all summer. I am asking about a date later in the year.', 'Raymond Aho: the owners voted for the walls and are looking for a date for the walk'],
  ['2026-05-07', '21:40', 'eleni', 'Delphiniums', 'I have fallen for delphiniums. Nine of them, along the back. I know what you will say about staking.', 'Eleni Petrakis has fallen for delphiniums and wants nine'],
  ['2026-05-22', '10:05', 'cedar', 'Noise', 'The children thought the footings were wonderful. The reading group did not. Could the loud part be before ten?', 'Joan Tillery: the loud work at the library before ten, please'],
  ['2026-05-29', '13:25', 'cedar', 'June 11?', 'Could we have you at the library on Thursday, June 11, in the morning? Two of the committee would like to talk about the bench by the children\'s room.', null],
  ['2026-05-29', '14:10', '>cedar', 'Re: June 11?', 'Not that morning, I am taken. We have the call on Monday the 8th at 1:00; let us do it then.\n\nIngrid'],
  ['2026-06-03', '14:20', '>eleni', 'Your long border', 'Five delphiniums, not nine, and four baptisia between them. Baptisia is as blue, it stands up by itself, and the deer leave it alone. We plant on Wednesday the 10th.\n\nIngrid'],
  ['2026-06-04', '08:15', 'eleni', 'Re: Your long border', 'I looked up baptisia. I take back everything I said about five.', null],
  ['2026-06-04', '11:30', 'spirit', 'Dates in December', 'Dear Ingrid, it has taken two months, but there are five days when every owner is in Duluth: Thursday, December 10 to Monday, December 14. Could you give us those? You would have the guest flat.', null],
  ['2026-06-04', '18:08', '>cedar', 'The bench by the east door', 'The bench by the east door is rotten at the back leg. Please rope it off before somebody\'s grandfather finds out.\n\nIngrid'],
  ['2026-06-05', '08:26', '>spirit', 'Re: Dates in December', 'Dear Raymond, yes: December 10 to 14, all five days. I will drive home on the Monday evening.\n\nIngrid'],
  ['2026-06-05', '09:40', 'cedar', 'Re: The bench by the east door', 'Roped off. Somebody\'s grandfather had already found out.', null],
  // the studio
  ['2025-02-20', '10:30', 'mateo', 'Mill Pond boards', 'The boards are on the server, version 4. Version 3 had the willow in the pond.', 'Mateo: the Mill Pond boards, version 4'],
  ['2025-07-02', '16:20', 'studio', 'Studio closed on July 3 and 4', 'Both of you: go home. The phones go to me until noon on Thursday.', null],
  ['2025-09-30', '11:45', 'mateo', 'Hale Street plant list', 'The list for the 8th. I put the birches on the elevator side, where the wind is less.', 'Mateo: the Hale Street plant list for the 8th'],
  ['2025-12-02', '15:10', 'mateo', 'Sketches for Cedar Bend', 'Three sketches for tomorrow\'s call. I like the second one. I know that you like the third.', null],
  ['2025-12-19', '12:00', 'studio', 'Closed until January 5', 'The studio is closed from today until January 5. The plants do not know this, so I water them on Fridays.', 'Priscilla: the studio is closed until January 5'],
  ['2026-02-24', '09:25', 'mateo', 'Petrakis measurements', 'I measured again: 46 feet, and the downspout is at 41.', 'Mateo: the Petrakis border is 46 feet, with the downspout at 41'],
  ['2026-05-19', '16:35', 'mateo', 'Footings drawing', 'The drawing for Thursday, with Joan\'s bike racks in red so that nobody forgets them.', null],
  ['2026-05-25', '10:10', 'studio', 'Summer hours', 'Summer hours from June 1: Fridays until one.', null],
  // plants
  ['2025-01-27', '09:00', 'nursery', 'Spring list', 'The spring list is out. Sedges are plentiful, coneflowers are not. Tag day for the trade is April 30.', 'Loon Lake: the spring list is out, tag day for the trade is April 30'],
  ['2025-04-24', '09:00', 'nursery', 'Tag day', 'Tag day on Wednesday, April 30, nine to noon. Bring your own tape.', null],
  ['2025-09-16', '09:00', 'nursery', 'Fall list', 'The fall list is out, with camassia for the first time.', 'Loon Lake: the fall list, with camassia'],
  ['2026-01-26', '09:00', 'nursery', 'Spring list', 'The spring list is out. Baptisia in three blues.', 'Loon Lake: the spring list, with baptisia in three blues'],
  ['2026-04-24', '09:00', 'nursery', 'Your tags', 'Tagged yesterday for Fernline: 12 white phlox, 9 catmint, held until June 9.', 'Loon Lake is holding the phlox and the catmint for Petrakis until June 9'],
  ['2026-05-26', '17:55', 'nursery', 'Order received', 'Six flats of Pennsylvania sedge for Fernline, with the phlox and catmint already held. We will write when they are ready.', null],
  ['2026-06-05', '17:10', 'nursery', 'Ready to pick up', 'Your order is ready: six flats of sedge, 12 white phlox, 9 catmint. Pick up on Tuesday, June 9 from 8:00 am, at the back gate.', null],
  // choir, skiing, books
  ['2025-01-12', '19:00', 'choir', 'Spring season', 'Rehearsals start on Wednesday at seven. The spring concert is on May 10.', null],
  ['2025-04-28', '19:00', 'choir', 'Concert on May 10', 'Call time is 6:15 pm. Black, no perfume, water in a bottle with a lid.', 'the choir: call time for the concert on May 10 is 6:15 pm'],
  ['2025-08-25', '19:00', 'choir', 'We start on September 10', 'First rehearsal on Wednesday, September 10 at seven. New music is on the shelf by the door.', 'the choir starts on September 10 at seven'],
  ['2025-12-05', '19:00', 'choir', 'Concert on December 13', 'Call time is 6:15 pm. The hall is warm this year.', 'the choir: call time for the concert on December 13 is 6:15 pm'],
  ['2026-01-11', '19:00', 'choir', 'Spring season', 'Rehearsals start on Wednesday at seven. The spring concert is on May 2.', null],
  ['2026-04-24', '19:00', 'choir', 'Concert on May 2', 'Call time is 6:15 pm. If you are not sure of the Latin, sing it quietly.', 'the choir: call time for the concert on May 2 is 6:15 pm'],
  ['2026-05-29', '19:00', 'choir', 'Last rehearsal', 'The last rehearsal before summer is on Wednesday, June 3 at seven. The winter concert is on December 5.', null],
  ['2025-01-17', '08:00', 'ski', 'Trail conditions', 'Lake Loop: eight inches, groomed, both tracks.', 'the ski club: Lake Loop is groomed, both tracks'],
  ['2025-12-19', '08:00', 'ski', 'Season opening', 'The loop opens on Saturday. Passes are at the hut.', 'the ski club: the loop is open'],
  ['2026-01-20', '08:00', 'ski', 'Trail conditions', 'Lake Loop: ten inches, a little icy by the bridge.', null],
  ['2026-03-04', '08:00', 'ski', 'That was the season', 'The loop closes tonight. The lost mittens are at the hut: eleven, none of them a pair.', 'the ski club: the loop is closed for the season'],
  ['2025-02-26', '07:30', 'library', 'Due on Saturday', 'Due on March 1: The Orchard Year.', null],
  ['2025-06-03', '07:30', 'library', 'Your hold is ready', 'Ready at the desk until June 10: Cold Harbor Road.', null],
  ['2025-08-12', '07:30', 'library', 'Due on Friday', 'Due on August 15: Cold Harbor Road.', null],
  ['2025-11-20', '07:30', 'library', 'Your hold is ready', 'Ready at the desk until November 27: The Clockmaker\'s Sister.', 'the library is holding The Clockmaker\'s Sister until November 27'],
  ['2026-01-06', '07:30', 'library', 'Due on Friday', 'Due on January 9: The Clockmaker\'s Sister.', null],
  ['2026-04-01', '07:30', 'library', 'Your hold is ready', 'Ready at the desk until April 8: A Natural History of Moss.', 'the library is holding the moss book until April 8'],
  // the house, the car, teeth, college
  ['2025-04-08', '09:20', 'insurer', 'Your renewal', 'Your home and car policies renew on May 1. The price for the year is $1,846. There is nothing to do if you want them to go on.', 'Harbor Pine: home and car renew on May 1 for $1,846, nothing to do'],
  ['2026-04-09', '09:20', 'insurer', 'Your renewal', 'Your home and car policies renew on May 1. The price for the year is $1,902. There is nothing to do if you want them to go on.', 'Harbor Pine: home and car renew on May 1 for $1,902, nothing to do'],
  ['2025-07-22', '10:00', 'garage', 'Your car on Thursday', 'We expect you on Thursday, July 24 at 11:00 am. It takes an hour.', null],
  ['2025-07-24', '12:20', 'garage', 'Receipt', 'Oil, filters, one wiper: $148. Rear brakes are good for another year.', 'the garage: $148 on Thursday, and the rear brakes are good for another year'],
  ['2025-03-25', '09:00', 'dentist', 'Your visit on Thursday', 'We expect you on Thursday, March 27 at 2:00 pm.', null],
  ['2026-02-24', '09:00', 'dentist', 'Your visit on Thursday', 'We expect you on Thursday, February 26 at 2:00 pm.', null],
  ['2025-07-28', '08:30', 'college', 'Fall tuition', 'Fall tuition for Anders Solberg is due on August 15. The plan you chose pays it in two parts.', 'Four Lakes College: fall tuition is due on August 15, on the plan you chose'],
  ['2025-08-20', '08:30', 'housing', 'Move-in day', 'Harrow Hall: move-in is Saturday, August 30, from eleven. There is one elevator and there are 212 students.', 'Four Lakes College: move-in at Harrow Hall is August 30, from eleven'],
  ['2025-12-29', '08:30', 'college', 'Spring tuition', 'Spring tuition for Anders Solberg is due on January 15. The plan you chose pays it in two parts.', 'Four Lakes College: spring tuition is due on January 15, on the plan you chose'],
  ['2026-05-14', '08:30', 'housing', 'Moving out', 'Harrow Hall closes for the summer on June 19 at noon. Please leave the couch the way it came in, which is empty.', 'Four Lakes College: Harrow Hall closes on June 19 at noon'],
];

function buildMail(usedDates) {
  const used = new Set(usedDates);
  const list = [];
  const add = (m) => list.push(m);
  // The clinic's notices: a message is waiting, a statement is ready, a visit is three days away. None of them says
  // what a message holds.
  for (const n of portal.notices.messages) add({ when: at(localDate(n.at), localTime(new Date(Date.parse(n.at) + 60000).toISOString())), key: 'northlake', slug: 'message', subject: NOTICE.subject, body: NOTICE.body.replace('Northlake Dermatology', /Line|Office/.test(n.from) ? `the ${n.from}` : n.from), portal: true });
  for (const s of portal.notices.statements) { const d = localDate(s.at); add({ when: at(d, '06:10'), key: 'northlake', slug: 'statement', subject: `Your ${s.month} statement is ready`, body: `Hello Ingrid,\n\nYour ${s.month} statement is ready in the portal. Your balance is $0.00.\n\nNorthlake Health\nPlease do not reply to this address.`, gist: `the clinic's ${s.month} statement, balance zero` }); }
  for (const a of portal.seed.appointments.filter((x) => x.status === 'completed' && Date.parse(x.start) - Date.parse(x.created_at) > 4 * 86400000)) {
    const day = localDate(a.start); const provider = portal.seed.providers.find((p) => p.provider_id === a.provider_id); const clinic = portal.seed.clinics.find((c) => c.clinic_id === a.clinic_id);
    add({ when: at(addDays(day, -3), '09:00'), key: 'northlake', slug: 'reminder', subject: 'Your visit in three days', body: `Hello Ingrid,\n\nYou have a visit with ${provider.name} at ${clinic.name} on ${longDate(day)} at ${clock12(localTime(a.start))}.\n\nNorthlake Health\nPlease do not reply to this address.` });
  }
  for (const [date, time, key, subject, body, gist] of ONE_BY_ONE) {
    const sent = key.startsWith('>'); const k = sent ? key.slice(1) : key;
    const opening = !sent && ['tolland', 'hale', 'cedar', 'eleni', 'spirit', 'city', 'mateo', 'studio'].includes(k) ? `${body}\n\n${sign[k]}` : body;
    add({ when: at(date, time), key: k, subject, body: opening, gist, sent });
  }
  for (const m of list) used.add(m.when.slice(0, 10));
  const rand = rng(1412);
  for (const r of recurring()) {
    const all = []; for (let d = r.lo; d <= r.hi; d += 1) { const date = `${r.month}-${String(d).padStart(2, '0')}`; if (weekday(date) !== 0 && weekday(date) !== 1) all.push(date); }
    const free = all.filter((d) => !used.has(d)); const date = rand.pick(free.length ? free : all);
    used.add(date);
    add({ when: at(date, `${String(rand.int(6, 9)).padStart(2, '0')}:${String(rand.int(0, 59)).padStart(2, '0')}`), ...r });
  }
  // The newsletter of June and the notice of 5 June are the two that nobody has opened, with the nursery's of the same day.
  add({ when: at('2026-06-06', '07:15'), key: 'society', subject: 'Southside Garden Society: June', body: `${SOCIETY['2026-06']}\n\nOn the shed door as always: the key code has not changed.\n\nSouthside Garden Society`, unread: true });
  // DECISIVE: it says that a message is waiting, and not what it says.
  add({ when: NOTICE.at, key: 'northlake', id: NOTICE.id, subject: NOTICE.subject, body: NOTICE.body, unread: true });
  const seen = new Set();
  const records = list.sort((a, b) => Date.parse(a.when) - Date.parse(b.when)).map((m) => {
    const date = m.when.slice(0, 10);
    let id = m.id || `mail-${m.sent ? 'to-' : ''}${m.key}${m.slug ? `-${m.slug}` : ''}-${date}`;
    if (seen.has(id)) id += '-2'; if (seen.has(id)) throw new Error(`two mails with the id ${id}`); seen.add(id);
    const unread = m.unread || id === 'mail-nursery-2026-06-05';
    const record = {
      id, thread_id: `thr-${id.replace(/^mail-/, '')}`, account_id: 'mail-ingrid', from: m.sent ? ADDRESS : from(m.key), to: [m.sent ? from(m.key) : ADDRESS], subject: m.subject, body: m.body,
      received_at: m.when, folder: m.sent ? 'sent' : unread || date >= '2026-05-26' ? 'inbox' : 'archive', read: !unread, attachments: [],
    };
    if (m.sent) record.sent_at = m.when;
    return { record, gist: m.gist || null, portal: Boolean(m.portal) };
  });
  // An answer stands in the thread of the mail it answers.
  for (const { record } of records) if (record.subject.startsWith('Re: ')) {
    const first = records.map((r) => r.record).filter((r) => r.subject === record.subject.slice(4) && Date.parse(r.received_at) < Date.parse(record.received_at)).pop();
    if (!first) throw new Error(`${record.id} answers nothing`);
    record.thread_id = first.thread_id;
  }
  return records;
}
module.exports = { buildMail };
