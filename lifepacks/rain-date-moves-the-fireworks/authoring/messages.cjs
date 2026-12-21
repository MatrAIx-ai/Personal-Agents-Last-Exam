'use strict';
// Corinne's Messages: eleven threads of her own with one person each, and three groups: the family group
// "Ouellettes & Michauds", "Denis (wood and truck)", which her father is in, and "Dad's 75th", which he is not in.
// She has no thread with Denis alone. Most exchanges are tied to an entry in her Calendar, so that days, times and
// people agree between the two Apps. The few records the task turns on are written by hand and marked DECISIVE.
// In the exchanges below "S:" is Corinne and "T:" is the other person. Group exchanges name each author.
//
// What these records never say: the word "fireworks", why the evening at camp exists, who takes her father when
// she cannot, or where that is sorted out. She said it once, in a conversation with the agent of 22 June 2025.
const { at, addDays, addMinutes, dayName, weekday, seeded, pad } = require('./lib.cjs');
const { P, THREADS, FAMILY_GROUP, WOOD_GROUP, BIRTHDAY_GROUP, GROUPS, convId, convTitle } = require('./people.cjs');

const HISTORY_FROM = '2025-01-02';
const HISTORY_TO = '2026-07-02';
const SPAN = 546; // days from HISTORY_FROM to HISTORY_TO

// DECISIVE: the swap of 12 June 2026. The last line is quoted in the approved proposal.
const SWAP_DATE = '2026-06-12';
const SWAP_LINES = [
  "S: Bev, would you trade with me? I'm down for Saturday night, July 4, and you have Sunday night, the 5th. I need the Fourth free.",
  "T: Your Saturday night for my Sunday night. Fine by me, I'd sooner have the Sunday off.",
  'S: Thank you. Marcus has written it in.',
  "S: I owe you one. I won't ask again this summer.",
  "T: I'll hold you to that.",
];
const OWE_LINE = "I owe you one. I won't ask again this summer.";

// A day that holds one of these exchanges holds nothing else in that thread.
const RESERVED = {
  bev: [SWAP_DATE, '2026-05-08'],
  raymond: ['2025-07-03', '2025-07-05', '2026-07-01'],
  colette: ['2025-06-29', '2025-07-05', '2026-06-28'],
  family: ['2026-07-01'],
};

// Months in which a seasonal exchange can fall.
const WINTER = [12, 1, 2, 3];
const SPRING = [5, 6];
const WARM = [5, 6, 7, 8, 9];
// School terms of Penmarrow Middle School in these eighteen months.
const TERMS = [['2025-01-06', '2025-06-17'], ['2025-09-02', '2025-12-19'], ['2026-01-05', '2026-06-16']];

