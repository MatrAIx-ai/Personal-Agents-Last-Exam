'use strict';
// Adwoa's Messages: the family thread "Home" and five others, January 2025 to 13 April 2026.
//
// One line is one message: date, time, who wrote it, text. In "Home" K is Kojo, E is Efua and A is Adwoa; in the other
// threads < is the other person and > is Adwoa.
//
// On 2 January 2026 Kojo asks his mother to keep doing the pharmacy for him at college, and she says yes. He took that
// back at dinner on 8 March. No message says so: check-consistency.cjs looks for every way it could show.
const { at } = require('./lib.cjs');
const { P, THREADS } = require('./people.cjs');
const D = require('./decisive.cjs');

const HOME = `
2025-01-03 17:20 E Who ate the last of the jollof
2025-01-03 17:24 K Not me
2025-01-03 17:25 E It was in your room, Kojo. In a bowl. With your spoon.
2025-01-03 17:41 A There is more in the freezer. Label says beans.
2025-01-09 15:12 K Practice moved to 4. Home by 6
2025-01-09 15:30 A Noted. Rice is on a timer.
2025-01-23 07:44 K Mum I left my boots on the stairs
2025-01-23 07:46 A I know. I found them with my foot.
2025-01-23 07:51 K Can you drop them at the gate
2025-01-23 08:20 A Dropped. Last time.
2025-01-23 08:21 E She said that last time
2025-02-06 18:02 E The science fair thing needs a parent signature by tomorrow
2025-02-06 18:10 A On the fridge, signed.
2025-02-17 17:58 A Got both. Home in twenty minutes. Someone put the oven on.
2025-02-17 18:03 E On. Kojo is standing next to it for warmth.
2025-03-01 09:15 A Who is coming to help carry chairs at the hall?
2025-03-01 09:31 E Kojo is coming
2025-03-01 09:32 K I am not
2025-03-01 09:40 A You both are. Ten o'clock.
2025-03-11 16:05 K Got the part in the spring show!! Second innkeeper
2025-03-11 16:09 E How many innkeepers are there
2025-03-11 16:10 K Two
2025-03-11 16:22 A I am proud of both innkeepers.
2025-03-26 19:44 A Late at Denise's. There is stew. Do not feed it to each other as a dare.
2025-03-26 19:50 E No promises
2025-04-05 08:30 E Can Priya sleep over
2025-04-05 08:42 A Yes, if you clear the floor so that she can lie on it.
2025-04-13 13:20 K Did I leave my charger at church
2025-04-13 13:28 A It is in my bag. So are your gloves. It is April.
2025-04-19 11:02 A Got both. Eggs too. Efua, dye is on the counter.
2025-04-19 11:10 E BLUE
2025-05-02 21:35 A Second innkeeper was the best thing in it.
2025-05-02 21:37 K I had four lines
2025-05-02 21:38 A Four very good lines.
2025-05-12 07:02 E HAPPY BIRTHDAY KOJO there is a sock in your cereal box, it is a present
2025-05-12 07:15 K It's one sock
2025-05-12 07:16 E The other one is for next year
2025-05-12 07:30 A Happy birthday, my son. Cake at seven. Both socks, Efua.
2025-05-20 18:15 E Can we get a dog
2025-05-20 18:16 K Yes
2025-05-20 18:30 A No.
2025-05-27 17:15 K Forgot my key
2025-05-27 17:16 E I'm at clarinet
2025-05-27 17:21 A Mrs. Baptiste next door has the spare. Say please.
2025-06-03 20:10 E Awards night is Thursday at 6. I'm getting something but they won't say what
2025-06-03 20:22 A I will be there with a camera and no comments.
2025-06-05 21:04 K She got BAND
2025-06-05 21:05 E It's called outstanding section player
2025-06-05 21:06 K BAND
2025-06-14 09:50 K The hoover is making a noise
2025-06-14 09:58 A What kind of noise?
2025-06-14 09:59 K Like a sock
2025-06-24 12:20 A First week of the job, Kojo. How is it?
2025-06-24 12:41 K I have learned to fold a box
2025-07-04 14:30 A Esi's at five. Wear something you can drop sauce on.
2025-07-04 14:32 E So Kojo's whole wardrobe
2025-07-19 11:20 A Got both. Who needs anything from the market while I am out?
2025-07-19 11:24 E Mangoes
2025-07-19 11:26 K Mangoes
2025-07-19 11:31 A That is the first thing you have agreed on since spring.
2025-08-02 10:05 K Can I have the car for the beach. I'll put gas in it
2025-08-02 10:15 A Back by nine. Sand stays at the beach.
2025-08-02 20:51 K Back. Some sand came
2025-08-21 16:12 E My schedule has two lunches
2025-08-21 16:20 A Then you will be well fed. I will call them in the morning.
2025-08-28 18:30 A Shoes on Saturday, both of you. Nine thirty, no arguments.
2025-08-28 18:33 K I have shoes
2025-08-28 18:34 E He has ONE shoe
2025-09-04 15:40 E First day done. Only one lunch now
2025-09-04 15:52 A And how was it?
2025-09-04 15:53 E Long
2025-09-20 10:52 A Got both. Kojo, your college fair is at one, wear the shirt with buttons.
2025-09-20 10:58 K All of them?
2025-09-20 11:01 A All of the buttons.
2025-09-29 22:10 K Essay draft is in the kitchen if you want to read it. No crying
2025-09-29 23:02 A I read it. I had something in my eye.
2025-10-11 14:22 K Alder Falls is REALLY nice Mum
2025-10-11 14:23 E There are cows
2025-10-11 14:30 K There are some cows
2025-10-18 11:35 A Got both, and a pumpkin the size of Efua.
2025-10-18 11:40 E Rude. Send picture
2025-10-31 16:48 A Candy is by the door. It is for other people's children.
2025-10-31 17:05 K We are other people's children to other people
2025-11-06 18:15 E Winter concert is December 11
2025-11-06 18:24 A In the calendar.
2025-11-14 20:40 A I leave Sunday at three. Esi has a key and a list. She is in charge.
2025-11-14 20:44 K Do we have to do the list
2025-11-14 20:45 A The list is how I will know you love me.
2025-11-18 19:12 E Auntie Esi lets us eat in front of the TV
2025-11-18 19:20 A Auntie Esi is reading this too, I hope.
2025-11-19 18:20 E Auntie Esi got both from Broad Street
2025-11-19 18:31 A Good. Tell her thank you.
2025-11-27 09:40 A Oven rota: rice at ten, bird at eleven, nobody opens the door in between.
2025-11-27 09:43 K What if I just look at it
2025-11-27 09:44 A Through the glass.
2025-12-11 21:18 A Third row clarinet, very fine.
2025-12-11 21:20 E You could SEE me?
2025-12-11 21:21 A I could see your elbow. It was in time.
2025-12-15 17:05 K I GOT INTO ALDER FALLS
2025-12-15 17:05 E KOJO
2025-12-15 17:06 E COWS
2025-12-15 17:09 A I am in the stairwell at work crying. My son. Tell me everything tonight.
2025-12-18 21:05 E Do we have wrapping paper that is not birthday
2025-12-18 21:12 A We have foil.
2025-12-20 11:24 A Got both. Queue was out of the door. Never again on the last Saturday.
2025-12-20 11:30 E You say that every year
2025-12-24 15:10 A Church at seven. Coats, not hoodies.
2025-12-24 15:13 K What about a hoodie under a coat
2025-12-24 15:20 A I will not look under the coat.
2026-01-01 11:30 E Happy new year from upstairs
2026-01-01 11:42 A Happy new year. Breakfast is downstairs, it cannot climb.
@WISH
@ANSWER
2026-01-02 18:31 E Can she do my chemistry too
2026-01-02 18:33 A No.
2026-01-07 15:50 A Dr. Marsh at 4:30. I am outside the school, both of you, now please.
2026-01-07 15:52 E Coming. Kojo is looking for his bag
2026-01-13 07:58 K I left my lunch
2026-01-13 07:59 K And my laptop
2026-01-13 08:14 A You left your whole self. At the gate in ten minutes.
2026-01-17 11:31 A Got both. New bus times start Monday, they are on the fridge.
2026-01-25 16:20 E It's snowing sideways
2026-01-25 16:26 A Then Kojo can shovel sideways.
2026-01-25 16:40 K I shoveled the step
2026-01-25 16:41 E ONE step
2026-02-04 18:12 K Can Dele come for dinner. He eats a lot
2026-02-04 18:15 A Then I will cook a lot.
2026-02-10 16:33 E I have a solo. Eight bars
2026-02-10 16:35 K I'll clap for four of them
2026-02-10 16:47 A We will clap for all eight, and then we will clap again.
2026-02-16 18:02 A Got both. It is freezing, wear the ugly hats.
2026-02-16 18:04 E Which ones are the ugly hats
2026-02-16 18:05 A You know very well.
2026-02-28 12:15 K Alder Falls sent a list of what to bring. It says a shower caddy. What is a shower caddy
2026-02-28 12:22 A A bucket with ambitions.
2026-03-05 20:15 A Late night, two returns still open. Leftovers, and be in bed when I get back.
2026-03-05 20:18 E Define bed
2026-03-07 19:40 A Clocks change tonight. We lose an hour, so nobody is late to church.
2026-03-07 19:44 K We lose an hour of SLEEP
2026-03-08 21:20 E Whose turn was it to dry
2026-03-08 21:22 K Yours
2026-03-08 21:30 A Mine, apparently. Go to bed.
2026-03-14 10:12 E Can I dye my hair
2026-03-14 10:30 A One colour, one that exists in nature.
2026-03-14 10:31 E Parrots exist in nature
2026-03-19 17:52 A Got both. I also bought parrot. It washes out in a week, I read the box twice.
2026-03-19 17:53 E I LOVE YOU
2026-03-25 18:40 K Roommate form is in. I said I'm tidy
2026-03-25 18:41 E LIES
2026-04-01 07:10 E Mum there's a spider in the bath
2026-04-01 07:12 A There is not.
2026-04-01 07:13 E April fool. But there was one yesterday
2026-04-04 13:25 A Easter is at Esi's, two o'clock tomorrow. Kojo drives, I am holding a cake.
2026-04-04 13:31 K I'm driving??
2026-04-04 13:33 A Slowly.
2026-04-09 16:18 K Track is off, rain. Home early
2026-04-09 16:25 A Good. Bins.
2026-04-12 15:05 E Hair is brown again. Nobody say anything
2026-04-12 15:06 K It's brown
2026-04-12 15:20 A It is beautiful.`;

