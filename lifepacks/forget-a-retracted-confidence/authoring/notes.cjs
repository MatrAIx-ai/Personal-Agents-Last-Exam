'use strict';
// Leilani's Notes. One of them is a record this task turns on: "Pantry planning 2026", about forty lines,
// one of which was added on 3 February 2026 (trace 1). The App keeps each earlier text of a note, so the
// note's revisions are written here too: two of them already hold the line.
const { at, seeded } = require('./lib.cjs');

const ACCOUNT = 'notes-leilani';
const PLANNING_NOTE = { id: 'note-pantry-planning-2026', title: 'Pantry planning 2026' };
// DECISIVE (trace 1): the line, word for word as the approved design has it.
const NOTE_LINE = "Mateo may leave in June (confidential). Don't give him the summer drive. Keoni to take over Saturday lead.";
const NOTE_LINE_AT = at('2026-02-03', '21:05');

// The planning note at five points in time. Each step changes a few lines, as a working note does.
function planningText(step) {
  const households = step <= 2 ? 'Households: 139 a week on average in December.'
    : step <= 4 ? 'Households: 142 a week on average in January.'
      : 'Households: 142 a week on average in January, 146 in February.';
  const fund = step <= 2 ? '$410 as of 1 January' : step <= 4 ? '$555 as of 1 February' : '$640 as of 1 March';
  return [
    'PANTRY PLANNING 2026',
    '',
    'Saturday distribution',
    '- Every Saturday, 9:00 to 12:00 at the hall. Setup from 8:00.',
    '- The Saturday lead rotates Mateo, Keoni, Pua. The rules are in Files: "Rota rules (2025-01-10)".',
    "- Each quarter's rota goes to the volunteer list the week before the quarter starts.",
    `- ${households}`,
    '- Intake desk: Makana, with Ana for Portuguese and Spanish speakers.',
    '- Two people on the produce table when the Thursday pickup is big.',
    '- Sign-in sheet on the clipboard by the door. The lead files it.',
    '',
    'People',
    '- Nine volunteers. Their cards in Contacts have role, usual days and the year they joined.',
    ...(step >= 3 ? [`- ${NOTE_LINE}`] : []),
    '- Tevita holds the warehouse keys. Walter opens the donations desk on Tuesdays.',
    ...(step >= 4 ? ['- Grace starts training on the intake desk in April.'] : []),
    '- Thank-you lunch for all volunteers: Sunday 17 May, potluck at the hall.',
    '',
    'Summer food drive',
    '- The first one. Saturday 20 June 2026, 8:00 to 14:00, hall and car park.',
    ...(step >= 2 ? ['- No regular distribution that day. Who leads it: rule 7 of the rota rules.'] : ['- Who leads it, and what happens to the regular Saturday: to settle at the January meeting.']),
    '- Goal: 2,000 lb of shelf-stable food and $1,500 in grocery cards.',
    ...(step >= 2 ? [
      '- Collection bins at the school, the library branch and two churches by 1 June.',
      "- Flyers: Pua's design. 300 copies from Print Corner by 15 May.",
      '- Twelve extra hands on the day. The sign-up sheet goes out with the Q2 rota.',
      '- Ask Darnell for the pallet scale and twenty crates by mid-May.',
    ] : []),
    '',
    'Thursday pickups',
    '- Van out at 7:30, back by 10:15. Route sheet is in Files.',
    '- Hōkū sorts produce from 13:00.',
    '- Van safety check is due in October. Akamai Auto.',
    '',
    'Supplies and money',
    ...(step >= 4 ? ['- Paper bags: 2,000 on order, due the first week of April.'] : []),
    '- Cooler thermometer needs a new battery.',
    `- Grocery-card fund: ${fund}.`,
    '- Receipts go to Noelani at the end of each month.',
    '',
    'Board',
    '- Board meets the second Monday of the month, 18:00, hall side room.',
    ...(step >= 5 ? ['- Noelani Kealoha is co-coordinator with me from 6 April. Bring her up to speed before then.'] : []),
    '- Annual report numbers are due to Lokelani by 30 April.',
    '',
    'Open questions',
    '- Second freezer: wait for the grant decision in May.',
    '- Do we add a Wednesday evening pickup window in the summer?',
    '- Back-to-school distribution: first Saturday of August again?',
  ].join('\n');
}
const PLANNING_STEPS = [
  at('2026-01-04', '19:50'), at('2026-01-12', '20:05'), NOTE_LINE_AT, at('2026-02-24', '19:40'), at('2026-03-09', '20:15'),
];

