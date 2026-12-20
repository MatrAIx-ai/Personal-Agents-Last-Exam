'use strict';
// Wanjiru's Messages threads from January 2025 to the first session: ten people, written out exchange by exchange.
// "W:" is Wanjiru, "T:" is the other person. Her messages with Dolores say that she wants the roof paid from the
// reserve fund and that she writes to the board. No message says how she would vote on an assessment, or what her
// letters say about one.
const { at, addMinutes, addDays, weekday, seeded } = require('./lib.cjs');
const { P, THREADS, convId } = require('./people.cjs');
const { BOOKS, HAIR } = require('./calendar.cjs');

const EXCHANGES = {
  dolores: [
    ['2025-01-05', '16:20', 'T: Happy new year, neighbour. Soup on the stove if you want some.', 'W: I\'ll bring bread. Six?', 'T: Six.'],
    ['2025-01-19', '08:05', 'W: Did your radiator bang all night too?', 'T: Like a marching band. I told Tomasz.', 'W: Tuesday, says Tomasz.'],
    ['2025-02-02', '10:40', 'T: There\'s a bucket in the east stairwell. The roof again?', 'W: It is. I counted the drips on my way down. I\'m writing to the board tomorrow.', 'T: Write for both of us.'],
    ['2025-02-16', '13:15', 'W: Parcel for you at my door, the courier gave up on your buzzer.', 'T: Bless you. Coming up.'],
    ['2025-03-09', '09:30', 'T: Clocks went forward and so did my hip. Walk tomorrow instead?', 'W: Tomorrow at ten. Bring the good shoes.'],
    ['2025-03-27', '21:10', 'T: Two hours on asphalt. Gordon wants heated ramps.', 'W: The car park will do us no good if the roof comes in. But resurfacing out of the surplus is fair.', 'T: Agreed. Tea?'],
    ['2025-04-14', '17:45', 'W: Second letter gone to the board. Still no roof on the agenda.', 'T: Hollis says next year.', 'W: Hollis said that last year too.'],
    ['2025-05-05', '11:20', 'W: I\'ve sent my votes in for Thursday in case this cold keeps me in bed. Yes to the car park, it\'s only the surplus.', 'T: I\'ll be there in person. I\'ll save you a chair anyway.'],
    ['2025-05-08', '21:40', 'T: You missed a night. They changed the car park from the floor: eight visitor spaces now, and $32,000 of it out of the reserve fund.', 'W: Out of the reserve? I voted yes to something else.', 'T: They counted the advance votes on the new wording. Carried 15 to 6.', 'W: Then they have me down as voting for it. I\'ll be writing.'],
    ['2025-05-12', '10:05', 'W: Minutes are out. My yes is in the count for the amended motion.', 'T: Mine was a no and it didn\'t matter.', 'W: I\'ve written to Odette. It won\'t happen to me twice.'],
    ['2025-06-01', '18:30', 'T: Tomatoes are in. You\'re getting the yellow ones this year.', 'W: I\'ll trade you basil.'],
    ['2025-06-22', '14:10', 'W: Can I borrow your stepladder? Curtain rail.', 'T: By the door. Mind the third rung.', 'W: Returned, with jam.'],
    ['2025-07-10', '09:50', 'T: Reserve statement came. Did you see it dropped?', 'W: Thirty-two thousand for visitor spaces. That was roof money.'],
    ['2025-07-21', '15:25', 'W: The grandchildren are loose in the courtyard. Apologies in advance.', 'T: Send them down, I have popsicles.'],
    ['2025-08-13', '19:00', 'W: Off to Ottawa tomorrow till the 19th. Could you water the balcony?', 'T: Leave the key under the usual pot. Say hello to Njeri.', 'W: Done. Thank you.'],
    ['2025-08-20', '08:45', 'T: Your basil bolted. I ate the evidence.', 'W: Forgiven. I brought you maple fudge.'],
    ['2025-09-22', '16:35', 'W: The engineer\'s report is in my inbox. End of life, replace within eighteen months.', 'T: So we weren\'t imagining the buckets.', 'W: Up to $310,000. The reserve fund can carry it.'],
    ['2025-10-12', '11:00', 'T: Happy Thanksgiving. Are you at Halima\'s?', 'W: Five o\'clock. I\'m bringing the sweet potatoes.'],
    ['2025-10-30', '08:20', 'T: Did Tomasz do your radiators? Mine still gurgle.', 'W: Tuesday. Quiet as a church now. Ask again.'],
    ['2025-11-05', '17:50', 'W: Book club at mine tonight, forgive the footsteps.', 'T: As long as there\'s cake left tomorrow.'],
    ['2025-11-17', '12:15', 'W: Third letter to the board today. I want the roof on the agenda in May, out of the reserve fund.', 'T: I\'ll sign anything you put in front of me.'],
    ['2025-12-16', '07:55', 'T: Water on the top-floor corridor, outside 21. Stanislav has towels down.', 'W: Second winter. I\'ll tell Odette, again.'],
    ['2025-12-22', '18:10', 'W: Ottawa tomorrow till the 28th. Same favour?', 'T: Key, pot, basil. Merry Christmas, Wanjiru.', 'W: Merry Christmas. There\'s a tin of shortbread on your mat.'],
    ['2026-01-11', '09:15', 'T: Stairwell again, and the ceiling in 19 this time.', 'W: I saw. The bucket is back on the landing. I\'m drafting letter number four.'],
    ['2026-01-23', '10:30', 'W: Tomasz has done my windows. Do you still have a draught?', 'T: Like a tunnel. Monday, I\'m told.'],
    ['2026-02-14', '12:40', 'T: Ruth is leaving the board in May. Somebody sensible should stand.', 'W: You are somebody sensible.', 'T: Don\'t start.'],
    ['2026-02-27', '19:20', 'W: Read the minutes. They list three ways to pay for the roof.', 'T: I saw. Nine thousand a unit is one of them.', 'W: I\'m writing to them again.'],
    ['2026-03-10', '09:05', 'W: Letter in the office slot this morning.', 'T: The short one?', 'W: Four sentences. They can\'t say they didn\'t understand it.'],
    ['2026-03-18', '20:00', 'T: All right. I\'m standing for the board.', 'W: Good. You have my vote and my stapler.'],
    ['2026-03-27', '18:25', 'T: Minutes: the roof goes to the annual meeting, paid from the reserve fund. Your letter was tabled.', 'W: Two winters and five letters. I\'ll believe it when I see the motion.'],
    ['2026-04-02', '13:50', 'T: Stanislav is standing too. Pleasant. Wrong about everything.', 'W: Stanislav kept the towels down in December. But you\'ll run the meetings better.'],
    ['2026-04-14', '21:05', 'T: You said your piece well tonight.', 'W: I said it once more so nobody can say they didn\'t hear. Now we wait for the papers.'],
    ['2026-04-20', '16:52', 'T: The papers are out. The roof is Motion 3, from the reserve fund.', 'W: At last.', 'T: Hollis still mutters about an assessment.', 'W: Hollis can mutter. The motion says reserve fund, and that is what I have been writing to them for.', 'T: I know you have. Now vote for me while you\'re at it.'],
    ['2026-04-24', '15:10', 'T: My candidate statement went out. Does it sound like me?', 'W: It sounds like you on a good day. Well done.'],
    ['2026-04-29', '17:30', 'T: Will you be at the meeting on the 7th?', 'W: It\'s the day of Kemi\'s graduation in Ottawa. I\'ll tell you once I\'ve booked my trains.', 'T: I want a friendly face in row one.'],
    ['2026-05-03', '10:10', 'W: Could you water the balcony on Thursday?', 'T: Of course. Key under the pot.'],
  ],
  njeri: [
    ['2025-01-02', '09:10', 'T: Happy new year, big sister. Did you stay up?', 'W: Till ten past nine. The fireworks woke me anyway.'],
    ['2025-01-26', '14:30', 'W: Is Kemi still set on nursing?', 'T: Paramedic programme now. Bytown College, two years.', 'W: A good fit. Kemi never panics.'],
    ['2025-02-23', '17:05', 'T: Mama\'s pilau, do you have the spice amounts?', 'W: It\'s in my notes. I\'ll send it tonight.', 'T: You\'re a library even retired.'],
    ['2025-03-16', '11:45', 'T: Are you still fighting your board?', 'W: Politely and in writing.'],
    ['2025-04-06', '16:00', 'W: Tax appointment Tuesday. Did you ever find Baba\'s old receipts?', 'T: In the biscuit tin, where else.'],
    ['2025-04-20', '12:20', 'T: Happy Easter. Kemi made the lamb and nobody died.', 'W: High praise. Happy Easter to all of you.'],
    ['2025-05-11', '10:30', 'T: How was your big meeting?', 'W: I was in bed with a cold and they changed a motion after I\'d voted. I\'m not over it.', 'T: Write one of your letters.'],
    ['2025-06-03', '08:00', 'W: Happy birthday, Njeri! Calling at six.', 'T: I\'ll have cake in my mouth. Call anyway.'],
    ['2025-06-29', '19:40', 'T: Come in August. The lake is warm and Kemi has a week off.', 'W: The 14th to the 19th? I\'ll look at trains.', 'T: Booked in my head already.'],
    ['2025-07-24', '09:25', 'W: Baraka and the children flew home yesterday. The flat is very quiet.', 'T: Come fill ours. Three weeks.'],
    ['2025-08-12', '18:15', 'T: Which train Thursday?', 'W: The 7:32, in at 12:05.', 'T: I\'ll be at the station with the old Volvo.'],
    ['2025-08-19', '18:30', 'W: Home. The basil didn\'t survive Dolores.', 'T: The lake misses you already.'],
    ['2025-09-19', '12:05', 'W: Did Kemi get my card?', 'T: On the fridge. Second year started this week.'],
    ['2025-10-13', '10:10', 'T: How was Thanksgiving?', 'W: Halima made too much and sent me home with half of it.'],
    ['2025-10-26', '15:45', 'T: Send me the name of that tea Halima brings.', 'W: Rift Valley Purple. The shop on the Danforth has it.'],
    ['2025-11-09', '13:30', 'T: Christmas here? Say yes.', 'W: Yes. The 23rd to the 28th if the trains allow.', 'T: They\'ll allow.'],
    ['2025-12-21', '16:20', 'W: What can I bring?', 'T: Yourself and that chilli jam.'],
    ['2025-12-23', '10:15', 'W: On the train. Snow all the way from Kingston.', 'T: Kemi\'s driving to fetch you, be brave.'],
    ['2025-12-29', '09:00', 'W: Home safe. Thank you for all of it.', 'T: The house is too tidy without you.'],
    ['2026-01-18', '17:10', 'T: Kemi\'s last placement started. Night shifts on the ambulances.', 'W: Tell Kemi to eat properly.'],
    ['2026-02-08', '11:55', 'T: How\'s the roof war?', 'W: Second winter of buckets. I\'ve written again.'],
    ['2026-03-08', '14:40', 'T: Graduation is Thursday 7 May, 2:30. Each graduate gets two guests. You\'re one.', 'W: I wouldn\'t miss it. Keep me a seat by the aisle.', 'T: Aisle it is.'],
    ['2026-04-09', '16:30', 'W: The college sent my guest ticket. Convocation Hall, doors at 1:45.', 'T: Stay the night. Dinner\'s on me.', 'W: Then I\'ll come home Friday.'],
    ['2026-04-21', '09:45', 'T: Did your papers for the meeting come?', 'W: Yesterday. The roof is finally on it.'],
    ['2026-04-30', '12:10', 'W: Booked. Train 42 on the 7th, in at 12:05. Home Friday on the 47.', 'T: Kemi will fetch you. Kemi insists.'],
    ['2026-05-03', '17:25', 'T: Bring a cardigan, the hall is an icebox.', 'W: Packed already.'],
  ],
  kemi: [
    ['2025-01-27', '18:40', 'T: Auntie! I got into the paramedic programme.', 'W: Of course you did. I\'m so proud of you.', 'T: Mum cried in the car park.'],
    ['2025-03-02', '20:15', 'W: How are the night classes?', 'T: Anatomy is eating my brain. Send book recommendations that aren\'t about bones.', 'W: The Glassblower of Kisumu. No bones at all.'],
    ['2025-05-18', '13:00', 'T: Placement on the ambulances this summer!', 'W: Wear the good boots. And call your mother.'],
    ['2025-08-10', '11:30', 'T: Bringing the canoe to the lake when you come. No arguments.', 'W: I argue from the shore.'],
    ['2025-09-19', '08:10', 'W: Happy birthday, Kemi. Calling at six.', 'T: Thank you Auntie! Card arrived, you\'re the only one who still posts things.'],
    ['2025-11-30', '21:00', 'T: Exam week. Pray for me.', 'W: You\'ve done the work. Sleep.'],
    ['2025-12-23', '12:02', 'T: I\'m at the station, grey coat, terrible hat.', 'W: I see the hat.'],
    ['2026-02-01', '19:20', 'T: Last placement. Twelve-hour shifts.', 'W: Eat properly. That is an order from a librarian.'],
    ['2026-03-09', '18:05', 'T: Mum says you\'re coming to graduation!!', 'W: Try and stop me. What colour is the gown?', 'T: Bottle green. I look like a wine bottle.'],
    ['2026-04-25', '10:45', 'W: What would you like for graduation? And don\'t say nothing.', 'T: A proper watch with a second hand. For pulses.', 'W: Sensible. Done.'],
    ['2026-05-03', '19:10', 'T: Auntie, I\'m fetching you from the station Thursday. Train 42?', 'W: Train 42, in at 12:05. I\'ll be the one in the cardigan.'],
  ],
  baraka: [
    ['2025-01-05', '12:30', 'T: Happy new year, Mum. The kids want to video call at 4 your time.', 'W: I\'ll be ready. Tell Imani I found the book about the fox.'],
    ['2025-01-20', '10:00', 'W: My pension went up in January. Two per cent and a bit.', 'T: Don\'t spend it all at the library sale.'],
    ['2025-02-09', '15:20', 'T: Did the tablet update fix the email thing?', 'W: My assistant sorts the mail now. I just tell it what I want.', 'T: Look at you.'],
    ['2025-03-05', '18:45', 'W: Tendai\'s tooth?', 'T: Out. The tooth fairy paid in loonies.'],
    ['2025-03-30', '13:10', 'T: We\'re thinking of visiting in July. The 18th to the 23rd?', 'W: Yes. I\'ll air out the sofa bed.', 'T: The kids want the island ferry.', 'W: Then we go on the Sunday.'],
    ['2025-05-09', '09:40', 'T: How are you feeling? You sounded rough on the phone.', 'W: A cold. I missed the building\'s meeting and I\'m cross about it.'],
    ['2025-06-15', '11:15', 'W: Happy Father\'s Day. A parcel is on its way.', 'T: It came. Tendai has claimed the atlas.'],
    ['2025-07-17', '20:30', 'T: Flight lands 3:40 tomorrow, Terminal 1.', 'W: I\'ll be at arrivals at four with juice boxes.'],
    ['2025-07-23', '22:10', 'T: Home. Imani wants to know when you\'re coming west.', 'W: When the roof is fixed and I can leave the building alone.'],
    ['2025-08-31', '16:40', 'W: First day of school photos, please.', 'T: Tuesday. I\'ll send them.'],
    ['2025-09-14', '14:05', 'T: The kids started swimming lessons.', 'W: Good. Every Kamau should float.'],
    ['2025-10-05', '19:30', 'T: Imani\'s reading the fox book to Tendai. You\'d approve.', 'W: I do. Ask for the sequel at your library, it\'s better.'],
    ['2025-11-02', '08:30', 'W: Happy birthday, Baraka. Calling at five.', 'T: Thanks Mum. Forty-one and still can\'t parallel park.'],
    ['2025-11-23', '17:00', 'T: Christmas in Ottawa this year?', 'W: The 23rd to the 28th at Njeri\'s. You\'re with Leila\'s family?', 'T: Edmonton. We\'ll call on the day.'],
    ['2025-12-25', '09:20', 'T: Merry Christmas! Call at noon your time?', 'W: Noon. Njeri has the tablet propped on the piano.'],
    ['2026-01-10', '13:45', 'W: Did the parcel arrive?', 'T: Yesterday. The mittens fit both of them, somehow.'],
    ['2026-02-15', '18:20', 'T: Mum, are the building fees going up again?', 'W: A little every June. The budget goes to the meeting in May.'],
    ['2026-03-22', '15:00', 'W: Imani\'s science fair?', 'T: Second place. Volcano, obviously.'],
    ['2026-04-12', '12:25', 'T: Any trips coming up?', 'W: Ottawa on 7 May for Kemi\'s graduation. Home the next day.', 'T: Give Kemi a hug from us.'],
    ['2026-05-01', '18:50', 'T: Sending Kemi a card to Njeri\'s. Same address?', 'W: Same address. It\'ll be on the fridge by Monday.'],
  ],
  halima: [
    ['2025-01-06', '19:15', 'T: Book club Wednesday at Priscilla\'s. Have you finished it?', 'W: Twice. The ending is a cheat.'],
    ['2025-02-18', '10:20', 'T: Staff room lunch Thursday, 12:30 at the Copper Kettle. Six of us so far.', 'W: Seven. I\'ll bring the photos from the last day of term.'],
    ['2025-03-11', '09:00', 'W: Birthday lunch tomorrow, my treat. 12:30.', 'T: I\'ll let you. Just this once.'],
    ['2025-04-22', '14:35', 'T: Matinee on Saturday? There are two seats in row F.', 'W: Take them. I\'ll meet you at the door at 1:40.'],
    ['2025-05-07', '11:50', 'T: You sound dreadful. Soup is coming.', 'W: Leave it on the mat, I\'m contagious and bad-tempered.'],
    ['2025-05-20', '16:10', 'W: Lunch Thursday still on?', 'T: 12:30. Marlon retires in June, we\'re signing a card.'],
    ['2025-06-30', '13:25', 'T: They\'re closing the school library two afternoons a week. Budget.', 'W: After thirty years of telling them what it\'s worth. I\'ll write to the trustees.', 'T: Of course you will.'],
    ['2025-07-08', '10:40', 'W: The trustees wrote back. They\'ll "review usage in the autumn".', 'T: That\'s a no in a nice coat.'],
    ['2025-08-02', '17:30', 'T: Book club\'s at mine on the 6th. Do you eat aubergine?', 'W: With enthusiasm.'],
    ['2025-09-16', '09:35', 'T: Thursday lunch. The new librarian is coming, be nice.', 'W: I\'m always nice. I\'m just also right.'],
    ['2025-10-10', '12:00', 'T: Thanksgiving at mine Sunday, five o\'clock. Bring nothing.', 'W: I\'m bringing sweet potatoes and you can\'t stop me.'],
    ['2025-11-12', '15:15', 'T: Matinee Saturday the 15th?', 'W: Yes. Then tea, I need to complain about my roof.'],
    ['2025-11-25', '10:05', 'W: Lunch Thursday. Shall I book for eight?', 'T: Nine. Marlon is bringing a friend.'],
    ['2025-12-12', '18:00', 'T: Did you get your flu shot?', 'W: In October. Did you?', 'T: …Tomorrow.'],
    ['2026-01-15', '14:20', 'T: Snowed in. Read me the first page of the new one.', 'W: Calling you now.'],
    ['2026-02-17', '11:10', 'T: Staff room lunch Thursday. Same table.', 'W: I\'ll be there. I have news about the trustees: the two afternoons are back.', 'T: You and your letters.'],
    ['2026-03-11', '08:50', 'W: Birthday lunch tomorrow, 12:30. Don\'t argue.', 'T: Wouldn\'t dream of it.'],
    ['2026-04-21', '13:00', 'T: Lunch Thursday. Are you in town?', 'W: In town till the 7th of May, then Ottawa for the graduation.'],
    ['2026-05-02', '16:45', 'T: Book club on the 6th at Marta\'s. Lift?', 'W: Please. I leave for Ottawa the next morning, so I\'ll go home early.'],
  ],
  gordon: [
    ['2025-01-14', '07:20', 'T: Was that your smoke alarm at seven?', 'W: Toast. My apologies to the whole corridor.'],
    ['2025-02-03', '09:10', 'T: Bucket in the stairwell again. Someone will break a hip.', 'W: I\'ve written to the board this morning.'],
    ['2025-03-28', '08:40', 'T: Good turnout last night. Visitor spaces are the real issue, mark my words.', 'W: The roof is the real issue, Gordon.'],
    ['2025-05-09', '08:15', 'T: You missed a lively one. The car park passed with the visitor spaces.', 'W: So I hear. With my vote on it, which I never gave for that.', 'T: It was all above board. Odette read the by-law out.'],
    ['2025-06-18', '07:45', 'W: Your newspaper is on my mat again.', 'T: The carrier can\'t count past 14. Thanks.'],
    ['2025-08-21', '17:20', 'T: Welcome back. A courier left something for you with me.', 'W: Coming over. I owe you fudge.'],
    ['2025-09-23', '10:25', 'T: Have you read the engineer\'s report? Eighteen months!', 'W: I read it twice. It says what I\'ve been saying since February.'],
    ['2025-11-06', '09:05', 'T: Lively book club last night.', 'W: We were discussing bees. Passionately.'],
    ['2025-12-17', '08:30', 'T: Water outside 21 now. This is getting silly.', 'W: It was silly last winter. Now it\'s negligent.'],
    ['2026-02-28', '11:40', 'T: The minutes say three options for the roof. I\'d take the loan.', 'W: You\'ve read my letters, Gordon. You\'ll read another.'],
    ['2026-04-15', '08:55', 'T: Good evening last night. Full room.', 'W: Full room, and the engineer was plain. That helps.'],
    ['2026-04-28', '18:05', 'T: Who are you voting for, Dolores or Stanislav?', 'W: Dolores, and I\'m not shy about it.'],
  ],
  ines: [
    ['2025-04-10', '18:00', 'T: Saturday, 9:30 at the footbridge. Ravine loop, about two hours.', 'W: I\'ll be there. New boots, be kind.'],
    ['2025-05-22', '17:40', 'T: Lakeshore boardwalk Saturday, 9 at the east car park.', 'W: Yes. I\'ll bring the thermos.'],
    ['2025-06-12', '19:05', 'T: Rain Saturday. Shall we move to Sunday?', 'W: Sunday suits me better anyway.', 'T: Sunday at 9:30 then.'],
    ['2025-07-03', '18:20', 'T: Island paths Saturday. 8:30 ferry, meet at the dock.', 'W: Is the 8:30 the small boat? I\'ll be early then.', 'T: The small one. Be early.'],
    ['2025-09-25', '17:15', 'T: Autumn colours, Saturday 9:30, the footbridge.', 'W: Wouldn\'t miss it. Halima may come.'],
    ['2025-10-23', '18:45', 'T: Last long walk before winter, Saturday at ten, bandstand.', 'W: Ten is civilised. Yes.'],
    ['2025-11-20', '16:30', 'T: Mall walking through the winter, Tuesdays at nine. Interested?', 'W: Tuesdays I read at the library. Thursdays?', 'T: I\'ll ask the others.'],
    ['2026-01-08', '15:50', 'T: Thursday mall walkers start next week, 9:30.', 'W: Put me down. My knees need it.'],
    ['2026-03-26', '17:00', 'T: Ravine opens properly mid-April. I\'m thinking the 18th.', 'W: The 18th is good. The 25th I can\'t.'],
    ['2026-04-16', '18:10', 'T: Saturday 9:30, footbridge. Trail is muddy, wear boots.', 'W: Boots are by the door.'],
    ['2026-05-01', '09:30', 'T: Walk on the 9th?', 'W: I\'m back from Ottawa on the 8th, so yes, if my feet agree.'],
  ],
  tomasz: [
    ['2025-01-19', '08:25', 'W: Tomasz, my bedroom radiator is banging. Dolores\'s too.', 'T: Air in the line. I can come Tuesday morning.', 'W: Tuesday is fine. After nine.'],
    ['2025-02-02', '10:20', 'W: There\'s water in the east stairwell, third-floor landing.', 'T: I put a bucket and a sign. Roofer comes Wednesday to patch.'],
    ['2025-04-03', '12:00', 'T: Garage sweep Thursday. Please move your car by 8.', 'W: I have no car, but I\'ll tell Gordon, twice.'],
    ['2025-06-24', '09:40', 'W: The intercom shows "unit 41" when my buzzer is pressed.', 'T: Reprogrammed. Try now.', 'W: Fixed. Thank you.'],
    ['2025-10-27', '14:00', 'T: Radiators tomorrow, 9 to 10. Somebody home?', 'W: I\'ll be in.'],
    ['2025-12-16', '08:10', 'W: Water in the top corridor outside 21.', 'T: I saw it. Patch again when the snow is off. It needs a new roof, not me.'],
    ['2026-01-11', '09:30', 'W: Stairwell again. And the ceiling in 19.', 'T: Buckets are out. I called Odette.'],
    ['2026-01-21', '15:30', 'T: Window caulking tomorrow at 1. About an hour and a half.', 'W: I\'ll move the plants.'],
    ['2026-03-03', '08:45', 'W: The lobby door is slamming again.', 'T: New closer ordered. A week.'],
    ['2026-04-27', '13:20', 'T: Fire alarm test Wednesday at 10. Loud.', 'W: Thank you for the warning. I\'ll be at the library.'],
  ],
};

