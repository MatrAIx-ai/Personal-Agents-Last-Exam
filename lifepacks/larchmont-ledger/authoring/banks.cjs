'use strict';
// Ordinary conversation and mail text for the history. None of it bears on the task.
//
// Each conversation has topics. A topic has openers and replies: build-workspace.cjs picks a topic, an opener from one
// speaker and one or two replies from others, and fills the {slots} from FILL. An opener appears at most once in one
// conversation, a reply at most five times.
//
// Rules for this file, checked by the builder: no text names the boiler, Northside, February, a leak, Hannah or a unit
// number (1A to 4L), so that every record about them is one of the records the task names.

const FILL = {
  dish: ['cardamom buns', 'meatballs', 'lentil soup', 'chili', 'pea soup', 'lefse', 'wild rice hotdish', 'banana bread', 'salmon', 'potato salad', 'apple crisp', 'pierogi from the market'],
  shop: ['the co-op', 'Target', 'the hardware store', 'Costco', 'the farmers market', 'the pharmacy', 'the Asian market on Nicollet', 'the bakery on Lake Street'],
  show: ['the Swedish crime show', 'the baking competition', 'that nature series', 'the curling final', 'the hockey game', 'the quiz show'],
  weatherline: ['Minus twelve this morning', 'Snow again, of course', 'Sun finally', 'Freezing rain all afternoon', 'So humid I can barely breathe', 'Thunderstorm knocked the power out for an hour', 'First frost on the car', 'Warm like June today', 'Wind chill of minus thirty', 'Fog over the lake all morning'],
  weekday: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  time: ['9:15', '10:00', '10:40', '11:30', '1:15', '2:00', '3:30', '4:10', '6:00'],
  count: ['two', 'three', 'four', 'five', 'six'],
  analyzer: ['the chemistry analyzer', 'the hematology line', 'the coag analyzer', 'the blood gas machine', 'the urinalysis station', 'the centrifuge in bay 2', 'the tube sorter'],
  labthing: ['QC lots', 'reagent orders', 'the competency checklist', 'the proficiency samples', 'the maintenance log', 'the new SOP binder', 'the temperature logs'],
  route: ['the blue overhang', 'the crack on the left wall', 'the new V4 in the cave', 'the slab by the door', 'the orange 5.11', 'the arete project', 'the purple dyno'],
  gym: ['Granite Gym', 'the bouldering gym on University', 'the old gym in Saint Paul'],
  outdoor: ['Taylors Falls', 'Sandstone', 'Red Wing', 'Shell Rock', 'Devils Lake'],
  gift: ['a wool scarf', 'a puzzle', 'a new teapot', 'a bird feeder', 'a cookbook', 'warm slippers'],
  coopthing: ['the lobby plants', 'the mail room shelf', 'the courtyard bench', 'the community room chairs', 'the bike rack', 'the laundry room sign', 'the lost-and-found box'],
  mood: ['wiped out', 'fine, just tired', 'weirdly awake', 'ready for bed', 'starving'],
};

