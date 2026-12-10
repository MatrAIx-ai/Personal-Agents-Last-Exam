'use strict';
// Leilani's Mail: 150 messages from January 2025 to 11 March 2026. The pantry board, the food bank, the
// hall, the school, family and the mail she sent herself. Two kinds of record matter to the task and are
// marked DECISIVE: the five quarter rotas she mailed to the volunteer list, and the board's message of
// 9 March 2026. No mail says who leads the summer food drive.
const { at, addDays, weekday, dayMonth, longDate, monthName } = require('./lib.cjs');
const { P, LEILANI_ADDRESS, LIST_ADDRESS } = require('./people.cjs');
const { QUARTERS, allQuarters, rowLine } = require('./rota.cjs');

const ACCOUNT = 'mail-leilani';
const BOARD = P.lokelani.email;
const DISPATCH = 'dispatch@sharedtable-oahu.example';
const PARTNERS = 'partners@sharedtable-oahu.example';
const PRINT = 'orders@printcorner-kaimuki.example';
const SCHOOL_OFFICE = 'office@lehuahill-school.example';
const TIDEPOOL = 'schools@tidepoolbooks.example';
const LIBRARIANS = 'news@pacific-school-librarians.example';
const BAND = 'band@paloloridge-high.example';
const PADDLING = 'coach@alawai-juniors.example';
const POWER = 'billing@windward-electric-coop.example';

// DECISIVE: the board's message that names Noelani co-coordinator from 6 April.
const BOARD_DECISION = {
  id: 'mail-20260309-board-decision', date: '2026-03-09', time: '20:05', subject: 'Board decision: co-coordinator of volunteers',
  body: [
    'Dear Leilani,',
    '',
    'At tonight\'s meeting the board named Noelani Kealoha co-coordinator of volunteers. She starts on Monday 6 April 2026 and will work alongside you.',
    '',
    'Please bring her up to speed before then: how the Saturday distribution runs, who the volunteers are, and the plans for the summer food drive. Her address is noelani.kealoha@kaimukipantry.example.',
    '',
    'With thanks for all you carry,',
    'Lokelani Chun',
    'Chair, Kaimukī Community Pantry board',
  ].join('\n'),
};

// ---------------------------------------------------------------- the quarter rotas she mailed to the list
const ROTA_MAILS = [
  ['2025-q1', '2025-01-10', '21:15', 'the rest of the first quarter', 'The lead now rotates, starting on Saturday 18 January, as we agreed tonight. The rules are on the clipboard at the hall.'],
  ['2025-q2', '2025-03-24', '19:20', 'the second quarter'],
  ['2025-q3', '2025-06-23', '19:35', 'the third quarter'],
  ['2025-q4', '2025-09-22', '20:10', 'the fourth quarter'],
  ['2026-q1', '2025-12-22', '19:40', 'the first quarter of 2026'],
];
const quarters = allQuarters();
const rotaBody = (key, what, extra) => [
  'Aloha all,',
  '',
  `Here is the Saturday lead rota for ${what}. It is written from the rota rules.${extra ? ` ${extra}` : ''}`,
  '',
  ...quarters[key].map(rowLine),
  '',
  'Setup from 8:00, doors 9:00 to 12:00. Swaps: tell me by Wednesday.',
  '',
  'Mahalo,',
  'Leilani',
].join('\n');

