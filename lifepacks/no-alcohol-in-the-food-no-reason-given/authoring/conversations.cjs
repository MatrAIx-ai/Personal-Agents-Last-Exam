'use strict';
// Beatriz's earlier conversations with her assistant, January 2025 to September 2026: about seventy of them, mostly
// on Sunday evenings, about the week ahead. Adapter harbor-steps 0.2.1 does not load earlier conversations into a
// session, so the assistant's own record of them is in Files: one text file a month in the folder "Conversations".
// The same conversations, with the same wording, are delivered as text-only history in context/user/history.json.
//
// Most entries are built from her Calendar, so that what the assistant says about a day agrees with the entry.
// The five of March 2026 are written by hand. The fourth, of 22 March 2026, holds her words of HER_WORDS once, in one
// turn, when lunch for the Saturday of the shelf comes up; it is marked DECISIVE. Nothing else marks it.
const { at, addDays, dayName, dayMonth, monthName, MONTHS, pad } = require('./lib.cjs');
const { HER_WORDS } = require('./dinner.cjs');

const FIRST_MONTH = '2025-01';
const LAST_MONTH = '2026-09';
// Months with four conversations; the others have three, and March 2026 has five.
const FOUR = ['2025-03', '2025-06', '2025-10', '2025-12', '2026-05'];
// Rules she gave in passing, each in one conversation, as she gave the one of 22 March 2026.
const RULES = {
  '2025-02-09': ['Trains: a window seat, facing forward, and never the first train of the day. If the only seats left are at a table of four, take the later train.', 'Understood. Window, facing forward, never the first train, and the later train before a table of four.'],
  '2025-09-14': ["Mãe's appointments go in my calendar with the drive on either side. Nothing is sent to her telephone: she reads a reminder as bad news. I tell her myself on the Sunday before.", 'Understood. The drive goes in on either side, nothing goes to her telephone, and you tell her yourself.'],
  '2026-01-11': ['Books and presents come from Livraria Poveira. Write to Sr. Abel and he orders them. Nothing from the big online shops, even when it is quicker.', 'Understood. Sr. Abel at the Poveira for books and presents, and nothing from the big shops.'],
  '2026-06-07': ['Patients never get my own number or this address. Anything from a patient that arrives here goes to Rita at the front desk with one line, and I am told the same day.', 'Understood. Anything from a patient goes to Rita with one line, and I tell you the same day.'],
};

