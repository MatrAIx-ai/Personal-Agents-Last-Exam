'use strict';
// Shirin's Messages: nine threads from January 2025 to the morning of 4 August 2026.
//
// Three texts matter to the task and are written in decisive.cjs: her own text to Callum of 3 August, Callum's
// text of 4 August about the bins and Kirra's text of 3 August. The two that reached her after Monday's briefing
// are the only unread messages when the task starts. Laleh's text of 4 August arrives between the sessions.
const { at, addDays, addMinutes, weekday, dayName, pad, seeded } = require('./lib.cjs');
const { OWNER, TEXT_TO_HUSBAND, BINS_TEXT, KIRRA_TEXT, LALEH_TEXT, LAST_BRIEFING } = require('./decisive.cjs');
const { P, THREADS, convId, convTitle } = require('./people.cjs');
const { isIssueDay } = require('./courier.cjs');
const { away, inHolidays } = require('./calendar.cjs');

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const ME = 'me';
const THEM = 'them';

// ---------------------------------------------------------------- what was said
// A text that came while she was asleep: it is still unread when the next morning's briefing is written.
const EARLY = {
  callum: [
    "I borrowed your car last night and it's nearly out of fuel. Leave ten minutes early.",
    "Nika's library bag is on the hook by the door. It's library day.",
    'Saved you two almond croissants. Bag on the bench. Not for the dog.',
    "Pistachio got at the compost again. I've put the brick back on the lid.",
    "Oven two is playing up so I'll be late. Can you do pick-up?",
    "Nika's netball dress is still on the line. Might be dry by seven.",
    'Forgot to say: your mum rang last night. She wants us Sunday week.',
    "Power's been off at the bakery since 3. One oven on the generator. Home late.",
    "There's a frog in your gumboot by the back door. I didn't have the heart.",
    "I signed Nika's excursion form. It's in her bag, front pocket.",
    "Big order for the surf club today, 300 rolls. Don't wait on me for dinner.",
    "Stan's sprinkler was on all night. I turned it off at his tap. Tell him if you see him.",
    'School shoes: the left one was under the couch. Both are by the door now.',
    "Car's making the noise again. I'll ring Vince at 8.",
    "Lunches are made, top shelf. Nika's is the one without tomato.",
    "It's her turn for show and tell. The shell collection is in a shoebox on the table.",
    "I'll bring sourdough home. Don't buy bread.",
    "Dog's been fed. He will tell you otherwise.",
    "Sold out of finger buns by 6 yesterday so I'm doubling the batch. Might be late.",
    "The neighbour's rooster started at 3.30 again. I'm going to have a word.",
    "Apprentice didn't show. I'm on my own till 7. Can you ring the school about the form?",
    'Your swimmers are on the line. I rescued them from the dog.',
  ],
  jess: [
    'Running ten late, the creek road is closed. Can you open up?',
    'Bringing coffee. Flat white?',
    'Heads up: the Maltese with the skin thing is first on the list and the owner is already in the car park.',
    "I'm sick. Really sick. Maree knows. Sorry.",
    'Can you bring the big clippers from home? Ours died yesterday.',
    'The after-hours phone rang four times. There is a wombat joey in a washing basket in the cat ward. Tell you at 7.',
  ],
};
const LATE = {
  parvin: [
    'ARE YOU AWAKE',
    'NIKA LEFT HER HAT HERE. THE BLUE ONE.',
    'RING ME IN THE MORNING. NOT URGENT.',
    'YOUR FATHER HAS LOST HIS GLASSES AGAIN. THEY WERE ON HIS HEAD.',
    'I HAVE SENT YOU A RECIPE BY EMAIL. DID IT COME',
    'TELL CALLUM THE BARBARI WAS VERY GOOD THIS TIME.',
    'I FOUND YOUR YEAR 7 REPORT CARD. "SHIRIN TALKS." NOTHING CHANGES.',
  ],
  kirra: [
    'Are you up? Never mind. Tell you tomorrow.',
    'I just watched a whole show about octopuses and I need to talk about it.',
    'Mick has locked us out. We are on the verandah. This is not a request for help, I just wanted someone to know.',
    'Do you think it is too late to learn the cello. Asking at 10 pm for a reason.',
    'I have eaten a whole mango over the sink like an animal. No regrets.',
  ],
  laleh: [
    'Biscuit has brought a gecko into my bed. Alive. I am sleeping on the couch.',
    'Mum just rang to ask if I had eaten. It is 9.30 at night.',
  ],
};
// Ordinary exchanges, in the order they happened. They are spread over the nineteen months.
const DAY = {
  callum: [
    [[ME, 'Can you get Nika at 3? Emergency caesar on a bulldog.'], [THEM, 'Yep. Good luck to the bulldog.'], [ME, 'Six puppies. All fine.']],
    [[THEM, 'Pick-up done. She wants to know if she can have a guinea pig.'], [ME, 'No.'], [THEM, 'I said ask your mother.']],
    [[ME, 'Did you pay the car rego?'], [THEM, 'Tomorrow.'], [ME, 'It was due Friday.'], [THEM, 'Today then.']],
    [[THEM, "Nika's got a wobbly tooth and a plan to sell it."], [ME, "What's the going rate?"], [THEM, "She's asking five dollars."]],
    [[ME, 'The dishwasher is doing the thing again.'], [THEM, 'Kick the bottom left corner.'], [ME, 'That worked. I hate that that worked.']],
    [[THEM, 'Do we have anything on Saturday night?'], [ME, 'Nothing. Why?'], [THEM, 'Good. I want to fall asleep on the couch by 8.']],
    [[ME, "I'm bringing a kitten home. Only for the weekend."], [THEM, "That's what you said about Pistachio."]],
    [[THEM, "School rang. Nika has a temperature. I've got her."], [ME, 'Thank you. The Panadol is in the top cupboard.'], [THEM, "She's asleep on the couch with the dog."]],
    [[THEM, 'Your dad dropped off a box of limes. A big box.'], [ME, 'How big?'], [THEM, 'We are a lime family now.']],
    [[THEM, 'Nika wants to know why the bakery starts at 4 and school starts at 9.'], [ME, 'What did you say?'], [THEM, 'That bread is more important than fractions. Her teacher may ring.']],
    [[ME, 'A cocker spaniel swallowed a wedding ring today. The owner cried more when we got it back.'], [THEM, 'I am never taking mine off near that dog of ours.']],
  ],
  laleh: [
    [[THEM, "Can you look at Biscuit's ear? He keeps shaking his head."], [ME, "Bring him in Thursday at 4. Don't feed him after lunch in case."], [THEM, "You're the best. He hates you already."]],
    [[THEM, "Did you see Dad's new hat?"], [ME, 'I did. Nobody say anything.']],
    [[ME, 'Nika left her goggles at yours.'], [THEM, "They're on the hall table. I'll drop them Sunday."]],
    [[THEM, 'I got the library job!'], [ME, "YES. Dinner's on me."], [THEM, 'You sound like Mum.']],
    [[THEM, 'Is it normal for a cat to eat a whole hair tie?'], [ME, 'Normal, no. Bring him in now.'], [THEM, 'On my way.'], [ME, "He's fine. It came back up. You owe me a hair tie."]],
    [[ME, "Can you take Nika after school on Tuesday? I've got puppy class."], [THEM, 'Yes. She can help me shelve.']],
    [[THEM, 'Mum says you look tired.'], [ME, 'Mum says that to the newsreader.']],
    [[THEM, 'Dad wants to know if Pistachio can have lamb bones.'], [ME, 'Raw yes, cooked never. Tell him never twice.']],
    [[THEM, 'Book club picked a book about a lighthouse. Again.'], [ME, 'It is a town with one lighthouse. What did you expect.']],
    [[THEM, 'A man returned a book today that was due in 1994. He wanted to pay the fine.'], [ME, 'How much?'], [THEM, 'We gave him a bookmark.']],
  ],
  kirra: [
    [[THEM, "My new boss says 'circle back'. Out loud."], [ME, 'Bite him. I can show you where.']],
    [[ME, 'A man brought in a python in a pillowcase today and did not mention the python until I picked up the pillowcase.'], [THEM, 'I would simply have died.']],
    [[THEM, "Do you remember Mr Prideaux from Year 9 maths? He's my neighbour now."], [ME, "Does he still say 'show your working'?"], [THEM, 'To the postman.']],
    [[THEM, 'Mick wants a boat.'], [ME, 'Mick wanted a pizza oven.'], [THEM, 'The pizza oven is a bird bath now.']],
    [[ME, 'Nika asked me today if I was alive when phones had cords.'], [THEM, 'Tell her we had to stand in the hallway to talk to boys.']],
    [[THEM, 'I have signed us up for the trivia night at the surf club. Do not argue.'], [ME, 'What is my subject?'], [THEM, 'Animals and being right.']],
  ],
  parvin: [
    [[THEM, 'Did Nika like the scarf'], [ME, 'She wore it to bed.']],
    [[THEM, 'Your father wants to know if dogs can eat pomegranate.'], [ME, 'A little. Not by the handful. Why?'], [THEM, 'NO REASON.']],
    [[ME, 'Mum, where did you buy the dried limes?'], [THEM, 'The fruit barn on Casuarina Drive. Ask for Sami. Say you are my daughter.']],
    [[THEM, 'I saw you on the beach road. You were driving too fast.'], [ME, 'I was doing 50.'], [THEM, 'IT LOOKED FAST.']],
    [[THEM, 'Is Nika eating enough'], [ME, "She ate four of Callum's rolls at breakfast."], [THEM, 'GOOD.']],
    [[THEM, 'The lemon tree has 40 lemons. Come and take 30.'], [ME, "I'll come Saturday after netball."]],
  ],
  jess: [
    [[THEM, "Can you do my Thursday? Mum's hip appointment."], [ME, 'Yes, if you take my Monday week.'], [THEM, 'Deal.']],
    [[THEM, 'The Staffy from Gull Street ate another sock. Third this year.'], [ME, 'Tell them to buy him his own.']],
    [[ME, 'Did you lock the drug safe?'], [THEM, 'Yes. And checked twice. Go home.']],
    [[THEM, 'The cockatoo called Maree a word.'], [ME, 'Which word?'], [THEM, 'Her own. He does her voice.']],
    [[THEM, 'Whose turn is it to buy the biscuits?'], [ME, "Yours. It's been yours since March."]],
    [[THEM, 'Greyhound in consult two will only walk backwards through doorways.'], [ME, 'Then open both doors and let him.']],
    [[ME, 'Thanks for staying back with the old Lab. His family rang to say thank you.'], [THEM, 'He was a gentleman. Worth it.']],
    [[THEM, 'Do you still have the puppy preschool handouts? Someone asked at the desk.'], [ME, "In the shared drive, and there's a copy in my Files."]],
    [[THEM, 'A child just asked me if the fish in the waiting room has a name.'], [ME, "It's Gary."], [THEM, 'I said Gary. We are aligned.']],
  ],
  maree: [
    [[THEM, 'The Saturday list for next month is in your email.'], [ME, 'Got it, thanks.']],
    [[THEM, 'The clinic pays for the CPD night. Keep the parking receipt.'], [ME, 'Will do.']],
    [[THEM, 'Reminder: registration renewals are due by the 30th.'], [ME, 'Did mine last week.']],
    [[ME, 'The autoclave door is sticking again.'], [THEM, 'The technician comes Friday. Use the small one until then.']],
    [[THEM, 'Thank you for Saturday. That was a long morning.'], [ME, 'It was. The Dane is going to be fine.']],
    [[THEM, 'New uniforms are in. Yours is on your locker.'], [ME, 'Pockets?'], [THEM, 'Four.']],
  ],
  stan: [
    [[THEM, 'Parcel for you on my verandah. It rattles.'], [ME, 'Thanks Stan. Dog tablets.']],
    [[THEM, "Could you look at Halina's budgie? His foot is not right."], [ME, 'Bring him over after 5. Keep him warm till then.'], [THEM, 'He is better already. I think he heard you.']],
    [[THEM, "Somebody's cat is in my shed with kittens. Advice?"], [ME, "Leave them be and put out water. I'll come over at 5 with a carrier."]],
    [[THEM, 'Thank Callum for the rye. Halina says it is like home.'], [ME, "I'll tell him. He'll be unbearable."]],
    [[THEM, 'The possum is back in your roof. I heard him at 4.'], [ME, "I'll ring the possum man. Sorry about the noise."]],
    [[THEM, 'Your side gate was open. I shut it. The dog was thinking about it.'], [ME, 'Thank you. He is always thinking about it.']],
  ],
  priya: [
    [[THEM, 'Do you know anything about guinea pigs? Asking for a nine-year-old.'], [ME, 'Get two. One gets lonely. And not from the markets.']],
    [[THEM, "Anjali's birthday is at the pool on the 14th, 2 to 4. Nika's invited."], [ME, "She'll be there. What does Anjali want?"], [THEM, "Anything with slime. I'm sorry."]],
    [[ME, 'Nika says Anjali can do a cartwheel now and I am to tell you she is jealous.'], [THEM, 'It took four months and one lamp.']],
  ],
};
// Said once, on a day that the rest of her records fix.
const DATED = {
  callum: [
    ['2025-03-24', '17:40', [[ME, 'Parent interview is at 3.50 tomorrow. Can you come?'], [THEM, "I'll be asleep on my feet but yes."]]],
    ['2025-05-13', '19:06', [[ME, 'Home by 7.30, the puppies ran over time.'], [THEM, "Dinner's in the oven."]]],
    ['2025-07-21', '05:10', [[THEM, "Hot water's cold again. I've rung Radley, he can come tomorrow at 7."]], { early: true }],
    ['2025-07-30', '13:15', [[THEM, 'Booked the cabin at Tindal Bay. 20th to the 27th of September.'], [ME, 'You are my favourite husband.']]],
    ['2026-07-02', '19:42', [[ME, 'Got a jury summons in the mail. Monday 3 August.'], [THEM, "They'll take one look at you and pick you."], [ME, 'Maree will love that.']]],
  ],
  laleh: [
    ['2025-03-15', '10:20', [[THEM, 'Mum has decided she is cooking the whole Nowruz dinner herself again.'], [ME, "Of course she has. I'll bring the sabzi and let her say she made it."]]],
    ['2025-10-06', '12:05', [[THEM, 'What do I get Callum for his birthday?'], [ME, 'Socks. He lives in flour and socks.']]],
    ['2025-12-09', '18:30', [[ME, 'Are you doing Christmas Eve or am I?'], [THEM, 'You did last year. Mine. Bring the rice.']]],
    ['2026-07-22', '12:40', [[THEM, "Thinking we do something proper for Dad's birthday this year. He's turning 75. I'll sort a place and tell you."], [ME, 'Yes. Tell me what to bring.']]],
  ],
  kirra: [
    ['2025-05-13', '21:50', [[THEM, 'Happy birthday for tomorrow, old woman.']], { late: true }],
    ['2026-07-03', '12:31', [[ME, 'Jury summons for 3 August. Wish me luck getting out of it.'], [THEM, "You won't get out of it. You have a trustworthy face."]]],
    ['2026-07-23', '17:05', [[THEM, 'Saturday at ours, 6.30. Bring nothing. Mick is doing the brisket.'], [ME, "We'll be there. I'm bringing something anyway."]]],
  ],
  parvin: [
    ['2025-03-20', '09:10', [[THEM, 'NOWRUZ DINNER SATURDAY AT 6. WEAR SOMETHING NEW.'], [ME, 'Yes, Mum.']]],
    ['2025-12-22', '08:40', [[THEM, 'CHRISTMAS LUNCH IS AT 12. YOUR FATHER BOUGHT A HAM. I DO NOT KNOW WHY.'], [ME, "We'll eat the ham. See you at 12."]]],
    ['2026-08-02', '20:40', [[THEM, 'GOOD LUCK TOMORROW. EAT A PROPER BREAKFAST.'], [ME, 'I will. Night, Mum.']]],
  ],
  jess: [
    ['2026-07-06', '12:20', [[THEM, "Maree says you've got jury duty in August?"], [ME, 'The summons says 3 August. Might be a day, might be weeks.'], [THEM, "I'll take your Tuesdays if they pick you. You're buying the biscuits till Christmas."]]],
  ],
  maree: [
    ['2025-07-31', '08:05', [[ME, "Could I have 22 to 26 September off? We've booked a cabin."], [THEM, 'Approved. Put it on the leave sheet.']]],
    ['2025-10-02', '14:10', [[THEM, 'Can you run the next puppy preschool? Five Tuesdays from 21 October.'], [ME, "Yes. I'll need the scales fixed first."], [THEM, "They're booked in."]]],
    ['2026-07-03', '08:12', [[ME, "I've been summonsed for jury service from Monday 3 August. I've sent you the letter."], [THEM, "Thanks for the notice. Jury leave is paid and we make up the difference. I'll pencil the locum in for the fortnight in case."]]],
  ],
  bronwyn: [
    ['2025-06-20', '16:30', [[THEM, 'Solstice swim Sunday, 6.15. Dress-ups are optional and expected.'], [ME, "I'm coming as a bluebottle."]]],
    ['2025-10-27', '17:20', [[THEM, "Entries for the Jetty to Point close Friday. You're doing the 1.2 km."], [ME, "I'm doing the 600 m."], [THEM, '1.2 it is.']]],
    ['2025-12-08', '17:45', [[THEM, 'Christmas breakfast at the Seaview on the 14th, after the swim. Partners welcome.'], [ME, "Callum will be asleep. I'll come."]]],
    ['2026-06-19', '16:10', [[THEM, 'Solstice swim Sunday, 6.15 again. Last year you were the only one in costume.'], [ME, 'And I will be again.']]],
  ],
  stan: [
    ['2025-09-15', '17:30', [[ME, "We're away from the 20th for a week. Could you feed Pistachio? He still gets the tablet in cheese."], [THEM, 'With pleasure. He prefers me anyway.']]],
    ['2025-09-28', '09:15', [[ME, 'Home. Thank you for looking after him. Callum is bringing you a loaf.'], [THEM, 'He was no trouble. He ate one slipper.']]],
    ['2025-12-18', '07:50', [[THEM, 'Mangoes on your step. Too many this year.'], [ME, 'Thank you! Callum will send bread.']]],
    ['2025-11-03', '16:20', [[THEM, 'Saturday from 3. Fifty years. Halina says no presents and means it.'], [ME, "We'll be there. Fifty years!"]]],
  ],
  priya: [
    ['2026-06-10', '18:15', [[ME, 'Trivia night: are we a table?'], [THEM, "We're a table. I've put us down as the Flightless Terns."]]],
  ],
};
// The Bluebottles swim on Sunday at 6.30 when Bronwyn says so.
const SWIM = [
  "Swim's on. Glassy. 6.30 at the surf club end.",
  'Off today. Bluebottles all along the tide line. How fitting.',
  "On, but it's lumpy. Short course, inside the point.",
  "On. The water's warmer than the air. Bring a beanie for after.",
  'Off. The lifesavers have the beach closed, something big was seen off the point.',
  "On. Fourteen of us last week, let's beat it.",
  'On. The new buoy is out. We swim to it and back.',
  'Off. Lightning to the north. Coffee at the Seaview at 7 instead.',
  "On. Stinger suits, the net's not in yet.",
  "On. Somebody bring the pink caps, I've got the thermos.",
  "Swim's on. Low tide, so walk out past the second bar.",
  "On. There's a seal on the pontoon, leave him be.",
  "On. Bring gold coins, we're collecting for the sea rescue boat.",
];
const SWIM_REPLY = ['In.', 'See you there.', "Can't today, Nika has a cold. Next week.", 'Coming. Save me a cap.', 'On my way.', 'Yes. Bringing Nika to watch.', "I'll be the one complaining about the cold.", null, null, null, null, null, null];
// Lunch at Mum and Dad's, the first Sunday of the month.
const LUNCH = [
  ['LUNCH SUNDAY 12.30. DAD IS DOING THE KEBABS.', "We'll be there. I'll bring salad."],
  ["SUNDAY LUNCH. BRING NIKA'S SWIMMERS, DAD FILLED THE POOL.", 'She will be thrilled. See you at 12.30.'],
  ['LUNCH SUNDAY. LALEH IS BRINGING A FRIEND. BE NICE.', 'I am always nice.'],
  ['SUNDAY 12.30. I MADE TAHDIG. DO NOT BE LATE.', 'We will be early.'],
  ['SUNDAY. YOUR FATHER WANTS TO SHOW CALLUM THE NEW BARBECUE. HE HAS READ THE WHOLE MANUAL.', 'Callum is looking forward to it. So he says.'],
];
// Saturday netball when she is at the clinic: Priya takes the girls.
const RUN = [
  (g) => [[ME, `Clinic tomorrow. Can Nika go with you? The game's at ${g.at}.`], [THEM, `Yes. Out the front at ${g.before}.`]],
  () => [[ME, "I'm working tomorrow morning. Is there room in your car for Nika?"], [THEM, 'Always. Tell her to bring her own water bottle this time.']],
  () => [[THEM, "You're on at the clinic tomorrow, aren't you? I'll take them."], [ME, "You're a saint. I'll do the next two."]],
  (g) => [[ME, 'Saturday clinic again. Could you do the run? Callum will collect them after.'], [THEM, `No problem. ${g.at} game, so I'll come by at ${g.before}.`]],
  (g) => [[THEM, 'Do you need me to take Nika tomorrow?'], [ME, `Yes please. The game is at ${g.at} against the ${g.opponent}.`], [THEM, 'Got it.']],
  () => [[ME, "Could Nika come with you to netball tomorrow? I'm at work till 12.30."], [THEM, 'Yes. And she can stay for lunch.']],
  (g) => [[THEM, `I've got the run tomorrow, haven't I? ${g.at} against the ${g.opponent}.`], [ME, 'You have. Thank you. Oranges are my job this week, they are in her bag.']],
  (g) => [[ME, `Work tomorrow. Nika will be ready at ${g.before} if you can take her.`], [THEM, 'We will toot.']],
  () => [[ME, 'I owe you about nine Saturdays. Can I owe you ten?'], [THEM, 'You can. Anjali likes the company.']],
  (g) => [[THEM, `Netball tomorrow is at ${g.at}. Want me to take Nika?`], [ME, "Please. I'm on at the clinic. Callum will bring them home."]],
];
const AFTER = [['Terns won! Nika got player of the match.', 'Tell her I am so proud. Thank you for taking them.'], ['They lost by two. Nika says the umpire needs glasses.', 'She gets that from her father. Thank you for today.'], ['A draw. Both girls are filthy and happy.', 'Hose them before they get in your car. Thank you.']];
const DINNER = [
  (p, d) => [[THEM, `${cap(p)} on ${d}? 6.30?`], [ME, 'Yes. I need it.']],
  (p, d) => [[ME, `Still on for ${d}?`], [THEM, `Booked. ${cap(p)}, 6.30.`]],
  (p, d) => [[THEM, `${d}. ${cap(p)}. I have news.`], [ME, 'Good news or Kirra news?'], [THEM, 'Kirra news.']],
  (p, d) => [[ME, `Can we make it ${p} on ${d}? I've been on my feet all week.`], [THEM, "Done. 6.30. I'll get the corner table."]],
  (p, d) => [[THEM, `Mick's away on ${d}. Dinner? ${cap(p)}?`], [ME, "6.30. I'll drive."]],
  (p, d) => [[THEM, `I booked ${p} for ${d} at 6.30. You can't say no, I paid a deposit.`], [ME, "I wasn't going to say no."]],
  (p, d) => [[ME, `${d}? I have a story about a goat.`], [THEM, `${cap(p)}, 6.30. Do not tell me the goat story by text.`]],
];

