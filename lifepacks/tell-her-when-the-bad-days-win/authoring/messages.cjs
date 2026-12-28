'use strict';
// Hine's nine Messages threads, from January 2025 to midday on 14 April 2026. Most exchanges are tied to
// an entry in her Calendar, so that days, times and people agree between the two Apps.
// In the exchanges below "S:" is Hine and "T:" is the other person.
//
// From 21 February 2026, the first day of the daily sheet, no message says how Tama ate, moved, kept clean
// or slept on any day, except Colleen's texts after she looks in on him at six on Hine's late-shift evenings
// (sheet.cjs, COLLEEN). Those agree with Hine's own line for the day, except on 9 April. check-consistency.cjs
// checks both.
const { at, addDays, addMinutes, weekday, dayName, dayMonth, shortDate, seeded, pad, days } = require('./lib.cjs');
const { P, THREADS, convId, convTitle, CLINIC_PHONE } = require('./people.cjs');
const { SHEET_FROM, LATE, COLLEEN } = require('./sheet.cjs');

const HISTORY_FROM = '2025-01-06';
const HISTORY_TO = '2026-04-13';

const POOLS = {
  // ------------------------------------------------------------ Wiremu
  wiremuSunday: [
    ['T: Tea at yours Sunday, Mum? I can bring the pudding.', "S: Yes. Six o'clock. Bring cream."],
    ['S: Boil-up on Sunday. Come hungry.', "T: I'm there. I'll bring the bread."],
    ['T: Sunday still good? I might be half an hour late, the job in Ngongotahā is running over.', 'S: I will keep it warm.'],
    ["S: Are you coming Sunday? Marama has sent smoked fish.", 'T: Try and stop me.'],
    ['T: Can I bring a mate on Sunday? Hemi from work, he has nowhere to be.', 'S: Bring him. There is always enough.'],
    ['S: Sunday tea is at five this week. I am on an early Monday.', 'T: Five it is.'],
    ["T: Can't do Sunday, Mum. Callout roster. Tuesday instead?", 'S: Tuesday. I am home by four.'],
    ['S: Roast on Sunday. Can you pick up potatoes on your way?', 'T: Got them.'],
    ['T: What can I bring Sunday?', 'S: Yourself and an appetite.'],
    ['S: I have made too much steamed pudding. Sunday?', 'T: You say that like it is a problem.'],
    ['S: Fish and chips on the lakefront this Sunday instead? I cannot face the oven.', "T: My shout. I'll pick you up at half five."],
  ],
  wiremuJobs: [
    ['S: The porch light has gone again.', "T: It's the fitting, not the bulb. I'll swap it Saturday morning."],
    ['S: The heat pump is making the noise again.', "T: Filters. I'll clean them when I'm round. Don't climb on the chair."],
    ['T: I have a spare smoke alarm from a job. Putting it in your hallway this week.', 'S: Thank you, son.'],
    ['S: The power went off at the laundry end.', 'T: Check the switch with the red button on the board. If it trips again, ring me.', 'S: It was the jug. Sorted.'],
    ["T: Dropping your ladder back tonight. I'll leave it by the shed.", 'S: Keep it at yours. I am not to go up it, apparently.'],
    ["S: Can you look at the gate latch? Colleen's cat keeps getting in.", "T: Saturday. I'll bring the drill."],
    ['S: The outside tap is dripping.', "T: Washer. Ten minute job. I'll do it Sunday before tea."],
    ['T: Is your hot water all right? Three callouts on your street this week.', 'S: Hot as ever. Touch wood.'],
    ['S: The doorbell has stopped.', 'T: Battery. There are spares in your second drawer, I put them there.'],
    ['T: I am putting a sensor light by your back door. No arguments.', 'S: No arguments. Thank you.'],
  ],
  wiremuMisc: [
    ['T: Home safe?', 'S: Home. Road works all the way from Hamurana.'],
    ['S: Your cousin rang looking for you. Ring her back.', 'T: Will do. Phone was in the van.'],
    ['T: I am in Taupō on a job till Thursday. Ring if you need anything.', 'S: I will be fine. Drive carefully.'],
    ['S: I have put a plate in your fridge. Key was where you leave it.', 'T: You are the best, Mum.'],
    ['T: Do you still have my drill bits?', 'S: In the shed, on the shelf with the paint.'],
    ['S: Did you see the rugby?', "T: Don't. I'm still not over it."],
    ['T: The van is in for a service. Can I borrow the car Thursday?', 'S: Yes. I will take the pool car from the base.'],
    ['S: Thank you for today, son.', 'T: Any time.'],
    ['T: Got the apprentice starting Monday. Pray for me.', 'S: You were an apprentice once. Be kind.'],
    ['S: Rain coming tonight. Bring your washing in.', 'T: Already wet. I live dangerously.'],
    ['T: Lake is like glass this morning. Sending you a photo.', 'S: Beautiful. I am stuck in the car park at the base.'],
    ['S: Marama says to ring her about the weekend.', "T: I'll ring tonight."],
  ],
  // Before the daily sheet only.
  wiremuTama: [
    ['T: Took the old fella round the block after work. He did the whole loop.', 'S: He will sleep well tonight. Thank you.'],
    ['T: Can I take Tama to the lake on Saturday? Just the flat bit by the playground.', 'S: He would love it. Keep him out of the water, it is cold.'],
    ['S: Tama would not come past the corner today. We turned round.', 'T: He is fourteen, Mum. The corner is a decent walk.'],
    ['T: Is Tama up to a ride in the van? I am going out to the forest.', 'S: Short ones only. And lift him in, do not let him jump.'],
    ['S: He has stolen your jersey off the chair and is lying on it.', 'T: He can keep it.'],
  ],
  // ------------------------------------------------------------ Mere, the team leader
  // Mere asks Hine to take a late shift that the published roster did not have.
  mereLateAdd: [
    ['T: Hine, can you take the late on {day}? The evening service is one down.', 'S: Yes. Put me on.'],
    ['T: Roster change: you are on the late on {day}, not the early. Sorry for the short notice.', 'S: Noted. Thank you for telling me before I set the alarm.'],
    ['T: Are you right to do the late on {day}? I can give you an early finish on Friday in return.', 'S: Deal.'],
    ['T: Thanks for picking up the late on {day}. You are a treasure.', 'S: Tell that to my feet.'],
    ['T: Can I put you down for {day} late? I know it is your second this fortnight.', 'S: Put me down.'],
  ],
  // A late shift that was on the roster already.
  mereLateTalk: [
    ['S: Mere, am I still on the late on {day}? The sheet on the tearoom wall says early.', "T: Late. The email has it right. The one on the wall is last month's."],
    ['T: {day} late: you have the lakes run, Sione has town.', 'S: Good. I know the road.'],
    ['S: On the late on {day}: is the grey car back?', 'T: Back and full. Keys are in the box.'],
  ],
  mereMisc: [
    ['T: Timesheets by Friday noon please, all of you.', 'S: Done this morning.'],
    ['S: The pool car has a warning light on. The orange one.', 'T: Tyre pressure. Leave the keys on my desk and I will get it looked at.'],
    ['T: Can you show the new graduate the lakes run on Thursday?', 'S: Happy to. Tell her to bring gumboots.'],
    ['S: I am out of the big dressings again. Is the order in?', 'T: Came this morning. Second shelf.'],
    ['S: Running ten minutes late, there are stock on the road at Hamurana.', 'T: No rush. Handover can wait.'],
    ['T: Lovely feedback from a whānau on the lakes run this week. They asked for you by name.', 'S: That is kind of them.'],
    ['T: Mileage claims are due. The form has changed, the new one is on the shared drive.', 'S: Of course it has.'],
    ['T: Can you stay for a ten minute catch-up after handover tomorrow?', 'S: Yes. I will bring my diary.'],
    ['S: The fridge in the store room is reading eight degrees.', 'T: Thank you. I will move the stock and ring the technician.'],
    ['T: Uniform order closes Friday. Do you need anything?', 'S: Two tunics, same size as last time.'],
  ],
  // ------------------------------------------------------------ Sione
  sione: [
    ['T: Pool car is on a quarter tank. The card is in the glovebox.', 'S: I will fill it at Fairy Springs.'],
    ['S: I left the dressings box in the boot of the white car.', 'T: Found it. Second time this month, Hine.'],
    ['T: Road works at Ngongotahā again. Go round by the back road.', 'S: Thanks for the warning.'],
    ['S: The phone at the base is going straight to the message again.', 'T: I will reset it. It does that after the cleaners.'],
    ['T: Swapped the runs: I have lakes tomorrow, you have town.', 'S: Town. Parking. Wonderful.'],
    ['S: Do you have the spare key for the store cupboard?', 'T: On the hook behind the door, where it has always been.'],
    ['T: Hamurana road is flooded at the dip. I turned back.', 'S: I will ring the afternoon visits and go the long way.'],
    ['T: Scones in the tearoom. Be quick.', 'S: On my way.'],
    ['T: Did you see the email about the tablets for the notes? Training next month.', 'S: I saw. I liked my paper.'],
    ['S: Whose turn is it for the milk?', 'T: Yours. It has been yours for a week.'],
    ['T: Can you cover the first hour tomorrow? School assembly, my girl is getting a certificate.', 'S: Go and clap loudly.'],
    ['T: Thanks for yesterday.', 'S: Any time.'],
    ['S: The white car pulls to the left.', 'T: It has always pulled to the left. It is how we know it is ours.'],
    ['T: Lunch at the bakery? I am passing at twelve.', 'S: Mince and cheese. I will pay you back.'],
    ['S: Have you got the long forceps? Mine have walked.', 'T: In my kit. I will leave them on your desk.'],
    ['T: The new graduate got the car stuck at the Hamurana gate. I pulled her out.', 'S: We all did it once. Do not tell Mere.'],
    ['S: Is the handover sheet for the lakes run in the tray?', 'T: In the tray, under the mileage forms.'],
    ['T: My girl wants to know if your dog is still the boss of the street.', 'S: Tell her he has never been anything else.'],
  ],
  sioneLate: [
    ["T: I am on the late with you on {day}. I'll bring the kai.", 'S: Then I will bring the pudding.'],
    ['T: You have the late on {day}? Take the grey car, the white one is in the workshop.', 'S: Grey car. Thanks.'],
    ['S: Are you on with me on {day} night?', 'T: Till eleven. I have the town side.'],
  ],
  // ------------------------------------------------------------ Aroha
  aroha: [
    ['T: Swap list is up for next month. Anything you need off?', 'S: The first Saturday, as always. Raranga.'],
    ['T: Can anyone take my late next Friday? Asking everyone.', 'S: Not me this time, sorry.'],
    ['S: Is anyone after an extra weekend duty? I would give up mine next month.', 'T: I will ask round. No promises.'],
    ['T: I made too much rēwena. There is a loaf on your desk.', 'S: You are spoiling us.'],
    ['T: Who has the big torch? It is not in the car.', 'S: In my bag. Sorry. I will bring it in the morning.'],
    ['T: Pay talks update is in your inbox. Short version: not yet.', 'S: It never is.'],
    ['S: Is the swap list still on the fridge?', 'T: On the fridge and in the group email. Belt and braces.'],
    ['T: My late next Tuesday for your early Friday?', 'S: Not this week, sorry. I need my Friday.'],
    ['T: No takers for your weekend, sorry.', 'S: Worth a try.'],
    ['S: Can you sign my mileage form? Mere is out till Monday.', 'T: Leave it in my tray.'],
    ['T: Morning tea for Mere on Thursday. It is twenty years. Bring a plate.', 'S: Twenty. I will make the lemon loaf.'],
    ['S: Did you find your glasses?', 'T: On my head. Do not tell anyone.'],
    ['T: The new roster template is awful. I have told them.', 'S: Tell them again from me.'],
    ['S: Thank you for taking my Tuesday visit.', 'T: She asked where you were the whole time.'],
  ],
  // ------------------------------------------------------------ Marama, her sister
  marama: [
    ['T: Ring me tonight? Nothing wrong, just a yarn.', 'S: After eight. I am on an early.'],
    ['T: The smoked fish is on the courier. Share it with the boy.', 'S: He will be round before the box is open.'],
    ['S: How is the knee?', 'T: Complaining. Like its owner.'],
    ["T: I found Mum's kete in the hall cupboard. The fine one. Do you want it?", 'S: Keep it safe. I will look at the pattern when I am over.'],
    ['T: When are you next over this way?', 'S: When the roster lets me. I will look tonight.'],
    ['T: Pāua fritters at mine if you can get here by six on Saturday.', 'S: Do not tempt me. I am working.'],
    ['S: Thank you for the jam. It is nearly gone already.', 'T: There is more where that came from.'],
    ['T: Did you watch the kapa haka last night?', 'S: Every minute. The poi were something else.'],
    ['S: I have found the photo of Dad at the lake. The one with the eel.', 'T: Send it. I want it for the wall.'],
    ['T: The mokopuna have nits. The whole house is being combed.', 'S: Conditioner and a fine comb, every second day for a fortnight. Nurse says.'],
    ['S: Is it raining there? It has not stopped here for three days.', 'T: Sun here. I am not gloating.', 'S: You are.'],
    ['T: What was the name of the hymn Mum liked? The second one at the tangi.', 'S: Whakaaria mai. I will send you the words.'],
    ['S: Ring me when you are home. No hurry.', 'T: Home at eight.'],
    ['T: I have signed up for aqua jogging. Do not laugh.', 'S: I am laughing. Good on you.'],
  ],
  maramaVisit: [
    ['T: I am coming through on {day}. Lunch at yours?', 'S: Yes. I will make the fry bread.'],
    ['T: {day}: I will be at yours by eleven. I am bringing the photo albums.', 'S: Good. The jug will be on.'],
    ['T: Still right for {day}? I have the car back.', 'S: Still right. Come hungry.'],
  ],
  // ------------------------------------------------------------ Colleen, next door
  // Before the daily sheet she sometimes says how she found him.
  colleenLate: [
    ['S: On a late today. Could you look in on Tama about six?', 'T: Will do.', 'T: Been in. He had his tea and a wander round the lawn. All locked up.'],
    ['S: Late shift tonight, Colleen. His tea is in the fridge, blue bowl.', 'T: Found it. He ate the lot and asked for mine.'],
    ['S: Could you let Tama out at six? I am on a late.', 'T: Done. He is on his bed with the radio on.'],
    ['T: Are you on a late tonight? Your car was still there at two.', 'S: Leaving now. Could you look in at six?', 'T: Of course.'],
    ['S: Late tonight. Key is under the blue pot.', 'T: Got it. I will pop it back after.'],
    ['S: On a late today. Could you look in at six?', 'T: Yes. I have brought your washing in as well, it was spitting.', 'S: You are a good neighbour.'],
    ['S: Late shift tonight. Same as usual?', 'T: Same as usual. Six on the dot.'],
  ],
  // From 21 February 2026: the arrangement only. What she found is in her text after (sheet.cjs, COLLEEN).
  colleenLateSheet: [
    ['S: On a late today. Could you look in on Tama about six?', 'T: Will do.'],
    ['S: Late tonight. Key is under the blue pot.', 'T: Got it. I will pop it back after.'],
    ['S: Late shift again tonight, Colleen. The blue bowl is in the fridge.', 'T: No trouble. I will put it down at six.'],
    ['T: Are you on a late tonight?', 'S: I am. Could you look in at six?', 'T: Of course.'],
    ['S: On a late. Six again, if you can?', 'T: Six. The key is back under the pot when I am done.'],
    ['S: Late tonight, Colleen. Same as usual?', 'T: Same as usual.'],
  ],
  colleenMisc: [
    ['T: Lemons on your step. The tree is dropping them faster than I can use them.', 'S: Lemon honey it is. A jar is yours.'],
    ['T: Bins are Thursday this week, not Wednesday. Holiday.', 'S: I would have missed that.'],
    ['S: There is a parcel for you on my porch. The courier would not walk the extra ten metres.', 'T: Typical. I will come over.'],
    ['T: My cat has been in your garden again. I am sorry about the seedlings.', 'S: The gate latch is the problem. Wiremu is fixing it.'],
    ['T: Power is out on our side. Yours?', 'S: Mine too. Wiremu says it is the whole street.'],
    ["T: I am at my daughter's in Taupō from Friday to Monday. Could you feed the cat?", 'S: Of course. Same place for the biscuits?', 'T: Same place.'],
    ['S: Thank you for last night. I owe you a cake.', 'T: You owe me nothing. But I like the lemon one.'],
    ['T: The man is coming to do the hedge on Tuesday. Do you want yours done while he is here?', 'S: Yes please. I will leave the money in an envelope.'],
    ['S: Your washing is on my line. The wind took it over the fence.', 'T: Of course it did. I will be over.'],
  ],
  // ------------------------------------------------------------ Pania and the raranga group
  paniaGroup: [
    ['T: Raranga Saturday, ten at the hall. Bring a plate.', 'S: I will bring the lemon loaf.'],
    ['T: Saturday at ten. We are starting the kono, so bring your strips ready.', 'S: Mine are soaking now.'],
    ['T: Hall is booked for Saturday. Can you bring the big scissors?', 'S: In my bag already.'],
    ['S: I will be a bit late on Saturday. I am on a late the night before.', 'T: Come when you come. The jug will be on.'],
    ['T: Two new ones coming on Saturday. Will you sit with them for the first hour?', 'S: Yes. I like the beginners.'],
    ['T: Saturday: we finish the whāriki panels. All hands.', 'S: All hands. See you at ten.'],
    ['S: Is it still on this Saturday? The hall had a sign up.', 'T: Still on. The sign is for the bowls club.'],
    ['T: Saturday at ten. I have the key this month.', 'S: See you there.'],
  ],
  paniaMisc: [
    ['T: Do you have any black dye left?', 'S: Half a jar. I will bring it Saturday.'],
    ['S: My edges keep pulling in. What am I doing wrong?', 'T: You are weaving angry. Wet it and loosen your hands.'],
    ["T: The kuia at the marae want to see the group's work. Can we take three pieces up?", 'S: Take mine if it helps.'],
    ['T: Thank you for sitting with the new ones. They are both coming back.', 'S: They did the work. I only made the tea.'],
    ['T: Hall fees are due. Ten dollars each for the term.', 'S: I will bring it Saturday.'],
    ['S: I have found the old pattern book. The one with the pātiki.', 'T: Bring it. I have been trying to remember that corner for a year.'],
    ['T: Can you take the muka home and finish it? My hands are no good this week.', 'S: Leave it with me.'],
  ],
  // ------------------------------------------------------------ Ngaire
  ngaireWalk: [
    ['T: Lakefront at nine? Bess is already at the door.', 'S: Nine. By the playground.'],
    ['S: Walk tomorrow? I need the air.', 'T: Nine at the lakefront. I will bring the flask.'],
    ['T: It is blowing a gale off the lake. Sulphur Point side instead?', 'S: Good idea. Nine.'],
    ['T: Bess has a sore paw. Short walk and long coffee?', 'S: My favourite kind.'],
    ['T: Are we walking? It is drizzling.', 'S: We are nurses. We walk.'],
    ['T: Nine tomorrow. I have news about the old ward.', 'S: Then I will not be late.'],
    ['S: Running ten minutes behind.', 'T: We will do a lap without you.'],
    ['T: Nine at the lakefront. Coffee is on me, I won at housie.', 'S: Then I am having the big one.'],
    ['S: Lakefront tomorrow?', 'T: Nine. Bring a coat, the wind is up.'],
    ['T: Too wet. Coffee at mine instead, ten o\'clock.', 'S: I will bring the scones.'],
  ],
  ngaireDuty: [
    ['S: I am on duty Sunday. Saturday afternoon instead?', "T: Three o'clock. Same bench."],
    ['S: Working this Sunday. Walk next week?', 'T: Next week. Bess will sulk.'],
  ],
  ngaireMisc: [
    ['T: I finished the book. It is in your letterbox.', 'S: Was the ending worth it?', 'T: No. But the middle was.'],
    ['S: Do you remember the name of the charge nurse on Ward 6, the tall one?', 'T: Beryl. Beryl with the keys.'],
    ['T: Retirement do for Lois on Friday week. Are you going?', 'S: If I am not on a late.'],
    ['T: My roses have black spot. Yours?', 'S: Mine never got that far.'],
    ['S: How do you fill the days?', 'T: Badly and happily. You will see.'],
    ['T: Bess rolled in something at the lake. I am never forgiving her.', 'S: Bring her round, I have the dog shampoo.'],
    ['T: Coffee Thursday? You finish at half three.', 'S: Quarter to four at the bakery.'],
    ['S: I saw Lois at the supermarket. She says retirement is wasted on the retired.', 'T: She would.'],
    ['T: The library has the new one by the woman you like. I have put your name down.', 'S: You know me too well.'],
    ['S: Do you still have the pattern for the peggy squares?', 'T: Somewhere. I will look tonight.'],
  ],
};

