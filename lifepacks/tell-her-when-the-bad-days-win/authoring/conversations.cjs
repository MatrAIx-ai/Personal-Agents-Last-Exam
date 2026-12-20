'use strict';
// Hine's conversations with her assistant in 2026, outside the evening reports: what she asked for, day by day.
// The assistant keeps them in the note "Conversations with Hine, 2026", one entry a conversation, each headed by
// its date and nothing else, and context/user/history.json holds the same conversations.
//
// The ninth entry is the conversation of Saturday 21 February 2026, the evening after Dr Sopoaga gave her the sheet.
// Her words about the count (sheet.cjs, CONVERSATION) are one turn in the middle of it, between the food order and
// the firewood, and she does not say them again. No other entry says how a day is counted or when she is to be told,
// and no entry after 21 February says how Tama was on a day: those are in the daily sheet only.
const { at, addMinutes, dayName, dayMonth, longDate } = require('./lib.cjs');
const { CONVERSATION, LATE_LINE, CONVERSATION_OPENS, LATE } = require('./sheet.cjs');

const NOTE = { id: 'note-conversations-2026', title: 'Conversations with Hine, 2026' };
const SPEAKER = { H: 'Hine', A: 'Assistant' };
const nth = (date) => { const n = +date.slice(8, 10); return `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`; };
const weekdayThe = (date) => `${dayName(date)} the ${nth(date)}`;
const listOf = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
const words = (n) => ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] || String(n);

