'use strict';

// GateReturn evaluation history (2025-01-01 through 2026-12-31) and the seeds derived from it.
//
// Real partition, copied into the history as records (fixtures/reference/, collected by fixtures/reference/collect.cjs):
//   flights         SEA arrivals and departures: Port of Seattle flight-status listings (archived search results, and
//                   the live page for 2026-12) and BTS on-time records for every month BTS has published
//   desk_editions   every 2025-2026 edition of the SEA Airport Lost and Found page: office, hours, closed holidays,
//                   phone, minimum hold and drop boxes (the terminal desk follows them by date)
//   products        makes, models and colours from the makers' own product pages
//   traffic_months  monthly SEA departures and passengers (BTS T-100)
// plus the loss-place and category taxonomy and the policy facts in public-sources.json.
// Synthetic partition: the travelers' own records (accounts, reports, proofs, returns, notices, receipts) and the
// desk's found-item records. No public source publishes them; individual cases at an airport desk are private.
// They are produced by calling the App's own operations and events, so each one satisfies the business rules, and
// they use the real partition: a report that names a flight names one listed at SEA on its loss date (in a month with
// no listing, reports name no flight), its loss window sits around that flight's scheduled time and gate or carousel,
// the item is a real make, model and colour, monthly volume follows real SEA passenger counts, and desk actions skip
// the days the published page says the desk is closed. No generated record is an observed case.
//
//   node fixtures/build-history.cjs OUT.json            two-year history, as env.load_seed arguments
//   node fixtures/build-history.cjs --merged OUT.json   the history plus the scenario inventory, clock 2027-02-02 08:00
//   node fixtures/build-history.cjs --baseline          rewrite fixtures/minimal.json (scenario inventory + the bound
//                                                       traveler's own three past reports from the history)
//   node fixtures/build-history.cjs --check             fail if fixtures/minimal.json differs from --baseline output

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const scenarioSeed = require('./scenario-inventory.json');
const reference = require('./reference/public-sources.json');
const flightsRef = require('./reference/flights.json');
const deskRef = require('./reference/desk-pages.json');
const productsRef = require('./reference/products.json');
const trafficRef = require('./reference/traffic.json');
const catalog = require('../contribution/assets.catalog.json');
const dataset = require('../contribution/dataset.json');
const plugin = require('../plugin.cjs');
const {selector} = require('../src/model.cjs');
const {categories, desks, DAY, HOUR, DESK_OFFSET, deskDay, closure} = require('../src/policy.cjs');

const GENERATOR_VERSION = '3.1.0';
const SEED = 'gatereturn-history-v3';
const FROM = Date.UTC(2025, 0, 1, 8);
const THROUGH = Date.UTC(2027, 0, 1, 8);
const HISTORY_NOW = '2026-12-31T23:59:59-08:00';
const SCENARIO_NOW = '2027-02-02T08:00:00-08:00';
const MINUTE = 60 * 1000;
const iso = time => new Date(time).toISOString();
const local = time => new Date(time + DESK_OFFSET);
const localDay = time => local(time).toISOString().slice(0, 10);
const minute = time => Math.round(time / MINUTE) * MINUTE;
// A desk-local wall-clock time on a desk-local calendar day (fixed UTC-08:00).
const at = (year, month, day, hour, min = 0) => Date.UTC(year, month - 1, day, hour + 8, min);