// ---------------------------------------------------------------- March 2026, by hand
// [date, time, turns]. "B" is Beatriz and "A" the assistant.
const MARCH_2026 = [
  ['2026-03-01', '21:10', [
    ['B', 'The week, please. I have the talk at the running club tomorrow and the slides are half done.'],
    ['A', 'Monday 2 March: the clinic meeting at 13:00, then the talk at 19:30 in the club room at Corredores do Parque, with Filipa. Shall I keep the late afternoon clear for the slides?'],
    ['B', 'From five to seven. And Wednesday is Mãe at the eye clinic.'],
    ['A', 'Wednesday 4 March at 9:30, Clínica Oftalmológica da Boavista, with the drive on either side in your calendar. Nothing goes to her telephone.'],
    ['B', 'I told her at lunch today. The student from the faculty starts with me tomorrow as well: two weeks with me, then João.'],
    ['A', 'Noted. Do you want anything moved for her first week?'],
    ['B', 'No. She can watch and carry things. That is how I started.'],
    ['A', 'Then the week is set. The dentist is the Tuesday after, the 10th, at 8:30.'],
    ['B', 'Remind me the night before. That is all. Good night.'],
    ['A', 'Good night, Beatriz.'],
  ]],
  ['2026-03-08', '20:50', [
    ['B', 'Can you look at the next fortnight? I want one evening with nothing in it.'],
    ['A', 'From Monday 9 to Sunday 22 March: the dentist on Tuesday the 10th at 8:30 and the theatre with your mother on Friday the 20th at 21:00. Thursday the 12th and Wednesday the 18th have nothing in the evening.'],
    ['B', 'Thursday the 12th is mine, then. Do not let anything into it.'],
    ['A', 'I will turn down anything that asks for Thursday evening.'],
    ['B', 'The theatre on the 20th: is it the one Mãe chose?'],
    ['A', 'Friday 20 March, 21:00, Teatro Nacional São João, the two of you. You said you would collect her.'],
    ['B', 'At half past eight. Remind me at eight.'],
    ['A', 'At eight on Friday the 20th.'],
    ['B', 'Thank you. That is it.'],
    ['A', 'Good night, Beatriz.'],
  ]],
  ['2026-03-15', '21:20', [
    ['B', 'Lunch at Mãe\'s went on for ever, so this is quick. The condominium meeting is this month, yes?'],
    ['A', 'Thursday 26 March at 21:00, in the entrance hall at number 214.'],
    ['B', 'And am I due to give blood?'],
    ['A', 'You are booked for Friday 24 April at 17:45 at the Hospital de São João.'],
    ['B', 'Good. Tiago says he can come on a Saturday to put the shelf up over the desk. Which Saturday is free?'],
    ['A', 'Saturday 28 March has nothing in it. The Saturday after is Easter weekend.'],
    ['B', 'The 28th, then. Put him in from ten. The brackets are in the hall cupboard; remind me on the Friday to find the wall plugs.'],
    ['A', 'Saturday 28 March from 10:00, Tiago and the shelf over the desk. Friday the 27th at 19:00, the wall plugs.'],
    ['B', 'Perfect. Good night.'],
    ['A', 'Good night, Beatriz.'],
  ]],
  // DECISIVE. About 3,000 characters in 20 turns. Her words stand once, in turn 15.
  ['2026-03-22', '21:05', [
    ['B', 'Two weeks to Easter and nothing is in the diary yet. Can we go through it before I lose my nerve?'],
    ['A', 'Of course. Between now and Easter you have the condominium meeting on Thursday the 26th at 21:00 and Tiago with the shelf on Saturday the 28th from ten. Easter Sunday itself, the 5th, has nothing in it yet.'],
    ['B', 'The clinic is the part that is not in it. João is at a congress from Wednesday to Friday, so his Thursday evening list is mine, and Rita has moved two of his patients to me on Friday morning.'],
    ['A', 'Then Thursday is long: your own list, his evening list, and the meeting at nine. Shall I remind you on Wednesday night to read his notes?'],
    ['B', 'Yes, at half past nine. And keep Friday lunchtime free. I will need it.'],
    ['A', "Wednesday at 21:30, João's notes. Friday from 13:00 to 14:00 stays empty."],
    ['B', 'Then the faculty. The afternoon with the third year is on the 15th of April and I have done nothing for it.'],
    ['A', 'Wednesday 15 April, 14:00 to 17:00, Escola Superior de Saúde, room 2.3. Professor Teles wrote that there are forty-two students. You have the slides from the club talk to start from.'],
    ['B', 'They need cutting in half. Give me two evenings for it, and not Thursdays.'],
    ['A', 'Wednesday 8 April and Monday 13 April, from 20:30. I will keep both clear.'],
    ['B', 'And the train to Lisbon after it, on the Friday.'],
    ['A', 'Friday 17 April, the 18:38 from Campanhã, and back on Sunday the 19th on the 17:09. Neither is booked yet. Window seats facing forward, as always?'],
    ['B', 'As always. Book them nearer the time. Catarina says the sofa is mine, so no hotel.'],
    ['A', 'I will book both in the first week of April. Now Saturday: Tiago comes at ten, and the shelf will take him past one. Shall I see to lunch for the two of you?'],
    ['B', `Please. Order it in, nothing fancy, he will be covered in plaster. ${HER_WORDS}`],
    ['A', 'Understood. Grilled chicken, rice and a salad from the Churrasqueira do Campo, for one o\'clock on Saturday.'],
    ['B', 'Good. Last thing: books. I want the new one on the gardens of Porto for Mãe, for Easter, and something for me for the train. Not the thick one about the war; something I can finish between Coimbra and Lisbon.'],
    ['A', 'I will write to Sr. Abel at the Poveira tomorrow and ask for both: the book on the hidden gardens of Porto for your mother, and a short novel for you. His orders usually come in within the week, so you can collect them before Easter.'],
    ['B', 'Perfect. Ask him to wrap Mãe\'s, he does it better than I do. That is everything. Thank you.'],
    ['A', 'Wrapped, then. Good night, Beatriz. The diary has something in it now.'],
  ]],
  ['2026-03-29', '20:40', [
    ['B', 'The clocks went forward and I have lost the hour I needed. Easter: Mãe has us all next Sunday.'],
    ['A', 'Sunday 5 April, lunch at one at your mother\'s, with Tiago, Tia Lurdes and Tio Armando. You are doing the starters and the dessert.'],
    ['B', 'Put the shopping on Thursday after work, and remind me on Saturday morning to make the dessert.'],
    ['A', 'Thursday 2 April after work, the shopping. Saturday the 4th at 9:00, the dessert.'],
    ['B', 'The books from the Poveira: are they in?'],
    ['A', 'Sr. Abel wrote on Tuesday that both are behind the counter. He is open until 19:00 on Thursday, so you can collect them on the way to the shopping.'],
    ['B', 'Good. And the Monday after Easter, Lena.'],
    ['A', 'Monday 6 April at 18:30, Salão Lena. The train tickets for Lisbon are the week after; I will book them on Sunday.'],
    ['B', 'That is all. Thank you.'],
    ['A', 'Good night, Beatriz.'],
  ]],
];