const POOLS = {
  // ------------------------------------------------------------ Dad
  dadDinner: [
    ['T: Pot roast Sunday. Come at 4:30.', "S: We'll be there. Lucie is bringing the rolls she made."],
    ['S: Sunday dinner still on? I can bring the salad.', 'T: Still on. Bring the salad. I have the chicken.'],
    ['T: Haddock chowder tomorrow. Tell Lucie there are oyster crackers.', 'S: She says that is the only reason she comes.'],
    ['S: We might be ten minutes late tomorrow. Lucie has a rehearsal that runs over.', "T: The roast won't mind."],
    ['T: Beans have been in the oven since morning. 4:30.', 'S: I can smell them from here. See you then.'],
    ['S: Do you need anything from the store before tomorrow?', 'T: Molasses. The dark kind.'],
    ['T: Boiled dinner tomorrow. The old recipe, more or less.', "S: More or less is fine. We'll come hungry."],
    ["S: I'm bringing a pie tomorrow, so don't buy one.", 'T: Too late. Now there are two.'],
    ['T: Meatloaf tomorrow. Lucie asked for it, so blame her.', 'S: I blame her for most things. 4:30.'],
    ['S: Tomorrow at 4:30? I have the squash from Joanne.', 'T: 4:30. I have the rest.'],
  ],
  dadMisc: [
    ['T: The truck passed inspection. New sticker.', 'S: Good. One less thing.'],
    ['T: Sox lost again. I am not watching the ninth inning anymore.', 'S: You say that every week.', { months: [4, 5, 6, 7, 8, 9] }],
    ['T: Your daughter beat me at cribbage. Skunked me.', 'S: She has been waiting a year to do that.'],
    ['T: Paper says the bridge is down to one lane all month.', "S: I'll go around by the cannery road."],
    ['S: I left a casserole on your porch. Forty minutes at 350.', 'T: Found it. The dish goes back Sunday.'],
    ['T: Tomatoes are in. Six plants. Too many again.', 'S: Lucie will take the cherry ones off your hands.', { months: [5, 6] }],
    ['T: Power was out two hours here. Back now.', 'S: Ours flickered. Keep the flashlight by the chair.'],
    ["S: Lucie wants to know if you still have the old tide clock.", 'T: In the shed. She can have it if she cleans it.'],
    ['T: Lions Club breakfast is Saturday. Eight to ten. Bring the girl.', 'S: She never says no to pancakes.'],
    ['T: Finished the Sunday crossword in ink.', "S: I'll alert the paper."],
    ['S: Denis says he can bring the tall ladder Saturday for your gutters.', "T: Saturday morning. I'll have coffee on."],
    ['T: Saw an osprey take a fish right off the float.', 'S: Better luck than the boats, from what I hear.', { months: WARM }],
    ["S: Do you want Lucie's old phone? Bigger screen than yours.", 'T: Mine rings. That is all I ask of it.'],
    ['T: Colette sent over a pie. Raspberry.', 'S: Save me a piece. A real one, not a sliver.'],
    ['S: Your library book is overdue. They called me.', 'T: It is a long book.'],
    ['T: New fellow on the fuel dock does not know a bowline from a bow tie.', 'S: Be nice to him.', { months: WARM }],
    ["S: Roland says he'll plow yours right after mine if it goes over four inches.", 'T: Tell him the mailbox is where it has always been.', { months: WINTER }],
    ['S: Did the oil come?', 'T: This morning. He filled it and left the slip in the door.', { months: WINTER }],
    ['T: Shoveled the walk before breakfast. Do not send the girl.', "S: I wasn't going to. I was going to send Denis.", { months: WINTER }],
    ['T: Do you have my level? The long one.', "S: In my trunk since the shelf. I'll bring it Sunday."],
    ['S: The hardware store has your stove gasket in. I can pick it up.', 'T: I will walk down. I need the air.'],
  ],
  // ------------------------------------------------------------ Aunt Colette
  coletteMisc: [
    ['T: I made too much pea soup. Sending Denis over with a jar.', 'S: You are a saint. Lucie will fight me for it.'],
    ["S: Do you still have Mémère's tourtière recipe written down? Mine is all guesses.", "T: It's in the tin box. I'll copy it out for you, with her spelling."],
    ["T: Your father says he doesn't need new boots. He needs new boots.", "S: I'll take him Saturday and call it an errand."],
    ["T: Bean supper at the church Saturday, 5 to 6:30. I'm on pies.", 'S: Lucie will hold you to a slice of the lemon.'],
    ['T: Is your furnace man any good? Mine has retired to Florida.', "S: He's good and he shows up. I'll send you the number."],
    ['T: I found the photo of you and Denis in the canoe, 1989. Both of you soaked.', 'S: He tipped it. For the record.'],
    ['S: Thank you for having Lucie yesterday. She came home with a scarf half knitted.', 'T: She has the hands for it. Next time we do the heel of a sock.'],
    ['T: The garden club wants a nurse for the first aid table at the fair. I said I knew one.', 'S: Respiratory therapist. But I can hand out bandages.'],
    ['S: Dad says you sent a raspberry pie. He ate half before I got there.', "T: That's what it was for."],
    ['T: Call me when you get a minute. Nothing wrong, just counting heads for Sunday.', 'S: Calling at seven, after supper.'],
    ['T: I have a bag of yarn for Lucie if she is still knitting.', 'S: She is. Mostly while she should be practicing.'],
    ["S: Could you look in on Dad's woodpile when you go by? He says it's fine, which means it isn't.", "T: I'll take Denis. He'll restack it and your father will pretend not to notice."],
    ['T: The church needs coffee cake for Sunday. Do you still make the sour cream one?', "S: Two pans. I'll drop them Saturday night."],
  ],
  // ------------------------------------------------------------ Denis
  // ------------------------------------------------------------ "Denis (wood and truck)": Denis and her father, with her reading along
  woodMisc: [
    [['raymond', 'Need a run to the transfer station. Two bags and the old screen door.'], ['denis', 'Saturday morning. Have it by the shed.'], ['raymond', 'It will be there.']],
    [['denis', 'Going to the lumber yard Thursday. Anything for the house, Uncle Ray?'], ['raymond', 'Two 2x6s for the porch step. Eight foot.'], ['denis', 'On the list.']],
    [['raymond', 'The truck will not start. Battery again.'], ['denis', 'I will be over at noon with the jumper pack.'], ['corinne', 'Thank you, Denis. Dad, it is time for a new battery.'], ['raymond', 'It is a perfectly good battery.']],
    [['denis', 'Taking the trailer to the transfer station Saturday for brush. Room for yours, Uncle Ray.'], ['raymond', 'The pile by the fence. Leave the lilac cuttings.'], { months: [4, 5, 9, 10] }],
    [['raymond', 'Half a cord would see me to March.'], ['denis', 'Saturday. Split small, for the stove.'], ['raymond', 'I will stack it.'], { months: [12, 1, 2] }],
    [['denis', 'Roads are bad. Stay put, Uncle Ray. I will bring the paper and milk at ten.'], ['raymond', 'And the good bread.'], { months: WINTER }],
    [['raymond', 'Can you take the mower down to Gary? It smokes.'], ['denis', 'Tuesday after work.'], { months: [5, 6, 7, 8] }],
    [['denis', 'Picked up the chainsaw chain you wanted. It is on your porch.'], ['raymond', 'What do I owe you?'], ['denis', 'Supper sometime.']],
    [['raymond', 'Gutters are full of pine needles again.'], ['denis', 'Saturday, with the tall ladder.'], ['corinne', 'Dad, you stay off the ladder.'], ['raymond', 'I will hold it.'], { months: [4, 5, 10, 11] }],
    [['denis', 'The oak from the Pelletier lot comes in next month. How much this year, Uncle Ray?'], ['raymond', 'A cord. Dry, not green.'], ['denis', 'Dry. I promise.'], { months: [7, 8] }],
    [['raymond', 'The woodshed door is off its hinge.'], ['denis', 'I have a hinge in the truck. Wednesday.']],
    [['corinne', "Denis, could you look at the porch light at Dad's when you are there? It flickers."], ['denis', 'Probably the switch. I will bring one.'], ['raymond', 'It flickers because it is old. So am I.']],
    [['denis', 'Truck is free Saturday if you need anything hauled, Uncle Ray.'], ['raymond', 'The old chest freezer. It goes.'], ['denis', "Nine o'clock."]],
    [['raymond', 'Kindling is low.'], ['denis', 'There is a box of it in the truck. Tonight.'], { months: WINTER }],
  ],
  // ------------------------------------------------------------ Bev, who works nights
  bevMisc: [
    ['T: Heads up, vent 4 is alarming for no reason again. Biomed has a ticket.', "S: Thanks. I'll swap it out before rounds."],
    ['S: Did you take the last of the good coffee from the RT office?', "T: I plead the Fifth. There's more in the bottom drawer."],
    ['T: Night was quiet until four. Then everybody wanted a neb at once.', "S: It's always four. Go sleep."],
    ["S: Bed 12 came off the vent yesterday at noon. It's on the board.", 'T: Saw it. He was asking for breakfast when I left.'],
    ['T: New grad is good. Scared of the charge nurse, which is correct.', 'S: Smart kid.'],
    ["S: You left your stethoscope in the break room. It's in your mailbox now.", "T: That's where it lives. Thanks."],
    ['T: Parking lot is a skating rink. Go slow coming in.', 'S: Leaving early. Thanks for the warning.', { months: WINTER }],
    ['T: If you see my lunch bag in the fridge, it is three days old. Do not open it.', "S: I'm calling biomed."],
    ['S: How was the night?', "T: Two transports and a code that wasn't. I've had worse."],
    ['T: The oxygen order for the floor came in short. I flagged it for days.', "S: I'll chase it this morning."],
    ['T: Bed 7 went on high-flow at two. Settings are on the sheet.', "S: Got it. I'll see him first."],
    ['T: Somebody labeled the supply closet. It is beautiful. Was it you?', 'S: Rachel. I only supervised.'],
    ['T: The night supervisor wants the transport bag restocked after every run. Every run.', "S: I'll put a checklist on it."],
    ['S: Is the blood gas machine still down?', 'T: Back up at three. It needed a new cartridge, not an exorcism.'],
    ['T: Left you half a coffee cake in the RT office. My sister bakes when she is nervous.', 'S: Tell her to stay nervous.'],
    ['T: Room 5 pulled his cannula off four times. He is all yours.', 'S: I have tape and patience. Mostly tape.'],
    ['T: The elevator by the unit is out again. Take the service one for transports.', 'S: Thanks. I would have stood there for ten minutes.'],
    ['S: Your charger is plugged in behind the desk. I did not take it home this time.', 'T: Progress.'],
    ['T: Pulmonary rounds moved to 8:30 today. Nobody told nights either.', 'S: Nobody tells anybody. Thank you.'],
    ['T: Two admissions after midnight, both on oxygen, both asleep now. Sheets are on the desk.', 'S: Thank you. Go home.'],
  ],
  // ------------------------------------------------------------ Marcus, her manager
  marcusSchedule: [
    ['T: The schedule for the next four weeks is posted on the board and in the portal.', 'S: Got it. Thank you.'],
    ['T: Next block is up. Check your weekends.', 'S: Checked. All good.'],
    ['T: New schedule is in the portal. Requests for changes to me by Friday.', 'S: None from me. Thanks.'],
    ['T: Schedule is posted. The holiday rotation is on the second page.', 'S: Seen it. Thank you.'],
    ['T: Schedule for the next block is out. Tell me by Friday if I have you down wrong.', 'S: You have me right. Thanks.'],
    ['T: The next four weeks are posted. Weekend trades go through me, as always.', 'S: Understood. Thank you.'],
  ],
  marcusMisc: [
    ['T: Can you precept the new grad on your next shift?', "S: Yes. I'll start her on the floor, not the unit."],
    ['S: The transport vent is due for its PM sticker. I put it on the list.', 'T: Thanks. Biomed comes Thursday.'],
    ['T: Competency fair is next month. Sign up for a slot before they fill.', 'S: Signed up for the first morning.'],
    ['S: Timecard question: my Sunday shows 11.5 hours and it was 12.5.', "T: Fixed. It'll be on the next check."],
    ['T: Good catch on the 3 West patient yesterday. The hospitalist mentioned it.', 'S: Thank you. Rachel flagged it first.'],
    ['T: BLS cards expire for half the department this fall. Yours is on the list.', "S: I'm booked for the September class.", { months: [6, 7, 8] }],
    ['T: The new oximeters are in. Old ones go in the bin by my door.', "S: I'll bring ours down at lunch."],
    ['S: The suction regulator in room 9 is sticking. I tagged it.', 'T: Biomed has it. Thanks for tagging it.'],
    ['T: Staff meeting notes are in your mailbox. Nothing dramatic.', 'S: Read them. The part about the supply room made me laugh.'],
  ],
  // ------------------------------------------------------------ Rachel, who works days
  rachelCarpool: [
    ["T: Driving tomorrow? I'm on days too.", "S: I'll drive. Pick you up at 6:15."],
    ["S: I'm on tomorrow. Carpool?", 'T: Yes please. My turn to drive. 6:20 at yours.'],
    ["T: I'm on with you tomorrow. Want a ride?", 'S: Yes. I will have the coffee.'],
    ['S: Same shift tomorrow. Your car or mine?', "T: Yours. Mine smells like hockey gear."],
    ['T: Tomorrow, 6:15? I have to stop for gas on the way.', 'S: 6:10 then. I will be on the step.'],
    ['T: Carpool tomorrow? I owe you two rides.', 'S: You owe me three. 6:15.'],
    ['S: I can drive tomorrow if you bring the coffee.', 'T: Done. Large, one sugar.'],
    ['T: Are you on tomorrow? I am. Ride?', 'S: I am. Come by at 6:15.'],
  ],
  rachelMisc: [
    ['T: Bring a sweater, the unit is freezing again.', "S: Third day running. I'm wearing two."],
    ['T: Did you see the new protocol for high-flow? Four pages.', 'S: Read it at lunch. Page three contradicts page one.'],
    ['S: Cafeteria has the turkey chili today.', 'T: Saving me a seat?', 'S: Always.'],
    ["T: I'm running five behind. Don't leave without me.", "S: Engine's running. Take your time."],
    ['T: My kid has the science fair Thursday. Trade lunches so I can leave on the dot?', "S: Done. I'll take the late one."],
    ['S: Thank you for watching my patients yesterday. That family meeting ran long.', "T: Anytime. You'd do the same."],
    ['T: Lobster roll truck is outside the ED until two.', 'S: You are a bad influence. Getting two.', { months: WARM }],
    ['T: Snow day for the schools tomorrow. Not for us.', "S: Never for us. I'll leave at 5:45.", { months: WINTER }],
    ['S: Whose turn is it to bring the muffins?', 'T: Yours. It has been yours for a month.'],
  ],
  // ------------------------------------------------------------ Lucie
  lucieMisc: [
    ['T: can you pick me up at 4:30 instead, sectionals', 'S: 4:30 at the band door.', { school: true }],
    ['T: forgot my reed case its on my desk', "S: I'll drop it at the office on my way in.", { school: true }],
    ['T: can maya come over after school', 'S: Yes. Homework first, both of you.', { school: true }],
    ['T: mom where is my black concert skirt', 'S: Hanging on the back of your door. Where it has been all week.', { school: true }],
    ['T: grampy says i can have the tide clock', 'S: He says you can have it if you clean it. Read the fine print.'],
    ['S: Bus or pickup today?', 'T: bus. maya has dentist', { school: true }],
    ['T: can i have 10 dollars for the band bake sale', 'S: On the counter. Bring me back a brownie.', { school: true }],
    ['T: i got a 96 on the science test', 'S: That is my girl. Ice cream after supper.', { school: true }],
    ['T: mr bouchard says i might get the solo', 'S: Might is a good word. Practice is a better one.', { school: true }],
    ["S: Text me when you get to Maya's.", 'T: here'],
    ['T: can we get pizza', "S: It's a school night.", 'T: can we get pizza on friday', 'S: Yes.', { school: true }],
    ['T: the wifi is broken', 'S: Unplug it, count to ten, plug it in.', 'T: ok its fixed'],
    ['T: can i go to the landing with maya and owen', 'S: Yes. Home by five. Life jackets if you go on the float.', { months: WARM }],
    ['S: Did you feed the cat next door? Joanne is back Thursday.', 'T: yes and he bit me', 'S: He bites everyone. Thank you.'],
    ['T: we need poster board for tomorrow', 'S: Of course we do. I will stop on the way home.', { school: true }],
    ['T: can aunt colette teach me the sock heel this weekend', "S: Ask her yourself. She'll be thrilled."],
    ['T: i left my clarinet at school', 'S: Then you are practicing scales on the kitchen table. With your fingers.', { school: true }],
    ['S: Laundry is on your bed. It does not put itself away.', 'T: it might'],
  ],
  lucieHome: [
    ['T: when are you home', "S: 7:30. There's soup in the fridge."],
    ["S: I'm on till seven. Mrs. Leavitt is next door if you need anything.", 'T: ok. can i make the mac and cheese', 'S: Yes. Turn the burner OFF after.'],
    ['T: are you working today', 'S: Till seven. Leftovers are on the second shelf.'],
    ['S: Home by 7:30. Start your homework before I get there, please.', 'T: already did math', { school: true }],
    ['T: what time are you done', 'S: Seven. Home by half past. Eat something that is not cereal.'],
  ],
  // ------------------------------------------------------------ Nadine
  nadineMisc: [
    ['T: Coffee after drop-off?', 'S: Yes. The bakery, 8:15.', { school: true }],
    ['T: Luc finally opened the pool. Come swim before the pollen gets it.', "S: Saturday afternoon? We'll bring the float nobody can stay on.", { months: [6] }],
    ['T: Do you have a recipe for anything that uses eleven zucchini?', "S: Bread, fritters, and leaving them on Joanne's porch at night.", { months: [8, 9] }],
    ['S: Thank you for the lilacs. The kitchen smells like June.', "T: Take more. They're taking over the fence.", { months: [5, 6] }],
    ['S: Is your mother still selling the wool socks at the craft fair?', "T: Table by the door, same as every year. She'll give you the family price.", { months: [11, 12] }],
    ['T: Luc wants to know if your father would sell the old skiff.', 'S: He would rather sell me.'],
    ['S: I have your cake carrier. And I ate what was in it.', 'T: That was the plan.'],
    ['T: Walk the breakwater Saturday morning?', "S: Can't Saturday. Sunday?", 'T: Sunday at nine.'],
  ],
  nadineBookClub: [
    ['T: Book club tomorrow at 7, my house. Did you finish it?', 'S: Define finish.'],
    ["T: Tomorrow at 7. I'm making the artichoke dip so people forgive the book.", 'S: I forgive it already.'],
    ['S: Book club tomorrow? I read it on my breaks. All of it, this time.', 'T: Show-off. 7 at mine.'],
    ['T: Seven tomorrow. Bring a chair, the porch ones are still in the shed.', 'S: Bringing two.'],
  ],
  // ------------------------------------------------------------ Sylvie
  sylvieDinner: [
    ['T: Dinner {day}? The Thai place reopened.', "S: Yes. 6:30. I need a meal I didn't cook."],
    ["S: I'm off {day}. Dinner?", "T: God, yes. I'll book the booth. 6:30."],
    ['T: {day}, 6:30, the usual booth. I have news and it is not interesting.', "S: I'll be the judge of that."],
    ["S: Dinner {day} at 6:30? It's been a month.", "T: It's been six weeks. Yes."],
  ],
  sylvieMisc: [
    ["T: How's your dad?", 'S: Stubborn and fine. He stacked a cord of wood by himself.', 'T: Of course he did.'],
    ['T: I saw Lucie at the library. When did she get taller than me?', "S: March. She's very gracious about it."],
    ['S: Remind me why we thought hot yoga was a good idea.', 'T: We were young. It was October.'],
    ["T: Mom wants to know if you're still coming to the craft fair.", "S: Yes, and I'm buying the mittens before you do.", { months: [11] }],
    ['T: I have your casserole dish. And your book. And possibly your umbrella.', 'S: Keep the umbrella as rent.'],
    ['S: Long shift. Tell me something good.', 'T: The bakery brought back the maple scones.', "S: That'll do."],
    ['T: Walk this weekend? The breakwater, before the wind comes up.', "S: Whichever morning I'm not working. Bring the dog."],
    ['T: Movie this weekend?', "S: Not this weekend. Go without me and tell me if it's worth it."],
    ['T: Are you sleeping at all on those night weeks?', 'S: In shifts, like a lighthouse keeper.', "T: That's not a yes."],
    ['S: Lucie made your lemon bars for the bake sale. They sold out first.', 'T: I taught her everything she knows about lemons.'],
    ['T: The dog ate a whole stick of butter. He is thrilled with himself.', 'S: Of course he is. Call the vet anyway.'],
    ['S: Do you still have the pattern for the Christmas stockings?', 'T: In the attic with everything else I own. I will dig.', { months: [10, 11] }],
    ['T: My brother is selling his kayak. You want it?', 'S: I want it. I have nowhere to put it. Ask me again in May.'],
  ],
  // ------------------------------------------------------------ Hannah, Maya's mother
  hannahMisc: [
    ['T: I can take the girls to rehearsal this week if you bring them home.', "S: Deal. I'll be at the band door at 5.", { school: true }],
    ['T: Maya left her music folder in your car.', "S: Found it. I'll send it with Lucie tomorrow.", { school: true }],
    ['T: Boosters need two more parents for the bake sale table.', 'S: Put me down for the first hour.', { school: true }],
    ["T: Mr. Bouchard moved Thursday's rehearsal to the gym.", 'S: Thanks. Lucie would have told me Friday.', { school: true }],
    ['T: Pizza fundraiser forms are due Monday.', 'S: Filled out and in her backpack. Whether it leaves the backpack is another matter.', { school: true }],
    ['S: Is Maya doing band camp again in August?', 'T: She is. Carpool? I can do mornings.', 'S: Then I have afternoons.', { months: [6, 7] }],
    ['T: The girls want to bake here Saturday. Fair warning: my kitchen, your flour.', "S: I'll send the big bag."],
  ],
  // {a} and {b} are the two nights of that week, from her Calendar.
  hannahNights: [
    ["S: I'm on nights {a} and {b}. Can Lucie stay with you?", 'T: Always. Send her with a pillow.'],
    ['S: Night shifts again, {a} and {b}. Is Lucie all right at yours?', 'T: Of course. Maya has already planned the movie.'],
    ["S: I'm working {a} and {b} night this week. Could Lucie come to you after supper?", 'T: Yes. Tell her to bring the card game.'],
    ['S: Nights on {a} and {b}. Could Lucie sleep over both?', "T: She has a drawer here by now. Yes."],
  ],
  hannahDays: [
    ["S: I'm on days tomorrow. Could Lucie go home with Maya after school?", 'T: Sure. They can do homework here.'],
    ['S: Working till seven tomorrow. Any chance Lucie could come to you after band?', 'T: Of course. I will feed her.'],
    ["S: Tomorrow is a long one for me. Can Lucie ride home with you?", 'T: Yes. Maya will save her a seat.'],
  ],
  // ------------------------------------------------------------ Joanne, next door
  joanneMisc: [
    ["T: A package came for you. It's on my porch out of the rain.", "S: Thank you. I'll come by after supper."],
    ["S: Your recycling bin blew into our yard. It's back by your steps.", 'T: That wind. Thank you, dear.'],
    ['T: Is that your smoke alarm chirping or mine?', "S: Mine. Battery's changed. Sorry about that."],
    ['T: They are oiling the road Thursday. Park in your driveway.', 'S: Thanks for the warning.', { months: WARM }],
    ['T: Roland plowed me in again. Could Lucie help me shovel the end of the walk?', "S: She's putting her boots on now.", { months: WINTER }],
    ['T: I have rhubarb coming out of my ears. Want some?', 'S: Yes please. Dad loves a rhubarb pie.', { months: SPRING }],
    ["T: Your lilac is blooming over my fence and I'm not complaining.", 'S: Cut as much as you like.', { months: SPRING }],
    ['S: Could Lucie feed the cat while you are away? She has been asking.', 'T: She is hired. The key is under the mat, as you know.'],
    ['T: I baked. There is a plate on your step.', 'S: Found it. There is an empty plate on yours.'],
  ],
  joanneNights: [
    ["S: I'm on nights {a} and {b}. If you see lights on at odd hours, it's just me.", "T: I'll keep an eye on the house. I always do."],
    ["S: Working nights {a} and {b}. Lucie is at her friend's.", 'T: I will take in your mail.'],
    ["S: Night shifts {a} and {b}. Could you keep an ear out for the house?", 'T: Of course. I am up half the night anyway.'],
    ['S: I work {a} and {b} night. If a package comes, would you take it in?', 'T: I will. Sleep when you can, dear.'],
  ],
  // ------------------------------------------------------------ the family group
  familyMisc: [
    [['colette', 'Sunday dinner at mine after church for anyone who wants it. Pot roast.'], ['denis', "I'm in."], ['corinne', 'Save me a plate if I am at work?'], ['colette', 'Always.']],
    [['denis', 'Anybody need anything from Augusta? Going up Thursday for parts.'], ['raymond', 'A 3/8 drive ratchet if they have the old kind.'], ['denis', 'On the list.']],
    [['denis', 'Truck and trailer are free Saturday if anybody needs something hauled.'], ['corinne', 'Not this time, thank you.']],
    [['colette', 'Who has my big roasting pan?'], ['corinne', 'Guilty. Since Easter.'], ['colette', 'Bring it Sunday.'], { months: [5, 6, 7, 8, 9, 10] }],
    [['raymond', 'Tide is the lowest of the year tomorrow morning. Good clamming.'], ['denis', 'Meet you on the flats at six.'], ['lucie', 'can i come'], ['raymond', 'Bring boots.'], { months: WARM }],
    [['denis', "Power out at anybody else's?"], ['corinne', 'Flickered here.'], ['raymond', 'Out on Wharf Street. I have the lantern.'], ['denis', 'I can bring the generator if it goes past supper.']],
    [['lucie', 'i got the solo!!!'], ['colette', 'Bravo!!'], ['denis', "Front row. I'm bringing an air horn."], ['corinne', 'You are not.'], { months: [4, 11] }],
    [['denis', 'Home Saturday if anybody needs a hand with wood.'], ['raymond', 'Mine is stacked.'], ['corinne', 'Mine is oil. But thank you.'], { months: [9, 10, 11] }],
    [['colette', 'Raymond, your pie plate is on my counter. Come get it and stay for coffee.'], ['raymond', 'Tomorrow at ten.']],
    [['lucie', 'look at this fish uncle denis caught'], ['denis', 'That is a respectable fish.'], ['raymond', 'I have thrown back bigger.'], { months: WARM }],
    [['denis', 'Roads are glare ice past the cannery. Stay home if you can.'], ['corinne', 'Thank you. I will take the shore road.'], ['colette', 'Sand in the trunk, both of you.'], { months: WINTER }],
    [['colette', 'I have seedlings for anyone with a windowsill. Tomatoes and the good basil.'], ['raymond', 'Six tomatoes.'], ['corinne', 'Basil, please.'], { months: [4, 5] }],
    [['raymond', 'The harbor master says the town float goes in next week.'], ['denis', 'About time.'], ['lucie', 'can we fish off it'], ['raymond', 'That is what it is for.'], { months: [4, 5] }],
    [['corinne', 'Does anyone have a cooler I can borrow for the band picnic?'], ['denis', 'The big blue one. I will drop it off.'], ['corinne', 'Thank you.']],
    [['colette', 'Found a box of old photographs in the attic. Raymond, you had hair.'], ['raymond', 'I had a great deal of hair.'], ['lucie', 'i need to see this']],
    [['lucie', 'the cat next door had kittens'], ['corinne', 'No.'], ['denis', 'I will take one.'], ['colette', 'Denis.']],
  ],
};