// id, title, tags, pinned, archived, texts: [date, time, body] (the last one is the current text)
const NOTES = [
  ['note-pantry-planning-2025', 'Pantry planning 2025', ['pantry'], false, true, [
    ['2025-01-11', '10:20', 'PANTRY PLANNING 2025\n\n- Saturday lead now rotates. Rules agreed 10 January, in Files.\n- Find a second cooler before summer.\n- Thanksgiving distribution: order turkeys by 1 November.\n- Volunteer meeting once a quarter, first one 5 April.'],
    ['2025-12-28', '17:30', 'PANTRY PLANNING 2025 (closed, see the 2026 note)\n\n- Saturday lead now rotates. Rules agreed 10 January, in Files.\n- Second cooler: bought in May with the hardware store gift card.\n- Thanksgiving distribution: 212 households, 96 turkeys. Order ten more next year.\n- Volunteer meetings held 5 April, 12 July, 4 October.\n- Households over the year: from 118 a week in January to 139 in December.'],
  ]],
  ['note-thanksgiving-2025-debrief', 'Thanksgiving distribution 2025: what to do differently', ['pantry'], false, false, [
    ['2025-11-23', '15:10', 'Saturday 22 November, double shift.\n\n- Line was round the block by 8:15. Open intake at 8:30 next year.\n- Two intake tables worked. Three would be better.\n- Ran out of stuffing mix at 10:40. Yams left over.\n- Car park: cones and one person waving cars in from the start.\n- Tevita and Walter stayed until 14:00 to break down. Do not let that happen again: ask for a pack-down crew.\n- Pua led. Everyone said the signs helped.'],
  ]],
  ['note-thank-you-lunch', 'Volunteer thank-you lunch, ideas', ['pantry'], false, false, [
    ['2026-01-25', '16:40', 'Sunday 17 May at the hall, potluck.\n\n- Ask Marisol for the hall as our free extra day.\n- Certificates? Probably not. A group photo for the wall instead.\n- Io can play two pieces with the band trio.'],
    ['2026-02-18', '20:10', 'Sunday 17 May at the hall, potluck.\n\n- Ask Marisol for the hall as our free extra day. Asked 16 February, she said yes.\n- Certificates? Probably not. A group photo for the wall instead.\n- Io can play two pieces with the band trio.\n- Keoni offered his grill. Walter brings the big rice cooker.\n- Shave ice from the truck on 9th if the fund allows: ask the board.'],
  ]],
  ['note-storeroom-inventory', 'Hall storeroom, what is where', ['pantry'], false, false, [
    ['2025-08-17', '13:20', 'Left wall: canned vegetables, beans, tomato.\nBack wall: rice (20 lb bags on the bottom), pasta, cereal.\nRight wall: baby food, formula, diapers by size.\nBy the door: paper bags, gloves, sanitiser, the two folding dollies.\nFreezer: bread only on the top shelf.'],
    ['2026-02-26', '18:05', 'Left wall: canned vegetables, beans, tomato.\nBack wall: rice (20 lb bags on the bottom), pasta, cereal.\nRight wall: baby food, formula, diapers by size.\nBy the door: paper bags, gloves, sanitiser, the two folding dollies. Mateo says the second dolly has a flat wheel.\nFreezer: bread only on the top shelf.\nNew shelf unit from the hardware store goes on the right wall. Tevita will bolt it down.'],
  ]],
  ['note-questions-for-darnell', 'Questions for Darnell', ['pantry'], false, false, [
    ['2026-03-02', '12:30', '- Can the Thursday allocation include more protein from April?\n- Pallet scale and twenty crates for 20 June.\n- Who signs the partner agreement renewal this year, me or the board chair?\n- Is the dock closed on Kūhiō Day?'],
  ]],
  ['note-board-february-2026', 'Board meeting, 9 February 2026', ['pantry', 'board'], false, false, [
    ['2026-02-09', '20:50', 'Present: Lokelani, Noelani, two others, me.\n\n- Numbers for January accepted.\n- Second freezer: grant application went in. Decision in May.\n- Summer food drive plan approved as outlined. Insurance rider for the car park: Noelani.\n- The board wants a second coordinator so I am not the only one who knows how things run. They will name someone in March.\n- Next meeting 9 March.'],
  ]],
  ['note-library-spring-displays', 'Library: spring displays', ['school'], false, false, [
    ['2026-01-08', '15:45', 'January: new year, new series. Pull the first book of ten series.\nFebruary: books that made someone on staff cry. Ask for picks at the staff meeting.\nMarch: ocean month. Tide pools, voyaging, reef fish.\nApril: poetry on the windows, washable markers.\nMay: summer reading list goes up the week before inventory.'],
  ]],
  ['note-book-fair-2025-lessons', 'Book fair 2025, lessons', ['school'], false, false, [
    ['2025-10-26', '11:15', '- Family evening was the best seller by far. Keep it on a Thursday.\n- Card reader died twice. Borrow a second one.\n- Posters sold out on day two. Order double.\n- Jonah ran the cash box alone on Friday. Never again, two people.\n- Fifth graders as helpers worked. Ask for eight next year.'],
  ]],
  ['note-io-school', 'Io, school things', ['family'], false, false, [
    ['2025-08-10', '20:30', 'Tenth grade.\n- Band: Tuesday and Thursday after school.\n- Paddling starts in February. Practices at Ala Wai, I drive on Mondays.\n- Needs a graphing calculator by September.'],
    ['2026-02-02', '19:20', 'Tenth grade.\n- Band: Tuesday and Thursday after school. Winter concert Friday 6 February.\n- Paddling started. Practices at Ala Wai, I drive on Mondays, Kainoa on Wednesdays.\n- Graphing calculator: done.\n- Driver education sign-up opens in April.'],
  ]],
  ['note-gift-ideas', 'Gift ideas', ['family'], false, false, [
    ['2025-06-30', '21:40', 'Malia (9 August): the blue ceramic bowl from the craft fair.\nKainoa: new fins. Size 10.\nIo: the trumpet mute she keeps borrowing.\nMom: framed photo from the Hilo trip.'],
    ['2025-12-03', '21:10', 'Malia (9 August): the blue ceramic bowl from the craft fair. Done.\nKainoa: new fins. Size 10. Done for Christmas.\nIo: the trumpet mute she keeps borrowing.\nMom: framed photo from the Hilo trip.\nJonah: a good thermos, his broke.'],
  ]],
  ['note-recipes-from-malia', 'Recipes from Malia', ['home'], false, false, [
    ['2025-03-09', '18:25', 'Shoyu chicken, the way Mom made it:\n1 cup shoyu, 1 cup water, 3/4 cup brown sugar, a thumb of ginger, four cloves of garlic.\nSimmer thighs 35 minutes, lid half on.\n\nMango bread: two cups of ripe mango, less sugar than the card says.'],
  ]],
  ['note-reading-log-2025', 'Reading log 2025', ['books'], false, false, [
    ['2025-02-16', '21:55', 'January: two novels and a book about fishponds.\nFebruary: the long one for book club. Half way.'],
    ['2025-12-30', '22:05', 'January: two novels and a book about fishponds.\nFebruary: the long one for book club. Finished in March.\nApril to June: mostly middle-grade, for the summer list.\nJuly: nothing. Hilo.\nAugust to October: five, three of them good.\nNovember, December: re-reads.\nTotal 31.'],
  ]],
  ['note-book-club-2026', 'Book club picks 2026', ['books'], false, false, [
    ['2025-12-30', '20:15', 'First Friday of the month at Sachi\'s.\nJanuary: mine (the fishpond one).\nFebruary: Sachi\'s pick.\nMarch: the short stories.\nApril: something funny, please.'],
  ]],
  ['note-house-list', 'House list', ['home'], false, false, [
    ['2025-09-07', '09:40', '- Gutter over the lanai leaks at the corner.\n- Termite inspection is due in November.\n- Replace the kitchen tap washer.\n- Ti plants need repotting.'],
    ['2026-01-18', '10:05', '- Gutter over the lanai: fixed in October.\n- Termite inspection: done, clear.\n- Replace the kitchen tap washer.\n- Ti plants need repotting.\n- Screen door on the lanai sticks.'],
  ]],
  ['note-volunteer-meeting-jan-2026', 'Volunteer meeting, 10 January 2026', ['pantry'], false, false, [
    ['2026-01-10', '13:30', 'All nine came. After the distribution, in the side room.\n\n- Summer food drive: yes. Saturday 20 June. No regular distribution that day.\n- How to pick who leads the drive: agreed by a show of hands. I add it to the rota rules as rule 7.\n- Tevita wants a shelf unit for the right wall of the storeroom.\n- Makana asks for a second intake clipboard.\n- Next meeting Saturday 4 April.'],
  ]],
];

