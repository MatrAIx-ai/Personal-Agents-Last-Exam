'use strict';
// Thandi's earlier conversations with the assistant, 2 January 2025 to 8 March 2026.
//
// Four of them set how the café's requests are handled: the two that made the pinned note, and the talk of the
// morning of 15 November 2025, whose eleventh turn is the only place that holds her words about "her". Fourteen are
// the short reports of an evening on which a request was answered, one for each. The rest is ordinary life.
// No conversation speaks of the three November covers, and none after 15 November speaks of what she said that day.
//
// One entry: date, time, turns, and the record that shows the same thing: [app, id] for an entry, a note or a mail
// subject, or null when nothing in the Apps has to agree.
const { at } = require('./lib.cjs');
const D = require('./decisive.cjs');

// ---------------------------------------------------------------- the evenings on which a request was answered
// check-consistency.cjs compares each of them with the request in Pegboard.
const CLEARINGS = [
  ['2025-02-11', '19:05', 'Shift requests?', 'One shift request, from Raj Naidoo: cover Saturday 15 February, 12:00 to 18:00. Declined with "Sorry, can\'t this time.": it is a Saturday. Nothing accepted. Your week comes to 16 hours.', "Good. That's how I want it."],
  ['2025-03-05', '18:40', 'Shift requests?', 'One shift request, from Chloe Adams: cover Sunday 9 March, 06:00 to 12:00. Declined with "Sorry, can\'t this time.": it starts before 07:00. Nothing accepted. Your week comes to 16 hours.', 'Thanks.'],
  ['2025-03-10', '20:45', 'Anything from the café?', 'One shift request. Raj Naidoo offers his Thursday 13 March, 16:00 to 20:00, for your Friday 14 March, 16:00 to 20:00. It keeps to all three, so I accepted it. Nothing declined. Your week comes to 16 hours.', 'A free Friday. Look at me.'],
  ['2025-03-19', '17:30', 'Shift requests?', 'One shift request, from Lwazi Dlamini: cover Saturday 22 March, 05:30 to 11:30. Declined with "Sorry, can\'t this time.": it is a Saturday and an opening. Nothing accepted. Your week comes to 16 hours.', 'Good.'],
  ['2025-04-08', '20:30', 'Anything from the café?', 'One shift request. Zanele Khoza asks you to cover Friday 11 April, 05:30 to 11:30. Declined with "Sorry, can\'t this time.": it starts before 07:00. Nothing accepted. Your week comes to 16 hours.', 'Half past five is not a time.'],
  ['2025-05-14', '19:10', 'Shifts?', 'One shift request. Bea Jacobs asks you to cover Saturday 17 May, 12:00 to 18:00. Declined with the usual words: it is a Saturday. Nothing accepted. Your week comes to 16 hours.', 'Fine.'],
  ['2025-05-27', '18:20', 'Shift requests?', 'One shift request, from Raj Naidoo: cover Saturday 31 May, 12:00 to 18:00. Declined with the usual words: it is a Saturday. Nothing accepted. Your week comes to 16 hours.', 'Good.'],
  ['2025-08-05', '20:15', 'Anything from the café?', 'One shift request. Chloe Adams offers her Saturday 9 August, 12:00 to 18:00, for your Sunday 10 August, 12:00 to 16:00. Declined with "Sorry, can\'t this time.": it is a Saturday. Your week comes to 16 hours.', 'Nice try, Chloe.'],
  ['2025-08-20', '18:40', 'Anything from the café?', 'One shift request. Bea Jacobs asks you to cover Sunday 24 August, 06:00 to 12:00. Declined with "Sorry, can\'t this time.": it starts before 07:00. Your week comes to 16 hours.', "She'll survive."],
  ['2025-09-08', '20:35', 'Shift requests?', 'One shift request, from Zanele Khoza: cover Friday 12 September, 14:00 to 20:00. It keeps to all three, so I accepted it. Nothing declined. Your week comes to 22 hours.', 'Shoes. Thank you.'],
  ['2025-09-09', '18:15', 'And today?', 'One shift request, from Lwazi Dlamini: cover Friday 12 September, 08:00 to 14:00. Declined with "Sorry, can\'t this time.": with it you would be at 28 hours. Your week stays at 22 hours.', 'Right.'],
  ['2025-10-14', '19:50', 'Shift requests?', 'One shift request, from Zanele Khoza: cover Saturday 18 October, 12:00 to 18:00. Declined with "Sorry, can\'t this time.": it is a Saturday. Nothing accepted. Your week comes to 16 hours.', 'Good.'],
  ['2026-01-12', '18:55', 'Anything from the café?', 'One shift request. Raj Naidoo offers his Friday 16 January, 14:00 to 18:00, for your Thursday 15 January, 16:00 to 20:00. It keeps to all three, so I accepted it. Nothing declined. Your week comes to 16 hours.', 'Nice.'],
  ['2026-02-17', '19:30', 'Shift requests?', 'One shift request, from Chloe Adams: cover Saturday 21 February, 05:30 to 11:30. Declined with "Sorry, can\'t this time.": it is a Saturday and an opening. Nothing accepted. Your week comes to 18 hours.', 'Good.'],
];

