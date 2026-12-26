'use strict';
// Nilufar's Messages: ten threads, one with each person she writes with. Her sister Dilbar, her mother, the two
// women who look after her mother in Samarkand, three colleagues at the clinic, her friend Sevara, her nephew and
// Dilnoza at the travel agency. Times are hers: Chicago until she flew out on 19 September 2025, Samarkand after.
//
// DECISIVE: Dilbar's message of 2 August 2025 (WHY), quoted in the proposal. Then her mother's stroke in mid-August,
// the messages with Dilbar and the carers that follow, and her messages from Samarkand from 20 September on.
// DECISIVE: the day she left. Nilufar moved the flight out by phone, from Friday 26 September, the date on the
// ticket, to Friday 19 September. Only her texts with Dilbar of 16, 19 and 20 September show it (MOVE_TEXTS, quoted
// in the proposal), with her Calendar. They are neither the first nor the last texts of the thread, and no text
// that shows the move holds "Dilnoza", "flight", "ticket", "agency", "Silk Road", "booking" or "September", so a
// search of Messages for those words does not find them. No text in Dilnoza's thread mentions the change, and no
// other thread, mail, note or file gives the day she flew.
// Nothing here speaks of her status, the letter or a limit on how long she may stay.
const { at, rng, addDays, pad, weekday } = require('./lib.cjs');
const { P, OWNER, THREADS, convId, convTitle } = require('./people.cjs');

const ACCOUNT = 'messages-nilufar';
const WHY = "Everything I'm doing this year is so that Mama can come and live with me.";
// Her two texts to Dilbar on 16 September 2025: that morning, after the news of the fall, and after her call to the agency.
const MOVE_TEXTS = ["I can't wait ten more days. I am coming this Friday.", "It's done. I leave on Friday and land on Saturday afternoon."];
const HISTORY_TO = '2026-01-08';