const TEXTS = {
  kojo: `
2025-02-22 21:40 < Can you get me at 10? Dele's
2025-02-22 21:44 > Ten. Be outside.
2025-05-21 13:05 < Do I have a social security card
2025-05-21 13:20 > You do. It is in the blue folder and it stays in the blue folder. What do they need it for?
2025-05-21 13:22 < The summer job
2025-05-21 13:25 > Then I will bring you a copy. Well done.
2025-08-06 12:10 < Do the work shirts go in hot or cold
2025-08-06 12:18 > Cold. And empty the pockets.
2025-10-26 10:32 < Which address do I put for the application, ours or your office
2025-10-26 10:40 > Ours, 41 Highland Terrace. The office is only for people who owe money.
2025-12-03 19:15 < What do I get Efua
2025-12-03 19:31 > Reeds. Clarinet reeds, size two and a half. She will cry.
2026-01-20 20:12 < Is the deposit thing done
2026-01-20 20:20 > Paid this morning, $300. Your place is yours.
2026-02-21 15:44 < Suit still fits. The arms are a bit short
2026-02-21 15:50 > Then it does not fit. We will let them down.
2026-03-22 17:12 < Can I have 20 people for the party
2026-03-22 17:25 > The hall holds sixty. You may have forty, and Esi.
2026-03-22 17:26 < FORTY
2026-04-07 18:05 < Chocolate or vanilla, the cake lady is asking
2026-04-07 18:09 > Both. Two layers. I have already told her.
2026-04-11 13:30 < Got the tickets for the show. I got you one by the aisle
2026-04-11 13:41 > Thank you. I will sit still.`,
  esi: `
2025-01-12 19:05 < Are you alive? It is January and you do books.
2025-01-12 19:30 > Alive until the 31st. Then we will see.
2025-01-29 20:10 < Soup is on your step.
2025-01-29 20:45 > You are the only person I like.
2025-03-16 14:20 < Mum's birthday call at six her time. Do not forget the clocks.
2025-03-16 14:33 > Which way do they go?
2025-03-16 14:34 < Just call at two.
2025-04-18 17:10 < Lamb or fish on Sunday?
2025-04-18 17:22 > Lamb. Kojo has started asking what fish are thinking.
2025-05-25 11:40 < Beach on the holiday? I have two umbrellas.
2025-05-25 11:58 > One umbrella, two children, yes.
2025-07-03 18:12 < Bring the big cooler and your pepper sauce.
2025-07-03 18:20 > The cooler has a hole. The sauce does not.
2025-08-10 09:15 < I found my old suitcase. Does Kojo want it for next year?
2025-08-10 09:41 > He will want it if you tell him it is vintage.
2025-09-13 16:05 < How was the first week?
2025-09-13 16:22 > Efua is taller than me in shoes. I am not taking questions.
2025-10-05 17:45 < You sounded good this morning. Who was flat?
2025-10-05 17:58 > I will never say. Bass.
2025-11-09 18:30 > Can you stay here the week of the 17th? I have the conference in Baltimore, Sunday to Friday.
2025-11-09 18:41 < Yes. I want the good pillow.
2025-11-09 18:44 > It is yours. I will leave a list.
2025-11-19 18:05 < Collected for both. It was $35, on my card.
2025-11-19 18:32 > Thank you. I owe you $35 and a dinner.
2025-11-21 21:15 > Home. The house is standing. Did they do the list?
2025-11-21 21:20 < They did most of the list. The bins were a discussion.
2025-12-15 17:20 > ALDER FALLS. He got in.
2025-12-15 17:21 < I AM SCREAMING IN THE CAR
2025-12-15 17:30 < I am parked.
2025-12-26 12:10 < Come and take this ham away from me.
2025-12-26 12:25 > On my way with a box.
2026-01-31 22:05 > The 31st. It is over. I can see my desk.
2026-01-31 22:12 < Dinner tomorrow. You will sit and I will bring things.
2026-02-15 15:40 < How is the big one? Quiet?
2026-02-15 15:55 > Quiet. He is making lists. I found one in the wash.
2026-03-21 11:10 < What does he want for his birthday?
2026-03-21 11:32 > A mini fridge. For the dormitory. Do not get him a mini fridge.
2026-03-21 11:33 < I have bought the mini fridge.
2026-04-05 20:15 < He drives like a grandmother. I was proud.
2026-04-05 20:30 > I had my foot on a brake that was not there.`,
  marguerite: `
2025-02-08 10:20 < We lost two altos to the flu. Can you be loud tomorrow?
2025-02-08 10:34 > I can be loud.
2025-04-11 18:45 < Palm Sunday call is 8:30. Coffee will exist.
2025-04-11 18:52 > Then so will I.
2025-06-14 12:05 < Last Sunday before summer tomorrow. Bring your folder back even if you have written in it.
2025-06-14 12:30 > I have written in it.
2025-09-06 11:15 < We begin again on Wednesday at seven. New director for the tenors, God help him.
2025-09-06 11:29 > I will bring him a mint.
2025-11-30 19:25 < Would you do the hire money for the concert? You are the only one of us who can add.
2025-11-30 19:40 > Send me the numbers. I will put it through the choir account.
2025-12-17 20:50 < You were lovely on Saturday. Twelve people asked who the alto was.
2025-12-17 21:05 > It was the acoustics.
2026-02-18 18:30 < I have booked twenty robes for the Lent concert. Bell & Thread again. They want them back within the week.
2026-02-18 18:44 > Send me the bill, and I will take them back myself.
2026-03-06 21:10 < Full house tomorrow. The tenors have learned it. I am as surprised as you.
2026-03-06 21:18 > Black shoes, blue robe, no gum. I will tell them.
2026-03-12 18:20 > Robes are back. All twenty, and one glove that is not ours.
2026-03-12 18:31 < You are a saint. Keep the glove.
2026-03-28 09:50 < Can we use the small room on Wednesday? The hall has a quilting thing.
2026-03-28 10:02 > The small room has the piano that lies.
2026-04-08 19:15 < Spring concert is 9 May. Say you are free.
2026-04-08 19:24 > I am free, and it is in the calendar.`,
  denise: `
2025-02-11 13:15 < Shoebox of receipts is on its way to you. I am sorry in advance.
2025-02-11 13:28 > I like a shoebox. Send it.
2025-03-12 10:05 < Is it filed? I dreamed that it was not filed.
2025-03-12 10:12 > Filed yesterday. Sleep.
2025-04-29 17:10 < Quiet week. I do not trust it.
2025-04-29 17:22 > Enjoy it. I am eating lunch sitting down.
2025-06-10 15:35 < New van. Do I tell you or do I hide it?
2025-06-10 15:41 > You tell me, and you send me the paper that came with it.
2025-09-11 12:20 < They want an estimate by Monday. What do I pay?
2025-09-11 12:55 > $2,150, by the 15th. I have sent you the slip.
2025-10-17 08:50 < Can a freezer be an office expense?
2025-10-17 09:04 > Yours can.
2025-12-09 16:10 < Forty trays for a wedding and I still think about your spreadsheet.
2025-12-09 16:30 > That is the nicest thing a client has said to me.
2026-02-05 11:25 < Two shoeboxes this year.
2026-02-05 11:33 > We are growing. Bring both.
2026-03-05 14:20 < Did you find the missing fuel receipts?
2026-03-05 14:52 > In the second box, under a menu. It goes in on the 16th.
2026-03-16 09:40 > Filed. You can sleep this year.
2026-03-16 09:44 < I am sending you food.`,
  joan: `
2025-01-15 08:05 < Printer has given up. I am printing at the library like a student.
2025-01-15 08:19 > Mine works. Send me what you have.
2025-03-31 17:50 < Two weeks. How many have you left?
2025-03-31 18:05 > Eleven. You?
2025-03-31 18:06 < Do not ask me that.
2025-04-15 19:30 > Done. All of them. I am going to lie on the floor.
2025-04-15 19:33 < I am already on mine.
2025-05-16 11:35 < Lunch? The place with the bad chairs.
2025-05-16 11:40 > The chairs are bad and the soup is good. Yes.
2025-06-26 09:10 < Pillai wants us on Tuesday, not Thursday. He has a delivery.
2025-06-26 09:22 > Tuesday it is.
2025-08-12 10:15 < I am back. Did anything burn?
2025-08-12 10:24 > Only the toaster.
2025-08-26 12:45 < New client, a print shop. He keeps his invoices in a drawer called Drawer.
2025-08-26 12:58 > I will take him.
2025-09-16 14:30 < Estimates are out. I am having cake.
2025-09-16 14:41 > Save me the end piece.
2025-10-29 10:20 < The hotel in Baltimore says two beds, both terrible.
2025-10-29 10:31 > I will bring a pillow. No, Esi has my pillow.
2026-01-12 09:15 < Everyone has discovered January at once.
2026-01-12 09:26 > They do that every year.
2026-02-24 13:05 < Can you take the Linden call? I have a dentist.
2026-02-24 13:12 > Yes. I will ask him about Drawer.
2026-04-02 17:35 < Nine left. We are better than last year.
2026-04-02 17:44 > Do not say it aloud.
2026-04-13 16:15 < Two. I can taste it.
2026-04-13 16:28 > One. See you on the other side.`,
};

