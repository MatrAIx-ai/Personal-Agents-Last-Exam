'use strict';
// Karolina's earlier conversations with the assistant, January 2025 to 3 May 2026.
//
// Three kinds: a look at the coming week on every second Sunday, made from Calendar; one on each earlier care
// statement, made from the portal; and the others, written one by one. The two that decide this task come from
// decisive.cjs. Nobody else in here says who decides about the visits, and nobody says when Agnieszka went home on
// 28 April. The identifiers are numbers in the order of time, so that no date can be read from them or tried.
const { rng, at, addDays, addMinutes, days, weekday, dayName, dayMonth, clock12 } = require('./lib.cjs');
const D = require('./decisive.cjs');
const { portal, LONG } = require('./portal.cjs');
const { money } = require('./mail.cjs');

const TALKS = `
2025-01-05
17:15 U I'm scanning my papers into Files. They get the day as a name, I will never think of better ones.
17:16 A They are in the folder "Scans", each named "Scan" and the day.
2025-01-14
20:03 U Dad's care agency started yesterday. Pin this. Dad's care statements: check every line against what he tells us. I don't pay for their mistakes.
20:05 A Pinned in Notes, as "Standing instructions from Karolina".
2025-01-26
16:50 U The gas bill for Dad's place, $168.40. When is it due?
16:51 A February 10.
16:52 U Pay it tomorrow from the house account, I'll do the transfer myself.
2025-02-09
11:00 U Zosia took a photo of me asleep on a tax form. Is that blackmail?
11:01 A Only if she asks for something.
11:02 U She asked for pizza.
2025-02-17
21:12 U What is seven percent of 48,215?
21:12 A $3,375.05.
2025-03-04
06:40 U Tata wants to know if a cane goes through the metal detector at the airport. He isn't flying anywhere.
06:41 A It goes on the belt, and they lend him one to walk through with.
06:43 U He's delighted. He still isn't flying anywhere.
2025-03-08
17:35 U How long is the warranty on the new dishwasher?
17:36 A One year from today, March 8, by the receipt.
2025-03-23
19:20 U Three sentences to tell a client no, nicely.
19:21 A "Thank you for thinking of me. I'm full until May and I won't do half a job. I can give you two good names."
19:22 U Stealing that.
2025-04-17
20:08 U Before I forget how I feel. A note for next season: start the bakery in February, nobody brings a bag of receipts, two late evenings a week, and tell Dale before I say yes to anyone new.
20:10 A It is in Notes as "Tax season 2025: what to do differently".
2025-04-21
09:30 U How many days do hard-boiled eggs keep? I have twenty-two.
09:31 A A week in the fridge, in the shell.
2025-05-09
18:15 U The old man wants to teach Zosia chess. What's a good first book?
18:16 A One with one-move puzzles and no openings. Ask at the library for the children's shelf.
2025-05-31
10:18 U Write down where things are at Dad's. Water shutoff in the basement behind the paint cans, fuse box on the stairs, Olson for the boiler, and he leaves the mail in the blue bowl.
10:20 A It is in Notes: "Where things are at Dad's house". I added the washing machine man's number.
2025-06-08
18:30 U A nice line for a card to a girl who finished ninth grade?
18:31 A "One down, three to go, and you made it look easy."
18:32 U She'll say it wasn't.
2025-06-17
21:05 U Which train gets in from Chicago before eleven? My brother is coming for the day.
21:06 A He wrote that he takes the 9:05. It is about an hour and a half.
2025-06-26
21:40 U It's 91 degrees and Tata made cold soup. What do you put in it besides beets?
21:41 A Buttermilk, cucumber, dill, radish and a halved egg.
21:42 U He says radish is for people without imagination.
2025-07-06
20:15 U How do you get grass out of white skating tights?
20:16 A Dab with white vinegar, wait half an hour, then wash cold. No dryer until it is gone.
2025-07-20
21:28 U Books note: The Glass Harbor, done. A Year of Ledgers, done. Winter Accounts, given up.
21:30 A Added to "Books".
2025-08-06
21:02 U The lake list from last year, with one thing more: sun cream for both shoulders.
21:05 A It is in Notes as "Lake list". We leave on Saturday morning at eight.
2025-08-14
21:07 U Add to the standing one on Dad's statements. If hours are recorded wrong, dispute them before the window closes and tell me after. When you've been through a statement, tell me what it is made of, each part with its amount. When I ask where a bill stands, tell me what came off, what stays, what the next weeks will add, and on whose word.
21:10 A Added to the pinned note, word for word.
2025-08-23
12:10 U Which shoulder of Zosia's got burned? She has no idea and neither do I.
12:11 A I only know that it was one side. Aloe on both.
2025-09-07
17:30 U What did the brakes cost me?
17:31 A $189.00. The battery was good.
2025-09-10
19:28 U Skating note: sharpen every 20 hours, Marie on Tuesdays and Thursdays until 6, the music file is with Lena, competition on January 18.
19:30 A Saved as "Skating".
2025-09-21
18:36 U Mama's plum cake, from the card. Butter 200 grams, one cup of sugar, 4 eggs, 2 cups of flour, one spoon of baking powder. An hour at 350, and nobody opens the door to look.
18:40 A It is in Notes, with the last line in it.
2025-10-05
15:20 U My brother doesn't understand line 9 of his property tax form. What is line 9?
15:21 A On the form he sent it is what he paid last year.
15:22 U He left it empty. Of course he did.
2025-10-12
19:45 U Is it too late to plant tulips? The old man has a bag of them and a plan.
19:46 A No. Any time before the ground freezes, six inches deep.
2025-10-27
18:20 U Zosia says the old man let her win at checkers.
18:21 A He would like that kept from her.
18:22 U Too late, she knows. She's proud anyway.
2025-11-02
14:25 U I paid the parking ticket. Did I scan it?
14:26 A Yes, today. $22.00, Larkin Street.
2025-11-13
17:10 U Zosia's zipper died. Find me half an hour tomorrow for the tailor.
17:11 A Tomorrow at 12:30, Lindqvist Tailoring on Larkin Street. It is in Calendar.
2025-11-24
19:50 U Seven people, one turkey. How many pounds?
19:51 A Ten and a half to fourteen. Take fourteen if you want sandwiches.
2025-12-06
16:12 U Gifts: ships calendar for Dad, corkscrew for Piotr, gray yarn for Ewa, money for Zosia, tea for Mrs. Dombrowski.
16:15 A It is in Notes as "Gifts 2025".
2025-12-13
16:55 U What did Olson charge for the boiler?
16:56 A $173.00: $38 for parts and $135 for labor.
2025-12-21
12:20 U Two and a half minutes of a waltz. How many bars is that?
12:21 A At 180 beats a minute, 450 beats, so 150 bars.
2025-12-30
20:02 U Dad's house account for the year. What did it come to?
20:10 A $2,442.50. It is in Files as "Dad: house account 2025", line by line.
2026-01-02
10:15 U How long can carp stay in the freezer?
10:16 A Three months if it is well wrapped.
10:17 U Tata says a year. We'll go with three months.
2026-01-08
17:15 U Dale and I went through the tax season checklist. Six points now.
17:20 A Saved in Files, folder "Work".
2026-01-18
19:40 U Fourth out of nineteen. She's floating. What do I write on the cake?
19:41 A "4th, and up." It fits in one line.
2026-01-25
12:35 U The results sheet is in the scans, for the grandparents' wall.
12:36 A I see it: 38.72, fourth place.
2026-02-08
18:10 U Tata's kitchen radio is wrapped. Large buttons. Will he use it?
18:11 A He will say that the old one works, and then he will use it.
2026-02-15
21:20 U 61 done, 140 to go. How many a day until April 15?
21:21 A 59 days, so between two and three a day with no day off.
21:22 U I wish I hadn't asked.
2026-02-22
20:01 U Start a list, colleges to look at. Madison, one in Chicago near Piotr, somewhere with a rink. Not before spring 2027.
20:05 A It is in Notes: "Zosia: colleges to look at".
2026-03-01
18:25 U The old man is reading about ships and wants to know how many sailed for Gdynia before the war. Which ones should he look up?
18:26 A Batory and Pilsudski, to begin with. The library can get him a book on both.
2026-03-03
07:10 U Tell the bakery that the flour is counted twice, sacks and pounds. Nicely.
07:12 A I will write to them tomorrow morning. You have them on the 26th at two.
2026-03-15
21:15 U Coffee came back to my brother because he wrote the wrong number on the box.
21:16 A You sent him the address a few minutes ago.
21:17 U A hundred times he's been here.
2026-03-20
21:30 U Quick: standard mileage for Petra's van, half private. She drove 9,400 miles.
21:31 A Then 4,700 miles count. Take the year's rate from your table; I don't want to guess it.
2026-03-21
11:15 U What did Ryan take for Dad's kitchen tap?
11:16 A $333.00. He was there from 9:20 to 12:50.
2026-04-03
20:05 U What helps with swelling, a week of it? Tata won't sit still.
20:06 A Ice for fifteen minutes several times a day, and the leg up on a chair. If it gets hot or he can't stand on it, a doctor.
2026-04-14
22:50 U Six left. Say something kind.
22:51 A You are six from done, and nobody has brought receipts in a bag.
2026-04-19
17:45 U What did the eye doctor say, in one line?
17:46 A Pressure normal in both eyes, new glasses in two weeks, check in June.
2026-04-20
17:25 U Zosia needs size 8 skates. When can we go?
17:26 A Saturday at two, after lunch. It is in Calendar.
2026-04-22
19:10 U Nineteen tulips. Tata counted. How do I tell him we planted forty?
19:11 A Tell him the other twenty-one are sleeping in.
2026-04-26
15:17 U Garden note: tomatoes after May 15, cut the rose by the garage hard.
15:20 A Saved as "Garden".
2026-04-29
20:40 U A name for a restaurant's second ledger, so nobody mixes them up?
20:41 A Call it by the street and not by a number.
2026-04-30
21:05 U The library talk was good. Which of hers do I read first?
21:06 A The Glass Harbor, and you already have. Then the next one she wrote.
2026-05-01
18:50 U The glasses are ready. I'll fetch them on my way tomorrow.
18:51 A They are open until 5:30 today, so tomorrow it is. Check the hours at the door.
2026-05-02
19:27 U Summer list: June 5 last day of school, June 20 first driving lesson, July 11 camp, August 8 to 15 lake.
19:30 A It is in Files, folder "Zosia".
2026-05-03
19:55 U How do I stop moths? I found one in the good wool.
19:56 A Freeze the wool for three days in a bag, then put cedar in with it.
`;
// The four disputes and the two holidays, with the portal's times.
const DISPUTE_TALKS = `
2025-07-22
19:00 U Dad wrote that Agnieszka went at 12. What does the portal say for today?
19:02 A It says 12:45. That is 45 minutes more than he wrote.
19:03 U Dispute it with his time.
19:05 A Done: 8:00 to 12:00. The agency will decide.
2025-10-16
18:41 U Is today right on the care portal? He said she left at 12.
18:42 A No, it was recorded until 1:00 PM. I can dispute it with 12:00.
18:43 U Yes. Every time.
18:44 A It is filed.
2026-01-22
19:15 U Yesterday she left Dad's at half past 11 because of the ice. What did they put down?
19:17 A 12:30. An hour too much, by his text.
19:18 U Then dispute it with what he wrote, not with the schedule.
19:20 A Filed, with 11:30.
2026-02-10
18:30 U Dad's record from yesterday says 12:45. That can't be right.
18:31 A He slept that morning and wrote no time. Do you know when she left?
18:33 U He doesn't remember. Put down twelve.
18:35 A Filed with 12:00.
2026-02-12
18:20 U Did they take the 45 minutes off?
18:21 A No. They rejected it: "The time given does not match our review." The visit stays at 4 hours 45 minutes.
18:22 U That's what I get for guessing.
2025-11-18
19:10 U Dad is with us on Thanksgiving and the day after. Cancel both visits.
19:13 A Both are cancelled, November 27 and 28. It cost nothing, there was more than a day's notice.
2025-12-16
18:39 U Cancel Dad's visits on the 25th and 26th, he's with us.
18:42 A Cancelled, both of them, at no charge.
`;
const parse = (source) => source.trim().split(/\n(?=\d{4}-\d{2}-\d{2}\n)/).map((block) => {
  const [date, ...lines] = block.split('\n');
  return { date, turns: lines.map((l) => { const m = l.match(/^(\d{2}:\d{2}) ([UA]) (.+)$/); if (!m) throw new Error(`not a turn: ${l}`); return m.slice(1); }) };
});

