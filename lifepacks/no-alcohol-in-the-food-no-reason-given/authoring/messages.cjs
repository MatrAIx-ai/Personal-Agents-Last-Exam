'use strict';
// Beatriz's Messages: fourteen threads with one person each and the family group "Carvalhos".
// Many exchanges are tied to an entry in her Calendar, so that days and people agree between the two Apps.
// The records the task turns on come from dinner.cjs and are marked DECISIVE.
// In the exchanges below "B:" is Beatriz and "T:" is the other person.
const { at, addDays, addMinutes, dayName, seeded, pad } = require('./lib.cjs');
const { P, THREADS, GROUP, convId, convTitle } = require('./people.cjs');
const { ANSWERS, POST, COUNT, AROUND, TIAGO_MESSAGE, EASTER, postText, countText, short } = require('./dinner.cjs');

const HISTORY_FROM = '2025-01-03';
const HISTORY_TO = '2026-10-04';

const POOLS = {
  maeSunday: [
    ['T: Lunch tomorrow at one. I am making arroz de pato.', 'B: I will bring the bread from Ribeiro.'],
    ['T: Can you bring oranges tomorrow? The ones at my grocer are all peel.', 'B: Oranges. Anything else?', 'T: Only yourself.'],
    ['T: Your brother says he comes tomorrow. I am doing the roast.', 'B: Then I will do the pudding.'],
    ['B: I will be a little late tomorrow, there is a race closing the Avenida.', 'T: Then we eat at half past one.'],
    ['T: Cozido or fish tomorrow?', 'B: Fish.', 'T: I knew you would say that.'],
    ['T: I have moved the armchair to the window. Come early and tell me if it works.', 'B: I will come at twelve.'],
    ['B: Do you need anything from the pharmacy for tomorrow?', 'T: The eye drops, they have them set aside. And the newspaper.'],
    ['T: I made too much soup. Bring a jar.', 'B: Bringing two.'],
    ['T: Shall we go through the photographs after lunch tomorrow? I found the box from Caminha.', "B: Yes, let's."],
    ["B: One o'clock tomorrow?", "T: One o'clock. There is leite-creme."],
    ['T: The lift is out again, so take the stairs slowly with whatever you are carrying.', 'B: Only bread. See you at one.'],
    ['T: Could you look at the television tomorrow? It has lost the second channel.', 'B: I will bring patience.'],
    ['T: I bought the good olive oil from the man in Bolhão.', 'B: Then I am definitely coming.'],
    ['T: Lunch is at one. Olinda may look in for coffee afterwards.', 'B: Good. I have not seen Madrinha in weeks.'],
    ['B: I am bringing dessert tomorrow. Do not make one.', 'T: I have already made one. Bring yours too.'],
    ['T: Do you still have my big oval dish?', 'B: Guilty. It comes back tomorrow.'],
    ['T: Tomorrow I want you to look at my knee, as my daughter and not as a physiotherapist.', 'B: You will get both.'],
    ['T: The neighbour gave me a bag of lemons. Take half tomorrow.', 'B: I will. João at work makes lemon cake when bribed.'],
    ["B: Is one o'clock still right? I have the run at nine.", "T: One o'clock. Run slowly, eat properly."],
    ['T: Tripas tomorrow, the way your father liked them.', 'B: I will be there early to steal from the pot.'],
    ['T: Bring your reading glasses tomorrow, I need the letter from the bank explained.', 'B: I will read it to you.'],
    ['T: Rain all day tomorrow, they say. Come by car.', 'B: By car. I can take you to the cemetery afterwards if you want.', 'T: Yes please.'],
    ['T: I am trying the bacalhau com broa tomorrow. If it fails there are eggs.', 'B: It will not fail.'],
    ['T: Lurdes sent a tin of biscuits. We open it tomorrow or I eat them all.', 'B: Wait for me.'],
  ],
  maeMisc: [
    ['T: The plumber came. It was the washer, as I told him.', 'B: You should invoice him for the diagnosis.'],
    ['B: Did the eye drops arrive?', 'T: Yes. Paula fetched them on Thursday.'],
    ['T: Your aunt wants the recipe for the orange cake. Do you have it written down?', 'B: In my notes. I will send it to her.'],
    ['T: I saw your patient from the bakery. She says you fixed her shoulder.', 'B: She did the work. I only counted.'],
    ['B: I am at the market. Do you want the fresh cheese from Dona Rosa?', 'T: Two, and a bunch of coriander.'],
    ['T: The heating man comes on Tuesday between nine and one, which means at one.', 'B: I can be there from twelve.'],
    ['T: Did you know the pharmacy closes at seven now?', 'B: I did not. Thank you.'],
    ['B: Paula says the bathroom tap drips again.', 'T: It drips to keep me company.'],
    ['T: I finished the book you lent me. The ending is wrong.', 'B: I will tell the author.'],
    ['B: Home safe. Thank you for lunch.', 'T: Thank you for the dishes.'],
    ['T: The church bazaar is on Saturday. I am on the cake table from ten.', 'B: I will come and buy back my own cake.'],
    ['T: Somebody rang about my electricity contract. I said my daughter deals with that.', 'B: Good. Never say yes on the phone.'],
    ['T: Your cousin Sofia sent photographs of the new kitchen. Very white.', 'B: Very Sofia.'],
    ['B: Do you want to come to the theatre with me next month?', 'T: If it is not three hours long.'],
    ['T: Olinda and I walked the whole of the Foz promenade. Tell your colleagues I am an athlete.', 'B: I will put you on the wall at the clinic.'],
    ['B: The man for the blinds can come Wednesday at ten. Shall I say yes?', 'T: Yes. Paula is here then.'],
  ],
  tiagoSunday: [
    ["T: Are you driving to Mãe's tomorrow or shall I pick you up?", 'B: Pick me up. Twelve thirty.'],
    ["B: Can you bring the ladder tomorrow? Mãe's curtain rail is down again.", 'T: Ladder and drill.'],
    ['T: I will be late tomorrow, surf first. Tell her I am bringing dessert so she forgives me.', 'B: I am telling her nothing. Bring the dessert.'],
    ['B: Mãe wants the photographs sorted tomorrow. You are on scanning.', 'T: I am always on scanning.'],
    ['T: I am at the market. Does she need anything?', 'B: Coriander and the newspaper.'],
    ['T: Tomorrow I leave at four, I have a delivery at five.', 'B: On a Sunday?', 'T: The client is a restaurant. They only exist on Sundays.'],
    ['B: She has made tripas. You have been warned.', 'T: I will eat before I come.'],
    ['T: Do you have the key to her storage room? I need the old sewing table.', 'B: On my ring. I bring it tomorrow.'],
    ["B: Lift is out at Mãe's again.", 'T: I will carry her shopping up before lunch.'],
    ['T: Is Tia Lurdes coming tomorrow? I owe her a chair.', 'B: Not this time. The chair is safe.'],
    ['B: Can you look at her kitchen drawer tomorrow? It sticks.', 'T: It has stuck since 1998. I will bring wax.'],
    ['T: I have the dog this weekend, the neighbour is away. Will she mind?', 'B: She will pretend to.'],
  ],
  tiagoMisc: [
    ['B: My bedroom door sticks since the rain.', 'T: Sandpaper and ten minutes. Saturday?'],
    ['T: Waves are good at dawn tomorrow. Come and watch me fall off.', 'B: I will watch from the café with a galão.'],
    ['B: Mãe says you have not rung her since Tuesday.', 'T: It is Thursday.', 'B: Exactly.'],
    ["T: I found Pai's plane in the workshop, the wooden one. Do you want it or shall I keep it?", 'B: Keep it and use it.'],
    ['B: Can I borrow the van on Saturday? Catarina is giving me a bookcase.', 'T: Keys are at the atelier. Fill it up after.'],
    ['T: The new hinge for your wardrobe door came. I can fit it this week.', 'B: Monday evening?', 'T: Monday at seven.'],
    ['T: I have two tickets for the Coliseu on Friday and nobody to go with.', 'B: I am nobody. Yes.'],
    ['B: How is the shoulder after the board hit it?', 'T: Better. I did the exercises, before you ask.'],
    ['T: Is your car free on Tuesday? Mine is in for brakes.', 'B: Free after seven.'],
    ["B: You left your jacket at Mãe's.", 'T: It lives there now.'],
    ['T: New commission: twelve chairs for a café in Foz.', 'B: Twelve!', 'T: I am going to dream about legs.'],
    ["B: Paula says the latch on Mãe's balcony door is loose.", 'T: Saturday morning, before the market.'],
    ['T: I cycled to Vila do Conde and back. Tio Zé fed me twice.', 'B: He does that.'],
    ['B: Is the van free on the 3rd? Madrinha is getting rid of a wardrobe and I said we would take it.', 'T: We? Fine. Morning only.'],
    ['T: I have sawdust in places I did not know I had.', 'B: Wear the mask. I mean it.'],
  ],
  lurdes: [
    ['T: Bia, my back again, low on the left. Which was the exercise with the towel?', 'B: Lying down, knees bent, towel under the small of your back, ten slow breaths. Twice a day. And come in on Thursday.'],
    ['T: Do you have the recipe for the orange cake? Your mother says it is in your telephone.', 'B: Sending it now. Four eggs, not three, whatever she tells you.'],
    ['B: Thank you for Sunday. I ate for three days.', 'T: You left without the leftovers. Armando is furious.'],
    ['T: Armando has a new knee brace and will not wear it. Speak to him.', 'B: Tell him I said two hours a day or I come round.'],
    ['T: The lemon tree gave forty this year. How many do you want?', 'B: Ten. And a cutting, if you can.'],
    ['T: Sofia says you are running ten kilometres. On purpose?', 'B: On purpose. Come and wave.'],
  ],
  sofia: [
    ['T: The kitchen is finally in. Come and see before Rui cooks in it and ruins it.', 'B: Saturday after the run?', 'T: Saturday. Bring nothing.'],
    ['B: Do you still have the number of the man who did your floors?', 'T: Sending it. Tell him I sent you, he owes me a skirting board.'],
    ['T: Do you remember the name of the beach house Pai rented in Moledo?', 'B: Casa das Marés. Mãe has the photographs.'],
    ['T: I am at Bolhão. Do you want anything?', 'B: Fresh cheese and a bunch of coriander, if you pass Dona Rosa.'],
    ['B: Can I borrow your long tablecloth for Saturday?', 'T: It is ironed and waiting.'],
  ],
  miguel: [
    ['T: Braga is under water. The river is in the car park.', 'B: Stay upstairs. Photographs, please.'],
    ['B: Tia Lurdes says you have not rung her in two weeks.', 'T: Ten days. I am ringing now.'],
    ['T: Inês passed the exam. Chartered, stamped, official.', 'B: Congratulations to her from all of us. Mãe is already telling the neighbours.'],
  ],
  olinda: [
    ['B: How is the hip on the stairs?', 'T: It goes up like a lady and comes down like a sack. But it goes.'],
    ['T: The book club is reading something of 600 pages. I blame you for the last one.', 'B: The last one was 180 pages and you loved it.'],
    ['T: Your mother will not tell you, so I will: she was very pleased with Sunday.', 'B: Thank you, Madrinha. She told me the potatoes were overdone.'],
    ['B: I have a spare ticket for Casa da Música on Friday. Strings.', 'T: I have a spare evening. Yes.'],
    ['T: Do I need the stick on your long table of exercises or can I hold the sink?', 'B: Hold the sink. The stick is for outdoors.'],
    ['B: The physio in Foz that you asked about is good. Say I sent you.', 'T: I would rather cross the city and be bullied by you.'],
    ['T: I am making marmelada. Do you want two bowls or three?', 'B: Three. One is for Dona Alice.'],
  ],
  ze: [
    ['T: Lunch on Saturday in Vila do Conde. Amélia is doing the fish stew. Bring your mother.', 'B: We will be there at one.'],
    ['T: I caught a sea bass the size of your arm. Photograph follows.', 'B: The photograph makes it the size of my hand.'],
    ['B: Tio, the exercises for the wrist: are you doing them?', 'T: Every day. Amélia counts.'],
    ['T: The boat is out of the water for painting. Tell Tiago there is sanding if he wants it.', 'B: He will say he has enough sawdust.'],
  ],
  marta: [
    ['T: The new plinth arrives Wednesday. Your room first, then João\'s.', 'B: Good. Mine squeaks on every patient.'],
    ['T: Can you take two more evenings in June? João is away the second week.', 'B: Tuesday and Thursday till eight. Not Friday.'],
    ['B: The ultrasound machine cut out twice today.', 'T: The technician comes Friday at nine. Use the other one until then.'],
    ['T: The insurer wants the summaries by the 30th. Yours are the only ones I am not worried about.', 'B: You will have them on the 28th.'],
    ['B: Could we move the meeting to 13:15 on Monday? My last morning patient runs long.', 'T: 13:15, I will tell the others.'],
    ['T: Parking: the yard gate will be locked at 20:30 from now on. Tell me if you finish later.', 'B: Thursdays I finish at 20:00. Fine.'],
    ['T: A patient left us a box of pastries with your name on it. I have defended it until now.', 'B: Coming down.'],
    ['B: The hot packs are down to four.', 'T: Ordered. Twenty, they come on Tuesday.'],
  ],
  joao: [
    ['T: Can you see my 17:00 on Thursday? Knee, six weeks after surgery, notes are in the folder.', 'B: Yes. Leave me the protocol on top.'],
    ['B: Thank you for covering Friday. Your 11:00 says you are gentler than me.', 'T: Everyone is gentler than you.'],
    ['T: Lemon cake in the kitchen. Your mother\'s lemons, so half is yours by law.', 'B: I am taking the law into my own hands.'],
    ['B: Do you have the long resistance bands? Mine have walked.', 'T: Second drawer, my room. Bring them back alive.'],
    ['B: Swap Tuesday evening for Wednesday next week?', 'T: Done. I wanted Tuesday free anyway.'],
    ['T: Your 10:00 is in the waiting room telling everybody about her new hip.', 'B: Good. She is my best advertisement.'],
    ['B: The plinth in my room is stuck at full height. I am treating on tiptoe.', 'T: Coming with the hex key.'],
    ['T: Lunch? The place with the soup, 13:10.', 'B: 13:10. I have exactly thirty minutes.'],
    ['B: Is it me or is the heating off?', 'T: Off since nine. Marta has rung the man.'],
    ['T: I have a patient who only speaks French. You did Erasmus in Lyon, yes?', 'B: Send her to me. My French is rusty and bossy.'],
    ['T: Somebody has taken my goniometer again.', 'B: It is in the gym, on the windowsill, where you left it.'],
    ['T: Do you want anything from the pastelaria? I am going.', 'B: A pão de deus. Thank you.'],
    ['B: Half the hot packs are in your room.', 'T: They migrate. I will send them home.'],
  ],
  rita: [
    ['T: Your 9:00 tomorrow has cancelled. I have moved the 9:45 up if that suits.', 'B: It suits. Thank you.'],
    ['T: New patient, shoulder, wants evenings only. Thursday 19:00?', 'B: Thursday 19:00. Forty-five minutes for the first one.'],
    ['T: The lady from the bakery brought bread for everyone again.', 'B: Put mine aside or it will vanish.'],
    ['T: Your 16:15 is running ten minutes late, she is parking.', 'B: Fine. I will write notes.'],
    ['B: The printer in my room has given up.', 'T: It needs the blue cartridge. I have one, bringing it.'],
    ['T: Dr Almeida asks if you can ring him about the referral after 18:00.', 'B: I will ring at 18:15.'],
    ['B: Is there a gap on Wednesday for a ten-minute review? The 11:00 from last week.', 'T: 12:50, before lunch.'],
    ['T: A patient left an umbrella in your room. Black, of course.', 'B: Hang it on the door. Somebody will remember.'],
    ['T: The courier brought a box for you. It rattles.', 'B: Resistance bands. Finally.'],
    ['T: The yard gate was open all night. Was your car the last?', 'B: No, I left at seven on foot.'],
    ['B: Do we have the form for the insurer who changed everything in March?', 'T: Top tray, green folder. I have filled in what I can.'],
  ],
  catarina: [
    ['T: I read the book in two days. You were right, I was wrong, do not make me say it again.', 'B: Screenshot taken.'],
    ['B: What was the name of the bookshop in Alfama with the cat?', 'T: Palavra de Viajante has no cat. You mean the one in Graça, and the cat died.', 'B: This is terrible news.'],
    ['T: The ministry has moved us to another building. I now have a window. A window!', 'B: Send a photograph of the window.'],
    ['T: I walked 23,000 steps in the Gulbenkian gardens and my knees have opinions.', 'B: Calf stretches against the wall, thirty seconds, three times. And proper shoes.'],
    ['T: Which was the film you told me to see? The quiet one.', 'B: The one with the lighthouse keeper. Not the one with the horse.'],
  ],
  filipaRun: [
    ['T: Nine at the gate?', 'B: Nine at the gate.'],
    ['B: Five minutes late, the bus is behind a dustcart.', 'T: I will stretch and judge you.'],
    ['T: Long loop today, to the sea and back. Bring water.', 'B: Water and regret.'],
    ['T: It is pouring. Still on?', 'B: Still on. I have the ugly jacket.'],
    ['B: My left calf is complaining. Flat loop today?', 'T: Flat loop. Physician, heal thyself.'],
    ['T: New shoes. Do not look at them, they are orange.', 'B: I will look at nothing else.'],
    ['T: Intervals today. Six times four minutes.', 'B: I liked you better on the long loops.'],
    ['B: Can we finish by ten? I have lunch at Mãe\'s at one and a cake to ice.', 'T: Done by ten.'],
    ['T: They are resurfacing the path by the lake. Meet at the lower gate.', 'B: Lower gate.'],
    ['T: 9:00. And I have news.', 'B: Then I am on time.'],
    ['B: I slept four hours. Be kind.', 'T: I am never kind before ten.'],
    ['T: Wind from the sea today. We start into it and fly home.', 'B: You say that every time.'],
    ['B: I forgot my watch. You are the clock.', 'T: Then we ran very fast, trust me.'],
    ['T: My sister is joining us today. She is quicker than both of us.', 'B: Wonderful. I will hate her by the lake.'],
    ['T: Coffee after? The kiosk has the cinnamon buns again.', 'B: That is the only reason I run.'],
    ['B: Nine still good? Fog on the Avenida.', 'T: Nine. Fog makes us look faster.'],
  ],
  filipaMisc: [
    ['T: My knee clicks on the stairs. Is that the end?', 'B: Does it hurt?', 'T: No.', 'B: Then it is percussion. Carry on.'],
    ['B: Thank you for last night. I laughed until my ribs filed a complaint.', 'T: We are doing it again next month.'],
    ['T: The physiotherapist I see says I should stretch more. She is very strict.', 'B: She sounds excellent.'],
    ['T: Do you want my old running jacket? It is too big for me and too yellow.', 'B: Yes to big, we will discuss yellow.'],
    ['T: Moving the run to Sunday this week? My nephew has a match on Saturday.', 'B: Sunday at nine, before lunch at Mãe\'s. I can do that.'],
    ['T: I found a new loop, through Serralves and down to the river. Eleven kilometres.', 'B: Eleven? You said new, not longer.'],
  ],
  alice: [
    ['T: A parcel came for you. It is on my hall table.', 'B: Thank you, Dona Alice. I will knock at seven.'],
    ['B: I am away until Sunday. Could you water the two pots on the landing?', 'T: Of course. And I will take in your post.'],
    ['T: I made quince jam. There is a jar on your doormat.', 'B: It did not survive breakfast. Thank you.'],
    ['T: Somebody has left the street door open again. I shut it at eleven.', 'B: Thank you. I will put a note up.'],
    ['T: Your music is nice, the piano one. Only not after ten, menina.', 'B: After ten it is headphones. I promise.'],
    ['T: The lift man says Thursday. He said Thursday last week too.', 'B: I will ring the administration tomorrow.'],
    ['B: I have too many lemons from my aunt. Would you like some?', 'T: Six, for the jam of the future.'],
    ['T: There was a man on the stairs asking for the fourth floor. We have no fourth floor.', 'B: I saw him. He wanted number 241.'],
    ['B: Thank you for the post. Was there a card for a parcel?', 'T: Yes, a yellow one. I put it under your door.'],
  ],
  paula: [
    ["T: I will come at two on Thursday instead of nine. Your mother's first, she has the man for the blinds.", 'B: Fine. The key is where it always is.'],
    ['B: We are out of the floor soap. I will leave money on the table.', 'T: I bought it already, the receipt is by the kettle.'],
    ['T: The bathroom tap at your mother\'s drips again. I put a cloth under it.', 'B: Thank you. My brother will look on Saturday.'],
    ['T: I fetched her eye drops from the pharmacy on my way.', 'B: You are a treasure, Paula.'],
    ['T: The latch on your mother\'s balcony door is loose. It shuts, but only just.', 'B: I will tell Tiago.'],
    ['T: I found an earring under your sofa. On the shelf by the door.', 'B: I have been looking for that since March.'],
    ['T: Your windows: shall I do them this week? It is dry until Friday.', 'B: Yes please.'],
    ['T: Your mother gave me a jar of soup for you. It is in your fridge.', 'B: She thinks I do not eat.'],
    ['T: The vacuum cleaner is making the noise again.', 'B: I will get a new bag. Or a new vacuum cleaner.'],
  ],
};

