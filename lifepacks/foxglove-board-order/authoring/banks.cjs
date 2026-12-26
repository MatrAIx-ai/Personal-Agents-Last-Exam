'use strict';
// Ordinary conversation for the history. None of it bears on the task.
//
// Each conversation has topics. A topic has openers and replies: build-workspace.cjs picks a topic, an opener from one
// speaker and one or two replies from others, and fills the {slots} from FILL. A text may appear at most three times in
// one conversation, and an opener only once.
//
// Rules for this file, checked by the builder: no text contains "drive" (a search for it must find only the September 10
// promise and the rota), and nothing here says who took the team anywhere or who is owed White.

const FILL = {
  dish: ['pierogi', 'bigos', 'golabki', 'barszcz', 'kotlety', 'zurek', 'placki', 'nalesniki', 'sernik', 'makowiec', 'chicken soup', 'stuffed peppers', 'apple cake', 'cabbage soup', 'mushroom pierogi', 'potato pancakes'],
  kid: ['Zosia', 'Kuba'],
  shop: ['the Strip District', 'Giant Eagle', 'the Polish deli on Butler', 'Aldi', 'the farmers market', 'Costco', 'the Lebanese bakery', 'the pharmacy', 'the hardware store', 'Target'],
  show: ['the baking show', 'that Danish detective series', 'the gardening program', 'the quiz show', 'Jeopardy', 'the Polish soap', 'the nature documentary', 'the cooking competition'],
  weatherline: ['Freezing rain all morning', 'Sun finally', 'Snow on the porch again', 'So humid I can barely breathe', 'Wind took the recycling bin down the street', 'Fog so thick I could not see the bridge', 'Thunderstorm knocked the lights out for an hour', 'First frost on the windows', 'Ice on every sidewalk', 'Warm like June today', 'Hail for five minutes, then sun', 'Rain, rain and more rain'],
  appt: ['cardiology check', 'eye appointment', 'blood work', 'podiatrist', 'hearing test', 'physical therapy', 'flu shot', 'dentist', 'knee follow-up', 'annual physical'],
  weekday: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  time: ['9:15', '10:00', '10:40', '11:30', '1:15', '2:00', '2:45', '3:30', '4:10'],
  room: ['104', '112', '118', '201', '207', '215', '220', '301', '305'],
  unit: ['3', '4', '5', '6', '7', '8', '9', '10'],
  task: ['midterm grades', 'placement scores', 'attendance sheets', 'final grades', 'progress reports', 'syllabus updates', 'book requests', 'workshop sign-ups', 'student surveys'],
  topic: ['phrasal verbs', 'job interviews', 'the present perfect', 'small talk', 'reading a lease', 'doctor visits', 'filling out forms', 'past continuous', 'conditionals', 'reported speech', 'writing emails', 'pronunciation', 'bus schedules', 'opening a bank account', 'parent-teacher meetings'],
  country: ['Ukraine', 'Afghanistan', 'Guatemala', 'Syria', 'Nepal', 'Congo', 'Venezuela', 'Bhutan', 'Haiti', 'Eritrea'],
  park: ['Frick Park', 'North Park', 'Raccoon Creek', 'Settlers Cabin', 'Hartwood Acres', 'Boyce Park', 'McConnells Mill', 'Moraine', 'Riverview Park', 'Schenley Park', 'Deer Lakes', 'Mingo Creek'],
  trail: ['the Lower Falls loop', 'the ridge trail', 'the long loop', 'the creek trail', 'the blue blazes', 'the lake circuit', 'the hollow trail', 'the overlook path', 'the orange loop', 'the old rail trail'],
  miles: ['4', '5', '6', '7', '8', '9', '10'],
  hour: ['8:00', '8:30', '9:00', '9:30', '10:00'],
  snack: ['clementines', 'trail mix', 'pierogi from last night', 'granola bars', 'hot tea', 'banana bread', 'cheese sandwiches', 'peanut butter cookies', 'apples', 'chocolate'],
  animal: ['a heron', 'two deer', 'a fox', 'a pileated woodpecker', 'a snapping turtle', 'wild turkeys', 'a red-tailed hawk', 'a garter snake'],
  opening: ['Caro-Kann', 'Najdorf', 'London', 'Catalan', 'Scandinavian', 'Grunfeld', 'Ruy Lopez', 'Italian', 'Dutch', 'English', 'Pirc', 'Nimzo', 'Benoni', 'French', 'Kings Indian', 'Slav', 'Vienna', 'Petroff'],
  move: ['the knight jump', 'the h-pawn push', 'a quiet rook move', 'the queen sac', 'a bishop retreat', 'pawn to f5', 'castling long', 'the exchange sac', 'the rook lift', 'a zwischenzug'],
  event: ['the Pittsburgh Open', 'the Erie rapid', 'the Wheeling Swiss', 'the club championship', 'the Labor Day blitz', 'the winter quads', 'the Cleveland rapid', 'the spring Swiss', 'the Morgantown open'],
  month: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November'],
  book: ['the endgame manual', 'the Dvoretsky book', 'the puzzle book', 'Silman', 'the Capablanca biography', 'the pawn structure book', 'the Tal book', 'the rook endings book'],
  shift: ['nights', 'days', 'a double', 'the early shift', 'weekend nights', 'three twelves'],
  carline: ['battery died in the cold', 'the check engine light is back', 'flat tire on Liberty Avenue', 'the mechanic says brakes', 'the car is in the shop until Friday', 'my car needs an inspection', 'the windshield cracked', 'the heater quit', 'somebody dented my door in the lot'],
  place: ['Primanti', 'the noodle place on Forbes', 'Brillobox', 'the Polish club', 'the taco truck', 'the diner on Butler', 'the falafel spot', 'the ramen place', 'the pierogi stand'],
  gift: ['a scarf', 'a puzzle book', 'warm slippers', 'a photo calendar', 'a new teapot', 'a plant', 'a gardening book'],
  score: ['won', 'drew', 'lost'],
  count: ['two', 'three', 'four', 'five'],
};