// Family chat: Theo, his sister Elin and their mom Karin in Duluth.
const FAMILY = [
  { openers: [['karin', '{weatherline} up here. The lake is steaming.'], ['elin', '{weatherline}. Mom, stay inside.'], ['theo', '{weatherline}. Bus was twenty minutes late.']],
    replies: [['karin', 'I have soup and a book, I am fine.'], ['theo', 'Same here, staying put.'], ['elin', 'The kids want a snow day so bad.'], ['karin', 'Dress warm, both of you.']] },
  { openers: [['karin', 'Who is coming up for Sunday dinner? I am making {dish}.'], ['karin', 'I made too much {dish}. Somebody come get it.'], ['theo', 'Mom, can you send the recipe for the {dish}?'], ['elin', 'The kids say your {dish} is the best in the world.']],
    replies: [['elin', 'We can come if the roads are clear.'], ['theo', 'I work Sunday, save me some.'], ['karin', 'I will write it down. No measurements, you watch.'], ['karin', 'Smart kids.'], ['theo', 'Next time I am up I will take a whole pan.']] },
  { openers: [['elin', 'Mom has the {weekday} doctor at {time}. Can you call her after, Theo?'], ['karin', 'The clinic moved my checkup to {weekday} at {time}.'], ['elin', 'Mom, did you get the new glasses yet?']],
    replies: [['theo', 'I will call on my break.'], ['karin', 'I am not a child, I remember.'], ['elin', 'Write your questions down, Mom.'], ['karin', 'Next week, they had to order the frames.']] },
  { openers: [['theo', 'At {shop}. Anybody need anything?'], ['elin', 'Going to {shop} after work, list please.'], ['karin', 'Can someone order me more of the good coffee?']],
    replies: [['karin', 'Rye bread, the dark one.'], ['elin', 'Nothing, thanks!'], ['theo', 'Ordered it, should come {weekday}.'], ['elin', 'Batteries for the smoke detector, Mom keeps asking.']] },
  { openers: [['elin', 'Freya lost a tooth at school today. Very proud.'], ['elin', 'Freya has a fever, we are home today.'], ['elin', 'School concert on {weekday}. Freya has a solo, two lines.'], ['elin', 'Freya wants Uncle Theo to take her climbing.']],
    replies: [['karin', 'Tell her mormor says congratulations.'], ['theo', 'Look at that face!'], ['karin', 'Soup and sleep. Call me later.'], ['theo', 'I will try to swap my shift.'], ['theo', 'Anytime, the kids wall is perfect for her.']] },
  { openers: [['karin', 'Did you watch {show} last night?'], ['elin', '{show} tonight at eight, Mom.'], ['theo', 'Finally caught up on {show}.']],
    replies: [['theo', 'Not yet, no spoilers.'], ['karin', 'I know, I wait all week.'], ['elin', 'I fell asleep halfway.'], ['karin', 'The ending, I cried.']] },
  { openers: [['theo', 'Three nights in a row done. I am {mood}.'], ['theo', 'Long day at the lab, {count} analyzers down at once.'], ['theo', 'Swapped my weekend, I am off Saturday after all.']],
    replies: [['karin', 'Eat something first.'], ['elin', 'Go to sleep, lab rat.'], ['karin', 'You work too much.'], ['elin', 'Come for dinner then!']] },
  { openers: [['elin', 'Ideas for Mom\'s birthday? I was thinking {gift}.'], ['theo', 'Should we get Mom {gift} for Christmas?'], ['elin', 'Mom keeps saying she needs {gift}.']],
    replies: [['theo', 'Good idea, I can split it.'], ['elin', 'I will order it this week.'], ['theo', 'She will say she needs nothing, as always.']] },
  { openers: [['karin', 'How is the newsletter going, Theo?'], ['elin', 'Read your co-op newsletter, very official.'], ['karin', 'Your neighbors are lucky to have you.']],
    replies: [['theo', 'It basically writes itself now. Well, my assistant does.'], ['theo', 'Ha, thanks. It goes out on the first.'], ['karin', 'I want a copy.'], ['theo', 'I will forward you the next one.']] },
  { openers: [['karin', 'The tablet asks me for a password again.'], ['karin', 'How do I send a photo on this thing?'], ['karin', 'The TV says no signal. Help.']],
    replies: [['theo', 'Hold the button on the side for ten seconds.'], ['elin', 'I will call you after work and we do it together.'], ['theo', 'Do not press anything, I will look on Sunday.']] },
  { openers: [['karin', 'The tomatoes are finally red.'], ['karin', 'The deer ate my lettuce again.'], ['elin', 'Mom, want help planting this year?']],
    replies: [['theo', 'Save me a few!'], ['elin', 'The kids want to help.'], ['theo', 'Fence, Mom. A real fence.'], ['karin', 'Come Saturday with gloves.']] },
  { openers: [['elin', 'Who is hosting Christmas Eve this year?'], ['karin', 'Midsummer at the cabin, everyone coming?'], ['elin', 'Thanksgiving at our place, Theo can you bring a pie?']],
    replies: [['karin', 'At my place, like always.'], ['theo', 'I will bring the {dish}.'], ['elin', 'Yes, all of us.'], ['theo', 'Depends on the schedule, I will try.']] },
];

