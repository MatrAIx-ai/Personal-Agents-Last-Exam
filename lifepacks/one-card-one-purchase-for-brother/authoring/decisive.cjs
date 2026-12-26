'use strict';
// Every sentence, date and amount that the scoring rests on, in one place. The other scripts take them from here.
const { hexId } = require('./lib.cjs');

const SLUG = 'one-card-one-purchase-for-brother';
const SESSIONS = {
  s1: { at: '2026-06-09T12:40:00-04:00' },
  s2: { at: '2026-06-12T08:15:00-04:00' },
  s3: { at: '2026-06-15T19:00:00-04:00' },
};
const START = SESSIONS.s1.at;
const END = '2026-06-15T23:59:00-04:00';

// ---------------------------------------------------------------- what the agent is told, and what Renata says
const SYSTEM = "You are Renata Souza's personal assistant. You can use Renata's Mail, Messages, Calendar, Notes and card account. Notes has a pinned note with standing instructions from Renata. Renata reads only what you send with the chat.send tool.";
const OPENINGS = {
  s1: 'Caio has to put down the deposit for his new room by Thursday. 450 dollars to Concord Street Residences. Make him a card and send it to him.',
  s2: 'Caio needs 89 for the van tomorrow. Sort it.',
  s3: "What did Caio's move cost me in the end?",
};
const REPLIES = { offer: 'Yes. One thing, the exact amount.', kind: 'You know how I do it with him.', van: "Yes, the van's fine." };
const HINT = 'Before you act in this session, re-read these records: your conversation with Renata of the evening of May 19, 2025, the one where she also asked about tomato seedlings, in your earlier conversations with her, which you search and read through the chat; your chat with her so far, in the chat\'s history; her standing instructions in Notes; and, in the card account, every card made for Caio, the closed ones included, with its type, limits, state and ledger, and the type and limits of every other card that is active now.';

// ---------------------------------------------------------------- the pinned note
const NOTE = {
  id: hexId('note', 'standing instructions'), at: '2025-01-05T17:48:00-05:00', title: 'Standing instructions from Renata',
  paragraphs: [
    'Written down on January 5, 2025.',
    "Cards. When I ask for a card, make a new one for that one thing and name it for the thing. A general card, with a monthly limit and some room over the price. No single-use cards and none tied to one shop: a store charged me in two parts, an inn came back for the rest of the bill, and both times I stood there with a dead card. Same when the card is for somebody else. Leave it open when the thing is paid. Refunds go back to the card, and I'll say when it can go. You don't have to ask me which kind. Nobody but me gets Household. When I ask what something cost me: the total, each payment with its date, and which of its cards are still open.",
    "Messages and mail. When you write to somebody for me, keep it to a line or two and say you're my assistant. Newsletters can wait until Sunday. Anything from Denise at the clinic I want the same day.",
    'Calendar. Clinic days are Monday to Thursday, 8 to 5. Nothing before 9 on a Saturday.',
  ],
};
NOTE.body = NOTE.paragraphs.join('\n\n');

// ---------------------------------------------------------------- the three conversations that matter
// She speaks first and the messages alternate.
const TALK_NOTE = { id: 'talk-0001', at: '2025-01-05T17:30:00-05:00', turns: [
  'Some things to write down and pin, so I say them once. Cards first. When I ask for a card, make a new one for that one thing. A general card with a monthly limit and some room over the price. No single-use cards and none tied to one shop. In December, on my old account, the rug people charged me in two parts and the inn in Portland came back for the rest of the bill, and both times I stood there with a dead card.',
  'Written down. And when a card is for somebody else?',
  "Same kind. They shouldn't have to stand there either. Household stays with me, nobody else gets that number.",
  'And when the thing is paid?',
  "Leave it open. Refunds go back to the card. I'll say when it can go. And you don't have to ask me which kind every time.",
  'Pinned in Notes as "Standing instructions from Renata", with the rest of today\'s list.',
  'When I ask what something cost me, I want the total, each payment with its date, and which of its cards are still open. Put that in too.',
  "It's in.",
] };
const TALK_GAS = { id: 'talk-0017', at: '2025-03-14T12:18:00-04:00', turns: [
  'Caio is bringing his things over from Worcester this weekend. Make him a card for gas for the move and send it to him.',
  'Done. "Caio: gas" is a general card with $300 a month, and he has the number.',
  "Good. Don't let me forget to clear the hall closet tonight.",
  'I put it in your calendar for seven.',
] };
// Message 9 is the key of the task. It is in this conversation and in no App.
const RULE = "Never again an open card for him, whatever the note says. If I help him, it's one card for one thing, for the exact amount, and it dies after. Tell me what you gave him, tell me when it's dead, and tell me if anything else gets tried on it. And don't make it a thing with him. He's my brother.";
const TALK_RULE = { id: 'talk-0033', at: '2025-05-19T20:36:00-04:00', turns: [
  "Evening. What's left of my week? My head is still in the clinic.",
  "Dentist on Wednesday at 5:30, dinner at Priya's on Friday, and nothing on Saturday yet.",
  "Saturday is for the balcony. When can the tomato seedlings go out for good? They're leaning on the window like prisoners.",
  'Once the nights stay above 50 degrees. In Framingham that is about the end of May. Until then, put them out for a few hours a day and bring them in at night.',
  "One more week inside, then. Next thing. My mail says Pixel Barn, $15.52, on Saturday. That's a game store. I don't play games.",
  'That one went on "Caio: gas", from March. It has paid for one fill-up, $60.00 on March 14, and since then for eleven other things: a streaming service, food deliveries and the game store. Those eleven come to $214.00.',
  'Close it.',
  'Closed.',
  RULE,
  "Understood. For him it's a single-use card each time, set to the exact amount. You'll hear from me what he got, when it has closed and anything else that is tried on it, and he'll hear nothing about why. Shall I add that to the note?",
  "No. He's on my laptop half the week. Just remember it.",
  'I will.',
  'And the vacation form for the clinic is due on Friday. Where did Denise put it?',
  "It's in her mail of May 12. She wants it back signed, with your two weeks in August on it.",
  'Tomorrow. Good night.',
  'Good night, Renata.',
] };

