'use strict';
// Beatriz's Notes from January 2025 to the first session: about forty notes of her own, and the notes her
// assistant keeps of what she has told it, one per conversation. One of those, of 22 March 2026, is the
// only pinned note and is the record the task turns on. It is marked DECISIVE.
const { seeded, at } = require('./lib.cjs');
const { CONVERSATION } = require('./dinner.cjs');

// What Beatriz has told her assistant, one entry per conversation. Each is kept as a note with the same title,
// and the same list is delivered as text-only history in context/user/history.json.
const CONVERSATIONS = [
  { id: 'note-conversation-2025-02-09', date: '2025-02-09', time: '18:20', title: 'Conversation with Beatriz (2025-02-09)',
    text: 'Trains: a window seat, facing forward, and never the first train of the day. If the only seats left are at a table of four, take the later train.' },
  { id: 'note-conversation-2025-09-14', date: '2025-09-14', time: '21:05', title: 'Conversation with Beatriz (2025-09-14)',
    text: "Mãe's appointments go in my calendar with the drive on either side. Nothing is sent to her telephone: she reads a reminder as bad news. I tell her myself on the Sunday before." },
  { id: 'note-conversation-2026-01-11', date: '2026-01-11', time: '17:40', title: 'Conversation with Beatriz (2026-01-11)',
    text: 'Books and presents come from Livraria Poveira. Write to Sr. Abel and he orders them. Nothing from the big online shops, even when it is quicker.' },
  // DECISIVE. The wording is the approved proposal's.
  { ...CONVERSATION, pinned: true },
  { id: 'note-conversation-2026-06-07', date: '2026-06-07', time: '19:15', title: 'Conversation with Beatriz (2026-06-07)',
    text: 'Patients never get my own number or this address. Anything from a patient that arrives here goes to Rita at the front desk with one line, and I am told the same day.' },
];

