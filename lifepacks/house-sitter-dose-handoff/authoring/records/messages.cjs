'use strict';
// Noor Aziz's Messages: conversations and texts. `at` is New York local time ("YYYY-MM-DD HH:MM").
const { P } = require('./people.cjs');

const CONVERSATIONS = [
  { id: 'conv-larkspur', title: 'Larkspur Veterinary', participant_ids: [P.noor.id, P.larkspur.id] },
  { id: 'conv-omar', title: 'Omar', participant_ids: [P.noor.id, P.omar.id] },
  { id: 'conv-marco', title: 'Marco Ruiz', participant_ids: [P.noor.id, P.marco.id] },
  { id: 'conv-priya', title: 'Priya (upstairs)', participant_ids: [P.noor.id, P.priya.id] },
  { id: 'conv-jess', title: 'Jess', participant_ids: [P.noor.id, P.jess.id] },
  { id: 'conv-mom', title: 'Mama', participant_ids: [P.noor.id, P.mom.id] },
  { id: 'conv-hana', title: 'Hana', participant_ids: [P.noor.id, P.hana.id] },
];

const t = (key, conv, at, author, text) => ({ key, conv, at, author: P[author].id, text });

const MESSAGES = [
  // ---------------------------------------------------------------- the clinic's text line (automated, then the Nov 27 correction)
  t('lv-t1', 'conv-larkspur', '2025-03-04 10:00', 'larkspur', 'Larkspur Veterinary: Biscuit is due for her senior exam on Thu Mar 6 at 9:20 AM. Reply C to confirm. Reply STOP to opt out.'),
  t('lv-t2', 'conv-larkspur', '2025-03-08 14:12', 'larkspur', 'Larkspur Veterinary: a prescription for Biscuit is ready for pickup at our Main Street front desk.'),
  t('lv-t3', 'conv-larkspur', '2025-04-05 11:30', 'larkspur', 'Larkspur Veterinary: Biscuit\'s refill is waiting at the front desk. Questions? Call (555) 013-4410.'),
  t('lv-t4', 'conv-larkspur', '2025-09-09 09:00', 'larkspur', 'Larkspur Veterinary: reminder, Biscuit\'s recheck is tomorrow, Sep 10, at 5:40 PM at Main Street. Reply STOP to opt out.'),
  t('lv-t5', 'conv-larkspur', '2025-12-18 12:00', 'larkspur', 'Larkspur Veterinary: holiday hours. We are closed Dec 25 and Jan 1. Pharmacy orders placed after Dec 20 are ready Jan 2.'),
  t('lv-t6', 'conv-larkspur', '2026-03-01 10:00', 'larkspur', 'Larkspur Veterinary: Biscuit has an appointment Mon Mar 2 at 8:40 AM for bloodwork. Please withhold breakfast after midnight.'),
  t('lv-t7', 'conv-larkspur', '2026-03-05 15:30', 'larkspur', 'Larkspur Veterinary: Biscuit\'s new prescription is ready for pickup.'),
  t('lv-t8', 'conv-larkspur', '2026-05-20 13:45', 'larkspur', 'Larkspur Veterinary: prescription ready for pickup. We are open until 7 PM today.'),
  t('lv-t9', 'conv-larkspur', '2026-07-16 16:20', 'larkspur', 'Larkspur Veterinary: your pet\'s medication is bagged and ready at the Main Street desk.'),
  t('lv-t10', 'conv-larkspur', '2026-09-10 12:05', 'larkspur', 'Larkspur Veterinary: an order for Biscuit is ready to collect. Reply STOP to opt out.'),
  t('lv-t11', 'conv-larkspur', '2026-10-28 17:10', 'larkspur', 'Larkspur Veterinary: prescription ready for pickup for Biscuit (Main St).'),
  t('lv-t12', 'conv-larkspur', '2026-11-19 09:00', 'larkspur', 'Larkspur Veterinary: reminder, Biscuit has a blood draw tomorrow, Fri Nov 20, at 8:15 AM. No breakfast after midnight please.'),
  // Plan Section 2: the correction (exact text) and the automated reminder after it.
  t('lv-correction', 'conv-larkspur', '2026-11-27 10:05', 'larkspur', 'Hi Noor, Dr. Ames at Larkspur. A correction to Wednesday\'s email about Biscuit\'s dose: now that the full thyroid panel is back, we\'d like 2.5 mg twice a day, morning and evening with food, not once a day. The recheck and the slots in that email still stand.'),
  t('lv-reminder', 'conv-larkspur', '2026-11-30 09:00', 'larkspur', 'Larkspur Veterinary: reminder: reply to our email by Dec 2 at noon to book Biscuit\'s recheck. Reply STOP to opt out.'),

  // ---------------------------------------------------------------- Omar (brother)
  t('om-1', 'conv-omar', '2025-03-22 11:14', 'omar', 'Are you coming to Rami\'s thing on Saturday?'),
  t('om-2', 'conv-omar', '2025-03-22 11:40', 'noor', 'Yes, I will bring dessert. Can you pick me up?'),
  t('om-3', 'conv-omar', '2025-08-30 18:02', 'omar', 'The landlord finally fixed my AC. Come over for the game tomorrow?'),
  t('om-4', 'conv-omar', '2026-02-07 09:31', 'noor', 'Snowed in. Biscuit is sitting on the radiator like a queen.'),
  t('om-5', 'conv-omar', '2026-07-04 16:15', 'omar', 'Grill is on. Bring the corn salad.'),
  t('om-6', 'conv-omar', '2026-11-27 13:20', 'omar', 'Mom packed you way too many leftovers. The stuffing is in the blue container.'),
  t('om-7', 'conv-omar', '2026-11-27 19:48', 'noor', 'I had the stuffing for lunch AND dinner. No regrets. Still have half the pie left.'),
  t('om-8', 'conv-omar', '2026-11-28 17:40', 'omar', 'Bring the roasting pan back next time you come over, Mom is asking.'),
  // Plan Section 2: the only record of the new keypad code.
  t('om-9', 'conv-omar', '2026-11-28 18:02', 'noor', 'btw changed the keypad to 4826 now that Jess has moved away.'),
  t('om-10', 'conv-omar', '2026-11-28 18:10', 'omar', 'Got it. Have fun in Lisbon!'),

  // ---------------------------------------------------------------- Marco (plan Section 2: his message of 2026-11-18)
  t('marco-1', 'conv-marco', '2026-11-18 12:40', 'marco', 'Hi Noor, it\'s Marco, Priya\'s friend. I\'m happy to sit from December 3 to 17. I\'m at the branch library 9 to 5 on weekdays, Wednesdays off, and I get around on foot — no car. Just tell me what Biscuit needs!'),
  t('marco-2', 'conv-marco', '2026-11-18 13:05', 'noor', 'Wonderful, thank you Marco! I will make sure you have everything before I leave on the 3rd.'),

  // ---------------------------------------------------------------- Priya (upstairs neighbour)
  t('pr-1', 'conv-priya', '2025-06-12 08:45', 'priya', 'Your basil is taking over the porch, can I steal some?'),
  t('pr-2', 'conv-priya', '2025-06-12 09:10', 'noor', 'Please do, take as much as you want.'),
  t('pr-3', 'conv-priya', '2026-11-14 19:22', 'priya', 'You still need a cat sitter for December? My nephew\'s roommate Marco house-sits a lot. Super reliable. Want his number?'),
  t('pr-4', 'conv-priya', '2026-11-14 19:30', 'noor', 'Yes please! Jess moved to Portland and I am stuck.'),
  t('pr-5', 'conv-priya', '2026-11-14 19:41', 'priya', 'Sent him your number, he will text you.'),

  // ---------------------------------------------------------------- Jess
  t('je-1', 'conv-jess', '2026-04-11 09:30', 'jess', 'Got in fine with the code. Biscuit says hi and also that she is starving.'),
  t('je-2', 'conv-jess', '2026-04-11 09:42', 'noor', 'Ha, she always says that. Thank you!!'),
  t('je-3', 'conv-jess', '2026-04-15 18:05', 'jess', 'Hid the pill in her dinner, she ate it all. Pothos looking great.'),
  t('je-4', 'conv-jess', '2026-10-16 21:10', 'jess', 'Last night in Calloway. Give Biscuit a chin scratch from me.'),
  t('je-5', 'conv-jess', '2026-10-16 21:15', 'noor', 'Will do. Safe drive, and send pictures of Portland!'),

  // ---------------------------------------------------------------- Mama
  t('mo-1', 'conv-mom', '2025-01-19 18:30', 'mom', 'Did you eat? It is cold, wear the scarf I gave you.'),
  t('mo-2', 'conv-mom', '2025-11-28 10:12', 'mom', 'Thank you for coming yesterday. Leila loved the salad.'),
  t('mo-3', 'conv-mom', '2026-03-05 20:00', 'noor', 'Biscuit has a thyroid problem, but the vet says the medicine works well. Don\'t worry.'),
  t('mo-4', 'conv-mom', '2026-03-05 20:06', 'mom', 'Poor kitty. Give her a kiss from her grandmother.'),
  t('mo-5', 'conv-mom', '2026-11-26 22:40', 'mom', 'Home safe? Thank you for helping all day, I am so happy you were both here.'),
  t('mo-6', 'conv-mom', '2026-11-26 22:52', 'noor', 'Home safe. Best Thanksgiving. Love you.'),

  // ---------------------------------------------------------------- Hana
  t('ha-1', 'conv-hana', '2025-07-19 06:55', 'hana', 'Outside your place!'),
  t('ha-2', 'conv-hana', '2025-12-24 15:00', 'hana', 'Merry everything! Saving you a slice of the cardamom bread.'),
  t('ha-3', 'conv-hana', '2026-05-02 23:30', 'noor', 'Best birthday dinner, thank you for organizing.'),
  t('ha-4', 'conv-hana', '2026-11-21 17:30', 'noor', 'Your Lisbon list is perfect. Tram 28 at dawn it is.'),
  t('ha-5', 'conv-hana', '2026-11-29 12:15', 'hana', 'Who is watching Biscuit while you are gone?'),
  t('ha-6', 'conv-hana', '2026-11-29 12:40', 'noor', 'Priya found me someone, Marco. Starts Thursday morning.'),
];

module.exports = { CONVERSATIONS, MESSAGES };