// Family chat: Marta, her sister Ania and their mother Halina.
const FAMILY = [
  { openers: [['ania', '{weatherline} here. Mama, stay in today.'], ['marta', '{weatherline}. Careful on the steps, Mama.'], ['halina', '{weatherline}. I stay home with my puzzles.']],
    replies: [['halina', 'I have soup, I am fine.'], ['marta', 'Same here, staying put.'], ['ania', 'Kids are going crazy inside.'], ['halina', 'Call me if you need something from the store.']] },
  { openers: [['halina', 'Who is coming Sunday? I make {dish}.'], ['halina', 'I made too much {dish}. Come and take some.'], ['marta', 'Recipe for the {dish} please, I want to try it myself.'], ['ania', 'Kuba says the {dish} at babcia\'s is the best in the world.'], ['marta', 'Tried to make {dish} on my own. Not like yours.']],
    replies: [['ania', 'We come after church with the kids.'], ['marta', 'I will be there by one.'], ['marta', 'I will stop by {weekday}.'], ['halina', 'I write it down for you. No measurements, you watch.'], ['halina', 'Smart boy.'], ['halina', 'Next time I show you.'], ['ania', 'Save some for us!']] },
  { openers: [['ania', 'Mama has the {appt} {weekday} at {time}. Can you take her, Marta?'], ['ania', 'Mama has the {appt} {weekday} at {time}. I can take her this time.'], ['halina', 'The doctor moved my {appt} to {weekday} at {time}.']],
    replies: [['marta', 'I can if I am back from campus by then.'], ['marta', 'Thank you, I owe you one.'], ['ania', 'I put it in my calendar.'], ['marta', 'Write down your questions for the doctor, Mama.'], ['halina', 'I am not a child, I remember.']] },
  { openers: [['marta', 'I am at {shop}. Anyone need anything?'], ['ania', 'Going to {shop} after work, list please.'], ['halina', 'Can someone bring me milk and {dish} things from {shop}?']],
    replies: [['halina', 'Rye bread, the dark one.'], ['ania', 'Nothing, thanks!'], ['halina', 'Coffee and the good butter.'], ['marta', 'I can bring it tonight.'], ['ania', 'Eggs if they have the brown ones.']] },
  { openers: [['ania', '{kid} lost a tooth at school today. Very proud.'], ['ania', '{kid} wants to know if ciocia Marta can teach chess on Sunday.'], ['ania', 'Photo from the playground. {kid} on the big slide finally.'], ['ania', '{kid} has a fever, we are staying home today.'], ['ania', 'School play on {weekday}. {kid} is a tree.'], ['ania', '{kid} read a whole book by herself last night.'], ['ania', '{kid} got a sticker for good behavior. First one this month.']],
    replies: [['halina', 'Tell babcia\'s angel congratulations.'], ['marta', 'Yes! I will bring the small board.'], ['marta', 'Look at that face!'], ['halina', 'Chicken soup and sleep. Call me later.'], ['marta', 'I will try to come if I can swap my class.'], ['halina', 'I come for sure.'], ['marta', 'So proud of them.']] },
  { openers: [['halina', 'Did you watch {show} last night?'], ['ania', 'Mama, {show} is on at eight tonight.'], ['marta', 'Finally caught up on {show}.']],
    replies: [['marta', 'Not yet, no spoilers.'], ['halina', 'I know, I am waiting all week.'], ['ania', 'I fell asleep in the middle.'], ['halina', 'The ending, I cried.']] },
  { openers: [['marta', 'Grading until midnight tonight. Talk tomorrow.'], ['marta', 'Long day on campus. {count} new students in my class.'], ['marta', 'One of my students passed the citizenship test today!']],
    replies: [['halina', 'Eat something first.'], ['ania', 'Go to sleep, teacher.'], ['halina', 'You work too hard.'], ['ania', 'That is wonderful!']] },
  { openers: [['ania', 'Ideas for Mama\'s birthday? I was thinking {gift}.'], ['marta', 'Should we get Mama {gift} for name day?'], ['ania', 'Mama keeps saying she needs {gift}.']],
    replies: [['marta', 'Good idea. I can split it.'], ['ania', 'I will order it this week.'], ['marta', 'She will say she does not need anything, as always.']] },
  { openers: [['halina', 'Marta, you played your chess this week?'], ['halina', 'How was the chess, you {score}?'], ['ania', 'Did your team win on Thursday?']],
    replies: [['marta', 'Long game, I was the last to finish.'], ['marta', 'Team did well. I was so tired after.'], ['halina', 'Next time you win everything.'], ['marta', 'Ask me after the next one.']] },
  { openers: [['ania', 'Did anyone call the landlord about Mama\'s radiator?'], ['halina', 'The kitchen faucet is dripping again.'], ['ania', 'Mama\'s porch light is out, does anyone have a bulb?']],
    replies: [['marta', 'I called. Somebody comes {weekday} morning.'], ['ania', 'Tomasz said he can look at it.'], ['marta', 'I will bring one on {weekday}.']] },

  { openers: [['halina', 'The tomatoes in my garden are finally red.'], ['halina', 'Somebody stole my basil from the porch again.'], ['ania', 'Mama, do you want help planting the dill this year?'], ['halina', 'I planted {count} rows of beans today. My back says no more.']],
    replies: [['marta', 'Save me a few!'], ['ania', 'The kids want to help next time.'], ['marta', 'Take it slow, Mama.'], ['ania', 'I will come Saturday with gloves.']] },
  { openers: [['halina', 'The tablet is asking me for a password again.'], ['halina', 'How do I send a photo on this thing?'], ['halina', 'The television says no signal. Help.'], ['halina', 'My phone is making a noise every hour, why?']],
    replies: [['marta', 'I will fix it on {weekday}, do not press anything.'], ['ania', 'Hold the button on the side for ten seconds.'], ['marta', 'Call me and I walk you through it.'], ['ania', 'It is the battery warning, plug it in.']] },
  { openers: [['halina', 'Today is the anniversary of Dziadek. I lit a candle.'], ['halina', 'I found photos from Krakow, 1978. You were so small, Marta.'], ['ania', 'Remember the summer at the lake when we were {kid}\'s age?']],
    replies: [['marta', 'I lit one too.'], ['ania', 'Scan them for us please!'], ['marta', 'Bring them on Sunday.'], ['halina', 'He would be proud of you both.']] },
  { openers: [['ania', 'Long day at the clinic. {count} patients and no lunch.'], ['ania', 'They want me on {weekday} evenings now at work.'], ['ania', 'Finally got the raise.']],
    replies: [['marta', 'Ugh, sorry. Eat something.'], ['halina', 'They should pay you more.'], ['marta', 'Congratulations! Dinner on me.'], ['halina', 'I knew it.']] },
  { openers: [['marta', 'My upstairs neighbor is practicing the trumpet. At 7 am.'], ['marta', 'The radiator in my place clanks all night.'], ['marta', 'Rearranged my living room. It looks bigger.']],
    replies: [['ania', 'Earplugs, my sister.'], ['halina', 'Call the landlord.'], ['ania', 'Photos!'], ['halina', 'You need a plant there.']] },
  { openers: [['ania', 'Who is hosting Wigilia this year?'], ['halina', 'Easter basket blessing is {weekday} at 11.'], ['ania', 'Name day for Mama next week, flowers or cake?'], ['halina', 'The church needs volunteers for the bake sale.']],
    replies: [['halina', 'At my place, like always.'], ['marta', 'I will bring the eggs.'], ['marta', 'Both.'], ['ania', 'I can bake {dish}.']] },
];

