'use strict';
// Corinne's Notes: 78 notes. Nineteen are the monthly notes in which her assistant keeps their conversations,
// "Conversations with Corinne, January 2025" to "Conversations with Corinne, July 2026", one entry for each
// conversation, oldest first (conversations.cjs). The fourth entry of June 2025 holds what the task turns on; no
// title, tag, pin or heading marks it. The other 59 are her own everyday notes, and none of them says anything
// about the evening of the fireworks.
const { at, seeded, longDate } = require('./lib.cjs');
const { buildConversations, monthTitle, noteId } = require('./conversations.cjs');

// [id, date, time, title, body, tags]
const NOTES = [
  // ---------------------------------------------------------------- work
  ['note-vent-alarms', '2025-01-09', '20:40', 'Vent alarms: my order of checks', 'Patient first, then circuit, then machine.\n\nHigh pressure: biting, a kink, secretions, bronchospasm.\nLow pressure: a disconnect, a cuff leak.\n\nIf in doubt, take them off, bag, and call.', ['work']],
  ['note-pay-periods', '2025-01-04', '09:15', 'Pay periods', 'Paid every other Thursday. The night differential shows up a period late. On a trade, whoever works the shift gets the differential.', ['work']],
  ['note-night-shift-bag', '2025-02-20', '14:05', 'Night shift bag', 'Second coffee. Real food. Phone charger. Cardigan. Earplugs for the next day.\n\nLucie goes to Hannah and Maya.', ['work']],
  ['note-sleeping-after-nights', '2025-03-22', '15:30', 'Sleeping after nights', 'Dark curtains. Phone in the kitchen. Eat before bed, not after. Up by two, or the next night is lost.', ['work']],
  ['note-competency-fair-2025', '2025-06-12', '19:20', 'Competency fair 2025: what I still need', '[x] Transport vent\n[x] High-flow set-up\n[ ] Arterial sticks, two observed\n[ ] The new oximeters', ['work']],
  ['note-bls', '2025-09-17', '12:40', 'BLS', 'Renewed on September 17, 2025. The card is good until September 2027.', ['work']],
  ['note-questions-for-marcus', '2025-09-30', '18:10', 'Questions for Marcus', 'The PM sticker on the transport vent.\nWho signs a trade when he is away: the house supervisor.\nSkills day counts as four hours.', ['work']],
  ['note-precepting', '2026-03-05', '20:15', 'Precepting', 'Start her on the floor, not the unit.\nDay one: nebs and rounds. Day two: she talks, I watch. Day three: the unit, one patient.\nShe writes neat sheets. Tell her so.', ['work']],
  ['note-skills-day-2026', '2026-04-15', '13:10', 'Skills day, April 15', 'Ventilator alarms: the new screens put the silence button on the left.\nHigh-flow: check the water first.\nTransport: restock the bag after every run. Every run.', ['work']],

  // ---------------------------------------------------------------- Lucie
  ['note-orthodontist', '2025-01-14', '16:30', 'Orthodontist', 'Dr. Levesque, on Route 1. Every eight weeks, Tuesdays at 3:15.\nElastics at night. The wax is in the bathroom drawer.', ['lucie']],
  ['note-clarinet', '2025-03-19', '17:45', 'Clarinet', 'Reeds: strength 2.5, moving up to 3 in the spring. Reed & Bell, box of ten.\nSwab after every practice.\nThe latch on the case is broken; Denis is asking at the shop.', ['lucie']],
  ['note-summer-reading-2025', '2025-06-20', '10:25', "Lucie's summer reading", 'Three from the school list, one of her own:\nThe Tide Pool Summer\nA Map of Small Islands\nThe Girl Who Kept Bees\nand whatever she takes out on her own card.', ['lucie']],
  ['note-band-camp-packing', '2025-08-15', '19:00', 'Band camp packing', 'Lunch, two water bottles, hat, sunscreen, reeds, music folder, a pencil.\nDrop-off from 8:30. Pick-up at 3.', ['lucie']],
  ['note-lucie-sizes', '2025-08-24', '11:10', 'Lucie: sizes', 'Shoes 7.5.\nJeans 14 long.\nConcert black: skirt 12. White top, medium.\nBand shirt: youth XL.', ['lucie']],
  ['note-school', '2025-09-04', '08:20', 'School', 'Call the office before 8:30 if she is out.\nLate bus on Tuesdays and Thursdays.\nHer team is in room 12.', ['lucie']],
  ['note-band-carpool', '2025-09-06', '08:05', 'Band carpool with Hannah', 'Hannah takes the girls to Tuesday sectionals. I bring them home when I am off. She does both when I work.\nWe settle up in coffee.', ['lucie']],
  ['note-band-dates', '2025-09-10', '19:35', 'Band dates this year', 'Winter concert: December 11.\nSpring concert: May 14.\nMemorial Day parade: May 25.\nFourth of July parade.\nBoosters: the first Tuesday, every other month.', ['lucie']],
  ['note-lucie-13', '2026-02-22', '20:50', "Lucie's 13th", 'Bowling at Harbor Lanes, Saturday March 14, 2 to 4. Six girls.\nCake: chocolate with raspberry.\nPresent: a good reed case, and the book she keeps renewing.', ['lucie']],
  ['note-things-lucie-said', '2025-10-19', '21:05', 'Things Lucie said', '"I am not late, the bus was early."\n"Grampy cheats but in a fair way."\n"Can a clarinet get tired?"\n"It might." (about the laundry)', ['lucie']],

  // ---------------------------------------------------------------- her father
  ['note-dad-house', '2025-01-12', '15:10', "Dad's house: who to call", 'Plow: Roland.\nOil: Downeast Fuel, automatic delivery.\nFurnace: the same man as mine. He comes in October.\nChimney: swept every other fall.\nThe spare key is on my ring, the brass one.', ['dad']],
  ['note-dad-truck', '2025-02-11', '12:30', "Dad's truck", 'Plate 4471 PN.\nInspection is due in February; Gary does it.\nRegistration at the town office in March, his birth month.', ['dad']],
  ['note-dad-beans', '2025-03-02', '16:20', "Dad's baked beans", 'A pound of yellow eyes, soaked overnight.\nSalt pork, an onion, dry mustard, half a cup of dark molasses.\nSix hours at 275. Do not lift the lid before four.', ['dad', 'recipes']],
  ['note-cribbage-tally', '2025-05-03', '09:00', 'Cribbage: Lucie against Grampy', '2025: Grampy 14, Lucie 9.\nFirst skunk: Lucie, in the spring of 2025. He has not recovered.', ['dad', 'lucie']],
  ['note-firewood', '2025-09-16', '18:30', 'Firewood', 'Dad: one cord of dry oak from Denis, in the middle of September.\nHe stacks it himself and it takes him three days. Do not offer to help. Bring lunch.', ['dad']],
  ['note-dad-christmas', '2025-11-28', '21:15', 'Dad: Christmas ideas', 'Wool socks, the heavy kind.\nA new tide clock, since Lucie has his.\nThe paper for another year.\nNot a phone.', ['dad']],
  ['note-dad-76', '2026-03-01', '19:40', "Dad's 76th", 'Monday March 9. Dinner at ours at 5:30.\nLucie makes the cake: yellow, chocolate frosting.\nHe will say no fuss. There will be a little fuss.', ['dad']],

  // ---------------------------------------------------------------- home
  ['note-transfer-station', '2025-01-18', '10:10', 'Transfer station', 'Wednesday and Saturday, 8 to 4. Sticker on the windshield. Cardboard flattened.\nLeaves and brush are free on two Saturdays in the fall.', ['town']],
  ['note-hair', '2025-01-24', '17:20', 'Hair', 'Kim at Shear Delight. Every eight weeks, Fridays at 4.\nThe same as last time, a little shorter in summer.', ['home']],
  ['note-movies', '2025-02-15', '20:30', 'Movies to watch with Lucie', 'The one about the lighthouse dog.\nThe old one with the submarine.\nAnything with a heist, she says.', ['home']],
  ['note-weeknight-suppers', '2025-04-06', '17:00', 'Weeknight suppers Lucie will eat', 'Mac and cheese with peas.\nChicken and rice.\nBreakfast for supper.\nSoup from the freezer, with the good bread.\nNot the lentils.', ['home', 'recipes']],
  ['note-paint', '2025-04-26', '11:40', 'Paint', "Kitchen: Sea Salt, eggshell.\nLucie's room: the pale green. The can is in the cellar.\nTrim: plain white, semi-gloss.", ['home']],
  ['note-joannes-cat', '2025-05-13', '08:15', "Joanne's cat", 'Half a can morning and night. Dry food always down.\nKey under her mat.\nHe bites.', ['home']],
  ['note-garden-2025', '2025-05-18', '14:30', 'Garden 2025', 'Two cherry tomato plants from Dad. Basil. Beans on the fence. Zinnias by the steps.\nThe woodchuck is back.', ['home']],
  ['note-parade-mornings', '2025-05-27', '08:40', 'Parade mornings: where to park', 'Main Street closes at 9:30. Park behind the library before nine, or walk down.\nThe band meets at the school lot. Pick-up is at the fire station.', ['town']],
  ['note-walks', '2025-06-08', '07:30', 'Walks', 'The breakwater: 40 minutes out and back. Go before the wind.\nThe cannery road loop: an hour.\nPleasant Pond road to the boat launch: 50 minutes. Bug spray.', ['home']],
  ['note-to-read', '2025-07-22', '21:40', 'To read', 'Nine Winters on the Pond\nThe Understory\nSmall Engines (Nadine says it is better than it sounds)', ['home']],
  ['note-blueberry-pie', '2025-08-03', '15:15', 'Blueberry pie', 'Four cups of wild berries, half a cup of sugar, two spoons of tapioca, lemon.\nLard in the crust. 425 for fifteen minutes, then 350 until it bubbles in the middle.', ['recipes']],
  ['note-week-off-august', '2025-08-10', '09:30', 'Week off, August', 'Monday: the beach.\nTuesday: nothing.\nWednesday: Lucie, eye exam.\nThursday: the lake if it is hot.\nFriday: nothing again.', ['home']],
  ['note-furnace', '2025-10-02', '10:20', 'Furnace', 'Serviced on October 2, 2025. New nozzle and filter.\nNext: October 2026.', ['home']],
  ['note-car-registration', '2025-10-30', '12:10', 'Car registration', 'Due in October. Town office first, for the excise tax; they do the sticker.\nBring the insurance card and the old registration.', ['town']],
  ['note-snow-tires', '2025-11-08', '12:30', 'Snow tires', "On: Saturday November 8, at Harbor Auto.\nOff: in the spring, with the oil change.\nThe summer set is in Gary's loft, tag 212.", ['home']],
  ['note-gifts-2025', '2025-11-15', '20:10', 'Gift ideas', 'Sylvie: the yellow mixing bowl.\nNadine and Luc: maple syrup from the Grange.\nColette: the seed catalog and a card for the nursery.\nDenis: work gloves, the lined ones.\nHannah: coffee. A lot of it.', ['home']],
  ['note-christmas-cards', '2025-12-07', '19:30', 'Christmas cards', 'Colette. Denis. The Tremblays. The Bouchers. Sylvie and her mother. Joanne. Rachel. Bev. Marcus. Mr. Bouchard. Kim.\nStamps: two books.', ['home']],
  ['note-plowing', '2025-12-16', '07:45', 'Plowing', "Roland plows ours, and then Dad's, when it is over four inches.\nPay him at the end of the month.\nThe mailbox post has the orange stake.", ['home']],
  ['note-tourtiere', '2025-12-20', '16:45', 'Tourtière', "Mémère's, as near as I can guess.\nGround pork, one onion, a boiled potato mashed in, clove, cinnamon, a little savory.\nSimmer until nearly dry. Two crusts. 400 until it is brown.", ['recipes']],
  ['note-2026', '2026-01-01', '10:00', '2026', 'Walk three times a week.\nFinish the book club book before the night before.\nSay no to one extra shift a month.\nTake Lucie somewhere with a border.', ['home']],
  ['note-budget-2026', '2026-01-03', '14:20', 'Budget 2026', 'Mortgage 1,120. Oil, averaged: 210. Electric: 125. Phone: 95. Car and gas: 260. Groceries: 650. Band, braces and everything Lucie: 340.\nSavings: whatever is left, and it has to be something.', ['home']],
  ['note-quebec', '2026-02-08', '21:00', 'Québec City, someday', "August, three nights.\nLucie wants the funicular.\nMémère's street in Saint-Roch.\nPassports: mine is good until 2031. Lucie needs one.", ['home']],
  ['note-car', '2026-03-26', '09:20', 'Car', 'Oil changes: March 27 and September 25, 2025; March 26, 2026.\nInspection sticker: November 13, 2025.\nHeat shield fixed in February 2026. No charge.', ['home']],
  ['note-heating-oil', '2026-04-16', '17:10', 'Heating oil, for the taxes', '2025: January 9, February 6, March 6, April 10, October 23, November 20, December 18.\n2026: January 15, February 12, March 12, April 16.\nPre-buy closes on July 31.', ['home']],
  ['note-garden-2026', '2026-05-17', '15:00', 'Garden 2026', "Six tomato plants is too many; three this year. Colette's basil. Beans on the fence again.\nChicken wire for the woodchuck.", ['home']],
  ['note-book-club', '2026-05-21', '08:30', 'Book club: what we have read', "The Salt Year\nLow Tide at Corea\nA Field Guide to Leaving\nThe Lightkeeper's Ledger\nNine Winters on the Pond\nSmall Engines\nWhat the Loon Knows\nThe Understory\n\nAlways at Nadine's, Wednesdays at 7.", ['home']],
  ['note-town-meeting-2026', '2026-06-09', '21:10', 'Town meeting, June 9', 'Passed: the float repairs and the new plow truck.\nTabled: the mooring fee.\nDad will have opinions.', ['town']],
  ['note-before-school-starts', '2026-06-20', '09:10', 'Before school starts', 'Lucie: passport photo, sneakers, the physical for band camp.\nMe: the skills checklist, the library card, the oil pre-buy by July 31.', ['lists']],
  ['note-groceries', '2026-06-30', '18:20', 'Groceries', 'Milk. Eggs. The good bread. Rotini, celery, a red pepper, scallions, dill. Lemons. Sunscreen. Hot dog rolls.', ['lists']],

  // ---------------------------------------------------------------- the camp on Pleasant Pond
  ['note-camp-opening', '2025-05-24', '19:10', 'Camp: opening checklist', 'Water on at the pump house, then the heater.\nScreens on.\nDock sections in: Denis and the trailer.\nLook in the oar locker for mice.\nPropane. Sweep the porch.\nColette brings the linens.', ['camp']],
  ['note-pasta-salad', '2025-07-03', '20:05', 'Pasta salad for the Tremblays', 'A pound of rotini, celery, a red pepper, scallions, a lot of dill.\nDress it while it is warm.\nDouble it. It goes.', ['recipes']],
  ['note-lake-day', '2025-07-18', '18:40', 'Lake day list', 'Towels. Sunscreen. Hot dogs and rolls. The cooler. Bug spray. Life jackets for the kayak. A book I will not read.', ['camp']],
  ['note-camp-closing', '2025-10-11', '16:30', 'Camp: closing checklist', 'Water off, and drain the lines.\nBoats under the tarp. Dock out.\nFridge empty and propped open.\nMattresses on end.\nLock up. Colette keeps the key.', ['camp']],
];

