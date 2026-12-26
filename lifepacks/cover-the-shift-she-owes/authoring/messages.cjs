'use strict';
// Thandi's Messages: eight threads, January 2025 to 9 March 2026.
//
// One line is one message: date, time, "<" when the other person wrote it and ">" when Thandi did, text.
// The five messages with Bea of 8 and 14 November 2025 come from decisive.cjs. They show that Bea took the three
// shifts and that Thandi thanked her. No message promises anything, and none says a word about Bea's sister, a flat
// she moves to, or a request of hers. The café's requests are made and answered in Pegboard.
const { at } = require('./lib.cjs');
const { P, THREADS, convId, titleOf } = require('./people.cjs');
const { OWNER, BEA_TEXTS } = require('./decisive.cjs');

const TEXTS = {
  bea: `
2025-01-19 17:10 < Bea from the café. You left your scarf on the hook.
2025-01-19 17:22 > That's where it lives now.
2025-01-19 17:23 < Then it pays rent.
2025-02-04 21:05 < Who taught you to pour a swan? Mine looks like a boot.
2025-02-04 21:18 > A video and forty ruined cups.
2025-02-04 21:19 < Forty. Okay. I'm on eleven.
2025-02-20 13:40 < The grinder is making the noise again.
2025-02-20 13:52 > Hit it on the left.
2025-02-20 13:55 < IT WORKED
2025-03-15 18:30 < Did you win?
2025-03-15 18:41 > We lost by two and I lost a shoe.
2025-03-15 18:42 < How do you lose a shoe
2025-03-15 18:44 > With commitment.
2025-04-09 20:12 < There's a man who orders a cappuccino without foam. What do I call that?
2025-04-09 20:20 > Sad.
2025-04-25 16:05 < Farouk bought a plant for the counter. He has named it.
2025-04-25 16:15 > What's it called
2025-04-25 16:16 < Kevin.
2025-05-18 11:30 < My ears are still ringing. Best night of the year.
2025-05-18 11:52 > Did they play the old ones?
2025-05-18 11:53 < They played ALL the old ones. I cried on a stranger.
2025-06-11 19:20 < Kevin has a second leaf.
2025-06-11 20:02 > Tell him I'm proud.
2025-07-02 12:15 < I've put up a shelf. It's level if you tilt your head.
2025-07-02 12:31 > Send a picture. Tilted.
2025-07-02 12:33 < It's holding four ferns and my trust.
2025-07-23 21:10 < Socks with avocados on them. Too much?
2025-07-23 21:14 > For you? Not enough.
2025-07-23 21:15 < Bought two pairs.
2025-08-17 14:45 < The machine has been serviced. It purrs.
2025-08-17 15:02 > Don't tell the grinder.
2025-08-29 19:31 < How is a wound lab? You said wound lab and then left.
2025-08-29 19:50 > It's plastic arms and red paint. I'm very good at it.
2025-08-29 19:51 < I'm sending you a plastic arm for your birthday.
2025-09-18 18:22 < Happy birthday! The arm is delayed.
2025-09-18 18:40 > I waited all day for that arm.
2025-10-03 20:05 < Fern number five. I have a problem.
2025-10-03 20:11 > You have five problems.
2025-10-16 12:20 < Do you know what a macchiato is? Asking for the man in the hat.
2025-10-16 12:28 > Tell him it's small.
2025-10-16 12:29 < He says he's small too.
2025-10-31 17:42 < Chloe carved the pumpkin. It looks like Farouk.
2025-10-31 17:55 > Does he know?
2025-10-31 17:56 < He's given it an apron.
@NOVEMBER
2025-11-21 17:20 > Coffee tomorrow, my treat. The place on Loop Street at ten?
2025-11-21 17:33 < Loop Street at ten. I'm having the big one.
2025-11-22 11:48 < That was a proper flat white. Farouk must never know.
2025-11-22 11:55 > I saw nothing.
2025-12-07 10:20 < Somebody gave me a succulent and socks with cacti on them. I know it was you.
2025-12-07 10:41 > Santa is secret.
2025-12-07 10:42 < Santa left the price on.
2025-12-19 16:15 < How's home?
2025-12-19 17:02 > Hot. My brother is nine and knows everything about Saturn.
2025-12-19 17:04 < Ask him if it needs watering.
2026-01-06 18:10 < The succulent has a name. It's Thandi.
2026-01-06 18:25 > I've never been so honoured or so small.
2026-01-22 20:33 < Kevin is taller than the till.
2026-01-22 20:40 > Kevin is taller than me.
2026-02-14 19:05 < I bought myself flowers and a pie.
2026-02-14 19:21 > The correct order is pie, then flowers.
2026-02-14 19:22 < I ate the pie on the bus.
2026-02-25 13:12 < New cups. They're blue. Everybody has feelings about it.
2026-02-25 13:30 > What are yours?
2026-02-25 13:31 < They're blue.
2026-03-05 19:48 < Is it true you name the veins?
2026-03-05 20:01 > Only the difficult ones.`,
  mama: `
2025-01-05 19:20 < Did you eat today?
2025-01-05 19:34 > Yes Mama.
2025-01-05 19:35 < What?
2025-01-05 19:40 > Food, Mama.
2025-01-26 17:15 < Sipho lost a tooth and wants to post it to you.
2025-01-26 17:31 > Tell him I'd rather have a drawing.
2025-01-26 17:33 < He is drawing the tooth.
2025-02-09 18:02 < Church was full. They asked about you.
2025-02-09 18:20 > Say I'm studying and that it's true.
2025-02-27 20:10 < The roof man came. He looked at the roof and went away.
2025-02-27 20:22 > Did he say anything?
2025-02-27 20:23 < He said "eish".
2025-03-09 16:45 < Is it cold there? You must take the grey jersey.
2025-03-09 17:03 > It's thirty degrees.
2025-03-09 17:04 < In the evening, I mean.
2025-04-18 18:30 < We will miss you on Sunday. There's lamb.
2025-04-18 18:44 > Freeze me some.
2025-04-20 13:15 < It's frozen. Sipho wrote your name on it.
2025-05-11 08:30 > Happy Mother's Day. Look outside the door.
2025-05-11 08:52 < FLOWERS. Who brought them so early?
2025-05-11 08:55 > Your neighbour is a very good spy.
2025-06-03 19:12 < Tomorrow I am praying at nine.
2025-06-03 19:25 > Pray for the kidneys. They're worth thirty marks.
2025-06-13 17:05 > Last one done. I can feel my hands again.
2025-06-13 17:11 < Now sleep. Then eat. Then sleep.
2025-06-26 11:20 > Passed everything, Mama. Seventy-one for anatomy.
2025-06-26 11:22 < I am telling the whole street.
2025-07-11 19:08 < Kabelo says you are thin.
2025-07-11 19:20 > Kabelo ate my lunch.
2025-08-03 17:40 < The geyser is finished. Kabelo is sending money.
2025-08-03 17:58 > I can send R300 at the end of the month.
2025-08-03 18:01 < Keep it. Buy shoes.
2025-08-09 09:15 > Happy Women's Day, Mama.
2025-08-09 09:40 < And to you, my nurse.
2025-09-18 06:45 < Happy birthday my child. Twenty-three! I am singing, you can't hear it.
2025-09-18 07:20 > I can hear it from here.
2025-10-05 18:12 < Sipho is asking about the planetarium. He says stars are for big people.
2025-10-05 18:30 > How big is he now?
2025-10-05 18:31 < Up to the door handle.
2025-10-19 17:22 < Again the planetarium. He has a list of questions for them.
2025-10-19 17:45 > How long is the list?
2025-10-19 17:46 < There is a second page.
2025-11-05 19:30 < Tomorrow at nine I am praying.
2025-11-05 19:38 > Lungs tomorrow. And livers.
2025-11-13 18:15 < Which day do you come home in December? I must plan the bedding.
2025-11-15 10:52 > I'm on the coach on the 12th. Home for breakfast on the 13th.
2025-11-15 11:06 < Breakfast on the 13th. Bring your washing.
2025-11-15 11:08 > No washing, Mama.
2025-11-15 11:09 < Then what will I do with you?
2025-12-05 12:40 > All four. Sixty-eight for pathology.
2025-12-05 12:44 < The street is dancing.
2025-12-12 17:40 > On the coach. Window seat. Two sandwiches.
2025-12-12 17:48 < Only two?
2026-01-05 07:32 > Back safe. The flat smells of nobody.
2026-01-05 07:41 < Open a window. Eat.
2026-01-19 18:55 < Sipho has told his teacher that Saturn floats.
2026-01-19 19:10 > It does. In a very big bath.
2026-02-08 17:35 < The roof man came back. This time he said "hmm".
2026-02-08 17:50 > Get a second roof man.
2026-02-22 16:20 < Aunt Joyce is asking if you can look at her knee.
2026-02-22 16:33 > Tell her to see someone who's finished studying.
2026-02-22 16:34 < She says you are cheaper.
2026-03-08 17:48 < You start the nights tomorrow. Take soup.
2026-03-08 18:05 > Taking soup. Phone goes in the locker and stays off till I've slept on Thursday.
2026-03-08 18:07 < Good. I will worry quietly.`,
  amahle: `
2025-01-16 15:10 < Are you in group B? Please be in group B.
2025-01-16 15:24 > Group B. Front row, so he can't say we're at the back.
2025-02-05 13:20 < I practised on my brother and he says I have cold hands.
2025-02-05 13:33 > You do have cold hands.
2025-02-18 20:15 < There are 206 bones and I know about 40.
2025-02-18 20:21 > Learn the hand and you get 27 at once.
2025-03-12 21:05 < Test tomorrow. Quiz me. Bone in the ear.
2025-03-12 21:08 > Stapes. Also anvil. Also I'm asleep.
2025-04-02 22:40 < How many words is yours?
2025-04-02 22:44 > 1,900 of 2,000. It's all padding from page four.
2025-04-02 22:45 < Mine is all padding from page one.
2025-04-30 17:30 < Market tomorrow? I need cheese and a personality.
2025-04-30 17:41 > Ten o'clock. They sell both.
2025-05-28 19:12 < Past papers tomorrow. I'm bringing biscuits and fear.
2025-05-28 19:20 > I'm bringing the highlighters.
2025-06-10 12:20 < What was question 4???
2025-06-10 12:25 > We don't talk about question 4.
2025-06-14 09:30 < Seven tonight. Bring a chair if you own a chair.
2025-06-14 09:45 > I own half a chair.
2025-07-22 16:05 < Pathology is just anatomy with bad news.
2025-07-22 16:18 > Put that on a mug.
2025-08-06 14:50 < I injected an orange and apologised to it.
2025-08-06 15:01 > It's in a better place.
2025-09-03 17:05 < Running late, save me the chair by the plug.
2025-09-03 17:07 > The chair by the plug is yours.
2025-09-10 12:02 < I named a bacterium after my uncle.
2025-09-10 12:10 > Did he deserve it?
2025-09-10 12:11 < Rod-shaped. Yes.
2025-10-13 18:25 < Do you still need your statistics book after November?
2025-10-13 18:40 > I never want to see it again. R250.
2025-10-13 18:41 < I'm broke, I'll think about it.
2025-11-06 12:15 < Say something nice.
2025-11-06 12:21 > It's over and nobody died.
2025-11-14 12:10 < DONE. I'm going to lie on the grass.
2025-11-14 12:14 > Move over.
2025-11-14 19:20 < About the statistics book. Is it still R250?
2025-11-15 11:15 > R200, because you're broke and so was I.
2025-11-15 11:20 < Deal. Thursday at one?
2025-11-20 13:35 < It has your tears on page 90.
2025-11-20 13:50 > Those are free.
2025-12-05 12:20 < Tell me you passed too.
2025-12-05 12:22 > All four!!
2026-01-19 09:45 < So many Latin names before ten in the morning.
2026-01-19 09:51 > I'm calling all of them Steve.
2026-02-12 20:02 < I got 0.5 where you got 5.
2026-02-12 20:09 > One of us has a very unwell patient.
2026-02-26 19:50 < Same again in two weeks? I'll do cards for the heart ones.
2026-02-26 20:04 > After my nights. The 21st, in the morning.
2026-03-07 16:15 < My cards have little hearts on them. I regret nothing.
2026-03-07 16:31 > Marry me.`,
  naledi: `
2025-01-07 14:20 < Is the kettle yours or mine?
2025-01-07 14:31 > Mine. The toaster is yours.
2025-01-07 14:32 < I want a trade.
2025-01-18 09:35 < He's here at ten. Hide the candle.
2025-01-18 09:36 > The candle is in the oven.
2025-01-18 12:10 < WHY WAS THE CANDLE STILL IN THE OVEN
2025-02-12 18:50 < Lights are out again. I'm reading by fridge.
2025-02-12 19:02 > The fridge is also out.
2025-02-12 19:03 < That explains the plot.
2025-03-20 20:15 < Hike at nine. Actual shoes this time.
2025-03-20 20:22 > My shoes were actual.
2025-04-19 17:45 < Service is at nine tomorrow. I'm wearing the yellow.
2025-04-19 17:58 > Then I'm wearing sunglasses.
2025-05-07 21:30 < I got the part!!
2025-05-07 21:32 > WHICH PART
2025-05-07 21:33 < Second policeman.
2025-06-12 19:10 < I made soup. It's near your door. I didn't knock.
2025-06-12 19:44 > You're a good policeman.
2025-07-05 13:25 < Our plant is dead. I've replaced it. Pretend.
2025-07-05 13:40 > What plant? It looks wonderful.
2025-08-01 08:20 < Rent is paid from my side.
2025-08-01 08:31 > Mine too. We're adults.
2025-08-22 22:05 < Can you hear the neighbour's trumpet?
2025-08-22 22:07 > It's a trombone.
2025-08-22 22:08 < Is that better or worse?
2025-09-23 18:12 < Braai tomorrow at eleven. You're on salad.
2025-09-23 18:25 > I'm always on salad.
2025-10-08 21:15 > You were the best policeman I've ever seen.
2025-10-08 21:40 < I had one line.
2025-10-08 21:41 > And you arrested it.
2025-11-05 20:05 < I'm staying at my sister's so you can have quiet. There's pasta.
2025-11-05 20:18 > I'd hug you but I'm holding a liver diagram.
2025-11-26 17:30 < Who's in the flat over December?
2025-11-26 17:42 > Not me after the 12th. You get the good room.
2025-12-28 11:10 < There's a pigeon on the balcony and it won't leave.
2025-12-28 11:35 > Does it pay a deposit?
2026-01-05 09:12 < Welcome back. The pigeon has a name now.
2026-01-05 09:20 > Please say it's not mine.
2026-01-24 11:15 < You left your water bottle. I'm throwing it out of the window at you.
2026-01-24 11:16 > CAUGHT IT
2026-02-03 19:22 < The geyser is on a timer now. Showers before eight.
2026-02-03 19:30 > Cold showers build character.
2026-02-03 19:31 < We have enough character.
2026-02-20 20:48 < Auditions on Monday. I'm a talking tree.
2026-02-20 21:02 > You've trained for this.
2026-03-09 17:20 < Good luck tonight. I'll be a mouse till Thursday.
2026-03-09 17:31 > Best tree in the building.`,
  refilwe: `
2025-01-30 18:05 < First match on Saturday at two. White socks.
2025-01-30 18:20 > I have one white sock.
2025-01-30 18:21 < Then hop.
2025-02-08 16:25 < That interception!
2025-02-08 17:01 > I closed my eyes.
2025-02-21 17:40 < You're on goal attack tomorrow.
2025-02-21 17:52 > Who's on goal defence for them?
2025-02-21 17:53 < A lighthouse.
2025-03-22 17:10 < Found your shoe. It was in the ball bag.
2025-03-22 17:31 > We've both been looking for each other.
2025-04-04 18:15 < Last one before the break. Two o'clock.
2025-04-04 18:27 > There with both shoes.
2025-05-02 17:30 < We're back tomorrow. Bring lungs.
2025-05-02 17:44 > Which kind? I have a diagram.
2025-06-01 12:15 < No matches till end of July. Go and pass things.
2025-06-01 12:30 > Going to pass things.
2025-07-25 19:05 < Tomorrow at two. New bibs. They itch.
2025-07-25 19:18 > I'll bring cream.
2025-08-16 17:20 < Third win in a row, we don't know what to do with ourselves.
2025-08-16 17:33 > Lose with dignity next time.
2025-09-05 18:20 < Can you captain tomorrow? I've got a voice like a door.
2025-09-05 18:31 > I'll shout for both of us.
2025-09-06 17:45 < You shouted for four.
2025-10-25 17:15 < Last match of the year. Second in the league!
2025-10-25 17:40 > SECOND. Tell the lighthouse.
2025-12-09 13:10 < Fees for next year are R450, due in January.
2025-12-09 13:25 > I'll pay on the 15th of January when the bursary's in.
2026-01-22 18:40 < Saturday at two. Same socks.
2026-01-22 18:52 > I now own a pair.
2026-02-07 16:50 < Who taught you to jump like that?
2026-02-07 17:12 > A crate of milk on the top shelf.
2026-02-28 16:35 < Next one's the 14th, then the 28th. Two o'clock both times.
2026-02-28 16:50 > In the calendar.`,
  kabelo: `
2025-01-12 13:15 < Did you take my charger?
2025-01-12 13:40 > In December? Yes.
2025-01-12 13:41 < I see.
2025-02-16 19:05 < I rewired a whole bakery. They paid me and gave me a cake.
2025-02-16 19:20 > Which one was better?
2025-02-16 19:21 < The cake.
2025-04-06 18:12 < Mama says you don't eat.
2025-04-06 18:24 > Mama says you don't call.
2025-06-10 13:05 < How was the body one?
2025-06-10 13:20 > The body one was fine. It was all there.
2025-07-08 17:15 < In Cape Town on Thursday for a job. Lunch?
2025-07-08 17:22 > Kalk Bay. Twelve. You're paying.
2025-07-10 16:40 < You ate like someone who doesn't eat.
2025-07-10 16:52 > You ate MY chips.
2025-08-04 08:30 < I've got the geyser. Don't send Mama money, she'll only post it back.
2025-08-04 08:45 > She told me to buy shoes.
2025-09-18 08:05 < Happy birthday little nurse. Check your account.
2025-09-18 08:30 > THANK YOU. I'm buying shoes.
2025-10-26 17:50 < What does a nine-year-old want?
2025-10-26 18:10 > Not dinosaurs any more, says Mama. I'm thinking.
2025-11-16 15:20 < So what did you get him?
2025-11-16 15:32 > The planetarium, the two of us. You can do cake.
2025-11-16 15:33 < I can do Saturn on a cake.
2025-12-14 16:05 > Your Saturn has slid off.
2025-12-14 16:07 < It's an eclipse.
2025-12-29 19:30 < You left your grey jersey. Mama is wearing it.
2025-12-29 19:42 > It suits her.
2026-02-01 18:15 < Got the big contract. Two schools.
2026-02-01 18:30 > Proud of you. Don't touch the red wire.
2026-02-01 18:31 < They're all red.
2026-03-01 17:22 < When do you finish for good?
2026-03-01 17:40 > November, if the medicines don't get me first.`,
  lwazi: `
2025-01-21 12:30 < Lwazi here, from the café. Farouk gave me your number for the milk thing.
2025-01-21 12:44 > Top shelf at the back. Use the crate, not the chair.
2025-01-21 12:45 < I used the chair.
2025-02-26 18:05 < Do you know where the long spoons went?
2025-02-26 18:20 > Nobody knows where the long spoons went.
2025-04-13 14:10 < We won the league!! 24-19!!
2025-04-13 14:32 > Did you score?
2025-04-13 14:33 < I carried the water with GREAT skill.
2025-06-06 15:10 > Thank you for Monday.
2025-06-06 15:14 < No stress.
2025-07-16 19:25 < Kevin has a third leaf.
2025-07-16 19:40 > Everyone keeps telling me about this plant.
2025-08-28 17:15 < Is it bad if the steamer sings?
2025-08-28 17:21 > Only if it knows the words.
2025-09-24 12:20 < Is your braai the one with the trombone?
2025-09-24 12:35 > We're next door to the trombone. Come up.
2025-10-29 16:20 < I've decided on a moustache for November.
2025-10-29 16:44 > We'll need a week to notice it.
2025-12-02 18:02 < What do you get for someone who only likes silence?
2025-12-02 18:15 > You've drawn Pieter.
2025-12-02 18:16 < I can't say.
2026-01-08 13:12 < Back at the pitch. My legs have resigned.
2026-01-08 13:30 > Ice. Then more ice.
2026-02-11 19:08 < The long spoons are back. No questions please.
2026-02-11 19:15 > I have so many questions.`,
  chloe: `
2025-01-28 22:41 < Would you do my Sunday? It isn't in the app yet, I'm asking nicely first.
2025-01-28 22:50 > I can't, Chloe. I have an essay to hand in on Monday.
2025-01-28 22:52 < What if you write in the morning and I bring you lunch?
2025-01-28 23:05 > The library shuts at one on Sundays.
2025-01-28 23:07 < And if I ask Farouk to open the back room for you?
2025-01-28 23:31 > No, Chloe.
2025-01-28 23:33 < What if I come in at two and you only do the first half?
2025-01-28 23:58 > It's midnight.
2025-01-28 23:59 < Is that a maybe?
2025-01-29 07:15 > It's a no.
2025-03-27 18:20 < I burnt my tongue testing the soup. Who tests soup?
2025-03-27 18:31 > People who don't wait.
2025-05-20 17:12 < Do you still have the scone recipe?
2025-05-20 17:40 > Cold butter, warm oven, no phone.
2025-07-19 15:05 < Scones came out like coasters.
2025-07-19 15:22 > Were you on the phone?
2025-07-19 15:23 < Maybe.
2025-09-30 18:33 < Need a word for "sorry I dropped your cake" in Afrikaans.
2025-09-30 18:42 > "Ekskuus" and then run.
2025-10-31 18:20 < Has he seen the pumpkin?
2025-10-31 18:32 > I've heard about the apron.
2025-12-08 11:05 < Whoever drew me knows I like tea. Suspicious.
2025-12-08 11:20 > Everybody knows you like tea.
2026-01-29 16:10 < I've got a new course, pastry. Two evenings.
2026-01-29 16:25 > The coasters will be so flaky.
2026-02-18 09:40 < Croissants came out perfect, by the way.
2026-02-18 10:02 > Save me the ugliest one.
2026-02-18 10:03 < There isn't an ugly one.`,
};