// Exchanges that belong to a day: [thread, date, time, lines]. They follow the Calendar and each other.
const DATED = [
  ['sofia', '2025-03-10', '19:44', ["T: Rui's shoulder. He says it is nothing, it has been nothing for three weeks.", 'B: Send him to me on Tuesday at 18:00. Rita will book it.']],
  ['sofia', '2025-03-24', '20:10', ['B: How is the shoulder patient?', 'T: Doing his exercises in front of the television and complaining. So, better.']],
  ['sofia', '2025-04-11', '18:02', ['T: My mother wants everyone at Easter. Everyone. Can you do two desserts?', 'B: Two. One of them is for your father alone.']],
  ['sofia', '2025-06-24', '11:30', ['B: Thank you for last night. I smell of smoke and basil.', 'T: You left your cardigan. And a hammer?', 'B: The hammer is Tiago\'s.']],
  ['sofia', '2025-07-15', '12:48', ['T: Are you free on the 22nd? Small lunch for my birthday, the terrace.', 'B: Yes. What do you want?', 'T: A plant I cannot kill.']],
  ['sofia', '2025-07-21', '17:20', ['B: Found you a plant you cannot kill. It is a cactus.', 'T: Challenge accepted.']],
  ['sofia', '2025-07-30', '21:05', ['T: Miguel says he and Inês are looking at flats in Braga. Bought, not rented.', 'B: Grown-ups, then.']],
  ['sofia', '2026-09-05', '10:12', ['B: Flowers for Mãe on the 17th: are you sure you want to do them?', 'T: Sure. Dahlias, the dark ones. Leave it with me.']],
  ['sofia', '2026-09-27', '20:31', ['T: Rui wants to know if we can bring the camera on the 17th or if Tiago has it covered.', 'B: Tiago has prints and a camera. Bring yours anyway.']],
  ['sofia', '2026-10-02', '13:15', ['T: My mother has started the card for your mother. It is the size of a door.', 'B: Of course it is.']],
  ['miguel', '2025-09-10', '18:55', ['T: We have the flat! Third floor, no lift, a view of the Bom Jesus if you lean.', 'B: Congratulations. I will come and lean.']],
  ['miguel', '2025-10-22', '19:12', ['T: Moving day is Saturday. If Tiago has the van free I will owe him for life.', 'B: Ask him. He likes being owed.']],
  ['miguel', '2025-11-05', '12:40', ['B: Housewarming present: do you need anything useful or shall I bring something silly?', 'T: Useful. A ladder. No, silly.']],
  ['miguel', '2026-02-08', '16:25', ['T: Inês has done something to her ankle on the stairs. Ice or heat?', 'B: Ice, up, twenty minutes at a time, and no stairs heroics. If it is still fat on Monday, an X-ray.']],
  ['miguel', '2026-02-11', '09:02', ['B: How is the ankle?', 'T: Thin again. She says thank you and that the stairs started it.']],
  ['miguel', '2026-04-21', '08:37', ['T: Coming to Porto for a course on Thursday. Lunch?', 'B: 13:00 at the café by the clinic. I have forty minutes.']],
  ['miguel', '2026-09-02', '08:50', ['T: Mãe says you are organising the seventieth. Tell me what to do and I will do exactly that.', 'B: Be on time. That is all.']],
  ['miguel', '2026-09-30', '13:31', ['B: Train times for the 17th: there is a 18:07 from Braga that gets in at 19:10.', 'T: Booked. We go back on Sunday, we are staying at my parents.']],
  ['ze', '2026-09-06', '10:20', ['T: I have written a few words for your mother on the 17th. Four pages.', 'B: Four lines, Tio. She has asked.', 'T: Four lines. And a poem.']],
  ['ze', '2026-09-14', '17:05', ['T: Amélia wants to know if the restaurant has steps. Her knee.', 'B: One flight to the room upstairs, with a rail. I will walk up with her.']],
  ['ze', '2026-09-22', '09:12', ['B: Do you still have the photograph of Pai on the boat?', 'T: Framed, in the hall. I will bring a copy.']],
  ['marta', '2025-02-10', '12:20', ['B: The course in Maia in March: can the clinic cover half?', 'T: Half, and you give us an hour on it at the next meeting.', 'B: Deal.']],
  ['marta', '2025-04-14', '09:05', ['B: I would like the Friday before the Lisbon weekend off from four.', 'T: Take it. You have hours in hand.']],
  ['marta', '2025-05-16', '10:40', ['T: Tiago\'s table is beautiful. Patients stroke it.', 'B: I will tell him. He will pretend not to care.']],
  ['marta', '2025-06-02', '14:10', ['T: Summer dinner is the last Friday of June, Casa Aleixo, 19:30.', 'B: In the diary.']],
  ['marta', '2025-08-04', '11:15', ['T: We are closed the 14th of August as well as the 15th. Rita is ringing your Thursday list.', 'B: Thank you. I am in Caminha that week anyway.']],
  ['marta', '2025-11-17', '15:32', ['T: Could you write half a page on the balance course for the newsletter?', 'B: By Friday.']],
  ['marta', '2026-02-27', '12:05', ['B: The student from the faculty starts Monday. Does she shadow me or João first?', 'T: You for two weeks, then João.']],
  ['marta', '2026-10-01', '12:40', ['B: Can I leave at five on the 16th? Family thing the next day and a dress to collect.', 'T: Go. Wish your mother a happy birthday from us.']],
  ['joao', '2025-03-18', '13:02', ['T: The course in Maia: worth it?', 'B: Worth it. Day two more than day one. I will lend you the notes.']],
  ['joao', '2025-07-02', '18:20', ['T: Running question from an amateur: sore shins after two weeks, do I stop?', 'B: Halve it for a week, softer ground, and show me your shoes.', 'B: Your shoes are older than the clinic.', 'T: They have sentimental value.', 'B: They have no value. New ones.']],
  ['joao', '2026-03-12', '17:48', ['B: The student is good. She found the thing with the 15:00 before I said it.', 'T: Keep her. I will train the next one.']],
  ['joao', '2026-10-02', '09:15', ['B: I am out on the 16th from five. Can you lock up?', 'T: Yes. Go and celebrate.']],
  ['rita', '2025-04-22', '10:05', ['B: Could you ring my Friday afternoon list? I leave at four for the Lisbon train.', 'T: Already done. Two moved to Monday, one to João.']],
  ['rita', '2025-05-15', '18:10', ['T: Tiago is here with the table. Where do you want it?', 'B: Waiting room, under the window. I am coming down.']],
  ['rita', '2025-07-07', '09:20', ['T: The August agenda is open. Do you want the week of the 10th blocked?', 'B: Yes, the whole week. Back on the 18th.']],
  ['rita', '2025-09-08', '17:05', ['B: Tomorrow I start at 9:30. Dentist.', 'T: Noted. Your first is at 9:45 anyway.']],
  ['rita', '2026-03-03', '14:30', ['T: The student asks if she can watch your Thursday evening list.', 'B: Yes, if the patients agree. Ask them when they arrive.']],
  ['rita', '2026-09-29', '09:40', ['B: Friday the 16th I leave at five. Nothing after 16:15, please.', 'T: Blocked. Enjoy the dinner.']],
  ['rita', '2026-10-01', '16:22', ['T: Monday is the holiday. I have moved your three to Tuesday and Wednesday.', 'B: Perfect. Thank you, Rita.']],
  ['catarina', '2025-03-20', '21:14', ['T: Do you still have my blue scarf from February?', 'B: It has been to work every day. I will bring it.']],
  ['catarina', '2025-04-16', '13:05', ['B: I am coming down on the 25th, the 18:38. Sofa still free?', 'T: Sofa, towel, and a list of things we are going to eat.']],
  ['catarina', '2025-07-10', '19:26', ['B: Mãe asks when you are coming to lunch. She has decided you are too thin.', 'T: Tell her I will come and be fattened in September.']],
  ['catarina', '2025-09-21', '12:34', ['B: 57 minutes. I am never doing this again.', 'T: You said that about the half-marathon you did not run.']],
  ['catarina', '2025-11-18', '22:02', ['T: My landlord is selling. I have until March.', 'B: Come north. We have flats and rain.', 'T: Do not tempt me.']],
  ['catarina', '2026-01-20', '18:41', ['B: Found a flat? Mãe is lighting candles.', 'T: Signed yesterday. Campo de Ourique, second floor, a balcony the size of a tray.']],
  ['catarina', '2026-01-28', '20:17', ['B: I have been asked to teach an afternoon at the faculty in spring.', 'T: Say yes and then be terrified. In that order.']],
  ['catarina', '2026-04-22', '19:08', ['T: How did the afternoon at the faculty go?', 'B: I talked for two hours and nobody left. I count that.']],
  ['catarina', '2026-05-09', '09:12', ['B: Thirty-eight. I have found a white hair and named it.', 'T: Name it after me. Happy birthday. Parcel is on its way.']],
  ['catarina', '2026-05-14', '18:30', ['T: The parcel: did it come?', 'B: It came. It is perfect and it does not fit, I am keeping it anyway.']],
  ['catarina', '2026-08-24', '12:50', ['T: Are you running the ten kilometres again in September?', 'B: Yes. Filipa has a plan with colours in it.']],
  ['catarina', '2026-09-01', '21:40', ['B: Mãe turns seventy in October. I am organising a dinner for twelve.', 'T: Of course you are. Do you need a speech writer?', 'B: Tio Zé has that covered, four pages of it.']],
  ['catarina', '2026-09-04', '13:22', ['T: I will be in Porto on the 11th of September. Dinner?', 'B: At mine, eight. You can help me choose a dress for October.']],
  ['catarina', '2026-09-13', '11:05', ['B: The green one or the dark blue?', 'T: Dark blue. Your mother is wearing green, you told me yourself.']],
  ['catarina', '2026-09-20', '12:31', ['B: 54 minutes and something. I am not saying the something.', 'T: I am proud and exhausted on your behalf.']],
  ['filipa', '2025-05-04', '18:15', ['B: Are you around on the 9th? Birthday thing at mine.', 'T: I am around and I am bringing the ridiculous candles.']],
  ['filipa', '2025-06-30', '12:10', ['T: I signed us both up for the ten kilometres in September. Do not thank me.', 'B: I was not going to.']],
  ['filipa', '2025-09-13', '07:42', ['T: Last long one before the race. Twelve kilometres, slowly.', 'B: Slowly is my speciality.']],
  ['filipa', '2025-09-21', '11:20', ['B: 57 minutes. You?', 'T: 55. I waited for you at the finish with a banana.']],
  ['filipa', '2026-09-05', '07:50', ['T: Race plan says 8 km easy today.', 'B: Your plan has colours. I trust nothing with colours.']],
  ['filipa', '2026-09-15', '13:44', ['T: Race numbers can be collected from Thursday. Shall I get yours?', 'B: Please. I will owe you a coffee.']],
  ['filipa', '2026-09-20', '11:15', ['B: 54 something. You?', 'T: 52 something. I waited for you at the finish with a banana.']],
  ['olinda', '2026-03-02', '10:30', ['T: Can you take me to the eye clinic when you take your mother? Same doctor, same morning.', 'B: Yes. I pick you up at nine.']],
  ['olinda', '2026-09-08', '16:12', ['T: I found a photograph of your mother and me in 1974 with terrible hair. For the seventieth?', 'B: For the seventieth. Give it to Tiago, he is making prints.']],
  ['lurdes', '2025-05-02', '15:20', ['T: We are at the house till Sunday. The sea is cold and Armando is happy.', 'B: Send a photograph of the shutters for Tiago.']],
  ['lurdes', '2025-06-02', '20:45', ['B: Is the Caminha house free the second week of August?', 'T: It is yours and ours. Armando has painted the kitchen.']],
  ['lurdes', '2025-07-08', '18:33', ['B: Mãe will not say so, but she would love it if you came with us to the theatre.', 'T: Then I will invite myself.']],
  ['lurdes', '2026-06-10', '19:02', ['B: Can I bring anything on the 14th?', 'T: Your appetite and your mother. I have it in hand.']],
  ['lurdes', '2026-08-22', '11:27', ['T: I am knitting your mother a cardigan for October. Green or blue?', 'B: Green. She says blue makes her look tired.']],
  ['lurdes', '2026-09-18', '21:09', ['T: Your mother rang me three times about the dress. It is green, it is decided.', 'B: Thank you for your service.']],
  ['paula', '2025-04-24', '13:30', ['B: Next Thursday is a holiday. Friday instead?', 'T: Friday morning, yes.']],
  ['paula', '2025-08-05', '18:22', ['B: I am on holiday the week of the 10th. No need to come to mine; Mãe is away as well.', 'T: Then I see you both on the 21st.']],
  ['paula', '2025-10-09', '12:48', ['B: Could you do an extra hour at Mãe\'s on the 15th? It is her birthday and people will look in.', 'T: I will do the sitting room and the silver.']],
  ['alice', '2025-03-24', '19:15', ['T: The condominium meeting is Thursday at nine. They want to paint the stairwell grey.', 'B: I will come and vote for anything but grey.']],
  ['alice', '2025-10-12', '18:05', ['B: The man for the boiler comes Tuesday at eight. If he rings your bell by mistake, send him up.', 'T: I will send him up and tell him to wipe his feet.']],
  ['alice', '2025-11-04', '09:30', ['B: My brother will mend your stool. He says jam is legal tender.', 'T: Then he shall be paid in full.']],
  ['tiago', '2025-05-05', '20:14', ['B: Did you get the photos I sent of the Caminha house?', 'T: Yes. The shutters need doing. I will take the tools in August.']],
  ['tiago', '2025-05-12', '11:02', ["T: The table for the clinic's waiting room is done. Oak, as Marta asked. Can I deliver Thursday?", 'B: Thursday after six, Rita will let you in.']],
  ['tiago', '2025-11-03', '19:40', ['B: Dona Alice asks if you would mend her stool. She pays in jam.', 'T: Jam is legal tender.']],
  ['tiago', '2026-03-02', '12:26', ['T: The atelier is moving two doors down in May. Same street, bigger window.', 'B: I will bring a plant.']],
  ['tiago', '2026-03-16', '19:20', ['B: Saturday the 28th for the shelf over the desk? From ten.', 'T: The 28th. I bring the drill and the level.']],
  ['tiago', '2026-04-28', '18:09', ['T: Mãe is asking what you want for your birthday.', 'B: Tell her nothing.', 'T: She has already bought something.']],
];
const CATARINA_DINNER = ['T: I am in Porto the weekend of the {day}. Dinner at yours on Friday?', 'B: Friday at eight. I will make the rice.'];
const CATARINA_TRAIN = ['T: Train gets in at 19:40 on Friday. Do not come, I know the way.', 'B: I will leave the door on the latch and the oven on.'];
const CATARINA_HOME = ['B: Home from yours. Thank you for the whole weekend.', 'T: Come back when the jacarandas are out.'];
const FILIPA_CINEMA = ['T: Cinema on Friday? The 21:15 at the Trindade.', 'B: Yes. I will get the tickets.'];
const FILIPA_CONCERT = ['B: I have two for Casa da Música on Friday, 21:00.', 'T: I have a dress that needs an outing. Yes.'];
const OLINDA_LUNCH = ['T: Casa de Chá on Saturday? I have a table by the window at half past twelve.', 'B: I will be there. Shall I fetch you?', 'T: I walk. Doctor\'s orders, and yours.'];