// ESL staff chat: Marta and three colleagues in the evening program.
const STAFF = [
  { openers: [['rafael', 'Room change tonight: ESL 102 is in {room}.'], ['rafael', 'Heads up, room {room} has no heat tonight.'], ['nadia', 'Someone left a projector cable in {room}, is it yours?'], ['marta', 'The projector in {room} has no cable again.']],
    replies: [['marta', 'Got it, thanks.'], ['hui', 'Thanks for the warning.'], ['rafael', 'I put in a ticket.'], ['marta', 'Not mine, sorry.'], ['nadia', 'I will bring a sweater.']] },
  { openers: [['rafael', 'Reminder: {task} are due {weekday}.'], ['rafael', 'Who still owes me {task}?'], ['hui', 'Is the deadline for {task} still {weekday}?']],
    replies: [['marta', 'Mine are almost done.'], ['hui', 'Same.'], ['nadia', 'Sending mine tonight.'], ['rafael', 'Yes, end of day.'], ['marta', 'Done, in your box.']] },
  { openers: [['marta', 'Anyone have a good warm-up for {topic}?'], ['nadia', 'My class loved the lesson on {topic}.'], ['hui', 'Struggling to make {topic} interesting.'], ['marta', 'Tried a new game for {topic} tonight.']],
    replies: [['nadia', 'Role cards. I can send you mine.'], ['marta', 'Yes please.'], ['hui', 'Mine too. They asked for more.'], ['rafael', 'Share it at the next meeting.'], ['marta', 'Real forms from the bank work well.']] },
  { openers: [['hui', '{count} new students in my section, from {country}.'], ['nadia', 'New student from {country}, very shy, any tips?'], ['marta', 'Student from {country} asked about evening childcare. Who knows?']],
    replies: [['rafael', 'Send them to the placement test first.'], ['marta', 'Pair them with a buddy the first week.'], ['hui', 'The family center on Penn has a list.'], ['rafael', 'I will ask the front office.']] },
  { openers: [['rafael', 'Snow tonight. Classes are on unless you hear otherwise.'], ['rafael', 'Campus closes at 6 tonight because of the ice. No classes.'], ['marta', 'Running ten minutes late, parking is full.'], ['hui', 'Bus is stuck on the bridge, I may be late.']],
    replies: [['marta', 'OK. My students will come anyway.'], ['hui', 'I will tell your class.'], ['nadia', 'I can start your class with a warm-up.'], ['marta', 'Stay safe everyone.']] },
  { openers: [['hui', 'Potluck for the students on {weekday}? I bring rice.'], ['nadia', 'Workshop on {topic} next {weekday} at 5. Free pizza.'], ['rafael', 'Staff meeting moved to {weekday} at 5:30.']],
    replies: [['marta', 'I will bring {dish}.'], ['nadia', 'Samosas from me.'], ['marta', 'I am in for the pizza.'], ['marta', 'Noted.'], ['hui', 'Works for me.']] },
  { openers: [['hui', 'Who has the answer key for unit {unit}?'], ['nadia', 'Book for unit {unit} is missing pages in my copy.'], ['marta', 'Can I borrow your unit {unit} quiz?']],
    replies: [['marta', 'In the blue binder in the office.'], ['rafael', 'I have a spare in my office.'], ['nadia', 'Sure, it is in the shared folder.']] },
  { openers: [['marta', 'One of my students got the hospital job!'], ['nadia', 'My student from {country} passed the citizenship test!'], ['hui', 'Student brought me {dish} today. I am so spoiled.']],
    replies: [['hui', 'Wonderful news!'], ['rafael', 'This is why we do it.'], ['marta', 'They work so hard.']] },

  { openers: [['nadia', 'Observation week. Rafael is visiting my class {weekday}.'], ['rafael', 'I would like to observe a few classes this month, volunteers?'], ['hui', 'First observation went fine, I think.']],
    replies: [['marta', 'You will be great.'], ['marta', 'Come to mine on {weekday}.'], ['nadia', 'Of course it went fine.'], ['rafael', 'Thank you, I will send times.']] },
  { openers: [['marta', 'The online gradebook logged me out three times tonight.'], ['hui', 'Is the student portal down for everyone?'], ['nadia', 'The new attendance app is confusing my students.']],
    replies: [['rafael', 'IT knows, they are working on it.'], ['hui', 'Mine too.'], ['marta', 'Paper sheets as a backup.'], ['nadia', 'Yes, down since 4.']] },
  { openers: [['hui', 'Coffee before class? The cart in the lobby.'], ['nadia', 'Leftover cake in the office, help yourselves.'], ['marta', 'Bringing donuts on {weekday}, it is my birthday week.']],
    replies: [['marta', 'Yes, five minutes.'], ['rafael', 'Already had two pieces.'], ['hui', 'Happy birthday week!'], ['nadia', 'The best kind of week.']] },
  { openers: [['rafael', 'Conference proposals are due {weekday}. Anyone submitting?'], ['nadia', 'Thinking of presenting on {topic} at the spring conference.'], ['marta', 'Would anyone co-present on {topic} with me?']],
    replies: [['hui', 'I can help with slides.'], ['marta', 'Count me in.'], ['rafael', 'Good topic, go for it.'], ['nadia', 'Yes! Let us talk {weekday}.']] },
  { openers: [['marta', 'A student asked me how to write a complaint letter to a landlord. Great lesson idea.'], ['hui', 'Student asked what a casserole is. Long conversation.'], ['nadia', 'My students taught me a game from {country} tonight.']],
    replies: [['rafael', 'Real life is the best curriculum.'], ['marta', 'I love when that happens.'], ['hui', 'Ha!'], ['nadia', 'Share the materials!']] },

  { openers: [['rafael', 'Enrollment for the {month} session opens {weekday}.'], ['nadia', 'Need a sub for {weekday} next week, any takers?'], ['hui', 'Trading rooms with someone on {weekday}? Mine has no windows.']],
    replies: [['marta', 'I can take it if it is not Thursday.'], ['hui', 'I will spread the word.'], ['nadia', 'Room {room} is yours.'], ['rafael', 'Thanks all.']] },
];

