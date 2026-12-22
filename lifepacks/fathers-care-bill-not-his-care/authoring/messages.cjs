'use strict';
// Karolina's Messages: seven conversations, January 2025 to 4 May 2026.
//
// One line is one message: date, time, who wrote it (K Karolina, T Tadeusz, P Piotr, E Ewa, Z Zosia, H Halina
// Dombrowski, D Dale Renner), text. Her father writes when somebody leaves his house, on many days but not on all.
// The family conversation holds his fall of 1 April 2026, Easter and Piotr's days in Milwaukee. No message says who
// decides about the visits, what he wants kept, or when Agnieszka went home on 28 April.
const { at } = require('./lib.cjs');
const { P, THREADS } = require('./people.cjs');
const D = require('./decisive.cjs');

const WHO = { K: 'karolina', T: 'tadeusz', P: 'piotr', E: 'ewa', Z: 'zosia', H: 'dombrowski', D: 'dale' };
const TEXTS = {
  tadeusz: `
2025-01-13 12:04 T The first day. Agnieszka. She left at 12 and she speaks Polish.
2025-01-13 12:40 K Good, Tata. What did you two talk about?
2025-01-13 12:52 T Soup.
2025-01-15 12:02 T Gone, 12.
2025-01-21 12:03 T She left at 12. The street is ice, I am not going anywhere.
2025-01-24 16:30 T The gas bill came. I put it in the blue bowl for you.
2025-01-24 17:05 K Leave it there, Tata. I'll take it on Sunday.
2025-02-03 12:01 T 12. She made the bed like a hotel.
2025-02-11 12:05 T Agnieszka's off, 12. Barley soup.
2025-02-18 18:10 T Who is this man on television? He says he was in Solidarity. He was not.
2025-02-26 12:02 T Gone at 12. She found my other glove.
2025-03-06 12:03 T She left at 12.
2025-03-11 17:20 T I walked to the corner and back. Twice.
2025-03-11 17:44 K Tata! With the cane?
2025-03-11 17:50 T With Mrs. Dombrowski. She is better than a cane.
2025-03-20 12:02 T 12 and gone. The windows are clean, I can see everybody now.
2025-03-28 15:35 T The basement light is out again.
2025-04-02 12:04 T She left at 12. We did the bulbs for the porch.
2025-04-10 12:01 T Gone, 12. Pierogi in the freezer, forty.
2025-04-20 19:30 T Thank you for Easter. I ate for three men.
2025-04-29 12:03 T Agnieszka left at 12. She cut my hair. I look like a recruit.
2025-05-07 12:02 T 12, she's off to her boy's school.
2025-05-14 13:03 T The washing machine flooded. She stayed till 1 and mopped. An angel.
2025-05-14 13:30 K Did you turn the water off, Tata?
2025-05-14 13:33 T She did.
2025-05-22 12:01 T Gone at 12.
2025-05-30 18:05 T The man for the washing machine wants 180 dollars. I said I would think.
2025-05-30 18:20 K Say yes, Tata. I'll pay it from the house account.
2025-06-10 12:04 T She left at 12. Strawberries.
2025-06-18 19:15 T My hand is tired from all that signing.
2025-06-18 19:40 K You did well, Tata. Sleep.
2025-06-26 12:02 T 12, off she goes. It is too hot for soup so we had cold soup.
2025-07-04 21:30 T They are shooting again. The cat of Mrs. Dombrowski is under my bed.
2025-07-09 12:03 T Gone at 12.
2025-07-16 12:01 T She left at 12. New shelf paper.
2025-07-22 12:03 T Agnieszka went at 12. Too hot to talk.
2025-07-31 17:15 T I have won the crossword. It took two days but I have won.
2025-08-08 12:02 T She left at 12. Two weeks holiday now, she goes to her sister.
2025-08-11 12:04 T The new one is Rosa. 12 and gone. She sings.
2025-08-14 12:03 T Rosa left at 12. She sang the whole radio.
2025-08-20 12:02 T 12. I am learning Spanish. Hola.
2025-08-20 12:30 K Hola, Tata.
2025-08-25 12:05 T Agnieszka is back! Left at 12. Brown like a nut.
2025-09-04 12:01 T Gone, 12.
2025-09-12 18:25 T Why does the telephone company write to me every week?
2025-09-12 18:50 K They want you to buy television, Tata. Blue bowl.
2025-09-18 12:03 T She left at 12. Plum cake. You may come.
2025-09-30 12:02 T 12, she's off. I raked, she watched. Then the other way.
2025-10-07 12:04 T Gone at 12.
2025-10-16 12:02 T She left at 12. My tomatoes are finished for the year.
2025-10-24 16:45 T Zosia beat me at checkers. I let her. Do not tell her.
2025-10-29 12:01 T Agnieszka left at 12. Mushroom soup.
2025-11-06 12:03 T 12 and gone.
2025-11-13 17:30 T Snow. I told you so in October.
2025-11-18 12:02 T She left at 12. She asks if she comes on Thanksgiving. I said I am at yours.
2025-11-18 19:20 K You are, Tata. Both days are off. I pick you up on Wednesday at five.
2025-12-02 12:04 T Gone at 12. We found the good candles.
2025-12-10 12:50 T She waited with me for the boiler man. Left at quarter to 1.
2025-12-10 13:10 K Is it warm now, Tata?
2025-12-10 13:12 T Like Egypt.
2025-12-17 12:02 T She left at 12. Beetroot everywhere.
2025-12-28 16:20 T It is too quiet after Christmas.
2026-01-05 12:03 T 12, gone. She likes the calendar you gave me.
2026-01-14 12:04 T Rosa came today. Left at 12. She remembered hola.
2026-01-21 11:33 T She left at half past 11. Her bus does not wait for ice.
2026-01-29 12:01 T Gone at 12.
2026-02-04 17:40 T My knee knows the weather better than the radio.
2026-02-09 15:10 T I slept in the chair the whole morning. When I woke up there was soup and nobody.
2026-02-17 12:03 T She left at 12. Doughnuts tomorrow, she promised.
2026-02-26 12:02 T 12, she's off.
2026-03-05 12:04 T Gone at 12. I am reading about ships.
2026-03-12 18:15 T Mrs. Dombrowski says there is a new priest and he is short.
2026-03-17 13:18 T She stayed for the plumber, a saint.
2026-03-17 13:40 K Both of them, Tata. Did he fix the tap?
2026-03-17 13:44 T He fixed the tap and she fixed him lunch.
2026-03-25 12:02 T She left at 12. The first warm day.
2026-04-02 17:05 T I am all right. It was only the step. Stop calling.
2026-04-02 17:09 K I'm not going to stop calling, Tata.
2026-04-05 20:10 T Thank you for Easter. My leg up on a chair like a king.`,
  family: `
2025-01-12 18:05 K Tomorrow someone comes to Dad's for the first time. Weekdays, 8 to 12.
2025-01-12 18:20 P How is he taking it?
2025-01-12 18:26 K He has cleaned the kitchen for her.
2025-01-13 19:02 E And??
2025-01-13 19:15 K She speaks Polish. He is in love with the soup.
2025-02-08 10:30 Z Mom is asleep at the kitchen table with a tax form on her face
2025-02-08 10:41 P Leave it there, it's working.
2025-02-08 10:55 E Zosia, take a picture.
2025-03-02 17:10 P How's the old man?
2025-03-02 17:32 K Walking to the corner with Mrs. Dombrowski. I think it's a romance.
2025-03-02 17:33 Z grandpa has GAME
2025-04-16 08:15 K I slept eleven hours. Tax season is over. I live again.
2025-04-16 08:40 P Welcome back.
2025-04-19 12:10 E We leave at eight tomorrow. I have the babka, Piotr has the wine.
2025-04-19 12:22 K Then I have everything else.
2025-04-20 21:45 P Home. Thank you, K. The old man was in great form.
2025-05-11 09:30 Z HAPPY MOTHERS DAY to all mothers here
2025-05-11 09:52 E Two mothers thank you.
2025-05-28 19:40 P Is the washing machine at Dad's dead or just wet?
2025-05-28 19:55 K Wet. A man is coming on Friday.
2025-06-15 11:20 P Father's Day. He says he wants nothing. What did we get him?
2025-06-15 11:34 K A lamp for the basement. From you too.
2025-06-15 11:35 P I'm very generous.
2025-06-17 20:15 P I'm on the 9:05 tomorrow, back the same night.
2025-06-17 20:20 K I'll be at the station.
2025-06-18 22:40 P Home. Long day. Dad ate two desserts.
2025-07-03 18:30 E Are you coming down for the Fourth?
2025-07-03 18:44 K Zosia has skating camp on Saturday. August?
2025-07-03 18:46 E August.
2025-07-26 14:10 Z I landed the axel. LANDED IT
2025-07-26 14:12 P Which one is the axel?
2025-07-26 14:13 Z the hard one uncle piotr
2025-08-16 20:05 K We are home. Thank you for the lake. Zosia has sunburn on one side only.
2025-08-16 20:18 E She slept on the other one.
2025-09-02 07:50 K First day of sophomore year. She let me take one photo.
2025-09-02 08:05 P She has your frown.
2025-09-02 15:30 Z i heard that
2025-09-28 13:00 P Does the old man need a new coat? There's a sale here.
2025-09-28 13:25 K He says the old one has another ten years in it.
2025-09-28 13:26 P So does he.
2025-10-19 16:15 E Send me the plum cake recipe, I've lost it again.
2025-10-19 16:40 K It's Mama's. I'll photograph the card.
2025-11-09 18:25 K Thanksgiving: here, two o'clock. Dad stays with me from Wednesday to Sunday.
2025-11-09 18:40 P We come Thursday morning and we bring the pies.
2025-11-09 18:41 Z PLURAL pies
2025-11-27 22:15 P Best one yet. Who taught Dad to say touchdown?
2025-11-27 22:20 Z me
2025-12-07 15:50 K Christmas: Dad is here from the 24th to the 28th. Who does the fish?
2025-12-07 16:05 E I do the fish.
2025-12-07 16:06 P I do the eating.
2025-12-24 23:05 K Everybody asleep. Merry Christmas.
2025-12-24 23:20 P Merry Christmas, K.
2026-01-01 00:04 Z 2026!!!!
2026-01-01 09:30 P Some of us were asleep.
2026-01-18 17:35 E Zosia, how was the competition?
2026-01-18 17:50 Z fourth. FOURTH. out of nineteen
2026-01-18 17:58 P That's almost a medal. We'll make you one.
2026-02-15 18:45 P K, are you alive?
2026-02-15 21:30 K 61 returns filed. 140 to go. Barely.
2026-02-15 21:34 P I'll send coffee.
2026-03-08 11:15 Z who changed the clocks and why
2026-03-08 11:40 E Everyone asks that every year.
2026-03-22 17:00 E Easter: we'd love to host for once?
2026-03-22 17:25 K Dad won't do the drive. Here again, one o'clock on the 5th. Next year yours.
2026-04-01 18:50 K Dad fell on the back step. He's fine, nothing broken. His knee is the size of a melon. We're at the emergency room.
2026-04-01 18:52 P What?? I'm calling you.
2026-04-01 21:35 K Home. Ice and rest. Mrs. Dombrowski heard him, thank God for her.
2026-04-01 21:40 E Give him a kiss from us.
2026-04-02 09:15 P How did he sleep?
2026-04-02 09:32 K Badly, and he won't admit it. The care agency's nurse is looking in on him this week.
2026-04-02 15:20 Z is grandpa allowed stairs
2026-04-02 15:41 K No. He has been told. He is on the stairs.
2026-04-04 13:05 K I bought too much of everything again. Come hungry.
2026-04-04 13:20 P We always do.
2026-04-05 21:50 E Home safe. Thank you for a beautiful Easter.
2026-04-07 19:25 P I'm coming up on Friday for the weekend. I want to see that knee.
2026-04-07 19:40 K I'm buried till the 15th. The sofa is yours.
2026-04-10 20:15 P Here. The knee is purple and yellow. Very festive.
2026-04-10 20:22 E Send no pictures please.
2026-04-10 20:23 P [thumbs up]
2026-04-11 21:10 Z uncle piotr burned the eggs and blamed the pan
2026-04-11 21:14 P It was the pan.
2026-04-12 18:35 P Back in Chicago. Traffic all the way.
2026-04-12 18:50 K Sleep. Thank you for coming.
2026-04-15 23:58 K Filed. All of them. Good night, world.
2026-04-16 07:30 P Bravo, K!
2026-04-19 16:10 Z i need new skates i have grown a whole size
2026-04-19 16:30 K Again?
2026-04-26 12:45 E Piotr's birthday is on the 24th of May. He says he wants nothing.
2026-04-26 13:02 K It runs in the family.
2026-05-03 17:20 P How's the old man this week?
2026-05-03 17:45 K Watching a boat race. He doesn't know why.`,
  piotr: `
2025-02-22 10:05 P Do you still have Mama's piano book? Ewa wants to try the waltz.
2025-02-22 10:30 K In the bench. I'll bring it at Easter.
2025-03-30 19:15 P Did he get a new phone or is he just shouting?
2025-03-30 19:22 K Just shouting.
2025-05-04 18:40 P The car needs a new clutch. Remind me never to buy a used car from a friend.
2025-05-04 18:55 K Never buy a used car from a friend.
2025-06-11 20:10 P The 18th works. I've taken the day off.
2025-06-11 20:24 K Half past one at mine, then we take him together.
2025-07-13 16:20 P I've found Dad's old army photo. He had hair.
2025-07-13 16:35 K Send!!
2025-08-24 17:30 K He got you a birthday card for May and found it today.
2025-08-24 17:41 P I'll take it. Better late.
2025-10-05 13:20 P Can you look at our property tax thing? I don't understand line 9.
2025-10-05 15:05 K Line 9 is what you paid last year. You left it empty.
2025-10-05 15:06 P Ah.
2025-11-23 11:15 K Can you bring folding chairs on Thursday? Four.
2025-11-23 11:40 P Four chairs, two pies, one wife.
2025-12-14 19:50 P What does Zosia want?
2025-12-14 20:05 K Money. But wrap it nicely.
2026-02-01 12:10 P Who won last night? Chess, I mean. He won't tell me.
2026-02-01 12:30 K Then you know who won.
2026-03-15 14:25 P Send me your return address, the coffee came back.
2026-03-15 21:12 K 1147 East Russell Avenue. You've been here a hundred times.
2026-04-12 20:45 P Left my charger on your sofa.
2026-04-12 20:58 K It's Zosia's charger now.
2026-04-25 10:20 P Got yourself some sleep yet?
2026-04-25 10:45 K Nine hours. I feel like a person.`,
  zosia: `
2025-01-28 15:20 Z practice ends 6 not 530
2025-01-28 15:31 K Ok. I'll be in the lot.
2025-03-12 14:55 Z can i go to lena's after school
2025-03-12 15:10 K Until eight. Homework first.
2025-04-25 16:02 Z i got an A in chemistry i am a scientist
2025-04-25 16:20 K You are! Pizza tonight.
2025-06-06 14:30 Z LAST DAY OF SCHOOL
2025-06-06 14:41 K Freshman no more.
2025-07-05 08:10 K Did you pack the sharp skates or the dull ones?
2025-07-05 08:12 Z the ones you put in the bag
2025-09-16 15:45 Z need 25 dollars for the lab fee by friday
2025-09-16 16:00 K I'll pay it online tonight.
2025-10-24 17:10 Z i beat grandpa at checkers
2025-10-24 17:25 K I heard. He says well played.
2025-11-13 16:20 Z my coat zipper died and it is SNOWING
2025-11-13 16:32 K Wear the blue one. I'll take the other to be fixed tomorrow.
2025-12-19 15:05 Z winter break!!!!
2026-01-17 18:40 Z my stomach hurts about tomorrow
2026-01-17 18:44 K That's what being ready feels like. Early bed.
2026-02-12 17:15 Z what's for dinner
2026-02-12 17:50 K Whatever you're making. I love you. 12 more returns tonight.
2026-03-19 15:30 Z can you sign the driver ed form
2026-03-19 15:48 K Leave it on the table.
2026-04-20 17:05 Z size 8 now. 8!!
2026-04-20 17:20 K Saturday, after lunch, we go and look.
2026-04-28 18:20 Z grandpa found my old skates and wants me to call
2026-04-28 18:35 K Then call him, sweetheart.
2026-04-29 07:45 Z they are size 5 mom
2026-05-04 15:40 Z practice till 6 today`,
  ewa: `
2025-03-16 11:20 E How much sugar in the babka? Your card says "enough".
2025-03-16 11:45 K That means one cup. Mama never wrote numbers.
2025-08-12 09:30 E Bring swimsuits and one sweater each. It gets cold by the water.
2025-08-12 09:42 K Three swimsuits, four sweaters. I know that lake.
2025-10-19 17:05 K [photo of the plum cake card]
2025-10-19 17:12 E Thank you! I'll frame it this time.
2025-12-22 18:10 E Carp or pike?
2025-12-22 18:25 K Dad votes for carp. Dad always votes for carp.
2026-02-28 13:35 E Is it too early to book the lake for August?
2026-02-28 20:50 K Never too early. Second week again.
2026-04-24 19:15 E I'm knitting something for Zosia. What color is she this month?
2026-04-24 19:30 K Green. It was black until Tuesday.`,
  dombrowski: `
2025-02-14 10:15 H Your father's walk is shoveled, my grandson did both.
2025-02-14 10:40 K You're both wonderful. Thank you!
2025-05-14 14:20 H Water everywhere at your father's but all is mopped. Good girl, that Agnieszka.
2025-05-14 14:45 K So I hear. Thank you for looking in.
2025-07-05 09:05 H My cat has come home from under your father's bed.
2025-07-05 09:30 K He says she was no trouble.
2025-09-21 15:10 H Do you want my extra plums? I have a bucket.
2025-09-21 15:28 K Yes please, the whole bucket.
2025-12-29 11:00 H Happy new year in advance. Your father sang on the stairs.
2025-12-29 11:20 K Oh dear. Happy new year, Mrs. Dombrowski.
2026-04-01 18:22 H Karolina, call me please. Your father has fallen on the back step, he is talking and sitting up.
2026-04-01 18:23 K Calling you now
2026-04-15 17:10 H I take him to the eye doctor on Friday at 9 as we said. I have the big car.
2026-04-15 17:35 K Bless you. I couldn't have done this week without you.
2026-04-17 11:50 H We are home. New glasses in two weeks. He was charming to everyone.
2026-04-17 12:10 K Of course he was.`,
  dale: `
2025-01-27 08:20 D The printer has chosen violence. I'm working from the library.
2025-01-27 08:35 K I'll call the man.
2025-03-31 21:40 D Two weeks. Are we going to make it?
2025-03-31 21:52 K We always make it. We never look good.
2025-04-15 23:20 D Done.
2025-04-15 23:21 K Done.
2025-06-24 12:15 D Lunch? The new place has dumplings.
2025-06-24 12:20 K Ten minutes.
2025-09-15 18:05 D Third quarter estimates are out. All 38.
2025-09-15 18:12 K You're a marvel.
2025-10-15 20:30 D Last extension filed. I'm turning off my phone.
2025-10-15 20:33 K I never saw this message.
2025-12-11 13:10 D Holiday lunch on the 19th, noon, your turn to pick.
2025-12-11 13:25 K Dumplings.
2026-01-26 08:50 D New printer arrives today. I have bought it a card.
2026-01-26 09:05 K Be nice to it until April.
2026-03-02 19:15 D Did you look at the bakery's inventory? It's either wrong or they own a warehouse.
2026-03-02 19:40 K It's wrong. I'll go through it with them.
2026-04-12 19:50 D Thursday at four is fine. Sleep is fine too.
2026-04-12 20:02 K One of the two.
2026-04-16 08:45 D We made it. Coffee's on me.
2026-04-16 08:51 K We made it.
2026-04-28 15:30 D Petra's here with a cake. Come down.
2026-04-28 15:41 K Two minutes!
2026-05-04 16:55 D I'm out tomorrow morning, dentist. The front desk knows.`,
};
const UNREAD = new Set(['2026-05-04 16:55']);