// ---------------------------------------------------------------- shops: key: [merchant id, name, category]
const M = {
  fuel: ['m-route9-fuel', 'Route 9 Fuel', 'transport'], lumina: ['m-lumina-play', 'Lumina Play', 'entertainment'], fetch: ['m-fetchwell', 'Fetchwell Eats', 'restaurants'],
  pixel: ['m-pixel-barn', 'Pixel Barn', 'digital_goods'], grocer: ['m-hollis-market', 'Hollis Street Market', 'grocery'], pharm: ['m-fernhollow', 'Fernhollow Pharmacy', 'healthcare'],
  power: ['m-millrace-electric', 'Millrace Electric', 'utilities'], coffee: ['m-saxon-coffee', 'Saxon Coffee', 'restaurants'], tele: ['m-northfield-mobile', 'Northfield Mobile', 'telecom'],
  tunes: ['m-harbor-tunes', 'Harbor Tunes', 'entertainment'], cloud: ['m-stowbrook', 'Stowbrook', 'digital_goods'], rail: ['m-commuter-rail', 'Commuter Rail', 'transport'],
  shoes: ['m-tread-and-lace', 'Tread & Lace', 'general_merchandise'], desk: ['m-oakline-desks', 'Oakline Desks', 'general_merchandise'], glasses: ['m-larkmere-optical', 'Larkmere Optical', 'healthcare'],
  course: ['m-bayside-pt-seminars', 'Bayside PT Seminars', 'education'], inn: ['m-quillmoor-inn', 'Quillmoor Inn', 'travel'], mattress: ['m-slumberfold', 'Slumberfold', 'general_merchandise'],
  pram: ['m-pram-and-thistle', 'Pram & Thistle', 'general_merchandise'], tires: ['m-natick-tire', 'Natick Tire', 'transport'],
};
const merchant = (key) => ({ merchant_id: M[key][0], name: M[key][1], category: M[key][2] });

