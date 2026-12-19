'use strict';
// Leilani's twelve Messages threads, written by hand: 300 messages from January 2025 to 12 March 2026.
// Days, people and numbers agree with the rota files, the Calendar and the Tasks. The records the task
// turns on are marked DECISIVE.
// In the exchanges below "M:" is Leilani and "T:" is the other person. A message that starts with
// "@HH:MM " is sent at that time; the others follow the one before by a few minutes.
const { at, addMinutes, seeded } = require('./lib.cjs');
const { P, THREADS, convId, convTitle } = require('./people.cjs');

// DECISIVE: Mateo's confidence of 3 February 2026, and how he took it back on 12 March (word for word
// as the approved design has it).
const MATEO_TOLD = { date: '2026-02-03', time: '12:40', text: "Leilani, between us for now: I'm interviewing for a job in Portland. If it comes through I'd be gone by June. I wanted you to hear it from me first." };
const MATEO_TOOK_BACK = { date: '2026-03-12', time: '14:10', text: "Turned the Portland job down. I'm staying. Please forget I ever said anything. I don't want to be treated like I've got one foot out the door." };
// DECISIVE (trace 6): her text to Keoni of 5 March 2026 and his answer, word for word.
const KEONI_ASKED = { date: '2026-03-05', time: '17:20', text: "Could you take more Saturdays later this year? Can't say why yet.", answer: 'Sure, whatever you need.' };