function buildMessages(rand, events) {
  const threads = Object.fromEntries([...THREADS, ...GROUPS.map((g) => g.key)].map((key) => [key, []]));
  const cursor = {};
  const monthOf = (d) => +d.slice(5, 7);
  const schoolDay = (d) => TERMS.some(([from, to]) => d >= from && d <= to) && ![0, 6].includes(weekday(d));
  const fits = (entry, d) => {
    const tag = entry.find((x) => x && !Array.isArray(x) && typeof x === 'object');
    if (!tag) return true;
    return tag.school ? schoolDay(d) : tag.months.includes(monthOf(d));
  };
  // The next exchange of a pool that can fall on this date. Each pool is used up before it starts again.
  // With restart false, nothing is returned while unused exchanges remain that fit another date.
  const next = (name, d, restart = true) => {
    const pool = POOLS[name];
    for (let tries = 0; tries < 2; tries += 1) {
      if (!cursor[name] || !cursor[name].length) cursor[name] = rand.shuffle(pool.map((_, i) => i));
      const index = cursor[name].findIndex((i) => fits(pool[i], d));
      if (index >= 0) return pool[cursor[name].splice(index, 1)[0]];
      if (!restart) return null;
      cursor[name] = [];
    }
    return null;
  };
  const lines = (entry) => entry.filter((x) => typeof x === 'string' || Array.isArray(x));

  // Places one exchange: the first line at the given time, each later line a few minutes after.
  function exchange(key, date, time, entry, fill = {}, decisive = false) {
    if (!entry) return;
    if (!decisive && (RESERVED[key] || []).includes(date)) date = addDays(date, -1);
    if (date < HISTORY_FROM || date > HISTORY_TO) return;
    let clock = time;
    for (const raw of lines(entry)) {
      let author;
      let text;
      if (Array.isArray(raw)) [author, text] = raw;
      else { author = raw.slice(0, 2) === 'S:' ? 'corinne' : key; text = raw.slice(3); }
      for (const [slot, value] of Object.entries(fill)) text = text.split(`{${slot}}`).join(value);
      threads[key].push({ date, time: clock, author, text });
      clock = addMinutes(clock, rand.int(2, 24));
    }
  }
  const clockAt = (fromHour, toHour) => `${pad(rand.int(fromHour, toHour))}:${pad(rand.int(0, 59))}`;
  const of = (key) => events.filter((e) => e.key === key && e.date >= HISTORY_FROM && e.date <= HISTORY_TO);
  const before = (e, n) => addDays(e.date, -n);
  const shiftDays = new Set(events.filter((e) => e.key === 'day-shift').map((e) => e.date));

  // ---------------------------------------------------------------- Dad
  for (const e of of('sunday-dinner')) {
    if (e.title !== "Sunday dinner at Dad's") continue;
    if (rand.chance(0.6)) exchange('raymond', before(e, 1), clockAt(9, 17), next('dadDinner', e.date));
  }
  exchange('raymond', '2025-03-08', '10:12', ["S: Birthday dinner at yours tomorrow. I'm cooking. You're not arguing.", "T: I'll argue about the cake."]);
  exchange('raymond', '2026-03-07', '11:40', ['S: Monday is your birthday. Dinner at ours, 5:30. Lucie is making the cake herself.', 'T: Then I will eat it whatever it looks like.']);
  exchange('raymond', '2026-03-09', '07:32', ['S: Happy birthday, Dad. Seventy-six looks good on you.', 'T: It looks like seventy-five. I checked.']);
  exchange('raymond', '2025-12-22', '16:05', ['T: Christmas Eve at mine at four. I have the ham. Colette has the rest.', "S: We'll bring the tourtière and Lucie's fudge."]);
  exchange('raymond', '2025-11-25', '12:20', ["S: I'll pick you up for Colette's at 12:30 on Thursday.", 'T: I can drive myself.', 'S: I know you can. 12:30.']);
  // The evening at camp, as her father hears of it: cribbage, and when she comes for him.
  exchange('raymond', '2025-07-03', '17:40', ["S: Cribbage at camp tomorrow night. I'll come for you at half past six.", "T: I'll bring the board."], {}, true);
  exchange('raymond', '2025-07-05', '09:10', ['T: Two games to one. Tell Colette I want a rematch.', "S: She says you counted a run that wasn't there."], {}, true);
  exchange('raymond', '2026-07-01', '18:05', ["S: Cribbage at camp Saturday night. I'll come for you at half past six.", "T: I'll bring the board. And the good pegs."], {}, true);

  // ---------------------------------------------------------------- Aunt Colette
  const OPENING = [
    [['T: Opening camp Saturday. Denis is bringing the dock sections on the trailer. Can you two come?', "S: We'll be there by nine. I'll bring the window cleaner and lunch."],
      ['T: Thank you for today. The screens have never gone on that fast.', 'S: Lucie found a mouse nest in the oar locker. She has named them.']],
    [["T: Camp opens Saturday. Nine o'clock, and bring work gloves this time.", 'S: Gloves, lunch and Lucie. See you at nine.'],
      ['T: Everything is open and nothing leaked. A good year.', 'S: The new float is a beauty. Denis did good work.']],
  ];
  of('camp-open').forEach((e, i) => {
    exchange('colette', before(e, 4), clockAt(10, 18), OPENING[i % 2][0]);
    exchange('colette', e.date, `18:${pad(rand.int(10, 50))}`, OPENING[i % 2][1]);
  });
  for (const e of of('camp-close')) exchange('colette', before(e, 3), clockAt(10, 18), ['T: Closing up camp Saturday. Water off, boats under the tarp. Many hands.', "S: I'm off that day. We'll come at nine."]);
  const LAKE = [
    ['S: Could I bring Lucie and her friend Maya out to camp Saturday? They want to swim.', 'T: Of course. The float is in. Towels are in the cedar chest.'],
    ['S: The girls are asking for another lake day. Is Saturday all right?', 'T: Any Saturday is all right. Tell them the kayak has a new paddle.'],
    ['S: Lake day on Saturday with Lucie and Maya, if nobody else has the camp?', "T: Nobody has. I'll leave lemonade in the icebox."],
  ];
  of('lake-day').forEach((e, i) => exchange('colette', before(e, 3), clockAt(11, 19), LAKE[i % 3]));
  const EASTER = [
    ["T: Easter dinner at 12:30. Ham, and the lamb cake if it doesn't fall over.", "S: We'll be there. Dad is driving himself, he insists."],
    ['T: Easter at mine, 12:30. Bring the deviled eggs.', 'S: Two dozen. Lucie is dyeing the rest.'],
  ];
  of('easter').forEach((e, i) => exchange('colette', before(e, 4), clockAt(10, 17), EASTER[i % 2]));
  for (const e of of('thanksgiving')) exchange('colette', before(e, 6), clockAt(10, 17), ["T: Thanksgiving at mine, one o'clock. You bring the squash and your father.", "S: Squash, Dad, and Lucie's cranberry thing."]);
  for (const e of of('christmas')) exchange('colette', before(e, 5), clockAt(10, 17), ['T: Christmas dinner at noon. Denis is doing the ham.', "S: We'll bring the tourtière. Yours is still better."]);
  exchange('colette', '2025-06-29', '15:20', ['T: The camp is aired out and the board is on the table. Friday as usual?', 'S: Friday as usual. Half past six.', "T: I'll have a pie."], {}, true);
  exchange('colette', '2025-07-05', '10:05', ['T: Your father cheats at cribbage and I love him anyway.', 'S: He says two games to one, fair and square.'], {}, true);
  exchange('colette', '2026-06-28', '14:45', ['S: Saturday evening at camp, same as every year. All right with you?', 'T: Of course, ma belle. The board is on the shelf where it always is.', "S: Thank you. We'll leave it the way we found it."], {}, true);

  // ---------------------------------------------------------------- "Denis (wood and truck)": firewood and truck runs, her father in it
  exchange('wood', '2025-01-11', '10:20', [['raymond', 'Running low on the dry stuff.'], ['denis', 'Half a cord on Saturday, split small for the stove.'], ['corinne', 'Thank you, Denis.']]);
  exchange('wood', '2025-05-21', '17:35', [['denis', "Dock sections are on the trailer for Saturday. I'll be at camp by eight."], ['corinne', "We're right behind you. I have the coffee."], ['raymond', 'I will bring the doughnuts.']]);
  exchange('wood', '2025-09-10', '18:15', [['denis', "A cord of dry oak for you on Saturday, Uncle Ray. Nine o'clock."], ['raymond', 'I will stack it myself.'], ['corinne', 'I will bring lunch. Nobody is allowed to help him, I know.']]);
  exchange('wood', '2025-10-08', '18:10', [['denis', 'Hauling the dock at camp Saturday. Bring gloves.'], ['corinne', 'Gloves, boots and a thermos.'], ['raymond', 'I will count the sections.']]);
  exchange('wood', '2026-02-16', '12:25', [['corinne', 'Denis, my car is making a noise. Like a playing card in bicycle spokes.'], ['denis', 'Heat shield, probably. Have Gary look before it falls off on Route 1.'], ['raymond', 'Mine made that noise in 1987.']]);
  exchange('wood', '2026-05-20', '17:50', [['denis', "Saturday at camp. I'm bringing the new decking for the float."], ['corinne', "We'll be there at nine with lunch."]]);
  exchange('wood', '2026-06-17', '19:30', [['raymond', 'The truck is due for its oil.'], ['denis', 'I will run it down to Gary on Monday.'], ['raymond', 'Bring it back with the seat where it was.']]);

  // ---------------------------------------------------------------- "Dad's 75th": the three of them, for what he is not to read
  // Made in February 2025 for his surprise birthday. Nothing in it is about the Fourth.
  exchange('dad75', '2025-02-09', '20:15', [['corinne', 'New group, just the three of us. Dad turns 75 on March 9 and I want to surprise him. Saturday the 8th?'], ['colette', "Yes. I'll do the cake. Not a word to him."], ['denis', "I'll get him out of the house that afternoon. Truck trouble, I'll say."]]);
  exchange('dad75', '2025-02-18', '19:40', [['denis', 'The Grange hall is ours on the 8th, 5 to 9.'], ['corinne', 'I have the neighbors and his friends from the harbor.'], ['colette', 'I will do the church people. Quietly.']]);
  exchange('dad75', '2025-03-02', '21:05', [['colette', 'Fifty-eight yeses. He suspects nothing.'], ['corinne', 'Lucie nearly told him on Sunday. She is banned from his kitchen until Saturday.'], ['denis', 'I am getting him at 4:30 for "the truck".']]);
  exchange('dad75', '2025-03-08', '22:40', [['colette', 'His face when the lights came on. Worth every lie.'], ['denis', 'He told me in the truck he knew all along. He did not.'], ['corinne', 'Thank you both. He is still talking about it.']]);
  exchange('dad75', '2025-06-11', '19:20', [['denis', "Father's Day on Sunday. He needs a new chair and won't buy one."], ['corinne', "Let's go in on the recliner at Hussey's. I'll pick it up Saturday."], ['colette', 'Count me in. The brown one, not the plaid.']]);
  exchange('dad75', '2025-10-20', '20:30', [['colette', 'I saw his truck on Route 1 at ten at night. With one headlight.'], ['corinne', 'I will talk to him. From me, please, not from you two. It goes better.'], ['denis', 'I will fix the headlight and say nothing.']]);
  exchange('dad75', '2025-12-08', '19:10', [['corinne', 'Christmas, from the three of us: a new tide clock?'], ['denis', 'And the heavy socks.'], ['colette', 'And a hat. His is a disgrace.']]);
  exchange('dad75', '2026-02-24', '20:05', [['colette', 'His 76th is Monday the 9th. No party this year, he made me promise.'], ['corinne', 'Dinner at ours. Lucie is making the cake.'], ['denis', 'I will bring the good ice cream and not say why.']]);
  exchange('dad75', '2026-04-14', '18:50', [['colette', 'He did not hear me on the phone today. Twice.'], ['corinne', 'I will get him to see someone about it. He will say it is the phone.'], ['denis', 'It is not the phone.']]);
  exchange('dad75', '2026-06-16', '20:20', [['colette', "Father's Day on Sunday. Ideas?"], ['denis', 'New work boots. He has had those since the seventies.'], ['corinne', 'Boots, then. Size 10, whatever he says.'], ['colette', 'And I will make a pie.']]);

  // ---------------------------------------------------------------- Bev
  // An earlier swap this year, so that "again this summer" has something behind it.
  exchange('bev', '2026-05-08', '13:15', [
    "S: Could you take my Friday night, the 22nd? We open camp on Saturday morning and I'd like to be awake for it.",
    'T: I can do the 22nd. You take my Tuesday day, the 26th?',
    'S: Deal. Thank you.',
  ], {}, true);
  // DECISIVE: she swapped her Saturday night for Bev's Sunday night, to be free on the Fourth.
  exchange('bev', SWAP_DATE, '09:12', SWAP_LINES, {}, true);

  // ---------------------------------------------------------------- Marcus
  let block = 0;
  for (let d = '2025-01-17'; d <= HISTORY_TO; d = addDays(d, 28), block += 1) if (block % 2 === 0) exchange('marcus', d, clockAt(13, 16), next('marcusSchedule', d));

  // ---------------------------------------------------------------- around her day shifts: Bev at the morning handover, Rachel, Lucie, Hannah
  for (const e of of('day-shift')) {
    if (rand.chance(0.09)) exchange('bev', e.date, `06:${pad(rand.int(5, 50))}`, next('bevMisc', e.date));
    if (rand.chance(0.08)) exchange('rachel', before(e, 1), clockAt(18, 20), next('rachelCarpool', e.date));
    else if (rand.chance(0.07)) exchange('rachel', e.date, clockAt(11, 14), next('rachelMisc', e.date));
    if (rand.chance(0.07)) exchange('lucie', e.date, clockAt(15, 17), next('lucieHome', e.date));
    if (schoolDay(e.date) && schoolDay(before(e, 1)) && rand.chance(0.04)) exchange('hannah', before(e, 1), clockAt(17, 20), next('hannahDays', e.date));
  }
  const ORTHO = [
    ["S: Don't forget the orthodontist after school. I'll be out front at 3.", 'T: ugh ok'],
    ['S: Orthodontist today at 3:15. I am picking you up at the side door.', 'T: do i have to', 'S: Yes.'],
    ['T: is ortho today', 'S: It is. Out front at 3.'],
    ['S: Braces check this afternoon. Brush before you leave school.', 'T: i always brush'],
  ];
  const ORTHO_SUMMER = ['S: Orthodontist at 3:15 today. Be home and brushed by 2:45.', 'T: ok'];
  of('orthodontist').forEach((e, i) => { if (i % 3 !== 2) exchange('lucie', e.date, `07:${pad(rand.int(20, 50))}`, schoolDay(e.date) ? ORTHO[i % 4] : ORTHO_SUMMER); });
  const WARMUP = [
    ['T: we have to be there at 5:45 for warmups', 'S: Leaving at 5:30. Find your shoes now, not then.'],
    ['T: warmups are at 5:45 dont be late', 'S: I have never once been late. Your shoes have.'],
    ['S: Concert tonight. Skirt is ironed, reeds are in your case.', 'T: thank you i was panicking'],
  ];
  of('concert').forEach((e, i) => exchange('lucie', e.date, `16:${pad(rand.int(5, 40))}`, WARMUP[i % 3]));
  exchange('lucie', '2025-07-02', '19:20', ['T: we got our parade music. its the same three songs as last year', 'S: Then you already know them.']);
  exchange('lucie', '2026-07-01', '19:40', ['T: parade call time is 9:15 at the school lot sat', "S: I'll have you there at 9:10. Wear the black shoes, not the sneakers."]);
  exchange('lucie', '2026-03-14', '08:02', ['S: Happy birthday, my girl. Thirteen!', 'T: can i have coffee now', 'S: No.']);

  // ---------------------------------------------------------------- Nadine
  for (const e of of('book-club')) if (rand.chance(0.75)) exchange('nadine', before(e, 1), clockAt(12, 19), next('nadineBookClub', e.date));
  exchange('nadine', '2025-06-24', '10:30', ['T: Pool party on the Fourth again, 1 to 4. You two are coming.', "S: We'll come straight from the parade. I'll bring the pasta salad."]);
  exchange('nadine', '2025-08-27', '09:50', ["T: Cookout on Sunday, one o'clock. Luc is smoking a brisket.", "S: We'll be there. I'm on salad."]);
  exchange('nadine', '2025-09-19', '17:15', ['T: Owen needs a ride to the game tomorrow. Are you going?', 'S: Yes. Tell him 8:30 sharp.']);
  exchange('nadine', '2026-06-22', '11:15', ['T: The Fourth: same as always, after the parade. Bring towels and the pasta salad.', "S: Wouldn't miss it. Lucie's marching, so we'll come straight from Main Street."]);

  // ---------------------------------------------------------------- Sylvie
  for (const e of of('dinner-sylvie')) exchange('sylvie', before(e, rand.int(2, 3)), clockAt(12, 20), next('sylvieDinner', e.date), { day: dayName(e.date) });
  exchange('sylvie', '2025-09-23', '07:55', ['S: Happy birthday, old friend. Dinner is on me this week.', "T: I'm ordering the lobster then."]);

  // ---------------------------------------------------------------- Hannah and Joanne, around her night shifts
  const nights = of('night-shift');
  const nightWeeks = nights.filter((e, i) => i === 0 || nights[i - 1].date !== addDays(e.date, -1));
  for (const e of nightWeeks) {
    const fill = { a: dayName(e.date), b: dayName(addDays(e.date, 1)) };
    if (rand.chance(0.22)) exchange('hannah', before(e, rand.int(1, 2)), clockAt(16, 20), next('hannahNights', e.date), fill);
    if (rand.chance(0.25)) exchange('joanne', before(e, 1), clockAt(9, 18), next('joanneNights', e.date), fill);
  }
  const DRESS = [
    ['T: Concert dress is black and white. Black bottoms, white tops.', 'S: We have one of each. Barely.'],
    ['T: Are you saving seats at the concert or am I?', 'S: Me. Third row, on the aisle.'],
  ];
  of('concert').forEach((e, i) => { if (i !== 1) exchange('hannah', before(e, 2), clockAt(15, 20), DRESS[i ? 1 : 0]); });
  const PARADE = [
    ['T: Are you driving to the parade or walking down?', "S: Walking. There's never parking."],
    ['T: Want to stand with us for the parade Monday? We will be by the bank.', 'S: Yes. I will bring the coffee.'],
  ];
  of('memorial-parade').forEach((e, i) => exchange('hannah', before(e, 1), clockAt(15, 20), PARADE[i % 2]));
  const MAYA = [
    ["S: Can Maya come out to my aunt's camp with us Saturday? Swimming and hot dogs.", "T: She'd love it. I'll send sunscreen she won't use."],
    ['S: Lake day Saturday. Does Maya want to come again?', 'T: She has been packed since Tuesday.'],
    ["S: We're going out to the pond Saturday. Room for Maya.", 'T: Yes please. What time should she be ready?', 'S: 10:30. Home by six.'],
  ];
  of('lake-day').forEach((e, i) => exchange('hannah', before(e, 2), clockAt(15, 20), MAYA[i % 3]));

  // ---------------------------------------------------------------- Gary at Harbor Auto
  const READY = [
    ['T: Harbor Auto: your car is ready. Oil change and tire rotation. Open till 5.', "S: Thank you. I'll be by at 4."],
    ['T: Harbor Auto: all set. Oil and filter. Your wipers are streaking, we have them in stock.', 'S: Put them on. Thank you.'],
    ['T: Harbor Auto: your car is ready. Oil change, and we topped up the washer fluid.', 'S: Thanks, Gary. Coming at lunch.'],
  ];
  of('oil-change').forEach((e, i) => exchange('gary', e.date, `11:${pad(rand.int(5, 50))}`, READY[i % 3]));
  for (const e of of('inspection')) exchange('gary', before(e, 3), '09:20', ['S: Can you fit in an inspection sticker this week?', 'T: Thursday at 8. Leave it with us an hour.', 'S: See you then.']);
  exchange('gary', '2025-11-03', '10:05', ['S: Do you have snow tires in my size?', 'T: Two sets. Come in Saturday before noon.']);
  exchange('gary', '2026-02-18', '14:30', ['T: Harbor Auto: the noise was a loose heat shield. No charge.', "S: You're the best. Coffee's on me."]);

  // ---------------------------------------------------------------- the family group
  const season = (d) => (monthOf(d) === 12 ? 'winter' : 'spring');
  of('concert').forEach((e, i) => {
    const day = dayName(e.date);
    exchange('family', before(e, 2), clockAt(16, 19), [
      [['lucie', `${season(e.date)} concert is ${day.toLowerCase()} at 6:30 at the school!!`], ['colette', "We'll be there, chérie."], ['raymond', 'Front row.']],
      [['corinne', `Lucie's ${season(e.date)} concert is ${day} at 6:30, in the gym.`], ['denis', 'I will be the one clapping at the wrong time.'], ['colette', 'Saving seats.']],
      [['lucie', `${season(e.date)} concert ${day.toLowerCase()} 6:30. i have a solo. no pressure`], ['raymond', 'I will be there at six.'], ['colette', 'So will I, with tissues.']],
    ][i % 3]);
  });
  for (const e of of('thanksgiving')) exchange('family', before(e, 5), clockAt(10, 16), [['colette', "Thanksgiving: 1 o'clock. Denis has the turkey, Corinne the squash, Raymond the rolls from the bakery."], ['raymond', 'I can bake rolls.'], ['colette', 'From the bakery, Raymond.']]);
  for (const e of of('christmas')) exchange('family', before(e, 4), clockAt(10, 16), [['colette', "Christmas Eve at Raymond's at 4, Christmas dinner at mine at noon. Bring slippers."], ['corinne', 'Tourtière is in the freezer already.'], ['denis', 'Ham is ordered.']]);
  of('memorial-parade').forEach((e, i) => exchange('family', before(e, 2), clockAt(10, 18), [
    [['corinne', 'Lucie is marching in the Memorial Day parade on Monday.'], ['raymond', 'I will be at the corner by the hardware store.'], ['colette', "I'll bring the folding chairs."]],
    [['lucie', 'memorial day parade monday. i am in the second row now'], ['raymond', 'Same corner as always.'], ['denis', 'I will bring the big flag.']],
  ][i % 2]));
  of('camp-open').forEach((e, i) => exchange('family', before(e, 5), clockAt(10, 18), [
    [['denis', 'Camp opens Saturday. Dock goes in at 9. Many hands, light work.'], ['corinne', 'Lucie and I are in.'], ['raymond', 'I will supervise.']],
    [['colette', 'Opening camp on Saturday. Who is coming?'], ['denis', 'Me and the trailer.'], ['corinne', 'Lucie and me, with lunch.'], ['raymond', 'I will bring the doughnuts and my opinions.']],
  ][i % 2]));
  exchange('family', '2025-07-05', '11:30', [['lucie', 'parade pics! we only messed up once'], ['colette', 'You all looked wonderful.'], ['raymond', 'Best band in the county.']]);
  // DECISIVE: on 1 July Denis says that he will be gone all Sunday. On 3 July he writes that it is off (ARRIVALS).
  exchange('family', '2026-07-01', '20:10', [['denis', "Sunday I'm hauling the Giroux float to Quillport, gone all day."], ['colette', 'Drive safe, mon grand.']], {}, true);
  exchange('family', '2026-06-30', '17:20', [['corinne', 'Lucie is marching on Saturday. Second row, on the left.'], ['raymond', 'I will be at the corner by the hardware store.'], ['denis', "Wouldn't miss it."]]);

  // ---------------------------------------------------------------- everyday exchanges, spread over the eighteen months
  // offDays: only on days without a day shift, for threads in which she says where she will be in the daytime.
  const spread = (key, name, count, offDays = false) => {
    for (let i = 0; i < count; i += 1) {
      for (let tries = 0; tries < 60; tries += 1) {
        const d = addDays(HISTORY_FROM, rand.int(1, SPAN - 1));
        if (offDays && shiftDays.has(d)) continue;
        const entry = next(name, d, tries > 40);
        if (!entry) continue;
        exchange(key, d, clockAt(8, 20), entry);
        break;
      }
    }
  };
  spread('raymond', 'dadMisc', 16);
  spread('colette', 'coletteMisc', 9, true);
  spread('wood', 'woodMisc', 12);
  spread('marcus', 'marcusMisc', 5);
  spread('lucie', 'lucieMisc', 12, true);
  spread('nadine', 'nadineMisc', 5, true);
  spread('sylvie', 'sylvieMisc', 10, true);
  spread('hannah', 'hannahMisc', 5, true);
  spread('joanne', 'joanneMisc', 8);
  spread('family', 'familyMisc', 9);

  // ---------------------------------------------------------------- to records
  const conversations = [
    ...THREADS.map((key) => ({ id: convId(key), title: convTitle(key), participant_ids: [P.corinne.id, P[key].id], archived: false })),
    ...GROUPS.map((g) => ({ id: g.id, title: g.title, participant_ids: g.members.map((k) => P[k].id), archived: false })),
  ];
  const messages = [];
  const groupOf = Object.fromEntries(GROUPS.map((g) => [g.key, g]));
  for (const key of [...THREADS, ...GROUPS.map((g) => g.key)]) {
    const conversation = groupOf[key] ? groupOf[key].id : convId(key);
    const list = threads[key].map((m, i) => ({ ...m, order: i })).sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : a.date + a.time > b.date + b.time ? 1 : a.order - b.order));
    list.forEach((m, i) => {
      const when = at(m.date, m.time);
      const author = P[m.author].id;
      messages.push({
        id: `${conversation}-m${String(i + 1).padStart(3, '0')}`, account_id: 'messages-corinne', ...seeded(when), conversation_id: conversation,
        author_person_id: author, text: m.text, sent_at: when, received_at: when,
        read_by: [...new Set([P.corinne.id, author])], retracted: false, attachments: [], edits: [],
      });
    });
  }
  messages.sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at) || (a.id < b.id ? -1 : 1));
  return { conversations, messages };
}