// ---------------------------------------------------------------- the family group, outside the dinner
// Birthdays of the twelve, month and day. Greetings in the group on the day.
const BIRTHDAYS = { miguel: '01-18', tiago: '02-12', armando: '03-03', ze: '04-27', beatriz: '05-09', lurdes: '06-14', sofia: '07-22', olinda: '08-19', ines: '09-08', graca: '10-15', rui: '11-30', amelia: '12-02' };
const CALLED = { graca: 'Graça', lurdes: 'Lurdes', armando: 'Armando', sofia: 'Sofia', rui: 'Rui', miguel: 'Miguel', ines: 'Inês', ze: 'Zé', amelia: 'Amélia', olinda: 'Olinda', tiago: 'Tiago', beatriz: 'Bia' };
const GREETINGS = [
  (n) => `Parabéns, ${n}! Many happy returns.`, (n) => `Happy birthday, ${n}. A big hug.`, (n) => `Parabéns ${n}!! Cake at the weekend, I hope.`, (n) => `Many years, ${n}, and all of them good.`,
  (n) => `Happy birthday, ${n}! We ring you tonight.`, (n) => `Parabéns, ${n}. Another year and not a day older.`, (n) => `${n}! Happy birthday from the two of us.`, (n) => `A big kiss, ${n}. Happy birthday.`,
  (n) => `Happy birthday, ${n}. Health above all.`, (n) => `Parabéns, ${n}. Eat something sweet today.`, (n) => `${n}, happy birthday! Photograph of the cake, please.`, (n) => `Happy birthday, dear ${n}.`,
];
const THANKS = ['Thank you all. I am being spoiled.', 'Thank you, family. One at a time on the telephone, please.', 'Thank you! There will be cake, I promise.', 'Thank you all, you are very kind.', 'Thank you. I feel exactly the same age as yesterday.', 'Thank you, everyone. Kisses.'];