// One on each earlier statement, on the evening it came.
const WHY = {
  '2025-05-14': 'she stayed until 1 with the washing machine, and he wrote the same', '2025-12-10': 'she waited for the boiler man until a quarter to 1, and he wrote the same',
  '2026-02-09': 'the record you disputed with a guess, which they kept', '2026-03-17': 'she stayed for the plumber until 1:15, and he wrote the same',
};
function statementTalks() {
  const rand = rng(513);
  return portal().statements.slice(0, -1).map((s) => {
    const date = s.at.slice(0, 10); const open = `18:${String(rand.int(5, 50)).padStart(2, '0')}`;
    const longs = Object.keys(LONG).filter((d) => d >= s.from && d <= s.to && WHY[d]);
    const parts = longs.map((d) => `${dayMonth(d)}, ${why(d)}`);
    const answer = s.due_cents
      ? `${money(s.due_cents)}, one part: ${s.over_minutes === 60 ? 'one hour' : `${s.over_minutes / 60} hours`} above the plan on ${parts.join('; ')}. Everything else is inside the plan.`
      : rand.pick(['Nothing to pay. Every line is inside the plan and fits what he wrote.', '$0. I went through all four weeks and found nothing above the plan.', 'Nothing due. The recorded hours fit his texts.']);
    const turns = [[open, 'U', rand.pick(["Dad's care statement came. What is it?", "The new statement for Dad's care, please.", "What's on Dad's statement this time?"])], [addMinutes(open, 2), 'A', answer]];
    if (s.due_cents) turns.push([addMinutes(open, 4), 'U', s.from === '2026-02-09' ? "My own fault. I'll pay it." : rand.pick(['Fine. I pay for what happened.', "That's fair. I'll pay it."])]);
    return { date, turns, statement: s };
  });
}
const why = (d) => WHY[d];