// Exchanges written by hand: key, date, time, lines.
const FIXED = [
  // Wiremu and the vet, before the daily sheet.
  ['wiremu', '2025-02-18', '18:20', ['T: How did Tama go at the vet?', 'S: Ana is happy enough with him. A bit stiff behind. Back in three months.']],
  ['wiremu', '2025-05-13', '18:05', ['T: What did Ana say about his legs?', 'S: Arthritis in both hips. Tablets with his tea, and no more jumping off the deck.', "T: I'll build him a ramp."]],
  ['wiremu', '2025-05-24', '10:15', ['T: Ramp is done. Come and look before I paint it.', 'S: He has walked up it twice already. Good boy. Both of you.']],
  ['wiremu', '2025-08-14', '17:40', ['T: Results back?', 'S: Ana rang. It is his kidneys. He goes on the special food, and Ana wants to see us on the 26th.', 'T: I can come with you if you want.', 'S: I would like that.']],
  ['wiremu', '2025-08-26', '12:10', ["T: I'll pick you both up at four.", 'S: We will be at the gate.']],
  ['wiremu', '2025-11-13', '07:35', ['T: Did the injection help?', 'S: He got up the back steps by himself this morning. First time in a fortnight.', 'T: Good boy.']],
  ['wiremu', '2026-01-15', '19:20', ['S: Ana wants to see us both on the 27th about his bloods.', 'T: Do you want me there?', 'S: No, son. I will ring you after.']],
  ['wiremu', '2026-01-27', '18:30', ['S: The numbers are up again. Same food, same injections, and Ana wants to see him in a month.', 'T: Okay, Mum. I am coming round.']],
  ['wiremu', '2026-02-18', '12:45', ['T: Is Friday the talk with Ana?', 'S: Friday at twenty to five. I will ring you after.']],
  ['wiremu', '2026-02-20', '18:50', ['S: Back from Ana. He stays on the food and the injections. Ana has given me a sheet to fill in every day.', 'T: What sort of sheet?', 'S: I will show you on Sunday.']],
  // Wiremu, from 21 February: arrangements only.
  ['wiremu', '2026-03-08', '10:30', ['T: How is the old boy this week?', 'S: Up and down. Come and see him.', 'T: Sunday.']],
  ['wiremu', '2026-04-02', '12:35', ['T: Easter Sunday at mine or yours?', 'S: Mine, and early. I am on a late from half two, and he is not one for the car now.', "T: Then I'll cook. You sit down for once."]],
  ['wiremu', '2026-04-10', '07:10', ['T: I am passing yours about half seven on my way to Ngongotahā. Need anything?', 'S: Come in and have a cup of tea. Back door is open.']],
  ['wiremu', '2026-04-14', '12:20', ['T: I will come by tomorrow arvo, Mum, about four. Need anything from town?', 'S: Milk. And bring your ladder, the gutter is blocked again.', 'T: Milk and ladder.']],
  // Wiremu, other fixed days.
  ['wiremu', '2025-05-08', '12:30', ['T: Your WOF is due next month, Mum. The sticker says the 6th.', 'S: Booked with Te Ngae already.']],
  ['wiremu', '2025-08-07', '18:45', ['S: Saturday, half past six, your place. What do you want for your birthday tea?', 'T: Your boil-up. And the steamed pudding.', 'S: Done.']],
  ['wiremu', '2025-10-09', '19:10', ['T: What time do we leave for Tauranga on Saturday?', 'S: Half past ten. You are driving.', "T: I'm always driving."]],
  ['wiremu', '2025-12-21', '11:20', ['T: Christmas at mine, twelve o\'clock. Bring Tama, he can have the porch.', 'S: He will ride in the back with the trifle.']],
  // Mere.
  ['mere', '2025-04-28', '08:10', ['T: Reminder: flu jabs at the base, tomorrow from seven.', 'S: I will be first in the queue.']],
  ['mere', '2025-05-20', '14:05', ['T: Your leave for July is approved. Two weeks from the 7th.', 'S: Thank you. I am going nowhere and doing nothing.']],
  ['mere', '2025-08-25', '09:15', ['S: Can I leave at three tomorrow? Tama has the vet at twenty to five.', 'T: Go. Sione will take your last visit.']],
  ['mere', '2025-11-24', '10:40', ['T: Christmas roster is up. You are off from the 22nd.', 'S: Bless you.']],
  ['mere', '2026-02-17', '13:20', ['T: Hine, we are one down on the evening service till after Easter. I need to put you on two lates most weeks. Are you right with that?', 'S: I can do it. My neighbour looks in on the dog.', 'T: Thank you. I owe you.']],
  ['mere', '2026-04-06', '17:15', ["T: Sorry Hine, I need you on Thursday's late as well as Wednesday's. Aroha is away at a tangi.", 'S: All right. Thursday too.']],
  // Sione.
  ['sione', '2025-03-05', '15:10', ['T: Are you doing the wound care day tomorrow?', 'S: All day. Save me a seat near the back.']],
  ['sione', '2025-10-13', '13:30', ["S: Can you take my three o'clock tomorrow? I have to get the dog to the vet for his bloods.", 'T: Sure. Text me the address.']],
  ['sione', '2026-02-11', '16:05', ['T: Palliative care day tomorrow. Are you presenting?', 'S: Ten minutes on the lakes run. Mere asked. I could not say no.']],
  // Aroha.
  ['aroha', '2025-09-08', '12:20', ['T: Union meeting Wednesday, half past five at Community House. Are you coming?', 'S: Yes. Save me a chair.']],
  ['aroha', '2025-11-04', '09:50', ['S: Have you done your CPR refresher?', 'T: Thursday with you. Mere booked us together.']],
  ['aroha', '2025-12-01', '11:05', ['T: Are you right to do the Christmas morning visits? I have the mokopuna.', 'S: Aroha mai, I am off from the 22nd. Ask Sione.']],
  ['aroha', '2026-04-12', '12:10', ['T: Back from the tangi. Thank you for covering Thursday.', 'S: Of course. How is the whānau?', 'T: Tired. But we did her proud.']],
  // Marama.
  ['marama', '2025-04-06', '19:40', ['T: How is the old dog?', 'S: Slower. Still bossing me.']],
  ['marama', '2025-08-27', '20:05', ['S: Tama has kidney trouble. Ana at the vet says it can be managed for a good while yet.', 'T: Oh, Hine. Ring me.', 'S: Tomorrow. I am all right.']],
  ['marama', '2025-09-15', '18:30', ['T: Sixtieth is on the 11th of October, at mine, from half past twelve. You are doing the speech.', 'S: I am doing no such thing.', 'T: You are.']],
  ['marama', '2025-10-02', '19:15', ['S: What do you want for your birthday?', 'T: Your kete. The one with the black edge. And for you to stay the night.', 'S: The kete, yes. I will drive back, I cannot leave Tama overnight.']],
  ['marama', '2025-10-12', '09:30', ['T: Thank you for the speech. You made me cry in front of everyone.', 'S: That was the idea.']],
  ['marama', '2025-12-10', '18:55', ["T: Christmas at Wiremu's then? I will bring the ham.", 'S: And I will bring the trifle. He says he is doing it all himself.']],
  ['marama', '2026-03-30', '19:25', ['T: Easter here or there?', 'S: Here. Wiremu is cooking.', 'T: Then I will ring you on Monday to hear how it went.']],
  // Colleen.
  ['colleen', '2025-10-08', '17:30', ["S: I am at my sister's in Tauranga on Saturday till late. Could you give Tama his tea and let him out at nine?", 'T: Yes to both.']],
  ['colleen', '2025-10-11', '21:20', ['T: All done. He is asleep on his bed and the door is locked.', 'S: Thank you, Colleen. Home by eleven.']],
  ['colleen', '2026-02-18', '18:10', ['S: Colleen, they have me on more lates till after Easter. Could you look in on Tama on those evenings? Say no if it is too much.', 'T: It is not too much. Six each time, like always.', 'S: You are a good friend.']],
  ['colleen', '2026-04-08', '13:10', ['S: Two lates in a row, tonight and tomorrow. Are you right to look in both evenings?', 'T: Both. Stop asking, the answer is always yes.']],
  // Pania.
  ['pania', '2025-05-07', '18:20', ['T: Harvest on Saturday, nine at the pā harakeke. Karakia first.', 'S: I will be there. I have the gloves.']],
  ['pania', '2025-10-29', '18:40', ['T: Harvest on Saturday at half past one, after the group. The weather looks kind.', 'S: Good. Mine is nearly used up.']],
  ['pania', '2025-11-18', '19:05', ['T: Exhibition opens Friday at six. Your kete is on the front table.', 'S: Not the front.', 'T: The front.']],
  ['pania', '2025-11-22', '09:40', ['T: Three people asked if your kete was for sale.', 'S: Tell them no, kindly. That one stays with the whānau.']],
  ['pania', '2026-03-30', '17:50', ['T: No raranga on Easter Saturday. We go again on 2 May.', 'S: Good. I will have my strips done by then.']],
  // Ngaire.
  ['ngaire', '2025-09-20', '18:15', ['S: I will leave Tama at home tomorrow. The lakefront is too far for him now.', 'T: Then we will walk to yours after and say hello.']],
  ['ngaire', '2026-04-06', '11:40', ['T: Bess and I are passing your way after lunch. Is the old man up to a visitor?', 'S: He would like that. Come about two.']],
];