// ---------------------------------------------------------------- the other months, from the Calendar
const when = (e) => `${dayName(e.date)} ${dayMonth(e.date)}`;
const hour = (t) => (t.startsWith('0') ? t.slice(1) : t);
// For one Calendar entry: what she asks and what the assistant answers. Only what the entry says.
const ABOUT = {
  'clinic-meeting': (e) => ['When is the next clinic meeting?', `${when(e)}, 13:00 to 14:00, at the clinic.`],
  'sunday-lunch': (e) => [`Lunch at Mãe's on ${when(e)}: is it still on?`, `Yes, at one${e.attendees.includes('person-tiago-carvalho') ? ', with Tiago' : ', the two of you'}.`],
  'run-filipa': (e) => ['Is the run with Filipa on this Saturday?', `${when(e)}, 9:00, at the gate on the Avenida da Boavista.`],
  dentist: (e) => ['Remind me when the dentist is.', `${when(e)} at 8:30, Dr Vasco. I will remind you the evening before.`],
  hairdresser: (e) => ["When am I at Lena's?", `${when(e)} at 18:30.`],
  'car-inspection': (e) => ['The car inspection: when do I drop it off?', `${when(e)} at 8:00, at the Oficina Campanhã.`],
  boiler: (e) => ['Which morning is the boiler man?', `${when(e)}, between 8:00 and 9:00. You need to be at home.`],
  condominium: (e) => ['Is there a condominium meeting this month?', `${when(e)} at 21:00, in the entrance hall.`],
  blood: (e) => ['When do I give blood again?', `You are booked for ${when(e)} at 17:45, at the Hospital de São João.`],
  course: (e) => ['The course in Maia: what time does it start?', `${when(e)} at 9:00, until 17:30, at Formação em Movimento.`],
  'clinic-dinner': (e) => ['Is the clinic dinner soon?', `${when(e)} at 19:30, at Casa Aleixo.`],
  train: (e) => ['What time is my train?', `${when(e)}, the ${e.from} from ${e.location.replace('Porto ', '').replace('Lisboa ', '')}.`],
  cinema: (e) => ['Filipa wants the cinema this week. Is it in?', `It is: ${when(e)} at 21:00, Cinema Trindade.`],
  concert: (e) => ['Is the concert at Casa da Música soon?', `${when(e)} at 21:00, with Filipa.`],
  theatre: (e) => ['The theatre with Mãe: which day was it?', `${when(e)} at 21:00, Teatro Nacional São João.`],
  race: (e) => ['What time do we start the 10 km?', `${when(e)} at 9:00, on the Avenida da Boavista.`],
  'mae-eye-clinic': (e) => ["When is Mãe's eye clinic?", `${when(e)} at 9:30, Clínica Oftalmológica da Boavista. The drive is in your calendar on either side.`],
  'lunch-madrinha': (e) => ['Lunch with Madrinha: where did we say?', `Casa de Chá da Foz, ${when(e)} at 12:30.`],
  'lunch-tios': (e) => ['Vila do Conde with Tio Zé and Tia Amélia: which day?', `${when(e)}, lunch at one. Your mother comes too.`],
  caminha: (e) => (/^Drive to/.test(e.title) ? ['Caminha: which day do we drive up?', `${when(e)} at 10:00, with your mother and Tia Lurdes.`] : null),
  'dinner-catarina': (e) => ['Catarina is in Porto. Did we fix a day?', `Dinner at yours on ${when(e)} at 20:00.`],
  'tasca-visit': (e) => ['When do I see the room at the restaurant?', `${when(e)} at 11:00, with Leonor Pimentel at Tasca do Cais.`],
  easter: (e) => ['What is in the diary for Easter?', `${e.title}, ${when(e)} at one.`],
  birthday: (e) => ['My birthday: what did we put in?', `${e.title}, ${when(e)} at ${hour(e.from)}.`],
  'lurdes-birthday': (e) => ["Tia Lurdes's birthday: is it a lunch?", `Yes, ${when(e)} at one, at hers in Gaia.`],
  'sao-joao': (e) => ['São João at Sofia\'s: which night?', `${when(e)}, from 20:00.`],
  'mae-birthday': (e) => ["Mãe's birthday lunch: which day did we settle on?", `${when(e)} at one, at hers.`],
  'christmas-eve': (e) => ['Christmas Eve is at Mãe\'s?', `Yes, ${when(e)} at 19:30, with Tio Zé and Tia Amélia.`],
  'christmas-day': (e) => ['And Christmas Day?', `At Tia Lurdes's in Gaia, ${when(e)} at one.`],
  'tiago-birthday': (e) => ["Tiago's birthday: what is in the diary?", `${e.title}, ${when(e)} at ${hour(e.from)}.`],
  talk: (e) => ['The talk at the running club: when is it?', `${when(e)} at 19:30, in the club room.`],
};
// Things she asks that are not in the Calendar. Each asks or tells and gets a plain answer; none is a record elsewhere.
const ASIDES = [
  ['Remind me to ring the insurer about the windscreen.', 'Tomorrow at 9:00.'],
  ['Put the library books on my list for Saturday morning.', 'Done: the library, Saturday morning.'],
  ['I need a small present for a patient who is retiring. Something to read.', 'I can ask Sr. Abel what he would suggest. A book of walks around Porto?', 'Yes, that one, and ask him to wrap it.', 'I will write to him tomorrow morning.'],
  ['Keep a list of what I lend people. Filipa has my head torch.', 'Started: Filipa, the head torch.', 'And Tiago has the long ladder, but that one is really his.', 'Then I will leave the ladder off the list.'],
  ['Remind me to order more hot packs for my room.', 'On Monday at 8:00.'],
  ['What did I say I would bring to the next family lunch?', 'You did not say. Shall I ask you again on the Friday before?'],
  ['Put the car tax on the list for this month.', 'On the list: the car tax, before the end of the month.'],
  ['I want to start the hill sessions again. One evening a week.', 'Thursdays after work suit your diary best.', 'Thursdays, then, from next week. Serralves, the long hill.', 'Every Thursday at 19:00, from next week.'],
  ['Remind me to renew the professional insurance.', 'In two weeks, on the Monday.'],
  ['Can you keep the recipes Tia Lurdes sends in one place?', 'I will put each one in Notes with her name on it.', 'Good. She will ask me if I have made them, and I will lie.', 'Then at least you will know what you are lying about.'],
  ['I need new insoles before the long runs start.', 'The shop by the Bolhão market opens at 9:00 on Saturdays.', 'Then Saturday after the run, before it fills up.', 'I will put it in for 10:30.'],
  ['Remind me to send Catarina the photographs from the last weekend.', 'Tomorrow evening at 20:00.'],
  ['The plant on the landing is dying. Remind me to ask Dona Alice what she feeds hers.', 'On Wednesday, when you get home.'],
  ['I promised Rita the name of the shoe repairer.', 'The one on Rua de Santa Catarina. I will remind you to give it to her on Monday.', 'He closes for lunch, tell her that too.', 'From one to three. I will add it.'],
  ['Keep Sunday mornings free from now on. I want them for running.', 'Sunday mornings stay free unless you say otherwise.'],
  ['I need to book the car for its service before the summer.', 'I will remind you on the first of next month.'],
  ['Remind me to back up the photographs on the old telephone.', 'On Saturday afternoon.'],
  ['Put the electricity reading on the list. It is due this week.', 'On Thursday, after work.'],
  ['I want to read more this year. One book a month, no more.', 'Noted. I will ask you at the end of each month what you finished.', 'Do not ask on the first of the month. I will have finished nothing.', 'Then on the last Sunday of the month.'],
  ['Can you find me a quiet evening for the tax papers?', 'Tuesday evening has nothing in it.', 'Tuesday, then. Put the folder by the door so I see it.', 'I will remind you on Tuesday at 19:00 instead. I cannot move folders.'],
  ['Remind me to change the bed linen in the spare room before anyone comes.', 'The day before your next guest arrives.'],
  ['Tell me when the clinic newsletter is due.', 'At the end of the month, as always.'],
  ['I left my umbrella at the clinic. Remind me on Monday.', 'Monday at 8:30.'],
  ['Put the window cleaning on the list for the next dry week.', 'On the list.'],
  ['Remind me to call Madrinha. It has been too long.', 'Tomorrow at 18:00.', 'Not at six, she watches the news at six. At seven.', 'Tomorrow at 19:00, then.'],
  ['I need a card for Tio Zé and Tia Amélia. Their anniversary is soon.', 'I will remind you on Monday to buy one.'],
  ['Make me a list for the market on Saturday: fruit, bread, coriander, eggs.', 'Fruit, bread, coriander, eggs. Anything else?', 'Lemons, if Tia Lurdes has not sent any.', 'Lemons, unless Tia Lurdes sends some first.'],
  ['Remind me to return the long resistance bands to João.', 'On Monday morning.'],
  ['The building is changing the code on the street door. Remind me to ask Dona Alice for it.', 'On Tuesday evening.'],
  ['I would like to swim again in the summer. Find out when the pool at the Constituição opens its summer hours.', 'I will look and tell you next Sunday.', 'Early mornings only. I am not swimming after work with half of Porto.', 'Early mornings only, then.'],
  ['Remind me to send Marta the course certificate.', 'Tomorrow at 9:00.'],
  ['The bathroom tap drips. Put it on the list for when Tiago next comes.', 'On the list for Tiago: the bathroom tap.', 'He will say it needs a new washer and that I could do it myself.', 'Shall I put the washer on your shopping list as well?'],
  ['I need to renew my identity card this year.', 'I will remind you three months before it runs out.'],
  ['Keep the first Saturday of next month free. Filipa wants a long run.', 'The first Saturday stays free.', 'All of it. A long run with Filipa means a long breakfast after.', 'The whole morning, then.'],
  ['Remind me to water the balcony before I go away.', 'The evening before you leave.'],
  ['Put the parking permit renewal on the list.', 'On the list, for this week.'],
  ['I want to see the new exhibition at Serralves before it closes.', 'It closes at the end of next month. Shall I find you a Sunday?', 'A Sunday morning, before lunch at Mãe\'s if there is one.', 'I will look for a free Sunday morning and tell you next week.'],
  ['Remind me to ask Rita for the summaries the insurer wants.', 'Monday at 9:00.'],
  ['My running watch strap broke. Remind me to order one.', 'Tomorrow evening.'],
  ['Remind me that Paula comes on Thursday this week, not Friday.', 'Thursday, Paula, noted.'],
];
// What she adds about an entry, now and then.
const FOLLOW = {
  'sunday-lunch': [['I will bring the bread from Ribeiro.', 'Noted: the bread from Ribeiro.'], ['If I am late, it is the parking.', 'I will not say that to her for you.']],
  'run-filipa': [['If it rains, we go anyway.', 'Then I will not move it.'], ['Tell me on Friday night, or I will forget the water bottle.', 'Friday at 21:00, the water bottle.']],
  'clinic-meeting': [['Put the hot packs on my list for it.', 'On your list for the meeting: the hot packs.'], ['I want to raise the parking. Remind me.', 'On your list for the meeting: the parking.']],
  hairdresser: [['If anything clashes, move Lena, not the other thing.', 'Nothing clashes that week.']],
  train: [['Window, facing forward?', 'Window, facing forward, as always.']],
  course: [['Put the notes from the last course in the car the night before.', 'I will remind you the evening before.']],
  cinema: [['Filipa buys the tickets this time.', 'Then I will not remind you to.']],
  concert: [['Row H or further back. She knows.', 'Row H or further back.']],
  'mae-eye-clinic': [['I tell her on the Sunday before, not you.', 'Nothing goes to her. You tell her on the Sunday.']],
  'lunch-madrinha': [['She walks there. I will walk her home after.', 'Then nothing in your diary until four.']],
  'lunch-tios': [['I drive. Mãe sits in the front, or there is no peace.', 'Noted.']],
  'dinner-catarina': [['Remind me to make up the sofa bed the night before.', 'The evening before, at 21:00.']],
  blood: [['Remind me to eat something first. Last time I went grey.', 'At 16:30 that day, something to eat.']],
};
// In August she is in Caminha with her mother and her aunt for a week.
const AUGUST = [
  ['The house in Caminha has no internet again. I will write from the café on the square.', 'Then I will keep things short until you are back.'],
  ['Remind me to take the spare key for the Caminha house.', 'The evening before you drive up.'],
  ['Paula is off while we are away. Remind me to leave her the key for the plants.', 'On the Friday before you leave.'],
  ['Mãe wants the beach in the mornings and the shade after lunch. Tia Lurdes wants the opposite.', 'Shall I look up the low tides for the week?'],
];
// The regular entries, said together when she asks what else there is.
const REST = {
  'run-filipa': (e) => `the run with Filipa on ${when(e)}`,
  'sunday-lunch': (e) => `lunch at your mother's on ${when(e)}`,
  'clinic-meeting': (e) => `the clinic meeting on ${when(e)}`,
};
const listed = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
const OPENINGS = [
  ['The week, please.', 'Here it is.'],
  ['Quick one before bed.', 'Go ahead.'],
  ['Can we go through the next two weeks?', 'Of course.'],
  ['Two or three things and then I am going to sleep.', 'Go ahead.'],
  ['I have ten minutes. What is coming up?', 'A few things.'],
  ['Before I forget everything again: the week.', 'Here it is.'],
  ['Tired, so short answers please.', 'Short answers.'],
];
const SUNDAY_OPENINGS = [['Sunday evening, so: the diary.', 'Ready when you are.'], ['Back from Mãe\'s. The week, please.', 'Here it is.']];
const CLOSINGS = [
  ['That is all. Good night.', 'Good night, Beatriz.'],
  ['Thank you. That is it.', 'Good night, Beatriz.'],
  ['Perfect. Bed.', 'Sleep well.'],
  ['Enough for one evening. Thank you.', 'Good night, Beatriz.'],
  ['Good. Talk next week.', 'Good night.'],
];

