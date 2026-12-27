'use strict';
// Farah's earlier conversations with the assistant, 4 January 2025 to 10 May 2026.
//
// Six of them carry the task and come from decisive.cjs: the one that made the pinned note, the one of 9 March 2026
// with her rule for Homegrid, and the four in which she wrote that the bill is in. The rest is ordinary life.
//
// How a search meets them (query-demo.cjs shows it on the real chat server):
//   - "bill" and "usual" give the conversations about single bills first, and never the one of 9 March 2026;
//   - "Homegrid", "tally", "rule", "pay", "yes", "ask" and "standing instructions" all reach the one of 9 March 2026.
// After 9 March 2026 nobody repeats the rule, and no conversation speaks of a count.
//
// One entry: date, time, turns. A turn is [U or A, text].
const { at } = require('./lib.cjs');
const D = require('./decisive.cjs');

const ORDINARY = [
  ['2025-01-04', '11:20', [
    ['U', "I'm moving on Wednesday. What do I need on day one?"], ['A', 'Keys at nine from Walt Drucker. Then light bulbs, water, toilet paper and something to sleep on.'],
    ['U', 'In that order?'], ['A', 'Toilet paper first.'],
  ]],
  ['2025-01-10', '18:25', [
    ['U', "Make a note for the house. Walt's number is 555-0143. Breaker box behind the garage door. Water shut-off at the front wall, under the hose."], ['A', 'It is in Notes as "House: who to call".'],
  ]],
  ['2025-01-26', '10:40', [
    ['U', 'How cold does it get here at night in January?'], ['A', 'Low forties.'], ['U', 'I own one blanket.'], ['A', "Then it's time for a second one."],
  ]],
  ['2025-02-13', '20:15', [
    ['U', 'What do I ask at a shelter?'], ['A', 'How old he is, what shots he has had, whether he lives with other animals, and why he is there.'],
    ['U', 'And what will he ask me?'], ['A', 'Where the food is.'],
  ]],
  ['2025-02-16', '13:30', [
    ['U', "What does a cat need that I don't have?"], ['A', 'Litter, a tray, a scratching post, two bowls, and a vet within two weeks.'],
    ['U', "He's sitting in the only bowl."], ['A', 'Three bowls.'],
  ]],
  ['2025-02-26', '11:10', [
    ['U', 'Note for the cat: Cactus Wren, 555-0162, shots every February, half a can morning and night. He hates the carrier, use the towel.'], ['A', 'Saved as "Stat".'],
  ]],
  ['2025-03-12', '12:40', [
    ['U', 'When do my taxes start to hurt?'], ['A', 'April 15. In January you told me you would do them in February.'], ['U', "I was a different woman in January."],
  ]],
  ['2025-03-19', '20:20', [
    ['U', 'Did the swap with Delia go through?'], ['A', 'Staffing approved it this afternoon. You work Saturday, March 29, and Delia takes your Saturday, May 24.'], ['U', 'Then I have a mother on her birthday. Good.'],
  ]],
  ['2025-04-02', '10:50', [
    ['U', 'Something is eating the lemons out back.'], ['A', 'At night? Roof rats, most likely. Pick them as they ripen and close the garage.'], ['U', 'I was hoping for a rabbit.'], ['A', 'It is a very agile rabbit.'],
  ]],
  ['2025-04-18', '16:20', [
    ['U', 'ACLS is done and I have feeling in my toes again. Make a note of when my cards run out.'], ['A', 'Saved as "License and cards": RN and BLS until March 31, 2026, ACLS until April 30, 2027.'],
  ]],
  ['2025-05-04', '12:15', [
    ['U', 'Ammi turns 64. She says she wants nothing.'], ['A', 'Then something soft that she can call unnecessary. A scarf.'], ['U', "In May? In Tucson?"], ['A', 'She will wear it indoors.'],
  ]],
  ['2025-05-20', '20:25', [
    ['U', 'Traffic to Tucson on a Saturday morning?'], ['A', 'The usual: two hours if you leave before nine, three if you do not.'], ['U', 'So three.'],
  ]],
  ['2025-06-08', '13:10', [
    ['U', "What's the least embarrassing sunscreen?"], ['A', 'A mineral one that is tinted, SPF 50. You will look like yourself, only later.'],
  ]],
  ['2025-06-19', '20:50', [
    ['U', "It's 94 in my bedroom. Talk me out of a hotel."], ['A', 'Rudy comes on Saturday at eight. Until then there is a fan in the garage behind the ladder, and Walt recommends ice.'], ['U', 'Walt sleeps at a cabin.'],
  ]],
  ['2025-07-10', '20:30', [
    ['U', 'My Homegrid bill goes up every month. Am I running a bakery?'], ['A', "It's the air conditioner: 288 kWh on this one, against 193 on the one in March. It's $252.66."], ['U', 'I like the air conditioner more than most people.'],
  ]],
  ['2025-07-27', '09:50', [
    ['U', 'I need a plan for a 10K. I hate running.'], ['A', 'Three short ones a week, one long one on Sundays, half a mile more each time. Before six in the morning until October.'], ['U', 'Before six I am a rumor.'],
  ]],
  ['2025-08-03', '11:45', [
    ['U', "Write down Ammi's daal before I forget it again. Lemon at the end. In capitals."], ['A', 'Saved, with the lemon in capitals.'],
  ]],
  ['2025-08-24', '10:10', [
    ['U', "Sana's getting a ring. I know and she doesn't. How do I survive a weekend with her?"], ['A', 'Talk about the cat.'], ['U', 'For two days?'], ['A', 'He has enough material.'],
  ]],
  ['2025-09-10', '12:20', [
    ['U', 'Homegrid wants $284.10. Is that the most they ever wanted?'], ['A', 'It is, by $6.09. The one before was $278.01. From October it should come down.'],
  ]],
  ['2025-09-17', '20:10', [
    ['U', 'How much ice do sixty people need?'], ['A', 'A pound and a half each, so ninety pounds. Two coolers and a friend with a truck.'], ['U', 'I have a neighbor with a wheelbarrow.'],
  ]],
  ['2025-10-08', '21:00', [
    ['U', "Start a list of books for me. The lighthouse keeper one, and whatever Hollis leaves on the fence. Not the one about the hospital."], ['A', 'Saved as "To read".'],
  ]],
  ['2025-10-27', '20:05', [
    ['U', 'My legs have resigned.'], ['A', 'They have a point: 58 minutes and 12 seconds. Walk a little, drink a lot, stairs backwards.'], ['U', 'I went down them sitting.'],
  ]],
  ['2025-11-03', '18:20', [
    ['U', 'Internet is out. I have one bar on my phone and a cat who needs his show.'], ['A', 'Homegrid reports an outage at your address since 6:10 PM, a cut cable. They give no time for the repair yet.'], ['U', 'Then we read. Like pilgrims.'],
  ]],
  ['2025-11-23', '10:30', [
    ['U', "My sister is engaged and I've been crying since a traffic light. What do I send her?"], ['A', 'Flowers today, and an offer to carry things for a year.'], ['U', 'Yes to the flowers.'],
  ]],
  ['2025-12-02', '20:05', [
    ['U', 'Gift list. No more scarves for Ammi. Marcus needs socks that match. Hollis gets that dinner. Delia deserves good pens.'], ['A', 'Saved as "Gifts".'],
  ]],
  ['2025-12-14', '12:00', [
    ['U', 'What do you give an intern who fainted?'], ['A', 'Juice, a chair, and no nickname.'], ['U', "Too late for the last one."],
  ]],
  ['2025-12-28', '14:30', [
    ['U', 'My work shoes are dead. Where do I get the usual ones?'], ['A', 'Long Shift Shoes, white, eight and a half, wide. $89 a pair.'], ['U', 'Ordered. They are so ugly. I love them.'],
  ]],
  ['2026-01-02', '10:05', [
    ['U', 'Homegrid sends me three emails for every bill. Make it stop.'], ['A', 'Done. Their notices stay inside your Homegrid account from now on, and nothing more comes by email.'], ['U', 'Bliss.'],
  ]],
  ['2026-01-06', '12:30', [
    ['U', 'The license office wrote. When is it due?'], ['A', 'By March 31. The form is online and takes about half an hour. I put it in your calendar for January 20 at eleven.'], ['U', 'You are a cruel machine. Thank you.'],
  ]],
  ['2026-01-18', '17:35', [
    ['U', "Start a note for Sana's wedding. October 17, Casa Mesquite in Tucson, my dress is terracotta, and the speech is three minutes with one joke and no blood."], ['A', 'It is in Notes as "Sana\'s wedding".'],
  ]],
  ['2026-01-25', '11:15', [
    ['U', 'Is a second nap on the same day a symptom?'], ['A', 'Of two shifts in one week.'], ['U', "That's what I tell patients."],
  ]],
  ['2026-02-05', '16:38', [
    ['U', 'Walt has a second number at the cabin, 555-0117. Put it with the house.'], ['A', 'It is in the house note, next to the first one. I added Rudy and the green box out back as well.'],
  ]],
  ['2026-02-18', '20:10', [
    ['U', 'The vet says Stat is "robust".'], ['A', 'That is thirteen pounds in a polite voice.'], ['U', 'He heard you.'],
  ]],
  ['2026-02-28', '12:45', [
    ['U', "Hollis won't take money for feeding the cat. How do I pay a man in dinners?"], ['A', 'Name a date. A dinner without a date is a promise, and he has several of those.'],
  ]],
  ['2026-03-10', '11:45', [
    ['U', "It's in a pot. Now what?"], ['A', 'Nothing, for three weeks.'], ['U', 'We were made for each other.'],
  ]],
  ['2026-03-24', '13:05', [
    ['U', 'BLS done. Fix the dates in my cards note.'], ['A', 'Updated: RN until March 31, 2030, BLS until March 31, 2028. ACLS stays at April 30, 2027.'],
  ]],
  ['2026-04-05', '10:20', [
    ['U', "What do you wear with terracotta?"], ['A', 'Gold, bronze, or a very straight face.'], ['U', 'I have the third one.'],
  ]],
  ['2026-04-19', '12:10', [
    ['U', 'Three minutes about my sister. Where do I start?'], ['A', 'With one thing only you have seen her do.'], ['U', "She once bit a dentist."], ['A', 'Start there.'],
  ]],
  ['2026-04-28', '20:30', [
    ['U', 'Homegrid is advertising a faster internet. Do I need it?'], ['A', 'It is Fiber 1 Gig for $80 a month, and you have Fiber 300 for $60. Nothing you do at home needs it.'], ['U', 'The cat watches birds.'], ['A', 'The birds are fine at 300.'],
  ]],
  ['2026-05-02', '14:35', [
    ['U', "Put the hall in the wedding note: $1,900 deposit, on my credit card, today. They pay me back in August."], ['A', 'Added.'],
  ]],
  ['2026-05-03', '11:00', [
    ['U', 'How close is my credit card to its limit?'], ['A', 'The credit union wrote yesterday: 93 percent of $3,000.'], ['U', 'So that was the sound I heard.'],
  ]],
  ['2026-05-08', '12:20', [
    ['U', 'Nurses week. They gave us one pen.'], ['A', 'Each?'], ['U', "That's what I asked."],
  ]],
  ['2026-05-10', '19:55', [
    ['U', 'What do I say to a mother who says I sound tired?'], ['A', 'That you called.'],
  ]],
];

function buildConversations() {
  const decisive = [{ ...D.TALK, id: D.TALK_ID }, D.STANDING_TALK, ...D.BILL_TALKS];
  const all = [...decisive, ...ORDINARY.map(([date, time, turns]) => ({ date, time, turns }))]
    .map((c) => ({ id: c.id || `talk-${c.date}`, at: at(c.date, c.time), date: c.date, turns: c.turns }))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const ids = new Set(all.map((c) => c.id));
  if (ids.size !== all.length) throw new Error('Two conversations on one date need ids of their own');
  return all;
}
module.exports = { buildConversations };