// Hiking group: Marta, Bea, Tomasz and Jen.
const HIKERS = [
  { openers: [['bea', '{park} on Saturday? {trail}, about {miles} miles.'], ['jen', 'Who is up for {park} this weekend? {miles} miles.'], ['tomasz', 'Proposal: {trail} at {park}, Sunday.']],
    replies: [['tomasz', 'In.'], ['marta', 'In if it is not raining.'], ['jen', 'Yes!'], ['bea', 'Count me in.'], ['marta', 'Can\'t this time, grading.']] },
  { openers: [['jen', 'Who has room in their car for {park}?'], ['tomasz', '{carline}. Can someone give me a lift on Saturday?'], ['marta', 'Need a ride to {park}, mine is in the shop.']],
    replies: [['tomasz', 'I can take two.'], ['bea', 'I can pick you up at {hour}.'], ['jen', 'I have room.'], ['bea', 'I take the rest.']] },
  { openers: [['tomasz', 'Meet at the lot at {hour}.'], ['bea', 'Parking at {park} fills up early, let us say {hour}.']],
    replies: [['marta', 'See you there. I bring {snack}.'], ['jen', 'I bring {snack}.'], ['tomasz', 'Good plan.']] },
  { openers: [['bea', 'Mud report from {park}: very bad. Boots, not sneakers.'], ['jen', 'Trail at {park} is closed, we go to {trail} instead.'], ['tomasz', 'Saw {animal} at {park} this morning.']],
    replies: [['jen', 'Noted, thank you.'], ['marta', 'Photo or it did not happen.'], ['tomasz', 'Fine with me.'], ['bea', 'Lucky!']] },
  { openers: [['bea', 'Coffee after? The place near {park}.'], ['tomasz', 'Lunch at {place} after the hike?'], ['jen', 'Dinner at {place} on Friday instead of a hike?']],
    replies: [['marta', 'Always yes to coffee.'], ['bea', 'Yes, starving already.'], ['jen', 'Perfect.'], ['marta', 'Not Thursday, I have chess. Friday works.']] },
  { openers: [['bea', '{weatherline}. Maybe we postpone?'], ['marta', 'Bought new boots. They hurt. Help.'], ['jen', 'Anyone have spare trekking poles?']],
    replies: [['marta', 'Postpone, I vote.'], ['jen', 'Agreed.'], ['jen', 'Wear them around the house for a week first.'], ['tomasz', 'I have two pairs.']] },

  { openers: [['bea', 'Camping weekend in {month}? I can book a site.'], ['jen', 'Anyone want to do a sunrise hike at {park}?'], ['tomasz', 'Long one next month: {trail}, {miles} miles each way.']],
    replies: [['marta', 'If it is not a chess weekend, yes.'], ['tomasz', 'Sunrise means 5 am. Hmm.'], ['jen', 'I am in for camping.'], ['bea', 'Let me check my calendar.']] },
  { openers: [['jen', 'Selling my old tent, anyone interested?'], ['tomasz', 'Does anyone have a spare headlamp?'], ['bea', 'Found a great deal on rain shells.']],
    replies: [['marta', 'How much?'], ['bea', 'I have two, take one.'], ['jen', 'Send the link!'], ['tomasz', 'Thank you.']] },
  { openers: [['tomasz', 'Twisted my ankle on the steps at home. No hike for me this week.'], ['jen', 'Sore from Saturday. Worth it.'], ['marta', 'My knees are complaining after the {park} hill.']],
    replies: [['bea', 'Ice and rest!'], ['marta', 'Get well soon.'], ['jen', 'Stretch, all of you.'], ['tomasz', 'Same, getting old.']] },
  { openers: [['bea', 'Photos from {park} are in the album.'], ['jen', 'That photo of Marta on the rock is the best.'], ['tomasz', 'Printed the group photo from {park} for my fridge.']],
    replies: [['marta', 'Delete that one please.'], ['jen', 'Lovely.'], ['bea', 'Framing it.'], ['marta', 'We look so muddy.']] },

  { openers: [['jen', 'Trail running at {park} on {weekday} evenings, anyone?'], ['bea', 'Moonlight walk at {park} on the full moon?'], ['tomasz', 'Volunteering for trail cleanup at {park} on {weekday}.']],
    replies: [['marta', 'Not on Thursdays, chess night.'], ['jen', 'Count me in.'], ['bea', 'I bring gloves.'], ['tomasz', 'Great.']] },
];