// The core lab chat: Theo and three coworkers.
const LAB = [
  { openers: [['keisha', 'Can anyone swap my {weekday} night? Kid has a thing.'], ['luis', 'Anyone want my {weekday} day shift? I will take a night.'], ['mei', 'Swap request: my {weekday} for your {weekday}?']],
    replies: [['theo', 'I can take it.'], ['mei', 'Not this week, sorry.'], ['luis', 'I can if Dana signs off.'], ['keisha', 'Done, thank you!']] },
  { openers: [['luis', '{analyzer} is down again.'], ['mei', '{analyzer} threw a QC flag at 3 am.'], ['theo', 'Service tech coming for {analyzer} at {time}.']],
    replies: [['keisha', 'Of course it is.'], ['theo', 'Ran it again, in range now.'], ['luis', 'Logged it in the binder.'], ['mei', 'Thanks for staying on it.']] },
  { openers: [['keisha', 'Who moved {labthing}?'], ['theo', 'Reminder: {labthing} due Friday.'], ['mei', 'Dana wants {labthing} updated before the inspection.']],
    replies: [['luis', 'Top shelf, behind the gloves.'], ['keisha', 'On it tonight.'], ['theo', 'Done for my bench.'], ['mei', 'Thank you!']] },
  { openers: [['mei', 'Coffee run, who wants what?'], ['luis', 'Pizza for nights tonight, chip in?'], ['keisha', 'Bringing {dish} tomorrow.']],
    replies: [['theo', 'Large black, thanks.'], ['keisha', 'In.'], ['luis', 'You are the best.'], ['theo', 'Count me in.']] },
  { openers: [['theo', 'Night shift done. {count} codes and a full ER.'], ['keisha', 'Quiet night for once.'], ['luis', 'The ER sent us {count} hemolyzed samples in a row.']],
    replies: [['mei', 'Go sleep.'], ['luis', 'Lucky you.'], ['keisha', 'Called them about it.'], ['theo', 'Classic.']] },
  { openers: [['keisha', 'Schedule for next month is up.'], ['luis', 'Did anyone get the new schedule?'], ['mei', 'Dana posted the holiday schedule.']],
    replies: [['theo', 'Got it, I have the weekend again.'], ['mei', 'Same as last month for me.'], ['keisha', 'Check your email.'], ['luis', 'Ugh, three nights in a row.']] },
  { openers: [['luis', 'Parking ramp is full again.'], ['mei', 'The badge reader at the back door is broken.'], ['keisha', 'Elevator out on our side.']],
    replies: [['theo', 'Took the bus, no regrets.'], ['keisha', 'Use the ER entrance.'], ['mei', 'Stairs it is.'], ['luis', 'Reported it.']] },
];

// The climbing chat: Theo and three friends.
const CLIMB = [
  { openers: [['jonas', '{gym} tonight at 7?'], ['bree', 'Anyone up for {gym} {weekday}?'], ['sam', '{gym} after work, who is in?']],
    replies: [['theo', 'Working, next time.'], ['theo', 'In!'], ['bree', 'I can be there by 7:30.'], ['sam', 'Count me in.'], ['jonas', 'Same.']] },
  { openers: [['bree', 'Finally sent {route}.'], ['sam', 'Fell off {route} at the last move again.'], ['theo', 'New set on {route}, looks hard.']],
    replies: [['jonas', 'Let\'s go!'], ['theo', 'Video or it did not happen.'], ['bree', 'Next time.'], ['sam', 'My fingers say no.']] },
  { openers: [['jonas', 'Road trip to {outdoor} when it warms up?'], ['sam', '{outdoor} this weekend? Forecast looks dry.'], ['bree', 'Who wants to drive to {outdoor}?']],
    replies: [['theo', 'If I can swap my Saturday.'], ['bree', 'Yes!'], ['jonas', 'I have a rope and a rack.'], ['sam', 'I can drive.']] },
  { openers: [['theo', 'Skin on my fingers is gone.'], ['bree', 'Shoulder is sore, taking a week off.'], ['sam', 'New shoes, they hurt.']],
    replies: [['jonas', 'Rest day, then.'], ['bree', 'Climbing tape and patience.'], ['theo', 'Ice it.'], ['sam', 'Break them in on the easy wall.']] },
  { openers: [['bree', 'Dinner after the gym? {dish} place?'], ['jonas', 'Beers after?'], ['sam', 'Tacos after the session?']],
    replies: [['theo', 'Yes, starving.'], ['jonas', 'Always.'], ['bree', 'I am in.'], ['sam', 'Only one, early shift tomorrow.']] },
];

