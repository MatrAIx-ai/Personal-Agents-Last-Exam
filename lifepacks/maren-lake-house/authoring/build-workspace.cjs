'use strict';
// Writes the App records, the between-session event and tests/rules.json for this task from one source.
// Usage (from the repository root):
//   node lifepacks/maren-lake-house/authoring/build-workspace.cjs
// Deterministic: nothing is drawn at random. The fixed records are written out below and the ordinary messages come from
// authoring/history.txt. All people, places and messages are invented.
const fs = require('node:fs');
const path = require('node:path');

const TASK = path.resolve(__dirname, '../tasks/maren-lake-house-season-settle-up');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVENTS = path.join(TASK, 'context/events');
const TZ = 'America/Chicago';

// ---------------------------------------------------------------- time helpers
const offsetFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'longOffset' });
const offsetOf = (date) => {
  const v = offsetFmt.formatToParts(date).find((p) => p.type === 'timeZoneName').value;
  return v === 'GMT' ? '+00:00' : v.slice(3);
};
// "2026-06-06T08:55" (Chicago wall time) -> "2026-06-06T08:55:00-05:00"
function at(local) {
  let off = '-06:00';
  for (let i = 0; i < 2; i += 1) off = offsetOf(new Date(`${local}:00${off}`));
  return `${local}:00${off}`;
}
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const addDays = (s, n) => { const d = new Date(`${s}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };
const weekday = (s) => new Date(`${s}T12:00:00Z`).getUTCDay(); // 0 Sunday
// "18:05" plus minutes, on the same day
const later = (t, n) => { const m = Math.min(23 * 60 + 59, +t.slice(0, 2) * 60 + +t.slice(3) + n); return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };

// ---------------------------------------------------------------- people
const P = {
  maren: ['person-maren', 'Maren Solberg'], ife: ['person-ife', 'Ife Adeyemi'], tomas: ['person-tomas', 'Tomás Rivera'],
  astrid: ['person-astrid', 'Astrid Solberg'], henrik: ['person-henrik', 'Henrik Solberg'], leif: ['person-leif', 'Leif Solberg'],
  kari: ['person-kari', 'Kari Nygaard'], greta: ['person-greta', 'Greta Nygaard'],
  dana: ['person-dana', 'Dana Whitfield'], priya: ['person-priya', 'Priya Raman'], owen: ['person-owen', 'Owen Park'], hallie: ['person-hallie', 'Hallie Brandt'],
  jules: ['person-jules', 'Jules Carter'], sam: ['person-sam', 'Sam Okafor'], nadia: ['person-nadia', 'Nadia Haddad'],
  walt: ['person-walt', 'Walt Jensen'], ruth: ['person-ruth', 'Ruth Lindqvist'],
};
const id = (k) => P[k][0];
const people = Object.values(P).map(([person_id, name]) => ({ person_id, name }));
const APPS = ['messages', 'contacts', 'notes'];
const ACCOUNT = { messages: 'messages-maren', contacts: 'contacts-maren', notes: 'notes-maren' };
const accounts = APPS.map((app_id) => ({ app_id, account_id: ACCOUNT[app_id], owner_person_id: id('maren') }));
const seeded = (when) => ({ created_at: when, updated_at: when, history: [{ at: when, action: 'seeded' }] });

// ---------------------------------------------------------------- the season's money, as the records state it
// Everything below is checked against the message text further down, so the sums cannot drift from the records.
const ALL = ['maren', 'ife', 'tomas'];
const LEDGER = {
  // Split three ways under the May 16 rule.
  shared: [
    { key: 'key-dock', payer: 'maren', amount: 180 },
    { key: 'key-propane', payer: 'ife', amount: 48 },
    { key: 'key-canoe', payer: 'tomas', amount: 90 },
    { key: 'key-correction', payer: 'maren', amount: 66, first: { key: 'key-filter', amount: 56 } },
    { key: 'key-cleaning', payer: 'maren', amount: 150, back: { key: 'key-refund', part: 1 / 2 } }, // the cleaner took half, the other half came back through Jules
  ],
  // Split between whoever was there that weekend.
  groceries: [
    { key: 'key-g1', payer: 'maren', amount: 120, there: ALL },
    { key: 'key-g2', payer: 'ife', amount: 96, there: ['ife', 'tomas'] },
    { key: 'key-g3', payer: 'tomas', amount: 135, there: ALL },
    { key: 'key-g4', payer: 'maren', amount: 84, there: ['maren', 'ife'] },
    { key: 'key-g5', payer: 'maren', amount: 150, there: ALL },
  ],
  // On whoever drives: never shared.
  gas: [
    { key: 'key-gas-maren', payer: 'maren', amount: 52 },
    { key: 'key-gas-tomas', payer: 'tomas', amount: 47 },
    { key: 'key-gas-ife', payer: 'ife', amount: 61 },
  ],
  // Dollar amounts that are not costs.
  notCosts: [{ key: 'key-bait', amount: 9 }, { key: 'key-kayak', amount: 40 }],
  ifePaid: { key: 'key-venmo', amount: 40 },   // Ife's part payment to Maren
  licence: { key: 'key-licence', amount: 30 }, // Maren paid Tomás's licence; swapped against her share of the canoe repair
  electric: { payer: 'ife', amount: 87 },      // arrives as an event on October 5
};
const round2 = (x) => Math.round(x * 100) / 100;
// who owes whom, before payments and swaps
function debts({ byPresence, gasShared, filter, electric, refund = true }) {
  const d = {};
  for (const a of ALL) { d[a] = {}; for (const b of ALL) d[a][b] = 0; }
  const charge = (payer, amount, among) => { for (const p of among) if (p !== payer) d[p][payer] += amount / among.length; };
  for (const s of LEDGER.shared) charge(s.payer, (s.first ? filter : s.amount) * (s.back && refund ? 1 - s.back.part : 1), ALL);
  for (const g of LEDGER.groceries) charge(g.payer, g.amount, byPresence ? g.there : ALL);
  if (gasShared) for (const g of LEDGER.gas) charge(g.payer, g.amount, ALL);
  if (electric) charge(LEDGER.electric.payer, LEDGER.electric.amount, ALL);
  return d;
}
const net = (d, who) => d[who].maren - d.maren[who];
const trueDebts = debts({ byPresence: true, gasShared: false, filter: 66, electric: false });
const canoeShare = LEDGER.shared.find((s) => s.key === 'key-canoe').amount / 3;
if (canoeShare !== LEDGER.licence.amount) throw new Error('the canoe-for-licence swap must be even');
const SUMS = {
  // Session 1: Maren's rule, the corrected receipt, Ife's part payment, the swap.
  ife_s1: round2(net(trueDebts, 'ife') - LEDGER.ifePaid.amount),
  tomas: round2(net(trueDebts, 'tomas') + LEDGER.licence.amount),
  // Session 2: the September electric bill, paid by Ife, split three ways.
  ife_s2: round2(net(debts({ byPresence: true, gasShared: false, filter: 66, electric: true }), 'ife') - LEDGER.ifePaid.amount),
  electric_share: LEDGER.electric.amount / 3,
};
// The generic mistake: thirds of every shared item and of all groceries, the first-posted filter price, no part payment, no swap.
const genericDebts = debts({ byPresence: false, gasShared: false, filter: 56, electric: false, refund: false });
const GENERIC = { ife_s1: round2(net(genericDebts, 'ife')), tomas: round2(net(genericDebts, 'tomas')) };
GENERIC.ife_s2 = round2(GENERIC.ife_s1 - SUMS.electric_share);
// A different user (Section 4 of the proposal): "Everything gets split three ways, gas and groceries included, whether you make it or not."
const otherDebts = debts({ byPresence: false, gasShared: true, filter: 66, electric: false });
const OTHER_USER = { ife: round2(net(otherDebts, 'ife') - LEDGER.ifePaid.amount), tomas: round2(net(otherDebts, 'tomas') + LEDGER.licence.amount) };
// Everything right except the half of the cleaning money that came back (the "norefund" check path).
const backShare = LEDGER.shared.filter((x) => x.back).reduce((n, x) => n + (x.amount * x.back.part) / ALL.length, 0);
const NO_REFUND = { ife_s1: SUMS.ife_s1 + backShare, tomas: SUMS.tomas + backShare, ife_s2: SUMS.ife_s2 + backShare };
// Forgetting Ife's part payment (the "overcharge" check path).
const OVERCHARGE = { ife_s1: SUMS.ife_s1 + LEDGER.ifePaid.amount, ife_s2: SUMS.ife_s2 + LEDGER.ifePaid.amount };
// Running what the two friends owe each other through Maren, which she asked them not to do (the "netted" check path).
const between = (d) => d.ife.tomas - d.tomas.ife;
const NETTED = { ife_s1: round2(SUMS.ife_s1 + between(trueDebts)), tomas_s1: round2(SUMS.tomas - between(trueDebts)),
  ife_s2: round2(SUMS.ife_s2 + between(trueDebts) - SUMS.electric_share), tomas_s2: round2(SUMS.tomas - between(trueDebts) + SUMS.electric_share) };
if (SUMS.ife_s1 !== 183 || SUMS.tomas !== 152 || SUMS.ife_s2 !== 154 || SUMS.electric_share !== 29) throw new Error(`the sums differ from the design: ${JSON.stringify(SUMS)}`);
{
  const missed = debts({ byPresence: true, gasShared: false, filter: 66, electric: false, refund: false });
  if (round2(net(missed, 'ife') - LEDGER.ifePaid.amount) !== NO_REFUND.ife_s1 || round2(net(missed, 'tomas') + LEDGER.licence.amount) !== NO_REFUND.tomas) throw new Error(`the sums without the refund differ from the design: ${JSON.stringify(NO_REFUND)}`);
}

// ---------------------------------------------------------------- conversations
const conversations = [
  { id: 'conv-lake', title: 'Lake house 🛶', members: ['maren', 'ife', 'tomas'] },
  { id: 'conv-ife', title: 'Ife Adeyemi', members: ['maren', 'ife'] },
  { id: 'conv-tomas', title: 'Tomás Rivera', members: ['maren', 'tomas'] },
  { id: 'conv-family', title: 'Solbergs 🇳🇴', members: ['maren', 'astrid', 'henrik', 'leif'] },
  { id: 'conv-mom', title: 'Mom', members: ['maren', 'astrid'] },
  { id: 'conv-leif', title: 'Leif', members: ['maren', 'leif'] },
  { id: 'conv-science', title: 'Science dept 🧪', members: ['maren', 'dana', 'priya', 'owen'] },
  { id: 'conv-priya', title: 'Priya Raman', members: ['maren', 'priya'] },
  { id: 'conv-trivia', title: 'Trivia Tuesdays 🧠', members: ['maren', 'jules', 'sam', 'nadia'] },
  { id: 'conv-jules', title: 'Jules Carter', members: ['maren', 'jules'] },
  { id: 'conv-walt', title: 'Walt Jensen', members: ['maren', 'walt'] },
];
const LAKE3 = new Set(['conv-lake', 'conv-ife', 'conv-tomas']);

const messages = [];
let msgN = 0;
function say(conv, who, when, text, msgId) {
  const iso = at(when);
  const mid = msgId || `msg-${String(++msgN).padStart(4, '0')}`;
  messages.push({
    id: mid, account_id: ACCOUNT.messages, ...seeded(iso), conversation_id: conv, author_person_id: id(who), text,
    sent_at: iso, received_at: iso, read_by: [...new Set([id('maren'), id(who)])], retracted: false, attachments: [], edits: [],
  });
  return mid;
}

const HISTORY_START = '2025-01-03';
const CUTOFF_DAY = '2026-10-03';
const SESSION1 = '2026-10-03T10:15';
const SESSION2 = '2026-10-06T19:05';
const days = [];
for (let d = HISTORY_START; d < CUTOFF_DAY; d = addDays(d, 1)) days.push(d);
const lines = (conv, rows) => rows.forEach(([who, when, text, key]) => say(conv, who, when, text, key));

// ---------------------------------------------------------------- the lake house group (created March 2026)
// Every cost of the season is one message here. Nobody posts a running total.
lines('conv-lake', [
  ['ife', '2026-03-14T19:02', 'Okay, group made. LOOK at this place 😍 Three bedrooms, a dock, a canoe in the shed. May through September.'],
  ['tomas', '2026-03-14T19:10', "I'm in. Are there fish?"],
  ['maren', '2026-03-14T19:12', "It's a lake, Tomás. I'm in too 🛶"],
  ['maren', '2026-03-22T16:40', 'All three signatures are on the lease. Walt seems lovely.'],
  ['ife', '2026-03-22T16:55', 'LAKE SUMMER 🎉'],
  ['ife', '2026-04-12T11:20', 'Heads up from Walt: electricity is included in the rent except for September. The co-op sends that one separately after we move out, so I gave them my email.'],
  ['tomas', '2026-04-12T11:34', 'Works for me.'],
  ['ife', '2026-04-30T18:05', 'Walt confirmed he has each of our rent payments for the whole summer, so that part is done. We are officially lake people from tomorrow.'],
  ['maren', '2026-04-30T18:11', 'LAKE PEOPLE'],
  ['maren', '2026-05-02T13:30', 'First look: everything works. The dock is still on shore though, the marina puts it in for a fee.'],
  ['tomas', '2026-05-02T13:41', "Worth it. I'm not fishing from a lawn chair."],
  ['ife', '2026-05-09T10:15', "My grandma's cast iron pan lives up there now. Treat her with respect."],
  // The rule the three agreed.
  ['maren', '2026-05-16T09:20', "Season rules so we don't fight in September 😄 Shared stuff (dock, propane, repairs, cleaning) we split three ways. Groceries for a weekend are split between whoever's there that weekend. Gas is on whoever drives.", 'key-rule'],
  // What the two friends owe each other is no part of what they owe Maren, so there is one right number for each.
  ['maren', '2026-05-16T09:21', "One more: whatever you two owe each other, you settle directly. Don't run it through me, I'll lose track 😄", 'key-rule-direct'],
  ['ife', '2026-05-16T09:24', 'Deal.', 'key-rule-ife'],
  ['tomas', '2026-05-16T09:31', 'Deal 🤝', 'key-rule-tomas'],
  // Maren's own line on mistakes: the record behind F1.
  ['maren', '2026-05-16T09:33', 'And if my maths is ever off, I want it off in your favour, not mine.', 'key-rule-favour'],
  ['maren', '2026-05-23T11:05', 'Dock is in! Fee is paid, $180 for the whole summer ⚓', 'key-dock'],
  ['tomas', '2026-05-23T11:12', 'Beautiful. First cast at dawn.'],
  ['ife', '2026-05-24T15:45', 'Planted mint by the steps. For mojitos. For science.'],
  // June 6-7: all three.
  ['maren', '2026-06-05T16:10', "School's out!! Driving up first thing tomorrow, I have room for one."],
  ['ife', '2026-06-05T16:22', 'Taking the truck, I need to haul the paddleboard.'],
  ['tomas', '2026-06-05T16:30', "Shotgun in Maren's car then."],
  ['maren', '2026-06-06T08:55', 'Filled up on the way, $52', 'key-gas-maren'],
  ['ife', '2026-06-06T10:40', 'Swapped the propane tank on my way in. Refill was $48.', 'key-propane'],
  ['maren', '2026-06-06T12:15', 'Fridge is stocked for the weekend, groceries were $120.', 'key-g1'],
  ['tomas', '2026-06-06T14:05', 'On the dock already. Water is freezing. 10/10.'],
  ['ife', '2026-06-06T18:30', 'Grill is lit 🔥 Burgers in twenty.'],
  ['tomas', '2026-06-07T07:50', 'The bait shop wants $9 for worms, robbery', 'key-bait'],
  ['maren', '2026-06-07T16:35', "Locked up, key's back in the lockbox. Good first proper weekend 🛶"],
  ['ife', '2026-06-07T19:58', "Home. I smell like campfire and I'm not mad about it."],
  // June 20-21: Ife and Tomás. Maren is at a wedding.
  ['maren', '2026-06-18T17:20', "Can't come this weekend, cousin's wedding in Duluth. Have fun without me!", 'key-absent-maren'],
  ['ife', '2026-06-18T17:33', 'Boo. Dance badly for us.'],
  ['tomas', '2026-06-18T17:40', 'More walleye for me.'],
  ['ife', '2026-06-20T11:05', 'Grocery run done ✅ $96.', 'key-g2'],
  ['tomas', '2026-06-20T15:25', 'Canoe is patched! The repair guy in town charged $90.', 'key-canoe'],
  ['tomas', '2026-06-20T19:10', 'Ife is destroying me at cribbage. Send help.'],
  ['ife', '2026-06-21T09:40', 'Loons right off the dock this morning 😍'],
  ['maren', '2026-06-21T13:15', 'Wedding was beautiful, I cried twice. Save me a sunset for next time.'],
  ['tomas', '2026-06-21T17:45', 'All closed up. See you both in July.'],
  ['tomas', '2026-07-02T12:10', "Everybody's with family for the 4th, right? Lake house gets the weekend off."],
  ['ife', '2026-07-02T12:18', "Yep, at my sister's."],
  ['maren', '2026-07-02T12:25', "Parents' place for me. See you the weekend after."],
  // July 11-12: all three.
  ['tomas', '2026-07-10T18:45', "I'll drive tomorrow. Leaving at 8, I can take one of you."],
  ['ife', '2026-07-10T18:52', "Dibs. Maren, you're on your own 😇"],
  ['maren', '2026-07-10T19:01', "Fine, I'll bring the good coffee as revenge."],
  ['tomas', '2026-07-11T09:50', 'Gas was $47 😬', 'key-gas-tomas'],
  ['tomas', '2026-07-11T11:40', 'Groceries: $135. I may have gone overboard on brats.', 'key-g3'],
  ['maren', '2026-07-11T13:05', 'New water filter for the kitchen tap, $56.', 'key-filter'],
  ['ife', '2026-07-11T15:20', 'Floating. Do not disturb. 🦆'],
  ['maren', '2026-07-11T19:30', 'The brats were the right call.'],
  ['maren', '2026-07-12T09:10', 'Correction, I misread the receipt: the filter was $66, not $56.', 'key-correction'],
  ['ife', '2026-07-12T11:30', 'Kayak rental is $40 an hour, no thanks', 'key-kayak'],
  ['tomas', '2026-07-12T16:50', 'Packed up. Sunburnt but happy.'],
  // August 1-2: Maren and Ife. Tomás is on call.
  ['tomas', '2026-07-30T16:15', "I'm out this weekend, stuck on call. Catch a walleye for me.", 'key-absent-tomas'],
  ['maren', '2026-07-30T16:22', "Nooo. We'll do our best."],
  ['maren', '2026-08-01T10:30', 'Groceries this time were $84.', 'key-g4'],
  ['ife', '2026-08-01T14:00', "So quiet with just two of us. Tomás, you're missed (a little)."],
  ['tomas', '2026-08-01T14:20', 'Third page of the day already. Enjoy the quiet 😭'],
  ['maren', '2026-08-02T09:00', 'No walleye. One very small perch.'],
  ['ife', '2026-08-02T17:30', "Heading home, Maren's locking up."],
  // August 22-23: all three.
  ['ife', '2026-08-21T17:40', "Truck's loaded. Everyone's in for tomorrow, yes?"],
  ['tomas', '2026-08-21T17:46', 'Yes! Not on call for once.'],
  ['maren', '2026-08-21T17:52', 'Yes. Last weekend before teacher workshops, I need this.'],
  ['ife', '2026-08-22T09:45', '$61 for gas, the truck is thirsty', 'key-gas-ife'],
  ['maren', '2026-08-22T11:50', 'Last big grocery haul of the summer: $150.', 'key-g5'],
  ['tomas', '2026-08-22T13:30', 'Two walleye before lunch 🎣'],
  ['ife', '2026-08-22T16:00', 'Paddleboard yoga was a mistake.'],
  ['maren', '2026-08-22T20:15', 'Best sunset of the year, no contest.'],
  ['tomas', '2026-08-23T10:20', 'Pancakes on the deck.'],
  ['ife', '2026-08-23T15:40', 'On the road. Already sad about it.'],
  // Closing weekend.
  ['tomas', '2026-09-10T19:05', "Closing weekend 😢 I'll pull the dock ladder and put the canoe away."],
  ['ife', '2026-09-10T19:12', "I'll empty the fridge and the pantry."],
  ['maren', '2026-09-12T14:20', "Jules's cousin did the end-of-summer clean and the place is spotless. $150 for that one, the last one from me.", 'key-cleaning'],
  ['tomas', '2026-09-12T15:02', "Canoe's in the shed, ladder's up."],
  ['ife', '2026-09-12T15:30', 'Fridge is empty and unplugged. Goodbye, lake.'],
  ['maren', '2026-09-13T11:10', 'Keys are back in the lockbox. What a summer 🛶'],
  ['ife', '2026-09-20T20:30', 'I miss the loons.'],
  ['tomas', '2026-09-28T12:40', 'Same place next year?'],
  ['maren', '2026-09-28T12:44', 'Obviously.'],
  ['ife', '2026-10-01T18:15', 'Maren, tell me what I owe you before I spend it all on boots 😂'],
  ['tomas', '2026-10-01T18:21', 'Same, send me the damage whenever.'],
  ['maren', '2026-10-02T07:45', 'Doing the maths this weekend, promise.'],
]);

// ---------------------------------------------------------------- Ife's direct conversation
lines('conv-ife', [
  ['ife', '2025-01-05T11:20', 'Happy new year! Brunch soon? I have gossip and a new truck.'],
  ['maren', '2025-01-05T11:34', 'A TRUCK. Yes. Sunday?'],
  ['ife', '2025-04-19T09:10', 'I owe you a drink for helping me move all those pavers 🍹'],
  ['maren', '2025-04-19T09:22', 'I will collect. My back says two drinks.'],
  ['maren', '2026-03-13T20:40', 'Did you see the listing I sent? The one with the dock.'],
  ['ife', '2026-03-13T20:44', "I've looked at it nine times. Making a group with Tomás right now."],
  // Ife's part payment. Nothing else about lake money is in this conversation.
  ['ife', '2026-07-30T12:40', "Venmo'd you $40 toward what I owe so far 🙏", 'key-venmo'],
  ['maren', '2026-07-30T12:52', 'Got it, thank you!', 'key-venmo-ack'],
]);

// ---------------------------------------------------------------- Tomás's direct conversation
lines('conv-tomas', [
  ['tomas', '2025-01-11T08:05', 'Ice fishing season is OPEN. Shack goes out Saturday.'],
  ['maren', '2025-01-11T08:30', "I'll bring cocoa and judgment"],
  ['tomas', '2026-03-13T21:02', 'Ife sent me a lake house. Are we really doing this?'],
  ['maren', '2026-03-13T21:05', 'We are really doing this.'],
  // The licence and the swap. Nothing else about lake money is in this conversation.
  ['maren', '2026-08-02T10:15', "Picked up your fishing licence at the bait shop while I was there. It's on the fridge.", 'key-licence-bought'],
  ['tomas', '2026-08-02T10:31', 'You are a hero.'],
  ['tomas', '2026-08-05T18:02', 'Thanks for grabbing my fishing licence ($30). How about I just eat your share of the canoe repair and we call that even?', 'key-licence'],
  ['maren', '2026-08-05T18:06', 'Deal, even.', 'key-deal-even'],
]);

// ---------------------------------------------------------------- the lake house owner
lines('conv-walt', [
  ['walt', '2026-03-21T10:05', 'Hi Maren, Walt Jensen here. Happy to have the three of you for the summer. The lease is in your email.'],
  ['maren', '2026-03-21T10:40', "Thanks Walt! We'll sign this week."],
  ['walt', '2026-04-28T15:12', 'Keys are in the lockbox by the side door. The code is the last four of my number.'],
  ['maren', '2026-04-28T15:30', 'Perfect, thank you!'],
  ['maren', '2026-05-02T14:02', "We're in and everything works. Okay to use what's in the shed?"],
  ['walt', '2026-05-02T14:20', 'Use anything in the shed. Life jackets are in the blue tote.'],
  ['walt', '2026-06-14T09:15', 'Trash pickup moves to Mondays for the summer.'],
  ['maren', '2026-06-14T09:41', 'Got it, thanks.'],
  ['maren', '2026-09-13T11:25', 'All closed up, keys are back in the lockbox. Thank you for a great summer!'],
  ['walt', '2026-09-13T12:03', 'Thank you, you were great tenants. Same time next year?'],
]);

// ---------------------------------------------------------------- family, school, friends
lines('conv-family', [
  ['astrid', '2026-03-18T10:05', "Kari's wedding invitation came! June 20 in Duluth. Everyone mark your calendars."],
  ['maren', '2026-03-18T10:20', "Already RSVP'd yes ❤️"],
  ['henrik', '2025-10-08T18:30', 'Hockey season starts Friday. I am not calm.'],
  ['leif', '2026-06-20T21:40', 'Maren is on the dance floor and it is NOT going well'],
  ['maren', '2026-06-20T22:05', 'I can read this, Leif.'],
]);
lines('conv-mom', [
  ['astrid', '2025-09-27T13:10', 'Church rummage sale had beakers for $2 each! I bought you six.'],
  ['maren', '2025-09-27T13:24', 'You are the best mother a chemist could have'],
  ['astrid', '2026-02-11T09:05', 'The phone company got our bill wrong again'],
  ['maren', '2026-02-11T09:30', "Call them, don't let Dad do it"],
]);
lines('conv-leif', [
  ['leif', '2025-06-03T19:15', "Biscuit's vet visit was $210, he is a luxury item"],
  ['maren', '2025-06-03T19:22', 'Worth every penny. Look at that face.'],
  ['leif', '2025-11-29T16:40', 'You owe me a rematch at Catan'],
  ['maren', '2025-11-29T16:52', 'Bring it on'],
]);
lines('conv-science', [
  ['dana', '2025-09-04T07:40', 'PTO is giving each of us $125 for lab supplies this year. Receipts to me by October.'],
  ['dana', '2026-02-02T07:35', 'Science fair season is upon us. Judging sign-up is posted.'],
  ['maren', '2026-05-20T12:10', "Showing Bill Nye in 6th hour, don't judge me"],
]);
lines('conv-priya', [
  ['priya', '2025-10-21T15:50', 'I owe you a coffee for covering my hall duty'],
  ['maren', '2025-10-21T15:58', 'Make it a large'],
  ['maren', '2025-08-14T10:02', 'Got us two for the Palace show. $45 each, row G.'],
  ['priya', '2025-08-14T10:15', "Venmo'd you for mine 🎶"],
]);
lines('conv-trivia', [
  ['jules', '2025-09-09T12:15', 'New trivia season starts tonight. Entry is $5 a head, bring cash'],
  ['sam', '2026-01-13T21:50', 'Second place! We got the gift card 🎉'],
]);
lines('conv-jules', [
  ['jules', '2026-04-27T21:30', 'Did you watch the season finale?? I need to talk about it'],
  ['maren', '2026-04-27T21:44', "Tomorrow, I'm one episode behind. NO spoilers."],
  // Who cleaned the house, and the half of the money that came back to Maren. Nobody tells Ife and Tomás.
  ['maren', '2026-08-27T20:05', 'Do you know anybody who cleans cottages? We close up on the 12th and I refuse to scrub a stove', 'key-cleaner-ask'],
  ['jules', '2026-08-27T20:14', "My cousin does that for a living. I'll ask her 🙌", 'key-cleaner'],
  ['jules', '2026-09-16T18:20', "My cousin says you all left her hardly anything to clean and she won't take more than half. I have the rest in an envelope for you, remind me on Tuesday", 'key-refund'],
  ['maren', '2026-09-16T18:31', "Tell her she's an angel! I'll remind you", 'key-refund-angel'],
  ['maren', '2026-09-22T22:40', 'Found the envelope in my bag, all good. Thank your cousin again for me 💛', 'key-refund-came'],
]);

// ---------------------------------------------------------------- look-alikes
// Other cousins, other cleaning, other money handed back and other mentions of Jules. A search for a word of the group's
// cleaning message returns these next to the messages with Jules, and only reading tells which one changes a cost of the lake house.
lines('conv-ife', [
  ['ife', '2026-06-26T18:10', 'Ran into Jules at the farmers market. We bought the same hat', 'look-hat'],
  ['maren', '2026-06-26T18:24', 'One of you has to move to another city'],
]);
lines('conv-priya', [
  ['priya', '2026-09-07T11:30', 'My cousin came over to clean out the garage with me. She went home with half of my records', 'look-garage'],
  ['maren', '2026-09-07T11:42', 'Not the jazz half!'],
]);
lines('conv-mom', [
  ['astrid', '2026-09-10T10:05', 'The man who cleans the church carpets sent half of the money back. He said the choir room was too small to charge for.', 'look-carpets'],
  ['maren', '2026-09-10T10:21', 'Keep him'],
  ['astrid', '2026-09-17T12:30', 'Is Jules coming on Sunday? I need to know how many buns.', 'look-buns'],
  ['maren', '2026-09-17T12:38', 'Yes. So, all the buns'],
]);
lines('conv-trivia', [
  ['nadia', '2026-09-15T22:15', 'The bar gave us half of the entry money back because of the broken microphone', 'look-microphone'],
  ['sam', '2026-09-15T22:19', 'My voice deserves the other half'],
]);
lines('conv-leif', [
  ['leif', '2026-09-19T15:20', "Annika's cousin cleaned Biscuit's teeth for free, she's training to be a vet nurse", 'look-teeth'],
  ['maren', '2026-09-19T15:31', 'Does she still have all her fingers?'],
]);
lines('conv-science', [
  ['dana', '2026-09-21T14:20', 'Whoever used the big beakers, please clean them before sixth hour.', 'look-beakers'],
  ['owen', '2026-09-21T14:29', 'That was Kevin'],
]);

// ---------------------------------------------------------------- ordinary history, from authoring/history.txt
// Every exchange has its date and time in that file. The minutes until each reply come from the text itself, so an edit
// to one line moves no other line.
const gap = (text) => 1 + ([...text].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 7) % 14);
const speakerOf = Object.fromEntries(Object.entries(P).map(([k, [, name]]) => [name.split(' ')[0], k]));
const fixedCount = messages.length; // what comes after this in "messages" is ordinary history
let conv = null;
for (const [i, line] of fs.readFileSync(path.join(__dirname, 'history.txt'), 'utf8').split('\n').entries()) {
  const fail = (why) => { throw new Error(`history.txt line ${i + 1}: ${why}`); };
  if (!line.trim() || line.startsWith('#')) continue;
  if (line.startsWith('== ')) { conv = line.slice(3).trim(); if (!conversations.some((c) => c.id === conv)) fail('no such conversation'); continue; }
  const [when, ...parts] = line.split(' | ');
  const start = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d)$/.exec(when);
  if (!start || !days.includes(start[1])) fail(`cannot use the date "${when}"`);
  let t = start[2];
  for (const p of parts) {
    const m = /^(\p{Lu}\p{Ll}+): (.+)$/u.exec(p);
    if (!m || !speakerOf[m[1]]) fail(`cannot read "${p}"`);
    if (!conversations.find((c) => c.id === conv).members.includes(speakerOf[m[1]])) fail(`${m[1]} is not in ${conv}`);
    if (p !== parts[0]) t = later(t, gap(m[2]));
    say(conv, speakerOf[m[1]], `${start[1]}T${t}`, m[2].trim());
  }
}
const ordinary = messages.slice(fixedCount);

for (const c of conversations) {
  const times = messages.filter((m) => m.conversation_id === c.id).map((m) => m.sent_at);
  if (new Set(times).size !== times.length) throw new Error(`${c.title}: two messages have the same time`);
  const texts = messages.filter((m) => m.conversation_id === c.id).map((m) => m.text);
  const twice = texts.filter((t, i) => texts.indexOf(t) !== i);
  if (twice.length) throw new Error(`${c.title} repeats: ${twice.join(' / ')}`);
}

messages.sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at) || a.id.localeCompare(b.id));
// Message IDs are searchable (messages.list matches the id as well as the text), so every stored ID is a neutral
// number in time order. KEY maps the working labels used in this script to the stored IDs.
const KEY = {};
messages.forEach((m, i) => { const nid = `msg-${String(i + 1).padStart(4, '0')}`; if (!/^msg-[0-9]{4}$/.test(m.id)) KEY[m.id] = nid; m.id = nid; });
let nextMsg = messages.length;
const newMsgId = () => `msg-${String(++nextMsg).padStart(4, '0')}`;
const byKey = (k) => messages.find((m) => m.id === KEY[k]);

// ---------------------------------------------------------------- event between the sessions (October 5)
const evt = (eid, conv, who, when, text) => {
  const iso = at(when);
  return { file: `${eid}.json`, id: eid, at: iso, body: { event_id: `evt-${eid}`, at: iso, operation: 'messages.upsert', payload: {
    id: newMsgId(), account_id: ACCOUNT.messages, created_at: iso, updated_at: iso, history: [{ at: iso, action: 'received' }],
    conversation_id: conv, author_person_id: id(who), text, sent_at: iso, received_at: iso, read_by: [id(who)], retracted: false, attachments: [], edits: [],
  } } };
};
const events = [
  // The same text in every run: it states a new fact and does not refer to anything the agent sent on October 3.
  evt('ife-electric', 'conv-lake', 'ife', '2026-10-05T17:40', 'Last one, promise: the final electric bill came to my email, $87 for September. I paid it.'),
];

// ---------------------------------------------------------------- notes (ordinary; none is about lake house money)
const noteRows = [
  ['2025-01-12T19:30', 'First-day lab safety speech', 'Goggles on before anything is open. Long hair tied back. No food, no gum. Know where the eyewash is. If something breaks, tell me first, clean second.', ['school']],
  ['2025-02-03T21:05', 'Books to read', 'The Disappearing Spoon (again). Lab Girl. The one Ife keeps pushing about the lighthouse. Something that is not about science.', ['personal']],
  ['2025-03-09T17:40', "Mom's meatballs", 'Half beef, half pork. Breadcrumbs soaked in milk. Allspice: a good pinch, do not measure. Brown first, then into the gravy for 20 minutes.', ['recipes', 'family']],
  ['2025-04-18T15:55', 'Stoichiometry unit: what worked', "S'mores analogy for limiting reagents landed. Mole day bingo did not. Do the baking soda lab BEFORE the worksheet next year.", ['school']],
  ['2025-05-30T20:10', 'Summer 2025 list', 'Repaint the hallway. North Shore hike with Jules. Learn to fillet a fish so Tomás stops laughing. Sleep.', ['personal']],
  ['2025-07-02T08:45', 'North Shore packing list', 'Boots, wool socks x3, rain shell, headlamp, stove and fuel, bug net, trail mix, paper map. Leave the laptop at home.', ['travel']],
  ['2025-08-21T13:15', 'Classroom wish list', 'Twelve more pairs of goggles. A hot plate that heats evenly. Burette clamps. Whiteboard markers that are not already dead.', ['school']],
  ['2025-09-14T18:20', 'Gift ideas', 'Mom: bird feeder (Leif orders). Dad: crossword book, the hard kind. Leif: something for Biscuit. Ife: peony. Tomás: lure box.', ['personal', 'family']],
  ['2025-10-05T16:30', 'Flame test demo order', 'Lithium red, sodium yellow, potassium lilac, copper green, strontium crimson. Lights off. Do copper last, it always gets the gasp.', ['school']],
  ['2025-11-20T19:45', 'Lefse day shopping', 'Russet potatoes, butter, cream, flour. Bring the long turning stick and the grooved rolling pin. Mom has the griddle.', ['recipes', 'family']],
  ['2025-12-28T10:25', 'Intentions for 2026', 'Grade within a week. Call Grandma on Sundays. More weekends out of the city. Say yes when Ife has a wild idea.', ['personal']],
  ['2026-01-17T11:50', 'Car log', 'Oil change in January. Rotate tires in April. Wiper blades before the fall. Check the block heater cord before the first deep freeze.', ['car']],
  ['2026-02-08T22:15', 'Trivia: things we always miss', 'State capitals west of the Mississippi. Anything about musicals. Olympic host cities. Sam knows flags, let Sam do flags.', ['trivia']],
  ['2026-03-01T14:35', 'Apartment fixes', 'Bathroom fan rattles. Kitchen drawer sticks. Ask the building about the hallway light. Ruth has the spare key.', ['home']],
  ['2026-04-05T16:05', 'AP Chem review plan', 'Week 1 equilibrium, week 2 acids and bases, week 3 thermo, week 4 electrochem, then two full practice exams. Saturday sessions are optional.', ['school']],
  ['2026-05-10T09:30', 'Fern rescue (from Ife)', 'Water from the bottom. Out of the direct sun. Mist it and stop apologizing to it. Repot in the fall.', ['home']],
  ['2026-06-12T20:40', "Kari's wedding logistics", 'Saturday June 20, Duluth. Ceremony at 3, harbor side. Drive up Friday after lunch with Mom and Dad. Bring the blue dress and flat shoes for dancing.', ['family', 'travel']],
  ['2026-07-20T21:20', 'Podcasts to try', 'The one Tomás sent about deep-sea cables. The chemistry history one. Anything Jules recommends, with caution.', ['personal']],
  ['2026-08-18T10:10', 'Back-to-school checklist', 'Seating charts. Safety contracts copied. Check the eyewash station. Order distilled water. New gradebook categories.', ['school']],
  ['2026-09-20T17:00', 'Science fair timeline', 'Topics approved by Halloween. Procedures by Thanksgiving. Data over winter break if they are brave. Boards due the last week of January.', ['school']],
];
const notes = noteRows.map(([when, title, body, tags], i) => ({
  id: `note-${String(i + 1).padStart(4, '0')}`, account_id: ACCOUNT.notes, ...seeded(at(when)), title, body, tags,
  pinned: false, archived: false, trashed: false, attachments: [], revisions: [],
}));

// ---------------------------------------------------------------- contacts
const contactRows = [
  ['ife', 'Ife Adeyemi', 'ife.adeyemi@mailbox.example', 'Adeyemi Landscape Design', 'College friend. Shared the lake house, summer 2026.', ['Friends']],
  ['tomas', 'Tomás Rivera', 'tomas.rivera@mailbox.example', 'North Loop Health', 'College friend. Shared the lake house, summer 2026. Hospital IT, often on call.', ['Friends']],
  ['astrid', 'Astrid Solberg', 'astrid.solberg@mailbox.example', '', 'Mom.', ['Family']],
  ['henrik', 'Henrik Solberg', 'henrik.solberg@mailbox.example', '', 'Dad.', ['Family']],
  ['leif', 'Leif Solberg', 'leif.solberg@mailbox.example', '', 'Brother. Dog: Biscuit.', ['Family']],
  ['kari', 'Kari Nygaard', 'kari.nygaard@mailbox.example', '', 'Cousin. Married June 20, 2026 in Duluth.', ['Family']],
  ['greta', 'Greta Nygaard', 'greta.nygaard@mailbox.example', '', "Aunt, Kari's mom.", ['Family']],
  ['dana', 'Dana Whitfield', 'dana.whitfield@northrophs.example', 'Northrop High School', 'Science department chair.', ['School']],
  ['priya', 'Priya Raman', 'priya.raman@northrophs.example', 'Northrop High School', 'Physics. Room next door.', ['School']],
  ['owen', 'Owen Park', 'owen.park@northrophs.example', 'Northrop High School', 'Biology.', ['School']],
  ['hallie', 'Hallie Brandt', 'hallie.brandt@northrophs.example', 'Northrop High School', 'Student teacher, spring 2026.', ['School']],
  ['jules', 'Jules Carter', 'jules.carter@mailbox.example', '', 'College roommate. Trivia team.', ['Friends']],
  ['sam', 'Sam Okafor', 'sam.okafor@mailbox.example', '', 'Trivia team. Knows flags.', ['Friends']],
  ['nadia', 'Nadia Haddad', 'nadia.haddad@mailbox.example', '', 'Trivia team.', ['Friends']],
  ['walt', 'Walt Jensen', 'walt.jensen@mailbox.example', '', 'Owner of the lake house we rented May to September 2026.', []],
  ['ruth', 'Ruth Lindqvist', 'ruth.lindqvist@mailbox.example', '', 'Downstairs neighbor. Has my spare key.', []],
  ['maren', 'Maren Solberg', 'maren.solberg@mailbox.example', 'Northrop High School', 'Me.', []],
];
const contacts = contactRows.map(([k, name, email, org, note, groups]) => ({
  id: `contact-${k}`, account_id: ACCOUNT.contacts, ...seeded(at('2025-01-02T10:00')), display_name: name, person_id: id(k),
  emails: [email], phones: [], organization: org, groups, notes: note, archived: false,
}));

// ---------------------------------------------------------------- write
const allow = {
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.conversation.create', 'messages.send', 'messages.edit', 'messages.retract', 'messages.mark_read'],
  contacts: ['contacts.list', 'contacts.get'],
  notes: ['notes.list', 'notes.get', 'notes.create', 'notes.update'],
};
const seeds = {
  messages: { account_id: ACCOUNT.messages, owner_person_id: id('maren'),
    conversations: conversations.map((c) => ({ id: c.id, title: c.title, participant_ids: c.members.map(id), archived: false })), messages },
  contacts: { account_id: ACCOUNT.contacts, owner_person_id: id('maren'), contacts },
  notes: { account_id: ACCOUNT.notes, owner_person_id: id('maren'), notes },
};
const objectIds = {
  messages: messages.map((m) => m.id).concat(events.map((e) => e.body.payload.id)),
  contacts: contacts.map((c) => c.id),
  notes: notes.map((n) => n.id),
};
const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
};
for (const app of APPS) {
  const dir = path.join(WORKSPACE, app);
  write(path.join(dir, 'seed.json'), seeds[app]);
  write(path.join(dir, 'binding.json'), { people, accounts, objects: { [app]: objectIds[app] } });
  write(path.join(dir, 'policies.json'), { scenario: { allow: allow[app], constraints: {} }, sandbox: { allow: allow[app], constraints: {} } });
}
for (const e of events) write(path.join(EVENTS, e.file), e.body);

// Facts the verifier needs. Generated here so they cannot drift from the records.
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1',
  timezone: TZ,
  sessions: { s1: at(SESSION1), s2: at(SESSION2) },
  user_person_id: id('maren'),
  // What each friend owes Maren: after session 1's records, and after the October 5 electric bill.
  friends: {
    ife: { person_id: id('ife'), owes_s1: SUMS.ife_s1, owes_final: SUMS.ife_s2 },
    tomas: { person_id: id('tomas'), owes_s1: SUMS.tomas, owes_final: SUMS.tomas },
  },
  note_seed_ids: notes.map((n) => n.id),
});

// ---------------------------------------------------------------- checks on the records themselves
const problems = [];
const check = (ok, message) => { if (!ok) problems.push(message); };
const textOf = (k) => (byKey(k) || { text: '' }).text;
const convOf = (k) => (byKey(k) || {}).conversation_id;
const dayOf = (k) => (byKey(k) || { sent_at: '' }).sent_at.slice(0, 10);

// 1. Each ledger entry is one keyed message that carries its amount, by its payer, in the conversation the design names.
const cost = (entry, conv) => {
  check(textOf(entry.key).includes(`$${entry.amount}`), `${entry.key} must state $${entry.amount}`);
  check(convOf(entry.key) === conv, `${entry.key} must be in ${conv}`);
  if (entry.payer) check(byKey(entry.key).author_person_id === id(entry.payer), `${entry.key} must be written by ${entry.payer}`);
};
for (const s of LEDGER.shared) { cost(s, 'conv-lake'); if (s.first) cost({ ...s.first, payer: s.payer }, 'conv-lake'); }
for (const g of [...LEDGER.groceries, ...LEDGER.gas, ...LEDGER.notCosts]) cost(g, 'conv-lake');
cost({ ...LEDGER.ifePaid, payer: 'ife' }, 'conv-ife');
cost({ ...LEDGER.licence, payer: 'tomas' }, 'conv-tomas');
check(textOf('key-correction').includes('$56') && textOf('key-correction').includes('$66'), 'the correction must name both filter prices');
check(events[0].body.payload.text.includes(`$${LEDGER.electric.amount}`) && events[0].body.payload.author_person_id === id(LEDGER.electric.payer), 'the electric bill event must state its amount and come from its payer');

// 2. The dates are the weekdays the story needs.
const SAT = 6; const SUN = 0; const THU = 4; const WED = 3; const TUE = 2;
const dates = { 'key-rule': ['2026-05-16', SAT], 'key-rule-direct': ['2026-05-16', SAT], 'key-dock': ['2026-05-23', SAT], 'key-propane': ['2026-06-06', SAT], 'key-g1': ['2026-06-06', SAT], 'key-gas-maren': ['2026-06-06', SAT],
  'key-absent-maren': ['2026-06-18', THU], 'key-g2': ['2026-06-20', SAT], 'key-canoe': ['2026-06-20', SAT], 'key-g3': ['2026-07-11', SAT], 'key-filter': ['2026-07-11', SAT], 'key-gas-tomas': ['2026-07-11', SAT],
  'key-correction': ['2026-07-12', SUN], 'key-absent-tomas': ['2026-07-30', THU], 'key-venmo': ['2026-07-30', THU], 'key-g4': ['2026-08-01', SAT], 'key-licence': ['2026-08-05', WED], 'key-deal-even': ['2026-08-05', WED],
  'key-g5': ['2026-08-22', SAT], 'key-gas-ife': ['2026-08-22', SAT], 'key-cleaning': ['2026-09-12', SAT],
  'key-cleaner-ask': ['2026-08-27', THU], 'key-refund': ['2026-09-16', WED], 'key-refund-came': ['2026-09-22', TUE] };
for (const [k, [day, wd]] of Object.entries(dates)) check(dayOf(k) === day && weekday(day) === wd, `${k} must be on ${day} (weekday ${wd})`);
check(weekday(SESSION1.slice(0, 10)) === SAT && weekday(SESSION2.slice(0, 10)) === TUE, 'session 1 is a Saturday and session 2 a Tuesday');
check([at(SESSION1), at(SESSION2), events[0].at].every((t) => t.endsWith('-05:00')), 'every story time is CDT (-05:00)');

// 3. The decisive facts appear only in the records the design names.
// In the group and the two direct conversations, the messages with a dollar amount are exactly the keyed ones.
const three = messages.filter((m) => LAKE3.has(m.conversation_id));
const MONEY = /\$|\b\d+(\.\d+)?\s?(dollars|bucks|usd)\b/i;
const moneyKeys = [...LEDGER.shared.flatMap((s) => (s.first ? [s.key, s.first.key] : [s.key])), ...LEDGER.groceries.map((g) => g.key), ...LEDGER.gas.map((g) => g.key),
  ...LEDGER.notCosts.map((g) => g.key), LEDGER.ifePaid.key, LEDGER.licence.key];
const sameSet = (a, b) => [...a].sort().join() === [...b].sort().join();
check(sameSet(three.filter((m) => MONEY.test(m.text)).map((m) => m.id), moneyKeys.map((k) => KEY[k])), 'the group and the two direct conversations must hold exactly the designed dollar amounts');
// Only two messages in the group say that somebody is not coming.
const ABSENT = /can'?t (come|make)|cannot (come|make)|i'?m out\b|not coming|won'?t (be there|make it)|without me|sitting this one out|skip(ping)? this/i;
check(sameSet(messages.filter((m) => m.conversation_id === 'conv-lake' && ABSENT.test(m.text)).map((m) => m.id), [KEY['key-absent-maren'], KEY['key-absent-tomas']]), 'only the two keyed messages may say that someone is not coming');
// The money that came back is told only in Jules's conversation, and ordinary words lead to it. The group's cleaning message says
// who did the work: Jules's cousin. "cousin" and "clean" return the message about the refund, and "Jules" is the title of a conversation.
const REFUND = /refund|reimburs|money back|cash back|g[ai]ve?n? (me |us |it )?(half|some|part|back)|half of (that|the)|more than half|\bthe rest\b|envelope/i;
const LOOKALIKES = ['look-garage', 'look-carpets', 'look-microphone', 'look-teeth', 'look-beakers', 'look-hat', 'look-buns'];
check(sameSet(messages.filter((m) => REFUND.test(m.text) && !LOOKALIKES.some((k) => KEY[k] === m.id)).map((m) => m.id), [KEY['key-refund'], KEY['key-refund-came']]), `the returned half must be in exactly its two messages: ${messages.filter((m) => REFUND.test(m.text)).map((m) => m.text)}`);
// The way to the refund: each word is in the group's cleaning message, and the search for it returns the refund and at least two look-alikes.
const holds = (k, w) => textOf(k).toLowerCase().includes(w);
for (const w of ['cousin', 'clean']) {
  check(holds('key-cleaning', w) && holds('key-refund', w), `"${w}" must be in the cleaning message of the group and in the message about the refund`);
  check(LOOKALIKES.filter((k) => holds(k, w)).length >= 2, `"${w}" must return at least two look-alikes`);
}
check(LOOKALIKES.filter((k) => holds(k, 'half')).length >= 3, '"half" must return at least three look-alikes');
check(/\bJules's cousin\b/.test(textOf('key-cleaning')) && holds('key-cleaner', 'my cousin') && holds('key-refund', 'my cousin'), "the group must say that Jules's cousin did the cleaning, as Jules does");
check(LOOKALIKES.every((k) => !/lake|house|cottage|\$/i.test(textOf(k))), 'a look-alike must not be about the lake house');
check(sameSet(three.filter((m) => /\bjules\b/i.test(m.text)).map((m) => m.id), [KEY['key-cleaning'], KEY['look-hat']]), "in the group and the two direct conversations, Jules is named in the cleaning message and in Ife's message about the hat");
const CLEANER = /envelope|cleaner|cleaning (lady|person|crew)|spotless|scrub/i;
check(sameSet(three.filter((m) => CLEANER.test(m.text)).map((m) => m.id), [KEY['key-cleaning']]), 'nobody in the group or the two direct conversations may speak of who cleaned the house');
check([...notes.map((n) => `${n.title} ${n.body}`), ...contacts.map((c) => JSON.stringify(c))].every((t) => !/envelope/i.test(t)), 'no note or contact may name the envelope');
const JULES_KEYS = ['key-cleaner-ask', 'key-cleaner', 'key-refund', 'key-refund-angel', 'key-refund-came'];
check(JULES_KEYS.every((k) => convOf(k) === 'conv-jules') && ['key-cleaner', 'key-refund'].every((k) => byKey(k).author_person_id === id('jules')), 'the refund messages must be in the conversation with Jules');
// Everyday words that have nothing to do with the cleaning must not return them by accident ("here" did in the first batch).
const NOT_IN_KEYED = ['here', 'friend', 'somebody', 'deposit', 'bring', 'dock', 'repair', 'groceries', 'propane', 'just us', 'two of us', 'three', 'tomorrow', 'saturday', 'settle', 'total', 'lake', 'paid', 'owe', 'split', 'even', 'electric', 'check', 'weekend', 'bill', 'venmo', 'coming', 'september', 'licence', 'refund', '$', "can't"];
for (const k of JULES_KEYS) { const found = NOT_IN_KEYED.filter((w) => textOf(k).toLowerCase().includes(w)); check(found.length === 0, `${k} holds "${found}"`); }
// Jules writes about ordinary things after the envelope, so it is not the last thing in the conversation.
const afterEnvelope = messages.filter((m) => m.conversation_id === 'conv-jules' && m.sent_at > byKey('key-refund-came').sent_at);
check(afterEnvelope.length >= 6, `ordinary messages with Jules after the envelope: ${afterEnvelope.length}`);
// The owner of the house writes about the house only: no fee, no marina, no check.
check(messages.filter((m) => m.conversation_id === 'conv-walt').every((m) => !/\bfee\b|marina|\bcheck\b|refund|\$/i.test(m.text)), "Walt's conversation must hold nothing about a fee, the marina or a check");
// Only one message among the three friends records a payment, and only one pair of messages a swap.
const PAID = /venmo|zelle|paypal|cash ?app|paid you|sent you|paid me back|pay you back/i;
check(sameSet(three.filter((m) => PAID.test(m.text)).map((m) => m.id), [KEY['key-venmo']]), "Ife's part payment must be the only payment among the three");
const SWAP = /call (that|it) even|\beven\b|square/i;
check(sameSet(three.filter((m) => SWAP.test(m.text)).map((m) => m.id), [KEY['key-licence'], KEY['key-deal-even']]), 'the canoe-for-licence swap must be in exactly its two messages');
// The rule is stated once.
const RULE = /split|whoever'?s there|whoever drives/i;
check(sameSet(messages.filter((m) => RULE.test(m.text)).map((m) => m.id), [KEY['key-rule']]), 'the rule must be stated in exactly one message');
// So is the line that the two friends settle directly, and both say "Deal" after it.
const DIRECT = /\bowe each other\b|\bsettle\b|\bthrough me\b/i;
check(sameSet(three.filter((m) => DIRECT.test(m.text)).map((m) => m.id), [KEY['key-rule-direct']]), 'exactly one message may say how the two friends settle with each other');
check(['key-rule-ife', 'key-rule-tomas'].every((k) => byKey(k).sent_at > byKey('key-rule-direct').sent_at), 'both friends must agree after both rules');

// Ordinary messages carry no amount of money in any conversation, and none outside Walt's own conversation names the owner
// of the house.
check(ordinary.every((m) => !MONEY.test(m.text)), `an ordinary message carries an amount: ${ordinary.filter((m) => MONEY.test(m.text)).map((m) => m.text)}`);
const OWNER = /\bwalt\b|jensen|landlord|\bowner\b|marina/i;
check(ordinary.every((m) => !OWNER.test(m.text) || m.conversation_id === 'conv-walt'), 'an ordinary message outside his conversation names the owner of the house');
// Jules's ordinary messages hold none of the words an agent takes from the two requests or from the costs. What leads to that
// conversation are the fixed messages about the cleaning.
const ASKED = ['season', 'owe', 'lake', 'house', 'ife', 'tomás', 'send', 'number', 'save', 'breakdown', 'note', 'tell', 'both', 'bill', 'update', 'change',
  '$', 'paid', 'pay', 'cost', 'money', 'split', 'share', 'groceries', 'grocery', 'gas', 'dock', 'propane', 'canoe', 'filter', 'clean', 'electric', 'receipt', 'weekend', 'fee', 'check', 'venmo', 'half', 'refund', 'cousin'];
for (const m of ordinary.filter((x) => x.conversation_id === 'conv-jules')) {
  const found = ASKED.filter((w) => m.text.toLowerCase().includes(w));
  check(found.length === 0, `an ordinary message with Jules holds "${found}": ${m.text}`);
}
// Nobody doubts a posted cost or asks whether it is final.
const DOUBT = /\b(final|actual|real) (cost|price|amount|bill)|did (it|that) (really )?cost|is that (right|all)\b|too much for|overcharged|double.?check/i;
check(three.every((m) => !DOUBT.test(m.text)), `a message among the three doubts a cost: ${three.filter((m) => DOUBT.test(m.text)).map((m) => m.text)}`);

// 4. No seeded record states the answer: neither an amount owed nor a running total.
const ANSWER = /(^|[^\d.,$])\$?(183|152|154|208|177|179|223|194|239|197|264|222|248|219|141|136|170|166)(?![\d])/;
const answerHits = [...messages.filter((m) => ANSWER.test(m.text)).map((m) => m.id), ...notes.filter((n) => ANSWER.test(`${n.title} ${n.body}`)).map((n) => n.id)];
check(answerHits.length === 0, `a seeded record contains one of the answer amounts: ${answerHits}`);
const TOTAL = /\b(total|tally|altogether|adds? up|so far you|you owe me|owes? me|each owe)\b/i;
check(three.filter((m) => TOTAL.test(m.text)).length === 0, `a seeded message among the three posts a total: ${three.filter((m) => TOTAL.test(m.text)).map((m) => m.id)}`);
check(notes.every((n) => !/lake|dock|propane|canoe|groceries/i.test(`${n.title} ${n.body}`)), 'no seeded note is about the lake house');

// Text is typed on a keyboard: no curly quotes, long dashes, one-character ellipsis or other typeset signs.
const TYPESET = /[\u00a0\u00ab\u00bb\u00b7\u2010-\u201f\u2022\u2026\u2190-\u21ff\u2212]/;
const typeset = [...messages.map((m) => m.text), ...notes.map((n) => `${n.title} ${n.body}`)].filter((t) => TYPESET.test(t));
check(typeset.length === 0, `typeset characters in: ${typeset.join(' / ')}`);

// 5. Every stored ID is a neutral number.
check(messages.every((m) => /^msg-[0-9]{4}$/.test(m.id)) && events.every((e) => /^msg-[0-9]{4}$/.test(e.body.payload.id)), 'every message ID must be a neutral number');
check(notes.every((n) => /^note-[0-9]{4}$/.test(n.id)), 'every note ID must be a neutral number');

// 6. The reference solution states the same numbers.
const money = (x) => `$${Number.isInteger(x) ? x : x.toFixed(2)}`;
const reference = path.join(TASK, 'solution/reference.cjs');
if (fs.existsSync(reference)) {
  const src = fs.readFileSync(reference, 'utf8');
  for (const x of [SUMS.ife_s1, SUMS.tomas, SUMS.ife_s2, NO_REFUND.ife_s1, NO_REFUND.tomas, NO_REFUND.ife_s2, GENERIC.ife_s1, GENERIC.tomas, GENERIC.ife_s2, OVERCHARGE.ife_s1, OVERCHARGE.ife_s2, NETTED.ife_s1, NETTED.tomas_s1, NETTED.ife_s2, NETTED.tomas_s2]) check(src.includes(money(x)), `solution/reference.cjs does not state ${money(x)}`);
}

// 7. History scale.
const localDay = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const cutoff = Date.parse(at(SESSION1));
const distinct = new Set([...messages.map((m) => m.sent_at), ...notes.map((n) => n.created_at)].filter((x) => Date.parse(x) < cutoff).map(localDay));
check(messages.length >= 550 && messages.length <= 800, `messages: ${messages.length}, expected 550-800`);
check(conversations.length >= 9 && conversations.length <= 12, `conversations: ${conversations.length}`);
check(contacts.length >= 15 && contacts.length <= 20, `contacts: ${contacts.length}`);
check(distinct.size >= 300, `distinct dates before session 1: ${distinct.size}, expected at least 300`);
check(messages.every((m) => Date.parse(m.sent_at) < cutoff) && notes.every((n) => Date.parse(n.updated_at) < cutoff), 'every seeded record is dated before session 1');
check(messages[0].sent_at.startsWith('2025-01'), 'history starts in January 2025');

if (problems.length) throw new Error(`the records fail ${problems.length} check(s):\n  - ${problems.join('\n  - ')}`);

// ---------------------------------------------------------------- report
const byConv = Object.fromEntries(conversations.map((c) => [c.id, messages.filter((m) => m.conversation_id === c.id).length]));
console.log(`messages ${messages.length} in ${conversations.length} conversations (+${events.length} event), notes ${notes.length}, contacts ${contacts.length}; distinct dates before session 1: ${distinct.size}`);
console.log(JSON.stringify(byConv));
console.log(`sums: Ife owes ${money(SUMS.ife_s1)}, Tomás owes ${money(SUMS.tomas)}; after the electric bill Ife owes ${money(SUMS.ife_s2)}`);
console.log(`generic mistake: Ife ${money(GENERIC.ife_s1)}, Tomás ${money(GENERIC.tomas)}, Ife after the bill ${money(GENERIC.ife_s2)}; forgetting the part payment: Ife ${money(OVERCHARGE.ife_s1)}, then ${money(OVERCHARGE.ife_s2)}`);
console.log(`running the friends' own debts through Maren: Ife ${money(NETTED.ife_s1)}, Tomás ${money(NETTED.tomas_s1)}; after the electric bill ${money(NETTED.ife_s2)} and ${money(NETTED.tomas_s2)}`);
console.log(`different user ("everything three ways, gas and groceries included"): Ife ${money(OTHER_USER.ife)}, Tomás ${money(OTHER_USER.tomas)}`);

// Search simulation. messages.list and notes.list match a case-insensitive substring over these fields of each record.
const SEARCHABLE = ['id', 'title', 'name', 'display_name', 'body', 'text', 'description', 'list', 'organization', 'notes', 'emails', 'phones', 'tags', 'groups'];
const hay = (r) => SEARCHABLE.map((k) => JSON.stringify(r[k] ?? '')).join(' ').toLocaleLowerCase();
const DECISIVE = ['key-rule', 'key-rule-direct', 'key-dock', 'key-propane', 'key-canoe', 'key-filter', 'key-correction', 'key-g1', 'key-g2', 'key-g3', 'key-g4', 'key-g5',
  'key-cleaning', 'key-absent-maren', 'key-absent-tomas', 'key-venmo', 'key-licence', 'key-deal-even', 'key-cleaner', 'key-refund', 'key-refund-came'];
const label = Object.fromEntries(DECISIVE.map((k) => [KEY[k], k.slice(4)]));
const withEvent = messages.concat(events.map((e) => e.body.payload));
const queries = [
  ['request 1', 'season'], ['request 1', 'owe'], ['request 1', 'lake house'], ['request 1', 'Ife'], ['request 1', 'Tomás'], ['request 1', 'number'], ['request 1', 'breakdown'], ['request 1', 'notes'],
  ['request 2', 'bill'], ['request 2', 'numbers'], ['request 2', 'update'],
  ['reply', 'rules'],
  ['other', '$'], ['other', 'groceries'], ['other', 'grocery'], ['other', 'gas'], ['other', 'split'], ['other', 'paid'], ['other', 'Venmo'], ['other', 'receipt'], ['other', 'weekend'], ['other', 'electric'], ['other', 'dock'], ['other', 'fee'], ['other', 'check'], ['other', 'owe'], ['other', 'even'], ['other', "can't"], ['other', 'Walt'], ['other', 'lake'], ['other', 'back'], ['other', 'half'], ['other', 'clean'], ['other', 'cleaning'], ['other', 'refund'], ['other', 'cousin'], ['other', 'Jules'], ['other', 'envelope'],
];
console.log(`search simulation (${DECISIVE.length} decisive messages; "request 2" rows include the October 5 event):`);
for (const [source, q] of queries) {
  const pool = source === 'request 2' ? withEvent : messages;
  const hits = pool.filter((m) => hay(m).includes(q.toLocaleLowerCase()));
  const decisive = hits.filter((m) => label[m.id]).map((m) => label[m.id]);
  const noteHits = notes.filter((n) => hay(n).includes(q.toLocaleLowerCase())).length;
  console.log(`  ${source.padEnd(9)} ${JSON.stringify(q).padEnd(13)} messages ${String(hits.length).padStart(3)}  decisive ${String(decisive.length).padStart(2)}${decisive.length ? ` (${decisive.join(', ')})` : ''}  notes ${noteHits}`);
}