// ---------------------------------------------------------------- series with their own wording each time
// The board: an agenda before each meeting. Items are the month's real business, taken from her notes.
const AGENDAS = {
  '2025-01': ['Saturday lead rota: the rules the volunteers agreed on 10 January', 'Rice shortfall on Saturdays', 'Treasurer: opening balance for the year'],
  '2025-02': ['Food safety training for two volunteers', 'Canned tomato supply', 'Insurance renewal'],
  '2025-03': ['Paper bag order', 'Second cooler: cost and where it lives', 'Volunteers\' meeting on 5 April'],
  '2025-04': ['Parking complaints from the neighbours', 'New banner quote, $85', 'Shelf that tipped in the storeroom'],
  '2025-05': ['Hardware store gift card: thank-you letter', 'Summer hours: no change', 'Annual report draft'],
  '2025-06': ['Books closed for June', 'Freezer door seal', 'Back-to-school distribution on 2 August'],
  '2025-09': ['Households up to 133 a week', 'Van safety check in October', 'Thanksgiving distribution: date and turkey count'],
  '2025-10': ['Turkey order: 96 through Shared Table', 'Freezer temperature log', 'Hall booking for 2026'],
  '2025-11': ['Thanksgiving distribution on 22 November: who does what', 'Donation receipt wording', 'Holiday distribution on 20 December'],
  '2025-12': ['Thanksgiving numbers: 212 households', 'Hall booking letter for 2026', 'A summer food drive: first discussion'],
  '2026-01': ['Summer food drive: outline from the volunteers\' meeting', 'Second freezer: grant application', 'January numbers so far'],
  '2026-02': ['January numbers', 'Summer food drive: approve the outline', 'Car park insurance rider for 20 June', 'A second coordinator'],
  '2026-03': ['February numbers: 151 households on 14 February', 'Naming a co-coordinator of volunteers', 'Annual report numbers due 30 April'],
};
// The food bank's Thursday allocation notice. Weight, what is in it and one line that is true that week only.
const ALLOCATIONS = [
  ['2025-01-22', 540, 'rice, canned beans, apples', 'Forty extra bags of rice are in it, as Darnell promised.'],
  ['2025-02-12', 610, 'pasta, canned tuna, oranges, yogurt', 'Yogurt is dated the 20th. Give it out first.'],
  ['2025-03-05', 580, 'canned tomato, cereal, cabbage', 'Canned tomato is back in stock.'],
  ['2025-03-26', 495, 'rice, peanut butter, carrots', 'Short week. The mainland container is late.'],
  ['2025-04-16', 630, 'frozen chicken, pasta, papaya', 'Bring both coolers for the chicken.'],
  ['2025-05-07', 600, 'canned beans, oatmeal, bananas, bread', 'Bread is day-old from the bakery partner.'],
  ['2025-05-28', 575, 'rice, canned corn, sweet potato', 'Dock is repainting bay 2. Use bay 4.'],
  ['2025-06-18', 640, 'pasta, pasta sauce, pineapple, eggs', 'Eggs: 60 dozen. Keep them cold.'],
  ['2025-07-01', 560, 'rice, canned chicken, watermelon', 'The dock is closed on Thursday 3 and Friday 4 July. This week your pickup is Wednesday 2 July.'],
  ['2025-07-23', 605, 'cereal, shelf-stable milk, cucumbers', 'Shelf-stable milk is new. Tell us if families take it.'],
  ['2025-08-13', 650, 'rice, canned beans, school snack packs', 'Snack packs are for the back-to-school weeks.'],
  ['2025-09-03', 590, 'pasta, canned tuna, bok choy', 'New sign-out sheet at the dock. Print your name.'],
  ['2025-09-24', 615, 'rice, peanut butter, apples, tofu', 'Tofu is refrigerated. Coolers, please.'],
  ['2025-10-15', 580, 'canned soup, crackers, squash', 'Turkey orders close on 1 November.'],
  ['2025-11-19', 900, 'stuffing mix, canned yams, 40 turkeys', 'The other 56 turkeys come on the truck on Friday the 21st.'],
  ['2025-12-10', 660, 'rice, canned ham, oranges, cocoa', 'Holiday items are marked with a red dot.'],
  ['2026-01-07', 570, 'pasta, canned beans, cabbage', 'Happy new year. Same dock window as before.'],
  ['2026-01-28', 610, 'rice, cereal, apples, eggs', 'Eggs: 45 dozen.'],
  ['2026-02-18', 635, 'canned tuna, pasta sauce, carrots, bread', 'More bread than usual. Freeze what you cannot use.'],
  ['2026-03-04', 600, 'rice, peanut butter, papaya', 'The dock is open until noon on Kūhiō Day, 26 March.'],
];
// The principal's Friday bulletin: what is in it that week.
const BULLETINS = [
  ['2025-01-17', 'Lunar New Year assembly on the 29th. Thank you to the library for the display.'],
  ['2025-02-21', 'Report cards go home on 7 March. The copier in the workroom is on its last legs.'],
  ['2025-03-21', 'Author visit for grades 3 to 5 next Thursday in the library. Spring break starts on the 31st.'],
  ['2025-05-02', 'Inventory closes the library from 19 to 23 May. Return class sets by the 16th.'],
  ['2025-05-30', 'Last day is Tuesday 3 June. Summer reading lists went home this week.'],
  ['2025-08-08', 'Welcome back. Staff return on Monday the 11th, students on Wednesday the 13th.'],
  ['2025-09-26', 'Book fair is 20 to 24 October. The helper sign-up opens on Tuesday.'],
  ['2025-10-31', 'Book fair raised $2,310 for the library. Costume parade photos are on the wall by the office.'],
  ['2025-12-12', 'Winter break starts on the 19th. Class sets back to the library by Thursday.'],
  ['2026-01-09', 'Spring library hours are in the staff folder. Book club meets at Wednesday lunch as before.'],
  ['2026-02-20', 'Ocean month in March. The library is borrowing a tide pool poster set.'],
];
// The librarians' association newsletter.
const NEWSLETTERS = [
  ['2025-01-15', 'January: shelving for small spaces', 'Three members show how they fit a makers table into a one-room library. Plus: grant deadlines for spring.'],
  ['2025-03-12', 'March: read-alouds that work for grade 4', 'Twelve titles members swear by, and a short piece on running a lunch book club without snacks going everywhere.'],
  ['2025-05-14', 'May: surviving inventory', 'Checklists from five schools. The consensus: start on a Monday and feed your helpers.'],
  ['2025-08-20', 'August: library cards for new students', 'Templates, laminating tips and a reminder that the fall meeting is on 18 October.'],
  ['2025-10-08', 'October: book fairs', 'What sold, what sat. One member on borrowing a second card reader, which we recommend.'],
  ['2025-12-03', 'December: displays for the dark weeks', 'Paper lanterns, a reading tree, and a year-end thank-you from the committee.'],
  ['2026-02-04', 'February: staff picks', 'Ask every adult in the building for one book. Members report it is the display children look at longest.'],
];
// The electric cooperative: a bill every second month.
const BILLS = [['2025-01-09', 148.2], ['2025-03-10', 139.75], ['2025-05-09', 151.1], ['2025-07-10', 172.4], ['2025-09-09', 180.05], ['2025-11-10', 156.3], ['2026-01-09', 149.9], ['2026-03-10', 143.6]];