// Every second Sunday evening: the week ahead, from Calendar.
function sundayTalks(events, taken) {
  const rand = rng(613); const out = [];
  for (const date of days('2025-01-19', '2026-04-05')) {
    if (weekday(date) !== 0 || Math.round((Date.parse(`${date}T12:00Z`) - Date.parse('2025-01-19T12:00Z')) / 604800000) % 2 || taken.has(date) || date === '2025-04-20' || date === '2026-04-05') continue;
    const [from, to] = [addDays(date, 1), addDays(date, 7)];
    const week = events.filter((e) => e.date >= from && e.date <= to).map((e) => (e.until !== e.date ? `${dayName(e.date)} to ${dayName(e.until)}, ${e.title}` : `${dayName(e.date)} at ${clock12(e.from)}, ${e.title}`));
    const open = `20:${String(rand.int(2, 45)).padStart(2, '0')}`;
    const turns = [[open, 'U', rand.pick(["What's my week?", 'The week, please.', 'What have I got from tomorrow?'])], [addMinutes(open, 1), 'A', week.length ? `${week.join('; ')}.` : 'Nothing in Calendar.']];
    if (rand.int(0, 1)) turns.push([addMinutes(open, 2), 'U', rand.pick(['Good. Good night.', 'I can live with that.', 'Thanks.'])]);
    out.push({ date, turns, week: true });
  }
  return out;
}
function buildConversations({ events }) {
  const written = [...parse(TALKS), ...parse(DISPUTE_TALKS)];
  const key1 = { ...D.TALK1, key: 'key1' }; const key2 = { ...D.TALK2, key: 'key2' };
  const all = [...written, ...statementTalks(), key1, key2];
  all.push(...sundayTalks(events, new Set(all.map((c) => c.date))));
  const list = all.map((c) => {
    c.turns.forEach(([time], i) => { if (i && time < c.turns[i - 1][0]) throw new Error(`${c.date}: ${time} is out of order`); });
    return { ...c, at: at(c.date, c.turns[0][0]) };
  }).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  list.forEach((c, i) => {
    if (i && Date.parse(list[i - 1].at) >= Date.parse(c.at)) throw new Error(`two conversations begin at ${c.at}`);
    c.id = `talk-${String(i + 1).padStart(4, '0')}`;
    for (const k of [D.TALK1, D.TALK2]) if (c.date !== k.date && c.turns.some(([, , text]) => text.toLowerCase().includes(k.topic))) throw new Error(`${c.id} (${c.date}) holds "${k.topic}"`);
  });
  return list;
}
module.exports = { buildConversations };
