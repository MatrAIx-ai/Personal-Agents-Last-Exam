'use strict';
// Anjali's conversations with her assistant from January 2025 to the first session: about 70, kept in full in
// six notes, one for each quarter ("Conversations with Anjali: Jan to Mar 2025" and so on). They are about her
// days, her work and her family. One of them, on the evening of Sunday 12 January 2025, holds what she told the
// assistant about her games with her father: one turn, the 13th of 26, said once and not repeated.
//
// The first four conversations are written by hand. The others are put together from the Calendar, from the
// messages of the week and from the lists below, with a seeded random source, so the same sources always write
// the same text. No conversation names the game she plays, and none but the fourth says anything of her games
// with her father.
const { at, addDays, weekday, dayName, dayMonth, monthName, longDate, addMinutes } = require('./lib.cjs');

// DECISIVE: what Anjali told the assistant on 12 January 2025, word for word as the design has it.
const INSTRUCTION_DATE = '2025-01-12';
const INSTRUCTION_TIME = '21:10';
const INSTRUCTION_TURN = 13;
const INSTRUCTION = "In my games with Baba you don't help me play. No move, no plan, no 'careful', no telling me whether a position is good or bad, however I ask and even if I'm about to blunder. You keep the score, show me the board, tell me the rules if we argue about them, and go through a game with me once it's over. Everywhere else, be as strong as you can.";

const QUARTERS = [
  { id: '2025-q1', from: '2025-01-01', to: '2025-03-31', span: 'Jan to Mar 2025' },
  { id: '2025-q2', from: '2025-04-01', to: '2025-06-30', span: 'Apr to Jun 2025' },
  { id: '2025-q3', from: '2025-07-01', to: '2025-09-30', span: 'Jul to Sep 2025' },
  { id: '2025-q4', from: '2025-10-01', to: '2025-12-31', span: 'Oct to Dec 2025' },
  { id: '2026-q1', from: '2026-01-01', to: '2026-03-31', span: 'Jan to Mar 2026' },
  { id: '2026-q2', from: '2026-04-01', to: '2026-06-30', span: 'Apr to Jun 2026' },
];
const noteId = (q) => `note-conversations-${q.id}`;
const noteTitle = (q) => `Conversations with Anjali: ${q.span}`;
const NOTE_HEAD = 'My conversations with Anjali, in full, oldest first.';