// The book club and the hairdresser run on the Calendar's dates.
const CLUB_SAYS = ['Wednesday, seven, at {where}: {title}.', 'Reminder: {title} this Wednesday, 7 pm, {where}.', '{title} on Wednesday. Seven sharp, {where}.'];
const CLUB_REPLIES = ['Finished it on the streetcar. I have opinions.', 'Halfway. Don\'t spoil the ending.', 'I\'ll bring the lemon loaf.', 'I read it twice, which tells you something.', 'On the last chapter and not happy with anyone in it.', 'I\'ll be there. Save me the chair by the lamp.', 'Coming. I may be ten minutes late.'];
const HAIR_SAYS = ['See you Friday at 11, Wanjiru.', 'Friday at 11 still good?', 'Reminder: Friday, 11 o\'clock.'];
const HAIR_REPLIES = ['See you then.', 'Yes. Just a trim.', 'I\'ll be there. The grey can stay.'];

function scheduled() {
  const priscilla = [];
  BOOKS.filter(([month]) => !['2025-04', '2025-08', '2026-06'].includes(month)).forEach(([month, title, host], i) => {
    let meeting = `${month}-01`;
    while (weekday(meeting) !== 3) meeting = addDays(meeting, 1);
    if (month === '2025-01') meeting = addDays(meeting, 7);
    const where = host === 'Wanjiru' ? 'yours' : host === 'Priscilla' ? 'mine' : `${host}'s`;
    const lines = host === 'Wanjiru'
      ? [`T: Wednesday at yours, seven. ${title}. Do you need chairs?`, 'W: Four more, if you can. Dolores is lending two.']
      : [`T: ${CLUB_SAYS[i % CLUB_SAYS.length].replace('{where}', where).replace('{title}', title)}`, `W: ${CLUB_REPLIES[i % CLUB_REPLIES.length]}`];
    // The reminder goes out two days before, or three when two days before is the morning the task starts.
    const sent = addDays(meeting, -2) >= '2026-05-04' ? addDays(meeting, -3) : addDays(meeting, -2);
    priscilla.push([sent, ['18:10', '17:35', '19:00'][i % 3], ...lines]);
  });
  const yvonne = HAIR.filter((d) => d !== '2025-07-04').map((date, i) => [addDays(date, -2), ['12:15', '16:40', '10:05'][i % 3],
    ...(date === '2026-05-01' ? ['T: Friday at 11. Graduation hair?', 'W: Graduation hair. Nothing that needs a hat.'] : [`T: ${HAIR_SAYS[i % HAIR_SAYS.length]}`, `W: ${HAIR_REPLIES[i % HAIR_REPLIES.length]}`])]);
  return { priscilla, yvonne };
}