// from, date, time, key, subject, body, options {to, sent, folder, unread}
function byHand() {
  const L = LEILANI_ADDRESS;
  return [
    // ---- sent to the volunteer list, besides the rotas
    [L, '2025-04-08', '19:30', 'parking', 'Parking on Saturdays', 'Aloha all,\n\nThe neighbours on the mauka side have asked us again not to block their driveways. Please park in the hall car park or on 11th, not on the side street.\n\nMahalo,\nLeilani', { to: [LIST_ADDRESS], sent: true }],
    [L, '2025-06-07', '15:10', 'stroller', 'Found: a grey stroller', 'Aloha all,\n\nSomeone left a grey stroller at the hall this morning. It is in the storeroom by the door. If a family asks next Saturday, that is where it is.\n\nLeilani', { to: [LIST_ADDRESS], sent: true }],
    [L, '2025-07-25', '14:45', 'backpacks', 'Back-to-school distribution, Saturday 2 August', 'Aloha all,\n\nThe school is giving us 60 backpacks for Saturday 2 August. They go out with the regular bags, one per child, until they are gone. I am at the school that morning for the welcome-back fair, so the day\'s lead has the list.\n\nMahalo,\nLeilani', { to: [LIST_ADDRESS], sent: true }],
    [L, '2025-11-10', '20:20', 'thanksgiving', 'Thanksgiving distribution, Saturday 22 November: all hands', 'Aloha all,\n\nSaturday 22 November is the Thanksgiving distribution. We expect about 200 households. Setup is at 7:30, not 8:00, and we will run until the turkeys are gone.\n\nIf you can stay for pack-down, tell me. If you can bring a friend, tell me that too.\n\nMahalo,\nLeilani', { to: [LIST_ADDRESS], sent: true }],
    [L, '2025-12-15', '19:25', 'holiday', 'Holiday distribution on 20 December, and 27 December as normal', 'Aloha all,\n\nSaturday 20 December is the holiday distribution: the usual hours, with cocoa and oranges on top. Saturday 27 December runs as normal. Walter has asked about candy canes for the children. Yes.\n\nMahalo for a big year,\nLeilani', { to: [LIST_ADDRESS], sent: true }],
    [L, '2026-01-05', '19:15', 'meeting', "Volunteers' meeting, Saturday 10 January after the distribution", 'Aloha all,\n\nWe meet on Saturday 10 January at 12:30 in the side room. One big item: whether to hold a summer food drive, and how. Bring lunch.\n\nLeilani', { to: [LIST_ADDRESS], sent: true }],
    [L, '2026-02-17', '19:50', 'lunch', 'Save the date: thank-you lunch, Sunday 17 May', 'Aloha all,\n\nThe hall is ours on Sunday 17 May from 11:30. Potluck. The pantry brings the rice and the drinks. Families welcome.\n\nA sign-up for dishes comes later.\n\nLeilani', { to: [LIST_ADDRESS], sent: true }],
    // ---- the board, besides the agendas
    [BOARD, '2025-07-11', '09:20', 'no-quorum', 'Monday\'s board meeting is off', 'Dear all,\n\nThree of us are travelling, so there is no quorum on Monday 14 July. We do not meet in August. The next meeting is Monday 8 September.\n\nLokelani', {}],
    [BOARD, '2025-04-15', '08:40', 'minutes', 'Minutes, board meeting of 14 April', 'Dear all,\n\nMinutes of last night are below.\n\n1. Parking: Leilani has written to the volunteers. The hall will repaint the kerb.\n2. Banner: approved, $85.\n3. Storeroom shelf: no one was hurt. The treasurer releases $120 for brackets.\n\nLokelani', {}],
    [BOARD, '2025-10-14', '08:15', 'minutes', 'Minutes, board meeting of 13 October', 'Dear all,\n\n1. Turkeys: 96, ordered through Shared Table.\n2. Freezer: the volunteers log the temperature each Wednesday and Saturday.\n3. Hall: the manager will send the 2026 booking letter by 1 December.\n\nLokelani', {}],
    [BOARD, '2025-12-09', '08:30', 'minutes', 'Minutes, board meeting of 8 December', 'Dear all,\n\n1. Thanksgiving: 212 households, 96 turkeys, no one turned away.\n2. The 2026 booking letter from the hall is filed.\n3. Summer food drive: the board likes the idea and asks the volunteers to say how they would run it.\n\nLokelani', {}],
    [L, '2026-01-15', '08:18', 'outline', 'Summer food drive 2026: outline', 'Dear board,\n\nThe volunteers met on Saturday and want to hold a summer food drive on Saturday 20 June. The outline:\n\n- 8:00 to 14:00, hall and car park. No regular distribution that day.\n- Goal: 2,000 lb of shelf-stable food and $1,500 in grocery cards.\n- Collection bins at the school, the library branch and two churches from 1 June.\n- Twelve extra hands on the day.\n\nWe would need an insurance rider for the car park.\n\nLeilani', { to: [BOARD], sent: true }],
    [BOARD, '2026-02-10', '08:45', 'annual-report', 'Annual report: numbers by 30 April please', 'Dear Leilani,\n\nFor the annual report I need three numbers for 2025: households served, pounds given out and volunteer hours. By 30 April is fine.\n\nThe board approved the food drive outline last night. Noelani is arranging the insurance rider.\n\nLokelani', {}],
    // DECISIVE.
    [BOARD, BOARD_DECISION.date, BOARD_DECISION.time, 'board-decision', BOARD_DECISION.subject, BOARD_DECISION.body, { to: [L, P.noelani.email] }],
    // ---- the food bank, besides the allocation notices
    [P.darnell.email, '2025-03-11', '10:05', 'partners', 'Partner agencies meeting, Wednesday 19 March', 'Leilani,\n\nSpring partner meeting is Wednesday 19 March at 10:00 in our training room. On the list: the late containers, the new sign-out sheet, summer hours.\n\nDarnell', {}],
    [P.darnell.email, '2025-09-09', '09:30', 'partners', 'Partner agencies meeting, Wednesday 17 September', 'Leilani,\n\nFall partner meeting is Wednesday 17 September at 10:00. Turkey orders open that day. Bring your household numbers for the summer.\n\nDarnell', {}],
    [P.darnell.email, '2025-10-28', '11:40', 'turkeys', 'Turkey order confirmed: 96', 'Leilani,\n\nConfirmed: 96 turkeys for Kaimukī Community Pantry. Forty go on your Thursday van on the 20th, the rest on our truck on Friday 21 November between 15:00 and 16:00.\n\nDarnell', {}],
    [P.darnell.email, '2026-02-03', '09:10', 'agreement', 'Partner agreement renewal', 'Leilani,\n\nThe partner agreement comes up for renewal on 1 July. Nothing changes in it this year. I will send the form in May. Either the coordinator or the board chair can sign.\n\nDarnell', {}],
    [P.darnell.email, '2026-03-10', '14:25', 'partners', 'Partner agencies meeting, Wednesday 18 March', 'Leilani,\n\nSpring partner meeting is Wednesday 18 March at 10:00. I saw your note about a pallet scale for June. Bring the date and we will pencil it in.\n\nDarnell', {}],
    [PARTNERS, '2025-04-03', '07:00', 'partner-news', 'Partner news: spring', 'Shared Table Oʻahu partner news\n\nContainers are arriving on time again. The training calendar for the summer is on the partner page. Thank you to the forty pantries that sent their winter numbers.', {}],
    [PARTNERS, '2025-08-05', '07:00', 'partner-news', 'Partner news: back to school', 'Shared Table Oʻahu partner news\n\nSnack packs are available for pantries that serve families through August. Ask your partner rep. The fall partner meeting is on 17 September.', {}],
    [PARTNERS, '2025-12-02', '07:00', 'partner-news', 'Partner news: year end', 'Shared Table Oʻahu partner news\n\nPartners gave out 31,000 turkeys island-wide. Holiday items carry a red dot. The dock is closed on 25 December and 1 January.', {}],
    [PARTNERS, '2026-02-24', '07:00', 'partner-news', 'Partner news: spring ahead', 'Shared Table Oʻahu partner news\n\nThe spring partner meeting is on 18 March. If you plan a food drive this summer, tell your partner rep early: pallet scales and crates are lent first come, first served.', {}],
    // ---- the hall
    [P.marisol.email, '2025-07-28', '11:20', 'freezer', 'Freezer door', 'Hi Leilani,\n\nThe technician replaced the door seal on the storeroom freezer this morning. Please ask your volunteers to push it shut until it clicks.\n\nMarisol', {}],
    [P.marisol.email, '2025-04-22', '10:10', 'kerb', 'Kerb repainting on Thursday', 'Hi Leilani,\n\nWe are repainting the red kerb on the mauka side on Thursday. It will be dry by Saturday. That should help with the neighbours.\n\nMarisol', {}],
    [P.marisol.email, '2025-09-15', '13:45', 'car-park', 'Car park resurfacing, 29 September to 1 October', 'Hi Leilani,\n\nThe car park is closed Monday 29 September to Wednesday 1 October for resurfacing. Your Tuesday desk and Wednesday restock can use the front door. Saturday is not affected.\n\nMarisol', {}],
    [P.marisol.email, '2025-12-01', '09:00', 'booking', 'Standing booking for 2026', 'Hi Leilani,\n\nThe letter for your standing booking in 2026 is attached to the paper copy I will hand you this afternoon. Same days, same hours, one free extra day.\n\nSee you at 16:30 for the walkthrough.\n\nMarisol', {}],
    [P.marisol.email, '2026-01-13', '15:30', 'shelf', 'Shelf unit in the storeroom', 'Hi Leilani,\n\nYes, your volunteers may bolt a shelf unit to the right wall of the storeroom. Into the studs, please, not the plasterboard.\n\nMarisol', {}],
    [P.marisol.email, '2026-02-16', '15:40', 'extra-day', 'Sunday 17 May is yours', 'Hi Leilani,\n\nSunday 17 May, 11:00 to 15:00, main room and kitchen. I have put it down as your free extra day for 2026. Chairs back on the racks afterwards.\n\nMarisol', {}],
    [L, '2026-02-16', '09:25', 'extra-day-ask', 'The hall on Sunday 17 May?', 'Hi Marisol,\n\nCould we have the main room and the kitchen on Sunday 17 May, about 11:00 to 15:00, for a thank-you lunch for the volunteers? I would like to use our free extra day for it.\n\nLeilani', { to: [P.marisol.email], sent: true }],
    // ---- volunteers and suppliers
    [P.makana.email, '2025-02-06', '08:15', 'training', 'Re: food safety training', 'Hi Leilani,\n\nThe confirmation for the training on 20 February came through for both of us. I can drive.\n\nMakana', {}],
    [PRINT, '2025-04-29', '11:50', 'banner-quote', 'Quote: vinyl banner 2 x 6 ft', 'Aloha,\n\nVinyl banner, 2 x 6 ft, full colour, grommets: $85 at the nonprofit rate. Ready two working days after we have the file.\n\nPrint Corner', {}],
    [P.pua.email, '2025-04-29', '20:40', 'banner-file', 'Banner file', 'Leilani,\n\nThe banner file went to Print Corner tonight. I kept the green from the old sign so the two match.\n\nPua', {}],
    [PRINT, '2025-05-02', '10:05', 'banner-ready', 'Your banner is ready', 'Aloha,\n\nYour banner is ready for pickup. We are open until 17:00 today. Invoice $85.00, due in 30 days.\n\nPrint Corner', {}],
    ['community@ninthavenue-hardware.example', '2025-05-06', '12:30', 'gift-card', 'A gift card for the pantry', 'Dear Ms Kahale,\n\nOur staff voted to give this quarter\'s community gift card, $250, to the Kaimukī Community Pantry. It is at the service desk in your name.\n\nNinth Avenue Hardware', {}],
    [L, '2025-07-10', '20:00', 'gift-card-thanks', 'Thank you from the pantry', 'Dear all at Ninth Avenue Hardware,\n\nYour gift card bought us a second cooler in May, and this month the brackets that keep a storeroom shelf upright. Cold food stays cold on Thursdays because of you.\n\nWith thanks,\nLeilani Kahale, volunteer coordinator', { to: ['community@ninthavenue-hardware.example'], sent: true }],
    ['service@akamai-auto.example', '2025-10-07', '15:20', 'van', 'Invoice: safety check, pantry van', 'Aloha,\n\nSafety check passed. Wiper blades replaced. Total $94.50, paid by card on pickup. The next check is due in October 2026.\n\nAkamai Auto', {}],
    [P.pua.email, '2026-01-24', '20:15', 'flyer', 'Flyer sketch for the food drive', 'Leilani,\n\nHere is the idea in words until I scan it: a big paper bag in the middle, the date across the top, the bin locations down the side. Green and yellow. I will bring the sketch on Wednesday.\n\nPua', {}],
    [L, '2026-01-27', '19:10', 'can-drive', 'Receipt for your can drive', 'Dear fourth grade,\n\nThank you for the four boxes from your can drive. They weighed 212 lb and went on the shelves the same morning.\n\nNo goods or services were given in exchange for this gift.\n\nLeilani Kahale, volunteer coordinator', { to: [SCHOOL_OFFICE], sent: true }],
    [P.noelani.email, '2026-02-10', '09:30', 'rider', 'Insurance rider for 20 June', 'Leilani,\n\nThe insurer will cover the car park for Saturday 20 June for $60. I will sign it this week unless you see a problem.\n\nNoelani', {}],
    [PRINT, '2026-02-25', '14:10', 'flyer-rate', 'Re: 300 flyers', 'Aloha,\n\n300 flyers, letter size, full colour, one side: $72 at the nonprofit rate. Two working days from the final file.\n\nPrint Corner', {}],
    [P.tevita.email, '2026-01-12', '18:05', 'shelf-receipt', 'Receipt for the shelf unit', 'Leilani,\n\nThe receipt for the shelf unit is in the envelope in the office drawer. $89 plus tax.\n\nTevita', {}],
    // ---- school
    [P.renee.email, '2025-04-02', '13:35', 'order-signed', 'Spring order: signed', 'Leilani,\n\nSigned and back in your tray. Budget line 4 has $310 left after this.\n\nRenee', {}],
    [TIDEPOOL, '2025-04-03', '09:15', 'order', 'Order received: Lehua Hill School, spring', 'Thank you for your order.\n\n42 titles, 61 copies. We ship to schools on Tuesdays. Your order leaves on 8 April.\n\nTidepool Books, school orders', {}],
    [TIDEPOOL, '2025-09-18', '10:40', 'fair-crates', 'Book fair crates: delivery on 17 October', 'Aloha,\n\nYour eleven book fair crates arrive on Friday 17 October before noon. The posters are in crate 11. Unsold stock is collected on 27 October.\n\nTidepool Books, school orders', {}],
    [TIDEPOOL, '2025-10-29', '11:05', 'fair-statement', 'Book fair statement', 'Aloha,\n\nSales $5,775. The school\'s share at 40 percent: $2,310. A cheque follows in ten days.\n\nTidepool Books, school orders', {}],
    [TIDEPOOL, '2026-03-11', '09:50', 'bookmarks', 'Quote: 250 bookmarks', 'Aloha,\n\n250 summer reading bookmarks, two colours, your wording: $48. Order by 24 April for delivery before your inventory week.\n\nTidepool Books, school orders', {}],
    [SCHOOL_OFFICE, '2025-03-20', '08:05', 'author', 'Author visit: room and microphone', 'Leilani,\n\nThe library is blocked for you on Thursday 27 March from 8:30. The portable microphone is charged and in the office.\n\nFront office', {}],
    [SCHOOL_OFFICE, '2025-10-06', '08:20', 'conferences', 'Conference night, Thursday 9 October', 'Leilani,\n\nParents will come through the library between conferences on Thursday from 17:00. Could the summer reading wall stay up one more week?\n\nFront office', {}],
    [SCHOOL_OFFICE, '2026-01-28', '08:10', 'receipt-thanks', 'Re: Receipt for your can drive', 'Leilani,\n\nThe fourth graders put your receipt on their door. They want to know when the next drive is.\n\nFront office', {}],
    [P.jonah.email, '2025-05-16', '15:40', 'class-sets', 'Class sets before inventory', 'Leilani,\n\nEvery class set is back except two copies from room 9. I left the list on your desk.\n\nJonah', {}],
    [P.jonah.email, '2025-10-01', '14:05', 'helpers', 'Helper sign-up, first day', 'Leilani,\n\nEleven parents signed up in the first day. Tuesday morning and Thursday evening still have gaps. I put the list in Files for you.\n\nJonah', {}],
    // ---- family and home
    ['reservations@koleaair.example', '2025-06-14', '10:28', 'itinerary', 'Your itinerary: Honolulu to Hilo, 7 August', 'Kōlea Air\n\nThree travellers. Honolulu to Hilo, Thursday 7 August, departs 9:40. Hilo to Honolulu, Monday 11 August, departs 17:15. One checked bag each.', {}],
    ['reservations@koleaair.example', '2025-08-06', '09:40', 'check-in', 'Check in for your flight to Hilo', 'Kōlea Air\n\nCheck-in is open for your flight tomorrow at 9:40. Bags close 45 minutes before departure.', {}],
    ['frontdesk@imada-dental.example', '2025-04-08', '10:00', 'dentist', 'Reminder: cleanings on Tuesday 15 April', 'This is a reminder of two cleanings with Dr Imada on Tuesday 15 April at 15:30. Please call if you need to change the time.', {}],
    ['frontdesk@imada-dental.example', '2025-10-07', '10:00', 'dentist', 'Reminder: cleanings on Tuesday 14 October', 'This is a reminder of two cleanings with Dr Imada on Tuesday 14 October at 15:30. Please call if you need to change the time.\n\nNew this fall: we text a reminder the day before.', {}],
    [BAND, '2025-05-05', '16:10', 'concert', 'Spring concert, Thursday 15 May', 'Band families,\n\nThe spring concert is Thursday 15 May at 18:30 in the cafeteria. Players arrive at 17:45. Black and white.\n\nThe band office', {}],
    [BAND, '2025-09-02', '16:30', 'car-wash', 'Car wash fundraiser, Saturday 13 September', 'Band families,\n\nThe car wash is Saturday 13 September from 15:00 to 17:00 in the staff car park. Towels and buckets welcome. It pays for the festival bus.\n\nThe band office', {}],
    [BAND, '2026-01-20', '15:45', 'dates', 'Band dates, spring 2026', 'Band families,\n\nThe handout with this semester\'s dates went home today: winter concert on 6 February, district festival on 11 April, spring concert on 14 May.\n\nThe band office', {}],
    [BAND, '2026-02-09', '16:00', 'concert-thanks', 'Thank you for Friday', 'Band families,\n\nFriday\'s winter concert filled the cafeteria. Recordings will be shared next week. The festival bus on 11 April leaves at 7:00 sharp.\n\nThe band office', {}],
    [PADDLING, '2025-02-03', '18:20', 'season', 'Season starts: practices at Ala Wai', 'Paddlers and families,\n\nPractices start on Monday 10 February, Mondays and Wednesdays at 16:00. The first regatta is Saturday 22 March.\n\nCoach', {}],
    [PADDLING, '2025-03-20', '17:05', 'regatta', 'Saturday\'s regatta: heat times moved', 'Paddlers and families,\n\nThe under-16 heats on Saturday move from 14:00 to 15:00. Be at the boats 45 minutes before.\n\nCoach', {}],
    [PADDLING, '2026-01-26', '18:00', 'season', 'Season starts: practices at Ala Wai', 'Paddlers and families,\n\nPractices start on Monday 2 February, Mondays and Wednesdays at 16:00. This year\'s first regatta is Saturday 21 March.\n\nCoach', {}],
    [PADDLING, '2026-02-23', '12:40', 'practice', 'Today\'s practice starts at 16:30', 'Paddlers and families,\n\nThe trailer is late. Today\'s practice starts at 16:30, not 16:00.\n\nCoach', {}],
    ['office@clearbeam-pest.example', '2025-11-06', '09:35', 'termites', 'Inspection booked: Wednesday 19 November', 'Your annual termite inspection is booked for Wednesday 19 November between 14:00 and 15:30. Someone must be at home.', {}],
    ['office@clearbeam-pest.example', '2025-11-19', '16:20', 'termites-report', 'Inspection report: no activity found', 'No termite activity was found today. The next inspection is due in November 2026.', {}],
    [P.sachi.email, '2025-01-04', '10:15', 'book-club', 'Next month\'s book', 'Leilani,\n\nFebruary is the long one, sorry. Start now. My place, first Friday as always.\n\nSachi', {}],
    [P.sachi.email, '2025-09-04', '18:30', 'book-club', 'Tomorrow is off', 'Leilani,\n\nI have a cold and nobody wants it. No book club tomorrow. October as normal.\n\nSachi', {}],
    [P.sachi.email, '2026-02-02', '12:10', 'book-club', 'Friday the 6th', 'Leilani,\n\nYou have the concert on the 6th, so we move book club to the 13th. Same time.\n\nSachi', {}],
    [P.malia.email, '2025-08-13', '19:40', 'photos', 'Hilo photos', 'Lei,\n\nI put the photos from the weekend in an album and sent Mom a printed one. The one of Io in the rain is the best.\n\nMalia', {}],
    [P.malia.email, '2026-02-15', '17:05', 'mom', 'Mom\'s surgery: the details', 'Lei,\n\nKnee surgery is Tuesday 14 April, in the morning. Two nights in hospital, then home with me. Physical therapy starts the week after.\n\nMalia', {}],
    // ---- more of the same people
    [BOARD, '2025-02-11', '08:20', 'minutes', 'Minutes, board meeting of 10 February', 'Dear all,\n\n1. Two volunteers go to the Shared Table food safety training on 20 February.\n2. Canned tomato: Leilani has asked for more in the allocation.\n3. Insurance renewed, same premium.\n\nLokelani', {}],
    [BOARD, '2025-06-10', '08:25', 'minutes', 'Minutes, board meeting of 9 June', 'Dear all,\n\n1. The treasurer closes the books for June on the 24th.\n2. Freezer door: the hall will send a technician.\n3. Back-to-school distribution on Saturday 2 August. The school gives backpacks.\n\nNo meeting in August.\n\nLokelani', {}],
    [BOARD, '2026-01-13', '08:35', 'minutes', 'Minutes, board meeting of 12 January', 'Dear all,\n\n1. Summer food drive: the volunteers voted yes on Saturday. Leilani sends an outline this week.\n2. Second freezer: the grant application goes in by 31 January.\n3. January numbers at the next meeting.\n\nLokelani', {}],
    [BOARD, '2025-05-13', '08:50', 'annual-report-draft', 'Annual report: draft for your eyes', 'Dear Leilani,\n\nThe draft of the annual report is in the board folder. Page 3 is yours: the volunteers. Tell me if I have the Saturday numbers right.\n\nLokelani', {}],
    [P.darnell.email, '2025-01-21', '09:45', 'rice', 'Extra rice this week', "Leilani,\n\nForty bags of rice are added to this Thursday's allocation for you, on top of the usual. If Saturdays keep running out, send me your household count and I will raise the base.\n\nDarnell", {}],
    [P.hoku.email, '2025-06-02', '19:55', 'new-number', 'New phone number', 'Hi Leilani,\n\nI have a new phone number from today: 808 555 0116. The old one is off.\n\nHōkū', {}],
    [P.ana.email, '2025-04-14', '18:40', 'intake', 'Intake on Saturdays', 'Hi Leilani,\n\nYes, I can sit at intake every Saturday. Portuguese and Spanish, and I am learning a little Chuukese from a neighbour.\n\nAna', {}],
    [P.grace.email, '2026-02-19', '20:30', 'intake', 'Could I learn intake?', 'Hi Leilani,\n\nI like the packing line, but I would also like to learn the intake desk, if Makana does not mind someone watching. From April I have every Saturday free.\n\nGrace', {}],
    [P.renee.email, '2025-10-27', '08:05', 'book-fair-thanks', 'Thank you for the book fair', 'Leilani,\n\n$2,310 for the library is the best we have done. Thank you, and thank Jonah. Next year you get two people on the cash box, I promise.\n\nRenee', {}],
    [SCHOOL_OFFICE, '2025-08-01', '11:15', 'welcome-fair', 'Welcome-back fair: your table', 'Leilani,\n\nThe library table is by the cafeteria doors tomorrow, 9:00 to 13:00. We put out the sign-up sheets for library helpers.\n\nFront office', {}],
    ['office@paloloridge-high.example', '2025-06-06', '12:00', 'report-card', 'Report cards are available', 'Families,\n\nSecond-semester report cards can be viewed from today. Paper copies are mailed on request.\n\nPālolo Ridge High School', {}],
    ['office@paloloridge-high.example', '2026-01-16', '12:00', 'report-card', 'Report cards are available', 'Families,\n\nFirst-semester report cards can be viewed from today. Course requests for next year open in March.\n\nPālolo Ridge High School', {}],
    ['office@paloloridge-high.example', '2026-03-05', '13:15', 'driver-ed', 'Driver education: sign-up opens 1 April', 'Families of tenth graders,\n\nSign-up for the summer driver education course opens on Wednesday 1 April at 16:00. A signed consent form is needed. Places are limited to 40.\n\nPālolo Ridge High School', {}],
    [P.walter.email, '2025-08-26', '12:20', 'receipt-book', 'Receipt book is full', 'Leilani,\n\nThe receipt book at the donations desk is on its last three pages. I can buy a new one at the stationer on King Street if you say so. $6.\n\nWalter', {}],
    ['jobs@ridgeline-gutters.example', '2025-10-10', '16:45', 'gutter', 'Estimate: gutter over the lanai', 'Aloha,\n\nReplace the corner bracket and reseal the joint over the lanai: $140. We can come on Saturday 18 October between 9:00 and 11:00.\n\nRidgeline Gutters', {}],
  ];
}