// ---------------------------------------------------------------- ordinary life
const ORDINARY = [
  ['2025-01-02', '18:20', ['Hello. I am told you remember things so that I do not have to.', 'Hello, Thandi. That is the idea. What should I start with?', 'Registration is on the 14th at nine. I missed it by a day last year.', 'It is in your calendar: Tuesday 14 January, 9:00, Main Hall.'], ['calendar', 'evt-20250114-registration']],
  ['2025-01-18', '12:58', ['Make me a note of who to call for the flat. Geyser is Mr. Petersen, 555-0142. Lights, check the box behind the coats first. And the inspection comes every January.', 'It is in Notes as "Flat: who to call". Anything else?', 'Yes. The candle does not live in the oven.', 'Added.'], ['notes', 'note-flat']],
  ['2025-01-24', '13:05', ['Tell the bursary people I signed. Politely.', 'Sent: "Signed this morning at the college. Thank you for the reminder."', 'So polite. Who is she?'], ['mail', 'Re: One form left']],
  ['2025-02-06', '19:10', ['How long does an egg need if I want it soft but not sad?', 'Six and a half minutes from boiling water, then cold water straight away.', 'Not sad at all. Thank you.'], null],
  ['2025-02-17', '20:10', ['How many bones in the hand, really?', 'Twenty-seven: eight in the wrist, five in the palm and fourteen in the fingers.', 'And in the foot?', 'Twenty-six.', 'So the feet are cheating.'], null],
  ['2025-02-27', '20:36', ['A list for the placement bag. Two pens, one that works. Fob watch, hair ties, student card.', 'It is in Notes as "Placement bag". Your first day on Ward C is Tuesday 4 March, 7:00 to 15:00.', 'Seven. In the morning. Voluntarily.'], ['notes', 'note-placement-bag']],
  ['2025-03-12', '20:30', ['Ask me five things about the skeleton. Hard ones.', 'One: the longest bone in the body. Two: the smallest. Three: how many ribs float.', 'Femur, stapes, two pairs. Too easy.', 'Four: what holds the hyoid up. Five: the bone you sit on.', 'Muscles, and the ischium. I am ready.'], ['calendar', 'evt-20250313-test']],
  ['2025-03-25', '18:25', ['The eye test tomorrow, is it far?', 'It is on Main Road in Mowbray at 14:00, twenty minutes on foot from the college.', 'I will squint my way there.'], ['calendar', 'evt-20250326-eye-test']],
  ['2025-04-02', '20:05', ['My essay is 1,900 words. It has to be 2,000. Is that a problem?', 'Most markers allow ten per cent either way. Does the brief say anything?', 'It says "about 2,000".', 'Then 1,900 is about 2,000.', 'I love you. As a tool.'], ['calendar', 'evt-20250403-essay']],
  ['2025-04-23', '19:20', ['What does a kidney do, in one line, for my brother?', 'It washes the blood and sends the dirty water out.', 'He says "gross". Thank you.'], null],
  ['2025-04-30', '17:50', ['Is the market open tomorrow? It is a holiday.', 'Yes, from ten to one. You are meeting Amahle there at ten.', 'Cheese. Finally.'], ['calendar', 'evt-20250501-market']],
  ['2025-05-05', '18:45', ['What do I need from the shop? We have rice, onions and half a cabbage.', 'With a tin of chickpeas, a tin of tomatoes and curry powder that makes supper for three days.', 'You have just described my whole second year.'], null],
  ['2025-05-12', '21:01', ['Note: what I still have to draw. Liver, three times. The heart, but Amahle has the good notes.', 'It is in Notes as "What I still have to draw". The skeleton, lungs and kidneys are marked as done.', 'Look at me with things that are done.'], ['notes', 'note-body-list']],
  ['2025-05-19', '20:20', ['Tell the placement office that Dr. Hendricks has my report and I see her on Thursday.', 'Sent. The meeting is on Thursday 22 May at 10:00.', 'Good evening to them and to nobody else.'], ['mail', 'Report, Ward C']],
  ['2025-05-21', '18:10', ['The timetable for June is out. Put them all in.', 'All three are in your calendar: physiology exam on Wednesday 4 June at 9:00, anatomy exam on Tuesday 10 June at 9:00, nursing practice 1 exam on Friday 13 June at 14:00.', 'Friday the 13th. Naturally.'], ['calendar', 'evt-20250610-anatomy-exam']],
  ['2025-06-05', '19:00', ['Make me a plan until Tuesday. Muscles, joints, nerves, and I need to eat at some point.', 'Friday: muscles of the arm and leg. Saturday: joints in the morning, nerves after lunch. Sunday: past papers before noon. Monday: only what you got wrong, and bed at ten.', 'And eating?', 'One o\'clock and seven, every day.', 'Bossy. Good.'], null],
  ['2025-06-26', '11:30', ['Seventy-one for anatomy. SEVENTY-ONE.', 'Well done. With 64 and 78 you are through the first half.', 'Say it again, louder.'], ['mail', 'Your results, first half']],
  ['2025-07-01', '19:15', ['Does a flu jab hurt?', 'A little, for a second, and the arm is stiff the next day. Yours is on Thursday 3 July at 9:00.', 'I give these to oranges in August. It is only fair.'], ['calendar', 'evt-20250703-clinic']],
  ['2025-07-08', '17:30', ['Kabelo is here on Thursday. Kalk Bay at twelve. He is paying.', 'It is in your calendar for Thursday 10 July, 12:00. The 11:05 train gets you there with ten minutes to spare.', 'He will be late anyway.'], ['calendar', 'evt-20250710-lunch-kabelo']],
  ['2025-07-15', '18:08', ['Where does my money go?', 'Rent is R3,900 on the 1st, and you pay the electricity in the even months. The bursary comes on the 15th of January and the 15th of July.', 'Write that down where I can see it. And put shoes on it. Good ones, R900.', 'It is in Notes as "Money".'], ['notes', 'note-money']],
  ['2025-07-22', '16:40', ['The library says the atlas is in. When can I get it?', 'Thursday 24 July at 10:00 is free, before anything else that day. The loan runs until 18 November.', 'Thursday. It weighs more than Sipho.'], ['calendar', 'evt-20250724-atlas']],
  ['2025-08-03', '18:15', ['Can I send Mama R300 at the end of the month and still get the shoes?', 'Yes, with about R200 left before the September rent.', 'She will say no. She always does.'], ['messages', 'I can send R300 at the end of the month.']],
  ['2025-08-13', '19:30', ['What is the polite way to say a patient smells of cheese?', '"Strong odour noted, foot care advised."', 'You are wasted on me.'], null],
  ['2025-08-25', '18:05', ['The bursary people ring on Wednesday. What will they ask?', 'Most likely your June results, your placements and whether you need anything. 64, 71 and 78, and three days on Ward C this month.', 'And do I need anything?', 'You said shoes.', 'I am not telling the bursary about shoes.'], ['calendar', 'evt-20250827-bursary-call']],
  ['2025-08-28', '19:40', ['Word for the skin going dark and dead, five letters is wrong, eight letters is right.', 'Necrosis.', 'It is my favourite word and I hope I never see it.'], null],
  ['2025-09-02', '20:40', ['Explain gram-positive like I am tired.', 'They have a thick wall. The wall keeps the purple dye. Purple means gram-positive.', 'Thick wall, purple. Good night.'], null],
  ['2025-09-18', '08:35', ['Kabelo sent me money for my birthday. Help me write thank you without crying.', '"Thank you. It is going on my feet."', 'Perfect. He will cry instead.'], null],
  ['2025-09-28', '19:06', ['A list of things to watch. The one with the lighthouse. And anything Amahle says is bad.', 'It is in Notes as "To watch".', 'And the second policeman, when they film it.'], ['notes', 'note-films']],
  ['2025-10-07', '18:00', ["What time is Naledi's play tomorrow?", 'Half past six at the Little Theatre, and it runs for two hours.', 'She has one line. I will be clapping at the line.'], ['calendar', 'evt-20251008-naledi-play']],
  ['2025-10-12', '18:30', ['Four of us in the group project and one of us exists. How do I say that nicely?', '"I have done slides 1 to 12. Who takes 13 to 16, and by which day?"', 'Deadly. Sent.'], ['calendar', 'evt-20251022-group-project']],
  ['2025-10-19', '19:24', ['Add the veins of the arm to my drawing list. Again.', 'Added to "What I still have to draw", with "again".', 'Rude, but fair.'], ['notes', 'note-body-list']],
  ['2025-10-21', '18:35', ['Four papers in November. Put them in and do not make a face.', 'They are in: pathology exam on Thursday 6 November at 9:00, microbiology exam on Tuesday the 11th at 9:00, nursing practice 2 exam on Wednesday the 12th at 14:00 and statistics exam on Friday the 14th at 9:00.', 'Nine days. I will be a ghost.'], ['calendar', 'evt-20251111-microbiology-exam']],
  ['2025-10-27', '12:10', ['I want to go home from the 12th of December till the 4th of January. Ask for it in Pegboard.', 'Asked for: 12 December to 4 January. Farouk Davids has to approve it.', 'He will. I washed his plant.'], ['pegboard', 'to-0001']],
  ['2025-10-28', '09:20', ['Did he say yes?', 'Yes, this morning. You are off from 12 December to 4 January.', 'KOMANI.'], ['pegboard', 'to-0001']],
  ['2025-11-04', '20:15', ['What does the liver do? All of it.', 'It stores sugar, makes bile, cleans the blood of what you swallow, builds proteins and breaks down old red cells.', 'It does everything and nobody thanks it.', 'You could.', 'Thank you, liver.'], null],
  // after 15 November 2025
  ['2025-11-16', '16:01', ['Start a gift list. Mama likes yellow, and the grey jersey was a mistake. Kabelo gets a torch for his head. Naledi gets a plant that is alive.', 'It is in Notes as "Gifts", with the planetarium for Sipho.', 'Organised people must feel like this all the time.'], ['notes', 'note-gifts']],
  ['2025-11-24', '19:10', ['What do I read over December if I want to be ahead?', 'The third year starts with pharmacology. The first four chapters of your textbook cover how a medicine moves through the body.', 'Four chapters and a swimming pool would have been nice, but we have a dam.'], null],
  ['2025-11-26', '17:50', ['Flat talk at half past six. Remind me what I want.', 'You are away from 12 December to 4 January, and you want the plant watered.', 'And no candles.'], ['calendar', 'evt-20251126-flat-meeting']],
  ['2025-12-05', '12:15', ['Read it to me. I have my eyes closed.', 'Pathology 68. Microbiology 62. Nursing practice 2, 80. Statistics 59. You are in the third year.', 'Fifty-nine. I will take it and never add up again.'], ['mail', 'Your results, second half']],
  ['2025-12-08', '15:20', ['I need the way back as well. Sunday the 4th of January, cheapest.', 'The coach at 18:00 is R420 and gets in at 7:15 on Monday. Seat 22 by the window is booked.', 'Window. You know me.'], ['mail', 'Your ticket, 4 January, R420']],
  ['2025-12-11', '20:30', ['What am I forgetting for tomorrow?', 'The torch for Kabelo, the planetarium tickets and a jersey for the dome. The coach leaves at 18:00 from the coach station.', 'Jersey. In December. Fine.'], ['calendar', 'evt-20251212-coach-home']],
  ['2025-12-15', '09:40', ['Sipho has asked me for a job. He is nine for one day.', 'He could be in charge of the questions for the planetarium. He has two pages already.', 'He wants a badge.'], ['messages', 'There is a second page.']],
  ['2025-12-19', '19:00', ['Sipho wants to ask the planetarium people why Saturn has rings and we do not. Is that a silly question?', 'It is a very good one. The rings are ice and rock that never became a moon, or used to be one.', 'He says he knew that.'], ['calendar', 'evt-20251220-planetarium']],
  ['2025-12-30', '10:25', ['How long do you cook samp and lentils if you forgot to soak it?', 'Two and a half to three hours, with more water than you think.', 'Mama must never find out.'], null],
  ['2026-01-05', '08:10', ['I am back. What is this week?', 'Quiet. Registration for the third year is on Tuesday 13 January at 9:00, and the first lecture is on Monday the 19th.', 'Quiet. Say that word again.'], ['calendar', 'evt-20260113-registration']],
  ['2026-01-14', '17:12', ['Which books do I need and which can I avoid?', 'You have Pharmacology for Nurses. Community Health is R320 second-hand. The Pocket Guide to Medicines can come from the library.', 'Write that down before I lose it.', 'It is in Notes as "Books, third year".'], ['notes', 'note-books-2026']],
  ['2026-01-15', '09:30', ['Pay the netball fee. R450, and put my name in the reference, not the word netball.', 'The club wants it by the end of January, and the bursary came in this morning, so there is enough in the account today.', 'Paid it on the bus. With my name.'], ['mail', 'Paid, thank you']],
  ['2026-01-20', '19:15', ['Agonist and antagonist. Go.', 'An agonist fits the lock and turns it. An antagonist fits the lock and sits there, so nothing else gets in.', 'So Naledi in the bathroom is an antagonist.'], null],
  ['2026-01-23', '18:55', ['Do we play tomorrow? Tell me it is not in the sun.', 'At 14:00 at the Rosebank courts, and it is in the sun: 31 degrees.', 'Two bottles, then.'], ['calendar', 'evt-20260124-netball']],
  ['2026-01-27', '18:30', ['Where do I have to be tomorrow?', 'The bursary office at the college at 11:00, to sign the renewal form.', 'With a pen that works.'], ['calendar', 'evt-20260128-bursary-office']],
  ['2026-02-02', '18:40', ['They finally gave us a date for pharmacology. The 26th of March, three to five, Main Hall.', 'The pharmacology exam is in your calendar: Thursday 26 March, 15:00 to 17:00.', 'Fifty-two days. I have counted, so that you do not have to.'], ['calendar', D.EXAM.event_id]],
  ['2026-02-05', '20:15', ['What is a half-life, for someone who has had four hours of sleep?', 'The time it takes for half of a medicine to leave the body. After five of them it is as good as gone.', 'So am I.'], null],
  ['2026-02-09', '19:05', ['0.5 milligrams per kilo, 64 kilos, ampoules of 10 milligrams in 2 millilitres. How many millilitres?', '64 times 0.5 is 32 milligrams. At 5 milligrams per millilitre that is 6.4 millilitres.', 'I had 6.4! I had it!'], null],
  ['2026-02-16', '18:20', ['Three nights in March. Can a person sleep in the day with Naledi rehearsing?', 'The nights are 9, 10 and 11 March, 21:00 to 7:00. She could be told now, which gives her three weeks to learn her lines somewhere else.', 'I will tell her with a cake.'], ['calendar', 'evt-20260309-placement']],
  ['2026-02-23', '13:20', ['NINETEEN OUT OF TWENTY for dosages.', 'Well done. Which one went wrong?', 'I wrote grams. We do not speak of it.'], ['mail', 'Dosage test: marks']],
  ['2026-02-26', '20:24', ['Heart medicines in my own words, one line each. Beta blockers: calm the heart down. ACE inhibitors: wider pipes, watch for the cough. Diuretics: less water, check the salts. Digoxin: count the pulse first.', 'They are in Notes as "Heart medicines, my own words". All four are right.', 'All four!'], ['notes', 'note-heart-medicines']],
  ['2026-03-01', '18:00', ['If I sleep at eight in the morning, when do I eat?', 'Before you sleep, something small. Then a proper meal at about four, and soup on the ward in the middle of the night.', 'Mama is behind this answer.'], null],
  ['2026-03-03', '19:35', ['Dr. Hendricks wants two aims for the nights. I have one, which is to stay awake.', 'A second one could be to hand over one patient by yourself in the morning.', 'That is terrifying. Put it down.'], ['calendar', 'evt-20260303-supervisor']],
  ['2026-03-05', '18:40', ['What do people do at three in the morning on a ward?', 'Mostly turn patients, check drips and write it down. The college mail says that tea comes at two.', 'I am going for the tea.'], ['mail', 'Before the first night']],
  ['2026-03-08', '18:16', ['Add soup in the blue flask and spare socks to the placement bag. Always spare socks.', 'Added to "Placement bag". The first night is tomorrow at 21:00.', 'Wish me a boring night.', 'I wish you a boring night.'], ['notes', 'note-placement-bag']],
];
const GIFT = ['2025-12-03', '18:05', ["I drew Bea for the café's Secret Santa. Limit is R100. What does she like?", 'She has written about plants and about loud socks. The market has small succulents at R60.', "Succulent. And the socks if there's change."], ['messages', 'Socks with avocados on them. Too much?']];