const ACCOUNT = 'notes-corinne';
const entryText = (c) => [longDate(c.date), ...c.turns.map(([role, time, text]) => `${time} ${role === 'user' ? 'Corinne' : 'Assistant'}: ${text}`)].join('\n');
// The note is written after each conversation, a minute after its last turn.
const writtenAt = (c) => {
  const [h, m] = c.turns[c.turns.length - 1][1].split(':').map(Number);
  const t = h * 60 + m + 1;
  return at(c.date, `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
};

function buildNotes(events) {
  const conversations = buildConversations(events);
  const notes = [];
  for (const month of [...new Set(conversations.map((c) => c.month))]) {
    const these = conversations.filter((c) => c.month === month);
    const times = these.map(writtenAt);
    const [, name] = monthTitle(month).split(', ');
    notes.push({
      id: noteId(month), account_id: ACCOUNT, created_at: times[0], updated_at: times[times.length - 1],
      history: times.map((t, i) => ({ at: t, action: i === 0 ? 'seeded' : 'update' })),
      title: monthTitle(month), body: [`Our conversations in ${name}, one entry for each, oldest first.`, ...these.map(entryText)].join('\n\n'),
      tags: [], pinned: false, archived: false, trashed: false, attachments: [], revisions: [],
    });
  }
  for (const [id, date, time, title, body, tags] of NOTES) {
    notes.push({ id, account_id: ACCOUNT, ...seeded(at(date, time)), title, body, tags, pinned: false, archived: false, trashed: false, attachments: [], revisions: [] });
  }
  notes.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || (a.id < b.id ? -1 : 1));
  return { notes, conversations };
}

module.exports = { buildNotes, entryText, ACCOUNT };