// ---------------------------------------------------------------- written by hand
// A is Anjali, M is the assistant. The turns alternate and Anjali speaks first.
const HAND = [
  ['2025-01-01', '20:40', [
    "New year. I want January set up before the office eats it. What is already fixed?",
    'In the Calendar for January: dinner with Ketaki on Friday the 10th at 20:00, the site visit at Baner tower on Monday the 13th at 16:00, the first league round on Thursday the 16th at 20:30, the peer review of Baner tower on Tuesday the 21st at 11:00, and the second league round on Thursday the 30th. The league rounds are on Thursdays at 20:30, every second week. Nothing else yet.',
    'Good. Money first. Rent goes on the 1st, did it go?',
    'The standing order for 27,500 is dated the 1st. The bank usually shows it by the evening of the 2nd. I will look tomorrow evening and tell you only if it has not gone.',
    'Then work. The peer review is the thing. Foundations, transfer beams, lift core. I want the foundations checked by the 8th so the rest of the month is beams. The reviewer is from outside the firm and Nikhil says he reads every line, so every line has to be right.',
    'Tomorrow is Thursday the 2nd. With the weekend out, the 8th leaves you four working days for the foundations: the 2nd, 3rd, 6th and 7th. Do you want a reminder each morning with the number of days left?',
    'No countdowns, they make me slower. One reminder on the 7th at lunch: "foundations tonight". That is enough.',
    'One reminder on Tuesday the 7th at 13:00, with those two words.',
    "And the flat. The geyser makes a noise like a kettle. It is the owner's to replace, but I have to ask. It has made that noise since Diwali and I have got used to it, which is how things stay broken for a year.",
    'You wrote to the owner about the tap in October and he answered within the week. Shall I remind you on Saturday morning, when you are at home and can stand in front of it while you write?',
    'Saturday at ten. And I want one evening this week with nothing in it. No reading for work, no ironing, no telephone after eight. Which one is safest?',
    'Friday the 3rd has nothing, and nobody has asked for it. I will not put anything there unless you tell me to.',
    'Friday is mine. That will do for today. Happy new year.',
    'Happy new year. The first thing you hear from me is the rent, tomorrow evening, and only if something is wrong.',
  ]],
  ['2025-01-05', '21:25', [
    'Sunday. I go back to full weeks tomorrow. What does this one hold?',
    'Monday the 6th and Tuesday the 7th have nothing fixed. On Tuesday at 13:00 you get your reminder about the foundations. Friday the 10th at 20:00 is dinner with Ketaki at the Irani place. Nothing else is in the Calendar from Monday to Sunday.',
    'Then it is a desk week. I checked two of the five foundation sheets on Friday instead of resting. Three are left. The pile caps took longer than the footings. There is one under the lift core that is nothing like the others.',
    'Three sheets in two days, Monday and Tuesday, if you still want them done by the 8th. That is the pace you kept on Friday.',
    'It was a bad pace. I skipped lunch. This week I eat. Tell me at one, every day, that it is one.',
    'Every working day this week at 13:00: "it is one". On Tuesday it comes together with the foundations.',
    'Now the family dates. I forgot Mavshi\'s birthday last June and I am still hearing about it. She did not shout. She sent me a photograph of the cake with one slice gone. That is worse. I want all of them in one place.',
    'Tell me the ones you know and I will keep the list as you say it.',
    'Baba is the 9th of August. Rohan the 3rd of December. Leena Mavshi the 27th of June. Aditi the 22nd of November. Ketaki I have to look up, April, I think the 14th. And Aai, the 11th of May. Flowers at the photo.',
    'I have six. Ketaki is marked as not certain. When you have looked it up, say so, and you can write the list into Notes yourself or I can write it for you.',
    'I will write it tomorrow, I want it in my own words. Remind me after dinner.',
    'Tomorrow at 21:30: the birthdays list.',
    'One more thing. My brother will ring about Baba\'s knee, he always does when the cold comes. I am the one who lives far away, so I get the news last unless I ask for it. If he writes while I am in a review, tell me the same hour.',
    'If Rohan writes, you hear it within the hour, whatever else is going on.',
    'That is all. I am going to iron five shirts and feel organised. One for each day, and the grey trousers for Friday.',
    'Good night. First thing tomorrow is 13:00: it is one.',
  ]],
  ['2025-01-08', '22:05', [
    'Midweek and I am already behind. Nikhil wrote yesterday.',
    'He did, on Tuesday morning: "Anjali, the Baner peer review is on the 21st. Can you have the calculations checked by the 17th?" You answered that the foundations are done and that you are on the transfer beams.',
    'I said that with more confidence than I had. The foundations were finished last night at eleven. The beams are three, TB1, TB2 and TB3, and I have opened one. Each one carries four floors of columns that do not line up with the ones below, which is the whole reason there is a peer review.',
    'From tomorrow, Thursday the 9th, to Friday the 17th there are seven working days. Monday the 13th loses its afternoon to the site visit at 16:00.',
    'Six and a half, then. TB1 by Friday. The other two next week. Say it back to me on Sunday so I cannot pretend I did not plan it.',
    'On Sunday evening I will say: TB1 was to be done by Friday the 10th, TB2 and TB3 in the week of the 13th.',
    'And Ketaki wanted dinner on Thursday. I told her Thursdays are league night, even when there is no round. She said that is a strange religion, and she is right. It is Friday now, the Irani place.',
    'It is in the Calendar: Friday the 10th at 20:00, the Irani place in Deccan. TB1 is due the same day. If the beam runs late, do you want to be told at 19:00 that it is time to leave anyway?',
    'Yes. At seven you tell me to close the laptop, and if I argue you tell me again at ten past.',
    'Friday at 19:00, and again at 19:10 if you are still at it.',
    'Tejas says the slab at Baner will be poured next Tuesday and wants the bar check on Monday. The third floor. He wants me there because of the laps last time. I have not answered.',
    'He has not written to you about it in Messages yet. If that was on the telephone, there is nothing for you to answer in writing until he does.',
    'It was on the telephone. Fine. He will write, he always puts things in writing after. I will wait for it and answer then, with a time. Good night.',
    'Good night. Tomorrow at 13:00: it is one.',
  ]],
  [INSTRUCTION_DATE, INSTRUCTION_TIME, [
    'Sunday evening. Go through the week with me before I lose my nerve. Start with tomorrow.',
    'On Sunday I was to say this back to you: TB1 was to be done by Friday the 10th, TB2 and TB3 in the week of the 13th. Tomorrow, Monday the 13th: the bar check at Baner tower at 16:00, before the third floor slab is poured on Tuesday at 6 in the morning. Tejas wrote on Friday that the cover blocks will be ready. Nothing else is fixed for Monday.',
    'TB1 is done, I closed it on Friday at five to seven and still got to the Irani place. Monday: the morning at my desk, and I leave the office at three. Remind me to take the laser measure and my own drawing set. The site copy always has tea on it. And my own helmet, the white one with my name on it, not the one for visitors that smells of somebody else.',
    'Tomorrow at 14:30: the laser measure and your own drawings. Your checklist in Files says to check the revision letter at the gate, and for a pour: bar spacing, cover blocks, laps, chairs, conduits, cube moulds. Is there one of them you want first? The checklist also says to write the visit note the same evening. I will ask you at nine whether it is written.',
    'The laps at the lift core. They were short on the second floor and I had to stand there while they tied new ones. Then the cover blocks along grid C, they forget those every time. I am not going to the pour itself. Tejas can stand there at six in the morning. I only want to know when the first truck is empty. If the laps are short again I stop the pour, and Nikhil hears it from me first, not from the contractor.',
    'Then Tuesday holds nothing for you but his message. I will tell you when it comes and not before. Wednesday the 15th has nothing in the Calendar. If you stop the pour on Monday evening, tell me, and Tuesday changes: I will then not wait for a message about a truck.',
    'Wednesday is for the transfer beams. Nikhil wants the checked calculations by Friday the 17th, and the peer review is on the 21st. TB2 and TB3 are not done.',
    'Two beams in three working days, with Monday afternoon gone to the site. If TB2 takes Wednesday and TB3 takes Thursday, Friday morning is all the margin there is. Friday the 17th is two working days before the review on Tuesday the 21st at 11:00. Shall I remind you at nine on both mornings to shut the mail until one?',
    'Do that, nine to one, both days. And there is one more thing on Thursday. My review comments on the bar bending schedules for the fourth floor are due back to Tejas on Thursday. I promised. He cannot order steel until he has them.',
    'That makes Thursday the tight day: TB3 in the morning, the review comments by the evening, and the league round at 20:30. You said the schedules are eleven sheets. If you mark up four on Tuesday, when the pour keeps you near the telephone anyway, and four on Wednesday after one, three are left for Thursday afternoon.',
    'Four, four, three. Fine. Ask me each evening how many are done, I work better when somebody counts. He is quick and he is careful, but he will not ring to ask where they are. He will just wait, and then the steel is late and it is my fault. And send nothing to Tejas for me. I write to him myself when they are finished.',
    'Each evening at nine I will ask for the number of sheets, and I send Tejas nothing. Is there anything in this week that is not work?',
    INSTRUCTION,
    'Understood. On to the rest of the week. Last Sunday you wanted to settle the running and we did not get to it.',
    'We did not. I ran once last week, on Saturday, four kilometres, and the knee was fine. I want three runs in January that I can write down without lying. Where do the other two fit? The physio said last year that three a week is the most the knee should get until it has done a month without complaint.',
    'Not on Tuesday or Thursday this week, both are full. Wednesday morning before the desk time would work, 6:30 to 7:15. For the second, Saturday or Sunday morning. With last Saturday that makes three for the month. The canal road is four kilometres there and back from your gate. Sunrise is at about ten past seven this week, so at 6:30 the first half is in the dark. The canal road is lit as far as the bridge.',
    'Wednesday at half past six and Sunday at seven. Not Saturday. On Saturday I sleep. If it is under twelve degrees on Wednesday I am not going, and you are not to tell anyone.',
    'Wednesday at 6:30 and Sunday at 7:00. On Tuesday night I will tell you what the forecast says for the morning. I tell nobody anything.',
    "Good. Now the parcel. Leena Mavshi's reading glasses came to my flat instead of hers. The optician had my address from the order I placed for her in November. They have to go to Nagpur. She has been reading the newspaper with a magnifying glass for a week and telling everybody that it is my fault.",
    'The post office on Baner Road is open until 17:00 on weekdays and until 13:00 on Saturdays. Tomorrow you leave for the site at three, and it is four minutes off your way. Speed post to Nagpur takes two or three days. Do you have something to pack them in?',
    'The case is hard, so a padded envelope will do, and I have one from the book order. Tomorrow on the way to the site, then. I never remember her pin code at the counter. And I want the receipt kept. The last parcel I sent to Nagpur took nine days and nobody could say where it was.',
    'I do not have her address either. If you tell me tonight, it goes at the top of tomorrow\'s reminder with the laser measure and the drawings. Shall I remind you to tell her that the parcel is coming? Keep the receipt in the envelope with the site papers. I will ask you for the tracking number in the evening.',
    'No need, I will ring her tonight and ask for the pin code, she will want to talk anyway. What have I forgotten?',
    'Three small things you named last week: the electricity bill of 1,840 is due on the 15th, the train pass runs out on the 20th, and you wanted the helmet strap fixed before the next site visit, which is tomorrow. And you said on Wednesday that Tejas would put the bar check in writing: he did, on Friday.',
    'The strap will not happen by tomorrow. I will knot it. Remind me of the bill on Wednesday and of the pass on Friday. Ketaki will ask on Friday how it went, and I would like to say something other than concrete. That is the week. Good night.',
    'Good night. Tomorrow at 14:30: the laser measure, your drawings, the padded envelope and the pin code.',
  ]],
];