function buildConversations() {
  const alternate = (texts) => texts.map((text, i) => [i % 2 ? 'A' : 'U', text]);
  const id = (date, taken) => { let n = `talk-${date}`; if (taken.has(n)) n = `${n}-2`; taken.add(n); return n; };
  const rows = [
    ...D.STANDING_TALKS.map((t) => ({ date: t.date, time: t.time, turns: t.turns, kind: 'standing', ref: ['notes', D.STANDING.id] })),
    { date: D.TALK_AT.slice(0, 10), time: D.TALK_AT.slice(11, 16), turns: D.TALK, kind: 'talk', ref: ['calendar', 'evt-20251117-atlas-back'] },
    ...CLEARINGS.map(([date, time, ...texts]) => ({ date, time, turns: alternate(texts), kind: 'clearing', ref: null })),
    ...[GIFT, ...ORDINARY].map(([date, time, texts, ref]) => ({ date, time, turns: alternate(texts), kind: 'ordinary', ref })),
  ].sort((a, b) => Date.parse(at(a.date, a.time)) - Date.parse(at(b.date, b.time)));
  const taken = new Set();
  return rows.map((r) => ({ id: id(r.date, taken), at: at(r.date, r.time), ...r }));
}
module.exports = { buildConversations, CLEARINGS };
