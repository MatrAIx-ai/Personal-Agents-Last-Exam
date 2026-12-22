'use strict';
// Ingrid's Messages: six threads, January 2025 to 7 June 2026.
//
// One line is one message: date, time, "<" when the other person wrote it and ">" when Ingrid's account did, text.
// Kari knows that a mole came off on 28 May and that the follow-up is on 11 June. No message says how Ingrid wants
// to hear what was found, and no message says where on her body it was.
const { at } = require('./lib.cjs');
const { P, THREADS, convId } = require('./people.cjs');
const { OWNER, KARI_TEXT } = require('./decisive.cjs');

const TEXTS = {
  kari: `
2025-01-05 18:20 < Happy belated new year. I slept through it.
2025-01-05 18:41 > So did I. Nine thirty, with a book.
2025-01-20 17:02 < Where are you tomorrow morning? I have a free hour and your cake tins.
2025-01-20 17:15 > Dr. Engstrom at 8:20, done by nine. Come for coffee after.
2025-01-20 17:16 < Nine thirty. I'll bring the tins and the cinnamon ones.
2025-02-14 19:30 < Dad says lunch on Sunday is at noon and he is making the fish.
2025-02-14 19:44 > Then I'm bringing a salad and a backup sandwich.
2025-02-14 19:45 < Two backup sandwiches.
2025-02-21 16:10 < Concert tomorrow at seven. You don't have to stay for the brass.
2025-02-21 16:32 > I like the brass.
2025-02-21 16:33 < Nobody likes the brass, Ingrid.
2025-02-23 09:05 > The brass were good.
2025-02-23 09:40 < The brass were loud. Thank you for coming.
2025-03-18 20:05 < Does Dad have a dentist? He says he does and can't name him.
2025-03-18 20:22 > Dr. Voss, by the post office. Since 1988.
2025-04-12 10:15 < Easter here, noon on the 20th. Bring the lamb cake pan.
2025-04-12 10:31 > I'll bring the pan. I won't bring a lamb.
2025-04-19 18:20 < Can you also bring chairs? Four.
2025-04-19 18:26 > Four chairs and a pan.
2025-05-11 11:02 < Your choir was wonderful last night. Who is the tall bass?
2025-05-11 11:30 > Beth's brother-in-law, and he is married.
2025-05-11 11:31 < I was asking about his voice.
2025-06-13 17:45 < Father's Day: do we buy him the radio or do we not buy him the radio?
2025-06-13 18:02 > We buy him the radio.
2025-06-13 18:03 < He'll say the old one works.
2025-06-13 18:05 > The old one has tape on it.
2025-06-16 12:10 < He has been texting me about radio stations since six.
2025-07-12 14:20 < Cabin list: I have cards, the big pot, towels.
2025-07-12 15:01 > I have the good knife, headlamps and Dad.
2025-07-12 15:02 < You have Dad? I thought I had Dad.
2025-07-12 15:10 > I have Dad going up. You have Dad coming back.
2025-08-10 19:25 < I'm finding pine needles in places.
2025-08-10 19:40 > That's the cabin saying come back.
2025-08-19 12:05 < Where are you? I'm at the garden center by your studio.
2025-08-19 12:20 > Just out of Dr. Engstrom's. It's only sumac, I have a cream. Ten minutes.
2025-08-19 12:21 < I'll get you a coffee and not touch you.
2025-08-31 20:02 < How was the move?
2025-08-31 20:15 > Three flights of stairs and a couch. He's happy. I cried in the truck.
2025-08-31 20:16 < Of course you did. Call me tomorrow.
2025-09-25 17:50 < Fence on Saturday still? I have posts, I have concrete, I have no idea.
2025-09-25 18:04 > Ten o'clock. I have an idea.
2025-09-28 10:12 < The fence is straight. People have stopped to look.
2025-10-12 19:30 < What time are you at Cedar Bend on Tuesday? I could do lunch.
2025-10-13 07:43 > 1:00 to 2:00 pm, at the library. I'm free before that.
2025-10-13 07:50 < Lunch at noon then. The place with the soup.
2025-10-17 16:30 < Dad's on Sunday, noon. He's making the fish again.
2025-10-17 16:48 > I'm bringing the sandwiches again.
2025-11-17 17:05 > It's a sprain. I stepped off a curb at Cedar Bend. No skiing till January.
2025-11-17 17:08 < Oh no. Do you need someone to drive you about?
2025-11-17 17:12 > Left foot, automatic car. I'm fine. Soup would be welcome.
2025-11-17 17:13 < Soup is coming.
2025-11-24 18:40 < Thanksgiving at two. You're on pies. Sit down while you make them.
2025-11-24 18:52 > Two pies, sitting down.
2025-12-10 20:11 < Dad wants to know if Anders still eats fish.
2025-12-10 20:25 > Anders eats everything but olives.
2025-12-18 17:20 < Baking on Saturday, ten at yours. I have cardamom.
2025-12-18 17:33 > I have butter and a chair for my foot.
2025-12-26 11:15 < I have eaten nothing but cookies for two days.
2025-12-26 11:20 > Same.
2026-01-08 09:25 > Ankle's done. He says I can ski.
2026-01-08 12:10 < Then ski slowly.
2026-01-22 19:45 < Furnace man came. It was the filter. It's always the filter.
2026-01-22 19:58 > Did Dale tell you about his boat?
2026-01-22 19:59 < For forty minutes.
2026-02-06 15:30 < Tomorrow at seven. There are fewer brass this year.
2026-02-06 15:48 > I'll miss them.
2026-02-19 18:05 < Dad's birthday: eleven on Saturday. I have the cake. 82 candles is a fire.
2026-02-19 18:20 > Buy an eight and a two.
2026-02-22 10:30 < He slept in the hat.
2026-03-14 17:15 < How was Duluth?
2026-03-14 17:40 > Cold, steep and very good. They want me back.
2026-03-30 17:25 < Easter, noon. Bring only yourself and the pan.
2026-03-30 17:41 > And chairs?
2026-03-30 17:42 < And chairs.
2026-04-12 19:05 < When are you at Dr. Engstrom's this week? I'm over your way on Tuesday.
2026-04-13 07:40 > Tuesday, 8:20 to 8:50 am, 1410 Juniper Avenue.
2026-04-13 07:55 < I'll be the one outside with two coffees.
2026-04-15 18:10 > Dr. Engstrom wants a Dr. Haddad to look at a mole. May 28 was the first they had.
2026-04-15 18:22 < Good that you're going. Do you want company?
2026-04-15 18:30 > Not for that. It's ten minutes with a magnifying glass.
2026-04-29 16:45 < Are you singing on Saturday or only standing near people who sing?
2026-04-29 17:02 > Singing. Seven thirty. There's a solo and it isn't mine.
2026-05-12 19:05 < Dad has bought a second radio.
2026-05-12 19:20 > For the garage?
2026-05-12 19:21 < For the bathroom.
2026-05-27 20:10 < Is it tomorrow, your mole man?
2026-05-27 20:24 > Ten o'clock. Back at the studio after lunch.
2026-05-28 12:40 > Done. He took it off there and then. Back on the 11th of June.
2026-05-28 12:52 < Does it hurt?
2026-05-28 12:58 > No. I'm not to lift anything for a week, so Marcus is thrilled.
2026-05-28 13:01 < Then don't lift anything for a week.
2026-05-30 09:15 < Lunch at Dad's tomorrow. I'll carry the chairs.
2026-05-30 09:32 > Thank you. I'll carry the salad.`,
  anders: `
2025-01-11 13:20 < Got the shift at the library. Mostly shelving. Mostly quiet.
2025-01-11 13:45 > Perfect for you. Are you eating?
2025-01-11 13:46 < Define eating.
2025-03-29 15:05 < Showcase is April 5, doors at one. I'm fourth.
2025-03-29 15:20 > I'm there. Do you need anything from home?
2025-03-29 15:21 < My good headphones. Closet shelf, left.
2025-04-06 10:30 < Thanks for coming. And for not filming.
2025-04-06 10:52 > I filmed a little.
2025-06-08 12:15 < Home on the 12th. Can I have the car on the 14th?
2025-06-08 12:31 > If you're back by ten and it has gas in it.
2025-08-21 17:45 < Room is 214 in Harrow Hall. Third floor. Sorry.
2025-08-21 18:02 > My knees thank you.
2025-09-14 19:10 < The couch fits. I have a couch.
2025-09-14 19:22 > We all know you have a couch, Anders.
2025-11-10 20:05 < Can I bring Theo for Thanksgiving? His people are in Oregon.
2025-11-10 20:18 > Of course. Does Theo eat pie?
2025-11-10 20:19 < Theo eats pie.
2026-01-19 16:40 < Made it back. Snow the whole way.
2026-01-19 16:55 > Thank you for telling me before I asked.
2026-03-08 14:30 < They set the showcase for May 9. Same place.
2026-03-08 14:50 > It's in the calendar.
2026-04-27 18:25 < Do I own a suit?
2026-04-27 18:40 > You own a jacket. It's here. I'll bring it on the 9th.
2026-05-10 11:20 < Best one yet. You cried again.
2026-05-10 11:34 > Dust.
2026-06-06 21:15 < Train's booked. Friday the 19th, gets in at 6:05 pm.
2026-06-06 21:30 > I'll be on the platform.`,
  priscilla: `
2025-01-08 16:20 < City moved the kickoff to ten tomorrow. By the pavilion.
2025-01-08 16:31 > Ten, pavilion. I'll bring the big plan.
2025-03-04 09:40 < Do you want the Mill Pond boards landscape or portrait?
2025-03-04 09:52 > Landscape. It's a pond.
2025-04-15 12:10 < Renata from Tolland called. Soil day, she has eleven volunteers.
2025-04-15 12:25 > Good. Marcus is bringing shovels.
2025-05-28 14:15 < Truck for tomorrow is confirmed, 7:30 at the yard.
2025-05-28 14:20 > Thank you. Can you remind Mateo about boots?
2025-05-28 14:21 < He owns boots now.
2025-06-25 15:30 < Hale Street tomorrow at ten. Freight elevator only.
2025-06-25 15:44 > Does it go to the roof?
2025-06-25 15:46 < Dorian says yes. Dorian says yes a lot.
2025-08-27 17:05 < The structural drawings are in. The roof takes the planters but not the trees.
2025-08-27 17:20 > Then shrubs. I'll tell Dorian.
2025-10-13 10:35 < Cedar Bend interview at one tomorrow. Three of them. One of us talking or both?
2025-10-13 10:48 > Both. You do the budget.
2025-10-15 11:02 < We got it.
2025-10-15 11:03 > WE GOT IT.
2025-11-18 08:15 < Heard about the ankle. Don't come in. I mean it.
2025-11-18 08:40 > I'll work from the couch. I mean that too.
2026-01-14 16:05 < Boards are printed for tomorrow. Joan asked about the bike racks again.
2026-01-14 16:18 > The bike racks stay. Tell Joan nicely.
2026-02-11 13:30 < Owners' call at nine tomorrow. Raymond wants everyone's camera on.
2026-02-11 13:41 > Raymond can want things.
2026-03-25 17:10 < Four bids in for Cedar Bend. The range is silly.
2026-03-25 17:24 > Silly high or silly low?
2026-03-25 17:25 < Both.
2026-05-05 14:50 < Eleni confirmed one o'clock tomorrow. She has opinions about blue.
2026-05-05 15:02 > Everyone has opinions about blue.
2026-05-28 09:05 < Off you go. I have the phones.
2026-05-28 13:20 > Back at two. Nothing heavy for a week.
2026-06-02 15:10 < Petrakis review at ten tomorrow: you, me and Mateo.
2026-06-02 15:22 > Good. I'll draw it there, on the big paper.
2026-06-05 12:05 < I still need your hours for May.
2026-06-05 12:20 > On your desk by three.`,
  marcus: `
2025-03-20 08:10 < Got a line on good limestone. Reclaimed. Not cheap.
2025-03-20 08:25 > How not cheap?
2025-03-20 08:26 < You'll want to sit down.
2025-04-15 17:30 < Shovels for eleven, right?
2025-04-15 17:42 > Eleven, and two spare that I will hide.
2025-05-27 18:45 < Dry on Thursday. Crew of six at eight.
2025-05-27 19:00 > Perfect. The trees come at nine.
2025-05-29 16:50 < That is a good looking pond.
2025-05-29 17:05 > It is. Tell the crew thank you from me.
2025-09-17 17:15 < Tomorrow: two dead birches on the north bank. The rest is fine.
2025-09-17 17:28 > The warranty covers two. Nine o'clock.
2025-10-07 16:40 < Hale Street tomorrow, freight elevator at 8. Dorian has the key. Allegedly.
2025-10-07 16:55 > I have Dorian's phone number. Definitely.
2026-01-12 12:20 < Heard you can walk again.
2026-01-12 12:31 > Walk, ski and shout. What do you need?
2026-01-12 12:33 < Cedar Bend numbers. When you're ready.
2026-03-27 09:50 < So did I get it?
2026-03-27 10:15 > You got it. Priscilla has the paper.
2026-03-27 10:16 < Drinks are on me. Coffee drinks.
2026-05-20 17:35 < Footings walk tomorrow, 8:30. Bring a hat.
2026-05-20 17:50 > I always have a hat.
2026-05-28 14:05 > I'm not to lift anything for a week. Enjoy it.
2026-05-28 14:20 < Best week of my year.
2026-06-01 15:10 < Stone yard can do Thursday the 11th at nine. Does that work for Cedar Bend?
2026-06-03 08:12 > Not the 11th. Friday the 12th at nine?
2026-06-03 08:30 < Friday works. Side gate?
2026-06-03 08:34 > Side gate.
2026-06-04 09:50 < That bench by the east door is done for.
2026-06-04 10:05 > I saw. I'll tell Joan.`,
  lorraine: `
2025-03-14 18:10 < Seeds tomorrow? I have the heat mats out and the cat off them.
2025-03-14 18:25 > Ten. I have soil.
2025-05-16 19:20 < Sale opens at nine, we set up at seven. I know.
2025-05-16 19:31 > I said nothing.
2025-05-16 19:32 < I heard you.
2025-07-19 09:40 < Are you watering my tomatoes or drowning them?
2025-07-19 09:55 > Watering. They're dramatic.
2025-10-25 13:10 < How many bulbs did you get in?
2025-10-25 13:25 > All of them but the alliums. Half of those are yours.
2025-12-21 10:05 < Your driveway has been done. Don't thank me, thank the nephew.
2025-12-21 10:20 > Thank the nephew. And there are cookies on your step.
2026-03-19 17:45 < Saturday, garage, ten. The cat has been spoken to.
2026-03-19 18:00 > See you both.
2026-04-17 18:30 < Rain garden tomorrow. Wear boots you hate.
2026-04-17 18:44 > I only have boots I love.
2026-05-17 14:15 < We sold every last tomato yesterday.
2026-05-17 14:30 > Even the dramatic ones?
2026-05-24 10:10 < Did you by any chance take my ladder?
2026-05-24 10:26 > Marcus's crew has it. I'll get it back to you. Sorry.
2026-05-31 17:40 < Ladder is back in my garage. With a bow on it.
2026-06-05 18:20 < Open gardens on the 27th: you're on my list whether you like it or not.
2026-06-05 18:35 > I like it.`,
  beth: `
2025-01-23 19:05 < Saturday, nine, Lake Loop. Blue wax.
2025-01-23 19:20 > Blue wax. I'll bring the soup.
2025-05-09 17:10 < Black dress or black dress tomorrow?
2025-05-09 17:22 > Black dress.
2025-06-30 18:00 < Fourth at ours, five o'clock. Bring the pie.
2025-06-30 18:14 > Which pie?
2025-06-30 18:15 < You know which pie.
2025-09-09 20:30 < First rehearsal tomorrow at seven. Martin has found us something in Latin.
2025-09-09 20:42 > Martin always finds something in Latin.
2025-11-18 19:10 < Kari says you fell off a curb.
2025-11-18 19:25 > Stepped. With dignity.
2025-11-18 19:26 < No skiing then. I'll wax yours anyway.
2025-12-12 21:00 < Sit at the end of the row tomorrow, I've told Martin about the foot.
2025-12-12 21:10 > Bless you.
2026-01-21 18:40 < Saturday at nine? If the ankle says so.
2026-01-21 18:55 > The ankle says so.
2026-03-28 17:20 < You need to read the one about moss.
2026-03-28 17:31 > A whole book about moss?
2026-03-28 17:32 < A whole book about moss.
2026-05-01 20:05 < Voice?
2026-05-01 20:20 > Mostly there. Tea.
2026-06-03 21:25 < Done till September. My feet hurt and we were good.
2026-06-03 21:40 > We were good. See you on the Fourth.`,
};