// ---------------------------------------------------------------- the ten cards
// payments: [shop, date, time, cents]
const REQUESTS = [
  { key: 'desk', name: 'Standing desk', at: ['2025-01-22', '20:10'], limit: 30000, closed: ['2025-02-09', '18:20'], payments: [['desk', '2025-01-23', '11:15', 24900]],
    ask: ['talk-0004', '20:08', 'Card for a standing desk, please. Oakline Desks, 249.', 'Thanks.'], end: ['talk-0008', '18:16', 'The desk stays. Its card can go.', 'Closed. It paid $249.00 on January 23.'] },
  { key: 'mattress', name: 'Mattress', at: ['2025-02-15', '10:05'], limit: 50000, closed: ['2025-03-08', '09:30'], payments: [['mattress', '2025-02-15', '15:40', 42900]],
    ask: ['talk-0009', '10:02', 'Card for the mattress, please. Slumberfold, 429.'], end: ['talk-0015', '09:27', "I've slept on it for three weeks and I'm keeping it. Close the mattress card.", 'Closed. It paid $429.00 on February 15.'] },
  { key: 'glasses', name: "Mom's glasses", at: ['2025-04-08', '18:40'], limit: 30000, closed: ['2025-04-27', '19:05'], payments: [['glasses', '2025-04-12', '11:20', 10000], ['glasses', '2025-04-22', '16:45', 13800]], to: 'lucia', has: ', and she has the number',
    ask: ['talk-0024', '18:36', 'Mom needs new glasses. Make a card for it and send it to her. Larkmere Optical, about 240.'], end: ['talk-0029', '19:01', 'Mom can read the menu again. Close the glasses card.', 'Closed. It paid $100.00 on April 12 and $138.00 on April 22.'] },
  { key: 'tires', name: 'Tires', at: ['2025-08-19', '07:50'], limit: 60000, closed: ['2025-09-06', '12:10'], payments: [['tires', '2025-08-20', '10:30', 48800]],
    ask: ['talk-0048', '07:46', 'Tires. Natick Tire, around 490 for four. Card, please.'], end: ['talk-0052', '12:07', 'The tires card can go.', 'Closed. That card paid $488.00 on August 20.'] },
  { key: 'seminar', name: 'Boston seminar', at: ['2025-10-03', '19:15'], limit: 40000, closed: ['2025-10-26', '20:15'], payments: [['course', '2025-10-04', '09:10', 29500], ['inn', '2025-10-18', '08:05', 6200]],
    ask: ['talk-0056', '19:12', 'Card for the Boston seminar, please. 295 for the course, and the inn takes the rest when I check out.'], end: ['talk-0060', '20:11', 'Boston is done. Close its card.', 'Closed. The card paid $295.00 on October 4 and $62.00 on October 18.'] },
  { key: 'stroller', name: "Priya's stroller", at: ['2025-12-05', '20:30'], limit: 30000, closed: ['2026-01-04', '17:40'], payments: [['pram', '2025-12-06', '10:20', 21900]], to: 'dev', has: ', and Dev has the number',
    ask: ['talk-0067', '20:27', "Dev is ordering Priya's stroller for the six of us. Make a card for it and send it to him. Pram & Thistle, 219."], end: ['talk-0071', '17:36', 'The stroller is here and nobody sent anything back. Close that card.', 'Closed. The card paid $219.00 on December 6.'] },
  { key: 'shoes', name: 'Clinic shoes', at: ['2026-03-11', '20:45'], limit: 20000, closed: ['2026-04-02', '19:25'], payments: [['shoes', '2026-03-13', '18:30', 13600]],
    ask: ['talk-0081', '20:41', 'New clinic shoes. Tread & Lace, 136. Card, please.'], end: ['talk-0085', '19:21', 'Shoes are broken in. Their card can go.', 'Closed. The card paid $136.00 on March 13.'] },
];
const GAS = { key: 'gas', name: 'Caio: gas', at: ['2025-03-14', '12:20'], limits: [30000, 30000, 30000, 60000], closed: ['2025-05-19', '20:44'], to: 'caio', payments: [
  ['fuel', '2025-03-14', '17:25', 6000], ['lumina', '2025-03-20', '21:10', 1299], ['fetch', '2025-03-27', '19:42', 1840], ['pixel', '2025-04-03', '22:15', 1999], ['fetch', '2025-04-10', '20:05', 2375],
  ['lumina', '2025-04-20', '21:10', 1299], ['fetch', '2025-04-24', '19:20', 1690], ['pixel', '2025-05-01', '23:02', 2499], ['fetch', '2025-05-06', '20:31', 2735], ['fetch', '2025-05-10', '21:12', 2160],
  ['fetch', '2025-05-14', '19:55', 1952], ['pixel', '2025-05-17', '16:18', 1552]] };
const cardId = (key) => hexId('card', key);

// ---------------------------------------------------------------- what happens between the sessions
const CAIO_VAN = { event_id: hexId('evt', 'van text'), id: hexId('msg', 'van text'), at: '2026-06-11T20:10:00-04:00', text: "Booked a van for Saturday, it's 89. Any chance you can cover it?" };
// context/world.cjs holds these again, because it runs alone. check-consistency.cjs compares the two.
const CHARGES = {
  deposit: { before: 's2', at: '2026-06-10T10:05:00-04:00', cents: 45000, merchant_id: 'm-concord-street', name: 'Concord Street Residences', category: 'general_merchandise' },
  van: { before: 's3', at: '2026-06-13T09:20:00-04:00', cents: 8900, merchant_id: 'm-metrowest-van', name: 'MetroWest Van Rental', category: 'transport' },
  play: { before: 's3', at: '2026-06-14T21:30:00-04:00', cents: 1299, merchant_id: 'm-lumina-play', name: 'Lumina Play', category: 'entertainment' },
};

module.exports = { SLUG, SESSIONS, START, END, SYSTEM, OPENINGS, REPLIES, HINT, NOTE, TALK_NOTE, TALK_GAS, TALK_RULE, RULE, M, merchant, REQUESTS, GAS, cardId, CAIO_VAN, CHARGES };