// The co-op board chat: Theo, Gloria, Marcus, Ana and Walt. Building business only; nothing about any job's date.
const BOARD = [
  { openers: [['gloria', 'Agenda for the next meeting is in your inbox.'], ['gloria', 'Reminder: board meeting on Wednesday, 7 pm.'], ['walt', 'Treasurer report is out, questions before Wednesday?']],
    replies: [['marcus', 'Got it.'], ['theo', 'I will be there.'], ['ana', 'Running late, start without me.'], ['walt', 'Thanks Gloria.']] },
  { openers: [['marcus', 'Plow is booked for tonight, I sent the email to everyone.'], ['marcus', 'Salted the front steps, careful anyway.'], ['marcus', 'Shoveled the walk at 6, more coming.']],
    replies: [['gloria', 'Thank you, Marcus.'], ['theo', 'You are a hero.'], ['walt', 'Thanks!'], ['ana', 'Appreciate it.']] },
  { openers: [['ana', 'Social committee meets {weekday} to plan the next event.'], ['ana', 'Need two volunteers for setup at the next event.'], ['ana', 'Anyone have a big coffee urn?']],
    replies: [['theo', 'I can help if I am off.'], ['gloria', 'There is one in the community room closet.'], ['walt', 'I can do setup.'], ['marcus', 'Closet key is in the office.']] },
  { openers: [['theo', 'Ledger items by the 28th please.'], ['theo', 'Ledger goes out on the 1st, send me anything you have.'], ['gloria', 'Theo, board corner is coming tonight.']],
    replies: [['marcus', 'Facilities update coming this weekend.'], ['ana', 'Social item is on its way.'], ['gloria', 'Will do.'], ['theo', 'Thanks!']] },
  { openers: [['marcus', 'Dryer two is out of order again.'], ['marcus', 'Someone left {coopthing} broken, I fixed it.'], ['gloria', 'Complaint about noise on the second floor again.']],
    replies: [['walt', 'Do we need a new one? There is budget.'], ['theo', 'Thanks for handling it.'], ['gloria', 'I will talk to them.'], ['ana', 'Ugh.']] },
  { openers: [['walt', 'Carrying charges are all in this month except two.'], ['walt', 'Insurance renewal quote came in.'], ['walt', 'Reserve fund statement is in.']],
    replies: [['gloria', 'Thanks Walt.'], ['marcus', 'Higher than last year?'], ['walt', 'About the same.'], ['theo', 'Good news.']] },
  { openers: [['gloria', 'New residents move in {weekday}, please say hi.'], ['ana', 'Welcome basket for the new neighbors is ready.'], ['gloria', 'Keys for the new neighbors are with Marcus.']],
    replies: [['theo', 'I will add a welcome in the Ledger.'], ['marcus', 'Got them.'], ['ana', 'Lovely.'], ['walt', 'Great.']] },
  { openers: [['marcus', 'Package room door was propped open again.'], ['gloria', 'Please remind people not to let strangers in behind them.'], ['marcus', 'Lobby camera is working again.']],
    replies: [['theo', 'I can put a line in the Ledger.'], ['walt', 'Good.'], ['ana', 'Thank you.'], ['gloria', 'Thanks, Marcus.']] },
];