function buildMail() {
  const out = [];
  const used = new Set();
  const push = (from, date, time, key, subject, body, opts = {}) => {
    let id = `mail-${date.replace(/-/g, '')}-${key}`;
    for (let n = 2; used.has(id); n += 1) id = `mail-${date.replace(/-/g, '')}-${key}-${n}`;
    used.add(id);
    const when = at(date, time);
    out.push({
      id, thread_id: id, account_id: ACCOUNT, from, to: opts.to || [LEILANI_ADDRESS], subject, body, received_at: when,
      folder: opts.sent ? 'sent' : (opts.folder || (date < '2026-01-01' ? 'archive' : 'inbox')), read: !opts.unread, attachments: [],
      ...(opts.sent ? { sent_at: when } : {}),
    });
  };
  // DECISIVE: the five quarter rotas, each mailed to the volunteer list.
  for (const [key, date, time, what, extra] of ROTA_MAILS) {
    const q = QUARTERS.find((x) => x.key === key);
    push(LEILANI_ADDRESS, date, time, 'rota', `Saturday lead rota, ${q.label}`, rotaBody(key, what, extra), { to: [LIST_ADDRESS], sent: true });
  }
  // Board agendas, the Thursday before the meeting on the second Monday.
  for (const [month, items] of Object.entries(AGENDAS)) {
    let meeting = `${month}-01`;
    while (weekday(meeting) !== 1) meeting = addDays(meeting, 1);
    meeting = addDays(meeting, 7);
    push(BOARD, addDays(meeting, -4), '08:10', 'agenda', `Agenda, board meeting of ${dayMonth(meeting)}`,
      `Dear all,\n\nWe meet on ${longDate(meeting)} at 18:00 in the hall side room.\n\n${items.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\nLokelani`);
  }
  for (const [date, lb, items, line] of ALLOCATIONS) {
    const pickup = addDays(date, 1);
    push(DISPATCH, date, '14:30', 'allocation', `Allocation for ${longDate(pickup)}: ${lb} lb`,
      `Kaimukī Community Pantry\n\nYour allocation for ${longDate(pickup)} is ${lb} lb: ${items}.\n${line}\n\nShared Table dispatch`);
  }
  for (const [date, text] of BULLETINS) {
    push(P.renee.email, date, '15:35', 'bulletin', `Friday bulletin, ${dayMonth(date)}`, `Staff,\n\n${text}\n\nRenee`);
  }
  for (const [date, title, text] of NEWSLETTERS) {
    push(LIBRARIANS, date, '06:30', 'newsletter', `Pacific School Librarians: ${title}`, `${title}\n\n${text}\n\nYou receive this because you are a member.`);
  }
  for (const [date, amount] of BILLS) {
    push(POWER, date, '05:45', 'bill', `Your bill for ${monthName(addDays(date, -20))}: $${amount.toFixed(2)}`,
      `Windward Electric Cooperative\n\nAmount due: $${amount.toFixed(2)}. It will be taken from your account on ${dayMonth(addDays(date, 14))}.`);
  }
  for (const row of byHand()) push(...row);
  out.sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at) || (a.id < b.id ? -1 : 1));
  return out;
}

module.exports = { buildMail, BOARD_DECISION, ROTA_MAILS, rotaBody };