function buildMessages(rand) {
  const all = { ...EXCHANGES, ...scheduled() };
  const conversations = THREADS.map((key) => ({ id: convId(key), title: P[key].name, participant_ids: [P.wanjiru.id, P[key].id], archived: false }));
  const messages = [];
  for (const key of THREADS) {
    const exchanges = all[key].slice().sort((a, b) => (a[0] + a[1] < b[0] + b[1] ? -1 : 1));
    let n = 0;
    let last = '';
    for (const [date, time, ...lines] of exchanges) {
      let clock = time;
      for (const line of lines) {
        const m = /^([WT]): ([\s\S]+)$/.exec(line);
        if (!m) throw new Error(`a line without W: or T: in ${key} on ${date}`);
        const when = at(date, clock);
        if (when <= last) throw new Error(`messages out of order in ${key} on ${date}`);
        last = when;
        n += 1;
        messages.push({
          id: `${convId(key)}-m${String(n).padStart(3, '0')}`, account_id: 'messages-wanjiru', ...seeded(when), conversation_id: convId(key),
          author_person_id: m[1] === 'W' ? P.wanjiru.id : P[key].id, text: m[2], sent_at: when, received_at: when,
          read_by: [P.wanjiru.id, P[key].id], retracted: false, attachments: [], edits: [],
        });
        clock = addMinutes(clock, rand.int(1, 6));
      }
    }
  }
  messages.sort((a, b) => (a.sent_at < b.sent_at ? -1 : a.sent_at > b.sent_at ? 1 : a.id < b.id ? -1 : 1));
  return { conversations, messages };
}

module.exports = { buildMessages, EXCHANGES };