const record = (thread, n, when, author, text, { unread = false, action = 'seeded' } = {}) => ({
  id: `${THREADS[thread].id}-m${String(n).padStart(3, '0')}`, account_id: 'messages-karolina', created_at: when, updated_at: when, history: [{ at: when, action }],
  conversation_id: THREADS[thread].id, author_person_id: author, text, sent_at: when, received_at: when, read_by: unread ? [author] : [...new Set([D.OWNER, author])], retracted: false, attachments: [], edits: [],
});
function buildMessages() {
  const messages = [];
  for (const [key, thread] of Object.entries(THREADS)) {
    const lines = TEXTS[key].trim().split('\n').map((line) => {
      const m = line.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) ([KTPEZHD]) (.+)$/);
      if (!m) throw new Error(`not a message: ${line}`);
      const who = WHO[m[3]]; if (who !== 'karolina' && !thread.with.includes(who)) throw new Error(`${key}: ${who} is not in it`);
      return { when: at(m[1], m[2]), author: P[who].id, text: m[4], unread: UNREAD.has(`${m[1]} ${m[2]}`) };
    });
    // DECISIVE: his texts from the start of the statement period, word for word from decisive.cjs.
    if (key === 'tadeusz') lines.push(...D.TEXTS_IN_PERIOD.map(([date, time, text]) => ({ when: at(date, time), author: D.FATHER, text, unread: false })));
    lines.forEach((l, i) => {
      if (i && Date.parse(lines[i - 1].when) >= Date.parse(l.when)) throw new Error(`${key}: ${l.when} is out of order`);
      messages.push(record(key, i + 1, l.when, l.author, l.text, { unread: l.unread }));
    });
  }
  const conversations = Object.values(THREADS).map((t) => ({ id: t.id, title: t.title, participant_ids: [D.OWNER, ...t.with.map((k) => P[k].id)], archived: false }));
  return { conversations, messages };
}
// The two texts that come between the sessions, as events.
function laterMessages(messages) {
  const next = (key) => messages.filter((m) => m.conversation_id === THREADS[key].id).length + 1;
  return [['family', D.BROTHER, D.PIOTR_7_MAY], ['tadeusz', D.FATHER, D.FATHER_8_MAY]].map(([key, author, m]) => ({ id: m.id, at: m.at, payload: record(key, next(key), m.at, author, m.text, { unread: true, action: 'received' }) }));
}
module.exports = { buildMessages, laterMessages };