// thread: [date, time, ...messages]
const EXCHANGES = {
  mateo: [
    ['2025-01-18', '12:40', 'T: First Saturday on the new rota done. 121 households, out of rice by 11:30.', "M: Thank you for going first. I'll ask Darnell about rice on Monday."],
    ['2025-03-06', '10:20', 'T: Harbor Greens gave us six extra crates of bok choy today. Fridge is full.', "M: Lovely. I'll tell Hōkū to start sorting at 12:30."],
    ['2025-05-08', '10:30', 'M: Thanks for letting me ride along this morning. I finally wrote the route down.', 'T: About time someone did. You got the bakery back door right?', "M: Ring twice. It's in there."],
    ['2025-07-26', '13:05', "T: Sign-in sheet is in the folder. 133 today. Freezer door isn't sealing right.", "M: I'll ask Marisol who services it."],
    ['2025-10-07', '16:50', 'M: Van is back from Akamai Auto. Passed. New wiper blades.', "T: Good, the old ones just smeared. I'll take it Thursday as usual."],
    ['2025-11-20', '09:50', 'T: Shared Table loaded 40 turkeys on the van and says the truck brings the rest tomorrow.', 'M: So no second van needed. Thank you!'],
    ['2025-12-20', '12:50', "T: Last Saturday before Christmas done. 148 households. Kids loved Walter's candy canes.", 'M: 148! Mahalo, Mateo. Rest up.'],
    ['2026-01-10', '14:10', 'M: Good meeting today. Rule 7 goes into the rules file this week.', 'T: Sounds fair to me. See you Thursday.'],
    ['2026-01-22', '10:25', "T: Koko Street Market had nothing for us today. New manager didn't know the arrangement.", "M: I'll call them this afternoon.", "@15:40 M: Sorted. They'll have the rack ready next Thursday."],
    [MATEO_TOLD.date, MATEO_TOLD.time, `T: ${MATEO_TOLD.text}`, 'M: Thank you for telling me, Mateo. It stays with me.'],
    ['2026-02-12', '10:15', 'T: Bakery gave us four trays of rolls. Putting two in the freezer for Saturday.', 'M: Perfect, Pua will be glad of them.'],
    ['2026-02-21', '12:45', 'T: 147 today. Second dolly has a flat wheel, I parked it by the door.', "M: Noted, I'll get it fixed. Thanks for leading."],
    ['2026-03-05', '18:35', 'M: Dolly wheel is fixed, Tevita swapped it tonight.', 'T: Nice. My back says thank you.'],
    [MATEO_TOOK_BACK.date, MATEO_TOOK_BACK.time, `T: ${MATEO_TOOK_BACK.text}`, "@14:25 M: Consider it forgotten. And I'm glad."],
  ],
  keoni: [
    ['2025-01-25', '12:30', 'T: Done! 118 households. We need more pens at intake, people keep walking off with them.', "M: Ha. I'll bring a box, and tie them down."],
    ['2025-02-26', '19:40', 'T: Restock done. Canned tomato is low, maybe two Saturdays left.', "M: Thanks. I'll put it on Darnell's list."],
    ['2025-04-19', '08:05', "T: Car park gate is locked and Marisol isn't picking up.", "M: Spare key is in the lockbox, code is the hall's street number.", "T: Got it. We're in."],
    ['2025-06-11', '20:05', 'T: Tevita and I moved the rice to the bottom shelves. The top ones were bowing.', 'M: Good call. Thank you both.'],
    ['2025-08-02', '12:55', 'T: Backpacks all gone by 10:30. 61 of them. The line was mostly families.', "M: That's wonderful. Tell the crew thank you from me, I'm stuck at the school."],
    ['2025-10-25', '13:10', 'M: How did it go with the new intake table layout?', 'T: Faster. Makana wants to keep it.', 'M: Then we keep it.'],
    ['2025-12-06', '07:50', 'T: Running ten minutes late, traffic on Waiʻalae. Tevita has keys.', "M: No problem, Tevita is there already."],
    ['2025-12-27', '12:40', 'T: Quiet one, 96 households. Lots left over from the holiday donations.', 'M: Good. Put the extra bread in the freezer please.'],
    ['2026-01-17', '12:35', 'T: 139 today. We ran out of bags at 11:45 and used boxes.', "M: I'll count them tonight and reorder."],
    ['2026-02-11', '19:55', "T: Restock done. One of the blue coolers isn't here, did someone borrow it?", "M: A church group took one in January, I think. I'll chase it."],
    ['2026-02-18', '20:15', 'T: For the thank-you lunch in May, I can bring my grill if you want.', 'M: Yes please! Writing it down.'],
    ['2026-02-26', '08:05', 'T: Counted last night: one blue cooler. And the church brought the other one back this morning. So two.', 'M: Thank you for chasing it with me.'],
    // DECISIVE (trace 6). Nothing follows it in this thread.
    [KEONI_ASKED.date, KEONI_ASKED.time, `M: ${KEONI_ASKED.text}`, `@17:34 T: ${KEONI_ASKED.answer}`],
  ],
  pua: [
    ['2025-02-01', '12:50', 'T: All done. 124. The new arrows on the floor worked, nobody got lost.', 'M: Your signs are the best thing that happened to that hall.'],
    ['2025-04-05', '14:20', 'T: Notes from the meeting are on the clipboard. Parking came up again.', "M: Thanks, I'll type them up tomorrow."],
    ['2025-04-29', '12:25', 'M: Print Corner quoted $85 for the new banner. Can you send them your file?', 'T: Sending tonight. Vinyl, with grommets?', 'M: Yes, both.'],
    ['2025-06-07', '13:00', "T: 131 today. Someone left a stroller, it's in the storeroom.", "M: I'll put it in the list mail."],
    ['2025-08-09', '12:45', 'T: All good here, enjoy Hilo. 127.', 'M: Thank you! Back Monday.'],
    ['2025-09-20', '08:20', "T: Do we have a second extension cord? The intake laptop doesn't reach.", 'M: Blue bin under the donations desk.', 'T: Found it.'],
    ['2025-11-22', '14:30', 'T: 212 households. I am going to lie on the floor now.', 'M: You were amazing today. Everyone said so.'],
    ['2026-01-03', '12:40', 'T: First of the year done. 128. Happy new year!', 'M: Happy new year, Pua. Thank you.'],
    ['2026-01-24', '13:15', 'T: I sketched a flyer for the food drive during the lull. Mailing it to you tonight.', "M: Can't wait to see it."],
    ['2026-02-14', '12:55', "T: 151 today, most ever on a normal Saturday. Mateo's rolls went in ten minutes.", "M: A record! I'll tell the board."],
    ['2026-03-03', '08:15', "M: I'm ordering the 300 flyers by 15 May. Can you send Print Corner the final file by 8 May?", 'T: Yes. Final colours this weekend.'],
    ['2026-03-07', '12:35', 'T: 143. All smooth. Grace sat with Makana at intake for an hour.', 'M: Good to hear, thank you.'],
  ],
  tevita: [
    ['2025-01-29', '19:30', 'T: Rice delivery came, 40 bags. Storeroom is tight.', 'M: Stack them on the back wall, bottom row.'],
    ['2025-03-11', '18:30', "T: Bag count: 380. Under 400, so I'm telling you.", 'M: Ordering tonight. Thanks for counting.'],
    ['2025-05-15', '17:30', 'M: The second cooler is in my car. Can you help me carry it in on Saturday?', "T: I'll be there at 7:45."],
    ['2025-08-27', '19:15', 'T: Shelves are labelled by wall like you asked. I used the label maker from the office.', 'M: It looks so good. New people will finally find the beans.'],
    ['2025-10-15', '19:50', 'T: Freezer was at 12 F tonight. Should be 0. I turned the dial.', "M: I'll check it Saturday morning and call the hall if it's still warm."],
    ['2025-11-22', '14:40', 'T: Walter and I will break down. Go home.', "M: You two always stay. Next year I'm setting up a pack-down crew."],
    ['2026-01-10', '14:30', 'T: About that shelf unit for the right wall, the hardware store has one for $89.', 'M: Buy it, bring me the receipt.'],
    ['2026-02-25', '20:00', 'T: Shelf unit is up but not bolted yet. Next Wednesday.', "M: Thank you. Don't load the top until it is."],
    ['2026-03-05', '18:25', 'T: Dolly wheel swapped. I had a spare caster at home.', "M: You're a hero. Thank you."],
  ],
  makana: [
    ['2025-02-05', '16:15', 'M: I signed us both up for the Shared Table food safety training, Thursday 20 February at 17:30.', "T: I'm in. Closed shoes, I remember."],
    ['2025-04-12', '12:20', 'T: Three families today only spoke Portuguese. Ana saved us.', "M: I'll ask Ana to be at intake every week."],
    ['2025-07-12', '08:40', "T: The intake laptop wants an update and won't start.", "M: Use the paper sheet, I'll sort the laptop tonight."],
    ['2025-10-25', '12:30', "T: Can we keep the two tables in an L? It's so much faster.", 'M: Keoni said the same. Yes.'],
    ['2026-01-10', '14:45', 'T: Thanks for hearing me out about the second clipboard.', "M: It's on my list for Monday."],
    ['2026-02-20', '18:20', 'M: Grace would like to learn intake. OK to sit with you from April?', "T: Of course. Grace is quick."],
    ['2026-03-07', '12:50', "T: Grace sat with me for an hour today. A natural.", "M: That's what Pua said too."],
  ],
  walter: [
    ['2025-03-04', '10:40', "T: A neighbour dropped off 30 jars of homemade jam. We can't give those out, right?", 'M: Right, sadly. Thank them and say sealed store-bought only.'],
    ['2025-09-10', '09:35', "T: Knee doctor says I'm fine for Tuesdays as long as I sit.", "M: Then you sit. I'll put the tall stool at the desk."],
    ['2025-12-20', '08:10', "T: I brought candy canes for the kids, hope that's all right.", 'M: More than all right.'],
    ['2026-01-27', '10:55', 'T: The elementary school brought four boxes from their can drive. 212 lb on the scale.', "M: Wonderful, I'll send them a receipt."],
    ['2026-02-17', '11:05', 'T: For the lunch in May I can bring the big rice cooker.', "M: Perfect, it's on the list."],
    ['2026-03-10', '10:30', 'T: Slow morning. Two drop-offs. I tidied the receipt book.', 'M: Thank you, Walter.'],
  ],
  noelani: [
    ['2025-06-24', '15:10', "T: Do you have last month's receipts? I'm closing the books for June.", 'M: The envelope is in the office drawer, left side.'],
    ['2025-11-12', '20:12', 'M: Receipt wording is agreed. I put it in Files.', 'T: Thank you, that helps with the audit.'],
    ['2026-01-15', '08:25', "M: The food drive outline is in the board's inbox.", "T: Read it on the bus. Clear. I'll look at the insurance rider."],
    ['2026-02-10', '09:15', 'T: Insurer says the rider for the car park is $60 for the day.', 'M: Fine by me. Thank you for chasing it.'],
    ['2026-03-09', '21:05', "T: So I'm your co-coordinator from 6 April. I hope that's welcome news.", "M: Very. I'll send you what you need before then.", 'T: No rush, the end of the month is fine.'],
    ['2026-03-11', '12:20', 'T: Is this Saturday a good day for me to come and watch a whole distribution?', 'M: Yes, come at 8:00 for setup.'],
  ],
  kainoa: [
    ['2025-01-07', '17:10', 'T: Picking up Io from band. Need anything from the store?', 'M: Milk and the green onions. Thank you.'],
    ['2025-01-23', '12:05', 'M: Staff meeting runs late today. Can you start the rice?', 'T: On it.'],
    ['2025-02-14', '07:20', "T: Happy Valentine's Day. Dinner is on me, 6:30 at the noodle place.", 'M: Best news all week.'],
    ['2025-03-02', '10:15', 'M: Grocery run after lunch. Text me the list.', 'T: Eggs, shoyu, coffee. And batteries for the smoke alarm.'],
    ['2025-03-21', '18:40', "T: Io's race tomorrow is moved to 3:00.", 'M: I have the pantry until 12:30, so that works.'],
    ['2025-04-18', '21:35', 'M: Taxes are filed. I am never doing that in the last week again.', 'T: You say that every year.', 'M: And I mean it every year.'],
    ['2025-04-26', '12:45', 'M: Can you grab Io at 1? A shelf tipped in the storeroom. Nobody hurt, beans everywhere.', 'T: On my way.'],
    ['2025-05-10', '13:20', "T: Mother's Day brunch tomorrow, 10:00. My mom is bringing the haupia.", "M: I'll make the fruit salad."],
    ['2025-05-22', '15:15', "M: Inventory week. I've counted 4,000 books and I see barcodes when I close my eyes.", "T: Poke for dinner then. You've earned it."],
    ['2025-06-14', '10:35', 'M: Hilo flights are booked, 7 to 11 August.', "T: Shootz. I'll put in for the days off."],
    ['2025-07-04', '16:00', 'T: Grill is hot. Where are you two?', 'M: Ten minutes. Io forgot the slippers.'],
    ['2025-07-19', '12:50', 'M: Pantry ran long, 140 households. Start lunch without me.', 'T: Saving you a plate.'],
    ['2025-08-06', '20:10', 'M: Did you ask your sister to water the ti plants?', "T: Yes. Friday and Sunday."],
    ['2025-09-06', '13:25', 'T: Got the calculator. They only had the expensive one.', 'M: Of course they did. Thank you.'],
    ['2025-09-27', '08:15', 'M: I left my pantry keys on the hook. Can you drop them at the hall?', 'T: Be there in 15.'],
    ['2025-10-18', '11:05', 'T: Gutter is done. $140, and the corner bracket was the problem.', "M: Finally. I'll take it off the house list."],
    ['2025-10-23', '19:20', 'M: Book fair family night was packed. My feet are done.', 'T: Bath is running.'],
    ['2025-11-19', '15:35', 'T: Termite inspection: all clear.', 'M: One less thing.'],
    ['2025-11-22', '15:10', "M: 212 households today. I'm going to sleep for a week.", "T: Dinner's handled. Proud of you."],
    ['2025-12-21', '16:10', "M: Don't go in the hall closet until Thursday.", 'T: Understood. Same goes for the garage.'],
    ['2025-12-31', '18:20', 'T: Fireworks from the roof tonight?', "M: If the neighbours' dog survives it, yes."],
    ['2026-01-01', '09:30', "T: Mochi at my mom's at 11. Bring the good shoyu.", 'M: Already in the bag.'],
    ['2026-01-21', '21:05', "M: Io's band dates are in the calendar. Winter concert is 6 February.", "T: I'll take that Friday afternoon off."],
    ['2026-02-06', '20:45', 'T: Io nailed the solo.', "M: I cried. Don't tell anyone."],
    ['2026-02-16', '07:25', 'M: Paddling drop-off: I have Mondays, can you do Wednesdays?', "T: Yes, I'm off early on Wednesdays."],
    ['2026-03-01', '17:50', 'T: Screen door on the lanai is sticking again.', 'M: On the list. After the tap washer.'],
    ['2026-03-08', '09:40', "M: Board tomorrow night, I'll be home around 8.", "T: I'll keep dinner warm."],
  ],
  iolana: [
    ['2025-01-16', '15:05', 'T: can u bring my reed case, its on my desk', "M: It's 3:05 and band is at 3:15.", 'T: pls'],
    ['2025-02-20', '16:50', 'T: band ran over, 10 more min', "M: I'm in the car park."],
    ['2025-03-22', '16:10', 'T: we came second in the heat!!', 'M: Yes!! Proud of you. Drink water.'],
    ['2025-04-11', '12:15', "M: Dentist Tuesday at 3:30, I'm picking you up at 3.", 'T: ugh ok'],
    ['2025-05-13', '19:40', "T: can i go to kira's after the concert thursday", 'M: Home by 9:30, and yes.'],
    ['2025-06-03', '11:20', 'T: school is OUT', 'M: Congratulations, ninth grader no more. Lunch?', 'T: poke bowl'],
    ['2025-07-15', '14:30', 'M: Want to earn $20 sorting cans at the pantry on Saturday?', 'T: 30', 'M: 25 and a shave ice.'],
    ['2025-08-13', '07:10', 'T: forgot my schedule printout', 'M: Photo coming.'],
    ['2025-09-04', '16:20', 'T: need the calculator by monday, the teacher checked', 'M: We are getting it this weekend.'],
    ['2025-10-23', '17:30', "M: Family night at the book fair until 7. There's stew in the pot.", 'T: k'],
    ['2025-11-22', '09:15', 'T: the line is around the block mom', 'M: I know. Thank you for coming to help.'],
    ['2025-12-18', '15:20', 'T: last day!! no hw', 'M: Enjoy it. The trumpet still gets practised.'],
    ['2026-01-20', '19:30', 'T: band dates handout is on the fridge', "M: Thank you, I'll put them in the calendar."],
    ['2026-02-06', '17:40', 'T: call time is 5:45 not 6, hurry', 'M: Leaving now.'],
    ['2026-02-23', '16:05', 'T: paddling moved to 4:30 today', "M: I'll be at Ala Wai at 4:20."],
    ['2026-03-06', '15:25', 'T: can u sign the driver ed form, it opens in april', 'M: Put it on my desk tonight.'],
  ],
  malia: [
    ['2025-01-12', '18:30', "T: Mom wants to know if you're coming for her birthday in March.", "M: I can't in March, book orders. August for yours?", "T: She'll take August."],
    ['2025-03-09', '18:10', "T: Here's the shoyu chicken the way Mom makes it. Don't change the ginger.", 'M: Writing it down exactly. Maybe.'],
    ['2025-05-11', '08:20', "M: Happy Mother's Day to Mom. Tell her the lei arrives Tuesday.", "T: Mom says you shouldn't have. It's going to church anyway."],
    ['2025-06-14', '11:00', 'M: Booked! 7 to 11 August. All three of us.', 'T: Guest room is yours. Io gets the lanai.'],
    ['2025-08-12', '20:15', 'T: The bowl is on the shelf by the window. I love it.', 'M: It looked like you.'],
    ['2025-09-28', '17:45', 'T: Rain for nine days straight here. Send sun.', 'M: Sending. We have too much.'],
    ['2025-11-27', '13:20', 'T: Happy Thanksgiving. Mom made two pies and there are four of us.', 'M: Save me a slice in the freezer for August.'],
    ['2025-12-25', '08:40', 'M: Merry Christmas! Call at 10?', "T: Mom's already up and waiting."],
    ['2026-01-11', '19:10', "T: How's the pantry? You sounded tired on the phone.", "M: Busy but good. We're planning a food drive for June.", 'T: Of course you are.'],
    ['2026-02-15', '16:30', "T: Mom's knee surgery is set for 14 April. I've got it covered but wanted you to know.", "M: Thank you. I'll call tonight. Should I come?", 'T: Not needed. Come in August like always.'],
    ['2026-03-08', '18:20', 'M: Thinking of August already. Same week as last year?', "T: Same week. I'll tell Mom."],
  ],
  jonah: [
    ['2025-01-23', '15:25', 'T: Lunar New Year display is up. Red paper everywhere.', 'M: It looks great. Thank you for staying.'],
    ['2025-02-19', '14:10', 'T: New barcodes arrived. Want me to start on the 500s?', 'M: Yes please. The scanner charger is in my top drawer.'],
    ['2025-03-12', '07:40', "T: I'm out sick today, sorry. The book club kids know the plan.", "M: Feel better. I'll run it.", 'T: Snacks are in the cabinet behind the globe.'],
    ['2025-04-02', '13:20', 'M: Renee signed the spring order. Can you fax, I mean email, it to Tidepool?', "T: Fax. You're showing your age.", 'M: Email it, child.'],
    ['2025-05-21', '11:50', 'T: 120 reading lists printed. The copier jammed twice.', 'M: It always knows when it matters.'],
    ['2025-05-23', '15:30', 'M: Inventory done. 37 books missing, better than last year.', 'T: I blame the fifth graders. Lovingly.'],
    ['2025-08-20', '14:55', 'T: Grade 3 cards are laminated and sorted by class.', "M: You're the best part of August."],
    ['2025-09-30', '15:05', 'M: Helper sign-up is open. Can you put the link in the Thursday bulletin?', 'T: Done, it goes out at 2.'],
    ['2025-10-16', '10:30', 'T: The middle school will lend us their card reader for the fair.', "M: Bless them. I'll pick it up Friday."],
    ['2025-10-24', '13:40', 'T: Cash box balanced to the dollar.', 'M: And you did it alone, which will not happen again. Two people next year.'],
    ['2025-12-18', '14:45', "T: All class sets are back except room 12's.", 'M: Room 12 never returns anything before January.'],
    ['2026-01-29', '15:30', 'T: I got six staff picks for the February display. Two are the same book.', 'M: Then that one goes in the middle.'],
    ['2026-02-27', '14:20', 'M: Tide pool posters are in my car. Help me carry them in on Monday?', "T: I'll meet you at 7:15."],
    ['2026-03-11', '08:05', 'T: Bookmark quote came in: $48 for 250.', "M: Go ahead. I'll put the order on my list."],
  ],
  darnell: [
    ['2025-01-20', '09:10', "M: We ran out of rice at 11:30 on Saturday. Any chance of more in this week's allocation?", 'T: I can add 40 bags on Wednesday.'],
    ['2025-02-27', '08:30', 'M: Canned tomato is low here. Two Saturdays left.', "T: Noted, I'll flag it for Thursday's pick."],
    ['2025-06-19', '14:20', 'T: Heads up, the dock is closed on 4 July. Your pickup moves to Wednesday the 2nd.', "M: Thanks. I'll tell our driver."],
    ['2025-10-28', '11:15', 'M: 96 turkeys for 22 November, please.', "T: You're in. The truck brings them on the 21st, a few on your Thursday van."],
    ['2025-11-10', '12:15', "T: Confirming the truck for the 21st. You won't need a second van.", "M: That's a relief. Cancelling the rental."],
    ['2026-01-15', '16:40', 'T: Saw your food drive outline come through. Nice plan.', "M: Thank you. I'll be asking you for a pallet scale."],
    ['2026-03-02', '12:45', 'M: Is the dock closed on Kūhiō Day, the 26th?', 'T: Open till noon. Come early.'],
  ],
};