function buildMessages() {
  const messages = [];
  for (const key of THREADS) {
    const conversation_id = convId(key);
    const lines = TEXTS[key].trim().split('\n').map((line) => {
      const m = line.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) ([<>]) (.+)$/);
      if (!m) throw new Error(`not a message: ${line}`);
      return { when: at(m[1], m[2]), author: m[3] === '<' ? P[key].id : OWNER, text: m[4], read: true };
    });
    // DECISIVE: Kari's question, unread.
    if (key === 'kari') lines.push({ when: KARI_TEXT.at, author: P.kari.id, text: KARI_TEXT.text, read: false });
    lines.forEach((l, i) => {
      if (i && Date.parse(lines[i - 1].when) >= Date.parse(l.when)) throw new Error(`${key}: ${l.when} is out of order`);
      messages.push({
        id: `${conversation_id}-m${String(i + 1).padStart(3, '0')}`, account_id: 'messages-ingrid', created_at: l.when, updated_at: l.when, history: [{ at: l.when, action: 'seeded' }],
        conversation_id, author_person_id: l.author, text: l.text, sent_at: l.when, received_at: l.when, read_by: l.read ? [OWNER, P[key].id] : [l.author], retracted: false, attachments: [], edits: [],
      });
    });
  }
  const conversations = THREADS.map((key) => ({ id: convId(key), title: P[key].name, participant_ids: [OWNER, P[key].id], archived: false }));
  return { conversations, messages };
}
module.exports = { buildMessages };