// Direct messages with teammates.
const DM = {
  priya: [
    { openers: [['priya', 'Working {shift} this week, may be late on Thursday.'], ['marta', 'How was {shift}?'], ['priya', 'Picked up {shift} for a colleague, I am dead.']],
      replies: [['marta', 'Thanks for the warning.'], ['priya', 'Long. Sleeping all day.'], ['marta', 'Rest!']] },
    { openers: [['priya', 'Did you look at my game, the {opening}?'], ['marta', 'Your {opening} on Thursday was beautiful.'], ['priya', 'I keep messing up {move} in the {opening}.']],
      replies: [['marta', 'I think {move} was the moment.'], ['priya', 'Thank you! I was nervous the whole time.'], ['marta', 'Let us look at it after the next match.']] },
    { openers: [['marta', 'Do you still have my copy of {book}?'], ['priya', 'The van is back from the shop. New brakes.'], ['priya', 'Coffee before the next match? I am off at 5.']],
      replies: [['priya', 'Yes! I bring it next time.'], ['marta', 'Ha. Good news.'], ['marta', 'Yes, at Foxglove at 6.']] },
    { openers: [['priya', 'My niece wants chess lessons. Do you know anyone?'], ['marta', 'Can you send me that endgame you showed us?'], ['priya', 'Hospital cafeteria has pierogi today. Thought of you.']],
      replies: [['marta', 'Gus might, he coached at a school.'], ['priya', 'Sending tonight.'], ['marta', 'Are they any good?'], ['priya', 'Not like your mother\'s, I am sure.']] },
  ],
  omar: [
    { openers: [['omar', 'Found a new line for the {opening}, want to see it?'], ['omar', 'Small trap in the {opening}: watch for {move}.'], ['marta', 'Can you show me your {opening} prep sometime?']],
      replies: [['marta', 'Show me Thursday.'], ['omar', 'Sure, bring a board.'], ['marta', 'Saving this.']] },
    { openers: [['omar', '{carline}.'], ['omar', 'Work trip next week, back by Wednesday.'], ['marta', 'Are you playing {event}?']],
      replies: [['marta', 'Oh no. Bus for you this week?'], ['marta', 'Safe travels.'], ['omar', 'Thinking about it. You?'], ['marta', 'Only if it is one day.']] },
    { openers: [['omar', 'My daughter started chess club at school.'], ['marta', 'Thank you for analyzing my game with me last week.'], ['omar', 'Online blitz tonight? I need someone to lose to.']],
      replies: [['marta', 'Wonderful! Tell her a captain says hello.'], ['omar', 'Any time.'], ['marta', 'After 9, I have class.']] },
  ],
  lev: [
    { openers: [['lev', 'Bishop knocked my pieces off the board mid-game. Lost on time.'], ['lev', 'Bishop sat on my scoresheet all evening.'], ['lev', 'Long week at work, I need a quiet game.'], ['lev', 'Reading {book}. Slow going.']],
      replies: [['marta', 'That cat is a menace.'], ['marta', 'Thursday is coming.'], ['marta', 'Worth it though.']] },
    { openers: [['lev', 'Do you have the dates for {event}?'], ['marta', 'Can you bring the second clock on Thursday?'], ['lev', 'Blitz at the club on {weekday}?']],
      replies: [['marta', 'Not yet, I will forward them.'], ['lev', 'Yes, already in my bag.'], ['marta', 'Maybe, if I finish grading.']] },
    { openers: [['lev', 'Bishop the cat says hello.'], ['lev', 'Took Bishop to the vet. He is fine, just fat.'], ['marta', 'How is the new job going?']],
      replies: [['marta', 'Hello Bishop.'], ['marta', 'Ha! Same as all of us.'], ['lev', 'Busy, but good people.']] },
    { openers: [['lev', 'Trying a new opening, the {opening}. Thoughts?'], ['lev', 'Can you look at my {opening} game on {weekday}?'], ['marta', 'Your endgame on Thursday was textbook.']],
      replies: [['marta', 'Risky but fun.'], ['marta', 'Sure, after class.'], ['lev', 'Thank you, I studied that one.']] },
  ],
  gus: [
    { openers: [['gus', 'If you ever need a fourth, I am around.'], ['gus', 'Played a nice {opening} at the club. Want the moves?'], ['marta', 'Are you coming to watch on Thursday?']],
      replies: [['marta', 'Thanks Gus, I will remember.'], ['marta', 'Yes, send them.'], ['gus', 'If my knee allows.']] },
    { openers: [['gus', 'Lent my copy of {book} to Priya. Tell her no rush.'], ['gus', 'Retirement tip: never answer the phone before ten.'], ['gus', 'My grandson beat me at chess. I let him. Mostly.']],
      replies: [['marta', 'Will do.'], ['marta', 'I will remember in twenty years.'], ['marta', 'Ha! It starts.']] },
    { openers: [['gus', 'Found a {book} at the used bookstore for two dollars.'], ['gus', 'Watching {event} games online today. Fun.'], ['gus', 'Knee is better, the physical therapy works.'], ['marta', 'How was the trip to see your daughter?']],
      replies: [['marta', 'A bargain!'], ['marta', 'Glad to hear it.'], ['gus', 'Too short, as always.'], ['marta', 'Who is winning?']] },
  ],
};