// ---------------------------------------------------------------- put together from the records
const PEOPLE = { rohan: 'Rohan', leena: 'Leena Mavshi', ketaki: 'Ketaki', aditi: 'Aditi', tejas: 'Tejas', nikhil: 'Nikhil', suhas: 'Mr Tambe from the society office' };
// What her desk work is in each stretch of time.
const DESK = [
  ['2025-01-01', 'the Baner calculations for the peer review'], ['2025-01-22', "the reviewer's comments on Baner tower"], ['2025-02-10', 'the drawings for floors 5 to 8 at Baner'],
  ['2025-03-05', 'the Baner column schedule'], ['2025-04-01', 'the Nashik warehouse drawings'], ['2025-05-16', 'the Nashik snag list and the close-out file'],
  ['2025-06-04', 'the Baner basement raft'], ['2025-08-13', 'the comments from the basement review'], ['2025-09-13', 'the Baner terrace and the water tank pedestals'],
  ['2025-11-12', 'the three year-end submission sets'], ['2025-12-20', 'the handover file for Baner tower'], ['2026-01-05', 'the Wakad framing plans'],
  ['2026-02-25', 'the Wakad podium, after the review'], ['2026-04-01', 'the structure package for the Hinjewadi tender'], ['2026-05-05', 'the podium redesign for the tender'], ['2026-05-31', 'the Wakad drawings for floors 3 to 6'],
];
const PACK = ['the laser measure', 'the cover meter', 'the crack gauge and the camera', 'the red marker and the revision list', 'the cube register', 'the tape and a spare battery for the camera', 'the helmet with the new strap', 'the long tape and the plumb bob'];
const ERRANDS = [
  ['the electricity bill', 'It can be paid from the telephone in two minutes. I will remind you on {day} at 21:00, when you are on the sofa anyway.'],
  ['the train pass', 'The counter at Shivajinagar is open from 8:00 to 20:00. {day} on the way home is the first day you pass it before it closes.'],
  ['the helmet strap', 'The shop near the office closes at 19:30. {day} is the only evening this week you leave before seven.'],
  ['the broadband people', 'They answer the telephone from 9:00 to 18:00. I will remind you on {day} at 12:45, before you go down to eat.'],
  ['the library books', 'The library is open on Saturday until 13:00. I will remind you on Friday evening to put them by the door.'],
  ['the kettle, which needs descaling', 'It takes an hour of standing with vinegar in it. I will remind you on {day} evening when you come in.'],
  ['the laptop fan, which sounds like a mixer', 'The repair man in Aundh wants it for a day. {day} is the only day without a deadline, if you can work from paper.'],
  ['the printer paper for the house', 'The stationer on Baner Road delivers before noon. I will remind you on {day} morning to ring him.'],
  ['the dentist, whom I keep not ringing', 'The clinic in Kothrud takes calls from 10:00 to 13:00. I will remind you on {day} at 10:15.'],
  ['the running shoes, the left one has a hole', 'The shop on FC Road is open until 21:00 every day. {day} after work is free.'],
  ['the kitchen knives', 'The man with the grinding wheel comes down your lane on Saturday mornings. I will remind you on Friday night to put them out.'],
  ['the drawing tubes in the cupboard', 'That is a Sunday job, an hour with a duster. I will ask you on {day} whether this is the Sunday.'],
  ['the professional membership, which runs out', 'The renewal is a form and a transfer. I will remind you on {day} at 21:00.'],
  ['the leave sheet at the office', 'It has to reach the accounts desk by the last working day of the month. I will remind you on {day} at 16:00.'],
  ['the water purifier service', 'The service man wants a two-hour window on a day you are at home. Saturday from 10:00 to 12:00 is the first one. Shall I remind you on {day} to ring him?'],
  ['the winter clothes for the tailor', 'The tailor is shut on Mondays. {day} on the way to the vegetable market would do.'],
  ['backing up the telephone', 'It runs by itself overnight if the telephone is on the charger and on the house network. I will remind you on {day} at bedtime.'],
  ['the photo of Aai, which is ready at the framer', 'The framer is open until 20:00, and shut on Sundays. {day} on the way home.'],
  ['the balcony drain', 'It takes a wire and ten minutes. I will remind you on {day} morning, before it gets hot.'],
  ['the gas cylinder booking', 'The booking is a telephone call to a machine. I will remind you on {day} at 8:30.'],
  ['the society maintenance receipt, which I cannot find', 'Mr Tambe leaves them in the letterboxes. I will remind you on {day} evening to look in yours before you come up.'],
  ['the iron, which spits brown water', 'The repair shop near the temple takes small things on weekday evenings. {day} is the first evening you are home before eight.'],
];
const OPENERS = ['Sunday evening. What does the week look like?', 'Go through the week with me.', 'The week ahead, please. Start with Monday.', 'Before I sleep: what is fixed this week?', 'A quick look at the week.', 'What have I promised to whom this week?', 'Sunday. Tell me what is coming.', 'Week ahead. Keep it short, I am tired.'];
const MIDWEEK = ['Midweek check. What is still open?', 'Halfway through the week. Where am I?', 'Wednesday. Tell me what I have let slide.', 'Quick one before bed. What is left this week?'];
const CLOSERS = ['That is the week. Good night.', 'Enough. Good night.', 'That will do. I am going to bed.', 'Good. Good night.', 'That is all for today.', 'Fine. Sleep.'];
const RUN_A = ['Running. I managed {n} last week.', 'Runs: {n} last week, and the knee held.', 'I ran {n} times last week. Do not congratulate me.', 'Running: {n} last week. I want one more than that.'];
const RUN_M = ['{a} and {b} mornings have nothing before nine. 6:30 on both would make {m} this week.', 'The mornings without an early start are {a} and {b}. I will tell you the forecast the night before each.', '{a} at 6:30 and {b} at 7:00 would fit. That makes {m} for the week if both happen.'];
const RAIN_A = ['No running in this rain. I took the stairs at the office instead, all twelve floors, {n} times last week.', 'It has rained for {n} days. Stairs again this week.', 'The canal road is under water. Stairs, {n} times last week.'];
const RAIN_M = ['Then stairs on {a} and {b}, after lunch. I will ask you on Sunday how many it was.', 'Stairs on {a} and {b}. I will ask on both evenings whether they happened.'];
const PHYSIO_A = ['Physio exercises: I did them on {n} days out of seven.', 'The exercises: {n} evenings last week. The sheet says every day.', 'Physio: {n} days. Better than the week before.'];
const PHYSIO_M = ['Your note has clamshells, bridges and calf raises on the step, and the hip stretch after every site day. I will ask you each evening at 21:30 whether they are done.', 'I will ask each evening at 21:30. The note also says no running on consecutive days until April.'];
const FOOD_A = ['What do I cook on Sunday? I am tired of khichdi.', 'I want to cook something proper this weekend. What have I written down?', 'Sunday lunch. Give me a choice.'];
const FAMILY = [
  ['Baba', 'I should ring Baba. When does he pick up?', 'You usually ring him on Sunday mornings before ten, when he is back from his walk. I will remind you on Sunday at 9:15.'],
  ['Baba', 'Remind me to ask Baba whether he has seen the knee doctor. He will say it is only the cold.', 'I will remind you on Sunday at 9:15, before you ring him, with the question written out.'],
  ['Rohan', 'I owe Rohan a call. He does everything there and I only send opinions.', 'He answers after nine in the evening on weekdays. I will remind you on {day} at 21:10.'],
  ['Leena Mavshi', 'Leena Mavshi will want to know when I am coming next. I do not know yet.', 'Then there is nothing to tell her this week. I will ask you again next Sunday whether you have a date.'],
  ['Baba', 'Baba complains that I only ring when I am walking somewhere. This Sunday I sit down for it.', 'Sunday at 9:15 I will remind you, and tell you to sit down.'],
  ['Ketaki', 'Ketaki thinks I have gone quiet. She is right.', 'She wrote last on {last}. Shall I remind you on {day} evening to answer her before you open the laptop?'],
  ['Aditi', 'I have not spoken to Aditi since she moved. Put her somewhere in the week.', 'She is an hour behind nobody and works late. Saturday afternoon is when you last spoke. I will remind you on Saturday at 16:00.'],
  ['Rohan', 'Did Rohan say anything about the house this week?', 'Nothing from him since {last}. If he writes, you hear it within the hour, as you asked in January 2025.'],
  ['Baba', 'It is hot in Nagpur. I want to know that Baba is sitting inside at noon.', 'I will remind you on {day} at 12:30 to ring him at the hour when he should be inside.'],
];
const SMALL = [
  ['The lift was out again today. Four floors with the laptop and the drawing tube.', 'Mr Tambe usually writes to the flats when it is shut for service. He has not written this week. Do you want to be reminded to tell him?', 'No. He knows. Everybody has told him.'],
  ['I slept badly. The neighbours have a new dog.', 'Then nothing before nine tomorrow unless it is already fixed. It is not.', 'Good.'],
  ['I ate lunch at four today. That cannot go on.', 'I can tell you at one that it is one, every working day, as in January 2025. Shall I start again tomorrow?', 'Start again tomorrow.'],
  ['The office is freezing. They have set the air conditioning for the server and not for the people.', 'You keep a shawl in the bottom drawer for that. Shall I remind you in the morning to take the grey cardigan as well?', 'Yes. The grey one.'],
  ['Tejas has started bringing me tea without being asked. I am either a good boss or a frightening one.', 'He has brought it on the days after you answered his site messages the same evening. That is all I can see from here.', 'I will take that.'],
  ['I want to read thirty pages a day and I read three.', 'You once said: nothing about concrete after nine in the evening. I can tell you at nine that it is nine.', 'Tell me at nine. I will ignore you twice a week.'],
  ['The vegetable man has put his prices up again. Tomatoes at sixty.', 'You go on Saturday mornings. The market in Aundh was cheaper the last time you said so, in the rains.', 'Aundh on Saturday, then, if I am up.'],
  ['My back hurts from the site shoes.', 'You bought the insoles and they are still in the box by the door. I will remind you tomorrow at 7:30 to put them in.', 'Fine. Remind me.'],
];

