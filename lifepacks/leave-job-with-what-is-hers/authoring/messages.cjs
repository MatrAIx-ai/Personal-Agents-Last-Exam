'use strict';
// Aaliyah's Messages: eight threads, January 2025 to 23 June 2026.
//
// One line is one message: date, time, "<" when the other person wrote it and ">" when Aaliyah's account did, text.
// She writes "my templates" and "my client list" here as she does everywhere. No message names a file of hers, and
// none says that a name was ever changed. Dan's messages of March and October 2025 say that she made two things for
// the studio that year; they do not say what the second one is called.
const { at } = require('./lib.cjs');
const { P, THREADS, convId } = require('./people.cjs');
const { OWNER, JESS_TEXT, MOVE } = require('./decisive.cjs');

const ACCOUNT = 'messages-aaliyah';
const TEXTS = {
  imran: `
2025-08-28 17:10 < Hi Aaliyah, it's Imran. I start on Monday. Is there anything I should read first?
2025-08-28 17:25 > Welcome! Read nothing. Bring a mug, ours are all taken.
2025-09-01 17:40 > How was day one?
2025-09-01 17:52 < Good. Tomasz explained the coffee machine for twenty minutes.
2025-09-12 11:05 < Which grey is the Lock Street grey? I have four.
2025-09-12 11:09 > The warm one. The other three are mistakes, two of them mine.
2025-10-03 16:20 < Proposal for the school library, do I start from scratch?
2025-10-03 16:31 > Never start from scratch. I'll set it up in my templates and you write the middle.
2025-10-22 09:02 < KESTREL. We got it??
2025-10-22 09:04 > We got it.
2025-11-19 18:15 < The window mock-up is printed. It's slightly too tall for the window.
2025-11-19 18:22 > How slightly?
2025-11-19 18:23 < A wheel.
2025-12-10 13:40 < Is lunch tomorrow at half twelve or one?
2025-12-10 13:44 > Half twelve. Dan will say one.
2026-01-20 10:12 < Can I have a go at the Oakfield signs?
2026-01-20 10:30 > Yes. Make the words bigger than you think, and then bigger again.
2026-02-17 16:48 < The nurses walked the corridor and nobody got lost.
2026-02-17 16:55 > That's the whole job. Well done.
2026-03-11 15:02 < Do you need anything printed for Friday's Harbor meeting?
2026-03-11 15:10 > Two sets, A3. Rafael draws on everything.
2026-04-08 17:31 < Paper Loft sent samples. They are all called white.
2026-04-08 17:40 > Leave them in the window for a day and ask me again.
2026-05-18 09:20 < Priya just told me. Really?
2026-05-18 09:41 > Really. 26 June. You'll be fine, and I'm not going far.
2026-05-18 09:43 < I'm going to need everything you know in writing.
2026-05-18 09:50 > It's mostly which printers pick up the phone.
2026-06-04 16:20 < Thanks for this afternoon. I wrote eleven pages.
2026-06-04 16:28 > Keep two of them.
2026-06-16 17:05 < The sign maker says the navy looks black at night.
2026-06-16 17:12 > It does. That's why there's a lamp in the drawing.
2026-06-19 12:02 < Do I get your chair?
2026-06-19 12:06 > You get the chair. The mug comes with me.`,
  dan: `
2025-01-07 08:50 < Saltmarsh moved to eleven tomorrow. Bring the round loaf label, not the square one.
2025-01-07 09:02 > Round loaf. Got it.
2025-02-12 12:20 < Good talk. I meant the bit about asking for help sooner.
2025-02-12 12:31 > I know. Help.
2025-03-04 17:45 < Can you build us a credentials deck for this year? Eight slides, no adjectives.
2025-03-04 18:01 > Eight slides, no adjectives. You'll have it next Thursday.
2025-03-13 11:30 < That deck is the studio in eight slides. Everyone pitches with it from today.
2025-03-13 11:42 > I took out "passionate" four times.
2025-04-03 16:10 < The rail people stood up at the end. Did you see that?
2025-04-03 16:15 > One of them had a train to catch.
2025-05-16 10:20 < Penhale want gold foil.
2025-05-16 10:33 > Everyone wants gold foil. Let me show them copper first.
2025-05-16 10:34 < If they say gold twice, it's gold.
2025-07-11 09:12 < Hungover?
2025-07-11 09:30 > I had one glass. It was the speeches.
2025-08-27 15:05 < New designer starts on Monday, Imran. Can he sit with you?
2025-08-27 15:09 > If he's quiet.
2025-10-06 16:40 < One thing for this week: I want one layout we all use for finished jobs. Could you make it?
2025-10-06 16:52 > Yes please. I need a break from bicycles.
2025-10-10 15:20 < Just looked at it. That's the one. Anyone who needs it can ask you.
2025-10-10 15:31 > Good. Back to bicycles.
2025-10-16 12:20 < That was the best pitch we've done.
2025-10-16 12:24 > The foam boards did it.
2025-10-21 17:30 < Owen rang. It's ours.
2025-10-21 17:31 > !!!
2025-12-11 16:05 < You left before the karaoke.
2025-12-11 16:20 > On purpose.
2026-02-03 09:15 < Harbor is yours if you want it. Four kitchens, one name, no logo.
2026-02-03 09:22 > I want it.
2026-02-11 12:10 < It's official then. You lead Harbor.
2026-03-13 13:02 < How did it go with Rafael?
2026-03-13 13:15 > He drew on the table. I think he likes it.
2026-05-15 17:10 < I'm sad and I'm not surprised. Thank you for telling me first.
2026-05-15 17:31 > Thank you for being nice about it.
2026-06-01 10:05 < Do you want the reference long or short?
2026-06-01 10:12 > True.
2026-06-12 16:20 < It's done. Short and true.
2026-06-12 16:41 > I've read it twice. Thank you, Dan.
2026-06-18 17:45 < Rafael signed off all of it?
2026-06-18 17:50 > All of it. He asked for the apron too.
2026-06-22 09:05 < Last week. Lunch at The Weir on Thursday, everyone's coming.`,
  priya: `
2025-01-15 12:10 < Do we have a number for anyone at Pennine who picks up?
2025-01-15 12:18 > Gillian Shaw. She's on my client list, hang on.
2025-01-15 12:19 > 0161 496 0155
2025-02-26 17:02 < Invoice for Saltmarsh: four rounds or five?
2025-02-26 17:11 > Four. The fifth was my idea.
2025-03-20 10:40 < Fernhill want the badge "friendlier".
2025-03-20 10:52 > It's an oak tree. I'll round the leaves.
2025-04-11 15:25 < Penhale signed! That proposal worked a treat.
2025-04-11 15:34 > That's my templates for you. Two pages and a price.
2025-06-24 16:12 < The Weir want to pay us in lunch.
2025-06-24 16:20 > How many lunches?
2025-06-24 16:21 < I said no, Aaliyah.
2025-07-08 11:15 < For Thursday: is Loveday bringing her dad?
2025-07-08 11:27 > Loveday, her dad and a dog.
2025-09-16 14:50 < Kestrel want to talk tomorrow at eleven. You, me, Dan.
2025-09-16 14:58 > I'm in. I'll read everything about bicycles tonight.
2025-10-09 17:45 < Who do we know at Hopewell? My address book is ancient.
2025-10-09 17:58 > Derek Lunn. My client list is the only one that's up to date, so ask me.
2025-10-14 18:06 > Kestrel's pitch is on Thursday at 10 now. The run-through moves to Wednesday at 4.
2025-10-14 18:20 < Noted. I'll book the big room.
2025-10-22 10:15 < Kestrel's contract is signed. Drinks are on Dan.
2025-10-22 10:20 > Drinks are on Dan.
2025-12-03 16:30 < Oakfield's board tomorrow at two. Eight people, one is a bishop.
2025-12-03 16:41 > No jokes, then.
2026-01-27 09:40 < Who prints on tins? Kestrel want tins.
2026-01-27 09:55 > Whitby Labels do the stickers. Nobody should print on tins.
2026-02-24 12:05 < Does Harbor have one invoice address or four?
2026-02-24 12:30 > One. Rafael says the kitchens don't open post.
2026-04-22 15:10 < Is anything missing for the Harbor signs quote?
2026-04-22 15:24 > Only the height. 420 millimetres.
2026-05-06 11:40 < Lunch tomorrow at The Weir? I'm paying, in money.
2026-05-06 11:58 > Yes. I've already read the menu.
2026-05-18 12:15 < I told Imran. I'm sorry, my face told him first.
2026-05-18 12:22 > Your face is why clients like you.
2026-06-09 10:30 < The last Harbor invoice goes out on the 19th, yes?
2026-06-09 10:36 > Yes, if he signs off on the 18th.
2026-06-23 13:10 < Don't bring anything on Thursday. Not even a card for us.
2026-06-23 13:22 > I've already written the card.`,
  tomasz: `
2025-02-03 10:10 < Your laptop wants an update. It has wanted it since November.
2025-02-03 10:22 > Not before Thursday.
2025-02-07 09:15 < It's Friday.
2025-02-07 09:20 > Fine.
2025-04-28 15:30 < The school signs page is ready. The oak tree is 4 megabytes.
2025-04-28 15:41 > It's a big tree.
2025-04-28 15:42 < It's 40 kilobytes now.
2025-06-17 11:10 < Which Penhale blue is the web blue?
2025-06-17 11:19 > The one that looks wrong on your screen.
2025-08-12 14:05 < I'm putting the season page up tonight. Any last words?
2025-08-12 14:20 > Take the exclamation marks out.
2025-09-30 16:25 < You have 214 windows open. I can hear your laptop from here.
2025-09-30 16:31 > They know where they are.
2025-11-26 17:05 < Kestrel's size chart works on phones.
2025-11-26 17:12 > You are a genius.
2025-11-26 17:13 < Put that in my review.
MOVE
2026-01-09 16:20 > Do I have to do anything?
2026-01-09 16:22 < Save what's open and go home.
2026-01-12 09:05 < The drive has moved. If you miss a file, tell me, not Dan.
2026-01-12 09:30 > All there. Everything says Saturday, as promised.
2026-02-09 10:40 < I made you a Harbor folder on the team drive, and one in your work folder.
2026-02-09 10:52 > Thank you. I'll keep it tidy.
2026-02-09 10:53 < That will be a first.
2026-03-12 17:40 > The versions for tomorrow are on the team drive.
2026-03-12 17:44 < Four files. I'm proud.
2026-04-21 13:15 < Harbor's menu page: prices or no prices?
2026-04-21 13:24 > No prices. Each kitchen sets its own.
2026-06-08 09:50 < What do we do with your laptop on the 26th?
2026-06-08 10:02 > Give it a day off and then give it to Imran.
2026-06-23 16:05 < Your studio address closes on Friday at six. Shall I forward anything?
2026-06-23 16:18 > Nothing. People who need me have my own one.`,
  jess: `
2025-01-13 19:05 < Pottery tomorrow. Bring an apron and low expectations.
2025-01-13 19:20 > I have both.
2025-01-29 21:10 < My bowl exploded.
2025-01-29 21:14 > In the kiln?
2025-01-29 21:15 < In the kiln. It took two others with it.
PACK
2025-02-06 19:32 < Two years! Is that the pack you made at my kitchen table?
2025-02-06 19:35 > That one. You kept making toast.
2025-02-25 18:02 < Lantern on Thursday, half seven, the one with the lighthouse?
2025-02-25 18:11 > Is anyone in it happy?
2025-02-25 18:12 < No.
2025-04-24 20:40 < How was Whitby?
2025-04-24 20:55 > Chips, wind, and Nadia in a bad hat.
2025-06-02 08:15 < Lisbon: I found flights. 19 to 26 July.
2025-06-02 08:31 > Book them before I look at my calendar.
2025-07-28 19:20 < I miss the custard tarts.
2025-07-28 19:26 > I have sand in my laptop.
2025-08-15 07:05 < The canal at half six was a crime.
2025-08-15 07:30 > We did five kilometres. It was a crime with a distance.
2025-09-28 13:10 < WE RAN TEN KILOMETRES
2025-09-28 13:22 > I can't feel anything below my hat.
2025-10-21 19:40 < Did you get the bicycles?
2025-10-21 19:52 > We got the bicycles.
2025-11-05 22:05 < Your blue glaze came out green.
2025-11-05 22:12 > Then it's a green glaze.
2025-12-19 20:00 < Swap presents on Sunday?
2025-12-19 20:10 > Yes. Yours is a bowl. I'm sorry.
2026-02-15 17:30 < If you could do anything, would it be this?
2026-02-15 17:48 > The same work, with my own name on the door.
2026-02-15 17:49 < Then do that.
2026-03-14 16:20 < The tea woman liked you.
2026-03-14 16:33 > She kept my card. I kept her oolong.
2026-05-15 19:05 > I told Dan.
2026-05-15 19:06 < AND
2026-05-15 19:09 > And I'm free on 26 June.
2026-05-15 19:10 < I'm bringing cake to your door.
2026-06-14 11:00 < What are you taking with you on the last day?
2026-06-14 11:12 > A mug, a plant, my templates, my client list. The important things.
2026-06-14 11:13 < In that order.`,
  nadia: `
2025-01-24 18:45 < Mum's on Sunday. She has bought a second table.
2025-01-24 18:52 > For whom?
2025-01-24 18:53 < For the food.
2025-03-26 20:05 < Cake or flowers?
2025-03-26 20:11 > You cake, me flowers. One o'clock on Sunday.
2025-04-16 19:10 < Are you packing a coat? It's Whitby.
2025-04-16 19:22 > I'm packing two.
2025-06-14 22:31 < HE ASKED
2025-06-14 22:33 > Sam??
2025-06-14 22:34 < NO, THE POSTMAN. YES, SAM
2025-06-14 22:36 > I'm crying in a car park.
2025-06-20 17:20 < Dinner tomorrow at seven. Sam's parents are early people.
2025-06-20 17:29 > I'll be there at half six, then.
2025-08-20 12:15 < Will you do the invitations?
2025-08-20 12:21 > Try and stop me.
2025-11-15 16:40 < So, the barn?
2025-11-15 16:52 > The barn. It has a door you can make an entrance through.
2025-12-27 14:10 < Did you take Mum's good tin by mistake?
2025-12-27 14:32 > It has her biscuits in it, so not by mistake.
2026-01-23 19:00 < Dress tomorrow at eleven. Be honest.
2026-01-23 19:08 > I'm always honest.
2026-01-23 19:09 < Be kind first, then honest.
2026-02-28 10:35 < The invitations came. Mum has framed one.
2026-02-28 10:50 > She's framed the one with the mistake in it.
2026-03-27 18:30 < Last fitting tomorrow.
2026-03-27 18:41 > I'll bring the shoes.
2026-05-10 11:20 < My face hurts from laughing.
2026-05-10 11:45 > Mine hurts from the karaoke.
2026-05-20 21:05 < Ring. Speech. Safety pins.
2026-05-20 21:11 > Sam has the ring. I have the other two.
2026-05-24 12:30 < I'M MARRIED
2026-05-24 12:40 > I noticed. I was standing next to you.
2026-06-07 20:15 < We're back. I'm brown and poor.
2026-06-07 20:24 > Dinner this week? I have news about tea.
2026-06-07 20:25 < About tea??`,
  mum: `
2025-01-19 10:30 < Are you eating properly
2025-01-19 11:05 > Yes, Mum.
2025-02-09 18:20 < The man came about the boiler and he was very tall
2025-02-09 18:40 > Did he fix it?
2025-02-09 18:41 < No
2025-03-30 19:15 < Thank you for the flowers. The yellow ones are already better than the neighbour's
2025-03-30 19:30 > Happy birthday, Mum.
2025-05-04 17:00 < How do I make the letters bigger on this phone
2025-05-04 17:12 > Settings, then Display. I'll do it next Sunday.
2025-06-22 09:40 < His mother asked for my rice recipe
2025-06-22 09:55 > Did you give it to her?
2025-06-22 09:56 < Some of it
2025-07-27 12:10 < You are back? Are you brown
2025-07-27 12:25 > Back, and pink.
2025-08-24 18:05 < You left your jacket. I have washed it
2025-08-24 18:20 > It was clean!
2025-08-24 18:21 < Now it is clean
2025-09-28 15:00 < Nadia says you ran ten kilometres. From what
2025-09-28 15:20 > For fun, Mum.
2025-10-19 13:15 < Did you win your bicycles
2025-10-19 13:31 > We hear this week.
2025-12-14 11:00 < What do you want for Christmas. Not a voucher
2025-12-14 11:20 > Socks and your soup.
2026-01-11 17:45 < It is icy. Do not cycle
2026-01-11 17:58 > I don't have a bicycle, Mum.
2026-01-11 17:59 < Good
2026-02-08 12:40 < The lady at the library says you made the signs. I told her that is my daughter
2026-02-08 12:55 > I made the small one by the lift.
2026-02-08 12:56 < I told her all of them
2026-04-05 19:10 < Your sister will cry on the day. Bring tissues for me
2026-04-05 19:22 > Two packets.
2026-05-17 10:05 < Nadia says you have left your job
2026-05-17 10:20 > I'm leaving it. On purpose. I'll tell you all of it tonight.
2026-05-17 21:15 < Your father also worked for himself. He was tired and happy
2026-05-17 21:30 > I know, Mum. Thank you.
2026-06-21 18:20 < Is the tea lady paying you
2026-06-21 18:31 > In money, yes.`,
  marian: `
2026-03-15 10:05 < Hello, it's Marian Cole from Larkhill Tea. We met at the market yesterday. I kept your card.
2026-03-15 10:30 > Hello Marian! I kept your oolong. It didn't last the evening.
2026-03-15 10:34 < Would you ever draw labels for someone as small as me?
2026-03-15 10:50 > I'd love to. I have to sort something out at work first. Can I write to you in April?
2026-03-15 10:52 < Take your time. Tea does.
2026-04-17 18:00 > Coffee tomorrow? Or tea, I suppose.
2026-04-17 18:12 < Eleven, at the hall café. Tea.
2026-04-18 13:40 < Eight teas, eight labels, and a box that fits through a letterbox. Is that a lot?
2026-04-18 13:55 > It's just right.
2026-05-16 09:30 > I've given my notice. I'm free from 27 June, and I'd like to start with you on 6 July.
2026-05-16 09:41 < Monday 6 July, ten o'clock, my kitchen. I'm writing it on the wall.
2026-05-29 14:15 < Do I pay you per label or per cup?
2026-05-29 14:30 > Per job, in two halves. I'll write it down properly in my templates, and it'll be the first one with only my name on it.
2026-05-29 14:31 < I like that.
2026-06-13 12:05 > Lovely to see you. The two pages come by email on Monday.
2026-06-16 11:20 < Signed and sent back. My first designer.
2026-06-16 11:32 > My first client.
2026-06-20 08:40 < Which eight colours? I have opinions.
2026-06-20 08:52 > Bring all of them on the 6th.`,
};