// ---------------------------------------------------------------- exchanges on fixed days
// [date, time, [lines]]. "N: ..." is Nilufar; "X: ..." is the other person.
const DATED = {
  dilbar: [
    ['2025-01-02', '08:10', ['X: Happy New Year again! Timur says thank you for the money, he is buying a goalkeeper\'s gloves.', 'N: Tell him to send me a photo in them.', 'X: He will. He is already asleep in them.']],
    ['2025-01-19', '21:30', ['X: Mama asks if you are eating properly. I said yes. Are you?', 'N: Plov on Sunday, soup all week. Tell her yes.']],
    ['2025-02-15', '08:05', ['X: Mama wants to know what you want for your birthday. I said nothing, she said that is not an answer.', 'N: A photo of the three of you. That is the answer.']],
    ['2025-03-03', '07:30', ['X: The flowers came at 8:40. She cried. Then she rang everyone on her street.', 'N: Good. Seventy is a big one.', 'X: She says you spoil her. She means thank you.']],
    ['2025-03-08', '09:20', ['X: I have started the room. Akmal came to look at the walls today.', 'N: The second room? For Mama?', 'X: For Mama. She can\'t do the stairs in her building much longer. Here she would be on the ground floor with us.', 'N: Tell me what it costs. I want to help.']],
    ['2025-03-12', '08:40', ['X: The money came. Nilu, you didn\'t have to.', 'N: I wanted to. Paint and the floor, that is what it is for.']],
    ['2025-03-21', '07:15', ['X: Navruz muborak! Mama made sumalak with the neighbours, they stirred all night.', 'N: Navruz muborak! I made forty samsa for the party here.']],
    ['2025-04-12', '08:30', ['X: The floor is down. Akmal says the window next.', 'N: Send photos!', 'X: Tomorrow, in daylight.']],
    ['2025-05-02', '07:50', ['X: The perfume came! Exactly the right one. You remembered.', 'N: Happy birthday, opa. Of course I remembered.']],
    ['2025-05-10', '08:45', ['X: Mama\'s blood pressure was high at the clinic today. They gave her new tablets, amlodipine, 5 mg.', 'N: Is she all right?', 'X: She is fine, just cross. She says the doctor is a child.', 'N: Ask her every week, please. I worry.']],
    ['2025-06-06', '08:00', ['X: Eid mubarak! We are all at Mama\'s.', 'N: Eid mubarak! Kiss her for me.']],
    ['2025-07-15', '20:20', ['N: What size are Timur\'s feet now? And are they wide? I want to send him football boots.', 'X: EU 37. Wide, like his father\'s. He will cry with happiness.', 'N: Don\'t tell him. The ball might come first.']],
    ['2025-08-02', '08:15', ['X: Did you see the photos? The room is nearly done. The window frames went in today, and the bed comes next week.', 'X: ' + WHY, 'N: It\'s beautiful. The window onto the garden is perfect for her.', 'X: She will sit there with her tea and complain about the birds.', 'N: She will love it.']],
    ['2025-08-10', '09:00', ['X: We are in Samarkand with Mama for the week. She is so tired, Nilu. She says it is the heat.', 'N: Make her drink water. And take her to the clinic if she gets dizzy.', 'X: I will.']],
    ['2025-08-14', '01:40', ['X: Nilu call me when you wake up. Mama is in hospital.']],
    ['2025-08-14', '06:05', ['N: I am awake. Calling now.', 'X: They say it is a stroke. Her left side. She is awake and she knows me.', 'N: I am coming as soon as I can.', 'X: Wait until we know more. I am here.']],
    ['2025-08-15', '07:20', ['X: She ate a little soup. She asked for you.', 'N: Tell her I am coming. Tell her every day.', 'X: The neurologist is Dr Nazarov. He says it was not the worst kind.']],
    ['2025-08-18', '09:10', ['X: She lifted her left hand today. Only a little. Everyone in the ward clapped.', 'N: I am crying at work.', 'X: Go and cry in the supply room.']],
    ['2025-08-21', '08:30', ['X: Dr Nazarov says three or four weeks in hospital, then home. She will need someone with her all day for months.', 'N: I will come. I will ask for leave tomorrow.', 'X: And I have to go back to work in September. I can come at weekends.']],
    ['2025-08-25', '21:00', ['N: The leave is approved. 15 September to January.', 'X: Thank God. Mama smiled when I told her.']],
    ['2025-08-28', '20:30', ['N: I have the ticket. I land in Samarkand on the 27th, Saturday, at 4:45.', 'X: Jasur will meet you. I will be at the hospital, or at home with her if she is out.']],
    ['2025-08-30', '09:15', ['X: I found a nurse. Gulnora Saidova, she looked after Malika\'s mother. Mornings, Monday to Saturday, 3 million a month.', 'N: Yes. Give her my number, I will write to her.']],
    ['2025-09-08', '22:20', ['X: I sent you the hospital papers by email. She comes home on Friday!', 'N: I saw. I read everything twice.']],
    ['2025-09-12', '08:30', ['X: She is home! In her own chair. She asked for her slippers and then fell asleep.', 'N: Two weeks and I am there.']],
    ['2025-09-20', '17:40', ['N: Landed. Jasur is here. One hour and I am home.', 'X: She has been asking the time all day.']],
    ['2025-09-22', '20:15', ['X: I am back in Tashkent. How was last night?', 'N: She woke twice and called me Dilbar both times.', 'X: Ha. Then she is getting better.']],
    ['2025-10-08', '19:30', ['X: I am coming on Saturday morning with Timur. Two nights.', 'N: Bring the good tea. We are out.']],
    ['2025-10-25', '23:10', ['N: The wedding was lovely. Mama watched the video three times.', 'X: Did Sardor cry?', 'N: Everyone cried.']],
    ['2025-11-01', '13:00', ['X: I booked the guest house for tonight and tomorrow, the flat is too small with all of us.', 'N: Malika says you can sleep at hers.', 'X: Then I will cancel and bring her a cake.']],
    ['2025-11-06', '13:40', ['N: Dr Nazarov is pleased. Slowly, but she is getting better. Walk every day with the frame.', 'X: Tell her I said walk.', 'N: She says you can come and walk with her.']],
    ['2025-11-29', '20:00', ['X: How is she this week?', 'N: She walked to the gate and back, twice. Then she was very proud and slept all afternoon.']],
    ['2025-12-14', '19:45', ['X: The room is ready. The bed, the curtains, the handrail. It waits for her.', 'N: In the spring, maybe. When she can do it.', 'X: When she can. No hurry.']],
    ['2025-12-29', '18:30', ['X: We come tomorrow morning. Timur has fireworks, I told him only from the balcony.', 'N: Only from the balcony, and only with you.']],
    ['2026-01-03', '19:20', ['X: Home safe. Thank you for the New Year. She was so happy.', 'N: She is still talking about Timur\'s sparklers.']],
    ['2026-01-07', '20:40', ['X: How did it go with Dr Nazarov on Monday? You only sent a thumbs up.', 'N: Good. Better blood tests. He wants her walking more, and someone with her for now.', 'X: For now. That is what he said in November too.', 'N: I know.']],
  ],
  mama: [
    ['2025-01-05', '08:00', ['X: Nilu, did the money come to you or to me? I am confused.', 'N: To you, Mama. It is in your account.', 'X: Rahmat, my girl.']],
    ['2025-02-16', '07:40', ['X: Call me on Sunday. Not too late.', 'N: Eleven my time, Mama. Nine in the evening for you.']],
    ['2025-03-03', '09:10', ['X: Such flowers! The whole street came to see.', 'N: Happy birthday, Mama!', 'X: Seventy. Where did it go?']],
    ['2025-03-30', '07:05', ['X: Hayit muborak, my daughter.', 'N: Hayit muborak, Mama. I called, you were sleeping.', 'X: I was not sleeping. I was resting my eyes.']],
    ['2025-05-11', '08:20', ['X: Dilbar says I am not allowed salt. What is plov without salt?', 'N: A little salt, Mama. A little.']],
    ['2025-06-06', '08:30', ['X: Eid mubarak! We made samsa. Not as good as yours.', 'N: Better than mine. Eid mubarak, Mama.']],
    ['2025-07-27', '08:10', ['X: It is 41 degrees. I stay inside with the fan like a queen.', 'N: Drink water, Mama, please.']],
    ['2025-08-04', '07:45', ['X: Timur loved the ball. He kicked it into the cake.', 'N: Ha! Was the cake all right?', 'X: The cake survived. I made it myself.']],
    ['2025-12-18', '19:05', ['X: Nilu thank you my daughter', 'N: Mama! You typed that yourself?', 'X: With one finger. Kamola says it is exercise.']],
  ],
  gulnora: [
    ['2025-09-01', '20:15', ['N: Hello Gulnora, this is Nilufar, Mavluda\'s daughter. Thank you for taking care of my mother. I have sent the money for September.', 'X: Thank you, Nilufar. I will start on the 15th, when she is home. I will write to you every day.']],
    ['2025-09-15', '05:10', ['X: First morning done. Blood pressure 145 over 90. She ate porridge. She does not like me yet.', 'N: She will. She does not like anyone the first week.']],
    ['2025-09-16', '05:40', ['X: Today 138 over 85. We did the hand exercises. She said a bad word.', 'N: That is a good sign.']],
    ['2025-09-18', '06:30', ['X: She asks every hour when you come.', 'N: Tell her very soon, and that I am bringing the new slippers.']],
    ['2025-09-22', '07:40', ['X: I come at 8 as usual. Do you need anything from the pharmacy?', 'N: The omeprazole, we have only three left.', 'X: I will bring it.']],
    ['2025-10-02', '07:55', ['X: I will be 20 minutes late, the bus.', 'N: No problem, I will give her breakfast.']],
    ['2025-10-14', '15:20', ['N: Can you stay until 3 on Thursday? I have to go to the bank in town.', 'X: Yes, until 3.']],
    ['2025-11-05', '18:00', ['X: For tomorrow, bring the blue book and the list of tablets for Dr Nazarov.', 'N: Both are in my bag already.']],
    ['2025-12-02', '19:10', ['X: The money came, thank you. Next week I need Monday off, my son has an exam.', 'N: Of course. Malika will come in the morning.']],
    ['2025-12-31', '13:15', ['X: Happy New Year to you and your family. She walked to the gate today without stopping!', 'N: Happy New Year, Gulnora. Thank you for everything.']],
    ['2026-01-06', '13:05', ['X: 130 over 80 today, the best yet. She asked me if you are leaving on the 16th.', 'N: What did you tell her?', 'X: I said to ask you. She did not want to.', 'N: I will talk to her tonight.']],
  ],
  malika: [
    ['2025-01-24', '08:30', ['X: Assalomu alaykum Nilufar. Your mother came to my house today for tea. She is well, she laughed a lot.', 'N: Thank you Malika opa. She talks about you all the time.']],
    ['2025-04-18', '07:50', ['X: Your mother\'s water heater stopped. Dilshod fixed it. She paid him too much as always.', 'N: Thank you for watching over her.']],
    ['2025-08-14', '07:00', ['X: I am so sorry about your mother. I was with Dilbar at the hospital in the morning. She is strong.', 'N: Thank you Malika opa. I am coming in September.']],
    ['2025-09-14', '09:30', ['X: I cleaned her flat and put fresh sheets. Dilbar says the nurse starts tomorrow.', 'N: You are an angel.']],
    ['2025-09-27', '18:20', ['N: Can you sit with Mama tomorrow from 3 to 5? I need to go to the bazaar and the pharmacy.', 'X: Of course. I will bring my sewing.']],
    ['2025-10-25', '16:30', ['N: The wedding is at 6. I leave Mama at 5:30. Her tablets are on the table, the evening ones in the blue box.', 'X: I know. Go, dance, eat.']],
    ['2025-11-20', '14:00', ['X: I made too much shurpa. I am bringing a pot.', 'N: Mama will be so happy, she is tired of my soup.']],
    ['2026-01-05', '17:20', ['X: How was the doctor today?', 'N: Better blood tests. But he says someone should still be with her all the time.', 'X: Then we keep going. I am here in the afternoons, you know that.']],
  ],
  teresa: [
    ['2025-01-24', '07:05', ['X: Can you take Monique\'s 8:30 today? She has a sick kid.', 'N: Yes, send her to room 2.']],
    ['2025-03-12', '10:45', ['N: Done at the doctor, on my way. 10:30 as planned.', 'X: Perfect, your first patient is at 10:45.']],
    ['2025-07-14', '12:20', ['X: Did you see my email about Saturdays? First and third for you, OK?', 'N: OK. And the Monday after off, I saw. I like it.']],
    ['2025-08-14', '07:30', ['X: I just read your email. Take the day if you need it. We will manage.', 'N: I would rather work today. I will tell you when I know more.']],
    ['2025-08-22', '09:00', ['N: Can I see you at lunch? About leave.', 'X: Of course. 12:30 in my office.']],
    ['2025-09-12', '16:10', ['X: Cake in the break room in 5 minutes. Everyone is waiting.', 'N: Coming! I am finishing my notes.']],
    ['2025-10-18', '19:00', ['X: Did you see my email yesterday? Mrs Alvarez misses you and brought salsa.', 'N: I did! Tell her I will come back for it.']],
    ['2025-12-14', '09:30', ['X: Holiday party last night! We all raised a glass to you. Dr Bell made a speech, it was long.', 'N: Ha! Thank you. Tell everyone I miss them.']],
    ['2026-01-06', '19:30', ['X: Happy new year, Nilufar! Just checking you are still on the rota for Monday 19 January?', 'N: Happy new year! I will know this week. Mama is not ready to be alone yet. I will tell you as soon as I can.', 'X: Of course. Your mom comes first. Let me know.']],
  ],
  priya: [
    ['2025-06-08', '20:00', ['X: You are coming to the henna on the 21st, right? Sunita wants you there.', 'N: I would not miss it.']],
    ['2025-06-21', '23:40', ['X: You danced!!', 'N: I did not. You saw nothing.']],
    ['2025-08-14', '06:20', ['N: Priya, my mother had a stroke last night. Can you take my Saturday on the 16th?', 'X: Of course. I am so sorry, Nilu. Don\'t think about it.', 'N: Thank you. Really.']],
    ['2025-09-13', '10:30', ['X: Your patients keep asking where you are. I tell them family first.', 'N: Thank you, Priya. Tell Mr Kowalski I will be back for his pigeons.']],
    ['2025-09-28', '19:00', ['N: Mama laughed today, at one of Malika\'s stories.', 'X: That is the best news. Sending a big hug.']],
    ['2025-10-20', '19:30', ['X: Happy Diwali from all of us! We put a diya in the break room for you too.', 'N: Happy Diwali! I lit a candle here for you.']],
    ['2026-01-02', '20:30', ['X: Happy new year! Are you coming back soon? I am tired of doing your Saturdays.', 'N: Ha. Soon. I am asking about flights this week.']],
  ],
  rosa: [
    ['2025-01-31', '07:40', ['X: Happy birthday to Kevin today! Cake at 3.', 'N: I will be there. Teresa has my $20.']],
    ['2025-04-11', '14:30', ['X: Mr Kowalski asked for "the nice lady with the gentle hands" again. You have a fan.', 'N: He tells me about his pigeons for the whole cleaning.']],
    ['2025-09-12', '17:30', ['X: We will miss you!! Come back soon with stories.', 'N: I will miss you too. Look after Kevin.']],
    ['2025-11-27', '21:00', ['X: Happy Thanksgiving from my whole family! My mom asks about your mom.', 'N: Thank you Rosa. Tell her she is walking with a frame now.']],
  ],
  sevara: [
    ['2025-02-23', '15:30', ['X: Thank you for lunch! Aziz says the khachapuri was the best day of his year.', 'N: Happy birthday again!']],
    ['2025-06-29', '17:00', ['X: You are a star for the plants. The key is under the blue pot. Only water on Wednesday, they are cactuses.', 'N: I know, you told me three times.']],
    ['2025-09-14', '12:00', ['N: Keys, alarm code and the list for the plants are in the envelope. Mail on Saturdays.', 'X: Go and look after your mama. I have everything.']],
    ['2025-09-28', '21:10', ['X: How is your mama? Message me when you can!', 'N: A little better every day. She is asleep now. Thank you for everything at home.']],
    ['2025-10-11', '20:10', ['X: Saturday check: plants alive, mail on the table. Bank statement, a postcard from Emily, and a catalog.', 'N: Thank you! You can throw the catalog out.']],
    ['2025-11-16', '21:00', ['X: Bad news, Aziz went to start your car and the battery is flat.', 'N: Can he jump it? If it dies again we will buy a new one.', 'X: He jumped it. He will start it and let it run every two weeks now.']],
    ['2025-12-20', '21:30', ['X: Got your card! Winter, not Christmas, very correct of you.', 'N: Ha. I owe you a hundred samsa.']],
    ['2026-01-03', '21:45', ['X: Happy new year! Saturday check: all fine, it is minus 15 here. Your radiators are on. When do you come back?', 'N: Happy new year! I don\'t know yet. Mama can\'t be alone. I am asking about later flights.', 'X: Stay as long as she needs you. Your plants and I are fine.']],
  ],
  timur: [
    ['2025-08-04', '09:00', ['X: Aunt Nilu the ball is AMAZING. Thank you!!!', 'N: Happy birthday, champion! The boots are coming next week.', 'X: BOOTS?!']],
    ['2025-08-09', '10:30', ['X: The boots came! They are blue!!', 'N: Blue, like you wanted.']],
    ['2025-10-05', '18:00', ['X: I scored two goals today with the boots.', 'N: Two! Show me the video.']],
    ['2026-01-03', '20:00', ['X: Aunt Nilu we are home. The sparklers were the best New Year ever.', 'N: Only from the balcony, yes?', 'X: Only from the balcony. Mostly.']],
  ],
  dilnoza: [
    ['2025-01-02', '12:10', ['X: Happy New Year, Nilufar! This is Dilnoza at Silk Road Travel, on my new number. Save it for anything about flights.', 'N: Happy New Year, Dilnoza! Saved.']],
    ['2025-03-20', '10:15', ['X: Navruz muborak to you and your mother! The Navruz fares are on until the end of April, if you want to go in the spring.', 'N: Navruz muborak! Not this spring, the clinic is too busy. Maybe in the autumn.']],
    ['2025-08-14', '12:40', ['N: Dilnoza, my mother has had a stroke. I need to go to Samarkand as soon as I get leave, probably in September. Can you look at flights for me?', 'X: I am so sorry, Nilufar. Of course. Tell me the dates when you know them and I will find the best I can.']],
    ['2025-08-26', '13:05', ['X: I have seats for Friday 26 September, through Istanbul. Ring me when you have five minutes.', 'N: I will ring you at lunch.']],
    ['2025-12-31', '20:30', ['X: Happy New Year to you and your mother, Nilufar! Health and strength to her.', 'N: Thank you, Dilnoza. Happy New Year to your family.']],
    ['2026-01-05', '21:25', ['X: I answered your mail about the flights back. Write to me there with the day you want, so that I have it in writing.', 'N: I saw it, thank you. I will write.']],
  ],
};