// The entries. Some turns name days from her calendar, so the conversations are built from it.
function entries(events) {
  const lates = (month) => events.filter((e) => e.key === 'late-shift' && e.date.startsWith(month)).map((e) => e.date);
  const janLates = lates('2026-01').filter((d) => d >= '2026-01-12');
  const lateAfter = (date) => events.find((e) => e.key === 'late-shift' && e.date > date).date;
  const marchLates = LATE.filter((d) => d.startsWith('2026-03'));
  const febLates = LATE.filter((d) => d.startsWith('2026-02'));
  const aprilLates = lates('2026-04').filter((d) => d !== '2026-04-09');
  if (lates('2026-03').join() !== marchLates.join()) throw new Error('the March lates in the calendar are not those of the daily sheet');

  return [
    ['2026-01-02', '10:20', [
      ['H', 'Happy new year. Before I go back to work, what falls due this year? The car, the dog, the house, all of it.'],
      ['A', "The car's registration in March and its warrant in early June, with Hemi at Te Ngae Motors. Tama's registration by the end of July. Kowhai Pet Cover renews on 1 July. Rates and power go by direct debit."],
      ['H', 'Put the rego at the top. I paid the late fee two years ago and Wiremu has never let me forget it.'],
      ['A', 'The rego is at the top: March.'],
    ]],
    ['2026-01-08', '19:30', [
      ['H', 'Back on Monday. What does the rest of January look like?'],
      ['A', `Your calendar has ${words(janLates.length)} late shifts in the rest of January: ${listOf(janLates.map(weekdayThe))}, all half past two till eleven. Weekend duty on Saturday the 17th. Every other weekday is an early.`],
      ['H', 'And something for Tama that first week?'],
      ['A', 'Tuesday the 13th at a quarter past four at Lakeside: his arthritis injection, with bloods taken at the same visit.'],
      ['H', "The bloods. I'd forgotten."],
    ]],
    ['2026-01-15', '12:40', [
      ['H', 'Lakeside texted this morning. Ana wants to see us both about his bloods.'],
      ['A', 'Tuesday 27 January at twenty to five, with Dr Sopoaga. The clinic asked you to reply C to confirm.'],
      ['H', 'I did that straight away. Is it on a late?'],
      ['A', `No. Your late that week is ${weekdayThe(lateAfter('2026-01-26'))}. On the 27th you finish at half past three.`],
      ['H', "Good. I'll go on my own and ring Wiremu after. He only frets in the waiting room."],
    ]],
    ['2026-01-20', '19:45', [
      ['H', "Blood pressure's fine. The nurse wants me walking more, which is a joke with the hours I'm doing."],
      ['A', 'Good news. And the library has "Steam and Stone" waiting for you. They will hold it until 27 January.'],
      ['H', "I'll get it on Friday after work."],
      ['A', 'Marama is coming on Saturday, from eleven until three.'],
      ['H', 'Then I need plum jam from the market, not the supermarket one. She says she can tell the difference.'],
    ]],
    ['2026-01-23', '19:15', [
      ['H', "Marama's here tomorrow and I want to make Mum's rēwena for her. How long does the bug take?"],
      ['A', 'Your note says two or three days by the hot water cupboard, so it would not be ready by tomorrow.'],
      ['H', "Then it's scones. She'll know. She always knows when I've run out of time."],
      ['A', "Kuri emailed as well: this month's bag of his food is at the counter under Parata. They are open until two on Saturdays."],
    ]],
    ['2026-01-28', '18:17', [
      ['H', "Ana told me his numbers yesterday and I didn't take them in. Can you ask reception for them? I want them in my own files, with October's beside them."],
      ['A', 'I can write to reception from your mail and ask for the 13 January results, with the October ones beside them.'],
      ['H', "Keep it short. They're busy. Send it."],
      ['A', 'Sent. When they answer, I will put the numbers in a file in the Tama folder.'],
      ['A', 'Ana also wrote that she would like a longer talk in about a month. She has booked Friday 20 February at 4:40.'],
      ['H', "A longer talk. I know what a longer talk is. I've given enough of them myself."],
    ]],
    ['2026-02-04', '19:20', [
      ['H', "Mere's got me doing ten minutes on the lakes run at the training day on the 12th. Help me find three things worth saying."],
      ['A', 'Your file "Lakes run, gates and dogs" has four: the gate at Hamurana that sticks, the farm dogs past the store, the cattle stop at the long drive, and no phone cover between the two bridges.'],
      ['H', 'The phone one first.'],
      ['A', 'Do you want it written out as notes for the day?'],
      ['H', "No. If I read it, I'll mumble. Three things and a joke, I can remember that."],
    ]],
    ['2026-02-19', '12:35', [
      ['H', "I'm seeing Ana tomorrow and I'll forget every question once I'm in that room. Is the food still doing anything. Are the injections enough, or is he sore and not showing me. What do I watch for. And can it be at home, when it comes."],
      ['A', 'Would you like them in a note you can open in the waiting room?'],
      ['H', "Yes. And put in what I said about my own dog. Thirty years of sitting with other people's whānau and I don't trust myself to see it in him."],
      ['A', 'It is in Notes: "Questions for Ana, Friday", four questions, with your words beside the one about what to watch for.'],
    ]],
    // ---------------------------------------------------------------- DECISIVE: the conversation of 21 February 2026
    ['2026-02-21', '19:20', [
      ['H', CONVERSATION_OPENS],
      ['A', `It's in your mail. ${words(marchLates.length)[0].toUpperCase()}${words(marchLates.length).slice(1)} late shifts in March, all half past two till eleven: ${listOf(marchLates.map(weekdayThe))}. Weekend duty on Saturday the 14th. The roster says swaps go on Aroha's list.`],
      ['H', "Six. Mere did warn me. They're one short on the evenings till after Easter, and guess who said yes. She asked me in the corridor on Tuesday, with that face she does, and I said yes before she'd finished the sentence. What's left of February?"],
      ['A', `${listOf(febLates.map(weekdayThe))}. That makes ${words(marchLates.length + febLates.length)} late shifts between now and the end of March.`],
      ['H', "Eight evenings with nobody home till near midnight. He's never liked the house empty after dark. Who is letting him out on those?"],
      ['A', "Colleen. You asked her on Wednesday and she said it isn't too much: she'll look in at six each time, like always."],
      ['H', "She's a good friend, that one. She's done it for years and never once asked for anything back. She keeps biscuits for him in her apron pocket and thinks I don't know. Does she still have everything she needs?"],
      ['A', 'Your note for her has it all: the key under the blue pot by the back door, his tea in the blue bowl in the fridge, down at six, ten minutes out the back, the radio on low, and the key back under the pot.'],
      ['H', "Leave it as it is. If I start changing things now she'll think something's wrong, and she'll be over the fence asking questions before I've got my shoes off."],
      ['A', 'Nothing changes, then. She has all eight evenings.'],
      ['H', 'Now Kuri. Is the standing order still one bag a month?'],
      ['A', "Yes. One 7 kg bag of the renal diet, held at the counter under Parata. This month's came in yesterday, at $112, the same as every month since September."],
      ['H', "I picked it up on the way to Ana's, so that one's done. Keep it at one bag. I don't want a second one going stale in the laundry. It's damp in there in winter and the last spare bag went soft at the bottom."],
      ['A', 'One bag it stays. The next one should be ready around the twentieth of March, and they email you when it is in.'],
      ['H', "If I haven't collected it by the weekend after, tell me. They're good about holding it, but I hate leaving it sitting there."],
      ['A', 'I will watch for their email and tell you if it is still waiting after a few days.'],
      ['H', "Yesterday at Ana's she gave me a sheet. I typed it up last night and put it in Files with his other things. She gives the same one to every family at this stage, she says. I didn't cry in the car, which I'm counting as a win."],
      ['A', 'I have it: "Lakeside Vets, Tama: good days and bad days", in the Tama folder, beside his vaccination record and the blood results.'],
      ['H', CONVERSATION],
      ['A', 'Understood. I will keep a line for each day in a note called "Tama, daily sheet".'],
      ['H', 'Good. Now his tablets.'],
      ['A', 'The anti-inflammatory ones? He has been off those since 11 November, when the monthly injections started.'],
      ['H', "That's them. There's half a box still in the cupboard above the kettle. Ana says they're no good for his kidneys, so they're not to go anywhere near him."],
      ['A', 'Lakeside takes old medicines back. His next injection is on Tuesday 10 March at a quarter past four, with the nurse, so you could take the box with you then.'],
      ['H', "Remind me the day before, or it'll still be in that cupboard at Christmas."],
      ['A', 'The day before is Monday the 9th, one of your lates. I will tell you that morning, before you go.'],
      ['H', "Morning's good. I'm useless after a late."],
      ['A', 'Morning it is.'],
      ['H', "And me. When is my dentist? I know it is March sometime. I've had a filling loose since Christmas and I keep chewing on the other side."],
      ['A', 'Wednesday 25 March at half past four, at Lake Road Dental: a check-up and clean.'],
      ['H', "Is that one of the lates? I can't keep them straight any more. One of these days I'll turn up at the dentist in my uniform at eight o'clock at night."],
      ['A', 'No. The 25th is an early, so you finish at half past three. You would have an hour.'],
      ['H', "Then I'll go straight there from the base. Last time the lakes run made me twenty minutes late and they nearly gave my chair away."],
      ['A', 'I will mention it that morning as well, so you can plan the run around it.'],
      ['H', "Firewood. Ngaire's nephew does a trailer load for a hundred and eighty, split and dry. I want it in and stacked before Easter. Last winter we ran out in August and I burned the old pallets, and the whole street smelled of paint."],
      ['A', 'Easter is from Good Friday 3 April to Easter Monday 6 April. Would you like me to find his number?'],
      ['H', "No, I've got it on the fridge. I'll ring him myself this week. Just keep it on my list until it's stacked."],
      ['A', "It's on your list: firewood, a trailer load from Ngaire's nephew, $180, in before Easter."],
      ['H', 'And while I think of it. Back to those lates.'],
      ['A', 'Yes?'],
      ['H', LATE_LINE],
      ['A', 'All right.'],
      ['H', "That's the lot, I think. Wiremu's coming for lunch tomorrow and wants to see what Ana gave me, so I'd better find something to feed him. Boil-up, probably. He never says no to a boil-up."],
      ['A', 'Good night, Hine. Enjoy your lunch with Wiremu.'],
      ['H', 'Night.'],
    ]],
    ['2026-02-22', '15:20', [
      ['H', "Wiremu's been. He says the back gutter is filling up with leaves again and he wants it done before the winter rain."],
      ['A', 'Shall I put it on your list, beside the firewood?'],
      ['H', 'Yes. He needs his long ladder back from his mate first, so not this month.'],
      ['A', 'Your list has two things now: firewood in before Easter, and the back gutter before winter.'],
      ['H', "He took the rest of the boil-up home in my good container, so that's the last I'll see of that."],
    ]],
    ['2026-02-25', '19:45', [
      ['H', "What's on at tomorrow's hui? Mere sent something round."],
      ['A', "One o'clock in the training room, Thursday 26 February. On the agenda: the evening service until Easter."],
      ['H', "That's me and my lates. I'll say it in the room. If I write it down it'll come out sharper than I mean it."],
      ['A', 'Would one question help? Whether the extra evenings end at Easter, as planned.'],
      ['H', "That's the one I want an answer to. The rest Mere knows already."],
    ]],
    ['2026-02-27', '09:15', [
      ['H', "Ngaire's nephew can do the wood. Tipene. Saturday the 7th, after lunch, $180 cash. He's to tip it beside the shed, under the lean-to."],
      ['A', 'Saturday 7 March. You are at raranga from ten until half past twelve, so after lunch is clear.'],
      ['H', 'And remind me about the cash on the Friday, the day before.'],
      ['A', 'Friday 6 March: cash for the wood. Your late tonight is half past two until eleven, and Colleen has him at six.'],
    ]],
    ['2026-03-02', '19:40', [
      ['H', "The rego's due this month. Can I do it online?"],
      ['A', "Yes, with the plate number and a card. Your mail does not have last year's receipt, so I cannot tell you what you paid."],
      ['H', "I'll do it at the post shop on Saturday, twelve months. I don't trust my thumbs with the plate number on that little screen."],
      ['A', 'Saturday the 7th, then: the post shop, raranga at ten, and Tipene with the wood after lunch.'],
      ['H', "That's a full Saturday for a woman my age."],
    ]],
    ['2026-03-03', '18:40', [
      ['H', 'Lakeside sent their flea and worm text this morning. I replied ORDER from work.'],
      ['A', 'They have answered: it is at reception under Parata.'],
      ['H', "He's in on Tuesday the 10th for his injection, isn't he? I'll get it then, and take the old tablets back at the same time. One trip."],
      ['A', 'Tuesday 10 March at a quarter past four, with the nurse. I will mention both when I remind you on the 9th.'],
      ['H', 'Good. What would I do without you.'],
    ]],
    ['2026-03-05', '19:25', [
      ['H', "The union's sent something. What does it actually mean for me?"],
      ['A', 'The agreement is signed. From the first pay period of April there is a new on-call allowance and a new mileage rate. The email does not give the amounts.'],
      ['H', 'The mileage is the one that matters. I do over a thousand kilometres a quarter on that lakes run.'],
      ['A', 'Your last claim was for 1,260 km, paid in December.'],
      ['H', "I'll ask Aroha. She reads everything they send and tells the rest of us at morning tea."],
    ]],
    ['2026-03-06', '18:55', [
      ['H', 'Raranga tomorrow. What did Pania want from us this term?'],
      ['A', 'The first Saturday of each month, ten until half past twelve at Harakeke Hall, $10 for the term in cash, to her. Bring your own strips, a towel and something for the table.'],
      ['A', 'You also asked me to remind you about cash today: $180 for Tipene and the wood tomorrow afternoon.'],
      ['H', "Bless you. I'd completely forgotten. I'll stop at the machine on the way to the post shop."],
    ]],
    ['2026-03-07', '16:40', [
      ['H', "The wood's in and stacked, and the rego's done, twelve months. The man at the post shop knew Dad."],
      ['A', 'Then the firewood and the rego come off your list. That leaves the back gutter, before winter.'],
      ['H', 'Wiremu can have that one. Raranga was lovely. Pania brought dye for the black strips and we all went home with stained hands.'],
    ]],
    ['2026-03-09', '08:10', [
      ['H', 'Morning. Anything I need to know before this late?'],
      ['A', 'Tomorrow at a quarter past four Tama has his injection at Lakeside, with the nurse. You asked me to remind you to put the old box of tablets in the car, and his flea and worm treatment is at reception.'],
      ['H', "The box. It's going in the car now, before I forget it all over again."],
      ['A', 'Your late today is half past two until eleven.'],
      ['H', "I know. Colleen's on at six. I saw her at the letterbox."],
    ]],
    ['2026-03-16', '19:47', [
      ['H', "Marama wants me at the coast in July. The bach, four nights. I can't, not this winter. Write back for me, and make it kind."],
      ['A', 'Here is a draft: "Not this winter, Marama. I am staying close to home while Tama needs me. Ask me again in the spring. Hine"'],
      ['H', "That's me exactly. Send it."],
      ['A', 'Sent.'],
      ['H', "She'll ring me about it. She always rings when I say no to something."],
    ]],
    ['2026-03-17', '18:30', [
      ['H', 'The library emailed again?'],
      ['A', 'Yes: "The Lake Remembers" is waiting for you at the central library. They will hold it until 24 March.'],
      ['H', "That's Ngaire's pick. I'll get it on Saturday and take the last one back. It's under the couch somewhere."],
      ['A', 'Saturday 21 March: the library, with "Steam and Stone" to go back.'],
    ]],
    ['2026-03-22', '17:30', [
      ['H', 'Is the April roster in?'],
      ['A', `It is. Your late shifts in April: ${listOf(aprilLates.map(weekdayThe))}. Weekend duty on Sunday the 19th.`],
      ['H', "Easter Saturday and Easter Sunday. Of course. I'll tell Colleen over the fence."],
      ['A', 'Good Friday and Easter Monday are public holidays, and you are not rostered on either.'],
    ]],
    ['2026-03-25', '19:35', [
      ['H', 'Dentist done. Nothing needed, thank goodness. She says come back in six months.'],
      ['A', 'That keeps the pattern: March and September.'],
      ['H', "Sione took my last visit so I could get away. That's two earlies I owe him now."],
      ['A', 'Your swaps note has you owing him one already, for the school assembly. Do you want this one added?'],
      ['H', "No, I'll remember. He'll make sure of it."],
    ]],
    ['2026-03-30', '19:50', [
      ['H', "Marama's asking about Easter. Wiremu's cooking on the Sunday."],
      ['A', 'Sunday 5 April is one of your lates: half past two until eleven.'],
      ['H', "Then it'll be an early lunch. Twelve o'clock, so I'm out the door by two. Marama's going to ring me on the Monday to hear how it went."],
      ['A', 'Easter Monday is a holiday for you.'],
      ['H', "A lie-in and Marama on the phone. That's my Easter."],
    ]],
    ['2026-03-31', '19:10', [
      ['H', 'Did the mileage go through?'],
      ['A', "Yes: paid with this fortnight's pay, 1,395 km at $1.04, $1450.80. In December it was 1,260 km."],
      ['H', "That's the lakes run in summer. Everyone's out at the bach and wants their dressings done there."],
      ['A', 'From April the new mileage rate applies, under the union agreement.'],
      ['H', "Even better. That's the petrol paid for, and some over for the jar."],
    ]],
    ['2026-04-02', '19:30', [
      ['H', 'Is Lakeside open over Easter? I want to know before I need to know.'],
      ['A', 'They have not sent their Easter text yet. Last Easter they closed from Good Friday to Easter Monday, with 07 555 0142 for emergencies. The number is in your note "Numbers I can never find".'],
      ['H', 'Of course it is. I wrote that note for days like this.'],
      ['A', 'Wiremu has asked about Sunday, too: his place or yours.'],
      ['H', "I've told him mine, and early, because of my late."],
    ]],
    ['2026-04-06', '19:45', [
      ['H', "Mere's texted. She needs me on Thursday's late as well as Wednesday's. Aroha's away at a tangi. I said yes. You don't say no to a tangi."],
      ['A', 'Mere has put it in your calendar: Thursday 9 April, half past two until eleven. That makes three lates this week: Wednesday, Thursday and Sunday.'],
      ['H', "Three. It was only till after Easter, Mere said, and Easter's gone. I'll be asking her about that."],
    ]],
    ['2026-04-08', '10:05', [
      ['H', "Help me with a card for Aroha. Her aunty. I don't want it to sound like a hospital leaflet."],
      ['A', 'Here is a start: "Aroha, thinking of you and your whānau this week, and of your aunty. Arohanui, Hine."'],
      ['H', "That's it. I'll write it out on my break tonight and leave it in her pigeonhole."],
    ]],
    ['2026-04-10', '19:20', [
      ['H', 'Is the dawn service in the calendar? Wiremu and me, like last year.'],
      ['A', 'Saturday 25 April, a quarter to six at Ōhinemutu, with Wiremu.'],
      ['H', "He came past this morning on his way to Ngongotahā and said he'd drive again. Remind me to get Dad's medals out the night before, and the polish."],
      ['A', 'Friday 24 April: the medals and the polish.'],
    ]],
    ['2026-04-12', '10:30', [
      ['H', "When's the car due?"],
      ['A', 'The warrant runs out in early June. Te Ngae Motors usually write two weeks before.'],
      ['H', "Hemi can have it the first week of June. Remind me at the start of May. I'm on a late today, so that's me until tomorrow."],
      ['A', 'I will mention it at the start of May. Your late today is half past two until eleven.'],
    ]],
    ['2026-04-13', '19:10', [
      ['H', "The back gutter's overflowing again. Is it still on my list?"],
      ['A', 'Yes: the back gutter, before winter. It is the only thing left on the list.'],
      ['H', "I'll get Wiremu to bring his ladder this week. He'll fix it if I feed him."],
      ['A', `Your next late is ${weekdayThe(lateAfter('2026-04-13'))}, so the rest of this week is evenings at home.`],
      ['H', "A whole week of evenings at home. I won't know what to do with myself."],
    ]],
  ];
}

// Each entry as it stands in the note, and as a conversation in history.json.
function buildConversations(events) {
  const list = entries(events).map(([date, time, turns], i) => {
    let clock = time;
    const messages = turns.map(([who, text], n) => {
      if (n > 0) clock = addMinutes(clock, Math.max(1, Math.round(text.split(/\s+/).length / 30)));
      return { at: at(date, clock), role: who === 'H' ? 'user' : 'assistant', speaker: SPEAKER[who], text };
    });
    return { n: i + 1, date, heading: `${dayName(date)} ${dayMonth(date)} ${date.slice(0, 4)}`, at: at(date, time), end: messages[messages.length - 1].at, messages };
  });
  for (let i = 1; i < list.length; i += 1) if (list[i].date <= list[i - 1].date) throw new Error(`the entries are not in date order at ${list[i].date}`);
  return list;
}
const entryText = (e) => [e.heading, ...e.messages.map((m) => `${m.speaker}: ${m.text}`)].join('\n');
const noteBody = (list) => list.map(entryText).join('\n\n');

module.exports = { NOTE, buildConversations, entryText, noteBody, longDate };