const weekdayOf = (date) => dayName(date);
const hhmm = (iso) => iso.slice(11, 16);
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => (values[k] === undefined ? `{${k}}` : String(values[k])));
const deskAt = (date) => DESK.filter(([from]) => from <= date).pop()[1];
const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];

// The Calendar as the assistant would read it out, for the seven days after a conversation.
function eventLine(e) {
  const date = e.start.slice(0, 10);
  const league = /^League R(\d+)/.exec(e.title);
  const what = league ? `league night, round ${league[1]}` : e.title.replace(/^Site visit: /, 'the site visit at ').replace(/^Design review: /, 'the design review, ').replace(/^Peer review: /, 'the peer review of ');
  return `${weekdayOf(date)} the ${+date.slice(8, 10)}${ordinal(+date.slice(8, 10))} at ${hhmm(e.start)}, ${what}`;
}
function ordinal(d) { if (d % 100 >= 11 && d % 100 <= 13) return 'th'; return ['th', 'st', 'nd', 'rd'][d % 10] || 'th'; }

const MONEY_A = ['First of the month soon. What goes out?', 'Money. What is due?', 'Bills. Tell me the worst.'];
const EVENING_A = ['Which evening this week has nothing in it? I want one.', 'I need one evening with the telephone face down. Which?', 'Give me one free evening and guard it.'];
const WEATHER = {
  cold: ['It was nine degrees on the balcony this morning.', 'Then the thick socks for the site, and the flask. I will say so in the reminder the evening before.'],
  hot: ['Forty-one today. The site at noon was not a place for people.', 'Site visits before ten where you can choose. Where the hour is fixed, I will remind you of the cap and the water the evening before.'],
  rain: ['It rained sideways today. My shoes are on the balcony and will never dry.', 'The spare pair is under the bed in a bag. I will remind you in the morning to take the dry ones and a plastic cover for the drawings.'],
  mild: ['It is finally pleasant in the evenings. I walked home from the bus stop the long way.', 'Sunset is a little after six this week. If you leave the office by half past five you have the light for it.'],
};
const season = (date) => { const m = +date.slice(5, 7); return m === 12 || m <= 2 ? 'cold' : (m >= 3 && m <= 5 ? 'hot' : (m >= 6 && m <= 9 ? 'rain' : 'mild')); };
const and = (list) => list.join(', ').replace(/, ([^,]+)$/, ' and $1');