// Family days arranged in the group: [date, time, [who, text], ...]
const GROUP_THREADS = [
  ['2025-04-12', '10:14', ['lurdes', 'Easter lunch at ours on the 20th, one o\'clock. Who brings what?'], ['graca', 'I bring the roast kid, it is already ordered.'], ['sofia', 'Rui and I bring the folar and the salads.'], ['beatriz', 'Dessert from me. Two, because Tio Armando.'], ['tiago', 'Chairs. I have six that match, for once.'], ['armando', 'I resent that and I accept it.']],
  ['2025-06-08', '18:30', ['lurdes', 'My birthday lunch is Saturday the 14th at one. Do not bring presents, bring yourselves.'], ['miguel', 'Inês and I are on the 11:15 from Braga.'], ['graca', 'I am bringing a present. You cannot stop me.'], ['beatriz', 'I drive Mãe. We bring the pudding.']],
  ['2025-06-20', '19:05', ['sofia', 'São João at ours on Monday night. Sardines, peppers, broa. The terrace holds ten if nobody breathes.'], ['miguel', 'We are in. Can we sleep at Bia\'s?'], ['beatriz', 'Sofa is made up.'], ['tiago', 'I bring the grill and the plastic hammers.']],
  ['2025-08-17', '20:10', ['lurdes', 'Home from Caminha. Thirty-one photographs follow, I apologise in advance.'], ['graca', 'The one of me asleep on the beach is to be deleted.'], ['ze', 'That is the best one.'], ['beatriz', 'The shutters need painting, Tiago. Evidence attached to Tia Lurdes\'s thirty-one.']],
  ['2025-10-12', '11:20', ['beatriz', 'Mãe\'s birthday lunch is next Sunday the 19th at hers, one o\'clock. She says no fuss, so only a little fuss.'], ['lurdes', 'Armando and I bring the cake.'], ['olinda', 'I bring myself and the photograph album from 1974.'], ['tiago', 'I am on the washing-up. Witnesses, please.']],
  ['2025-12-14', '17:45', ['lurdes', 'Christmas lunch at ours on the 25th. Who brings what?'], ['graca', 'Rabanadas and aletria from me. Zé and Amélia are with me on the 24th.'], ['sofia', 'Rui and I bring the turkey, already ordered.'], ['miguel', 'Inês and I bring cheese and the bolo-rei.'], ['tiago', 'Extra chairs. I made two more.'], ['beatriz', 'Salads and the fruit. And I am not doing the dishes alone again.'], ['ze', 'We send a tin of sardine pâté and our love from Vila do Conde.']],
  ['2026-01-01', '12:05', ['graca', 'Happy new year to all of you. May it bring health.'], ['armando', 'Happy new year! Lurdes has already taken the tree down.'], ['ines', 'Happy new year from Braga. It is snowing on the Gerês, they say.'], ['beatriz', 'Happy new year, family.']],
  ['2026-03-28', '09:40', ['graca', 'Easter lunch at mine this year, the 5th, one o\'clock. Lurdes has done it three years running.'], ['lurdes', 'I accept. I bring the folar.'], ['beatriz', 'I do the starters and the dessert, Mãe does the kid.'], ['tiago', 'Chairs and the long board for the table.'], ['armando', 'I bring my appetite and my new knee.']],
  ['2026-06-19', '18:50', ['sofia', 'São João at ours again on Tuesday night. Same terrace, same sardines.'], ['ines', 'We come, and we stay at my sister-in-law\'s this time.'], ['beatriz', 'Peppers and broa from me.'], ['rui', 'I have bought a bigger grill. Tiago, you may bring only the hammers.']],
  ['2026-08-31', '21:15', ['beatriz', 'Mãe turns seventy on Thursday 15 October. Dinner for all of us on Saturday the 17th, in the evening. Keep it free. Details when I have a table.'], ['lurdes', 'Free. At last somebody is organising her.'], ['ze', 'Amélia and I will be there. I am preparing a few words.'], ['graca', 'I can read this, you know.'], ['miguel', 'In the diary. We drive down that afternoon.'], ['olinda', 'I would not miss it.']],
  ['2026-09-03', '19:20', ['beatriz', 'Booked: Tasca do Cais, Saturday 17 October, 20:00, the room upstairs, one long table for twelve. The restaurant sends its group menu at the end of the month and we choose together.'], ['sofia', 'Perfect. I will do flowers.'], ['armando', 'The room upstairs has the view. Good.'], ['amelia', 'Is there a rail on the stairs?'], ['beatriz', 'There is a rail, Tia. I checked.']],
];