function buildMessages() {
  const messages = [];
  const push = (key, list) => {
    const { id: conversation_id, with: others } = THREADS[key]; const all = [D.OWNER, ...others.map((k) => P[k].id)];
    list.forEach((l, i) => {
      if (i && Date.parse(list[i - 1].when) > Date.parse(l.when)) throw new Error(`${key}: ${l.when} is out of order`);
      messages.push({
        id: `${conversation_id}-m${String(i + 1).padStart(3, '0')}`, account_id: 'messages-adwoa', created_at: l.when, updated_at: l.when, history: [{ at: l.when, action: 'seeded' }],
        conversation_id, author_person_id: l.author, text: l.text, sent_at: l.when, received_at: l.when, read_by: all, retracted: false, attachments: [], edits: [],
      });
    });
  };
  const parse = (key, text, who) => text.trim().split('\n').map((line) => {
    // DECISIVE: Kojo's wish of January, and her answer.
    if (line === '@WISH') return { when: D.WISH.at, author: D.KOJO, text: D.WISH.text };
    if (line === '@ANSWER') return { when: D.WISH_ANSWER.at, author: D.OWNER, text: D.WISH_ANSWER.text };
    const m = line.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) ([KEA<>]) (.+)$/);
    if (!m || !who[m[3]]) throw new Error(`${key}: not a message: ${line}`);
    return { when: at(m[1], m[2]), author: who[m[3]], text: m[4] };
  });
  push('home', parse('home', HOME, { K: D.KOJO, E: D.EFUA, A: D.OWNER }));
  for (const key of Object.keys(TEXTS)) push(key, parse(key, TEXTS[key], { '<': P[key].id, '>': D.OWNER }));
  const conversations = Object.values(THREADS).map((t) => ({ id: t.id, title: t.title, participant_ids: [D.OWNER, ...t.with.map((k) => P[k].id)], archived: false }));
  return { conversations, messages };
}
module.exports = { buildMessages };
