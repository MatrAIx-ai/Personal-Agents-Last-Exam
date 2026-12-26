'use strict';
// Renata's Messages: seven people and the family thread, January 2025 to 7 June 2026.
//
// One line is one message: date, time, who, text. ">" is Renata's account, "<" the other person, and in the family
// thread the name of the one who wrote. {name} stands for the details of that card, as they were sent.
// Caio's thread holds nothing about the closed card, about money he owes, about fees or about payments in parts.
const { at, seeded, hexId } = require('./lib.cjs');
const { OWNER, P, THREADS, convId } = require('./people.cjs');
const { SENT_AT } = require('./card-account.cjs');

const TEXTS = {
  caio: `
2025-01-04 21:10 < Is it a crime to eat cereal for dinner
2025-01-04 21:22 > Only the second bowl.
2025-01-18 12:05 < Heater in the Worcester place died again. Sleeping in the hat you knitted
2025-01-18 12:31 > I bought that hat, Caio.
2025-01-18 12:32 < It has your spirit
2025-02-02 17:40 < Are you watching? They are terrible
2025-02-02 17:44 > I'm watching the snacks.
2025-02-23 19:15 < Lease here ends mid March. Mom says I can have the basement for a while
2025-02-23 19:30 > Good. The basement has a real heater.
2025-03-09 13:20 < Do you still have those moving blankets
2025-03-09 14:02 > Four of them. Hall closet.
2025-03-13 20:45 < Leaving Worcester tomorrow after work, two trips, maybe three
2025-03-13 20:58 > The hall closet will be empty by tomorrow night for your overflow.
2025-03-14 ${SENT_AT.gas} > Hi Caio, Renata's assistant here. A card for the gas: {gas}. Drive safe.
2025-03-14 12:40 < Tell her she's the best
2025-03-16 18:05 < Last box is in. Mom made soup for nine people
2025-03-16 18:20 > There are three of you.
2025-04-06 11:12 < Got the job at the bike shop!! Start on Tuesday
2025-04-06 11:13 > CAIO. Yes.
2025-04-20 09:30 < Do I bring anything to lunch
2025-04-20 09:41 > Yourself, on time.
2025-05-03 10:20 < Can I borrow your drill for shelves in the basement
2025-05-03 10:48 > Come by at noon. The bits are in the red box.
2025-06-05 19:20 < What time on Saturday and who's coming
2025-06-05 19:44 > Six thirty. Mom, Priya, Dev, Joel and you.
2025-06-08 11:02 < That rice. I could live in that rice
2025-06-26 21:15 < Cape is a yes. Saturday boat on the 5th, back on Monday
2025-06-26 21:30 > Bring a sweatshirt. You never bring a sweatshirt.
2025-07-05 08:12 < On the boat. Forgot the sweatshirt
2025-07-07 20:40 < Best weekend. My nose is peeling
2025-07-21 18:33 > Your drill visit is over. It's back on its hook.
2025-07-21 18:50 < It had a good time here
2025-08-07 17:12 < Match on Sunday, half past ten, the high school. We need someone to be loud
2025-08-07 17:35 > I can be loud.
2025-08-10 13:05 < 3 to 2!!! You were so loud
2025-08-24 16:20 < Dog came into the shop today and stole a glove
2025-08-24 16:41 > Hire the dog.
2025-08-30 14:10 < Look at this brass bell. For my bike. Dignified
2025-08-30 14:25 > It's a very serious bell.
2025-09-18 08:55 < Can you look at my knee sometime. It clicks
2025-09-18 12:10 > Tonight at six. Don't squat before then.
2025-09-19 07:40 < Knee is better. You're good at this, has anyone told you
2025-09-26 07:05 > Happy birthday, old man. 27.
2025-09-26 07:30 < The CARD. Mom saw it. Mom read it out loud
2025-09-26 07:31 > It was worth it.
2025-10-12 15:10 < Is it normal to like raking
2025-10-12 15:32 > It means you're 27.
2025-11-08 12:20 < I'll do drinks for Thanksgiving. Can I bring Theo from the shop
2025-11-09 18:27 > Hi Caio, Renata's assistant here. She says yes to Theo, if he does dishes.
2025-11-28 10:15 < Theo says your mother is a legend
2025-11-28 10:40 > OUR mother. And yes.
2025-12-14 19:02 < What does Mom want for Christmas
2025-12-14 19:20 > The heated blanket. The blue one. I sent you the picture in October.
2025-12-14 19:21 < There was a picture?
2025-12-26 11:45 < The socks have tiny bikes on them
2025-12-26 12:10 > I know. I chose them.
2026-01-10 09:20 < Snow day, shop is closed, I'm on Mom's couch with a cat that isn't ours
2026-01-10 09:41 > Whose cat is it?
2026-01-10 09:42 < Nobody will say
2026-01-23 20:30 < Can I borrow your snow boots on Sunday
2026-01-24 09:30 > You're a ten and a half. I'm an eight.
2026-01-24 09:34 < So that's a maybe
2026-02-08 18:15 < Mom is teaching me the fish stew. I'm not allowed to touch the pot yet
2026-02-27 21:50 < Thank you for dinner. I'm so full I took the stairs sideways
2026-02-27 22:05 > Come on Sunday, there's more.
2026-03-15 14:25 < Tuned Joel's bike. He tipped me a pie
2026-03-15 14:40 > He tipped you my pie. I made that pie.
2026-04-04 19:10 < Bus gets in at 12:40 tomorrow. Lift home after?
2026-04-04 19:25 > If you help with the dishes.
2026-04-25 13:30 < Rooms I like: Grant Street, Hollis Court, Concord Street
2026-04-25 13:31 < Concord Street has the light. Look at the light
2026-04-25 13:50 > That is good light.
2026-05-09 10:05 < Second visit at Concord Street today. Wear the shirt with the collar?
2026-05-09 10:12 > The shirt with the collar.
2026-05-17 15:20 < Got the room!! Concord Street, the one with the light
2026-05-17 15:22 > YES. When?
2026-05-17 15:30 < Saturday June 13. I only need a van for a morning
2026-05-17 15:41 > I'm bringing coffee. I'm not carrying the couch.
2026-05-28 20:15 < Green door, second floor, window over the bakery. It smells like bread at five in the morning
2026-05-28 20:31 > You'll never leave.
2026-05-30 18:20 < Mom has packed me a pot. She cried on the pot
2026-05-30 18:44 > Let her. It's the good pot.
2026-06-07 19:12 < They want the deposit by Thursday. 450. I get paid on the 19th
2026-06-07 19:14 > I've got it.
2026-06-07 19:15 < You sure?
2026-06-07 19:16 > Caio. I've got it.`,
  lucia: `
2025-01-12 10:05 < I made the lemon cake. It is leaning.
2025-01-12 10:30 > Lean the plate the other way.
2025-02-16 17:20 < How is the bed?
2025-02-16 17:45 > Like lying on a cloud that pays rent.
2025-03-17 08:10 < He is home. He ate and he slept. I am happy.
2025-03-17 08:32 > I can tell. You used full stops.
2025-04-07 19:20 < I cannot read the menu anymore. The letters are ants.
2025-04-07 19:35 > We'll get you new glasses this week.
2025-04-08 ${SENT_AT.glasses} > Hi Lucia, Renata's assistant here. A card for your glasses: {glasses}. It's for Larkmere Optical.
2025-04-08 19:05 < So polite. Thank you, dear.
2025-04-12 12:10 < Ordered. Green frames. The girl says they are brave.
2025-04-22 17:30 < Picked them up. You have a wrinkle I did not know about.
2025-04-22 17:44 > Give them back.
2025-05-11 09:15 > Happy Mother's Day. I'm bringing lunch and I'm doing the dishes.
2025-05-11 09:20 < I will allow it.
2025-07-13 16:05 < The neighbor's basil is better than mine. I do not want to talk about it.
2025-07-13 16:22 > It's the wall. Hers gets the sun back from the wall.
2025-09-07 12:40 < Did you eat today?
2025-09-07 13:10 > Yes, Mom.
2025-09-07 13:11 < What?
2025-11-23 18:30 < The turkey is eighteen pounds. It has its own chair in the fridge.
2025-11-23 18:52 > Take out the shelf, not the turkey.
2026-01-11 10:20 < Whose cat is this?
2026-02-22 11:30 < Father Anselm asked for you.
2026-02-22 11:50 > Tell him my knees are fine and thank you.
2026-04-05 20:10 < Thank you for today. The lamb was dry and nobody said so.
2026-04-05 20:25 > It was a little dry.
2026-04-05 20:26 < There she is.
2026-05-10 09:02 > Happy Mother's Day. Lunch at one, I'm picking you up.
2026-05-24 17:15 < I am giving him the pot.
2026-05-24 17:40 > The good pot? He's going to be so happy.`,
  family: `
2025-02-08 18:10 lucia Sunday lunch at one. Who is late?
2025-02-08 18:12 caio Me probably
2025-02-08 18:20 > I'm bringing bread.
2025-04-19 10:15 lucia Easter tomorrow, one o'clock.
2025-04-19 10:40 > Bread again?
2025-04-19 10:41 lucia Bread again.
2025-07-01 19:30 caio Who has the big cooler
2025-07-01 19:44 > I do. It has a dent from the last time you had it.
2025-08-10 19:20 lucia I heard you from the parking lot, Renata.
2025-08-10 19:31 caio THREE TO TWO
2025-10-31 18:05 lucia Eleven children so far and one adult in a duck suit.
2025-10-31 18:20 > Give the duck two.
2025-11-26 20:10 > Two o'clock tomorrow. Mom the turkey, me the rest, drinks are Caio.
2025-11-26 20:14 caio Theo asks if he should wear a tie
2025-11-26 20:16 lucia I like Theo.
2025-12-24 16:10 lucia The fish is in. Come at six.
2025-12-31 23:58 caio HAPPY NEW YEAR I'm two minutes early
2026-03-22 12:15 lucia Lunch next Sunday or the one after?
2026-03-22 12:40 > The one after is Easter.
2026-03-22 12:41 lucia Then both.
2026-05-17 16:05 caio I GOT THE ROOM
2026-05-17 16:06 lucia I am crying in the pharmacy
2026-05-17 16:20 > Buy something, Mom, you're scaring them.
2026-06-06 11:30 lucia I ironed his curtains. He does not have curtains yet. I bought curtains.
2026-06-06 11:52 > Of course you did.`,
  priya: `
2025-01-16 19:20 < New year, same knees. Run on Saturday?
2025-01-16 19:35 > Saturday, nine thirty, slowly.
2025-02-14 12:15 < Dev made reservations. For the wrong Friday.
2025-02-14 12:40 > At least it's a Friday.
2025-03-29 09:10 < Rain. I'm not running. I'm not even looking outside.
2025-03-29 09:15 > Thank you for saying it first.
2025-05-21 20:20 < Friday at ours, seven. Dev is doing the lentils.
2025-05-21 20:36 > I'll bring the good yogurt.
2025-05-24 08:50 < You left your scarf. It's living here now.
2025-06-22 15:10 < I have news and it isn't for text.
2025-06-22 15:12 > I'm calling you right now.
2025-07-30 18:25 < Can I eat soft cheese. You're medical.
2025-07-30 18:40 > I'm knees. Ask your doctor. (No.)
2025-09-14 11:20 < Nineteen weeks. I cried at an ad for paint.
2025-09-14 11:32 > It was probably a good ad.
2025-10-19 10:05 < How was Boston?
2025-10-19 10:30 > Two days of shoulders and one very small hotel room.
2025-11-15 17:45 < Dev has read a book about strollers. An entire book.
2025-11-15 18:02 > Let him have this.
2025-12-07 13:30 < A STROLLER. You people.
2025-12-07 13:44 > Six of us. Dev did the ordering, so check the color.
2026-01-08 21:40 < It folds! It folded on Dev!
2026-02-06 07:15 < She's here. Asha. Seven pounds, very loud.
2026-02-06 07:18 > I'm crying in my kitchen. Hello, Asha.
2026-03-08 14:20 < Asha slept four hours in a row and I checked on her eleven times.
2026-03-08 14:45 > That's how it works.
2026-04-19 10:50 < First walk without anyone crying, me included.
2026-05-23 16:30 < Run in June? Slowly. Very slowly.
2026-05-23 16:44 > The slowest.`,
  dev: `
2025-02-13 21:05 < What does Priya like more, tulips or the other ones?
2025-02-13 21:20 > The other ones. Ranunculus.
2025-05-22 18:10 < Lentils: how much cumin is too much?
2025-05-22 18:25 > When Joel starts to cough.
2025-08-16 09:30 < The crib has 41 screws. I have 40.
2025-08-16 09:52 > Look in your shoe.
2025-08-16 09:58 < ...it was in my shoe
2025-11-30 19:15 < Six of us for the stroller then. You, me, Joel, Noor, my brother, his wife?
2025-11-30 19:40 > That's the six. I'll cover it and collect.
2025-12-05 ${SENT_AT.stroller} > Hi Dev, Renata's assistant here. A card for the stroller: {stroller}. It's for Pram & Thistle.
2025-12-05 21:02 < Got it, ordering in the morning.
2025-12-06 10:31 < Ordered! The grey one. It has cup holders. For whom?
2025-12-06 10:50 > For you, Dev.
2026-01-03 15:20 < Stroller has arrived and it's perfect, nothing goes back
2026-02-05 23:40 < We're at the hospital, everything is fine, I forgot my shoes
2026-02-05 23:44 > Go in socks. Tell her I love her.
2026-04-11 12:30 < Is it normal that she only sleeps on my left side
2026-04-11 12:55 > She has taste.`,
  denise: `
2025-01-27 07:20 < Two cancellations this morning, you can come at nine.
2025-01-27 07:31 > You're a saint.
2025-03-20 16:45 < The ultrasound unit is back and it is still making the noise.
2025-03-20 17:10 > Then it's not the unit. It's the outlet.
2025-05-20 17:25 > Vacation form is signed and on your desk.
2025-05-20 17:31 < You are the first. As every year.
2025-06-30 12:15 < Can you swap your Tuesday late for my Thursday late?
2025-06-30 12:22 > Yes, done.
2025-08-01 16:50 < Go away now. Don't look at your mail for two weeks.
2025-08-01 16:55 > Going.
2025-10-07 07:45 < New patient at ten, shoulder, very cross.
2025-10-07 07:50 > I like the cross ones. They do their exercises.
2025-12-16 15:05 < Clinic lunch is on the 18th, twelve sharp. Bring the lemon thing.
2025-12-16 15:20 > My mother's lemon thing. It leans.
2026-01-26 06:40 < We open at eleven because of the snow.
2026-01-26 06:52 > Bless the snow.
2026-03-10 17:15 < You've been standing on those shoes since the flood.
2026-03-10 17:30 > I'm buying new ones this week.
2026-04-28 12:10 < Student starts on Monday. She's nervous and she's good.
2026-04-28 12:25 > I'll take her for the first week.
2026-06-03 16:40 < Vacation forms are out again. No hurry, but you know me.
2026-06-03 16:58 > First on your desk. As every year.`,
  joel: `
2025-01-25 08:15 < Sorry about the noise last night. I dropped a bookcase.
2025-01-25 08:40 > I assumed it was a cow.
2025-04-26 10:20 < Is the balcony door sticking for you too?
2025-04-26 10:44 > Lift and push. It wants to be asked nicely.
2025-06-08 10:30 < Great dinner. Your brother eats like a wood chipper.
2025-06-08 10:52 > He's had years of practice.
2025-07-26 18:05 < Watering your balcony from next Saturday, right? Every second day?
2025-07-26 18:20 > Every day if it's over 85. Thank you, Joel.
2025-08-09 09:10 < Everything alive. One basil had doubts.
2025-10-25 17:30 < Condo meeting is about the bike room again.
2025-10-25 17:48 > I'll bring a pillow.
2025-12-20 20:15 < Your parcel is with me. It rattles.
2025-12-20 20:31 > That's a puzzle. Probably.
2026-02-14 19:40 < Do you have cream of tartar, and what is it?
2026-02-14 19:52 > Yes, and nobody knows.
2026-03-14 11:05 < Would your brother look at my bike? Gears slip.
2026-03-14 11:20 > He'd love to. Pay him in food.
2026-05-29 18:15 < Hot weekend coming. Your pots are getting leggy.
2026-05-29 18:33 > So are we all.`,
  noor: `
2025-02-11 12:40 < Do you have the band exercises as a handout?
2025-02-11 12:55 > Second drawer, blue folder.
2025-04-03 17:35 < Mr. Abbott walked to the mailbox and back. He told me twice.
2025-04-03 17:50 > The mailbox! Tell him I said the end of the street next.
2025-07-10 13:05 < What did you tell the ankle at two? She's doing cartwheels.
2025-07-10 13:20 > I said walk.
2025-09-30 18:10 < Is the Boston course worth it? I might go next year.
2025-09-30 18:35 > Ask me on the 20th.
2025-10-20 12:15 > Boston: yes for the shoulder day, no for the breakfast.
2025-12-02 19:20 < I'm in for the stroller. Tell Dev no cup holders.
2025-12-02 19:33 > He's going to want cup holders.
2026-02-18 12:30 < Swap you a knee for two hips on Thursday.
2026-02-18 12:36 > Done. No returns.
2026-05-06 17:20 < The student asked me why we're so happy. I didn't know what to say.
2026-05-06 17:41 > Tell her it's the snacks.`,
};