// Team chat banter. Speakers: marta, omar, priya, lev, gus.
const TEAM = [
  { openers: [['lev', 'Puzzle from my game last week: White to move, {move} wins.'], ['omar', 'Puzzle: Black to move in my {opening}. Find {move}.'], ['gus', 'Found a cute study: White to play and draw.']],
    replies: [['omar', 'Took me ten minutes. Nice one.'], ['priya', 'Got it, I think.'], ['marta', 'I give up, tell me.'], ['lev', 'Beautiful.']] },
  { openers: [['omar', 'Who is playing {event} in {month}?'], ['priya', 'Anyone signed up for {event}?'], ['lev', '{event} registration is open.']],
    replies: [['priya', 'Maybe the Saturday rounds.'], ['marta', 'Not me, family that weekend.'], ['gus', 'My knee says no.'], ['omar', 'Yes, both days.']] },
  { openers: [['priya', 'Studying the {opening} again. It keeps biting me.'], ['lev', 'Lost three blitz games in a row to the {opening}.'], ['omar', 'Small tactic: in the {opening}, watch for {move}.']],
    replies: [['gus', 'Play it more, it bites less.'], ['priya', 'We will prepare you.'], ['marta', 'Saving this.'], ['lev', 'Revenge needed.']] },
  { openers: [['gus', 'Old guy question: is {book} still worth reading?'], ['lev', 'Halfway through {book}.'], ['priya', 'Who wants {book} when I am done?']],
    replies: [['lev', 'Yes. Chapter three especially.'], ['omar', 'Me, please.'], ['marta', 'Worth every page.']] },
  { openers: [['marta', 'Blitz night at Foxglove on Tuesday if anyone wants it.'], ['omar', 'Anybody up for online blitz tonight?'], ['priya', 'Anybody want to split a pizza before {event}?']],
    replies: [['omar', 'I can come after 8.'], ['lev', 'Same.'], ['priya', 'Yes, I am in.'], ['gus', 'Too late for me, have fun.']] },
  { openers: [['omar', '{carline}. Annoying week.'], ['lev', '{carline}. Taking the bus this week.'], ['gus', 'My neighbor\'s {carline}. Helped him with jumper cables.']],
    replies: [['gus', 'Bus 54 is not so bad.'], ['marta', 'Ugh, sorry.'], ['priya', 'Our shop on Liberty is honest, I can send the number.']] },
  { openers: [['marta', 'Results from the other matches are on the league page.'], ['gus', 'Found my old scoresheets from 1987. I played the {opening} even then.'], ['lev', 'Watching the world championship games tonight?']],
    replies: [['gus', 'Rooks lost again, good for us.'], ['marta', 'Some things never change.'], ['omar', 'Every move.']] },

  { openers: [['priya', 'Foxglove Coffee has a new pastry, the cardamom bun. Life changing.'], ['lev', 'Is Foxglove Coffee closing early on {weekday}?'], ['marta', 'The cafe asked us to keep the back room tidy, so pieces back in the boxes please.']],
    replies: [['omar', 'Buying three next time.'], ['marta', 'Until 8 only, I asked.'], ['gus', 'Yes, captain.'], ['priya', 'Sorry, my fault last time.']] },
  { openers: [['gus', 'Our club had a simul on {weekday}. I drew with the master.'], ['priya', 'Won my section at the online rapid.'], ['lev', 'Finally beat my brother-in-law. He wants a rematch.'], ['omar', 'Played in the {event}, 3.5 out of 5.']],
    replies: [['marta', 'Bravo!'], ['omar', 'Respect.'], ['priya', 'Tell us the game!'], ['lev', 'Well played.'], ['gus', 'The young ones are coming for us.']] },
  { openers: [['lev', 'Anyone have a spare clock? Mine finally died.'], ['marta', 'One set is missing a white knight. Did anyone take it home?'], ['priya', 'Scoresheet pads are running out, I can buy more.']],
    replies: [['gus', 'I have two old ones, yours.'], ['omar', 'Not me.'], ['marta', 'Yes please, send me the receipt.'], ['lev', 'Found it in my coat. Sorry.']] },
  { openers: [['omar', 'Did you see the final round of the candidates?'], ['priya', 'That endgame in the world cup yesterday. Unreal.'], ['gus', 'The young Indian players are scary good.']],
    replies: [['lev', 'Still thinking about it.'], ['marta', 'I watched it twice.'], ['omar', 'The future.'], ['priya', 'Agreed.']] },

  { openers: [['omar', 'Annotated my game from {month}, the {opening}. Anyone want it?'], ['lev', 'Spent the evening on rook endings, {book}, chapter {unit}.'], ['priya', 'Tried {move} in the {opening} online. It worked {count} times in a row.'], ['gus', 'Back in my day we met the {opening} with {move} and liked it.']],
    replies: [['marta', 'Send it, please.'], ['lev', 'Me too.'], ['omar', 'Dangerous!'], ['priya', 'Ha, Gus.'], ['gus', 'Kids these days.']] },
  { openers: [['marta', 'Blitz arena on Sunday at {hour} pm, team only.'], ['lev', 'Who wants a training game on {weekday}?'], ['priya', 'Puzzle rush scores, go: mine is {unit}0.']],
    replies: [['omar', 'I will join late.'], ['gus', 'Past my bedtime.'], ['lev', 'Beat that.'], ['marta', 'I am in.']] },
];

module.exports = { FILL, FAMILY, STAFF, HIKERS, DM, TEAM };