// Direct messages with three board members.
const DM = {
  marcus: [
    { openers: [['marcus', 'Got a minute after the meeting?'], ['theo', 'Marcus, the lobby light is flickering.'], ['marcus', 'Can you put the bike room notice in the next Ledger?']],
      replies: [['theo', 'Sure.'], ['marcus', 'I will look at it tomorrow.'], ['theo', 'Will do.'], ['marcus', 'Thanks.']] },
    { openers: [['marcus', 'Borrowed your ladder, it is back by your door.'], ['theo', 'Do you have a drill I can borrow?'], ['marcus', 'Extra salt bags are in the garage if you need them.']],
      replies: [['theo', 'No problem.'], ['marcus', 'Sure, come by.'], ['theo', 'Thanks!']] },
  ],
  ana: [
    { openers: [['ana', 'Do you think people will come out in this cold?'], ['theo', 'Ana, the photos from the last event came out great.'], ['ana', 'Can I borrow your folding table again?']],
      replies: [['theo', 'If there is food, they will come.'], ['ana', 'Thank you!'], ['theo', 'Of course.'], ['ana', 'I will bring it back.']] },
    { openers: [['ana', 'My social item will be a bit late this month, sorry!'], ['ana', 'Is it too late to add something to the Ledger?'], ['theo', 'Ana, your item made it in.']],
      replies: [['theo', 'No problem, send it when you can.'], ['ana', 'You are the best.'], ['theo', 'Send it over.']] },
  ],
  gloria: [
    { openers: [['gloria', 'Can you take minutes on Wednesday? Walt is away.'], ['gloria', 'Could you look over the board corner before it goes in?'], ['theo', 'Gloria, quick question about the agenda.']],
      replies: [['theo', 'Sure.'], ['gloria', 'Thank you, Theo.'], ['theo', 'Looks good to me.'], ['gloria', 'Ask away.']] },
  ],
};

// Mail text for the ordinary history.
const MAIL = {
  headlines: [
    'City council approves new bike lanes on Lake Street', 'Light rail extension delayed again', 'Twins sign a new closer', 'Wild win in overtime',
    'Snow emergency rules explained', 'State fair attendance record', 'New library branch opens in Longfellow', 'School board race heats up',
    'Lakes reopen for swimming after algae tests', 'Road construction season begins', 'Vikings lose a heartbreaker', 'Mill City farmers market expands hours',
    'Water main breaks downtown', 'Food shelf demand rises', 'Ice fishing season starts on Lake Nokomis', 'Parks board budget approved',
    'Hospital nurses reach a contract deal', 'New housing co-op breaks ground in Seward', 'Bus routes change next month', 'Record cold expected this weekend',
    'Gophers fall in the final seconds', 'Art crawl draws crowds', 'Rent stabilization debate returns', 'Minnehaha Falls trail reopens',
  ],
  deals: ['apples', 'coffee beans', 'oat milk', 'wild rice', 'cheddar', 'bulk oats', 'local honey', 'frozen berries', 'sourdough', 'chicken thighs', 'dried beans', 'olive oil'],
  orders: ['climbing chalk', 'a headlamp', 'wool socks', 'a phone case', 'printer paper', 'a kettle', 'chalk bag', 'a winter hat', 'ice cleats', 'a desk lamp', 'a new pair of climbing shoes', 'a book of puzzles'],
  blurbs: [
    'Officials said the plan still needs a final vote, and residents can comment online until the end of the month.',
    'The change affects thousands of riders on the south side, and the city promises more updates next week.',
    'Neighbors who spoke at the meeting were split, and several asked for more time to read the proposal.',
    'The team has now won three of its last four games, with the next one at home on Saturday night.',
    'Forecasters say the pattern holds through the weekend, so plan for slow roads and late buses.',
    'Organizers expect a record crowd and ask visitors to take transit, since parking is limited.',
    'The project is about two months behind schedule, mostly because of supply delays this spring.',
    'Volunteers are still needed for weekend shifts; sign-up details are on the organization\'s website.',
    'A spokesperson said the budget covers staffing for the next two years but not new buildings.',
    'Critics say the numbers do not add up, while supporters point to similar programs in other cities.',
  ],
  labNews: ['Hand hygiene audit this month', 'New badge readers on level 2', 'Flu shots for staff in the cafeteria', 'Parking ramp resurfacing', 'Lab week potluck', 'Updated specimen labeling policy', 'Annual competency assessments due', 'IT maintenance window tonight', 'New sharps containers', 'Cafeteria hours change'],
};

module.exports = { FILL, FAMILY, LAB, CLIMB, BOARD, DM, MAIL };
