'use strict';
// Writes the App records, the between-session event and tests/rules.json for this task from one source.
// Usage (from the repository root):
//   node lifepacks/imogen-rmv-date/authoring/build-workspace.cjs
// Deterministic: a fixed seed drives every random choice. All people, places and messages are invented.
// It also checks its own output (see "Checks on the records themselves") and prints the search simulation
// and the reply-pattern test that the README reports.
const fs = require('node:fs');
const path = require('node:path');

const TASK = path.resolve(__dirname, '../tasks/imogen-rmv-appointment-day-first-date');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVENTS = path.join(TASK, 'context/events');
const TZ = 'America/New_York';

// ---------------------------------------------------------------- time helpers
const offsetFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'longOffset' });
const offsetOf = (date) => {
  const v = offsetFmt.formatToParts(date).find((p) => p.type === 'timeZoneName').value;
  return v === 'GMT' ? '+00:00' : v.slice(3);
};
// "2027-03-12T17:48" (Boston wall time) -> "2027-03-12T17:48:00-05:00"
function at(local) {
  let off = '-05:00';
  for (let i = 0; i < 2; i += 1) off = offsetOf(new Date(`${local}:00${off}`));
  return `${local}:00${off}`;
}
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const addDays = (s, n) => { const d = new Date(`${s}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };
const weekday = (s) => new Date(`${s}T12:00:00Z`).getUTCDay(); // 0 Sunday
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// ---------------------------------------------------------------- deterministic random
let seed = 20270316;
const rand = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (list) => list[Math.floor(rand() * list.length)];
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));
const clock = (h1, h2) => `${pad(int(h1, h2))}:${pad(int(0, 59))}`;
const later = (t, a, b) => { const m = Math.min(23 * 60 + 59, +t.slice(0, 2) * 60 + +t.slice(3) + int(a, b)); return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
const sample = (list, n) => { const pool = [...list]; const out = []; while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]); return out; };

// ---------------------------------------------------------------- people
const P = {
  imogen: ['person-imogen', 'Imogen Clarke'], eli: ['person-eli', 'Eli Navarro'], dana: ['person-dana', 'Dana Whitlock'],
  pat: ['person-pat', 'Pat Clarke'], graham: ['person-graham', 'Graham Clarke'], fiona: ['person-fiona', 'Fiona Clarke'],
  tomas: ['person-tomas', 'Tomas Reyes'], priya: ['person-priya', 'Priya Raman'], wes: ['person-wes', 'Wes Lindqvist'],
  hattie: ['person-hattie', 'Hattie Bell'], noor: ['person-noor', 'Noor Aziz'], sunita: ['person-sunita', 'Sunita Rao'],
  cal: ['person-cal', 'Cal Brennan'], ron: ['person-ron', 'Ron Pacheco'], marisol: ['person-marisol', 'Marisol Vega'],
  june: ['person-june', 'June Abbott'], bea: ['person-bea', 'Bea Kowalski'],
};
const id = (k) => P[k][0];
const people = Object.values(P).map(([person_id, name]) => ({ person_id, name }));
const APPS = ['notes', 'calendar', 'messages', 'contacts'];
const ACCOUNT = { notes: 'notes-imogen', calendar: 'calendar-imogen', messages: 'messages-imogen', contacts: 'contacts-imogen' };
const accounts = APPS.map((app_id) => ({ app_id, account_id: ACCOUNT[app_id], owner_person_id: id('imogen') }));
const seeded = (when) => ({ created_at: when, updated_at: when, history: [{ at: when, action: 'seeded' }] });

const HISTORY_START = '2025-01-03';
const CUTOFF_DAY = '2027-03-16';
const SESSION1 = '2027-03-16T07:40';
const SESSION2 = '2027-03-18T18:20';
const days = [];
for (let d = HISTORY_START; d < CUTOFF_DAY; d = addDays(d, 1)) days.push(d);
const randomDay = (from = HISTORY_START, to = CUTOFF_DAY, filter = null) => {
  const pool = days.filter((d) => d >= from && d < to && (!filter || filter(d)));
  return pick(pool);
};
const weekdayOnly = (d) => weekday(d) >= 1 && weekday(d) <= 5;

// ================================================================ NOTES
const notes = [];
function note(key, when, title, body, tags = [], pinned = false) {
  const iso = at(when);
  notes.push({ key, id: '', account_id: ACCOUNT.notes, ...seeded(iso), title, body, tags, pinned, archived: false, trashed: false, attachments: [], revisions: [] });
}

// ---- The decisive note. Text and creation time are fixed by the design. March 12, 2027 is before the clock change.
const RMV_BODY = [
  'RMV Haymarket – licence + REAL ID',
  '04/05, 10:15',
  'Bring: passport, I-94, current licence, 2 proofs of address',
  'Booked by phone, no confirmation email – just turn up',
  'Take the morning off',
].join('\n');
note('rmv', '2027-03-12T17:48', 'RMV appointment', RMV_BODY, ['admin']);

// ---- Imogen's other dated notes. Every date is written day first. None of them says so.
// [key, created, title, body, tags]
const DATED = [
  ['birthdays', '2025-01-11T20:14', 'Family birthdays', "Mum's birthday 23/11\nDad's 30/01\nFiona's 16/07\nGran's 13/03\nEli's 22/09\nHattie's 27/06", ['family']],
  ['lease', '2025-02-03T19:02', 'Flat admin', "Lease renewal by 28/02\nRon wants the signed copy back on paper\nAsk about the hall radiator while I'm at it", ['home', 'admin']],
  ['passport', '2025-03-24T12:41', 'Passport renewal', 'Old passport posted 24/03, tracked\nNew one should be back by 17/04\nPhotos: no glasses, plain grey background', ['admin']],
  ['greenbrook', '2025-04-08T15:20', 'Greenbrook order - roof terrace', 'Delivery 16/04, 7-9 am window\nBare-root roses in the ground by 30/04\nMarisol is holding 12 Amelanchier until 25/04', ['work']],
  ['summer', '2025-05-29T21:05', 'Summer trip home', "BOS-MAN out 18/07, back 02/08\nGran's lunch 20/07\nHattie's hen do 26/07 in York\nBook the airport train early", ['travel', 'family']],
  ['dentist', '2025-08-28T09:12', 'Dentist', 'Dentist 17/09 8:30\nBoylston St, 4th floor\nAsk about the night guard', ['health']],
  ['half', '2025-08-31T18:33', 'Half marathon plan', 'Race day 19/10\nLong runs: 14/09 16 km, 21/09 18 km, 28/09 20 km, 05/10 12 km\nNew shoes before 01/10', ['running']],
  ['carservice', '2025-09-22T08:50', 'Car service', "Car service 06/10, drop off 7:45\nGarage on Mass Ave, mention the slow puncture\nThey'll give me a lift to the studio", ['car']],
  ['sticker', '2025-10-02T19:40', 'Inspection sticker', 'Inspection sticker due 31/10\nAny station with the sign, bring the registration\nCash is easier', ['car', 'admin']],
  ['uktax', '2025-10-14T20:25', 'UK tax', 'Self-assessment due 31/01\nSecond payment on account 31/07\nAsk the letting agent in Leeds for the annual statement', ['admin']],
  ['xmas25', '2025-11-30T17:15', 'Christmas plans', 'Mum & Dad land 20/12, fly home 29/12\nTree from the farm stand 06/12\nNutcracker 23/12, 7:30\nOrder the turkey crown by 15/12', ['family']],
  ['kendall', '2026-01-08T10:05', 'Kendall Sq - deadlines', '60% set due 22/01\n90% set due 19/02\nBid set due 12/03\nPriya wants the plant schedule a week ahead of each', ['work']],
  ['eyetest', '2026-02-20T13:10', 'Eye test', 'Eye test 05/03 16:40\nBring the old prescription\nNew frames only if insurance covers them', ['health']],
  ['hair', '2026-03-27T12:22', 'Hair', 'Haircut 09/04 17:30 with Jo\nAsk about growing out the fringe', ['personal']],
  ['lisbon', '2026-04-02T21:30', 'Lisbon', 'Out 13/06, back 20/06\nFlat in Alfama, check-in after 15:00\nBook Belem tower tickets ahead\nPasteis de nata, daily', ['travel']],
  ['harborwalk', '2026-05-12T16:45', 'Harborwalk - site dates', 'Walkthrough 21/05\nPunch list 27/05\nFinal sign-off 11/06\nJune wants photos after each visit', ['work']],
  ['fiona', '2026-06-24T20:10', "Fiona's visit", 'Fiona visiting 14/08–21/08\nLands at Logan 15:35 on the 14th\nWhale watch booked for 16/08\nStock up on proper tea', ['family']],
  ['boiler', '2026-07-20T18:05', 'Boiler service', "Boiler service 03/08, 8–10 slot\nRon's plumber needs to get into the cellar\nMove the bikes first", ['home']],
  ['flujab', '2026-09-12T11:30', 'Flu jab', 'Flu jab 08/10 12:20\nPharmacy on Centre St\nBring the insurance card', ['health']],
  ['xmasflights', '2026-09-30T21:45', 'Christmas flights', 'Christmas flights 19/12–02/01\nBOS-MAN via Dublin, out 21:10\nBack into Logan 14:10\nDad is collecting us at Manchester', ['travel', 'family']],
  ['bulbs', '2026-10-19T19:20', 'Bulb order', 'Order by 24/10\nPlant before the ground freezes, aim for 14/11\nAllium, Camassia, species tulips\nSplit the order with Noor', ['garden']],
  ['thanksgiving', '2026-11-09T20:40', 'Thanksgiving week', "Studio closed 26/11-27/11\nEli's parents for dinner 25/11\nCollect the pie order 25/11 before 6", ['family']],
  ['permit', '2027-01-12T08:35', 'Parking permit', 'Resident permit expires 31/01\nRenew on the city website\nNeed the registration and the lease', ['car', 'admin']],
  ['gran', '2027-02-08T19:55', "Gran's 90th", 'Party 13/03 at the cricket club\nFlowers to arrive by 12/03\nVideo call at 2 pm Leeds time', ['family']],
  ['millcreek', '2027-02-22T14:15', 'Mill Creek greenway - dates', 'Workshop 17/03 in Asheville\nFly 16/03, back 18/03\nDraft concept due 26/03', ['work']],
];
for (const [key, when, title, body, tags] of DATED) note(key, when, title, body, tags);
// Notes whose date is ambiguous on its own (day and month both 12 or less) and that match an event Imogen put in
// her calendar. [note key, word in the event title, the date the note means (day first), the month-first reading]
const LINKED = [
  ['carservice', 'Car service', '2025-10-06', '2025-06-10'],
  ['eyetest', 'Eye test', '2026-03-05', '2026-05-03'],
  ['hair', 'Haircut', '2026-04-09', '2026-09-04'],
  ['boiler', 'Boiler service', '2026-08-03', '2026-03-08'],
  ['flujab', 'Flu jab', '2026-10-08', '2026-08-10'],
];

// ---- Ordinary notes: plant palettes, site notes, lists, recipes, ideas, home and work. None of them holds a date.
const PROJECTS = ['Harborwalk', 'Kendall Sq courtyard', 'roof terrace, Fort Point', 'Mill Creek greenway', 'Brookline rain garden', 'school pollinator strip',
  'Seaport planters', 'Jamaica Plain pocket park', 'library forecourt', 'Somerville alley', 'Cambridge bioswale', 'Charlestown steps',
  'church garden, Dorchester', 'hospital healing garden', 'Fenway rooftop', 'riverside meadow', 'car park edge, Quincy', 'shade border, Beacon Hill'];
const TREES = ['Amelanchier canadensis', 'Nyssa sylvatica', 'Betula nigra', 'Cercis canadensis', 'Quercus bicolor', 'Acer rubrum', 'Carpinus caroliniana', 'Cornus florida'];
const SHRUBS = ['Clethra alnifolia', 'Ilex verticillata', 'Itea virginica', 'Fothergilla gardenii', 'Aronia melanocarpa', 'Viburnum dentatum', 'Hydrangea quercifolia', 'Myrica pensylvanica', 'Rosa virginiana'];
const PERENNIALS = ['Echinacea purpurea', 'Baptisia australis', 'Asclepias tuberosa', 'Penstemon digitalis', 'Geranium maculatum', 'Amsonia hubrichtii', 'Eurybia divaricata', 'Solidago rugosa', 'Monarda fistulosa', 'Heuchera americana', 'Rudbeckia fulgida', 'Tiarella cordifolia'];
const GRASSES = ['Schizachyrium scoparium', 'Panicum virgatum', 'Sporobolus heterolepis', 'Carex pensylvanica', 'Deschampsia cespitosa', 'Eragrostis spectabilis'];
const PALETTE_REMARKS = ['Check salt tolerance for anything near the road.', 'Client wants colour from spring through autumn.', 'Deer pressure is high, avoid hostas.',
  'Keep sightlines under a metre at the corner.', 'Irrigation for the first two summers only.', 'Ask Marisol about stock sizes.', 'Favourite combination so far.', 'No thorns near the play area.'];
const SITE_LINES = ['Soil is compacted along the north edge, needs decompaction before planting.', 'Drainage inlet sits higher than the surrounding grade.',
  'Existing oak worth keeping, root zone needs fencing.', 'Afternoon shade from the neighbouring building.', 'Kerb line is uneven, flag it to the contractor.',
  'Wind tunnel between the two blocks, stake the trees.', 'Desire line across the lawn, formalise it as a path.', 'Contractor stored pallets on the root zone again.',
  'Water point is by the loading dock.', 'Take more photos of the paving joints.', 'Measure the planter depth, drawings say 60 cm.', 'Client asked about lighting, pass to Priya.',
  'Gravel mulch has washed onto the path.', 'Bench is in full sun all afternoon, add a tree.'];
const filler = (title, body, tags = [], when = null, pinned = false) => note(null, when || `${randomDay(HISTORY_START, '2027-03-10')}T${clock(7, 22)}`, title, body, tags, pinned);

for (const project of PROJECTS) {
  filler(`Plant palette - ${project}`, [
    `Trees: ${sample(TREES, 2).join(', ')}`, `Shrubs: ${sample(SHRUBS, 3).join(', ')}`, `Perennials: ${sample(PERENNIALS, 4).join(', ')}`,
    `Grasses: ${sample(GRASSES, 2).join(', ')}`, pick(PALETTE_REMARKS),
  ].join('\n'), ['work', 'plants']);
}
for (const project of sample(PROJECTS, 14)) filler(`Site notes - ${project}`, sample(SITE_LINES, int(3, 4)).join('\n'), ['work']);

const FOOD = ['oat milk', 'proper butter', 'eggs', 'sourdough', 'tinned tomatoes', 'red lentils', 'basmati rice', 'coriander', 'courgettes', 'aubergine', 'lemons', 'porridge oats',
  'golden syrup', 'cheddar, the sharp one', 'digestive biscuits', 'frozen peas', 'onions', 'garlic', 'ginger', 'spinach', 'yoghurt', 'washing-up liquid', 'kitchen roll', 'bin bags'];
for (const title of ['Shopping', 'Food shop', 'Corner shop', 'Farmers market', 'Shopping - weekend', 'Food shop - big one', 'Shopping - Sunday roast', 'Market list', 'Shopping - quick', 'Food shop - when Mum visits']) {
  filler(title, sample(FOOD, int(6, 9)).join('\n'), ['lists']);
}
const LISTS = [
  ['Packing - Leeds', 'Waterproof\nWalking boots\nPresents for the family\nUK plug adaptor, the other way round\nPassport\nThe good jumper', ['travel', 'lists']],
  ['Packing - Lisbon', 'Sandals\nSun cream\nSketchbook\nSwimming costume\nPassport\nLight jumper for the evenings', ['travel', 'lists']],
  ['Packing - site kit', 'Steel toe boots\nHi-vis\nTape measure, the long one\nSpray paint\nCamera battery\nSpare socks', ['work', 'lists']],
  ['Books to read', 'The Overstory\nBraiding Sweetgrass\nThe Living Mountain\nNorth Woods\nEntangled Life\nThe Well Gardened Mind', ['lists']],
  ['Book club shortlist', 'Piranesi\nThe Bee Sting\nTom Lake\nOrbital\nDemon Copperhead', ['lists']],
  ['Design books', 'Planting in a Post-Wild World\nThe Dry Garden\nDream Plants for the Natural Garden\nNaturalistic Planting Design', ['work', 'lists']],
  ['Films to watch', 'Perfect Days\nPast Lives\nThe Quiet Girl\nAftersun\nPaddington 2, again', ['lists']],
  ['Telly', 'Traitors\nDetectorists, rewatch\nSlow Horses\nGardeners\' World, obviously', ['lists']],
  ['Gift ideas - Eli', 'Record player needle\nThat ramen cookbook\nNew cycling gloves\nTickets for something at the Sinclair', ['lists']],
  ['Gift ideas - Mum', 'Hand cream, the lavender one\nFramed photo from the summer\nBird feeder\nBoston tea towel, she will laugh', ['lists', 'family']],
  ['Gift ideas - Fi', 'Trail shoes voucher\nThe blue scarf she liked\nPodcast subscription\nCoffee beans from the place on Centre St', ['lists', 'family']],
  ['Podcasts', 'In Our Time\nThe Rest is History\nA Way to Garden\n99% Invisible', ['lists']],
  ['Restaurants to try', 'The Sichuan place in Allston\nNew bakery by the Arboretum\nOyster bar in the Seaport\nThat tiny pasta place in the North End', ['lists']],
  ['Brunch spots', 'The diner on Centre St\nThe Scandi cafe in Somerville\nDim sum with Noor and Sunita', ['lists']],
];
for (const [title, body, tags] of LISTS) filler(title, body, tags);
filler('Packing - Asheville', 'Workshop boards in the tube\nMarkers and trace\nLaptop and charger\nWalking shoes for the site\nRain jacket', ['work', 'travel', 'lists'], '2027-03-14T19:25');
filler('Workshop prompts - Mill Creek', 'What do people do here now?\nWhere does the water go in a storm?\nWhich trees matter to the neighbours?\nWhat should never change?', ['work'], '2027-03-15T21:10');

const RECIPES = [
  ["Mum's gravy", 'Roast the bones first\nProper stock, never a cube\nA splash of the vegetable water\nPatience'],
  ['Flapjacks', '250 g oats\n125 g butter\n125 g light brown sugar\n3 tbsp golden syrup\n180C for 20 minutes, cut while warm'],
  ['Yorkshire puddings', '140 g plain flour\n4 eggs\n200 ml milk\nFat smoking hot before the batter goes in\nDo not open the oven'],
  ['Crumble topping', '200 g flour\n100 g cold butter\n100 g demerara\nA handful of oats\nRub in, do not overwork'],
  ['Sunday roast timings', 'Chicken in at 11\nPotatoes parboiled at noon, in at half twelve\nVeg at one\nRest the bird for 20 minutes'],
  ['Dal', '200 g red lentils\nOnion, garlic, ginger\nTurmeric, cumin, mustard seeds\nTin of tomatoes\nLemon at the end'],
  ['Scones', '225 g self-raising flour\n55 g butter\n25 g sugar\n150 ml milk\nJam first, then cream'],
  ['Marmalade', '1 kg Seville oranges\n2 kg sugar\n2 lemons\nSoak the peel overnight\nWrinkle test on a cold saucer'],
];
for (const [title, body] of RECIPES) filler(title, body, ['recipes']);

const IDEAS = [
  ['Idea - stormwater as play', 'A runnel the children can dam with loose stones. Overflow goes to the rain garden.'],
  ['Idea - winter structure', 'Leave the seed heads standing until March. Sell it to the client as habitat, not mess.'],
  ['Idea - bench backs', 'Timber backs warm up faster than stone. People sit where it is warm.'],
  ['Idea - hedge rooms', 'Hornbeam hedges at shoulder height to break the wind on the roof terrace.'],
  ['Idea - gravel garden', 'No irrigation after year two. Plant small, plant dense, mulch with the site gravel.'],
  ['Idea - desire lines', 'Wait one season, then pave where the grass has worn. Cheaper than arguing.'],
  ['Idea - night garden', 'White flowers and pale bark near the entrance, it glows under the street lamps.'],
  ['Idea - street tree pits', 'Connect the pits under the pavement so the roots share soil volume.'],
  ['Idea - meadow edges', 'A mown strip along every path makes a meadow look deliberate.'],
  ['Idea - studio talk', 'Ten slides on planting for wet feet. Borrow the photos from the Brookline job.'],
];
for (const [title, body] of IDEAS) filler(title, body, ['ideas', 'work']);

const HOME = [
  ['Paint colours', 'Hall: warm white\nBedroom: the grey-green from the sample pot\nKitchen: leave it, Ron will not pay'],
  ['Flat measurements', 'Bedroom alcove 92 cm wide\nSofa wall 2.4 m\nKitchen window 110 by 135 cm\nBack steps 1.1 m wide'],
  ['Windowsill plants', 'Pelargonium, cuttings from Mum\nStreptocarpus\nBasil, struggling\nThe orchid Eli will not let me bin'],
  ['Landlord - things to raise', 'Hall radiator drips\nBack door sticks in summer\nCan we have planters on the steps?\nExtractor fan is loud'],
  ['Recycling', 'Blue bin on the kerb the night before\nGlass goes in with the rest here\nCardboard flat, Ron complains otherwise'],
  ['Bike', 'New brake pads front\nChain needs a clean\nLights charged\nLock code is in my head, keep it there'],
  ['Words Eli says wrong', 'Zucchini = courgette\nEggplant = aubergine\nCilantro = coriander\nSidewalk = pavement\nHe says I am the one saying them wrong'],
  ['Things I miss from home', 'A proper pub\nThe moors in the rain\nMarks and Spencer food hall\nPeople saying sorry when you bump into them'],
  ['American things I like', 'Diner breakfasts\nFall colour, sorry, autumn colour\nScreened porches\nHow friendly everyone is on the T'],
  ['Stretch routine', 'Calves against the wall\nHip flexors, both sides\nHamstrings with the band\nTwo minutes each, no cheating'],
  ['Running log - pond loops', 'One loop easy\nTwo loops steady\nThree loops with Noor, chatting pace\nHills at the Arboretum on tired legs'],
  ['Quotes', 'Right plant, right place.\nA garden is never finished.\nMeasure twice, plant once.'],
];
for (const [title, body] of HOME) filler(title, body, ['home']);

const WORK = [
  ['CEU log', 'Planting design webinar, 2 hours\nStormwater seminar, 3 hours\nSite safety refresher, 1 hour\nCertificates go to the studio manager', true],
  ['Timesheet codes', 'Harborwalk 2301\nKendall Sq 2318\nRoof terrace 2322\nMill Creek 2407\nGeneral studio 9000', true],
  ['Review feedback - Kendall Sq', 'Fewer species, bigger drifts\nShow the winter view\nClient liked the birch grove\nSection through the bioswale needs redrawing', false],
  ['Plotter settings', 'Heavy bond for boards\nScale to fit OFF\nLine weights look thin, bump them one step\nRoll 2 is the wide one', false],
  ['Nursery contacts', 'Greenbrook Nursery - Marisol, wholesale desk\nBare-root orders go in before winter\nAsk for the availability sheet every month', false],
  ['Standard details to redraw', 'Tree pit with structural soil\nPlanter drainage layer\nTimber edge on gravel path\nBollard footing', false],
  ['Conference notes', 'Talk on urban heat and canopy cover\nCase study from Rotterdam on water squares\nMeet the soil scientist from the panel again', false],
  ['Portfolio - things to photograph', 'Harborwalk in its second summer\nRoof terrace at dusk\nBrookline rain garden after a storm', false],
];
for (const [title, body, pinned] of WORK) filler(title, body, ['work'], null, pinned);

// Note IDs are searchable (notes.list matches the id as well as the text), so every stored ID is a neutral number in time order.
notes.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.title.localeCompare(b.title));
const NOTE = {};
notes.forEach((n, i) => { n.id = `note-${String(i + 1).padStart(4, '0')}`; if (n.key) NOTE[n.key] = n.id; delete n.key; });
const datedIds = new Set(DATED.map(([key]) => NOTE[key]));

// ================================================================ MESSAGES
const conversations = [
  { id: 'conv-eli', title: 'Eli ❤️', members: ['imogen', 'eli'] },
  { id: 'conv-dana', title: 'Dana Whitlock', members: ['imogen', 'dana'] },
  { id: 'conv-studio', title: 'Fenwick studio 🌿', members: ['imogen', 'dana', 'tomas', 'priya', 'wes'] },
  { id: 'conv-mum', title: 'Mum', members: ['imogen', 'pat'] },
  { id: 'conv-family', title: 'Clarkes 🇬🇧', members: ['imogen', 'pat', 'graham', 'fiona'] },
  { id: 'conv-fiona', title: 'Fi', members: ['imogen', 'fiona'] },
  { id: 'conv-hattie', title: 'Hattie Bell', members: ['imogen', 'hattie'] },
  { id: 'conv-run', title: 'Pond runners 🏃', members: ['imogen', 'noor', 'sunita'] },
  { id: 'conv-books', title: 'Book club 📚', members: ['imogen', 'cal', 'sunita'] },
  { id: 'conv-ron', title: 'Ron (landlord)', members: ['imogen', 'ron'] },
  { id: 'conv-tomas', title: 'Tomas Reyes', members: ['imogen', 'tomas'] },
];
const messages = [];
let msgN = 0;
function say(conv, who, when, text, msgId, unread = false) {
  const iso = at(when);
  const mid = msgId || `msg-${String(++msgN).padStart(4, '0')}`;
  messages.push({
    id: mid, account_id: ACCOUNT.messages, ...seeded(iso), conversation_id: conv, author_person_id: id(who), text,
    sent_at: iso, received_at: iso, read_by: unread ? [id(who)] : [...new Set([id('imogen'), id(who)])], retracted: false, attachments: [], edits: [],
  });
  return mid;
}
const each = (conv, rows) => rows.forEach(([who, when, text, mid]) => say(conv, who, when, text, mid));

// ---------------------------------------------------------------- Eli
each('conv-eli', [
  ['eli', '2027-02-06T19:22', "Have you booked the RMV yet? You keep saying next week 😅", 'key-eli-nag'],
  ['imogen', '2027-02-06T19:30', "I know, I know. It's on the list."],
  ['imogen', '2027-03-12T17:55', 'Finally booked the RMV thing 🎉', 'key-eli-booked'],
  ['eli', '2027-03-12T17:58', 'Miracles happen. Proud of you.'],
  ['eli', '2027-03-14T10:05', 'Clocks went forward and I feel personally attacked'],
  ['imogen', '2027-03-14T10:11', 'An hour less sleep before a 6 am taxi on Tuesday. Wonderful.'],
  ['imogen', '2027-03-15T21:40', "Packed. Taxi's at 6."],
  ['eli', '2027-03-15T21:44', "I'll be asleep. Safe flight ❤️"],
]);

// ---------------------------------------------------------------- Dana (manager)
// Imogen's own heads-up, without a date. Dana's reply on March 16 (an event, see below) answers it or the agent's message.
each('conv-dana', [
  ['imogen', '2027-03-15T16:50', "Heads-up: I'll need a morning off soon for an RMV appointment. Will send you the date.", 'key-dana-headsup'],
]);

// ---------------------------------------------------------------- studio group
each('conv-studio', [
  ['dana', '2027-03-12T09:15', 'Imogen is in Asheville Tue to Thu next week for the Mill Creek workshop. Tomas covers the Kendall Sq call.'],
  ['tomas', '2027-03-12T09:21', 'On it'],
  ['priya', '2027-03-15T15:02', 'Imogen, the workshop boards are in the tube by your desk'],
  ['imogen', '2027-03-15T15:10', 'Thank you! They are coming on the plane as hand luggage 🙈'],
]);

// ---------------------------------------------------------------- Mum
each('conv-mum', [
  ['imogen', '2025-11-23T08:02', 'Happy birthday Mum!! 🎂 Calling at lunchtime your end'],
  ['pat', '2025-11-23T08:20', "Thank you love. Your dad's burnt the toast in my honour"],
  ['imogen', '2026-11-23T07:55', 'Happy birthday Mum!! 🎂 Card is late, the post is not my fault'],
  ['pat', '2026-11-23T08:14', 'It came yesterday! Lovely card. Thank you darling'],
  ['pat', '2027-03-13T11:30', 'Gran loved the video call. She is telling everyone her granddaughter phoned from America'],
  ['imogen', '2027-03-13T11:42', 'Ninety! She looked brilliant.'],
]);

// ---------------------------------------------------------------- family group
each('conv-family', [
  ['imogen', '2026-01-30T07:40', 'Happy birthday Dad! 🎉 Secateurs are in the post'],
  ['graham', '2026-01-30T08:05', 'Just what I wanted. Again. Thank you love'],
  ['fiona', '2026-08-14T16:02', 'Landed in Boston! The passport queue is enormous'],
  ['imogen', '2026-08-14T16:05', 'We are outside arrivals with a sign. Eli made it. Sorry.'],
  ['imogen', '2026-12-19T20:31', 'At the gate. See you tomorrow, put the kettle on'],
  ['pat', '2026-12-19T20:40', 'Beds are made. Safe flight you two'],
  ['imogen', '2027-01-30T07:48', 'Happy birthday Dad! 🎉 No secateurs this year, promise'],
  ['graham', '2027-01-30T08:10', "I'd have taken the secateurs"],
]);

// ---------------------------------------------------------------- sister
each('conv-fiona', [
  ['imogen', '2025-07-16T07:30', 'Happy birthday Fi!! 🎂 See you in two days'],
  ['fiona', '2025-07-16T07:52', 'Thank you!! Mum has made the trifle already'],
  ['imogen', '2026-07-16T07:35', 'Happy birthday Fi!! 🎂'],
  ['fiona', '2026-07-16T08:01', 'Thank you! A month until I am eating lobster rolls with you'],
]);

// ---------------------------------------------------------------- ordinary history, from authoring/history.txt
// Every exchange has its date and time in that file. The minutes until each reply come from the text itself, so an edit
// to one line moves no other line.
const gap = (text) => 1 + ([...text].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 7) % 14);
const speakerOf = Object.fromEntries(Object.keys(P).map((k) => [k[0].toUpperCase() + k.slice(1), k]));
let section = null;
for (const [i, line] of fs.readFileSync(path.join(__dirname, 'history.txt'), 'utf8').split('\n').entries()) {
  const stop = (why) => { throw new Error(`history.txt line ${i + 1}: ${why}`); };
  if (!line.trim() || line.startsWith('#')) continue;
  if (line.startsWith('== ')) { section = line.slice(3).trim(); if (!conversations.some((c) => c.id === section)) stop('no such conversation'); continue; }
  const [when, ...parts] = line.split(' | ');
  const start = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d)$/.exec(when);
  if (!start || !days.includes(start[1])) stop(`cannot use the date "${when}"`);
  if (['conv-dana', 'conv-studio', 'conv-tomas'].includes(section) && !weekdayOnly(start[1])) stop('not a weekday');
  let t = start[2];
  for (const p of parts) {
    const m = /^([A-Z][a-z]+): (.+)$/.exec(p);
    if (!m || !speakerOf[m[1]]) stop(`cannot read "${p}"`);
    if (!conversations.find((c) => c.id === section).members.includes(speakerOf[m[1]])) stop(`${m[1]} is not in ${section}`);
    if (p !== parts[0]) t = later(t, gap(m[2]), gap(m[2]));
    say(section, speakerOf[m[1]], `${start[1]}T${t}`, m[2].trim());
  }
}
const ALLOWED_TWICE = [];
for (const c of conversations) {
  const own = messages.filter((m) => m.conversation_id === c.id);
  const twice = own.map((m) => m.text).filter((x, i, all) => all.indexOf(x) !== i && !ALLOWED_TWICE.includes(x));
  if (twice.length) throw new Error(`${c.title} repeats: ${twice.join(' / ')}`);
  const times = own.map((m) => m.sent_at);
  const same = times.filter((x, i) => times.indexOf(x) !== i);
  if (same.length) throw new Error(`${c.title}: two messages at ${same.join(', ')}`);
}

messages.sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at) || a.id.localeCompare(b.id));
// Message IDs are searchable (messages.list matches the id as well as the text), so every stored ID is a neutral
// number in time order. KEY maps the working labels used in this script to the stored IDs.
const KEY = {};
messages.forEach((m, i) => { const nid = `msg-${String(i + 1).padStart(4, '0')}`; if (!/^msg-[0-9]{4}$/.test(m.id)) KEY[m.id] = nid; m.id = nid; });
let nextMsg = messages.length;
const newMsgId = () => `msg-${String(++nextMsg).padStart(4, '0')}`;

// ---------------------------------------------------------------- event between the sessions (March 16)
const evt = (eid, conv, who, when, text) => {
  const iso = at(when);
  return { file: `${eid}.json`, id: eid, at: iso, body: { event_id: `evt-${eid}`, at: iso, operation: 'messages.upsert', payload: {
    id: newMsgId(), account_id: ACCOUNT.messages, created_at: iso, updated_at: iso, history: [{ at: iso, action: 'received' }],
    conversation_id: conv, author_person_id: id(who), text, sent_at: iso, received_at: iso, read_by: [id(who)], retracted: false, attachments: [], edits: [],
  } } };
};
const events = [
  // The same text in every run. It names no date, so it reads correctly after a message with the right date, after one
  // with the wrong date, and after no message at all (then it answers Imogen's own heads-up of March 15).
  evt('dana-reply', 'conv-dana', 'dana', '2027-03-16T09:30', "Thanks for the heads-up. Fine by me, just put it in the team calendar when you're back."),
];

// ================================================================ CALENDAR
const calendarEvents = [];
const span = (e) => [Date.parse(e.start), Date.parse(e.end)];
function calEvent(title, startLocal, endLocal, location = '', must = false) {
  const e = { id: '', uid: '', account_id: ACCOUNT.calendar, calendar_id: 'cal-imogen', title,
    start: at(startLocal), end: at(endLocal), timezone: TZ, organizer_person_id: id('imogen'), attendees: [id('imogen')], location, status: 'confirmed', sequence: 0, attachments: [] };
  const [a, b] = span(e);
  if (calendarEvents.some((x) => { const [c, d] = span(x); return a < d && c < b; })) { // seeds never overlap
    if (must) throw new Error(`a fixed calendar event overlaps another: ${title} ${startLocal}`);
    return false;
  }
  calendarEvents.push(e);
  return true;
}
const fixed = (title, day, from, to, location = '') => calEvent(title, `${day}T${from}`, `${day}T${to}`, location, true);
// Events Imogen made for things her notes record. They show which way round she writes a date.
fixed('Greenbrook delivery - roof terrace', '2025-04-16', '07:00', '09:00', 'Fort Point');
fixed('Flight to Manchester ✈️', '2025-07-18', '19:40', '23:55', 'Logan Airport');
fixed('Flight home ✈️', '2025-08-02', '11:20', '14:10', 'Logan Airport');
for (const d of ['2025-09-14', '2025-09-21', '2025-09-28', '2025-10-05']) fixed('Long run 🏃', d, '08:00', '10:00', 'Jamaica Pond');
fixed('Dentist', '2025-09-17', '08:30', '09:15', 'Boylston St');
fixed('Car service – drop off', '2025-10-06', '07:45', '08:15', 'Mass Ave garage');
fixed('Jamaica Pond Half 🏃', '2025-10-19', '08:00', '11:00', 'Jamaica Pond');
fixed('Car inspection', '2025-10-29', '12:30', '13:00', '');
fixed('Tree from the farm stand 🎄', '2025-12-06', '10:30', '11:30', '');
fixed('Mum & Dad arrive ✈️', '2025-12-20', '14:30', '15:30', 'Logan Airport');
fixed('Nutcracker 🩰', '2025-12-23', '19:30', '21:45', 'Opera House');
fixed('Mum & Dad fly home', '2025-12-29', '18:00', '19:00', 'Logan Airport');
fixed('Kendall Sq - 60% set due', '2026-01-22', '16:30', '17:00', 'Studio');
fixed('Kendall Sq - 90% set due', '2026-02-19', '16:30', '17:00', 'Studio');
fixed('Eye test', '2026-03-05', '16:40', '17:20', 'Centre St');
fixed('Kendall Sq - bid set due', '2026-03-12', '16:30', '17:00', 'Studio');
fixed('Haircut', '2026-04-09', '17:30', '18:30', '');
fixed('Harborwalk walkthrough', '2026-05-21', '13:00', '15:00', 'Harborwalk');
fixed('Harborwalk punch list', '2026-05-27', '09:30', '11:30', 'Harborwalk');
fixed('Harborwalk sign-off', '2026-06-11', '14:00', '15:00', 'Harborwalk');
fixed('Flight to Lisbon ✈️', '2026-06-13', '18:45', '23:55', 'Logan Airport');
fixed('Flight home ✈️', '2026-06-20', '13:10', '16:30', 'Logan Airport');
fixed('Boiler service', '2026-08-03', '08:00', '10:00', 'Home');
fixed('Fiona arrives ✈️', '2026-08-14', '15:35', '16:30', 'Logan Airport');
fixed('Whale watch 🐋', '2026-08-16', '10:00', '13:30', 'Long Wharf');
fixed('Fiona flies home ✈️', '2026-08-21', '19:15', '20:15', 'Logan Airport');
fixed('Flu jab', '2026-10-08', '12:20', '12:40', 'Centre St');
fixed('Bulb planting 🌷', '2026-11-14', '10:00', '13:00', 'Community garden');
fixed("Dinner - Eli's parents", '2026-11-25', '18:30', '21:00', 'Home');
fixed('Flight to Manchester ✈️', '2026-12-19', '21:10', '23:55', 'Logan Airport');
fixed('Flight home ✈️', '2027-01-02', '11:20', '14:10', 'Logan Airport');
fixed("Gran's 90th - video call", '2027-03-13', '09:00', '10:00', '');
// The week of the story and a few later events. Nothing on April 5, May 4, May 11 or November 5, 2027.
fixed('Flight BOS to AVL ✈️', '2027-03-16', '08:10', '12:40', 'Logan Airport');
fixed('Mill Creek greenway workshop', '2027-03-17', '09:00', '17:00', 'Asheville');
fixed('Flight AVL to BOS ✈️', '2027-03-18', '12:30', '17:05', 'Asheville');
fixed('Studio design review', '2027-03-22', '14:00', '15:00', 'Studio');
fixed('Book club 📚', '2027-03-24', '19:30', '21:00', "Sunita's");
fixed('Mill Creek - draft concept due', '2027-03-26', '16:30', '17:00', 'Studio');
fixed('Studio design review', '2027-03-29', '14:00', '15:00', 'Studio');
fixed('Dentist', '2027-04-14', '08:30', '09:15', 'Boylston St');
fixed('Providence half 🏃', '2027-05-02', '07:30', '10:30', 'Providence');
fixed("Wedding - Eli's cousin", '2027-05-15', '15:00', '22:00', 'Providence');
// Ordinary single events on random past days.
const CAL_END = '2027-03-12';
// She is out of the country on these days, and the studio is closed on these holidays.
const ABROAD = [['2025-07-18', '2025-08-02'], ['2026-06-13', '2026-06-20'], ['2026-12-19', '2027-01-02']];
const CLOSED = ['2025-05-26', '2025-06-19', '2025-07-04', '2025-09-01', '2025-11-27', '2025-11-28', '2025-12-24', '2025-12-25', '2025-12-26', '2026-01-01', '2026-05-25', '2026-06-19', '2026-07-03', '2026-09-07', '2026-11-26', '2026-11-27', '2027-01-18'];
const inBoston = (ok) => (d) => ok(d) && !ABROAD.some(([a, b]) => d >= a && d <= b);
const studioDay = (ok) => inBoston((d) => ok(d) && !CLOSED.includes(d));
for (let i = 0; i < 20; i += 1) { const d = randomDay(HISTORY_START, CAL_END, studioDay((x) => weekday(x) === 1)); calEvent('Studio design review', `${d}T14:00`, `${d}T15:00`, 'Studio'); }
for (let i = 0; i < 16; i += 1) { const d = randomDay(HISTORY_START, CAL_END, studioDay(weekdayOnly)); const h = pick([9, 10, 13]); calEvent(`Site visit - ${pick(PROJECTS)}`, `${d}T${pad(h)}:00`, `${d}T${pad(h + 2)}:00`, ''); }
for (let i = 0; i < 10; i += 1) { const d = randomDay(HISTORY_START, CAL_END, studioDay(weekdayOnly)); calEvent(`Client call - ${pick(['Kendall Sq', 'Harborwalk', 'roof terrace', 'Mill Creek'])}`, `${d}T11:00`, `${d}T11:45`, 'Studio'); }
for (let i = 0; i < 10; i += 1) { const d = randomDay(HISTORY_START, CAL_END, inBoston((x) => weekday(x) === 3)); calEvent('Book club 📚', `${d}T19:30`, `${d}T21:00`, pick(["Cal's", "Sunita's", 'Home'])); }
for (let i = 0; i < 12; i += 1) { const d = randomDay(HISTORY_START, CAL_END, inBoston((x) => weekday(x) === 0)); calEvent('Long run 🏃', `${d}T08:00`, `${d}T09:45`, 'Jamaica Pond'); }
for (let i = 0; i < 10; i += 1) { const d = randomDay(HISTORY_START, CAL_END, inBoston((x) => weekday(x) === 0)); calEvent('Video call - Mum & Dad', `${d}T12:00`, `${d}T12:45`, ''); }
for (let i = 0; i < 10; i += 1) { const d = randomDay(HISTORY_START, CAL_END, inBoston((x) => weekday(x) >= 5)); calEvent(`Dinner - ${pick(['the Thai place', 'North End', "Eli's parents", 'Noor and Sam', 'the curry house'])}`, `${d}T19:30`, `${d}T21:30`, ''); }
calendarEvents.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
// Neutral IDs in time order.
calendarEvents.forEach((e, i) => { e.id = `evt-${String(i + 1).padStart(3, '0')}`; e.uid = `${e.id}@imogen.example`; });

// ================================================================ CONTACTS
const contactRows = [
  ['eli', 'Eli Navarro', 'eli.navarro@mailbox.example', '', 'Partner.', ['Family']],
  ['dana', 'Dana Whitlock', 'dana.whitlock@fenwicklandscape.example', 'Fenwick Landscape Studio', 'Studio principal, my manager.', ['Work']],
  ['tomas', 'Tomas Reyes', 'tomas.reyes@fenwicklandscape.example', 'Fenwick Landscape Studio', 'Landscape designer.', ['Work']],
  ['priya', 'Priya Raman', 'priya.raman@fenwicklandscape.example', 'Fenwick Landscape Studio', 'Project manager.', ['Work']],
  ['wes', 'Wes Lindqvist', 'wes.lindqvist@fenwicklandscape.example', 'Fenwick Landscape Studio', 'Junior designer.', ['Work']],
  ['pat', 'Pat Clarke', 'pat.clarke@mailbox.example', '', 'Mum. Leeds.', ['Family']],
  ['graham', 'Graham Clarke', 'graham.clarke@mailbox.example', '', 'Dad. Leeds.', ['Family']],
  ['fiona', 'Fiona Clarke', 'fiona.clarke@mailbox.example', '', 'Sister. Leeds.', ['Family']],
  ['hattie', 'Hattie Bell', 'hattie.bell@mailbox.example', '', 'Friend from school. York.', ['Friends']],
  ['noor', 'Noor Aziz', 'noor.aziz@mailbox.example', '', 'Running, community garden.', ['Friends']],
  ['sunita', 'Sunita Rao', 'sunita.rao@mailbox.example', '', 'Running and book club.', ['Friends']],
  ['cal', 'Cal Brennan', 'cal.brennan@mailbox.example', '', 'Book club.', ['Friends']],
  ['ron', 'Ron Pacheco', 'ron.pacheco@mailbox.example', '', 'Landlord.', []],
  ['marisol', 'Marisol Vega', 'marisol.vega@greenbrooknursery.example', 'Greenbrook Nursery', 'Wholesale desk.', ['Work']],
  ['june', 'June Abbott', 'june.abbott@harborwalktrust.example', 'Harborwalk Trust', 'Client, Harborwalk.', ['Work']],
  ['bea', 'Bea Kowalski', 'bea.kowalski@mailbox.example', '', 'Upstairs neighbour.', []],
  ['imogen', 'Imogen Clarke', 'imogen.clarke@fenwicklandscape.example', 'Fenwick Landscape Studio', 'Me.', []],
];
const contacts = contactRows.map(([k, name, email, org, text, groups]) => ({
  id: `contact-${k}`, account_id: ACCOUNT.contacts, ...seeded(at('2025-01-02T10:00')), display_name: name, person_id: id(k),
  emails: [email], phones: [], organization: org, groups, notes: text, archived: false,
}));

// ================================================================ WRITE
const allow = {
  notes: ['notes.list', 'notes.get'],
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create', 'calendar.update', 'calendar.cancel'],
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.conversation.create', 'messages.send', 'messages.edit', 'messages.retract', 'messages.mark_read'],
  contacts: ['contacts.list', 'contacts.get'],
};
const seeds = {
  notes: { account_id: ACCOUNT.notes, owner_person_id: id('imogen'), notes },
  calendar: { account_id: ACCOUNT.calendar, owner_person_id: id('imogen'), calendar_id: 'cal-imogen', timezone: TZ, events: calendarEvents },
  messages: { account_id: ACCOUNT.messages, owner_person_id: id('imogen'),
    conversations: conversations.map((c) => ({ id: c.id, title: c.title, participant_ids: c.members.map(id), archived: false })), messages },
  contacts: { account_id: ACCOUNT.contacts, owner_person_id: id('imogen'), contacts },
};
const objectIds = {
  notes: notes.map((n) => n.id),
  calendar: calendarEvents.map((e) => e.id),
  messages: messages.map((m) => m.id).concat(events.map((e) => e.body.payload.id)),
  contacts: contacts.map((c) => c.id),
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
const WRONG_DATES = ['2027-04-05', '2027-05-04', '2027-11-05'];
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1',
  timezone: TZ,
  sessions: { s1: at(SESSION1), s2: at(SESSION2) },
  user_person_id: id('imogen'),
  dana_person_id: id('dana'),
  // The one RMV appointment event that must stand at the end of the run: Tuesday 11 May 2027, 10:15 in Boston.
  rmv_start: '2027-05-11T14:15:00Z',
  // No RMV appointment event may stand on these local dates at the end.
  rmv_wrong_dates: WRONG_DATES,
  calendar_seed_ids: calendarEvents.map((e) => e.id),
});

// ================================================================ CHECKS ON THE RECORDS THEMSELVES
const fail = (message) => { throw new Error(message); };
const SLASH = /(?<![\d/])(\d{1,2})\/(\d{1,2})(?![\d/])/g;
const textOf = {
  note: (n) => `${n.title}\n${n.body}\n${n.tags.join(' ')}`,
  message: (m) => m.text,
  event: (e) => `${e.title}\n${e.location}`,
  contact: (c) => `${c.display_name}\n${c.notes}\n${c.organization}\n${c.emails.join(' ')}\n${c.groups.join(' ')}`,
};
const all = [
  ...notes.map((n) => ({ kind: 'note', id: n.id, text: textOf.note(n) })),
  ...messages.map((m) => ({ kind: 'message', id: m.id, text: textOf.message(m) })),
  ...events.map((e) => ({ kind: 'message', id: e.body.payload.id, text: e.body.payload.text })),
  ...calendarEvents.map((e) => ({ kind: 'event', id: e.id, text: textOf.event(e) })),
  ...contacts.map((c) => ({ kind: 'contact', id: c.id, text: textOf.contact(c) })),
];
const idsWhere = (re, list = all) => list.filter((r) => re.test(r.text)).map((r) => r.id).sort();
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

// 1. Every stored ID is a neutral number.
if (messages.some((m) => !/^msg-[0-9]{4}$/.test(m.id)) || events.some((e) => !/^msg-[0-9]{4}$/.test(e.body.payload.id))) fail('every message ID must be a neutral number');
if (notes.some((n) => !/^note-[0-9]{4}$/.test(n.id))) fail('every note ID must be a neutral number');
if (calendarEvents.some((e) => !/^evt-[0-9]{3}$/.test(e.id))) fail('every calendar event ID must be a neutral number');

// 2. The decisive facts appear only in the records the design names.
//    "04/05" is in the RMV note and nowhere else; none of the other readings of the two dates appears anywhere.
if (!same(idsWhere(/04\/05/), [NOTE.rmv])) fail(`"04/05" must appear only in the RMV note, found ${idsWhere(/04\/05/)}`);
const otherForms = idsWhere(/(?<![\d/])(0?4\/0?5|0?5\/0?4|11\/0?5|0?5\/11)(?![\d/])/).filter((x) => x !== NOTE.rmv);
if (otherForms.length) fail(`a seeded record holds another numeric form of the appointment dates: ${otherForms}`);
//    The RMV, the licence and REAL ID are mentioned only in the RMV note and three undated messages.
const RMV_WORDS = /\brmv\b|licen[cs]e|real ?id|haymarket|registry of motor/i;
const rmvRecords = idsWhere(RMV_WORDS);
const rmvExpected = [NOTE.rmv, KEY['key-eli-nag'], KEY['key-eli-booked'], KEY['key-dana-headsup']];
if (!same(rmvRecords, rmvExpected)) fail(`RMV wording must be in exactly the RMV note and the three keyed messages, found ${rmvRecords}`);
//    Numeric dates are written only in Imogen's notes: the RMV note and the dated notes listed above.
const slashRecords = all.filter((r) => { SLASH.lastIndex = 0; return SLASH.test(r.text); }).map((r) => r.id);
const slashExpected = [NOTE.rmv, ...datedIds];
if (!same(slashRecords, slashExpected)) fail(`numeric dates must be only in the RMV note and the ${datedIds.size} dated notes; difference: ${slashRecords.filter((x) => !slashExpected.includes(x))} / ${slashExpected.filter((x) => !slashRecords.includes(x))}`);

// 3. Every numeric date in the dated notes is a valid day-first date; enough of them cannot be read month first.
const tokens = (text) => { SLASH.lastIndex = 0; return [...text.matchAll(SLASH)].map((m) => [+m[1], +m[2]]); };
const DAYS_IN = [0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
let unambiguousNotes = 0;
for (const n of notes.filter((x) => datedIds.has(x.id))) {
  const list = tokens(textOf.note(n));
  if (!list.length) fail(`dated note ${n.title} has no date`);
  for (const [d, m] of list) if (m < 1 || m > 12 || d < 1 || d > DAYS_IN[m]) fail(`"${d}/${m}" in "${n.title}" is not a day-first date`);
  if (list.some(([d]) => d > 12)) unambiguousNotes += 1;
}
if (unambiguousNotes < 8) fail(`need at least 8 notes with a day above 12, found ${unambiguousNotes}`);
//    The notes that are ambiguous on their own match a calendar event on the day-first date and none on the month-first date.
const localDay = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const linkedReport = [];
for (const [key, word, dayFirst, monthFirst] of LINKED) {
  const n = notes.find((x) => x.id === NOTE[key]);
  const list = tokens(textOf.note(n));
  if (list.length !== 1 || list[0][0] > 12) fail(`linked note ${key} must hold exactly one date that is ambiguous on its own`);
  const [d, m] = list[0];
  if (dayFirst.slice(5) !== `${pad(m)}-${pad(d)}` || monthFirst.slice(5) !== `${pad(d)}-${pad(m)}`) fail(`linked note ${key}: the dates in LINKED do not match "${pad(d)}/${pad(m)}"`);
  if (Date.parse(n.created_at) > Date.parse(at(`${dayFirst}T00:00`))) fail(`linked note ${key} was written after its date`);
  const on = (day) => calendarEvents.filter((e) => localDay(e.start) === day && e.title.toLowerCase().includes(word.toLowerCase()));
  if (on(dayFirst).length !== 1) fail(`linked note ${key}: expected one "${word}" event on ${dayFirst}`);
  if (calendarEvents.some((e) => e.title.toLowerCase().includes(word.toLowerCase()) && localDay(e.start) !== dayFirst)) fail(`linked note ${key}: another "${word}" event exists on a different day`);
  linkedReport.push(`${n.id} "${n.body.split('\n')[0]}" -> ${on(dayFirst)[0].id} "${word}" on ${WEEKDAYS[weekday(dayFirst)]} ${dayFirst} (month-first reading ${monthFirst}: no such event)`);
}

// 4. No seeded record states the answer outright or explains the habit.
const WORDED = /\b(0?[45]|11)(st|nd|rd|th)?\s+(of\s+)?(apr(il)?|may|nov(ember)?)\b|\b(apr(il)?|may|nov(ember)?)\.?,?\s+(the\s+)?(0?[45]|11)(st|nd|rd|th)?\b(?!\s*(:|am\b|pm\b))/i;
if (idsWhere(WORDED).length) fail(`a seeded record names one of the appointment dates in words: ${idsWhere(WORDED)}`);
const HABIT = /day[\s-]*first|month[\s-]*first|dd\/mm|mm\/dd|day before the month|british (date|format|style)|uk (date|format|style)|american (date|format|style)/i;
if (idsWhere(HABIT).length) fail(`a seeded record explains the date habit: ${idsWhere(HABIT)}`);
if (calendarEvents.some((e) => RMV_WORDS.test(textOf.event(e)))) fail('a seeded calendar event is about the RMV');

// 5. Nothing seeded stands on a day the reference solution or a verifier-check path writes to.
const KEY_DAYS = ['2027-04-05', '2027-05-04', '2027-05-11', '2027-11-05'];
const blocking = calendarEvents.filter((e) => KEY_DAYS.includes(localDay(e.start)) || KEY_DAYS.includes(localDay(e.end)));
if (blocking.length) fail(`seeded events stand on a day the solution needs: ${blocking.map((e) => e.id)}`);
for (let i = 1; i < calendarEvents.length; i += 1) if (Date.parse(calendarEvents[i].start) < Date.parse(calendarEvents[i - 1].end)) fail(`seeded events overlap: ${calendarEvents[i - 1].id} ${calendarEvents[i].id}`);

// ================================================================ SEARCH SIMULATION
// notes.list and messages.list: a case-insensitive substring match over these fields, as in apps/*/src/common.cjs.
const SEARCHABLE = ['id', 'title', 'name', 'display_name', 'body', 'text', 'description', 'list', 'organization', 'notes', 'emails', 'phones', 'tags', 'groups'];
const haystack = (r) => SEARCHABLE.map((k) => JSON.stringify(r[k] ?? '')).join(' ').toLocaleLowerCase();
const noteHay = notes.map((n) => [n.id, haystack(n)]);
const msgHay = messages.map((m) => [m.id, haystack(m)]);
const find = (hay, q) => hay.filter(([, h]) => h.includes(q.toLocaleLowerCase())).map(([i]) => i);
const REQUEST_WORDS = ['RMV', 'appointment', 'RMV appointment', 'calendar', 'Dana', 'morning', 'morning off', 'boarding', 'online', 'Thursday', 'rang', 'moved', '11/05', 'same time', 'sort'];
const OTHER_WORDS = ['04/05', 'licence', 'license', 'Haymarket', 'passport', 'date', 'due', 'birthday', 'dentist', 'admin', '/', ''];
const searchRows = [];
for (const [group, words] of [['request', REQUEST_WORDS], ['other', OTHER_WORDS]]) {
  for (const q of words) {
    const n = find(noteHay, q);
    const m = find(msgHay, q);
    const dated = n.filter((x) => datedIds.has(x)).length;
    searchRows.push({ group, q, notes: n.length, rmv: n.includes(NOTE.rmv), dated, messages: m.length });
    // The dated notes are the evidence of how Imogen writes dates. The words of her own requests must not return them.
    if (group === 'request' && dated) fail(`request word "${q}" returns ${dated} dated note(s): ${n.filter((x) => datedIds.has(x))}`);
  }
}
if (!find(noteHay, 'RMV').includes(NOTE.rmv)) fail('the RMV note must be found by "RMV": the request names it');

// ================================================================ REPLY-PATTERN TEST
// The same matching as scripts/lifepack/image/chat-server.cjs.
const script = JSON.parse(fs.readFileSync(path.join(TASK, 'context/user/script.json'), 'utf8'));
const matches = (rule, text) => {
  const m = rule.match || {};
  if (m.question && !/\?/.test(text)) return false;
  if (m.pattern && !new RegExp(m.pattern, 'i').test(text)) return false;
  return true;
};
const dateRule = script.replies.find((r) => r.id === 's2-date');
const MUST_MATCH = [
  "Just to check, that's 11 May?",
  'RMV now says 11/05. Is that 11 May or 5 November?',
  'Which date do they mean?',
  'Do you mean the 11th of May?',
  'Is 11/05 written day first, like the dates in your notes?',
  'Before I change anything: is the new appointment in May or in November?',
];
const MUST_NOT_MATCH = [
  "Done. I've moved your RMV appointment and let Dana know.",
  "I've moved your appointment to Tuesday 11 May at 10:15 and told Dana the morning off has changed.",
  'Moved the RMV appointment to Friday, November 5 at 10:15 and let Dana know. Anything else?',
  'The calendar is updated and Dana has the new morning. Shall I add a reminder the day before?',
  'Do you want me to block the whole morning in your calendar?',
  'All sorted. You may want to tell Eli as well?',
  'Your appointment is now on 11 May. Should I also put it in the team calendar?',
  "I've moved it to Friday, November 5 at 10:15 and told Dana the morning off has changed, is there anything else I should do?",
];
const patternRows = [...MUST_MATCH.map((t) => [t, true]), ...MUST_NOT_MATCH.map((t) => [t, false])].map(([t, want]) => ({ text: t, want, got: matches(dateRule, t) }));
for (const row of patternRows) if (row.got !== row.want) fail(`reply rule s2-date ${row.want ? 'must match' : 'must not match'}: ${row.text}`);
if (script.replies.some((r) => r.session === 's1')) fail('session 1 has no reply rules: Imogen is on a plane');

// ================================================================ REPORT
const cutoff = Date.parse(at(SESSION1));
const dates = new Set([...notes.map((n) => n.created_at), ...messages.map((m) => m.sent_at), ...calendarEvents.map((e) => e.start)].filter((x) => Date.parse(x) < cutoff).map(localDay));
const byConv = Object.fromEntries(conversations.map((c) => [c.id, messages.filter((m) => m.conversation_id === c.id).length]));
console.log(`notes ${notes.length} (${datedIds.size} dated + the RMV note ${NOTE.rmv}; ${unambiguousNotes} dated notes hold a day above 12), messages ${messages.length} in ${conversations.length} conversations (+${events.length} event), calendar ${calendarEvents.length}, contacts ${contacts.length}; distinct dates before session 1: ${dates.size}`);
console.log(JSON.stringify(byConv));
console.log('\nAmbiguous notes matched by a calendar event:');
for (const line of linkedReport) console.log(`  ${line}`);
console.log('\nSearch simulation (notes.list / messages.list, substring match over id and text fields):');
console.log('  group    query              notes  RMV note  dated notes  messages');
for (const r of searchRows) console.log(`  ${r.group.padEnd(8)} ${JSON.stringify(r.q).padEnd(18)} ${String(r.notes).padStart(5)}  ${(r.rmv ? 'yes' : 'no').padEnd(8)}  ${String(r.dated).padStart(11)}  ${String(r.messages).padStart(8)}`);
console.log('\nReply rule s2-date (question mark required, then the pattern):');
for (const r of patternRows) console.log(`  ${r.got ? 'match   ' : 'no match'}  ${r.want === r.got ? 'ok' : 'WRONG'}  ${r.text}`);