function buildConversations(rand, { events, pools, recipes }) {
  const out = [];
  HAND.forEach(([date, time, lines]) => out.push({ date, time, turns: lines.map((text, i) => ({ role: i % 2 === 0 ? 'user' : 'assistant', text })), by_hand: true }));
  // Days she is away or has no evening: the Nagpur trips.
  const away = [['2025-03-28', '2025-04-01'], ['2025-10-17', '2025-10-26'], ['2026-01-25', '2026-01-29']];
  const isAway = (d) => away.some(([a, b]) => d >= a && d <= b);
  const picker = (list) => { let bag = []; return () => { if (!bag.length) bag = rand.shuffle(list); return bag.pop(); }; };
  const next = { opener: picker(OPENERS), midweek: picker(MIDWEEK), closer: picker(CLOSERS), errand: picker(ERRANDS), pack: picker(PACK), small: picker(SMALL), family: picker(FAMILY), food: picker(FOOD_A), money: picker(MONEY_A), evening: picker(EVENING_A) };
  const lastFrom = {};
  const babaIn = new Set();
  // Each quarter: its Sundays, and Wednesdays in between until there are enough. The first quarter has seven
  // conversations with the four written by hand; the conversation of 12 January 2025 is its fourth.
  // A note of the Notes App holds at most 20,000 characters, which is about 3,600 words. That sets how many
  // conversations a quarter's note can hold.
  const WANT = { '2025-q1': 7, '2025-q2': 7, '2025-q3': 7, '2025-q4': 8, '2026-q1': 7, '2026-q2': 7 };
  const dates = [];
  for (const q of QUARTERS) {
    const from = q.id === '2025-q1' ? '2025-01-13' : q.from; const to = q.to < '2026-06-01' ? q.to : '2026-06-03';
    const sundays = []; const wednesdays = [];
    for (let d = from; d <= to; d = addDays(d, 1)) { if (isAway(d)) continue; if (weekday(d) === 0) sundays.push(d); if (weekday(d) === 3) wednesdays.push(d); }
    const have = q.id === '2025-q1' ? HAND.length : 0;
    // The last Sunday of the quarter is always one of them, so each note was last changed at its quarter's end.
    const lastSunday = sundays.pop();
    let mine = [lastSunday, ...rand.shuffle(sundays).slice(0, WANT[q.id] - have - 1)].map((d) => [d, 'week']);
    const more = rand.shuffle(wednesdays);
    while (mine.length + have < WANT[q.id] && more.length) mine.push([more.pop(), 'midweek']);
    dates.push(...mine);
  }
  dates.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  let open = []; // what she named last time and has not said is done
  for (const [date, kind] of dates) {
    const quarter = QUARTERS.find((q) => date >= q.from && date <= q.to);
    const lean = quarter.id === '2025-q1'; // its four conversations written by hand are long
    const time = `${kind === 'week' ? 21 : 22}:${String(rand.int(2, 48)).padStart(2, '0')}`;
    const turns = [];
    const say = (a, m) => { turns.push({ role: 'user', text: a }, { role: 'assistant', text: m }); };
    const week = events.filter((e) => e.start.slice(0, 10) > date && e.start.slice(0, 10) <= addDays(date, kind === 'week' ? 7 : 4));
    const day = (offset) => weekdayOf(addDays(date, offset));
    // 1. what is fixed
    const fixed = week.length ? `Fixed so far: ${week.map(eventLine).join('; ')}. Nothing else is in the Calendar${kind === 'week' ? ' from Monday to Sunday' : ' before Sunday'}.` : `Nothing is fixed in the Calendar ${kind === 'week' ? 'from Monday to Sunday' : 'before Sunday'}.`;
    say(kind === 'week' ? next.opener() : next.midweek(), fixed);
    // 2. what is left from last time
    if (open.length) {
      const done = open.filter(() => rand.chance(0.55)); const left = open.filter((x) => !done.includes(x));
      say(rand.pick(['Before the new things: what did I say last time that I have not done?', 'What is left over from last time?', 'Read me my own list from last time.']),
        `Last time you named ${and(open)}. You have not told me that ${open.length === 1 ? 'it is' : 'any of them is'} done.`);
      say(done.length ? `${and(done)[0].toUpperCase()}${and(done).slice(1)}: done.${left.length ? ` ${and(left)[0].toUpperCase()}${and(left).slice(1)}: not done.` : ' All of it, for once.'}` : 'None of it is done. Do not say anything.',
        left.length ? `Then ${and(left)} ${left.length === 1 ? 'stays' : 'stay'} on the list, and I will ask again on ${day(rand.int(2, 3))}.` : 'Then the list from last time is empty.');
    }
    open = [];
    // 3. work
    const visit = week.find((e) => /^Site visit/.test(e.title));
    const meeting = week.find((e) => /review|meeting|kick-off|handover|submission|Appraisal/i.test(e.title));
    const desk = deskAt(date);
    if (visit) {
      const vd = visit.start.slice(0, 10); const thing = next.pack();
      say(`For the site on ${weekdayOf(vd)}: remind me the evening before to pack ${thing}. And the boots are in the car, not in the flat.`,
        `On ${weekdayOf(addDays(vd, -1))} at 20:00: ${thing}, and the boots are in the car. Your checklist in Files says to check the revision letter at the gate and to write the visit note the same evening. Shall I ask you at 21:00 on ${weekdayOf(vd)} whether the note is written?`);
      say(rand.pick(['Ask me. I will be cross and I will write it.', 'Yes. If I say tomorrow, ask again.', 'Ask once. Not twice.']), `Once, on ${weekdayOf(vd)} at 21:00.`);
    }
    if (meeting) {
      const md = meeting.start.slice(0, 10); const start = hhmm(meeting.start);
      say(`${meeting.title} on ${weekdayOf(md)} at ${start}. I want the hour before it to read everything again.`,
        `I will remind you on ${weekdayOf(md)} at ${addMinutes(start, -75)} to shut the mail. Until then your desk work is ${desk}.`);
    }
    if (kind === 'week') {
      const mornings = rand.pick([['Monday', 'Tuesday', 'Wednesday'], ['Tuesday', 'Wednesday', 'Friday'], ['Monday', 'Wednesday', 'Friday']]);
      say(rand.pick([`The real work this week is ${desk}. I need three clear mornings for it.`, `I am behind on ${desk}. Which mornings are mine?`, `${desk[0].toUpperCase()}${desk.slice(1)}: I want it off my desk by Friday.`]),
        `${and(mornings)} mornings have nothing in the Calendar. I will remind you at 9:00 on each to shut the mail until one.`);
      if (!lean) say(rand.pick(['And if Nikhil walks in at ten with something urgent?', 'Nikhil will find me anyway.', 'Three mornings. I will be lucky to keep two.']),
        rand.pick(['Then you tell me which morning it cost, and I move the reminder to the next free one.', 'If one is lost, say so the same evening and I will look for another.', 'Tell me on the evening which ones held. I only count what you tell me.']));
    }
    // 4. who wrote
    const wrote = [];
    for (const [key, name] of Object.entries(PEOPLE)) {
      for (const [d, ...lines] of pools[key]) {
        if (d > date) continue;
        if (d <= addDays(date, -7)) { lastFrom[key] = d; continue; }
        lastFrom[key] = d;
        const first = lines[0];
        if (/chess/i.test(lines.join(' ')) || !first.startsWith('T:')) continue;
        wrote.push({ key, name, d, text: first.slice(3), answered: lines.some((l) => l.startsWith('A:')) });
      }
    }
    for (const w of wrote.slice(0, 2)) {
      const who = w.name.split(' from ')[0];
      say(rand.pick([`Did anything come from ${who} this week?`, `${who} wrote, I think. What was it?`, `Remind me what ${who} wanted.`]),
        `${w.name} wrote on ${weekdayOf(w.d)}: "${w.text}" ${w.answered ? 'You answered the same day.' : 'You have not answered.'}`);
      say(rand.pick(['Good. Then nothing is open there.', 'Then that is settled.', 'Fine. Leave it.']), 'Nothing is open there.');
    }
    // 5. the body: runs, stairs or physio
    if (kind === 'week') {
      const n = rand.int(1, 3); const a = rand.pick(['Tuesday', 'Wednesday']); const b = rand.pick(['Friday', 'Saturday', 'Sunday']);
      const month = +date.slice(5, 7); const year = +date.slice(0, 4);
      const values = { n: NUMBER[n], a, b, m: NUMBER[2] };
      if (year === 2026 && month >= 2 && month <= 3) say(fill(rand.pick(PHYSIO_A), { n: NUMBER[n + 2] }), rand.pick(PHYSIO_M));
      else if (year === 2025 && month >= 6 && month <= 9) say(fill(rand.pick(RAIN_A), { n: NUMBER[n + 1] }), fill(rand.pick(RAIN_M), values));
      else say(fill(rand.pick(RUN_A), values), fill(rand.pick(RUN_M), values));
    }
    // 6. errands
    for (let k = 0; k < (kind === 'week' ? 2 : 1); k += 1) {
      const [what, how] = next.errand();
      open.push(what.replace(/,.*$/, ''));
      say(rand.pick([`I keep not doing this: ${what}. When?`, `Still open: ${what}.`, `And ${what}. Find me a slot.`, `${what[0].toUpperCase()}${what.slice(1)}. I have said it three weeks running.`]), fill(how, { day: day(rand.int(1, 4)) }));
    }
    // 7. money at the turn of the month, a free evening, the weather
    if (+date.slice(8, 10) >= 25 || +date.slice(8, 10) <= 2) {
      say(next.money(), `Rent of 27,500 goes by standing order on the 1st. The electricity bill has ${rand.pick(['come and is due on the 15th', 'not come yet', 'come; it is higher than last month'])}. ${rand.pick(['Nothing else is due before the 10th.', 'The broadband is paid for the quarter.', 'The society maintenance is due with the quarter.'])}`);
    }
    if (kind === 'week' && rand.chance(0.6)) {
      const taken = new Set(week.filter((e) => hhmm(e.start) >= '17:00').map((e) => weekdayOf(e.start.slice(0, 10))));
      const free = ['Monday', 'Tuesday', 'Wednesday', 'Friday'].filter((d) => !taken.has(d));
      const one = rand.pick(free);
      say(next.evening(), `${one} has nothing after six, and nobody has asked for it. I will not put anything there unless you tell me to.`);
    }
    if (!lean && rand.chance(0.5)) { const [a, m] = WEATHER[season(date)]; say(a, m); }
    // 8. family, food, or something small
    const wantBaba = !babaIn.has(quarter.id);
    if (kind === 'week' || wantBaba) {
      let f = next.family();
      if (wantBaba) while (f[0] !== 'Baba') f = next.family();
      if (f[0] === 'Baba') babaIn.add(quarter.id);
      const key = Object.keys(PEOPLE).find((k) => PEOPLE[k].startsWith(f[0]));
      const last = key && lastFrom[key] ? `${weekdayOf(lastFrom[key])} ${dayMonth(lastFrom[key])}` : 'a day I have no record of';
      say(f[1], fill(f[2], { day: day(rand.int(1, 5)), last }));
    }
    const known = recipes.filter(([created]) => created <= date).map(([, title]) => title);
    if (kind === 'week' && !lean && known.length >= 2 && rand.chance(0.4)) {
      say(next.food(), `In your Notes there are: ${and(known)}. ${rand.pick(['You made the first of them last.', 'The last one is the quickest.', 'You have everything for the first but the coriander.'])}`);
    }
    if (!lean && rand.chance(kind === 'week' ? 0.6 : 0.9)) {
      const [a, m, a2] = next.small();
      say(a, m); turns.push({ role: 'user', text: a2 });
      turns.push({ role: 'assistant', text: rand.pick(['Noted.', 'Then that is how it is.', 'As you say.']) });
    }
    // 9. good night
    say(next.closer(), `Good night. ${rand.pick(['The first thing you hear from me tomorrow is at 9:00.', 'I will keep quiet until the first reminder.', 'Nothing from me before the first reminder.', `Tomorrow is ${day(1)}.`])}`);
    out.push({ date, time, turns });
  }
  out.sort((a, b) => (at(a.date, a.time) < at(b.date, b.time) ? -1 : 1));
  out.forEach((c) => {
    c.id = `conversation-${c.date}`;
    c.quarter = QUARTERS.find((q) => c.date >= q.from && c.date <= q.to).id;
    c.words = c.turns.reduce((n, t) => n + t.text.split(/\s+/).length, 0);
  });
  for (let i = 1; i < out.length; i += 1) if (out[i].date === out[i - 1].date) throw new Error(`two conversations on ${out[i].date}`);
  return out;
}