function buildMessages(rand, events) {
  const threads = Object.fromEntries([...THREADS, 'group'].map((key) => [key, []]));
  const cursor = {};
  const next = (name) => {
    const pool = POOLS[name];
    if (!cursor[name] || !cursor[name].length) cursor[name] = rand.shuffle(pool.map((_, i) => i));
    return pool[cursor[name].shift()];
  };
  // The days of Tiago's message and of his reply about the Easter batter hold nothing else in his thread.
  const reserved = (key, date) => key === 'tiago' && (date === TIAGO_MESSAGE.date || date === EASTER.date);
  // Since August 2026 Graça eats nothing made with milk; no exchange of hers after July 2026 says otherwise.
  const MILK = /leite|cheese|queijo|cream|natas|milk|butter|manteiga|iogurte|yogh?urt/i;
  const offMilk = (key, date, lines) => key === 'graca' && date >= '2026-08-01' && lines.some((l) => MILK.test(l));
  // Places one exchange: the first line at the given time, each later line a few minutes after.
  function exchange(key, date, time, lines, fill = {}, decisive = false) {
    // The day of Tiago's message holds nothing else in his thread, so "his message of 21 March" names one record.
    if (!decisive && reserved(key, date)) date = addDays(date, -2);
    if (date < HISTORY_FROM || date > HISTORY_TO || offMilk(key, date, lines)) return;
    let clock = time;
    for (const raw of lines) {
      const who = raw.slice(0, 2);
      let text = raw.slice(3);
      for (const [slot, value] of Object.entries(fill)) text = text.split(`{${slot}}`).join(value);
      threads[key].push({ date, time: clock, author: who === 'B:' ? 'beatriz' : key, text });
      clock = addMinutes(clock, rand.int(2, 24));
    }
  }
  const clockAt = (fromHour, toHour) => `${pad(rand.int(fromHour, toHour))}:${pad(rand.int(0, 59))}`;
  const of = (key) => events.filter((e) => e.key === key && e.date >= HISTORY_FROM && e.date <= HISTORY_TO);
  const used = new Set();
  // A free day for an everyday exchange: no thread gets two unrelated exchanges on one day.
  const spread = (key, name, count, from = HISTORY_FROM, to = HISTORY_TO) => {
    const span = Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86400000);
    for (let i = 0; i < count; i += 1) {
      let d;
      do { d = addDays(from, rand.int(0, span)); } while (used.has(`${key} ${d}`) || reserved(key, d));
      used.add(`${key} ${d}`);
      exchange(key, d, clockAt(8, 21), next(name));
    }
  };

  // ---------------------------------------------------------------- Mãe
  for (const e of of('sunday-lunch')) if (rand.chance(0.36)) exchange('graca', addDays(e.date, -1), clockAt(10, 19), next('maeSunday'));
  exchange('graca', '2025-02-11', '18:22', ["T: Your brother's birthday is tomorrow and he says no present. I bought him socks.", 'B: Socks are not a present, they are a law.']);
  for (const e of of('mae-eye-clinic')) exchange('graca', addDays(e.date, -1), '19:10', ['B: I pick you up at nine tomorrow for the eye clinic. Bring the old glasses.', 'T: They are already in my bag.']);
  exchange('graca', '2025-05-09', '08:02', ['T: Happy birthday, filha. Thirty-seven years ago it was raining too.', 'B: Thank you, Mãe. Sunday lunch is on me.']);
  exchange('graca', '2025-08-07', '17:40', ['T: Lurdes wants to leave at ten on Saturday. I said yes for you.', 'B: Ten is fine. I am packed.']);
  exchange('graca', '2025-10-15', '07:55', ['B: Happy birthday, Mãe. Sixty-nine and still in charge of all of us. I ring you at lunch.', 'T: Thank you, filha. Next year I shall be unbearable.']);
  exchange('graca', '2025-12-23', '16:12', ['T: The bacalhau is soaking. Zé and Amélia come at half past seven tomorrow.', 'B: I bring the rabanadas and the good tablecloth.']);
  exchange('graca', '2026-05-09', '08:10', ['T: Happy birthday, filha. Thirty-eight. I remember the midwife better than last week.', 'B: Thank you, Mãe. One o\'clock at mine, do not bring food.', 'T: I am bringing food.']);
  exchange('graca', '2026-08-06', '18:05', ['T: Lurdes says ten on Saturday again. The house is aired.', 'B: Ten. I have the big car this year, we all fit.']);
  exchange('graca', '2026-08-30', '11:48', ['B: Your seventieth is on a Thursday. Dinner on the Saturday, the 17th, all of us?', 'T: I do not want a fuss.', 'B: It is not a fuss. It is twelve people and a table.', 'T: Then somewhere with proper chairs.']);
  exchange('graca', '2026-09-03', '19:02', ['B: Booked: Tasca do Cais, Saturday 17 October, 20:00, the room upstairs. Proper chairs, I asked.', 'T: Then I will come.']);
  exchange('graca', '2026-09-12', '12:15', ['B: I saw the room this morning. One long table, a window on the river.', 'T: Do not let Zé make a speech.']);
  spread('graca', 'maeMisc', 10);
  // ---------------------------------------------------------------- Tiago
  for (const e of of('sunday-lunch')) if (e.attendees.includes(P.tiago.id) && rand.chance(0.28)) exchange('tiago', addDays(e.date, -1), clockAt(11, 20), next('tiagoSunday'));
  exchange('tiago', '2025-02-12', '08:14', ['B: Happy birthday, little brother. Thirty-three.', 'T: Old enough to know better. Dinner at mine at eight.']);
  exchange('tiago', '2025-05-09', '09:31', ['T: Happy birthday, Bia. I am bringing the cake tonight, do not buy one.', 'B: Thank you. Bring candles too.']);
  exchange('tiago', '2025-12-22', '18:47', ['T: What do I bring on the 24th?', 'B: Yourself, and the dried fruit Mãe likes.']);
  exchange('tiago', '2026-02-12', '08:05', ['B: Happy birthday. Thirty-four.', "T: Lunch at Mãe's on Saturday, I am told. I had no say."]);
  // DECISIVE: what Tiago told his sister, and nobody else.
  threads.tiago.push({ date: TIAGO_MESSAGE.date, time: TIAGO_MESSAGE.time, author: 'tiago', text: TIAGO_MESSAGE.text });
  threads.tiago.push({ date: TIAGO_MESSAGE.date, time: TIAGO_MESSAGE.reply.time, author: 'beatriz', text: TIAGO_MESSAGE.reply.text });
  // DECISIVE: before Easter, his answer about the batter.
  for (const [who, time, text] of EASTER.lines) threads.tiago.push({ date: EASTER.date, time, author: who, text });
  exchange('tiago', '2026-05-09', '08:40', ['T: Happy birthday, Bia. I will be there at one with the cake.', 'B: One it is.']);
  exchange('tiago', '2026-09-01', '13:10', ["B: Mãe's seventieth: dinner on Saturday 17 October, all twelve of us. I am booking Tasca do Cais.", 'T: Good choice. I will scan the old album for a slideshow.', 'B: No slideshow. Prints, on the table.', 'T: Prints, then.']);
  exchange('tiago', '2026-10-01', '19:26', ['T: The album is scanned. Forty prints or sixty?', 'B: Forty. She will want to pass them round.']);
  spread('tiago', 'tiagoMisc', 7);
  // ---------------------------------------------------------------- everyone else
  for (const [key, date, time, lines] of DATED) { used.add(`${key} ${date}`); exchange(key, date, time, lines); }
  const ordinal = (n) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
  for (const e of of('dinner-catarina')) {
    if (e.date === '2026-09-11') continue;
    exchange('catarina', addDays(e.date, -rand.int(6, 9)), clockAt(12, 21), CATARINA_DINNER, { day: ordinal(+e.date.slice(8, 10)) });
    if (rand.chance(0.3)) exchange('catarina', addDays(e.date, -1), clockAt(18, 21), CATARINA_TRAIN);
  }
  for (const e of of('lisbon-catarina')) exchange('catarina', addDays(e.date, 1), '21:' + pad(rand.int(5, 50)), CATARINA_HOME);
  for (const e of of('cinema')) exchange('filipa', addDays(e.date, -3), clockAt(12, 20), FILIPA_CINEMA);
  for (const e of of('concert')) exchange('filipa', addDays(e.date, -4), clockAt(12, 20), FILIPA_CONCERT);
  for (const e of of('lunch-madrinha')) exchange('olinda', addDays(e.date, -3), clockAt(10, 18), OLINDA_LUNCH);
  for (const e of of('run-filipa')) if (!used.has(`filipa ${e.date}`) && rand.chance(0.16)) exchange('filipa', e.date, `0${rand.int(7, 8)}:${pad(rand.int(5, 40))}`, next('filipaRun'));
  spread('lurdes', 'lurdes', 6);
  spread('sofia', 'sofia', 5);
  spread('miguel', 'miguel', 3);
  spread('olinda', 'olinda', 7);
  spread('ze', 'ze', 4);
  spread('marta', 'marta', 8);
  spread('joao', 'joao', 11);
  spread('rita', 'rita', 9);
  spread('catarina', 'catarina', 4);
  spread('filipa', 'filipaMisc', 6);
  spread('alice', 'alice', 8);
  spread('paula', 'paula', 8);

  // ---------------------------------------------------------------- the family group
  const say = (who, date, time, text) => threads.group.push({ date, time, author: who, text });
  for (const year of ['2025', '2026']) {
    for (const [who, md] of Object.entries(BIRTHDAYS)) {
      const d = `${year}-${md}`;
      if (d < HISTORY_FROM || d > HISTORY_TO) continue;
      const others = rand.shuffle(GROUP.members.filter((k) => k !== who)).slice(0, rand.int(1, 2));
      let clock = clockAt(7, 9);
      for (const k of others) { say(k, d, clock, next('greetings')(CALLED[who])); clock = addMinutes(clock, rand.int(6, 55)); }
      say(who, d, addMinutes(clock, rand.int(20, 120)), next('thanks'));
    }
  }
  for (const [date, time, ...lines] of GROUP_THREADS) {
    let clock = time;
    for (const [who, text] of lines) { say(who, date, clock, text); clock = addMinutes(clock, rand.int(3, 28)); }
  }
  // The dinner: the menu, the ten answers, what else was said, and the count.
  say('beatriz', POST.date, POST.time, postText());
  for (const [who, a] of Object.entries(ANSWERS)) say(who, a.date, a.time, a.say(short));
  for (const [who, date, time, text] of AROUND) say(who, date, time, text);
  say('beatriz', COUNT.date, COUNT.time, countText());

  // ---------------------------------------------------------------- to records
  const conversations = [
    ...THREADS.map((key) => ({ id: convId(key), title: convTitle(key), participant_ids: [P.beatriz.id, P[key].id], archived: false })),
    { id: GROUP.id, title: GROUP.title, participant_ids: GROUP.members.map((k) => P[k].id), archived: false },
  ];
  const messages = [];
  for (const key of [...THREADS, 'group']) {
    const conv = key === 'group' ? GROUP.id : convId(key);
    const list = threads[key].map((m, i) => ({ ...m, order: i })).sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : a.date + a.time > b.date + b.time ? 1 : a.order - b.order));
    list.forEach((m, i) => {
      const when = at(m.date, m.time);
      const author = P[m.author].id;
      messages.push({
        id: `${conv}-m${String(i + 1).padStart(3, '0')}`, account_id: 'messages-beatriz', ...seeded(when), conversation_id: conv,
        author_person_id: author, text: m.text, sent_at: when, received_at: when,
        read_by: [...new Set([P.beatriz.id, author])], retracted: false, attachments: [], edits: [],
      });
    });
  }
  messages.sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at) || (a.id < b.id ? -1 : 1));
  return { conversations, messages };
}
POOLS.greetings = GREETINGS;
POOLS.thanks = THANKS;

module.exports = { buildMessages, HISTORY_FROM, HISTORY_TO };