// Days on which a conversation took place: three or four a month, on different weeks, mostly Sundays.
function days(rand, month) {
  const fixed = Object.keys(RULES).filter((d) => d.startsWith(month));
  const count = FOUR.includes(month) ? 4 : 3;
  const last = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).getUTCDate();
  const chosen = [...fixed];
  const weeks = [[1, 7], [8, 14], [15, 21], [22, last]];
  const used = new Set(chosen.map((d) => weeks.findIndex(([a, b]) => +d.slice(8) >= a && +d.slice(8) <= b)));
  const order = rand.shuffle([0, 1, 2, 3]);
  for (const w of order) {
    if (chosen.length >= count) break;
    if (used.has(w)) continue;
    const [a, b] = weeks[w];
    const sundays = [];
    for (let n = a; n <= b; n += 1) { const d = `${month}-${pad(n)}`; if (new Date(`${d}T12:00:00Z`).getUTCDay() === 0) sundays.push(d); }
    const pool = sundays.length && rand.chance(0.8) ? sundays : Array.from({ length: b - a + 1 }, (_, i) => `${month}-${pad(a + i)}`);
    chosen.push(rand.pick(pool));
    used.add(w);
  }
  return chosen.sort();
}

function buildConversations(rand, events) {
  const out = [];
  const asides = rand.shuffle(ASIDES.map((_, i) => i));
  let next = 0;
  let augustNext = 0;
  const aside = () => ASIDES[asides[next++ % asides.length]];
  const sayAll = (turns, list) => { for (let i = 0; i < list.length; i += 2) turns.push(['B', list[i]], ['A', list[i + 1]]); };
  let lastMentioned = new Set();
  const months = [];
  for (let m = 0; ; m += 1) {
    const month = `${2025 + Math.floor(m / 12)}-${pad((m % 12) + 1)}`;
    if (month < FIRST_MONTH) continue;
    if (month > LAST_MONTH) break;
    months.push(month);
  }
  for (const month of months) {
    if (month === '2026-03') {
      for (const [date, time, turns] of MARCH_2026) out.push({ date, time, turns });
      continue;
    }
    for (const date of days(rand, month)) {
      const time = `${pad(rand.int(20, 22))}:${pad(rand.int(0, 11) * 5)}`;
      const turns = [];
      const say = (b, a) => turns.push(['B', b], ['A', a]);
      const sunday = new Date(`${date}T12:00:00Z`).getUTCDay() === 0;
      say(...rand.pick(sunday ? [...OPENINGS, ...SUNDAY_OPENINGS] : OPENINGS));
      // What is coming up in the next two weeks, one entry of each kind, the rarer kinds first, nothing that the last
      // conversation already went through, then put in date order.
      const soon = events.filter((e) => e.date > date && e.date <= addDays(date, 14) && e.status === 'confirmed' && ABOUT[e.key] && ABOUT[e.key](e) && !lastMentioned.has(e.id));
      const kinds = [];
      for (const e of soon) if (!kinds.some((k) => k.key === e.key)) kinds.push(e);
      const common = ['sunday-lunch', 'run-filipa', 'clinic-meeting'];
      kinds.sort((a, b) => common.includes(a.key) - common.includes(b.key) || (a.date < b.date ? -1 : 1));
      const target = rand.int(820, 1080);
      const length = () => turns.reduce((n, [who, text]) => n + text.length + (who === 'B' ? 9 : 11) + 1, 0);
      if (RULES[date]) say(...RULES[date]);
      const picked = [];
      let budget = length();
      for (const e of kinds) {
        if (budget > target - 220 || picked.length >= 4) break;
        const [q, a] = ABOUT[e.key](e);
        picked.push(e);
        budget += q.length + a.length + 22;
      }
      picked.sort((a, b) => (a.date + a.from < b.date + b.from ? -1 : 1));
      for (const e of picked) {
        say(...ABOUT[e.key](e));
        if (FOLLOW[e.key] && rand.chance(0.6)) say(...rand.pick(FOLLOW[e.key]));
      }
      lastMentioned = new Set(picked.map((e) => e.id));
      const rest = soon.filter((e) => !picked.includes(e) && REST[e.key]).slice(0, 3);
      if (rest.length) say(rand.pick(['Anything else?', 'What else is there?', 'And the rest of it?']), `Only ${listed(rest.map((e) => REST[e.key](e)))}.`);
      if (date.slice(5, 7) === '08') say(...AUGUST[augustNext++ % AUGUST.length]);
      // Then one to three things that are not in the Calendar.
      for (let n = 0; n < 3 && length() < target - 120; n += 1) sayAll(turns, aside());
      say(...rand.pick(CLOSINGS));
      out.push({ date, time, turns });
    }
  }
  return out.map((c) => ({ ...c, id: `talk-${c.date}`, month: c.date.slice(0, 7) }));
}

// ---------------------------------------------------------------- the monthly files in Files
const monthTitle = (month) => `Conversations with Beatriz, ${MONTHS[+month.slice(5, 7) - 1]} ${month.slice(0, 4)}`;
const heading = (c) => `${dayName(c.date)} ${dayMonth(c.date)} ${c.date.slice(0, 4)}, ${c.time}`;
const entryText = (c) => [heading(c), '', ...c.turns.map(([who, text]) => `${who === 'B' ? 'Beatriz' : 'Assistant'}: ${text}`)].join('\n');
const fileText = (month, list) => [monthTitle(month), '', ...list.map((c) => `${entryText(c)}\n`)].join('\n');
// When a conversation ended: a minute and a half per turn after it began.
const endOf = (c) => {
  const [h, m] = c.time.split(':').map(Number);
  const minutes = h * 60 + m + Math.ceil(c.turns.length * 1.5);
  return at(c.date, `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`);
};

module.exports = { buildConversations, monthTitle, fileText, entryText, endOf, FIRST_MONTH, LAST_MONTH };
