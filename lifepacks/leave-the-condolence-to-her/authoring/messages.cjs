'use strict';
// Siobhan's Messages: ten threads. She writes her texts herself; the agent answers her mail, not her phone.
// One exchange matters to the task: on 14 January 2026 she told Aoife Garvey that she would enter Róisín
// for the Feis. Her line is word for word as the approved proposal gives it.
const { at, addMinutes, seeded } = require('./lib.cjs');
const { P, THREADS, convId, convTitle } = require('./people.cjs');

const ACCOUNT = 'messages-siobhan';
const OWNER = P.siobhan.id;
const PROMISE = 'I\'ll put Róisín in for the under-12 fiddle. Leave it with me.';
const PROMISE_DATE = '2026-01-14';

// thread: [date, time, lines]. "S" is Siobhan, "T" is the other person. A number after the letter is the
// minutes since the line before; without it the gap is one to four minutes.
const TALK = {
  maeve: [
    ['2025-01-05', '19:10', ['T: Did Mam ring you about the oil?', 'S: She did. I\'ve ordered a fill for Thursday.', 'T: You\'re a saint. I\'ll pay half.', 'S: You will.']],
    ['2025-02-08', '10:30', ['T: How was the funeral? I only heard yesterday about Gráinne\'s mother.', 'S: Sad, and lovely. Half of Kilcolgan was there.', 'T: Give her my love.']],
    ['2025-03-16', '18:05', ['S: Are the lads marching tomorrow?', 'T: Both of them, in the rain if the forecast is right.', 'S: Send photos.']],
    ['2025-04-20', '11:00', ['T: Happy Easter. Mam says you\'re to take the lamb out at 12.', 'S: I\'m at Mam\'s. I AM taking the lamb out.', 'T: Good girl.']],
    ['2025-05-04', '17:20', ['T: Mam told me you\'re playing at the fleadh.', 'S: The pupils are. I\'m carrying cases.', 'T: As it should be.']],
    ['2025-06-20', '21:15', ['T: Train gets in at 11.40 tomorrow.', 'S: I\'ll be at the station.', 'T: Bring a coat for me, I\'ve packed for summer.']],
    ['2025-07-20', '17:30', ['S: Leaving at 7 tomorrow. Do you want anything brought up?', 'T: Tea bags and your fiddle.', 'S: In that order?', 'T: In that order.']],
    ['2025-09-28', '20:20', ['T: Mam\'s phone is off again.', 'S: It\'s not off, it\'s under a cushion. I rang the landline, she\'s grand.']],
    ['2025-11-30', '16:45', ['T: What are we doing about Christmas?', 'S: Mam\'s, one o\'clock. She has decided.', 'T: Then it\'s decided.']],
    ['2026-01-11', '12:10', ['T: Did you get home all right in that fog?', 'S: Two hours from Loughrea. Never again after dark.']],
    ['2026-02-22', '19:00', ['S: Mam wants the two of us on the 1st.', 'T: I can\'t, there\'s a match in Sligo. Tell her I\'ll ring.', 'S: You tell her.']],
  ],
  rita: [
    ['2025-01-18', '09:30', ['T: Are you coming tomorrow', 'S: Yes Mam, about one.', 'T: Bring the paper']],
    ['2025-03-08', '18:00', ['T: What time tomorrow', 'S: One, same as always.']],
    ['2025-05-10', '10:00', ['T: The doctor says the tablets are fine', 'S: Good. I\'ll see you tomorrow and you can tell me properly.']],
    ['2025-08-09', '12:00', ['T: There is a wasp in the kitchen', 'S: Open the window and leave the room, Mam.', 'T15: It is gone']],
    ['2025-10-11', '17:40', ['T: Will you bring the fiddle tomorrow, Bridie next door is asking', 'S: I will.']],
    ['2025-12-06', '15:15', ['T: Maeve has the ham. You have the pudding', 'S: I know, Mam.']],
    ['2026-02-14', '09:05', ['T: Are you coming tomorrow', 'S: Yes, about one. I\'ll bring the paper before you ask.']],
    ['2026-02-28', '18:30', ['T: Is Maeve coming', 'S: No, she has a match. Just me tomorrow.', 'T: Bring the paper']],
  ],
  grainne: [
    ['2025-02-21', '13:00', ['T: Walk on Sunday? I need to get out of the house.', 'S: Yes. Rinville at 11, I\'ll bring the flask.']],
    ['2025-03-08', '17:50', ['S: Leaving now. Red or white?', 'T: Both.']],
    ['2025-05-31', '09:30', ['T: Are you free for the prom this evening?', 'S: After six. Blackrock at half past?', 'T: See you there.']],
    ['2025-06-28', '16:00', ['T: Is that your hair done? Come for coffee, I\'m in town.', 'S: Just out. Where are you?', 'T: The place on the corner.', 'S: Order me a scone.']],
    ['2025-08-30', '20:00', ['T: Back to school on Monday. Are you ready?', 'S: No. Ask me again in June.']],
    ['2025-10-05', '12:30', ['T: Rinville is flooded at the gate. Barna woods instead?', 'S: Barna, half two.']],
    ['2025-11-15', '18:40', ['S: Outside your door.', 'T: Two minutes.']],
    ['2025-12-27', '11:20', ['T: What can I bring tomorrow?', 'S: Yourself and that brown bread.']],
    ['2026-02-07', '10:10', ['T: A year this week. I lit a candle for her.', 'S: I thought of her on Tuesday. Walk tomorrow?', 'T: Please.']],
  ],
  ita: [
    ['2025-01-10', '20:45', ['T: Are you coming down tonight? Seán has the corner table.', 'S: Leaving in ten.']],
    ['2025-02-22', '19:10', ['S: I have the tickets. Meet at the door at a quarter to.', 'T: Parking is a disaster, I\'ll be on foot.']],
    ['2025-04-11', '21:05', ['T: Bring the tune book, the Clare crowd are in.', 'S: Which one?', 'T: The blue one.']],
    ['2025-05-24', '19:25', ['T: Parking outside yours?', 'S: Use Peadar\'s drive, he\'s away.']],
    ['2025-06-06', '18:30', ['T: Session still on with the match?', 'S: It\'s on. We\'ll be louder than the match.']],
    ['2025-09-05', '21:40', ['S: Kept you a seat.', 'T: Five minutes.']],
    ['2025-10-25', '14:00', ['T: Is your shoulder any better?', 'S: Niall says four more weeks of the exercises.', 'T: Do them, so.']],
    ['2025-12-05', '20:00', ['T: Christmas session tonight, wear the jumper.', 'S: I\'m wearing the jumper.']],
    ['2026-01-24', '18:55', ['S: On the way. Fiddle is in the car, as ordered.', 'T: After the food!']],
    ['2026-03-06', '20:30', ['T: Are you coming down tonight?', 'S: I am, for an hour. Long week.', 'T: An hour is plenty.']],
  ],
  peadar: [
    ['2025-01-15', '08:10', ['T: Your green bin is still out, I pulled it in.', 'S: Thanks Peadar.']],
    ['2025-03-20', '17:00', ['T: A parcel came for you, I have it.', 'S: I\'ll call in after seven.']],
    ['2025-05-23', '20:00', ['T: I\'m away till Monday. Use the drive if you\'ve visitors.', 'S: Thanks, I might.']],
    ['2025-07-20', '19:00', ['S: I\'m away for the week from tomorrow. Would you mind the post?', 'T: No bother. Enjoy Donegal.']],
    ['2025-07-27', '20:10', ['S: Home. Thanks for minding the place.', 'T: The cat was fed by three houses, I\'d say.']],
    ['2025-10-30', '18:20', ['T: There are lads going door to door selling power washing. Say no.', 'S: I\'ll say no.']],
    ['2026-01-04', '10:00', ['T: Your outside light is on since yesterday.', 'S: It\'s the sensor. I\'ll get it looked at.']],
    ['2026-02-27', '08:00', ['T: Bins are Thursday this week, not Friday.', 'S: You\'re better than the council.']],
  ],
  declan: [
    ['2025-03-07', '20:50', ['T: Is there room for a box player in the corner?', 'S: There is always room. Come down.']],
    ['2025-03-07', '23:40', ['T: That was the best night in a year. Nuala says I\'m to go every month.', 'S: Nuala is right about most things.']],
    ['2025-06-06', '21:10', ['T: Can\'t make it tonight, the grandchildren are down.', 'S: Next month so.']],
    ['2025-08-17', '12:40', ['S: Running ten minutes late, the dessert took longer than I thought.', 'T: Nuala says the soup will wait.']],
    ['2025-10-03', '22:15', ['T: Save me a seat next month. I have a new jig.', 'S: Seat saved.']],
    ['2025-12-26', '13:30', ['S: Is three o\'clock all right to call?', 'T: Three is perfect. She\'s up and in good form.']],
    ['2026-01-09', '19:20', ['T: Won\'t be down tonight. Staying in with Nuala.', 'S: Of course. Tell her I was asking for her.']],
  ],
  aoife: [
    ['2025-05-15', '18:20', ['T: Would you have the name of the tune she played at the end today? She can\'t remember what it\'s called.', 'S: Sally in the Turf Shed. Second part twice.']],
    ['2025-09-04', '16:20', ['T: Is Róisín back this week or next?', 'S: This week, same day as before the summer.']],
    ['2025-10-23', '19:00', ['T: I sent the money for the term to your account.', 'S: Got it, thanks Aoife.']],
    ['2025-11-13', '16:55', ['T: Róisín left her rosin on your table.', 'S: I have it. It will be waiting for her.']],
    ['2025-12-18', '20:30', ['T: She played the carol for her granny tonight. Not a dry eye.', 'S: That\'s what it\'s for.']],
    // DECISIVE: the promise of 14 January 2026.
    [PROMISE_DATE, '19:40', ['T: Hi Siobhan, is Róisín going in for the Feis this year? She is dying to do it.', `S25: ${PROMISE}`, 'T2: Brilliant, thank you. She\'ll be thrilled.']],
    ['2026-02-12', '17:10', ['T: She is on the mend. The fiddle came out of its case tonight.', 'S: Good. No rush on it. I\'ll see her at the next lesson.']],
  ],
  cormac: [
    ['2025-01-13', '16:30', ['T: Hall is open, heaters on.', 'S: On my way.']],
    ['2025-02-10', '16:50', ['T: Three new juniors tonight, I\'ll bring them to you at five.', 'S: Grand.']],
    ['2025-03-24', '17:05', ['T: Killian is in for the strings on Thursday, I\'ve told the hall.', 'S: Good.']],
    ['2025-04-05', '13:20', ['T: Piano is on the floor. Chairs are out.', 'S: You\'re a marvel. There in ten.']],
    ['2025-04-05', '22:30', ['T: Well done tonight. Best spring concert yet.', 'S: They played out of their skins. Thank you for everything behind it.']],
    ['2025-06-15', '19:20', ['T: Stands are back in the store. Go home.', 'S: Going.']],
    ['2025-09-06', '09:40', ['T: Fourteen for audition this morning, nine this afternoon.', 'S: Send them in pairs.']],
    ['2025-10-06', '16:45', ['T: Caretaker is late, hall is locked.', 'S: I\'ll take the juniors in the small room till he comes.']],
    ['2025-11-08', '17:10', ['T: She says the seniors are the best youth strings she has heard this year.', 'S: Don\'t tell them till after Christmas.']],
    ['2025-12-13', '13:40', ['T: Tickets are sold out.', 'S: Put chairs along the wall.']],
    ['2026-01-12', '16:35', ['T: Back at it. Heaters are on.', 'S: Happy new year. On my way.']],
    ['2026-02-23', '21:55', ['T: Good rehearsal. The overture is nearly there.', 'S: Nearly. Letter F is still a swamp.']],
    ['2026-03-02', '16:40', ['T: I have the new cello from Ivor in the van.', 'S: Leave it by the piano, I\'ll tune it before the juniors.']],
  ],
  tomas: [
    ['2025-01-17', '12:45', ['T: Tea in my room? I have the good biscuits.', 'S: Two minutes.']],
    ['2025-02-11', '15:40', ['T: Are we in the staff room or the library for this?', 'S: Staff room. Save me a seat near the door.']],
    ['2025-03-26', '18:50', ['T: Paint is still wet on the stage left flat. Warn the band.', 'S: Warned.']],
    ['2025-05-30', '13:05', ['T: Last day. We made it.', 'S: We did. Mind yourself over the summer.']],
    ['2025-09-09', '15:42', ['T: The agenda has eleven items.', 'S: God help us.']],
    ['2025-10-09', '18:35', ['T: Your room looks well. Who tidied it?', 'S: Three first years and the fear of God.']],
    ['2025-11-21', '11:15', ['T: Poster is up. The fifth year wants it framed.', 'S: Frame it.']],
    ['2026-02-12', '22:20', ['T: Good show. The band was tight.', 'S: The sets were better than the script.']],
  ],
  aisling: [
    ['2025-01-29', '13:10', ['T: Choir at lunch tomorrow, can I have the room?', 'S: It\'s yours.']],
    ['2025-03-11', '15:38', ['T: Bring your diary to the meeting, they\'re doing dates.', 'S: I have it.']],
    ['2025-04-10', '19:05', ['T: Choir are lined up and green in the face.', 'S: Send them on. They\'ll be grand.']],
    ['2025-09-22', '11:20', ['T: Ronan wants the choir for the open night??', 'S: Ten minutes at a quarter past seven. You\'ll be marvellous.']],
    ['2025-10-09', '19:40', ['T: They didn\'t fall off the risers.', 'S: They sang in tune as well. Well done.']],
    ['2025-12-19', '12:10', ['T: Carols done. I\'m going home to lie down.', 'S: Happy Christmas, Aisling.']],
    ['2026-02-09', '08:30', ['T: Can you cover my first class? Car won\'t start.', 'S: Yes. Send work if you can, I\'ll sing with them if you can\'t.']],
    ['2026-03-05', '16:05', ['T: Band are asking what time they meet for the parade.', 'S: Half ten at the Fairgreen on the 17th. Uniform, no hats.']],
  ],
};

function buildMessages(rand) {
  const conversations = THREADS.map((key) => ({ id: convId(key), title: convTitle(key), participant_ids: [OWNER, P[key].id], archived: false }));
  const messages = [];
  for (const key of THREADS) {
    let n = 0;
    for (const [date, time, lines] of TALK[key]) {
      let clock = time;
      lines.forEach((line, i) => {
        const [, who, gap, text] = /^([ST])(\d*): ([\s\S]+)$/.exec(line);
        if (i > 0) clock = addMinutes(clock, gap ? +gap : rand.int(1, 4));
        const when = at(date, clock);
        n += 1;
        messages.push({
          id: `${convId(key)}-m${String(n).padStart(3, '0')}`, account_id: ACCOUNT, ...seeded(when), conversation_id: convId(key),
          author_person_id: who === 'S' ? OWNER : P[key].id, text, sent_at: when, received_at: when, read_by: [OWNER, P[key].id], retracted: false, attachments: [], edits: [],
        });
      });
    }
  }
  messages.sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at) || a.id.localeCompare(b.id));
  return { conversations, messages };
}

module.exports = { buildMessages, PROMISE, PROMISE_DATE, ACCOUNT };