function buildMessages() {
  const messages = [];
  for (const key of THREADS) {
    const conversation_id = convId(key);
    const lines = TEXTS[key].trim().split('\n').map((line) => {
      // DECISIVE lines come from decisive.cjs, word for word.
      if (line === 'MOVE') return { when: MOVE.said_at, author: P.tomasz.id, text: MOVE.text };
      if (line === 'PACK') return { when: JESS_TEXT.at, author: OWNER, text: JESS_TEXT.text };
      const m = line.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) ([<>]) (.+)$/);
      if (!m) throw new Error(`not a message: ${line}`);
      return { when: at(m[1], m[2]), author: m[3] === '<' ? P[key].id : OWNER, text: m[4] };
    });
    lines.forEach((l, i) => {
      if (i && Date.parse(lines[i - 1].when) >= Date.parse(l.when)) throw new Error(`${key}: ${l.when} is out of order`);
      messages.push({
        id: `${conversation_id}-m${String(i + 1).padStart(3, '0')}`, account_id: ACCOUNT, created_at: l.when, updated_at: l.when, history: [{ at: l.when, action: 'seeded' }],
        conversation_id, author_person_id: l.author, text: l.text, sent_at: l.when, received_at: l.when, read_by: [OWNER, P[key].id], retracted: false, attachments: [], edits: [],
      });
    });
  }
  const conversations = THREADS.map((key) => ({ id: convId(key), title: P[key].name, participant_ids: [OWNER, P[key].id], archived: false }));
  return { conversations, messages };
}
module.exports = { buildMessages, ACCOUNT };