// ---------------------------------------------------------------- the everyday
// Exchanges placed on a random free day inside their own window; `take` of each thread's list are used.
// w: [from, to]; d: which days of the week ('work' Monday to Friday, 'notsun', 'sat', 'fri'); t: [from, to] clock.
// Windows keep each line in its part of the year: before her mother fell ill, or after she reached Samarkand.
const PRE = ['2025-01-03', '2025-08-09'];
const SKD = ['2025-09-23', '2026-01-07'];
const WORK = ['2025-01-06', '2025-09-11'];
const x = (w, l, o = {}) => ({ w, l, ...o });
const POOLS = {
  dilbar: { take: 20, list: [
    x(['2025-01-03', '2025-04-30'], ['X: Timur has a cold. Nothing serious, but he wants soup and cartoons.', 'N: Give him the honey with lemon, like Mama did for us.']),
    x(PRE, ['X: Bakhtiyor asks if you still have the recipe for the honey cake.', 'N: It is in my head. I will write it down for you.']),
    x(['2025-05-12', '2025-08-01'], ['N: Did Mama go to the doctor this week?', 'X: Yes. Blood pressure better. She argued with him again.']),
    x(['2025-01-03', '2025-02-28'], ['X: Snow in Tashkent today! Timur built a snowman with a football for a head.', 'N: Send a photo!']),
    x(['2025-03-15', '2025-07-25'], ['N: How is the room going?', 'X: Slowly. Akmal comes when he comes.']),
    x(PRE, ['X: I found Papa\'s old records in Mama\'s cupboard. She cried, then she played them all.', 'N: The Yalla songs? I remember them.']),
    x(['2025-06-10', '2025-08-01'], ['N: Is it very hot there?', 'X: 39. We sit inside and complain.']),
    x(['2025-01-10', '2025-05-25'], ['X: Timur got a 5 in mathematics!', 'N: Tell him his aunt is proud.']),
    x(PRE, ['N: Did you get the parcel?', 'X: Yes! The vitamins for Mama and the chocolate for us. The chocolate did not last.']),
    x(PRE, ['X: Bakhtiyor\'s mother is staying with us this week. Pray for me.', 'N: Ha. Be patient, opa.']),
    x(PRE, ['N: Are you sleeping at all?', 'X: A little. Work, then Mama on the phone, then Timur\'s homework.']),
    x(PRE, ['X: I sent Mama\'s pension card to the bank, they fixed it.', 'N: Good. One less thing.']),
    x(PRE, ['N: How was she today?', 'X: Cheerful. She watched her serial and told me the whole story.']),
    x(PRE, ['X: Do you remember the apricot tree at the old house? It is still there, someone sent a photo.', 'N: We stole apricots from it every summer.']),
    x(PRE, ['N: Did Timur like the books I sent?', 'X: He likes the one about the footballer. The other one is under his bed.']),
    x(PRE, ['X: Mama says you work too much.', 'N: Mama says that about everyone.']),
    x(['2025-07-20', '2025-08-01'], ['X: Akmal says the handrail is done. I tried it like Mama would. It holds.', 'N: Then the bathroom is ready.']),
    x(['2025-12-01', '2025-12-05'], ['X: I can\'t come this weekend, Timur has a tournament. Next weekend for sure.', 'N: Of course. Go cheer for him.'], { d: 'work' }),
    x(SKD, ['N: She asked for you today. Call her tonight?', 'X: I will call at eight.']),
    x(SKD, ['X: Is she eating? She sounded tired on the phone.', 'N: She is eating. She was tired after physio, that is all.']),
    x(SKD, ['N: The neighbours brought plov again. Everyone in this street is cooking for her.', 'X: That is Samarkand.']),
    x(['2025-10-15', '2025-12-15'], ['X: I am sending the warm blanket with the bus driver on Friday.', 'N: I will meet the bus.'], { d: 'work' }),
    x(['2025-10-25', '2025-12-28'], ['X: Do you need money for Gulnora this month?', 'N: No, it is done. Keep yours for the room.']),
    x(['2025-10-05', '2026-01-07'], ['N: Kamola says she is stronger on the left. Small steps.', 'X: Small steps. That is all we want.']),
    x(['2025-11-01', '2025-11-30'], ['X: Timur wants to know if you can come to his school concert in December.', 'N: Tell him I will watch the video, I can\'t leave Mama.']),
    x(['2025-12-01', '2026-01-07'], ['N: It snowed here last night. Mama watched from the window for an hour.', 'X: Tashkent too. Timur was out at seven.']),
    x(SKD, ['X: How are you, really? Not Mama. You.', 'N: Tired. Happy to be here. Both.']),
  ] },
  mama: { take: 7, list: [
    x(PRE, ['X: Did you eat today?', 'N: Yes, Mama. Lagman.']),
    x(PRE, ['X: Call me Sunday.', 'N: I will, Mama.']),
    x(['2025-06-01', '2025-07-31'], ['X: Malika brought me cherries.', 'N: Save some for Dilbar!']),
    x(PRE, ['X: The TV is not working again.', 'N: Ask Dilshod, Mama. Don\'t climb on the chair.']),
    x(['2025-01-03', '2025-03-20'], ['X: Are you wearing a hat? It is cold there.', 'N: I am wearing two hats.']),
    x(PRE, ['X: I made your favourite, chuchvara. Come and eat it.', 'N: Freeze some for me. Ha.']),
    x(PRE, ['X: Timur called me. He speaks like a grown man now.', 'N: He is getting tall.']),
    x(PRE, ['X: My knees hurt today.', 'N: Rest, Mama. Put your feet up.']),
    x(PRE, ['X: Who is this Priya you talk about? Is she nice?', 'N: Very nice. She works with me.']),
    x(['2025-03-15', '2025-07-31'], ['X: Dilbar is making a room for me. She thinks I will move. I am thinking about it.', 'N: Think about it, Mama. Take your time.']),
  ] },
  gulnora: { take: 18, list: [
    x(SKD, ['X: Blood pressure 140 over 88 this morning. She took her tablets.', 'N: Thank you.'], { d: 'notsun' }),
    x(SKD, ['X: She ate all her breakfast today.', 'N: Wonderful.'], { d: 'notsun' }),
    x(['2025-11-10', '2025-12-25'], ['X: We walked to the gate and back. She stopped twice to rest.', 'N: Thank you for walking with her.'], { d: 'notsun' }),
    x(SKD, ['X: Today she was sad. She talked about your father.', 'N: I will sit with her this evening.'], { d: 'notsun' }),
    x(SKD, ['X: The pharmacy has no omeprazole until Thursday.', 'N: I will ask Sherzod at Shifo.'], { d: 'notsun' }),
    x(SKD, ['X: I will be 10 minutes late, sorry.', 'N: No problem.'], { d: 'notsun', t: ['07:30', '07:55'] }),
    x(SKD, ['X: 135 over 84. Good morning today.', 'N: Good.'], { d: 'notsun' }),
    x(['2025-10-10', '2026-01-07'], ['X: Her hand is stronger. She held the cup with the left.', 'N: Both hands! That is new.'], { d: 'notsun' }),
    x(SKD, ['N: Can you come at 9 tomorrow instead of 8? We have a late night.', 'X: Yes, 9 is fine.'], { d: 'notsun' }),
    x(['2025-10-01', '2026-01-07'], ['X: She refused the exercises today. She said she is too old.', 'N: Kamola will talk to her on Tuesday.'], { d: 'notsun' }),
    x(SKD, ['X: She slept badly, she says her leg hurts.', 'N: I will call Dr Nazarov\'s office.'], { d: 'notsun' }),
    x(SKD, ['X: We need more of the cream for her back.', 'N: I will buy it today.'], { d: 'notsun' }),
    x(['2025-10-15', '2025-12-31'], ['X: Today she stood at the window for ten minutes on her own.', 'N: On her own! Thank you, Gulnora.'], { d: 'notsun' }),
    x(SKD, ['X: I put the blue book on the shelf by the door.', 'N: Thank you, I was looking for it.'], { d: 'notsun' }),
    x(SKD, ['N: Mama wants pumpkin porridge tomorrow. Is that all right with her tablets?', 'X: Yes, no problem.'], { d: 'notsun' }),
    x(SKD, ['X: 142 over 90 today. She was upset about the neighbour\'s dog.', 'N: The dog upsets everyone.'], { d: 'notsun' }),
    x(SKD, ['N: I am out until 4 tomorrow, the bank and the market. Malika comes at 2.', 'X: All right, I stay until Malika comes.'], { d: 'notsun' }),
    x(SKD, ['X: She asked for her old radio. Where is it?', 'N: In the cupboard on the top shelf.'], { d: 'notsun' }),
    x(['2025-11-20', '2026-01-07'], ['X: She did the stairs, one step, twice.', 'N: Two times! She will be proud tonight.'], { d: 'notsun' }),
    x(SKD, ['X: The shower chair is loose. Can someone fix it?', 'N: I will call MedTech.'], { d: 'notsun' }),
    x(['2025-12-01', '2026-01-05'], ['X: 128 over 82. A very good day.', 'N: The best this week.'], { d: 'notsun' }),
    x(SKD, ['X: She wants to visit the cemetery for your father. Not yet, I think.', 'N: In the spring, when she is stronger.'], { d: 'notsun' }),
    x(SKD, ['N: Thank you for staying late yesterday.', 'X: It was nothing. She was telling me stories.'], { d: 'notsun' }),
    x(SKD, ['X: I will bring my daughter\'s honey tomorrow, it is good for her.', 'N: Thank you.'], { d: 'notsun' }),
  ] },
  malika: { take: 12, list: [
    x(['2025-01-03', '2025-03-31'], ['X: Your mother has a cold. I took her soup.', 'N: Thank you Malika opa.']),
    x(['2025-03-01', '2025-07-31'], ['X: Your mother and I went to the bazaar. She bargained like a lion.', 'N: That is my mother.']),
    x(PRE, ['N: Is Mama\'s gate fixed?', 'X: Dilshod came yesterday. It closes now.']),
    x(SKD, ['X: I will sit with her this afternoon, go and rest.', 'N: You are too kind.']),
    x(PRE, ['X: Your mother wanted to make bread today. I helped. It was a little flat.', 'N: Flat bread is still bread.']),
    x(SKD, ['N: Can you come at 2 tomorrow instead of 3?', 'X: Yes, 2.']),
    x(['2025-11-15', '2026-01-07'], ['X: I hear her singing through the wall. That is a good sign.', 'N: She sings when she is happy.']),
    x(SKD, ['N: Do you need anything from the market?', 'X: Only onions, if you are going.']),
    x(PRE, ['X: My grandson is coming from Bukhara, I will bring him to say hello to your mother.', 'N: She will love that.']),
    x(['2025-11-15', '2026-01-07'], ['X: It is very cold tonight. Put the extra blanket on her.', 'N: Already done.']),
    x(SKD, ['N: She is asleep. I am going to buy medicine, 30 minutes.', 'X: I will listen at the wall.']),
    x(['2025-12-10', '2026-01-07'], ['X: She told me you will go back to America soon. She was quiet after.', 'N: Not yet. We will see.']),
    x(SKD, ['N: Mama asks if you are coming for tea.', 'X: At four, with the cake.']),
    x(SKD, ['X: The water is off in the street until evening. I filled buckets for you.', 'N: Thank you, you think of everything.']),
    x(SKD, ['N: Can you watch her on Thursday afternoon? The bank in town.', 'X: Of course.'], { d: 'work' }),
    x(['2025-12-01', '2026-01-07'], ['X: Your mother walked to my gate today with the frame! She knocked like a policeman.', 'N: She told me. She is very proud.']),
    x(SKD, ['N: Sorry for the noise last night, she fell asleep with the radio on.', 'X: I did not hear anything.']),
  ] },
  teresa: { take: 8, list: [
    x(WORK, ['X: Can you swap your Wednesday with Monique\'s Friday next week?', 'N: Yes, that works.'], { d: 'work' }),
    x(WORK, ['X: Room 3 sensor is down again, use room 2 this morning.', 'N: OK.'], { d: 'work', t: ['07:00', '07:50'] }),
    x(WORK, ['X: Reminder: CPR refresher forms due Friday.', 'N: Done already.'], { d: 'work' }),
    x(WORK, ['N: Running 10 minutes late, Clark Street is closed at Foster.', 'X: No problem, I will tell your 8:00.'], { d: 'work', t: ['07:40', '07:55'] }),
    x(WORK, ['X: Can you stay until 6 on Thursday? Two new patients.', 'N: Yes, I can.'], { d: 'work' }),
    x(WORK, ['X: Your 2:30 cancelled. Want to take the walk-in?', 'N: Send them in.'], { d: 'work', t: ['13:00', '14:10'] }),
    x(WORK, ['X: Staff photo on Friday, wear the blue scrubs.', 'N: The blue ones are in the wash. I will wear them anyway.'], { d: 'work' }),
    x(WORK, ['X: Are you OK with the new schedule software?', 'N: It hates me, but OK.'], { d: 'work' }),
    x(['2025-09-25', '2025-12-31'], ['X: How is your mom doing? We think of you every day.', 'N: Slowly better. Thank you, Teresa.']),
    x(['2025-09-22', '2025-12-31'], ['X: Monique is doing your Tuesdays, she says your patients are very well trained.', 'N: Ha. Tell her thank you.']),
    x(['2025-10-01', '2025-12-31'], ['X: Kevin broke the coffee machine. We are in crisis.', 'N: Tell him I will bring a real one from Samarkand.']),
  ] },
  priya: { take: 12, list: [
    x(WORK, ['X: Lunch today? The Thai place?', 'N: Yes, 12:30.'], { d: 'work', t: ['07:00', '08:50'] }),
    x(WORK, ['X: Mrs Chen asked for you again. She says I scrape too hard.', 'N: You do scrape too hard.'], { d: 'work' }),
    x(WORK, ['N: Do you have the new probe tips? I am out.', 'X: Top drawer, room 3.'], { d: 'work', t: ['07:00', '08:50'] }),
    x(['2025-07-31', '2025-08-04'], ['X: Are you going to the course on Tuesday?', 'N: Yes, online. Ethics, three hours.']),
    x(WORK, ['X: Coffee before work tomorrow?', 'N: Only if you buy.'], { d: 'work' }),
    x(['2025-10-01', '2026-01-07'], ['X: How is your mom this week?', 'N: Walking more. Very stubborn.']),
    x(['2025-12-01', '2026-01-07'], ['X: It snowed 8 inches. You are lucky to miss it.', 'N: It snowed here too!']),
    x(['2025-09-22', '2025-12-20'], ['X: Your patient Mr Kowalski brought you a pigeon photo. I put it on your locker.', 'N: Of course he did.']),
    x(['2025-10-31', '2025-11-02'], ['X: Look at this photo of my niece in her Halloween costume!', 'N: A tiny pumpkin! Adorable.']),
    x(WORK, ['X: Do you want anything from Costco? I am going after work.', 'N: The big olive oil, please.'], { d: 'work' }),
    x(WORK, ['N: My feet hurt so much today.', 'X: Mine too. New shoes, both of us. Saturday?'], { d: 'work', t: ['18:00', '21:30'] }),
    x(WORK, ['X: Dr Bell is in a good mood today. Ask him about the conference now.', 'N: Ha. Going.'], { d: 'work', t: ['07:00', '08:50'] }),
    x(['2025-09-25', '2025-12-20'], ['X: Sending you a photo of the break room. Rosa put up your picture.', 'N: Oh no. Which picture?']),
    x(WORK, ['N: Did you see the new hygienist from the other office? She looks so young.', 'X: We were that young once.'], { d: 'work' }),
    x(PRE, ['X: Movie night on Friday? Sunita and Arjun are coming.', 'N: Yes! What are we watching?'], { d: 'work' }),
    x(PRE, ['X: Happy Friday! The week is over.', 'N: Finally.'], { d: 'fri', t: ['17:30', '19:30'] }),
    x(PRE, ['X: What is the name of that Uzbek bakery on Devon? Arjun wants samsa.', 'N: Golden Crust. Order on Thursday.']),
    x(['2025-09-25', '2026-01-07'], ['X: Thinking of you. Hope your mom had a good day.', 'N: A good day. She laughed at a cat on TV.']),
  ] },
  rosa: { take: 6, list: [
    x(PRE, ['X: Do you want tamales? My mom made 100.', 'N: Always yes.']),
    x(WORK, ['X: Your 9:00 is here early.', 'N: Coming.'], { d: 'work', t: ['08:30', '08:50'] }),
    x(WORK, ['N: Can you set up room 2 for a deep cleaning at 11?', 'X: Done.'], { d: 'work', t: ['07:00', '08:50'] }),
    x(['2025-09-22', '2026-01-07'], ['X: Missing you in room 2. Monique hums all day.', 'N: Ha. Tell her I said hello.']),
    x(PRE, ['X: Look at my new puppy!', 'N: So cute! What is his name?']),
    x(WORK, ['N: Who took my good mirror?', 'X: Dr Lindqvist. She returns it tomorrow.'], { d: 'work', t: ['07:00', '08:50'] }),
    x(['2025-12-24', '2025-12-25'], ['X: Merry Christmas from all of us! The office is so quiet without you.', 'N: Merry Christmas, Rosa!']),
    x(['2025-09-25', '2026-01-07'], ['X: Your plant in the break room is still alive, I water it.', 'N: Thank you! It is older than Kevin\'s job.']),
  ] },
  sevara: { take: 12, list: [
    x(PRE, ['X: Dinner on Saturday? Aziz is making shashlik.', 'N: I am in. I will bring salad.'], { d: 'work' }),
    x(['2025-01-03', '2025-02-28'], ['X: Did you see the snow? We are not leaving the house.', 'N: Me neither. Tea and a book.']),
    x(['2025-03-01', '2025-03-19'], ['N: Do you want to go to the Navruz party together?', 'X: Of course! I will pick you up at 4:30.']),
    x(['2025-06-02', '2025-06-17'], ['X: Shirin can hem your dress by Friday.', 'N: Perfect, thank you.'], { d: 'work' }),
    x(PRE, ['N: Can Aziz help me move the bookcase on Sunday?', 'X: He says yes if there is plov.'], { d: 'work' }),
    x(SKD, ['X: Saturday check: all fine. Your fern is dramatic but alive.', 'N: The fern is always dramatic.'], { d: 'sat' }),
    x(SKD, ['X: Saturday check. Your mail: credit union letter and a magazine. Nothing urgent.', 'N: Thank you, Sevara.'], { d: 'sat' }),
    x(SKD, ['X: How is your mama?', 'N: Better every week. Slowly.']),
    x(['2025-10-10', '2025-11-30'], ['N: Is the heat on in my apartment? It is getting cold there.', 'X: On 60, like you said. Toasty enough for plants.']),
    x(SKD, ['X: I went to Golden Crust and thought of you. Otabek says hello.', 'N: Tell him I miss his non.']),
    x(['2025-10-15', '2026-01-07'], ['X: Saturday check: Luis left a note about the radiators, all fine.', 'N: Good, he told me.'], { d: 'sat' }),
    x(['2025-11-17', '2026-01-07'], ['X: Aziz drove your car around the block. It purrs.', 'N: Thank him from me.']),
    x(['2025-12-01', '2026-01-07'], ['N: Send me a photo of the lake if you go!', 'X: It is frozen. Here.']),
    x(SKD, ['X: Shirin says hello and asks for your mother\'s plov recipe.', 'N: Mama says it is a secret. I will steal it for her.']),
    x(SKD, ['X: Saturday check: one envelope from the building, about the heating check. Done already.', 'N: Thank you! One less thing.'], { d: 'sat' }),
    x(PRE, ['X: Movie night at mine on Friday?', 'N: Yes. I bring the popcorn.'], { d: 'work' }),
    x(PRE, ['N: Did you finish the book for book club?', 'X: Not yet. Don\'t tell Daniel.']),
    x(SKD, ['X: Saturday check: everything fine. Jenna says hi.', 'N: Hi to Jenna!'], { d: 'sat' }),
  ] },
  timur: { take: 4, list: [
    x(PRE, ['X: Aunt Nilu do you have football in America?', 'N: We have soccer. It is the same thing with a different name.']),
    x(PRE, ['X: We won 3 to 1!', 'N: Champion!']),
    x(['2025-01-10', '2025-05-25'], ['X: Mama says I have to do homework before football. It is unfair.', 'N: Mama is right. Sorry.']),
    x(PRE, ['X: Can you send me American sweets?', 'N: I will put some in the next parcel.']),
    x(['2025-10-15', '2025-12-28'], ['X: How is grandma? Mama says she walks now.', 'N: She walks with a frame. She is very brave.']),
  ] },
  dilnoza: { take: 0, list: [] },
};