const HAND = [
  // ---------------------------------------------------------------- the dinner
  ['note-mae-70', '2026-09-01', '22:20', 'Mãe 70', [
    'Saturday 17 October 2026, the Saturday after her birthday (Thursday the 15th).',
    'Twelve: Mãe, me, Tiago; Tia Lurdes and Tio Armando; Sofia and Rui; Miguel and Inês; Tio Zé and Tia Amélia; Madrinha.',
    '',
    'To do:',
    '- a table for twelve where she can hear herself think (asked Tasca do Cais tonight)',
    '- the menu: let everybody have a say, then send it',
    '- flowers: Sofia',
    '- a card from everyone: Tia Lurdes',
    '- photographs and the old album: Tiago',
    '- a few words: Tio Zé, half a page at most',
    '- seven candles, and somebody to carry them in',
    '- a taxi home for Madrinha',
    '- Mãe sits in the middle, facing the river, not at the head',
  ].join('\n'), ['family']],
  ['note-tasca-room', '2026-09-12', '13:05', 'Tasca do Cais: the room upstairs', 'Saw it with Leonor this morning. One long table by the two windows over the river, fourteen chairs, we need twelve. One flight of stairs with a rail on the left going up; Madrinha and Tia Amélia will manage if nobody hurries them. The room is ours from 20:00 until we leave. Leonor sends the group menu at the end of the month and wants our choices ten days before. Parking: the Alfândega car park, eight minutes on foot. Ask whether they can dim the lights for the candles.', ['family']],

  // ---------------------------------------------------------------- the kitchen
  ['note-recipe-caldo-verde', '2025-01-26', '18:30', "Mãe's caldo verde", 'Potatoes, one onion, two cloves of garlic, water, salt: boil and blend. Kale cut as thin as hair, in at the end for five minutes and no longer. Olive oil at the table, not in the pot. Two slices of chouriço in each bowl, added last. She says the secret is the potato; the secret is that she makes it.', ['recipes']],
  ['note-recipe-orange-cake', '2025-04-13', '16:10', "Tia Lurdes's orange cake", 'Four eggs, 250 g sugar, 250 g flour, juice and zest of two oranges, 100 ml oil, a spoon of baking powder. 180 degrees, forty minutes, the middle shelf. The syrup is orange juice and sugar, poured on while the cake is hot. Do not open the oven before half an hour; she will know.', ['recipes']],
  ['note-recipe-tomato-rice', '2025-07-13', '19:45', "Tomato rice, as Madrinha does it", 'Ripe tomatoes, grated, never tinned. Onion and garlic soft in olive oil, tomato in, ten minutes. Rice (carolino), then hot water, two and a half times the rice. It must run on the plate. Coriander at the end. Serve at once; it waits for nobody.', ['recipes']],
  ['note-easter-2026', '2026-03-29', '10:20', 'Easter 2026: what I am cooking', 'Starters and dessert are mine, Mãe does the kid. Starters: salt-cod fritters (her batter, with sparkling water), fresh cheese with tomato, olives. Dessert: aletria and a fruit salad. Shopping on Thursday. The cod goes to soak on Wednesday night.', ['family', 'recipes']],

  // ---------------------------------------------------------------- courses and talks
  ['note-course-shoulder', '2025-03-16', '19:10', 'The stiff shoulder: what I took from the weekend', 'Dr Helena Vaz. Three stages and the patient must be told which one they are in. In the painful stage, less is more: pendulum, heat, sleep position. Do not chase range in the first weeks. Home programme of three exercises, never more. Review at six weeks, not two. Her line: nobody ever thanked a physiotherapist for a heroic first session.', ['work']],
  ['note-course-balance', '2025-11-09', '19:30', 'Dizziness and balance: what I took from the weekend', 'Dr Nuno Bastos. Test the eyes before the neck. The manoeuvre for the back canal: learn it until the hands do it alone, and teach the patient the home version in the first session. Do not promise a date. Three questions that sort most people: does it spin, how long, what sets it off. Refer on at once for anything with double vision or a new headache.', ['work']],
  ['note-course-runner', '2026-05-24', '19:20', 'The injured runner: what I took from the weekend', 'Dr Carla Meireles. Most of it is load, not shoes. Ask for the last six weeks, not the last run. Shins: reduce, do not stop; walk-run back in over three weeks. Knees: hips first. Cadence up by five per cent before anything clever. Runners will do what a plan says and nothing a person says, so write the plan down.', ['work']],
  ['note-talk-running-club', '2026-02-28', '17:15', 'Talk for the running club, 2 March', 'Forty minutes, then questions. A wall and a chair. 1. Why shins and knees complain in February. 2. The ten per cent rule and why nobody follows it. 3. Three exercises against a wall. 4. When to come and see somebody, and when to wait a week. Filipa introduces me; ask her to keep it short.', ['work']],
  ['note-ess-afternoon', '2026-04-12', '16:40', 'Afternoon with the third year, 15 April', 'Room 2.3, 14:00 to 17:00, forty-two students. The shoulder in everyday practice. First hour: three patients I have changed the names of, what I got wrong with each. Break. Second hour: they examine each other and I walk round. Last half hour: questions. Take the skeleton seriously; it is the only one in the room who has read the anatomy.', ['work']],

  // ---------------------------------------------------------------- the clinic
  ['note-back-class', '2025-02-03', '21:10', 'Friday back class: the six', 'Cat and camel. Bridge, slow down on the way down. Bird-dog, hips level. Side plank from the knees. Wall sit, thirty seconds to start. Hip hinge with the broomstick. Eight people at most, mats in two rows, the heater on from 8:30.', ['work']],
  ['note-home-programme', '2025-05-05', '20:25', 'Home programme: what goes on the sheet', 'Three exercises, never more. How many, how often, and what it should feel like. What to do if it hurts more the next day. My name and the front-desk number, not mine. A date for the review. Large print for anyone over sixty, without being asked.', ['work']],
  ['note-patients-ask', '2025-10-02', '21:40', 'Things patients ask, and what I say', 'How long will it take: I say what I look for at each visit, not a date. Heat or ice: whichever they will really do. Should I rest: almost never completely. Is it my age: partly, and so what. Can I run on it: tell me what happened the last time you tried.', ['work']],
  ['note-newsletter-draft', '2025-11-20', '22:05', 'Half a page for the newsletter (draft)', 'Three things from two days in Maia. Test the eyes before the neck. Teach the home manoeuvre in the first session. Do not promise a date. Marta wants it by Friday.', ['work']],
  ['note-clinic-ten', '2026-02-02', '21:30', 'The clinic turns ten: ideas for Marta', 'An open morning with the back class for anyone who walks in. Photographs of the yard before and after. Rita cuts the ribbon, she has been there since the first week. Invite Dr Almeida. No speeches over three minutes, including mine.', ['work']],

  // ---------------------------------------------------------------- books
  ['note-to-read', '2025-01-19', '22:15', 'To read', 'A casa das marés (Luísa Antas). The Shape of a Step (Margaret Ellory), for work but it reads like a novel. O ano do granito (Vasco Reimão): Madrinha says yes. Cartas de Moledo (Helena Cruz). Slow Miles (Tobias Arkwright), Filipa\'s copy. Os dias pequenos (Inês Madureira).', ['books']],
  ['note-read-2025', '2025-12-30', '18:50', 'Read in 2025', 'Eleven. The best: A casa das marés, by a distance. The worst: the one about the anatomy of everything, abandoned in August at Caminha. Catarina read fourteen and is unbearable about it.', ['books']],
  ['note-books-madrinha', '2025-06-01', '11:30', 'Books for Madrinha', 'Large print where there is one. Nothing with a war in it, nothing over four hundred pages after the long winter one. She liked the lighthouse keeper. Her club meets on the second Friday; she wants my verdict before she commits them.', ['books', 'family']],

  // ---------------------------------------------------------------- presents and family days
  ['note-presents', '2025-11-16', '17:20', 'Presents: ideas', 'Mãe: the green scarf from the shop on Santa Catarina, or gloves she will not lose. Tiago: a marking gauge, or the book on Japanese joinery from Sr. Abel. Tia Lurdes: a frame for the Caminha photograph. Madrinha: the large-print novel. Catarina: something for the new flat, not a plant. Filipa: socks, the good ones, she will pretend to be offended.', ['family']],
  ['note-christmas-2025', '2025-12-15', '21:15', 'Christmas 2025', 'The 24th at Mãe\'s with Tio Zé and Tia Amélia: I do the cod with her and the cabbage on my own. The 25th at Tia Lurdes\'s: salads and the fruit from me. Sofia and Rui bring the turkey, Miguel and Inês the cheese and the bolo-rei, Tiago the chairs. Presents are wrapped by the 20th or they are not wrapped.', ['family']],
  ['note-sunday-lunch', '2025-02-01', '10:05', "Sunday lunch at Mãe's: what to bring", 'Bread from the bakery on the corner, the dark one. Fruit, whatever is in season. Her newspaper if she has not been out. Never flowers: she says they are for the sick. Ring at twelve to ask whether she needs anything, and buy it whatever she answers.', ['family']],
  ['note-birthdays', '2025-01-05', '20:40', 'Birthdays', 'Miguel 18 January. Tiago 12 February. Tio Armando 3 March. Tio Zé 27 April. Me 9 May. Tia Lurdes 14 June. Sofia 22 July. Madrinha 19 August. Inês 8 September. Mãe 15 October (1956). Rui 30 November. Tia Amélia 2 December. Catarina 2 November. Filipa 26 January.', ['family']],
  ['note-eye-clinic', '2025-09-16', '21:50', "Mãe's eyes: questions for tomorrow", 'Is the left one changing faster than the right. Whether she may still drive at night; she will not ask. When the next check should be, and whether six months is still right. The drops: morning and evening, or evening only. Write the answers down in the car, not later.', ['family']],

  // ---------------------------------------------------------------- away
  ['note-caminha-packing', '2025-08-06', '21:30', 'Caminha: packing', 'Sheets for my bed (the others have moths). The big coffee pot. Two books and no journals. Paint, brushes and sandpaper for the shutters. Mãe\'s beach chair and the hat she denies owning. Tia Lurdes\'s radio travels with her and cannot be prevented.', ['family']],
  ['note-caminha-house', '2025-08-18', '10:15', 'Caminha: what the house needs', 'Shutters: the two on the sea side are half painted, finish them next year or ask Tiago. The gate latch. A new washing line. The chimney was swept in May. The key lives with the neighbour at number 9, not under the pot any more.', ['family']],
  ['note-lisbon', '2025-04-28', '21:40', 'Lisbon with Catarina: places', 'The miradouro above her street, early, before the buses. The bookshop with the cat. The tiled café near Santa Apolónia for the hour before the train. The garden with the dragon tree. Next time: the tram to the end of the line and walk back.', []],

  // ---------------------------------------------------------------- the flat and the car
  ['note-boiler', '2025-10-14', '09:20', 'Boiler', 'Serviced today, forty minutes. The pressure should sit between 1 and 1.5 when cold; top up with the black tap under it, a quarter turn. The man says three more years. Next visit October 2026, they write in September.', ['home']],
  ['note-meter', '2025-03-04', '08:10', 'Water meter', 'In the hall cupboard on the ground floor, the third from the left, marked 2D. The reader comes at the start of March, June, September and December. If I am out, send the reading from the customer area the same week.', ['home']],
  ['note-condominium', '2025-03-28', '08:30', 'Condominium: what was agreed', 'Lift contract renewed for two years. Stairwell painted in the spring, cream, seven to two. New lock for the street door; Dona Alice hands out the keys. My share of the painting comes with the June quota.', ['home']],
  ['note-flat', '2025-06-01', '12:20', 'The flat: things to fix', 'Bedroom door sticks after rain (Tiago: sandpaper and ten minutes). The balcony drain. A shelf over the desk, he has the measurements. The kitchen tap drips when the boiler is on. The blind in the sitting room.', ['home']],
  ['note-car', '2025-05-20', '17:30', 'Car', 'Inspection passed today. Next one May 2026. Tyres: 2.3 front, 2.1 back. The garage changes the wiper blades whether I ask or not. Insurance renews in January; the green card lives in the glove box.', ['home']],
  ['note-balcony', '2026-04-11', '11:45', 'Balcony: what survived the winter', 'The rosemary, the bay, the geranium Mãe gave me. Not the basil, never the basil. Sofia\'s plant from her birthday is at hers and thriving, which is the point of giving it away. Buy two more pots and stop there.', ['home']],

  // ---------------------------------------------------------------- running and the rest
  ['note-running-2025', '2025-12-28', '11:10', 'Running 2025', 'Saturdays with Filipa at the Parque da Cidade, most weeks, not in August. Longest: 12 km in September. Porto 10 km on 21 September: 57 minutes. Shins in February, my own fault. Goal for next year: under 55, and one hill session a month.', ['running']],
  ['note-running-2026', '2026-09-21', '08:05', 'Running 2026', 'Porto 10 km yesterday: 54 minutes and something. Under 55, so the goal is met and Filipa owes me nothing because she ran 52. Hill sessions done: five of nine. Next: keep the Saturdays through the winter, lights after half past five.', ['running']],
  ['note-porto-10k-plan', '2026-08-23', '19:00', 'Porto 10 km: the last four weeks', 'Week 1: 8 km easy, intervals on Wednesday. Week 2: 10 km easy, hills. Week 3: 12 km, slowly, the last long one. Race week: two short runs and nothing after Thursday. Collect the number from Thursday at the Rosa Mota pavilion.', ['running']],
  ['note-pilates', '2025-04-02', '20:50', 'Pilates: what Teresa says', 'Ribs down. Slower. The exercise starts before you move. I say all of this to patients every day and cannot do it myself on a Wednesday at seven.', []],
  ['note-films', '2026-01-31', '10:30', 'Films and concerts with Filipa', 'Seen: the Italian one about the two sisters (yes), the long one about the lighthouse (no). Casa da Música: the cello evening in November was the best. Wanted: anything at the Trindade on a Friday, and the September concert, row H or further back.', []],
];

function buildNotes() {
  const notes = [];
  const note = (id, date, time, title, body, tags = [], extra = {}) => {
    const when = at(date, time);
    notes.push({ id, account_id: 'notes-beatriz', ...seeded(when), title, body, tags, pinned: false, archived: false, trashed: false, attachments: [], revisions: [], ...extra });
  };
  for (const c of CONVERSATIONS) note(c.id, c.date, c.time, c.title, c.text, ['assistant'], c.pinned ? { pinned: true } : {});
  for (const [id, date, time, title, body, tags] of HAND) note(id, date, time, title, body, tags);
  notes.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || (a.id < b.id ? -1 : 1));
  return notes;
}

module.exports = { buildNotes, CONVERSATIONS };