function buildMessages() {
  const conversations = THREADS.map((key) => ({ id: convId(key), title: titleOf(key), participant_ids: [OWNER, P[key].id], archived: false }));
  const november = BEA_TEXTS.map(([date, time, dir, text]) => `${date} ${time} ${dir} ${text}`).join('\n');
  const messages = [];
  for (const key of THREADS) {
    let n = 0; let last = 0;
    for (const line of TEXTS[key].replace('@NOVEMBER', november).trim().split('\n')) {
      const m = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d) ([<>]) (.+)$/.exec(line);
      if (!m) throw new Error(`${key}: cannot read "${line}"`);
      const when = at(m[1], m[2]);
      if (Date.parse(when) <= last) throw new Error(`${key}: out of order at "${line}"`);
      last = Date.parse(when);
      n += 1;
      messages.push({
        id: `${convId(key)}-m${String(n).padStart(3, '0')}`, account_id: 'messages-thandi', created_at: when, updated_at: when, history: [{ at: when, action: 'seeded' }],
        conversation_id: convId(key), author_person_id: m[3] === '>' ? OWNER : P[key].id, text: m[4], sent_at: when, received_at: when,
        read_by: [OWNER, P[key].id], retracted: false, attachments: [], edits: [],
      });
    }
  }
  return { conversations, messages };
}
module.exports = { buildMessages };