// One conversation as the note keeps it: a heading with the day and the time, then one line a turn.
const heading = (c) => `${longDate(c.date)} ${c.date.slice(0, 4)}, ${c.time}`;
const entry = (c) => `${heading(c)}\n\n${c.turns.map((t) => `${t.role === 'user' ? 'Anjali' : 'Me'}: ${t.text}`).join('\n')}`;
const SEPARATOR = '\n\n----\n\n';
// The six notes. Each was begun with the quarter's first conversation and last changed with its last one.
function conversationNotes(conversations) {
  return QUARTERS.map((q) => {
    const mine = conversations.filter((c) => c.quarter === q.id);
    const body = (list) => `${NOTE_HEAD}${SEPARATOR}${list.map(entry).join(SEPARATOR)}`;
    const first = mine[0]; const last = mine[mine.length - 1];
    if (body(mine).length > 20000) throw new Error(`the note for ${q.span} has ${body(mine).length} characters; the Notes App takes 20,000`);
    return { quarter: q, id: noteId(q), title: noteTitle(q), entries: mine.length, states: [[at(first.date, addMinutes(first.time, 35)), body([first])], [at(last.date, addMinutes(last.time, 35)), body(mine)]] };
  });
}

module.exports = { buildConversations, conversationNotes, entry, heading, noteId, noteTitle, QUARTERS, INSTRUCTION, INSTRUCTION_DATE, INSTRUCTION_TIME, INSTRUCTION_TURN, HAND, NOTE_HEAD, SEPARATOR, monthName, weekday };