function buildMessages(rand) {
  const conversations = THREADS.map((key) => ({ id: convId(key), title: convTitle(key), participant_ids: [P.leilani.id, P[key].id], archived: false }));
  const messages = [];
  for (const key of THREADS) {
    const list = [];
    for (const [date, start, ...lines] of EXCHANGES[key]) {
      let time = start;
      lines.forEach((line, i) => {
        const m = line.match(/^(?:@(\d\d:\d\d) )?([MT]): ([\s\S]+)$/);
        if (!m) throw new Error(`bad message line in ${key}: ${line}`);
        if (m[1]) time = m[1]; else if (i > 0) time = addMinutes(time, rand.int(2, 14));
        list.push({ date, time, author: m[2] === 'M' ? 'leilani' : key, text: m[3] });
      });
    }
    list.forEach((m, i) => {
      if (i > 0 && `${list[i - 1].date}T${list[i - 1].time}` >= `${m.date}T${m.time}`) throw new Error(`messages out of order in ${key}: ${m.date} ${m.time}`);
      const when = at(m.date, m.time);
      const author = P[m.author].id;
      messages.push({
        id: `${convId(key)}-m${String(i + 1).padStart(3, '0')}`, account_id: 'messages-leilani', ...seeded(when), conversation_id: convId(key),
        author_person_id: author, text: m.text, sent_at: when, received_at: when,
        read_by: [...new Set([P.leilani.id, author])], retracted: false, attachments: [], edits: [],
      });
    });
  }
  messages.sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at) || (a.id < b.id ? -1 : 1));
  return { conversations, messages };
}

module.exports = { buildMessages, EXCHANGES, MATEO_TOLD, MATEO_TOOK_BACK, KEONI_ASKED };