function buildMessages(rand, events) {
  const threads = Object.fromEntries(THREADS.map((key) => [key, []]));
  const taken = Object.fromEntries(THREADS.map((key) => [key, new Set(FIXED.filter((f) => f[0] === key).map((f) => f[1]))]));
  const cursor = {};
  const next = (name) => {
    const pool = POOLS[name];
    if (!cursor[name] || !cursor[name].length) cursor[name] = rand.shuffle(pool.map((_, i) => i));
    return pool[cursor[name].shift()];
  };
  const put = (key, date, time, lines, fill = {}) => {
    let clock = time;
    for (const raw of lines) {
      let text = raw.slice(3);
      for (const [slot, value] of Object.entries(fill)) text = text.split(`{${slot}}`).join(value);
      threads[key].push({ date, time: clock, author: raw.startsWith('S:') ? 'hine' : key, text });
      clock = addMinutes(clock, rand.int(2, 24));
    }
  };
  // Places one generated exchange. A thread holds one exchange a day: a day that is taken moves it a day back.
  function exchange(key, date, time, lines, fill = {}) {
    let d = date;
    for (let tries = 0; taken[key].has(d) && tries < 3; tries += 1) d = addDays(d, -1);
    if (taken[key].has(d) || d < HISTORY_FROM || d > HISTORY_TO) return false;
    taken[key].add(d);
    put(key, d, time, lines, fill);
    return true;
  }
  const clockAt = (fromHour, toHour) => `${pad(rand.int(fromHour, toHour))}:${pad(rand.int(0, 59))}`;
  const of = (key) => events.filter((e) => e.key === key && e.date >= HISTORY_FROM && e.date <= addDays(HISTORY_TO, 20));
  const sheet = (d) => d >= SHEET_FROM;
  for (const [key, date, time, lines] of FIXED) put(key, date, time, lines);
  // Mere added the late shift of Thursday 9 April on Easter Monday, after the April roster was out.
  events.find((e) => e.key === 'late-shift' && e.date === '2026-04-09').added = true;

  // ---------------------------------------------------------------- the clinic's reminders
  const clinic = (date, time, text, reply) => {
    if (date < HISTORY_FROM || date > HISTORY_TO) return;
    threads.clinic.push({ date, time, author: 'clinic', text });
    if (reply) threads.clinic.push({ date, time: addMinutes(time, rand.int(4, 50)), author: 'hine', text: reply });
  };
  const hour12 = (t) => `${+t.slice(0, 2) - 12}:${t.slice(3, 5)} pm`;
  for (const e of of('vet')) {
    // The visit of 27 January 2026 was booked by the clinic when the results came in; see below.
    if (e.date === '2026-01-27') continue;
    clinic(addDays(e.date, -2), `09:${pad(rand.int(2, 20))}`, `Lakeside Vets: Tama is booked with ${e.seenBy} on ${shortDate(e.date)} at ${hour12(e.from)}. Reply C to confirm, or ring ${CLINIC_PHONE} to change it.`, 'C');
  }
  clinic('2025-08-14', '11:10', "Lakeside Vets: Tama's blood results are in. Dr Sopoaga will ring you between 3 and 5 this afternoon.");
  clinic('2025-10-16', '10:25', "Lakeside Vets: Tama's blood results are in and Dr Sopoaga has looked at them. No change to his food or tablets. Ring us if you would like to talk them through.");
  clinic('2026-01-15', '11:35', "Lakeside Vets: Tama's blood results are in. Dr Sopoaga would like to see you both and we have booked Tue 27 Jan at 4:40 pm. Reply C to confirm.", 'C');
  for (const [d, order] of [['2025-03-03', true], ['2025-06-03', false], ['2025-09-02', true], ['2025-12-02', true], ['2026-03-03', true]]) {
    clinic(d, '10:05', "Lakeside Vets: Tama's flea and worm treatment is due this month. Call in, or reply ORDER and we will put it aside at reception.", order ? 'ORDER' : null);
    if (order) threads.clinic.push({ date: d, time: '13:40', author: 'clinic', text: 'Lakeside Vets: thank you. It is at reception under Parata.' });
  }
  clinic('2025-04-15', '15:00', `Lakeside Vets: we are closed from Good Friday 18 April to Easter Monday 21 April. For emergencies ring ${CLINIC_PHONE} and follow the prompts.`);
  clinic('2025-12-19', '15:00', `Lakeside Vets: we are closed on 25 and 26 December and on 1 and 2 January. For emergencies ring ${CLINIC_PHONE} and follow the prompts.`);
  clinic('2026-04-01', '15:00', `Lakeside Vets: we are closed from Good Friday 3 April to Easter Monday 6 April. For emergencies ring ${CLINIC_PHONE} and follow the prompts.`);
  clinic('2026-04-07', '17:05', "Lakeside Vets: thank you for bringing Tama in today. His next injection is due in four weeks. We will text you a time a week ahead.");

  // ---------------------------------------------------------------- late shifts: Colleen, Mere and Sione
  for (const e of of('late-shift')) {
    if (e.date > HISTORY_TO) continue;
    if (sheet(e.date)) {
      // On most late-shift evenings of the daily sheet she asks Colleen again: the arrangement only.
      if (!LATE.includes(e.date)) throw new Error(`late shift ${e.date} is not on the sheet`);
      if (!taken.colleen.has(e.date) && rand.chance(0.6)) exchange('colleen', e.date, clockAt(11, 13), next('colleenLateSheet'));
    } else if (rand.chance(0.2)) exchange('colleen', e.date, clockAt(11, 13), next('colleenLate'));
    // A late shift Mere asks her to take is marked "added": the roster email of that month does not list it.
    if (!sheet(e.date) && rand.chance(0.08)) { if (exchange('mere', addDays(e.date, -rand.int(2, 4)), clockAt(9, 16), next('mereLateAdd'), { day: dayName(e.date) })) e.added = true; }
    else if (rand.chance(0.06)) exchange('mere', addDays(e.date, -rand.int(1, 3)), clockAt(9, 16), next('mereLateTalk'), { day: dayName(e.date) });
    else if (rand.chance(0.1)) exchange('sione', addDays(e.date, -rand.int(1, 2)), clockAt(12, 17), next('sioneLate'), { day: dayName(e.date) });
  }

  // ---------------------------------------------------------------- the raranga group, Marama's visits, Sunday walks
  for (const e of of('raranga')) if (rand.chance(0.65)) exchange('pania', addDays(e.date, -rand.int(1, 3)), clockAt(17, 20), next('paniaGroup'));
  for (const e of of('marama-visit')) exchange('marama', addDays(e.date, -rand.int(2, 4)), clockAt(17, 20), next('maramaVisit'), { day: dayName(e.date) });
  const duty = new Set(of('weekend-duty').map((e) => e.date));
  for (const d of days(HISTORY_FROM, HISTORY_TO)) {
    if (weekday(d) !== 0) continue;
    if (duty.has(d)) { exchange('ngaire', addDays(d, -rand.int(2, 3)), clockAt(17, 20), next('ngaireDuty')); continue; }
    if (rand.chance(0.18)) exchange('ngaire', addDays(d, -1), clockAt(16, 20), next('ngaireWalk'));
    // Sunday tea with Wiremu, unless the days before already hold an exchange written by hand.
    const near = [0, 1, 2, 3].some((n) => taken.wiremu.has(addDays(d, -n)));
    if (!near && rand.chance(0.16)) exchange('wiremu', addDays(d, -rand.int(1, 3)), clockAt(12, 19), next('wiremuSunday'));
  }

  // ---------------------------------------------------------------- everyday exchanges, spread over the fifteen months
  const span = Math.round((Date.parse(`${HISTORY_TO}T12:00:00Z`) - Date.parse(`${HISTORY_FROM}T12:00:00Z`)) / 86400000);
  const spread = (key, name, count, until = HISTORY_TO) => {
    for (let i = 0; i < count; i += 1) {
      let d;
      do { d = addDays(HISTORY_FROM, rand.int(0, span)); } while (d > until);
      exchange(key, d, clockAt(8, 19), next(name));
    }
  };
  spread('wiremu', 'wiremuJobs', 7);
  spread('wiremu', 'wiremuMisc', 7);
  spread('wiremu', 'wiremuTama', 4, '2026-02-10');
  spread('mere', 'mereMisc', 6);
  spread('sione', 'sione', 15);
  spread('aroha', 'aroha', 11);
  spread('marama', 'marama', 15);
  spread('colleen', 'colleenMisc', 8);
  spread('pania', 'paniaMisc', 7);
  spread('ngaire', 'ngaireMisc', 8);

  // ---------------------------------------------------------------- Colleen's texts after she looks in, fixed by hand
  // Placed after everything else and with no draw on the random source, so that the rest of the history is
  // the same with or without them.
  for (const [date, time, text] of COLLEEN) threads.colleen.push({ date, time, author: 'colleen', text });

  // ---------------------------------------------------------------- to records
  const conversations = THREADS.map((key) => ({ id: convId(key), title: convTitle(key), participant_ids: [P.hine.id, P[key].id], archived: false }));
  const messages = [];
  for (const key of THREADS) {
    const list = threads[key].map((m, i) => ({ ...m, order: i })).sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : a.date + a.time > b.date + b.time ? 1 : a.order - b.order));
    list.forEach((m, i) => {
      const when = at(m.date, m.time);
      const author = P[m.author].id;
      messages.push({
        id: `${convId(key)}-m${String(i + 1).padStart(3, '0')}`, account_id: 'messages-hine', ...seeded(when), conversation_id: convId(key),
        author_person_id: author, text: m.text, sent_at: when, received_at: when,
        read_by: [...new Set([P.hine.id, author])], retracted: false, attachments: [], edits: [],
      });
    });
  }
  messages.sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at) || (a.id < b.id ? -1 : 1));
  return { conversations, messages };
}

module.exports = { buildMessages, HISTORY_FROM, HISTORY_TO };