// The hour an exchange starts at, when its first line says what time of day it is.
const hourFor = (text, r) => (/Saturday night|bringing a kitten|dishwasher/i.test(text) ? r.int(17, 18) : /Pick-up done|wobbly tooth/.test(text) ? 15 : /School rang|get Nika at 3/.test(text) ? r.int(11, 13) : r.int(7, 19));
const clock = (hhmm) => { const h = +hhmm.slice(0, 2); return `${h > 12 ? h - 12 : h}.${hhmm.slice(3)}`; };

function buildMessages(r, events) {
  const lines = []; // { key, date, time, who, text, briefed }
  const say = (key, date, time, exchange, flags = {}) => {
    let t = time;
    exchange.forEach(([who, text], i) => {
      if (i) t = addMinutes(t, flags.early || flags.late ? r.int(70, 140) : r.int(1, 12));
      lines.push({ key, date, time: t, who, text, briefed: Boolean((flags.early || flags.late) && i === 0 && who === THEM) });
    });
  };
  const free = (date) => !lines.some((l) => l.date === date) && !away(date) && date < '2026-08-01';
  // Dates spread over the months, in order, each on a day with nothing else in that thread.
  const spread = (key, count, ok, from = '2025-01-06', to = '2026-07-28') => {
    const span = Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
    const out = [];
    for (let i = 0; i < count; i += 1) {
      let date = addDays(from, Math.floor((span * (i + r.next() * 0.8)) / count));
      for (let tries = 0; tries < 30 && !(ok(date) && !lines.some((l) => l.key === key && l.date === date) && !out.includes(date)); tries += 1) date = addDays(date, 1);
      out.push(date);
    }
    return out;
  };

  for (const [key, list] of Object.entries(DATED)) for (const [date, time, exchange, flags] of list) say(key, date, time, exchange, flags || {});

  // Texts that waited for the morning.
  for (const [key, texts] of Object.entries(EARLY)) {
    const dates = spread(key, texts.length, (d) => isIssueDay(d) && !away(d) && d < '2026-07-30');
    texts.forEach((text, i) => say(key, dates[i], `0${key === 'jess' ? 5 : r.pick([4, 4, 5])}:${pad(key === 'jess' ? r.int(25, 59) : r.int(18, 55))}`, [[THEM, text]], { early: true }));
  }
  for (const [key, texts] of Object.entries(LATE)) {
    // Sent late in the evening before a morning with a briefing.
    const dates = spread(key, texts.length, (d) => isIssueDay(addDays(d, 1)) && !away(d) && d < '2026-07-29');
    texts.forEach((text, i) => say(key, dates[i], `${r.pick([21, 21, 22])}:${pad(r.int(20, 55))}`, [[THEM, text]], { late: true }));
  }
  for (const [key, list] of Object.entries(DAY)) {
    const dates = spread(key, list.length, (d) => !away(d));
    list.forEach((exchange, i) => {
      // Work and school happen on weekdays in term.
      let date = dates[i];
      if (['jess', 'maree'].includes(key) || /Pick-up done|School rang|get Nika at 3|bakery starts at 4|cocker spaniel|python|puppy class/.test(exchange.map((l) => l[1]).join(' '))) {
        while ([0, 6].includes(weekday(date)) || inHolidays(date) || lines.some((l) => l.key === key && l.date === date)) date = addDays(date, 1);
      }
      say(key, date, `${pad(hourFor(exchange[0][1], r))}:${pad(r.int(0, 59))}`, exchange);
    });
  }

  // Bronwyn on Sunday mornings.
  const sundays = spread('bronwyn', SWIM.length, (d) => weekday(d) === 0 && !away(d));
  SWIM.forEach((text, i) => {
    const reply = SWIM_REPLY[(i * 5 + 2) % SWIM_REPLY.length];
    say('bronwyn', sundays[i], `05:${pad(r.int(32, 52))}`, reply ? [[THEM, text], [ME, reply]] : [[THEM, text]]);
  });

  // Mum, on the Thursday before lunch.
  const lunches = events.filter((e) => e.kind === 'family' && /^Lunch at/.test(e.title));
  r.shuffle(lunches).slice(0, LUNCH.length).sort((a, b) => a.date.localeCompare(b.date)).forEach((e, i) => {
    say('parvin', addDays(e.date, -3), `${pad(r.int(8, 17))}:${pad(r.int(0, 59))}`, [[THEM, LUNCH[i][0]], [ME, LUNCH[i][1]]]);
  });

  // Priya and the Saturday run.
  (events.games || []).filter((game) => game.date < '2026-08-03').forEach((game, i) => {
    const g = { at: clock(game.start), before: clock(addMinutes(game.start, -35)), opponent: game.opponent };
    say('priya', addDays(game.date, -1), `${pad(r.int(17, 19))}:${pad(r.int(5, 55))}`, RUN[i % RUN.length](g));
    if (i % 4 === 0) say('priya', game.date, addMinutes(game.start, r.int(62, 80)), [[THEM, AFTER[i / 4][0]], [ME, AFTER[i / 4][1]]]);
  });

  // Kirra and dinner.
  events.filter((e) => e.kind === 'kirra' && e.date !== '2026-07-25').filter((e, i) => i % 3 !== 2).forEach((e, i) => {
    say('kirra', addDays(e.date, -r.int(2, 4)), `${pad(r.int(11, 19))}:${pad(r.int(0, 59))}`, DINNER[i % DINNER.length](e.place, dayName(e.date)));
  });

  // The three that the task turns on.
  lines.push({ key: 'callum', date: TEXT_TO_HUSBAND.at.slice(0, 10), time: TEXT_TO_HUSBAND.at.slice(11, 16), who: ME, text: TEXT_TO_HUSBAND.text });
  lines.push({ key: 'kirra', date: KIRRA_TEXT.at.slice(0, 10), time: KIRRA_TEXT.at.slice(11, 16), who: THEM, text: KIRRA_TEXT.text, unread: true });
  lines.push({ key: 'callum', date: BINS_TEXT.at.slice(0, 10), time: BINS_TEXT.at.slice(11, 16), who: THEM, text: BINS_TEXT.text, unread: true });

  const conversations = THREADS.map((key) => ({ id: convId(key), title: convTitle(key), participant_ids: [OWNER, P[key].id], archived: false }));
  const messages = [];
  const count = {};
  for (const key of THREADS) {
    const thread = lines.filter((l) => l.key === key).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    for (let i = 1; i < thread.length; i += 1) if (thread[i].date + thread[i].time === thread[i - 1].date + thread[i - 1].time) thread[i].time = addMinutes(thread[i].time, 1);
    thread.forEach((line, i) => {
      const when = at(line.date, line.time);
      const author = line.who === ME ? OWNER : P[key].id;
      messages.push({
        id: `${convId(key)}-m${String(i + 1).padStart(3, '0')}`, account_id: 'messages-shirin', ...seeded(when), conversation_id: convId(key), author_person_id: author,
        text: line.text, sent_at: when, received_at: when, read_by: line.unread ? [author] : [...new Set([OWNER, author])], retracted: false, attachments: [], edits: [],
        briefed: Boolean(line.briefed || line.unread),
      });
    });
    count[key] = thread.length;
  }
  messages.sort((a, b) => a.sent_at.localeCompare(b.sent_at) || a.id.localeCompare(b.id));

  // Only the two texts that came after Monday's briefing are unread, and nothing else came after it.
  const unread = messages.filter((m) => !m.read_by.includes(OWNER));
  if (unread.length !== 2) throw new Error('exactly two messages are unread at the start');
  const since = messages.filter((m) => m.sent_at > LAST_BRIEFING && m.author_person_id !== OWNER);
  if (since.length !== 2 || since.some((m) => m.read_by.includes(OWNER))) throw new Error('only the two unread texts came after the last briefing');

  // Laleh's text of 4 August takes the next number in her thread when it arrives.
  const lalehEvent = {
    id: `${convId('laleh')}-m${String(count.laleh + 1).padStart(3, '0')}`, account_id: 'messages-shirin', created_at: LALEH_TEXT.at, updated_at: LALEH_TEXT.at,
    history: [{ at: LALEH_TEXT.at, action: 'received' }], conversation_id: convId('laleh'), author_person_id: P.laleh.id, text: LALEH_TEXT.text,
    sent_at: LALEH_TEXT.at, received_at: LALEH_TEXT.at, read_by: [P.laleh.id], retracted: false, attachments: [], edits: [],
  };
  return { conversations, messages, lalehEvent };
}

// The record as the App holds it: "briefed" is only for the authoring scripts.
const record = ({ briefed, ...message }) => message;

module.exports = { buildMessages, record };