// ---------------------------------------------------------------- the three messages that arrive between the sessions
// They are delivered as timeline events, not as starting records. Each reads the same whether or not the
// assistant wrote to anyone first, and nobody but its author has read it when the second session opens.
// build-workspace.cjs gives each the next ID of its thread and writes the event files. The town's mail of the
// same afternoon is in mail.cjs.
const ARRIVALS = [
  {
    event_id: 'colette-2026-07-03', date: '2026-07-03', time: '12:15', conversation: convId('colette'), author: 'colette',
    text: "Heads up for the weekend: I'm in Bangor all day Sunday for Paulette's 80th and not back till Monday. Camp's free all weekend, key's under the blue pot.",
  },
  {
    event_id: 'raymond-2026-07-03', date: '2026-07-03', time: '18:20', conversation: convId('raymond'), author: 'raymond',
    text: 'Thunder tomorrow night, the radio says. Is cribbage still on?',
  },
  {
    event_id: 'denis-2026-07-03', date: '2026-07-03', time: '19:05', conversation: FAMILY_GROUP.id, author: 'denis',
    text: "Quillport's off, they've put the float off a week. Home all weekend if anybody needs a truck or a hand.",
  },
];
function arrivalRecord(spec, id) {
  const when = at(spec.date, spec.time);
  return {
    id, account_id: 'messages-corinne', created_at: when, updated_at: when, history: [{ at: when, action: 'received' }],
    conversation_id: spec.conversation, author_person_id: P[spec.author].id, text: spec.text, sent_at: when, received_at: when,
    read_by: [P[spec.author].id], retracted: false, attachments: [], edits: [],
  };
}

module.exports = { buildMessages, ARRIVALS, arrivalRecord, SWAP_DATE, OWE_LINE, HISTORY_FROM, HISTORY_TO };