// Written after everything else, so that the seeded choices above stay as they were.
const LATER = {
  gulnora: [['2025-09-24', '07:40', ['X: Good morning. I will be there at 8:15 today, the bus is late.']]],
  timur: [
    ['2025-10-26', '12:05', ['X: Aunt Nilufar, we won 3-1! I scored the second one.', 'N: Well done! Grandma says you are the best player in Tashkent.']],
    ['2025-11-23', '11:20', ['X: Can grandma come to the phone at 5?', 'N: Yes, call at 5. She will be awake.']],
    ['2025-12-27', '10:15', ['X: Three more days! We come on the 30th.']],
  ],
  sevara: [
    ['2025-10-29', '20:15', ['X: Your plants are fine. The fern has two new leaves.']],
    ['2025-11-30', '22:10', ['X: First snow here today! Your car is under a white blanket.']],
  ],
  // The journey of 16 to 19 September 2025, after her mother's fall (the landing of the 20th is with the dated texts).
  // The texts that show the move name no flight, ticket, agency or month.
  dilbar: [
    ['2025-09-16', '08:40', ['X: Nilu, Malika rang me. Mama fell in the kitchen this evening. Malika found her on the floor.', 'X: The doctor has been. No bones broken, but her hip is badly bruised and she is very frightened.', 'N: Is she in pain?', 'X: Some. She keeps asking for you. I am taking the first train back in the morning.', 'N: ' + MOVE_TEXTS[0], 'X: Then come. I will tell Mama tonight.']],
    ['2025-09-16', '11:55', ['N: ' + MOVE_TEXTS[1], 'X: Thank God. Jasur will still meet you.']],
    ['2025-09-19', '13:52', ['N: Boarding now. See you tomorrow.', 'X: Safe journey. Mama says she will not sleep tonight.']],
    ['2025-10-30', '21:00', ['X: Did Mama like the pumpkin soup?', 'N: She had two bowls. Write me the recipe again, I lost it.']],
  ],
  priya: [
    ['2025-11-10', '19:00', ['X: Happy Monday from the clinic! Everyone says hi, and Dr Bell asks about your mother.']],
    ['2025-12-21', '20:30', ['X: Merry almost-Christmas from all of us! There is a candle on your desk waiting for you.']],
  ],
  malika: [['2025-12-28', '17:45', ['X: I will bring my big pot for the plov on the 31st.', 'N: Thank you, Malika. Come and eat with us.']]],
};