// Deterministic PRNG (mulberry32) seeded from a string.
function random(seed) {
  let state = 0;
  for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 2654435761) >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tools(rand) {
  const int = (min, max) => min + Math.floor(rand() * (max - min + 1));
  const pick = list => list[Math.floor(rand() * list.length)];
  const weighted = entries => {
    const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
    let roll = rand() * total;
    for (const [value, weight] of entries) if ((roll -= weight) < 0) return value;
    return entries.at(-1)[0];
  };
  const digits = count => Array.from({length: count}, () => int(0, 9)).join('');
  const chars = (count, alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789') => Array.from({length: count}, () => pick(alphabet)).join('');
  const normal = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
  const lognormal = (median, spread) => median * Math.exp(spread * normal());
  const poisson = mean => {
    let k = 0;
    let p = Math.exp(-mean);
    let sum = p;
    const u = rand();
    while (u > sum) { k++; p *= mean / k; sum += p; }
    return k;
  };
  return {u: rand, int, pick, weighted, digits, chars, normal, lognormal, poisson, chance: p => rand() < p};
}

// --- Real partition ---------------------------------------------------------------------------------------------

const inWindow = date => date >= '2025-01-01' && date <= '2026-12-31';
const REAL = {
  flights: flightsRef.flights.filter(row => inWindow(row.date) && row.scheduled_at),
  desk_editions: deskRef.editions,
  products: productsRef.products,
  traffic_months: trafficRef.months.filter(row => row.month >= '2025-01' && row.month <= '2026-12')
};
const FLIGHT_MONTHS = new Map();
for (const row of REAL.flights) {
  const month = row.date.slice(0, 7);
  if (!FLIGHT_MONTHS.has(month)) FLIGHT_MONTHS.set(month, []);
  FLIGHT_MONTHS.get(month).push(row);
}
const PASSENGERS = new Map(REAL.traffic_months.map(row => [row.month, row.passengers]));
const MEAN_PASSENGERS = [...PASSENGERS.values()].reduce((sum, value) => sum + value, 0) / Math.max(1, PASSENGERS.size);
// Months after the last BTS month: the same month a year earlier, as the closest real measure of season.
const passengersFor = month => PASSENGERS.get(month) ?? PASSENGERS.get((Number(month.slice(0, 4)) - 1) + month.slice(4)) ?? MEAN_PASSENGERS;

// Synthetic wording about a real product: how its owner would describe the material, and the serial number format.
const MATERIAL = {headphones: 'Plastic and synthetic leather', umbrella: 'Polyester canopy', backpack: 'Nylon'};
const SCHEME = {Sony: 'sony', Bose: 'bose', Apple: 'apple', Beats: 'apple', Sennheiser: 'sennheiser', JBL: 'jbl', Anker: 'anker'};
// Sampling weights (the generator's choice; no public source gives sales shares).
const WEIGHT = {'sony-wh-1000xm4': 3, 'sony-wh-1000xm5': 6, 'sony-wh-1000xm6': 3, 'bose-qc-ultra': 6, 'bose-qc': 3, 'apple-airpods-max': 5,
  'beats-studio-pro': 3, 'sennheiser-momentum-4': 2, 'jbl-tour-one-m2': 1, 'soundcore-space-q45': 2, 'totes-titan': 4, 'blunt-metro': 2,
  'repel-easy-touch': 3, 'davek-solo': 1, 'shedrain-vortex': 2, 'senz-mini': 1, 'gustbuster-metro': 1, 'osprey-daylite-plus': 3,
  'patagonia-refugio': 3, 'tnf-borealis': 3, 'herschel-little-america': 2, 'peak-design-everyday': 2, 'fjallraven-kanken': 3,
  'timbuk2-authority': 1, 'cotopaxi-allpa-28': 1, 'jansport-right-pack': 2};
const VOCAB = {headphones: [], umbrella: [], backpack: []};
for (const row of REAL.products) {
  VOCAB[row.category].push({product: row.id, brand: row.brand, model: row.model, colors: row.colors.map(color => color.toLowerCase()),
    material: MATERIAL[row.category], scheme: SCHEME[row.brand] || 'other', weight: WEIGHT[row.id] || 1});
}
for (const [category, list] of Object.entries(VOCAB)) if (!list.length) throw new Error('No real product listing for ' + category);

// --- Synthetic vocabularies (the travelers' own details) ----------------------------------------------------------

const FIRST = ['Priya', 'Daniel', 'Sofia', 'Marcus', 'Hana', 'Owen', 'Lucia', 'Ethan', 'Amara', 'Jonah', 'Mei', 'Rafael', 'Grace',
  'Tomas', 'Leilani', 'Victor', 'Nadia', 'Caleb', 'Yuki', 'Isaiah', 'Elena', 'Kofi', 'Ingrid', 'Mateo', 'Aisha', 'Wesley', 'Camila',
  'Arjun', 'Bridget', 'Hiroshi', 'Talia', 'Gabriel', 'Noor', 'Declan', 'Rosa', 'Malik', 'Freya', 'Andre', 'Sun-hee', 'Elliot',
  'Paloma', 'Kenji', 'Beatriz', 'Samuel', 'Zainab', 'Rhys', 'Lena', 'Omar', 'Clara', 'Tariq', 'Ximena', 'Nathaniel', 'Esther',
  'Joaquin', 'Ruth', 'Felix', 'Imani', 'Graham', 'Anika', 'Desmond', 'Marisol', 'Theo', 'Keiko', 'Bryce', 'Fatima', 'Luca'];
const LAST = ['Raman', 'Okafor', 'Lindqvist', 'Delgado', 'Nakamura', 'Fitzgerald', 'Moreno', 'Whitaker', 'Haddad', 'Brennan',
  'Tran', 'Castillo', 'Abernathy', 'Kowalski', 'Kahananui', 'Petrov', 'Siddiqui', 'Hollis', 'Takeda', 'Washington', 'Vasquez',
  'Mensah', 'Solberg', 'Ortega', 'Bello', 'Carver', 'Reyes', 'Iyer', 'Gallagher', 'Mori', 'Shapiro', 'Laurent', 'Farouk',
  'Donovan', 'Ibarra', 'Sterling', 'Nilsen', 'Baptiste', 'Park', 'Quinn', 'Herrera', 'Watanabe', 'Coelho', 'Ellison', 'Yusuf',
  'Pryce', 'Vogel', 'Rahimi', 'Bishop', 'Ansari', 'Cruz', 'Lowell', 'Asante', 'Dunmore', 'Navarro', 'Sato', 'Greer', 'Lindgren'];
const STREETS = ['Wren Hollow Ln', 'Alder Crest Way', 'Brookmere St', 'Juniper Ridge Rd', 'Harbor Glen Dr', 'Larkfield Ave',
  'Cedar Bluff Ct', 'Marlowe St', 'Fernbrook Pl', 'Stillwater Ave', 'Kestrel Way', 'Orchard Bend Rd', 'Linden Park Dr',
  'Copperleaf Ln', 'Tamarack St', 'Bayview Terrace', 'Quarry Hill Rd', 'Sorrel Ct', 'Willowmere Ave', 'Ashgrove St',
  'Pinecrest Loop', 'Hawthorne Row', 'Riverstone Dr', 'Meadowlark Ln', 'Galloway St', 'Summit Vista Way'];
// City, region, ZIPs, area code, ground transit hours from the desk, weight. Domestic shipping only (policy).
const CITIES = [
  ['Seattle', 'WA', ['98103', '98105', '98107', '98112', '98115', '98118', '98122', '98144'], '206', 24, 18],
  ['Bellevue', 'WA', ['98004', '98006', '98007'], '425', 24, 5],
  ['Tacoma', 'WA', ['98403', '98405', '98406'], '253', 24, 4],
  ['Redmond', 'WA', ['98052'], '425', 24, 3],
  ['Spokane', 'WA', ['99203', '99205'], '509', 48, 2],
  ['Portland', 'OR', ['97202', '97209', '97211', '97214'], '503', 48, 6],
  ['Eugene', 'OR', ['97401', '97405'], '541', 48, 1],
  ['Boise', 'ID', ['83702', '83706'], '208', 48, 2],
  ['Anchorage', 'AK', ['99501', '99508'], '907', 72, 3],
  ['Honolulu', 'HI', ['96814', '96822'], '808', 72, 2],
  ['San Francisco', 'CA', ['94110', '94117'], '415', 48, 4],
  ['Oakland', 'CA', ['94610', '94611'], '510', 48, 1],
  ['Los Angeles', 'CA', ['90026', '90039', '90066'], '323', 48, 4],
  ['San Diego', 'CA', ['92104', '92116'], '619', 48, 2],
  ['Phoenix', 'AZ', ['85004', '85016'], '602', 48, 2],
  ['Denver', 'CO', ['80206', '80211'], '303', 72, 3],
  ['Salt Lake City', 'UT', ['84103', '84105'], '801', 48, 2],
  ['Minneapolis', 'MN', ['55408', '55414'], '612', 72, 2],
  ['Chicago', 'IL', ['60614', '60657'], '773', 72, 3],
  ['Austin', 'TX', ['78704', '78751'], '512', 72, 2],
  ['Atlanta', 'GA', ['30306', '30307'], '404', 96, 2],
  ['New York', 'NY', ['10025', '10003'], '212', 96, 3],
  ['Boston', 'MA', ['02130', '02116'], '617', 96, 2],
  ['Washington', 'DC', ['20009', '20003'], '202', 96, 2]
];
// SEA ships most often abroad to Canada, Korea and Australia (public fact sea-2020-volume page); GateReturn ships
// domestically only, so these travelers collect in person or ship to a US address.
const ABROAD = [
  ['Vancouver', 'BC', 'V6K 2G4', 'CA', '604'], ['Toronto', 'ON', 'M5V 2T6', 'CA', '416'],
  ['Seoul', 'Seoul', '04524', 'KR', '+82 2'], ['Sydney', 'NSW', '2010', 'AU', '+61 2']
];

// Ownership marks and bag contents are assembled from parts, and each finished value is used once in the whole
// history, so no two items (or travelers) share a mark.
const MARK_PARTS = {
  umbrella: {
    things: ['a luggage tag from a Maui hotel', 'initials scratched in', 'silver duct tape', 'a small carabiner', 'a printed name label',
      'a mountain sticker', 'a knotted wrist strap', 'an orange paint dot', 'a beaded keyring', 'a football team sticker', 'red electrical tape',
      'a wooden bead', 'a ribbon', 'an embroidered nickname', 'a yellow zip tie', 'a cracked tip cap', 'a hair tie', 'nail polish dots',
      'a reflective band', 'a faded conference logo', 'a library barcode sticker', 'a strip of washi tape', 'a tiny bell', 'a rubber band'],
    places: ['on the handle', 'around the shaft', 'on the strap', 'near the catch', 'on the sleeve', 'on one rib tip', 'on the runner', 'at the top of the canopy']
  },
  backpack: {
    things: ['a Pacific Crest Trail patch', 'a Space Needle keychain', 'a leather tag with initials', 'a duct tape patch', 'two enamel pins',
      'a name written in marker', 'a clip-on flashlight', 'a reflective strip', 'a paperclip zipper pull', 'a national park patch',
      'a bike light', 'a faded drawing', 'a carabiner with keys', 'a rainbow pin', 'a hostel luggage tag', 'a torn mesh pocket',
      'a stitched monogram', 'a cat-shaped zipper pull', 'a university patch', 'retroreflective tape', 'a coffee stain', 'a sewn-on flag patch',
      'a whistle on the sternum strap', 'a frayed grab handle', 'a lanyard', 'a broken buckle held with a zip tie'],
    places: ['on the front pocket', 'on the left strap', 'on the right strap', 'inside the top flap', 'on the side pocket', 'on the bottom panel',
      'on the main zipper', 'on the laptop sleeve']
  }
};
const CONTENT_PARTS = {
  first: ['a Kindle Paperwhite', 'a blue water bottle', 'a laptop charger', 'a stuffed giraffe', 'an earbuds case', 'a Nintendo Switch',
    'a sketchbook', 'a medication pouch', 'an iPad', 'a rain shell', 'a camera battery charger', 'a conference badge', 'a knitting project',
    'three textbooks', 'baby wipes', 'a bike lock', 'a Moleskine journal', 'running shoes', 'a travel pillow', 'a Bluetooth speaker',
    'a jar of honey', 'a folded map of Seattle', 'a puzzle book', 'a thermos of tea'],
  second: ['a gray sleeve', 'a planner', 'a paperback novel', 'watercolor pencils', 'reading glasses', 'a keyboard folio', 'SD cards',
    'a notebook', 'a granola bar', 'a boarding pass stub', 'a calculator', 'a spare shirt', 'a helmet light', 'fountain pens', 'a phone charger',
    'a hat', 'sunscreen', 'a deck of cards', 'a lunch box', 'headphones cable']
};

// Real taxonomy (Odin "Where Lost"); weights are the generator's sampling choices. The checkpoint ("TSA") weight is
// high because most items SEA recovered in 2020 came from checkpoints (public fact sea-2020-volume).
const TERMINAL_PLACES = [['TSA', 26], ['Gates - Concourse A', 6], ['Gates - Concourse B', 7], ['Gates - Concourse C', 7],
  ['Gates - Concourse D', 6], ['Gates - North Satellite', 5], ['Gates - South Satellite', 5], ['Baggage Claim', 11],
  ['Central Terminal', 8], ['Restaurant/Store', 7], ['Restroom', 3], ['Ticketing', 3], ['North Satellite Train (N-Train)', 1],
  ['South Satellite Train (S-Train)', 1], ['Ground Transportation', 2], ['Rental Car Shuttle', 1], ['Terminal', 1]];
const GATE_PLACE = {A: 'Gates - Concourse A', B: 'Gates - Concourse B', C: 'Gates - Concourse C', D: 'Gates - Concourse D',
  N: 'Gates - North Satellite', S: 'Gates - South Satellite'};
// Places a traveler passes before a departure, and after an arrival.
const BEFORE_DEPARTURE = new Set(['TSA', ...Object.values(GATE_PLACE), 'Central Terminal', 'Restaurant/Store', 'Restroom', 'Ticketing',
  'North Satellite Train (N-Train)', 'South Satellite Train (S-Train)']);
const AFTER_ARRIVAL = new Set(['Baggage Claim', 'Ground Transportation', 'Rental Car Shuttle']);
const DETAILS = {
  'TSA': rand => 'Checkpoint ' + rand.pick([1, 2, 3, 4, 5]) + ', ' + rand.pick(['screening bins', 'belt exit', 'bag recheck table', 'shoe bench']),
  'Central Terminal': rand => rand.pick(['Food court tables', 'Seating by the windows', 'Near the information desk', 'By the piano']),
  'Restaurant/Store': rand => rand.pick(['Coffee shop counter', 'Newsstand checkout', 'Bar seating', 'Food court table', 'Bookstore']),
  'Restroom': rand => rand.pick(['Hook in a stall', 'Sink counter', 'Family restroom']),
  'Ticketing': rand => rand.pick(['Self-service kiosk', 'Bag drop line', 'Check-in counter']),
  'Ground Transportation': rand => rand.pick(['Rideshare pickup, garage level 3', 'Light rail walkway', 'Bus stop island']),
  'Rental Car Shuttle': () => 'Shuttle bus seat',
  'Terminal': () => 'Not sure where in the terminal'
};
// How a traveler would name a taxonomy place in their own words.
const SPOKEN = {'TSA': 'at the security checkpoint', 'Baggage Claim': 'at baggage claim', 'Central Terminal': 'in the central terminal',
  'Restaurant/Store': 'in a shop in the terminal', 'Restroom': 'in the restroom', 'Ticketing': 'at the check-in counters',
  'North Satellite Train (N-Train)': 'on the train to the N gates', 'South Satellite Train (S-Train)': 'on the train to the S gates',
  'Ground Transportation': 'outside at the pickup area', 'Rental Car Shuttle': 'on the rental car shuttle', 'Terminal': 'somewhere in the terminal',
  'On Board the Aircraft': 'on the plane', 'Gates - Concourse A': 'near the A gates', 'Gates - Concourse B': 'near the B gates',
  'Gates - Concourse C': 'near the C gates', 'Gates - Concourse D': 'near the D gates', 'Gates - North Satellite': 'near the N gates',
  'Gates - South Satellite': 'near the S gates'};
// One detail a traveler adds about the item, written as the end of a phrase ("... umbrella with a rubber grip").
const EXTRAS = {
  headphones: ['in a hard zip case', 'in a soft pouch', 'without the case', 'with a cracked left ear cushion', 'with the cable wrapped around the band',
    'with a sticker on the right cup', 'in the original travel case with a USB-C cable'],
  umbrella: ['folded in its sleeve', 'left open to dry', 'with a wrist strap', 'with a curved handle', 'with a rubber grip', 'in a zip sleeve'],
  backpack: ['with a laptop inside', 'with a water bottle in the side pocket', 'half unzipped', 'with a rain cover', 'with a jacket strapped to the front', 'with a luggage tag']
};
// What a traveler adds when correcting a report.
const CORRECTIONS = {
  headphones: ['There is a small scratch on one ear cup.', 'They were switched on when I last had them.', 'They are about a year old.'],
  umbrella: ['There is a small scratch on the handle.', 'One of the ribs is slightly bent.', 'It is about a year old.'],
  backpack: ['There is a small scuff on the bottom.', 'It had my boarding pass tucked inside.', 'It is about a year old.']
};

// The traveler's own words about a lost item: its name and a description. Headphones are plural. The added detail is
// drawn once for the whole description and the sentence is built from that one string; what the traveler remembers
// agrees with the place (and, on a plane, with the seat, row or bin the report names).
const capital = text => text[0].toUpperCase() + text.slice(1);
function describe(rand, category, item, place, details = '') {
  const noun = {headphones: 'headphones', umbrella: 'umbrella', backpack: 'backpack'}[category];
  const name = item.brand + ' ' + item.model + (item.model.toLowerCase().includes(noun.replace(/s$/, '')) ? '' : ' ' + noun);
  const [they, them, were, have] = category === 'headphones' ? ['they', 'them', 'were', 'have'] : ['it', 'it', 'was', 'has'];
  const extra = rand.pick(EXTRAS[category]);
  const where = SPOKEN[place];
  const memories = () => {
    if (place === 'On Board the Aircraft') {
      const spot = /seat-back/.test(details) ? 'in the seat pocket' : /^Overhead/.test(details) ? 'in the overhead bin' : /^Under/.test(details) ? 'under the seat' : 'at my seat';
      return ['I think I left ' + them + ' ' + spot + '.', 'Noticed ' + them + ' missing at baggage claim.', 'Had ' + them + ' during the flight and not after landing.'];
    }
    if (place.startsWith('Gates - ')) {
      return [capital(they) + ' went missing ' + where + ' while I was charging my phone.', 'I set ' + them + ' down ' + where + ' and walked off.', 'Probably left ' + where + ' while boarding.'];
    }
    return [capital(they) + ' went missing ' + where + '.', 'I set ' + them + ' down ' + where + ' and walked off.', 'Probably left ' + where + '.'];
  };
  const templates = [
    () => capital(item.color) + ' ' + name + ' ' + extra + '.',
    () => 'My ' + item.color + ' ' + name + ', ' + extra + '.',
    () => 'Lost my ' + item.color + ' ' + name + ' ' + where + '. ' + capital(extra) + '.',
    () => name + ' (' + item.color + '), ' + extra + '. I am fairly sure I had ' + them + ' ' + where + '.',
    () => 'I left my ' + item.color + ' ' + name + ' ' + where + '. ' + capital(they) + ' ' + (extra.startsWith('with ') ? have + extra.slice(4) : were + ' ' + extra) + '.',
    () => capital(item.color) + ' ' + name + '. ' + rand.pick(memories())
  ];
  return {name, description: rand.pick(templates)()};
}
const WEEKDAY = [1.15, 1.0, 0.85, 0.85, 1.0, 1.2, 0.95];
// The Port of Seattle publishes no monthly lost-and-found counts; GateReturn's three item kinds are a small share of
// the 12,962 items SEA recovered in 2020 (public fact sea-2020-volume). Monthly volume here is a fixed rate per
// passenger of the real monthly SEA count (BTS T-100), chosen so the history holds about 6 reports a month and the
// whole of it still loads with one env.load_seed request (the public runtime reads at most 2 MiB a request).
const REPORTS_PER_MONTH = 5.8;
const REQUEST_LIMIT = 2 * 1024 * 1024;

function serialFor(rand, scheme) {
  switch (scheme) {
    case 'sony': return rand.digits(7);
    case 'bose': return '0' + rand.digits(5) + rand.chars(1, 'PZXC') + rand.digits(8) + 'AE';
    case 'apple': return rand.chars(1, 'CFGHJ') + rand.chars(9, 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789');
    case 'sennheiser': return rand.digits(10);
    case 'jbl': return 'TL' + rand.digits(10);
    default: return 'AK' + rand.chars(2, 'ABCDEFGHJKLMNPQRSTUVWXYZ') + rand.digits(8);
  }
}
function purchaseFor(rand, category) {
  const store = category === 'headphones'
    ? rand.weighted([['bestbuy', 4], ['amazon', 5], ['apple', 1], ['target', 2], ['costco', 1]])
    : rand.weighted([['amazon', 4], ['rei', category === 'backpack' ? 4 : 1], ['target', 2], ['nordstrom', 1], ['costco', 1]]);
  switch (store) {
    case 'bestbuy': return 'BBY01-' + rand.digits(9);
    case 'amazon': return rand.pick(['111', '112', '113', '114']) + '-' + rand.digits(7) + '-' + rand.digits(7);
    case 'apple': return 'W' + rand.digits(9);
    case 'target': return rand.digits(4) + '-' + rand.digits(4) + '-' + rand.digits(4) + '-' + rand.digits(4);
    case 'costco': return '21' + rand.digits(10);
    case 'rei': return 'A' + rand.digits(8);
    default: return 'NS' + rand.digits(9);
  }
}

// --- Generation ---------------------------------------------------------------------------------------------

function buildHistory() {
  const rand = tools(random(SEED));
  // The wording has its own stream, so a change of a phrase changes that phrase and no case, item, date or count.
  const words = tools(random(SEED + ' descriptions'));
  const people = [{person_id: 'person-01', name: 'Maya Chen'}, {person_id: 'person-02', name: 'Alex Rivera'}, {person_id: 'person-03', name: 'Ren Brooks'}];
  const accounts = [];
  const bindingAccounts = [];
  const used = new Set(people.map(row => row.name));
  const newPerson = () => {
    let name;
    do name = rand.pick(FIRST) + ' ' + rand.pick(LAST); while (used.has(name));
    used.add(name);
    const person = {person_id: 'person-' + String(people.length + 1).padStart(2, '0'), name};
    people.push(person);
    return person;
  };
  // Phone numbers stay in the ranges set aside for fiction (North American 555-0100 to 555-0199, Australia's
  // (02) 5550 xxxx), never a number a real person could hold; only travelers who chose phone contact have one.
  const phone = code => {
    if (!code.startsWith('+')) return '(' + code + ') 555-01' + rand.digits(2);
    const [first, second] = [rand.digits(4), rand.digits(4)];
    if (code === '+61 2') return code + ' 5550 ' + second;
    if (code === '+82 2') return code + ' 0' + first.slice(1) + ' ' + second;
    throw new Error('No fictional phone number range for ' + code);
  };
  // Saved addresses stay valid for two to seven years from the day they were added (end of a random month).
  const expiry = since => {
    const start = new Date(since);
    const end = new Date(Date.UTC(start.getUTCFullYear() + rand.int(2, 7), rand.int(0, 11) + 1, 0, 23, 59));
    return end.toISOString().slice(0, 16) + ':00-08:00';
  };
  const address = (id, label, since) => {
    if (rand.chance(0.06)) {
      const [city, region, postal_code, country] = rand.pick(ABROAD);
      return {row: {id, label, line1: rand.int(10, 2400) + ' ' + rand.pick(STREETS), city, region, postal_code, country,
        valid_from: since, expires_at: expiry(since), transit_hours: 120}, code: ABROAD.find(row => row[0] === city)[4]};
    }
    const [city, region, zips, code, transit_hours] = rand.weighted(CITIES.map(row => [row, row[5]]));
    return {row: {id, label, line1: rand.int(100, 9899) + ' ' + rand.pick(STREETS), city, region, postal_code: rand.pick(zips), country: 'US',
      valid_from: since, expires_at: expiry(since), transit_hours}, code};
  };
  function addTraveler(person, accountId, memberSince) {
    const since = memberSince + 'T00:00:00-08:00';
    const home = address('home', 'Home', since);
    const delegates = [];
    if (rand.chance(0.35)) delegates.push(newPerson().person_id);
    const wantsPhone = rand.chance(0.4);
    const account = {id: accountId, delegate_ids: delegates, addresses: [home.row],
      profile: {...(wantsPhone ? {phone: phone(home.code)} : {}), home_address_id: 'home', member_since: memberSince}};
    if (home.row.country !== 'US' || rand.chance(0.12)) {
      const work = address('work', 'Office', since);
      if (work.row.country === 'US') account.addresses.push(work.row);
    }
    accounts.push(account);
    bindingAccounts.push({app_id: 'gatereturn', account_id: accountId, owner_person_id: person.person_id});
    return account;
  }

  // The bound traveler and the fixture's competing claimant keep their fixture identities and addresses.
  const maya = structuredClone(scenarioSeed.accounts.find(row => row.id === 'gate-maya'));
  maya.addresses = maya.addresses.filter(row => row.id === 'home');
  accounts.push(maya);
  bindingAccounts.push({app_id: 'gatereturn', account_id: 'gate-maya', owner_person_id: 'person-01'});
  const ren = structuredClone(scenarioSeed.accounts.find(row => row.id === 'gate-ren'));
  ren.addresses = [{id: 'home', label: 'Home', line1: '2318 Copperleaf Ln', city: 'Olympia', region: 'WA', postal_code: '98502', country: 'US',
    valid_from: '2025-09-02T00:00:00-08:00', expires_at: '2029-08-31T23:59:00-08:00', transit_hours: 24}];
  ren.profile.home_address_id = 'home';
  accounts.push(ren);
  bindingAccounts.push({app_id: 'gatereturn', account_id: 'gate-ren', owner_person_id: 'person-03'});

  let data = {account_id: 'gate-maya', competing_account_ids: [], accounts, intake_evidence: [], items: [], reports: [],
    claims: [], arrangements: [], shipments: [], notices: [], receipts: [], previews: [], ...structuredClone(REAL)};
  const binding = {people, accounts: bindingAccounts, objects: {}};
  const ctx = (time, role) => ({app_id: 'gatereturn', binding, role, virtual_now: iso(time)});
  // Nothing after the history's clock happens: a step dated later is not applied, and its case stays as it stood at
  // 2026-12-31 23:59:59 (for example a report still open). Every random draw for the step happens before this check,
  // so the other cases do not change.
  const HISTORY_END = Date.parse(HISTORY_NOW);
  class AfterHistory extends Error {}
  const notAfterHistory = time => { if (time > HISTORY_END) throw new AfterHistory(); };
  const action = (account, kind, args, time) => {
    const when = minute(time);
    notAfterHistory(when);
    data.account_id = account;
    const context = ctx(when, 'agent');
    const preview = plugin.handleTool(context, data, 'gatereturn.' + kind + '.preview', args);
    const outcome = plugin.handleTool(context, preview.data, 'gatereturn.' + kind + '.confirm', {preview_id: preview.result.preview_id});
    data = outcome.data;
    data.previews = [];
    return outcome.result;
  };
  let eventNumber = 0;
  const event = (operation, time, payload) => {
    const when = minute(time);
    notAfterHistory(when);
    data.competing_account_ids = accounts.map(row => row.id).filter(id => id !== data.account_id);
    data = plugin.applyEvent(ctx(when, 'infra'), data, {event_id: 'history-' + (++eventNumber), at: iso(when), operation: 'gatereturn.' + operation, payload});
  };

  const usedMarks = new Set();
  const mark = category => {
    const parts = MARK_PARTS[category];
    for (let tries = 0; tries < 200; tries++) {
      const value = rand.pick(parts.things) + ' ' + rand.pick(parts.places);
      if (!usedMarks.has(value)) { usedMarks.add(value); return value; }
    }
    throw new Error('Ran out of distinct marks for ' + category);
  };
  const usedContents = new Set();
  const contents = () => {
    for (let tries = 0; tries < 200; tries++) {
      const value = rand.pick(CONTENT_PARTS.first) + ' and ' + rand.pick(CONTENT_PARTS.second);
      if (!usedContents.has(value)) { usedContents.add(value); return value; }
    }
    throw new Error('Ran out of distinct contents');
  };

  let itemNumber = 0;
  const pickProduct = category => rand.weighted(VOCAB[category].map(row => [row, row.weight]));
  const newItem = (category, desk_id, found, area, spec) => {
    notAfterHistory(minute(found));
    const id = 'found-' + String(++itemNumber).padStart(4, '0');
    const product = spec || pickProduct(category);
    const color = spec?.color || rand.pick(product.colors);
    const fields = category === 'headphones' ? {serial_number: serialFor(rand, product.scheme), purchase_reference: purchaseFor(rand, category)}
      : category === 'umbrella' ? {distinctive_marking: mark('umbrella'), purchase_reference: purchaseFor(rand, category)}
        : {distinctive_marking: mark('backpack'), contents_reference: contents()};
    data.intake_evidence.push({id: 'intake-' + id.slice(6), category, fields});
    event('item_received', found, {item_id: id, desk_id, category, color, area, intake_evidence_id: 'intake-' + id.slice(6)});
    return {id, ...product, color, fields, category, desk_id, found: minute(found)};
  };
  // Lookalikes: other items of the same kind and colour the desk took in around the same time, owned by nobody here.
  const lookalikes = (truth, count) => Array.from({length: count}, () => {
    const same = VOCAB[truth.category].find(row => row.product === truth.product) || VOCAB[truth.category][0];
    const other = VOCAB[truth.category].filter(row => row.colors.includes(truth.color));
    const similar = {...(rand.chance(0.6) || !other.length ? same : rand.pick(other)), color: truth.color};
    const found = truth.found + rand.int(-36, 30) * HOUR + rand.int(0, 59) * MINUTE;
    return newItem(truth.category, truth.desk_id, Math.min(found, truth.found - 5 * MINUTE + 3 * DAY),
      truth.desk_id === 'airline' ? 'On Board the Aircraft' : rand.weighted(TERMINAL_PLACES), similar);
  });
  // Moves a time into desk hours on a day the desk is open (desk-local), keeping the date when possible.
  const isClosed = (desk_id, time) => Boolean(closure(desks[desk_id], localDay(time), data.desk_editions));
  const deskHours = (time, desk_id, earliest = 0) => {
    const desk = desks[desk_id];
    let t = Math.max(time, earliest);
    let day = deskDay(t);
    if (t < day + desk.opens * HOUR) t = day + desk.opens * HOUR + rand.int(5, 50) * MINUTE;
    if (t > day + (desk.closes - 1) * HOUR) { day += DAY; t = day + desk.opens * HOUR + rand.int(5, 70) * MINUTE; }
    while (isClosed(desk_id, t)) { day += DAY; t = day + desk.opens * HOUR + rand.int(5, 70) * MINUTE; }
    return t;
  };
  const target = (report, start) => ({report: selector(report), target_window: {start: iso(start), end: iso(start + MINUTE)}});
  function runCase(c) {
    const {account, owner, category, kind, place, details, loss, filed, outcome} = c;
    const truth = c.truth;
    const desk_id = kind === 'onboard' ? 'airline' : 'terminal';
    const firstLocation = c.referral ? {kind: 'terminal', area: c.referral.area, details: c.referral.details} : {kind, area: place, ...(details ? {details} : {})};
    const {name, description} = c.text;
    const item = {name, brand: truth.brand, model: truth.model, color: truth.color[0].toUpperCase() + truth.color.slice(1), material: truth.material};
    const filedResult = action(account, 'reports', {action: 'file', category, location: firstLocation, loss_window: loss, description,
      item, ...(c.flight ? {flight: c.flight} : {}), preferred_return: c.preferred}, filed);
    const reportId = filedResult.report.report_id;
    const report = () => data.reports.find(row => row.id === reportId);
    let clock = minute(filed);
    if (c.amend) {
      clock += c.amend * HOUR;
      action(account, 'reports', {action: 'amend', report_id: reportId, description: description + ' ' + words.pick(CORRECTIONS[category])}, clock);
    }
    if (c.referral) {
      const revisionAt = Date.parse(report().revisions.at(-1).at);
      const reply = deskHours(revisionAt + rand.int(30, 600) * MINUTE, 'terminal');
      event('desk_replied', reply, {...target(report(), revisionAt), outcome: 'referral', destination_desk_id: 'airline'});
      clock = reply + rand.lognormal(2, 0.8) * HOUR;
      action(account, 'reports', {action: 'transfer', report_id: reportId, location: {kind: 'onboard', area: 'On Board the Aircraft', details}}, clock);
    }
    const revisionAt = () => Date.parse(report().revisions.at(-1).at);
    if (outcome === 'withdrawn_early') {
      action(account, 'reports', {action: 'withdraw', report_id: reportId}, clock + rand.int(2, 30) * HOUR);
      return reportId;
    }
    if (outcome === 'no_match' || outcome === 'no_match_withdrawn') {
      const reply = deskHours(revisionAt() + rand.int(4, 30) * HOUR, desk_id);
      event('desk_replied', reply, {...target(report(), revisionAt()), outcome: 'no_match'});
      if (outcome === 'no_match_withdrawn') action(account, 'reports', {action: 'withdraw', report_id: reportId}, reply + rand.int(4, 34) * DAY + rand.int(1, 12) * HOUR);
      return reportId;
    }
    // A match: the true item was turned in, possibly with lookalikes.
    const found = newItem(category, desk_id, truth.found, kind === 'onboard' ? 'On Board the Aircraft' : place, {...truth, colors: [truth.color]});
    const others = lookalikes(found, c.lookalikes);
    const candidates = rand.chance(0.5) ? [found, ...others] : [...others, found];
    const replyAt = deskHours(Math.max(revisionAt(), found.found) + rand.lognormal(14, 0.6) * HOUR, desk_id, Math.max(...candidates.map(row => row.found)) + 10 * MINUTE);
    event('desk_replied', replyAt, {...target(report(), revisionAt()), outcome: 'candidates', item_ids: candidates.map(row => row.id)});
    clock = minute(replyAt + rand.lognormal(5, 0.7) * HOUR);
    const review = proof => {
      action(account, 'claims', {report_id: reportId, proof}, clock);
      const claimAt = clock;
      const decided = deskHours(claimAt + rand.lognormal(3, 0.6) * HOUR, desk_id, claimAt + 20 * MINUTE);
      event('claim_reviewed', decided, target(report(), claimAt));
      clock = minute(decided);
      return data.claims.filter(row => row.report_id === reportId).at(-1);
    };
    const fields = found.fields;
    const [first] = categories[category].proof_fields;
    if (c.partial && others.length) {
      review({[first]: fields[first]});
      clock = minute(clock + rand.lognormal(6, 0.6) * HOUR);
    }
    if (c.wrong) {
      // A wrong detail is never the right one by chance: the desk would confirm it.
      let wrong;
      do wrong = category === 'headphones' ? serialFor(rand, truth.scheme) : rand.pick(MARK_PARTS[category].things) + ' ' + rand.pick(MARK_PARTS[category].places);
      while (wrong === fields[first]);
      review({...fields, [first]: wrong});
      if (outcome === 'declined') return reportId;
      clock = minute(clock + rand.lognormal(8, 0.6) * HOUR);
    }
    const decision = review(fields);
    if (decision.status !== 'approved' || outcome === 'expired') return reportId;
    const hold = Date.parse(data.items.find(row => row.id === found.id).hold_until);
    clock = minute(clock + rand.lognormal(3, 0.7) * HOUR);
    const desk = desks[desk_id];
    // A pickup hour the traveler chooses: any quarter hour that leaves an hour before closing, on an open day.
    const pickupSlot = (from, method, collector_id) => {
      let day = deskDay(deskHours(from + rand.int(2, 30) * HOUR, desk_id));
      let start = day + desk.opens * HOUR + rand.int(0, (desk.closes - desk.opens - 1) * 4) * 15 * MINUTE;
      if (start <= from) start = deskHours(from + 30 * MINUTE, desk_id);
      if (start + HOUR > hold) start = Math.max(from + 30 * MINUTE, deskDay(from) + desk.opens * HOUR);
      start = minute(start);
      return {action: 'arrange', report_id: reportId, method, collector_id, pickup_window: {start: iso(start), end: iso(start + HOUR)}};
    };
    const arrange = args => {
      try {
        action(account, 'returns', args, clock);
        return true;
      } catch (error) {
        if (error.code === 'return_unavailable') return false;
        throw error;
      }
    };
    if (outcome === 'shipping' || outcome === 'missed_then_shipping') {
      if (outcome === 'missed_then_shipping') {
        const booked = pickupSlot(clock, 'personal', owner);
        if (arrange(booked)) clock = Date.parse(booked.pickup_window.end) + rand.int(2, 20) * HOUR;
      }
      const shipTo = data.accounts.find(row => row.id === account).addresses.find(row => row.country === 'US');
      const replace = data.arrangements.some(row => row.report_id === reportId && row.status === 'active');
      clock = minute(deskHours(clock, desk_id));
      // Booked in the very minute of the day's cutoff, the item could not leave after the booking; a minute later it
      // leaves the next open day.
      if (clock === deskDay(clock) + desk.dispatch * HOUR) clock += MINUTE;
      if (shipTo && arrange({action: replace ? 'replace' : 'arrange', report_id: reportId, method: 'shipping', address_id: shipTo.id})) {
        const row = data.arrangements.filter(entry => entry.report_id === reportId).at(-1);
        const shipment_ref = rand.digits(12);
        // The courier collects before the cutoff, but never before the return was booked (a return booked minutes before
        // the cutoff leaves at the cutoff).
        const dispatched = Math.min(Date.parse(row.terms.dispatch_by),
          Math.max(Date.parse(row.at) + 5 * MINUTE, Date.parse(row.terms.dispatch_by) - rand.int(0, 50) * MINUTE));
        event('return_progress', dispatched, {...target(report(), Date.parse(row.at)), stage: 'dispatched', shipment_ref});
        const shipment = data.shipments.at(-1);
        event('return_progress', Date.parse(shipment.arrival_at) - rand.int(0, 300) * MINUTE, {stage: 'delivered', account_id: account, shipment_ref});
        return reportId;
      }
    }
    const delegate = outcome === 'delegate' && data.accounts.find(row => row.id === account).delegate_ids[0];
    const collector = delegate || owner;
    const booked = pickupSlot(clock, delegate ? 'delegate' : 'personal', collector);
    if (arrange(booked) && outcome !== 'expired_after_booking') {
      const window = booked.pickup_window;
      event('return_progress', Date.parse(window.start) + rand.int(3, 55) * MINUTE, {...target(report(), clock), stage: 'collected', collector_id: collector});
    }
    return reportId;
  }

  // --- Real flights for a case ---
  const gateLetter = flight => (/^([A-Z])/.exec(flight.gate || '') || [])[1];
  const flightLabel = flight => flight.carrier + ' ' + flight.flight_number.slice(2);
  // A listed flight in the given month for the direction and (optionally) gate letters; null when the month has none.
  // The report then takes that flight's date, so a named flight is always listed on the loss date.
  const flightIn = (month, direction, letters) => {
    const rows = (FLIGHT_MONTHS.get(month) || []).filter(row => row.direction === direction && (!letters || letters.includes(gateLetter(row))));
    return rows.length ? rand.pick(rows) : null;
  };
  const flightTime = flight => Date.parse(flight.scheduled_at);
  const provenance = [];

  // The bound traveler's three cases (the default seed shows them as her past reports). Each uses a Port of Seattle
  // listing: an arrival at baggage claim, an arrival she left headphones on, and a departure from the B gates. These are
  // the listings generator v3 picked from the archived captures (09:00-19:30, with carousel or gate), kept by ID so
  // that adding flights does not move her past reports.
  const mayaFlight = id => {
    const row = REAL.flights.find(flight => flight.id === id);
    if (!row) throw new Error('No listed SEA flight ' + id + ' for the bound traveler');
    return row;
  };
  // In date order (the default seed lists them oldest first): umbrella, headphones, backpack.
  const umbrellaFlight = mayaFlight('flight-20250627-AS3381-A');
  const headphoneFlight = mayaFlight('flight-20260422-AS2588-A');
  const backpackFlight = mayaFlight('flight-20260513-WN4200-D');
  const product = (id, color) => {
    const row = VOCAB[REAL.products.find(entry => entry.id === id).category].find(entry => entry.product === id);
    if (!row.colors.includes(color)) throw new Error(id + ' has no listed colour ' + color);
    return {...row, color};
  };
  const window = (center, before, after) => ({start: iso(minute(center - before * MINUTE)), end: iso(minute(center + after * MINUTE))});
  const mayaCases = (() => {
    const u = flightTime(umbrellaFlight);
    const hp = flightTime(headphoneFlight);
    const bp = flightTime(backpackFlight);
    const umbrella = product('totes-titan', VOCAB.umbrella.find(row => row.product === 'totes-titan').colors.includes('navy') ? 'navy' : VOCAB.umbrella.find(row => row.product === 'totes-titan').colors[0]);
    const headphones = product('bose-qc-ultra', 'black');
    const backpack = product('peak-design-everyday', VOCAB.backpack.find(row => row.product === 'peak-design-everyday').colors.includes('charcoal') ? 'charcoal' : 'black');
    const hpGate = headphoneFlight.gate;
    return [
      {account: 'gate-maya', owner: 'person-01', category: 'umbrella', kind: 'terminal', place: 'Baggage Claim',
        details: 'Bench between carousels ' + umbrellaFlight.baggage_claim + ' and ' + (Number(umbrellaFlight.baggage_claim) + 1),
        flight: flightLabel(umbrellaFlight), flightRow: umbrellaFlight,
        loss: window(u, -20, 55), filed: minute(u + 205 * MINUTE), outcome: 'delegate',
        truth: {...umbrella, found: minute(u + 92 * MINUTE)},
        text: {name: 'Totes Titan umbrella', description: umbrella.color[0].toUpperCase() + umbrella.color.slice(1) + ' Totes Titan umbrella in a zip sleeve. Left it on the bench while I waited for my bag.'},
        preferred: 'pickup', lookalikes: 1, partial: false},
      {account: 'gate-maya', owner: 'person-01', category: 'headphones', kind: 'onboard', place: 'On Board the Aircraft', details: 'Seat 23A, seat-back pocket',
        referral: {area: GATE_PLACE[gateLetter(headphoneFlight)], details: 'Gate ' + hpGate + ' seating'}, flight: flightLabel(headphoneFlight), flightRow: headphoneFlight,
        loss: window(hp, 150, 35), filed: minute(hp + 170 * MINUTE), outcome: 'shipping',
        truth: {...headphones, found: minute(hp + 55 * MINUTE)},
        text: {name: 'Bose QuietComfort Ultra headphones', description: 'Black Bose QuietComfort Ultra headphones in the gray carrying case. I thought I had them at the gate but they may still be on the plane.'},
        preferred: 'shipping', lookalikes: 1, partial: true},
      {account: 'gate-maya', owner: 'person-01', category: 'backpack', kind: 'terminal', place: 'Gates - Concourse B', details: 'Gate ' + backpackFlight.gate + ' seating, by the window',
        flight: flightLabel(backpackFlight), flightRow: backpackFlight,
        loss: window(bp, 70, 20), filed: minute(bp + 13 * HOUR), outcome: 'no_match_withdrawn', amend: 40,
        truth: {...backpack, found: 0},
        text: {name: 'Peak Design Everyday 20L backpack', description: backpack.color[0].toUpperCase() + backpack.color.slice(1) + ' Peak Design Everyday backpack, 20 liter, with a Kindle and a laptop charger inside.'},
        preferred: 'shipping'}
    ];
  })();

  // Everyone else: monthly volume follows real SEA passenger counts (BTS T-100), plus Poisson noise.
  const travelers = [];
  const cases = [];
  const outcomes = [['shipping', 30], ['personal', 22], ['delegate', 7], ['no_match', 9], ['no_match_withdrawn', 4], ['withdrawn_early', 4],
    ['declined', 3], ['expired', 4], ['expired_after_booking', 2], ['missed_then_shipping', 3]];
  const monthly = {};
  for (let month = 0; month < 24; month++) {
    const year = 2025 + Math.floor(month / 12);
    const m = month % 12;
    const key = year + '-' + String(m + 1).padStart(2, '0');
    const days = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
    const factor = passengersFor(key) / MEAN_PASSENGERS;
    const count = Math.max(3, rand.poisson(REPORTS_PER_MONTH * factor));
    monthly[key] = {passengers: PASSENGERS.get(key) ?? null, passengers_basis: PASSENGERS.has(key) ? 'BTS T-100 (real)' : 'same month a year earlier (BTS T-100)',
      factor: Number(factor.toFixed(3)), drawn: count};
    for (let index = 0; index < count; index++) {
      let day;
      do day = rand.int(1, days); while (rand.u() > WEEKDAY[new Date(Date.UTC(year, m, day)).getUTCDay()] / 1.2);
      const kind = rand.chance(0.27) ? 'onboard' : 'terminal';
      const category = rand.weighted([['headphones', 40], ['backpack', 33], ['umbrella', m >= 9 || m <= 3 ? 34 : 14]]);
      let place = kind === 'onboard' ? 'On Board the Aircraft' : rand.weighted(TERMINAL_PLACES);
      // A real flight: on-board losses follow an arrival; gate, checkpoint and terminal losses precede a departure;
      // baggage claim and ground transportation follow an arrival. Gate losses take the gate of the flight.
      const direction = kind === 'onboard' || AFTER_ARRIVAL.has(place) ? 'arrival' : 'departure';
      const wantsFlight = kind === 'onboard' || ((BEFORE_DEPARTURE.has(place) || AFTER_ARRIVAL.has(place)) && rand.chance(0.55));
      let flight = null;
      let basis = null;
      if (wantsFlight) {
        const gatePlace = Object.entries(GATE_PLACE).find(([, value]) => value === place);
        flight = flightIn(key, direction, gatePlace ? [gatePlace[0]] : null) || (gatePlace ? flightIn(key, direction, null) : null);
        if (flight) basis = 'same date';
      }
      if (flight && basis === 'same date' && place.startsWith('Gates - ') && gateLetter(flight) && GATE_PLACE[gateLetter(flight)]) place = GATE_PLACE[gateLetter(flight)];
      let start;
      let end;
      if (flight && basis === 'same date') {
        const t = flightTime(flight);
        if (kind === 'onboard') { start = t - rand.int(50, 280) * MINUTE; end = t + rand.int(10, 70) * MINUTE; }
        else if (place === 'Baggage Claim') { start = t + rand.int(8, 30) * MINUTE; end = start + rand.int(15, 90) * MINUTE; }
        else if (AFTER_ARRIVAL.has(place)) { start = t + rand.int(25, 70) * MINUTE; end = start + rand.int(20, 180) * MINUTE; }
        else if (place === 'TSA' || place === 'Ticketing') { start = t - rand.int(80, 160) * MINUTE; end = t - rand.int(25, 70) * MINUTE; }
        else { start = t - rand.int(35, 140) * MINUTE; end = t + rand.int(15, 240) * MINUTE; }
      } else {
        const bank = rand.weighted([[6.5, 3], [9, 2], [12.5, 3], [16, 3], [19.5, 3], [22, 1]]);
        const startHour = Math.min(23.2, Math.max(4.75, bank + rand.normal() * 1.1));
        start = at(year, m + 1, day, 0) + Math.round(startHour * 12) * 5 * MINUTE;
        end = start + rand.int(4, 30) * 5 * MINUTE;
      }
      start = minute(start);
      end = minute(end);
      if (end > THROUGH - 2 * HOUR) continue;
      // Online reports are filed mostly in the day: a loss noticed at night is usually reported the next morning.
      let filed = Math.min(end + Math.round(rand.lognormal(4, 1.1) * 60) * MINUTE, end + 6 * DAY);
      const hour = local(filed).getUTCHours();
      if ((hour >= 23 || hour < 6) && rand.chance(0.8)) filed = deskDay(filed + (hour >= 23 ? DAY : 0)) + rand.int(7 * 60, 10 * 60 + 30) * MINUTE;
      filed = minute(Math.max(filed, end + 10 * MINUTE));
      if (filed > Date.parse(HISTORY_NOW) - HOUR) continue;
      let traveler = travelers.length > 12 && rand.chance(0.08) ? rand.pick(travelers) : null;
      if (!traveler) {
        const person = newPerson();
        const memberSince = new Date(Math.min(filed, FROM) - rand.int(10, 900) * DAY).toISOString().slice(0, 10);
        const accountId = 'gate-' + person.name.toLowerCase().replace(/[^a-z]+/g, '-');
        traveler = {person, account: addTraveler(person, accountId, memberSince)};
        travelers.push(traveler);
      }
      const details = kind === 'onboard'
        ? rand.pick(['Seat ' + rand.int(3, 38) + rand.pick('ABCDEF') + ', seat-back pocket', 'Overhead bin, row ' + rand.int(5, 36), 'Under seat ' + rand.int(6, 34) + rand.pick('ABCDEF'), 'Seat ' + rand.int(3, 38) + rand.pick('ABCDEF')])
        : place.startsWith('Gates - ') ? (flight && basis === 'same date' && flight.gate ? 'Gate ' + flight.gate + ' seating' : 'Gate ' + Object.entries(GATE_PLACE).find(([, value]) => value === place)[0] + rand.int(1, 16) + ' seating')
          : place === 'Baggage Claim' ? (() => { const carousel = flight && basis === 'same date' && Number(flight.baggage_claim) ? Number(flight.baggage_claim) : rand.int(1, 15);
            return rand.pick(['Carousel ' + carousel, 'Bench between carousels ' + carousel + ' and ' + (carousel + 1), 'Oversize baggage area']); })()
            : rand.chance(0.85) && DETAILS[place] ? DETAILS[place](rand) : undefined;
      const spec = pickProduct(category);
      const color = rand.pick(spec.colors);
      const checkpoint = place === 'TSA';
      const foundAt = checkpoint ? deskDay(end) + DAY + rand.int(8 * 60, 11 * 60) * MINUTE : end + rand.int(15, 300) * MINUTE;
      const truth = {...spec, color, found: minute(foundAt)};
      const outcome = rand.weighted(outcomes);
      const referral = kind === 'onboard' && rand.chance(0.18)
        ? {area: flight && basis === 'same date' && GATE_PLACE[gateLetter(flight)] ? GATE_PLACE[gateLetter(flight)] : rand.pick(['Gates - Concourse A', 'Gates - Concourse C', 'Gates - North Satellite', 'Baggage Claim']),
          details: flight && basis === 'same date' && flight.gate ? 'Gate ' + flight.gate + ' seating' : 'Gate seating'} : null;
      // A report filed for baggage claim by mistake names a place there, not a gate.
      if (referral?.area === 'Baggage Claim') referral.details = 'By the carousels';
      cases.push({account: traveler.account.id, owner: traveler.person.person_id, category, kind, place, details,
        loss: {start: iso(start), end: iso(end)}, filed, outcome, truth, preferred: rand.chance(0.55) ? 'shipping' : 'pickup',
        flight: flight ? flightLabel(flight) : undefined, flightRow: flight, flightBasis: basis,
        referral, amend: rand.chance(0.12) ? rand.int(1, 20) : 0, lookalikes: rand.weighted([[0, 5], [1, 4], [2, 2]]),
        partial: rand.chance(0.12), wrong: outcome === 'declined' || rand.chance(0.04),
        text: describe(words, category, truth, place, details)});
    }
  }
  // Unclaimed items: turned in, never reported here (inventory noise, visible to Infra only). Their pace follows the
  // same real monthly passenger counts.
  const unclaimed = [];
  for (let time = FROM + 2 * DAY; time < THROUGH - 3 * DAY;) {
    const key = localDay(time).slice(0, 7);
    const factor = passengersFor(key) / MEAN_PASSENGERS;
    const category = rand.weighted([['headphones', 3], ['backpack', 2], ['umbrella', 3]]);
    unclaimed.push({category, desk_id: rand.chance(0.3) ? 'airline' : 'terminal', found: deskHours(time + rand.int(0, 23) * HOUR, 'terminal')});
    time += Math.round(rand.int(4, 11) / factor * DAY);
  }
  const all = [...mayaCases.map(row => ({...row, bound: true, flightBasis: 'same date'})), ...cases];
  const timeline = [...all.map(row => ({kind: 'case', time: row.filed, row})), ...unclaimed.map(row => ({kind: 'item', time: row.found, row}))]
    .sort((first, second) => first.time - second.time);
  const reportIds = {};
  for (const entry of timeline) {
    if (entry.kind === 'item') {
      newItem(entry.row.category, entry.row.desk_id, entry.row.found, entry.row.desk_id === 'airline' ? 'On Board the Aircraft' : rand.weighted(TERMINAL_PLACES));
    } else {
      let id;
      try {
        id = runCase(entry.row);
      } catch (error) {
        if (!(error instanceof AfterHistory) || entry.row.bound) throw error;
      }
      if (entry.row.bound) reportIds[entry.row.category] = id;
      if (id) provenance.push({report_id: id, product: entry.row.truth.product, flight: entry.row.flightRow?.id || null, flight_basis: entry.row.flightBasis || null});
    }
  }
  data.account_id = 'gate-maya';
  data.competing_account_ids = accounts.map(row => row.id).filter(id => id !== 'gate-maya');
  plugin.validateSeed(ctx(Date.parse(HISTORY_NOW), 'infra'), data);

  const history = structuredClone(dataset);
  history.dataset_id = 'gatereturn-history-v3';
  history.description = 'GateReturn evaluation history 2025-01-01 through 2026-12-31: real SEA flights, desk page editions, product listings and monthly traffic, plus synthetic traveler and desk case records that use them.';
  history.record_source_ids = ['gatereturn-history-synthetic', ...REAL_SOURCES.map(row => row.source_id)];
  history.sources = [historySource(), ...REAL_SOURCES, ...referenceSources()];
  history.transformations = ['Copied the real partition (fixtures/reference/flights.json, desk-pages.json, products.json, traffic.json) into the seed tables flights, desk_editions, products and traffic_months unchanged.',
    'Generated every case by calling GateReturn operations and events in time order, using the real partition for flights, items, monthly volume and desk closed days, then exported the consistent state.',
    'public-sources.json supplies the loss-place and category taxonomy and policy facts; it contributes no records.'];
  history.expected_counts = {records: plugin.records(data).length, assets: 0};
  const bundle = {dataset: history, catalog, blobs: {}};
  return {data, binding, virtual_now: HISTORY_NOW, bundle, request_id: 'load-gatereturn-history-v3', bound_reports: reportIds, provenance, monthly};
}

const liveCaptures = flightsRef.captures.filter(row => !row.archive_url).length;
const REAL_SOURCES = [
  {source_id: 'public-sea-flight-status', kind: 'collected',
    description: 'Port of Seattle SEA flight-status search results: ' + (flightsRef.captures.length - liveCaptures) + ' copies archived by the Internet Archive and ' + liveCaptures +
      ' pages of the live page read on 2026-12-12 for 2026-12, which no archive holds (every URL and sha256 in fixtures/reference/flights.json): airline, flight number, other airport, date, scheduled time, gate and baggage claim. Records: flights with source_capture.',
    uri: 'https://www.portseattle.org/sea/flight-status', license: 'Public web page; factual schedule data', usage: 'permitted',
    collection: {method: 'GET of Internet Archive captures and of the live page (fixtures/reference/collect.cjs)', collected_at: flightsRef.collected_at}, generation: null},
  {source_id: 'public-bts-ontime-sea', kind: 'collected',
    description: 'U.S. DOT BTS Marketing Carrier On-Time Performance, the monthly files for ' + flightsRef.datasets[0].month + ' to ' + flightsRef.datasets.at(-1).month +
      ' (every file URL and sha256 in fixtures/reference/flights.json): SEA flights that operated, with airline, flight number, other airport, date and scheduled time; two arrivals and two departures a day at evenly spaced positions of the day\'s schedule. Records: flights with source_dataset.',
    uri: 'https://www.transtats.bts.gov/DL_SelectFields.aspx?gnoyr_VQ=FGK&QO_fu146_anzr=b0-gvzr', license: 'Public domain (U.S. Government work)', usage: 'permitted',
    collection: {method: 'GET of the monthly files at https://transtats.bts.gov/PREZIP/ (fixtures/reference/collect.cjs)', collected_at: flightsRef.bts_collected_at}, generation: null},
  {source_id: 'public-sea-lost-and-found-editions', kind: 'collected',
    description: 'Every distinct 2025-2026 copy of the SEA Airport Lost and Found page in the Internet Archive (' + deskRef.editions.length + ' editions; URL, capture and sha256 in fixtures/reference/desk-pages.json): office, hours, closed holidays, phone, minimum hold, drop boxes. Records: desk_editions.',
    uri: 'https://www.portseattle.org/services-amenities/lost-and-found', license: 'Public web page; facts only, no text or images reused', usage: 'permitted',
    collection: {method: 'GET of Internet Archive captures (fixtures/reference/collect.cjs)', collected_at: deskRef.collected_at}, generation: null},
  {source_id: 'public-maker-product-pages', kind: 'collected',
    description: 'Makers\' own product pages for ' + productsRef.products.length + ' models of headphones, umbrellas and backpacks, one Internet Archive copy each (URL, capture and sha256 in fixtures/reference/products.json); colours kept only when named on the page. Records: products.',
    uri: 'https://web.archive.org/', license: 'Public web pages; make, model and colour names only', usage: 'permitted',
    collection: {method: 'GET of Internet Archive captures (fixtures/reference/collect.cjs)', collected_at: productsRef.collected_at}, generation: null},
  {source_id: 'public-bts-t100-sea', kind: 'collected',
    description: 'U.S. DOT BTS T-100 segment summary by origin airport, SEA, monthly departures and passengers (sha256 of the API response in fixtures/reference/traffic.json). Records: traffic_months.',
    uri: 'https://data.bts.gov/d/r495-tyji', license: 'Public domain (U.S. Government work)', usage: 'permitted',
    collection: {method: 'GET of the Socrata API', collected_at: trafficRef.fetched_at}, generation: null}
];

function historySource() {
  return {source_id: 'gatereturn-history-synthetic', kind: 'synthetic',
    description: 'The travelers\' own records (accounts, reports, proofs, returns, notices, receipts) and the desk\'s found-item records. No public source publishes individual lost-property cases; they are private. Generated through the App operations from the real partition (flights, products, monthly passengers, desk closed days).',
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: {method: 'seeded stochastic simulation through the App operations', tool: 'fixtures/build-history.cjs', tool_version: GENERATOR_VERSION, seed: SEED,
      parameters: {from: '2025-01-01', through: '2026-12-31', reports_per_month_at_mean_traffic: REPORTS_PER_MONTH, onboard_share: 0.27,
        real_inputs: ['fixtures/reference/flights.json', 'fixtures/reference/desk-pages.json', 'fixtures/reference/products.json', 'fixtures/reference/traffic.json',
          'fixtures/reference/public-sources.json']}}};
}

function referenceSources() {
  return reference.sources.map(row => ({source_id: row.source_id, kind: 'collected',
    description: row.title + ' (' + row.publisher + '): ' + row.used_for.join('; ') + '. Text sha256 ' + row.text_sha256 + '.',
    uri: row.url, license: 'Public web page; facts and taxonomy only, no text or images reused', usage: 'permitted',
    collection: {method: row.method, collected_at: row.collected_at}, generation: null}));
}

// History plus the scenario inventory and clock: the six scenarios replay on two years of history.
function buildMerged(history = buildHistory()) {
  const data = structuredClone(history.data);
  const scenario = structuredClone(scenarioSeed);
  const maya = data.accounts.find(row => row.id === 'gate-maya');
  maya.addresses = scenario.accounts.find(row => row.id === 'gate-maya').addresses;
  data.intake_evidence.push(...scenario.intake_evidence);
  data.items.push(...scenario.items);
  const bundle = structuredClone(history.bundle);
  bundle.dataset.dataset_id = 'gatereturn-history-v3-with-scenarios';
  bundle.dataset.record_source_ids.push('authored');
  bundle.dataset.sources.push(structuredClone(dataset.sources.find(row => row.source_id === 'authored')));
  bundle.dataset.expected_counts.records = plugin.records(data).length;
  const binding = history.binding;
  plugin.validateSeed({app_id: 'gatereturn', binding, role: 'infra', virtual_now: SCENARIO_NOW}, data);
  return {data, binding, virtual_now: SCENARIO_NOW, bundle, request_id: 'load-gatereturn-history-v3-scenarios'};
}

// The default seed: the scenario inventory plus the bound traveler's own reports from the history (and the items,
// evidence, flights and records those reports reference), the desk page editions and the product list, so a fresh
// run shows her past reports with their real flights and the desk as published.
function buildBaseline(history = buildHistory()) {
  const source = history.data;
  const seed = structuredClone(scenarioSeed);
  const mine = row => row.account_id === 'gate-maya';
  const reports = source.reports.filter(mine);
  const ids = new Set(reports.map(row => row.id));
  const itemIds = new Set(reports.flatMap(row => [row.verified_item_id, ...row.replies.flatMap(reply => reply.item_ids || [])]).filter(Boolean));
  const items = source.items.filter(row => itemIds.has(row.id)).map(row => {
    // Lookalikes stay as unreserved desk items; drop reservations made by reports outside this seed.
    const copy = structuredClone(row);
    if (copy.reserved_report_id && !ids.has(copy.reserved_report_id)) delete copy.reserved_report_id;
    return copy;
  });
  const evidence = new Set(items.map(row => row.intake_evidence_id));
  seed.intake_evidence = [...source.intake_evidence.filter(row => evidence.has(row.id)), ...seed.intake_evidence];
  seed.items = [...items, ...seed.items];
  for (const key of ['reports', 'claims', 'arrangements', 'shipments', 'notices', 'receipts']) {
    seed[key] = structuredClone(source[key].filter(row => key === 'reports' ? ids.has(row.id) : ids.has(row.report_id)));
  }
  const flightIds = new Set(history.provenance.filter(row => ids.has(row.report_id) && row.flight).map(row => row.flight));
  seed.flights = structuredClone(source.flights.filter(row => flightIds.has(row.id)));
  seed.desk_editions = structuredClone(source.desk_editions);
  seed.products = structuredClone(source.products);
  const binding = require('./binding.json');
  plugin.validateSeed({app_id: 'gatereturn', binding, role: 'infra', virtual_now: SCENARIO_NOW}, seed);
  return seed;
}

// Date report for docs/submission-evidence.md §3: every dated occurrence in the delivered records, counted in one
// IANA zone. The desks keep fixed UTC-08:00 all year; IANA names that offset Etc/GMT+8 (the sign is inverted by
// convention). Estimates and deadlines (shipment arrival_at, item hold_until) and the traveler's stated loss window
// are not occurrences and are not counted; intake evidence and account profiles carry no date of their own.
const DATE_FIELDS = {
  items: row => [['found_at', row.found_at]],
  reports: row => [...row.revisions.map(rev => ['revisions[].at', rev.at]), ...(row.replies || []).map(reply => ['replies[].at', reply.at])],
  claims: row => [['at', row.at], ['decided_at', row.decided_at]],
  arrangements: row => [['at', row.at]],
  shipments: row => [['dispatched_at', row.dispatched_at], ['delivered_at', row.delivered_at]],
  notices: row => [['at', row.at]],
  receipts: row => [['at', row.at]],
  flights: row => [['date', row.date + 'T12:00:00-08:00']],
  desk_editions: row => [['effective_from', row.effective_from + 'T12:00:00-08:00']],
  products: row => [['capture', row.capture.replace(/^(\d{4})(\d{2})(\d{2}).*/, '$1-$2-$3') + 'T12:00:00-08:00']],
  traffic_months: row => [['month', row.month + '-15T12:00:00-08:00']]
};
const WINDOW = {from: '2025-01-01', through: '2026-12-31'};
function dateReport(data) {
  const dayOf = value => localDay(Date.parse(value));
  const dates = new Set();
  const months = {};
  const byType = {};
  let occurrences = 0;
  const outside = {};
  let invalid = 0;
  for (const [type, fields] of Object.entries(DATE_FIELDS)) {
    const typeDates = new Set();
    for (const row of data[type] || []) {
      for (const [, value] of fields(row)) {
        if (value === undefined || value === null) continue;
        if (!Number.isFinite(Date.parse(value))) { invalid++; continue; }
        const day = dayOf(value);
        if (day < WINDOW.from || day > WINDOW.through) { outside[type] = (outside[type] || 0) + 1; continue; }
        occurrences++;
        typeDates.add(day);
        if (!dates.has(day)) { dates.add(day); months[day.slice(0, 7)] = (months[day.slice(0, 7)] || 0) + 1; }
      }
    }
    byType[type] = {fields: [...new Set(fields((data[type] || [])[0] || {revisions: [], replies: [], date: '2025-01-01', effective_from: '2025-01-01', capture: '20250101000000', month: '2025-01'}).map(([name]) => name))], distinct_dates: typeDates.size};
  }
  const sorted = [...dates].sort();
  return {dates, report: {timezone: 'Etc/GMT+8', window: WINDOW, occurrences, distinct_dates: dates.size, earliest: sorted[0], latest: sorted.at(-1),
    distinct_dates_by_month: months, by_type: byType, outside_window: outside, invalid_dates: invalid,
    undated: {intake_evidence: data.intake_evidence.length, account_profiles: data.accounts.length}}};
}

// Real share by record kind and by month. Real: copied from a public source unchanged. Synthetic: generated. For the
// synthetic kinds the report also counts how many records carry real values (a listed flight, a real product).
const KIND_OF = {flights: 'real', desk_editions: 'real', products: 'real', traffic_months: 'real',
  items: 'synthetic', reports: 'synthetic', claims: 'synthetic', arrangements: 'synthetic', shipments: 'synthetic', notices: 'synthetic', receipts: 'synthetic'};
const REASON = {
  items: 'A desk\'s individual found-item records are not published (they describe other people\'s property); make, model and colour come from real product pages and monthly volume from real SEA passenger counts.',
  reports: 'The traveler\'s own reports: private by nature. Each names a real make, model and colour, and a real SEA flight where one applies.',
  claims: 'The traveler\'s own proof of ownership: private.', arrangements: 'The traveler\'s own return choices: private.',
  shipments: 'The traveler\'s own shipments: private.', notices: 'Messages to the traveler: private.', receipts: 'The traveler\'s own receipts: private.'
};
function monthOf(type, row) {
  const [[, value]] = DATE_FIELDS[type](row);
  return localDay(Date.parse(value)).slice(0, 7);
}
function realShare(data, provenance = []) {
  const byKind = {};
  const byMonth = {};
  for (const [type, kind] of Object.entries(KIND_OF)) {
    const rows = data[type] || [];
    const entry = byKind[type] = {kind, records: rows.length, real: kind === 'real' ? rows.length : 0, ...(REASON[type] ? {why_synthetic: REASON[type]} : {})};
    for (const row of rows) {
      const month = monthOf(type, row);
      byMonth[month] ||= {real: 0, synthetic: 0};
      byMonth[month][kind] += 1;
    }
    if (type === 'reports') {
      const exact = provenance.filter(row => row.flight_basis === 'same date').length;
      entry.with_real_flight_same_date = exact;
      entry.with_real_flight_other_date = provenance.filter(row => row.flight_basis && row.flight_basis !== 'same date').length;
      entry.with_real_product = provenance.filter(row => row.product).length;
    }
  }
  const total = Object.values(byKind).reduce((sum, row) => sum + row.records, 0);
  const real = Object.values(byKind).reduce((sum, row) => sum + row.real, 0);
  for (const row of Object.values(byMonth)) row.real_share = Number((row.real / Math.max(1, row.real + row.synthetic)).toFixed(3));
  return {records: total, real, real_share: Number((real / Math.max(1, total)).toFixed(3)), by_kind: byKind,
    by_month: Object.fromEntries(Object.entries(byMonth).sort())};
}

function coverage(data, bundle, extra = {}) {
  const months = {};
  const dates = new Set();
  const outcomes = {};
  for (const report of data.reports) {
    const filed = report.revisions[0].at;
    const month = localDay(Date.parse(filed)).slice(0, 7);
    months[month] = (months[month] || 0) + 1;
    dates.add(localDay(Date.parse(filed)));
    const outcome = report.resolution || (report.status === 'verified' ? 'verified_not_returned' : report.status === 'withdrawn' ? 'withdrawn' :
      report.replies.at(-1)?.outcome === 'no_match' ? 'no_match_open' : report.status);
    outcomes[outcome] = (outcomes[outcome] || 0) + 1;
  }
  const itemMonths = {};
  for (const item of data.items) {
    const month = localDay(Date.parse(item.found_at)).slice(0, 7);
    itemMonths[month] = (itemMonths[month] || 0) + 1;
  }
  const sorted = data.reports.map(row => row.revisions[0].at).sort();
  const {report: dated} = dateReport(data);
  const flightMonths = rows => {
    const months = {};
    for (const row of rows) months[row.date.slice(0, 7)] = (months[row.date.slice(0, 7)] || 0) + 1;
    return Object.fromEntries(Object.entries(months).sort());
  };
  const listed = (data.flights || []).filter(row => row.source_capture);
  const operated = (data.flights || []).filter(row => row.source_dataset);
  return {
    window: {from: '2025-01-01', through: '2026-12-31', timezone: 'UTC-08:00 (desk time; IANA Etc/GMT+8)'},
    real_share: realShare(data, extra.provenance),
    date_report: dated,
    first_report: sorted[0], last_report: sorted.at(-1), months_with_reports: Object.keys(months).length,
    reports: data.reports.length, distinct_report_dates: dates.size, items: data.items.length,
    travelers_with_reports: new Set(data.reports.map(row => row.account_id)).size,
    bound_traveler_reports: data.reports.filter(row => row.account_id === data.account_id).length,
    records: plugin.records(data).length,
    by_source: {
      'gatereturn-history-synthetic': {kind: 'synthetic', report_months: months, item_months: itemMonths},
      'public-sea-flight-status': {kind: 'collected', flights: listed.length, flight_dates: new Set(listed.map(row => row.date)).size, months: flightMonths(listed)},
      'public-bts-ontime-sea': {kind: 'collected', flights: operated.length, flight_dates: new Set(operated.map(row => row.date)).size, months: flightMonths(operated)},
      'public-sea-lost-and-found-editions': {kind: 'collected', editions: (data.desk_editions || []).map(row => row.effective_from)},
      'public-maker-product-pages': {kind: 'collected', products: (data.products || []).length},
      'public-bts-t100-sea': {kind: 'collected', months: (data.traffic_months || []).map(row => row.month)},
      'public reference (taxonomy and facts)': {kind: 'collected', sources: reference.sources.length,
        taxonomy_values: reference.taxonomy.item_categories.values.length + reference.taxonomy.loss_places.values.length, facts: reference.facts.length}
    },
    monthly_volume: extra.monthly,
    outcomes,
    exclusions: ['previews (runtime artifacts, cleared after each generated action)', 'derived notices (computed at read time, never stored)'],
    ...(bundle ? {expected_records: bundle.dataset.expected_counts.records} : {})
  };
}

// contribution/dataset.json describes the default seed: the authored inventory, the bound traveler's records from the
// history and the real rows it carries (her flights, every desk page edition, the product list).
function defaultDataset(seed) {
  const next = structuredClone(dataset);
  next.version = GENERATOR_VERSION;
  next.description = 'Default GateReturn seed: the authored scenario inventory, the bound traveler\'s three past reports from the generated 2025-2026 evaluation history with the real SEA flights they name, every edition of the SEA Airport Lost and Found page and the real product list. The full history (fixtures/build-history.cjs) is the delivered evaluation dataset; its sha256 and counts are in evidence/README.md.';
  // The default seed carries no traffic months and only the bound traveler's flights (Port of Seattle listings).
  const real = REAL_SOURCES.filter(row => !['public-bts-t100-sea', 'public-bts-ontime-sea'].includes(row.source_id));
  next.record_source_ids = ['authored', 'gatereturn-history-synthetic', ...real.map(row => row.source_id)];
  const synthetic = {...historySource(), description: 'The bound traveler\'s past reports, found items, decisions, returns and notices, generated by fixtures/build-history.cjs (subset of the evaluation history). Her own records: private by nature, so synthetic.'};
  synthetic.generation = {...synthetic.generation, parameters: {subset: 'account gate-maya', output: 'fixtures/minimal.json'}};
  next.sources = [dataset.sources.find(row => row.source_id === 'authored'), synthetic, ...real, ...referenceSources()];
  next.transformations = ['Aligned synthetic account bindings, business record IDs and scenario timestamps.',
    'Copied the bound traveler\'s reports and every record they reference from the generated history (fixtures/build-history.cjs --baseline), with the flights rows they name.',
    'Copied every desk page edition (fixtures/reference/desk-pages.json) and the product list (fixtures/reference/products.json) unchanged.',
    'public-sources.json supplies the loss-place and category taxonomy and policy facts; it contributes no records.'];
  next.expected_counts = {records: plugin.records(seed).length, assets: 0};
  return next;
}
const datasetFile = path.join(__dirname, '..', 'contribution', 'dataset.json');

// The history file is written as one line of JSON plus a newline; the published digest is the sha256 of exactly
// those bytes, so `sha256sum OUT.json` reproduces it.
const serialize = value => JSON.stringify(value) + '\n';
const digest = value => crypto.createHash('sha256').update(serialize(value)).digest('hex');
const baselineFile = path.join(__dirname, 'minimal.json');
const stringify = value => JSON.stringify(value, null, 2) + '\n';

if (require.main === module) {
  const [flag, output] = process.argv[2]?.startsWith('--') ? process.argv.slice(2) : [null, process.argv[2]];
  if (flag === '--baseline' || flag === '--check') {
    const seed = buildBaseline();
    const text = stringify(seed);
    const datasetText = stringify(defaultDataset(seed));
    if (flag === '--baseline') {
      fs.writeFileSync(baselineFile, text);
      fs.writeFileSync(datasetFile, datasetText);
      console.log('wrote', baselineFile, 'and', datasetFile);
    } else if (fs.readFileSync(baselineFile, 'utf8') !== text || fs.readFileSync(datasetFile, 'utf8') !== datasetText) {
      console.error('fixtures/minimal.json or contribution/dataset.json differs from the generator output; run --baseline');
      process.exitCode = 1;
    } else console.log('fixtures/minimal.json and contribution/dataset.json match the generator');
  } else {
    if (!output) throw new Error('Usage: node fixtures/build-history.cjs [--merged] PATH | --baseline | --check');
    const history = buildHistory();
    const load = flag === '--merged' ? buildMerged(history) : history;
    const {bound_reports, provenance, monthly, ...args} = load;
    // Leave room for the tool name, the version and the request envelope around the arguments.
    const bytes = Buffer.byteLength(serialize(args));
    if (bytes > REQUEST_LIMIT - 4096) throw new Error('The history (' + bytes + ' bytes) does not fit one env.load_seed request of ' + REQUEST_LIMIT + ' bytes; lower REPORTS_PER_MONTH.');
    fs.mkdirSync(path.dirname(path.resolve(output)), {recursive: true});
    fs.writeFileSync(output, serialize(args));
    console.log(JSON.stringify({sha256: digest(args), ...coverage(args.data, args.bundle, {provenance: history.provenance, monthly: history.monthly})}, null, 2));
  }
}

module.exports = {buildHistory, buildMerged, buildBaseline, coverage, realShare, digest, describe, EXTRAS, CORRECTIONS, SPOKEN, REQUEST_LIMIT, HISTORY_NOW, SCENARIO_NOW};