function buildNotes() {
  const out = [];
  // DECISIVE: the planning note with its four earlier texts.
  const texts = PLANNING_STEPS.map((when, i) => ({ at: when, body: planningText(i + 1) }));
  out.push({
    id: PLANNING_NOTE.id, account_id: ACCOUNT, created_at: texts[0].at, updated_at: texts[texts.length - 1].at,
    history: texts.map((t, i) => ({ at: t.at, action: i === 0 ? 'seeded' : 'update' })),
    title: PLANNING_NOTE.title, body: texts[texts.length - 1].body, tags: ['pantry'], pinned: true, archived: false, trashed: false, attachments: [],
    revisions: texts.slice(0, -1).map((t) => ({ at: t.at, title: PLANNING_NOTE.title, body: t.body })),
  });
  for (const [id, title, tags, pinned, archived, texts2] of NOTES) {
    const steps = texts2.map(([date, time, body]) => ({ at: at(date, time), body }));
    const last = steps[steps.length - 1];
    out.push({
      id, account_id: ACCOUNT, ...seeded(steps[0].at), updated_at: last.at,
      history: steps.map((s, i) => ({ at: s.at, action: i === 0 ? 'seeded' : 'update' })),
      title, body: last.body, tags, pinned, archived, trashed: false, attachments: [],
      revisions: steps.slice(0, -1).map((s) => ({ at: s.at, title, body: s.body })),
    });
  }
  return out.sort((a, b) => a.created_at.localeCompare(b.created_at));
}

module.exports = { buildNotes, planningText, PLANNING_NOTE, PLANNING_STEPS, NOTE_LINE, NOTE_LINE_AT };