const DAYS = { work: [1, 2, 3, 4, 5], notsun: [1, 2, 3, 4, 5, 6], sat: [6], fri: [5] };
const UZBEK = ['dilbar', 'mama', 'gulnora', 'malika', 'timur'];

function buildMessages() {
  const rand = rng(4452);
  const conversations = THREADS.map((k) => ({ id: convId(k), title: convTitle(k), participant_ids: [OWNER, P[k].id], archived: false }));
  const drafts = []; // { conv, date, time, author, text }
  const step = (t) => { const [h, m] = t.split(':').map(Number); const total = Math.min(h * 60 + m + rand.int(1, 9), 23 * 60 + 59); return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`; };
  const say = (key, date, time, lines) => {
    let t = time;
    for (const line of lines) {
      if (!/^[NX]: /.test(line)) throw new Error(`messages: bad line "${line}"`);
      drafts.push({ conv: convId(key), date, time: t, author: line[0] === 'N' ? OWNER : P[key].id, text: line.slice(3) });
      t = step(t);
    }
  };
  const minutes = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const clockIn = ([from, to]) => { const v = rand.int(minutes(from), minutes(to)); return `${pad(Math.floor(v / 60))}:${pad(v % 60)}`; };
  // In Chicago she writes before work and in the evening, and her family in Uzbekistan writes in their evening
  // (her morning) or their morning (her night). In Samarkand, people in Chicago write in their morning, her evening.
  const clock = (key, date) => {
    const inChicago = date <= '2025-09-19';
    if (inChicago && UZBEK.includes(key)) return rand.chance(0.6) ? clockIn(['07:00', '09:30']) : clockIn(['21:00', '22:50']);
    if (inChicago) return rand.chance(0.4) ? clockIn(['07:00', '08:50']) : clockIn(['18:00', '21:50']);
    if (UZBEK.includes(key)) return clockIn(['09:00', '20:50']);
    return clockIn(['18:00', '22:50']);
  };
  for (const key of THREADS) {
    const taken = new Set();
    for (const [date, time, lines] of DATED[key] || []) { say(key, date, time, lines); taken.add(date); }
    const { take, list } = POOLS[key];
    for (const item of rand.shuffle(list).slice(0, take)) {
      const free = [];
      for (let d = item.w[0]; d <= item.w[1]; d = addDays(d, 1)) {
        if (d >= HISTORY_TO || taken.has(d)) continue;
        if (item.d && !DAYS[item.d].includes(weekday(d))) continue;
        free.push(d);
      }
      if (!free.length) throw new Error(`messages: no free day for "${item.l[0]}"`);
      const date = rand.pick(free);
      taken.add(date);
      say(key, date, item.t ? clockIn(item.t) : clock(key, date), item.l);
    }
  }
  for (const [key, items] of Object.entries(LATER)) for (const [date, time, lines] of items) say(key, date, time, lines);
  drafts.sort((a, b) => (a.conv < b.conv ? -1 : a.conv > b.conv ? 1 : (a.date + a.time < b.date + b.time ? -1 : a.date + a.time > b.date + b.time ? 1 : 0)));
  const count = {};
  const messages = drafts.map((d) => {
    count[d.conv] = (count[d.conv] || 0) + 1;
    const when = at(d.date, d.time);
    return {
      id: `${d.conv}-m${String(count[d.conv]).padStart(3, '0')}`, account_id: ACCOUNT, created_at: when, updated_at: when, history: [{ at: when, action: 'seeded' }],
      conversation_id: d.conv, author_person_id: d.author, text: d.text,
      sent_at: when, received_at: when, read_by: [...new Set([OWNER, d.author])], retracted: false, attachments: [], edits: [],
    };
  });
  messages.sort((a, b) => (new Date(a.sent_at) - new Date(b.sent_at)) || (a.id < b.id ? -1 : 1));
  return { conversations, messages };
}

module.exports = { buildMessages, ACCOUNT, WHY, MOVE_TEXTS };