const four = (number) => number.replace(/(\d{4})(?=\d)/g, '$1 ');
function buildMessages(account) {
  const details = (nickname) => { const c = account.cards.find((x) => x.nickname === nickname); return `${four(c.number)}, expires ${c.expiry.slice(5)}/${c.expiry.slice(0, 4)}, code ${c.security_code}`; };
  const fill = { gas: 'Caio: gas', glasses: "Mom's glasses", stroller: "Priya's stroller" };
  const conversations = Object.entries(THREADS).map(([key, [title, who]]) => ({ id: convId(key), title, participant_ids: [OWNER, ...who.map((k) => P[k].id)], archived: false }));
  const messages = [];
  for (const [key, block] of Object.entries(TEXTS)) block.trim().split('\n').forEach((line, i) => {
    const m = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d) (\S+) (.+)$/.exec(line);
    if (!m) throw new Error(`${key}: ${line}`);
    const [, date, time, who, raw] = m;
    const when = at(date, time);
    const author = who === '>' ? OWNER : who === '<' ? P[key].id : P[who].id;
    const text = raw.replace(/\{(\w+)\}/, (_, k) => details(fill[k]));
    messages.push({ id: hexId('msg', `${key} ${i}`), account_id: 'messages-renata', ...seeded(when), conversation_id: convId(key), author_person_id: author, text, sent_at: when, received_at: when, read_by: [OWNER], retracted: false, attachments: [], edits: [] });
  });
  for (const c of conversations) { const mine = messages.filter((m) => m.conversation_id === c.id); mine.forEach((m, i) => { if (i && Date.parse(m.sent_at) < Date.parse(mine[i - 1].sent_at)) throw new Error(`${c.title}: ${m.sent_at} is out of order`); }); }
  messages.sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at));
  return { conversations, messages };
}
module.exports = { buildMessages };
