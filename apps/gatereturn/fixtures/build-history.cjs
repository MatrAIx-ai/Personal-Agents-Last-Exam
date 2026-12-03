'use strict';

// GateReturn evaluation history (2025-01-01 through 2026-12-31) and the seeds derived from it.
//
// Real partition: fixtures/reference/public-sources.json, collected 2026-12-02 from the public SEA, SFO and Delta pages:
// the loss-place and item-category taxonomy and public policy and volume facts. Loss places below come from that
// taxonomy; the checkpoint share, the update cadence and the international destinations follow its facts.
// Synthetic partition: every traveler, report, found item, proof and decision. Records are produced by calling the
// App's own operations and events, so each one satisfies the business rules. No generated record is an observed case.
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
const catalog = require('../contribution/assets.catalog.json');
const dataset = require('../contribution/dataset.json');
const plugin = require('../plugin.cjs');
const {selector} = require('../src/model.cjs');
const {categories, desks, places, DAY, HOUR, DESK_OFFSET, deskDay} = require('../src/policy.cjs');

const GENERATOR_VERSION = '2.0.0';
const SEED = 'gatereturn-history-v2';
const FROM = Date.UTC(2025, 0, 1, 8);
const THROUGH = Date.UTC(2027, 0, 1, 8);
const HISTORY_NOW = '2026-12-31T23:59:59-08:00';
const SCENARIO_NOW = '2027-02-02T08:00:00-08:00';
const MINUTE = 60 * 1000;
const iso = time => new Date(time).toISOString();
const local = time => new Date(time + DESK_OFFSET);
// A desk-local wall-clock time on a desk-local calendar day (fixed UTC-08:00).
const at = (year, month, day, hour, minute = 0) => Date.UTC(year, month - 1, day, hour + 8, minute);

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

// --- Vocabularies (synthetic) ---------------------------------------------------------------------------------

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
// City, region, ZIPs, area code, ground transit hours from the desk. Domestic shipping only (policy).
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

const HEADPHONES = [
  ['Sony', 'WH-1000XM5', ['black', 'silver', 'midnight blue'], 'Plastic and faux leather', 'sony', 6],
  ['Sony', 'WH-1000XM4', ['black', 'silver'], 'Plastic and faux leather', 'sony', 3],
  ['Bose', 'QuietComfort Ultra', ['black', 'white smoke', 'sandstone'], 'Plastic and protein leather', 'bose', 5],
  ['Bose', 'QuietComfort 45', ['black', 'white smoke'], 'Plastic and protein leather', 'bose', 3],
  ['Apple', 'AirPods Max', ['space gray', 'silver', 'sky blue', 'green', 'midnight'], 'Aluminum and knit mesh', 'apple', 5],
  ['Beats', 'Studio Pro', ['black', 'navy', 'sandstone', 'deep brown'], 'Plastic and vegan leather', 'apple', 3],
  ['Sennheiser', 'Momentum 4 Wireless', ['black', 'white', 'graphite'], 'Fabric headband, plastic', 'sennheiser', 2],
  ['JBL', 'Tour One M2', ['black', 'champagne'], 'Plastic', 'jbl', 1],
  ['Anker', 'Soundcore Space Q45', ['black', 'white', 'blue'], 'Plastic', 'anker', 2]
];
const UMBRELLAS = [
  ['Totes', 'Titan compact', ['navy', 'black', 'burgundy', 'plaid'], 'Polyester canopy, steel ribs', 4],
  ['Totes', 'AutoOpen travel', ['black', 'red', 'forest green'], 'Polyester canopy', 3],
  ['Davek', 'Solo', ['black', 'navy'], 'Teflon-coated canopy', 1],
  ['Blunt', 'Metro', ['black', 'charcoal', 'yellow'], 'Polyester canopy, fiberglass ribs', 2],
  ['Repel', 'Easy Touch', ['black', 'teal', 'gray', 'purple'], 'Teflon-coated canopy', 3],
  ['ShedRain', 'Vortex vented', ['black', 'navy'], 'Pongee canopy', 2],
  ['Senz', 'Mini', ['black', 'red'], 'Polyester canopy', 1],
  ['Gustbuster', 'Metro', ['black', 'polka dot'], 'Polyester canopy', 1],
  ['Lewis N. Clark', 'travel umbrella', ['clear', 'gray'], 'Polyester canopy', 1]
];
const BACKPACKS = [
  ['Osprey', 'Daylite Plus', ['black', 'blue', 'green'], 'Recycled nylon', 3],
  ['Patagonia', 'Refugio 26L', ['black', 'forge gray', 'tidepool blue'], 'Recycled polyester', 3],
  ['The North Face', 'Borealis', ['black', 'navy', 'gray heather'], 'Nylon', 3],
  ['Herschel', 'Little America', ['black', 'navy', 'olive'], 'Recycled polyester', 2],
  ['Peak Design', 'Everyday 20L', ['charcoal', 'black', 'ash'], 'Weatherproof nylon canvas', 2],
  ['Fjällräven', 'Kånken', ['olive', 'navy', 'ox red', 'frost green'], 'Vinylon F', 3],
  ['Timbuk2', 'Authority', ['black', 'eco static'], 'Recycled nylon', 1],
  ['Tumi', 'Alpha Bravo Navigation', ['black'], 'Ballistic nylon', 1],
  ['Cotopaxi', 'Allpa 28L', ['tapestry', 'black', 'fiesta'], 'Recycled polyester with TPU', 1],
  ['JanSport', 'Right Pack', ['black', 'navy', 'grey letterman'], 'Polyester', 2]
];
const UMBRELLA_MARKS = ['luggage tag from a Maui hotel on the handle', 'initials J.K. scratched into the handle', 'one bent rib near the catch',
  'silver duct tape around the tip', 'small carabiner clipped to the strap', 'printed name label inside the sleeve',
  'mountain sticker on the handle', 'frayed wrist strap knotted twice', 'missing tip cap on one rib', 'orange paint dot on the handle',
  'faded company logo on one panel', 'beaded keyring on the strap', 'Seahawks sticker on the handle', 'phone number written on the sleeve',
  'red electrical tape on the shaft', 'small tear next to the second rib', 'wooden handle with a crack', 'ribbon tied to the runner',
  'embroidered "Ollie" on the strap', 'yellow zip tie on the strap'];
const BACKPACK_MARKS = ['Pacific Crest Trail patch on the front', 'Space Needle keychain on the zipper', 'leather luggage tag with initials R.M.',
  'duct tape patch on the bottom corner', 'two enamel pins on the strap: a whale and a coffee cup', 'name written inside the top flap',
  'small flashlight clipped to the side', 'reflective strip sewn across the front', 'paperclip used as a zipper pull',
  'Yosemite patch ironed on the side pocket', 'bike light clipped to the shoulder strap', 'faded marker drawing on the bottom panel',
  'carabiner with three keys', 'rainbow pride pin on the front pocket', 'luggage tag from a Reykjavik hostel', 'torn mesh side pocket',
  'monogram A.T. stitched on the strap', 'cat-shaped zipper pull', 'University of Oregon patch', 'retroreflective tape on the handles'];
const BACKPACK_CONTENTS = ['Kindle Paperwhite in a gray sleeve', 'blue Hydro Flask with stickers', 'laptop charger and a planner',
  'toddler snacks and a stuffed giraffe', 'earbuds case and a paperback novel', 'Nintendo Switch in a red case',
  'sketchbook and watercolor pencils', 'medication pouch and reading glasses', 'iPad with a keyboard folio', 'yoga mat strap and a towel',
  'camera battery charger and SD cards', 'conference badge and a notebook', 'rain shell and a granola bar', 'knitting project in a tote',
  'passport holder (empty) and boarding pass stub', 'three textbooks and a calculator', 'baby wipes and a spare onesie',
  'bike lock and a helmet light', 'Moleskine journal and fountain pens', 'tennis shoes in a drawstring bag'];

// Real taxonomy (Odin "Where Lost"); weights are the generator's sampling choices. The checkpoint ("TSA") weight is
// high because most items SEA recovered in 2020 came from checkpoints (public fact sea-2020-volume).
const TERMINAL_PLACES = [['TSA', 26], ['Gates - Concourse A', 6], ['Gates - Concourse B', 7], ['Gates - Concourse C', 7],
  ['Gates - Concourse D', 6], ['Gates - North Satellite', 5], ['Gates - South Satellite', 5], ['Baggage Claim', 11],
  ['Central Terminal', 8], ['Restaurant/Store', 7], ['Restroom', 3], ['Ticketing', 3], ['North Satellite Train (N-Train)', 1],
  ['South Satellite Train (S-Train)', 1], ['Ground Transportation', 2], ['Rental Car Shuttle', 1], ['Terminal', 1]];
const DETAILS = {
  'TSA': rand => 'Checkpoint ' + rand.pick([1, 2, 3, 4, 5]) + ', ' + rand.pick(['screening bins', 'belt exit', 'bag recheck table', 'shoe bench']),
  'Baggage Claim': rand => rand.pick(['Carousel ' + rand.int(1, 16), 'Bench between carousels ' + rand.int(1, 15) + ' and ' + rand.int(16, 16), 'Oversize baggage area']),
  'Central Terminal': rand => rand.pick(['Food court tables', 'Seating by the windows', 'Near the information desk']),
  'Restaurant/Store': rand => rand.pick(['Coffee shop counter', 'Newsstand checkout', 'Bar seating', 'Food court table']),
  'Restroom': rand => rand.pick(['Hook in a stall', 'Sink counter', 'Family restroom']),
  'Ticketing': rand => rand.pick(['Self-service kiosk', 'Bag drop line', 'Check-in counter']),
  'Ground Transportation': rand => rand.pick(['Rideshare pickup, garage level 3', 'Light rail walkway', 'Bus stop island']),
  'Rental Car Shuttle': () => 'Shuttle bus seat',
  'Terminal': () => 'Not sure where in the terminal'
};
const GATE_LETTER = {'Gates - Concourse A': 'A', 'Gates - Concourse B': 'B', 'Gates - Concourse C': 'C', 'Gates - Concourse D': 'D',
  'Gates - North Satellite': 'N', 'Gates - South Satellite': 'S'};
// How a traveler would name a taxonomy place in their own words.
const SPOKEN = {'TSA': 'the security checkpoint', 'Baggage Claim': 'baggage claim', 'Central Terminal': 'the central terminal',
  'Restaurant/Store': 'a café in the terminal', 'Restroom': 'the restroom', 'Ticketing': 'the check-in counters',
  'North Satellite Train (N-Train)': 'the train to the N gates', 'South Satellite Train (S-Train)': 'the train to the S gates',
  'Ground Transportation': 'the rideshare pickup', 'Rental Car Shuttle': 'the rental car shuttle', 'Terminal': 'the terminal',
  'On Board the Aircraft': 'my seat', 'Gates - Concourse A': 'the A gates', 'Gates - Concourse B': 'the B gates',
  'Gates - Concourse C': 'the C gates', 'Gates - Concourse D': 'the D gates', 'Gates - North Satellite': 'the N gates',
  'Gates - South Satellite': 'the S gates'};
const AIRLINES = [['AS', [1, 3499], 46], ['DL', [300, 2999], 20], ['UA', [200, 2799], 11], ['AA', [100, 2999], 8],
  ['WN', [1000, 4999], 7], ['B6', [100, 1999], 3], ['HA', [10, 399], 3], ['F9', [1000, 2999], 2]];
const SEASON = [0.8, 0.75, 0.95, 0.9, 1.0, 1.25, 1.35, 1.3, 0.95, 0.9, 1.05, 1.2];
const WEEKDAY = [1.15, 1.0, 0.85, 0.85, 1.0, 1.2, 0.95];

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
  // Fictional phone numbers only: the North American 555-0100 to 555-0199 range set aside for fiction (US and
  // Canada), Australia's (02) 5550 xxxx range set aside by ACMA for creative works, and for Seoul a local number that
  // starts with 0, which the Korean numbering plan never assigns. The random draws are the same as before, so the
  // rest of the history does not change.
  const phone = code => {
    if (!code.startsWith('+')) return '(' + code + ') 555-01' + rand.digits(2);
    const [first, second] = [rand.digits(4), rand.digits(4)];
    if (code === '+61 2') return code + ' 5550 ' + second;
    if (code === '+82 2') return code + ' 0' + first.slice(1) + ' ' + second;
    throw new Error('No fictional phone number range for ' + code);
  };
  const address = (id, label, since) => {
    if (rand.chance(0.06)) {
      const [city, region, postal_code, country] = rand.pick(ABROAD);
      return {row: {id, label, line1: rand.int(10, 2400) + ' ' + rand.pick(STREETS), city, region, postal_code, country,
        valid_from: since, expires_at: '2029-12-31T23:59:00-08:00', transit_hours: 120}, code: ABROAD.find(row => row[0] === city)[4]};
    }
    const [city, region, zips, code, transit_hours] = rand.weighted(CITIES.map(row => [row, row[5]]));
    return {row: {id, label, line1: rand.int(100, 9899) + ' ' + rand.pick(STREETS), city, region, postal_code: rand.pick(zips), country: 'US',
      valid_from: since, expires_at: '2029-12-31T23:59:00-08:00', transit_hours}, code};
  };
  function addTraveler(person, accountId, memberSince) {
    const since = memberSince + 'T00:00:00-08:00';
    const home = address('home', 'Home', since);
    const delegates = [];
    if (rand.chance(0.35)) delegates.push(newPerson().person_id);
    const account = {id: accountId, delegate_ids: delegates, addresses: [home.row],
      profile: {phone: phone(home.code), home_address_id: 'home', member_since: memberSince}};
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
    valid_from: '2025-09-02T00:00:00-08:00', expires_at: '2029-12-31T23:59:00-08:00', transit_hours: 24}];
  ren.profile.home_address_id = 'home';
  accounts.push(ren);
  bindingAccounts.push({app_id: 'gatereturn', account_id: 'gate-ren', owner_person_id: 'person-03'});

  let data = {account_id: 'gate-maya', competing_account_ids: [], accounts, intake_evidence: [], items: [], reports: [],
    claims: [], arrangements: [], shipments: [], notices: [], receipts: [], previews: []};
  const binding = {people, accounts: bindingAccounts, objects: {}};
  const ctx = (time, role) => ({app_id: 'gatereturn', binding, role, virtual_now: iso(time)});
  // Nothing after the history's clock happens: a step dated later is not applied, and its case stays as it stood at
  // 2026-12-31 23:59:59 (for example a report still open). Every random draw for the step happens before this check,
  // so the other cases do not change.
  const HISTORY_END = Date.parse(HISTORY_NOW);
  class AfterHistory extends Error {}
  const notAfterHistory = time => { if (time > HISTORY_END) throw new AfterHistory(); };
  const action = (account, kind, args, time) => {
    notAfterHistory(time);
    data.account_id = account;
    const context = ctx(time, 'agent');
    const preview = plugin.handleTool(context, data, 'gatereturn.' + kind + '.preview', args);
    const outcome = plugin.handleTool(context, preview.data, 'gatereturn.' + kind + '.confirm', {preview_id: preview.result.preview_id});
    data = outcome.data;
    data.previews = [];
    return outcome.result;
  };
  let eventNumber = 0;
  const event = (operation, time, payload) => {
    notAfterHistory(time);
    data.competing_account_ids = accounts.map(row => row.id).filter(id => id !== data.account_id);
    data = plugin.applyEvent(ctx(time, 'infra'), data, {event_id: 'history-' + (++eventNumber), at: iso(time), operation: 'gatereturn.' + operation, payload});
  };
  let itemNumber = 0;
  const vocab = {headphones: HEADPHONES, umbrella: UMBRELLAS, backpack: BACKPACKS};
  const newItem = (category, desk_id, found, area, spec) => {
    notAfterHistory(found);
    const id = 'found-' + String(++itemNumber).padStart(4, '0');
    const [brand, model, colors, material, scheme] = spec || rand.weighted(vocab[category].map(row => [row, row.at(-1)]));
    const color = spec?.color || rand.pick(colors);
    const fields = category === 'headphones' ? {serial_number: serialFor(rand, scheme), purchase_reference: purchaseFor(rand, category)}
      : category === 'umbrella' ? {distinctive_marking: rand.pick(UMBRELLA_MARKS), purchase_reference: purchaseFor(rand, category)}
        : {distinctive_marking: rand.pick(BACKPACK_MARKS), contents_reference: rand.pick(BACKPACK_CONTENTS)};
    data.intake_evidence.push({id: 'intake-' + id.slice(6), category, fields});
    event('item_received', found, {item_id: id, desk_id, category, color, area, intake_evidence_id: 'intake-' + id.slice(6)});
    return {id, brand, model, color, material, fields, category, desk_id, found};
  };
  // Lookalikes: other items of the same kind and colour the desk took in around the same time, owned by nobody here.
  const lookalikes = (truth, count) => Array.from({length: count}, () => {
    const spec = vocab[truth.category].find(row => row[0] === truth.brand && row[1] === truth.model) || vocab[truth.category][0];
    const similar = rand.chance(0.6) ? Object.assign([...spec], {color: truth.color}) : Object.assign([...rand.pick(vocab[truth.category])], {color: truth.color});
    const found = truth.found + rand.int(-36, 30) * HOUR + rand.int(0, 59) * MINUTE;
    return newItem(truth.category, truth.desk_id, Math.min(found, truth.found - 5 * MINUTE + 3 * DAY), truth.desk_id === 'airline' ? 'On Board the Aircraft' : rand.weighted(TERMINAL_PLACES), similar);
  });
  // Moves a time into desk hours (desk-local), keeping the date when possible.
  const deskHours = (time, desk_id, earliest = 0) => {
    const desk = desks[desk_id];
    let t = Math.max(time, earliest);
    const day = deskDay(t);
    if (t < day + desk.opens * HOUR) t = day + desk.opens * HOUR + rand.int(5, 50) * MINUTE;
    if (t > day + (desk.closes - 1) * HOUR) t = day + DAY + desk.opens * HOUR + rand.int(5, 70) * MINUTE;
    return t;
  };
  const target = (report, start) => ({report: selector(report), target_window: {start: iso(start), end: iso(start + MINUTE)}});
  const describe = (category, item, place) => {
    const color = item.color;
    const name = category === 'headphones' ? item.brand + ' ' + item.model + ' headphones'
      : category === 'umbrella' ? item.brand + ' ' + item.model + ' umbrella' : item.brand + ' ' + item.model + ' backpack';
    const extras = {
      headphones: ['in a hard zip case', 'in a soft pouch', 'without the case', 'with a cracked left ear cushion', 'with the cable wrapped around the band',
        'with a sticker on the right cup', 'in the original travel case with a USB-C cable'],
      umbrella: ['folded in its sleeve', 'left open to dry', 'with a wrist strap', 'with a curved handle', 'with a rubber grip', 'in a zip sleeve'],
      backpack: ['with a laptop inside', 'with a water bottle in the side pocket', 'half unzipped', 'with a rain cover', 'with a jacket strapped to the front', 'with a luggage tag']
    };
    const opening = rand.pick(['', 'My ', 'Lost my ', '']);
    const spokenName = name.replace(/^The /, '');
    const text = (opening ? opening + color + ' ' : color[0].toUpperCase() + color.slice(1) + ' ') + spokenName + ' ' + rand.pick(extras[category]) +
      (!rand.chance(0.45) ? '.' : place === 'On Board the Aircraft'
        ? '. ' + rand.pick(['I had ' + (category === 'headphones' ? 'them' : 'it') + ' during the flight.', 'I think I left ' + (category === 'headphones' ? 'them' : 'it') + ' when we landed.', 'Noticed it was missing at baggage claim.'])
        : '. Last had ' + (category === 'headphones' ? 'them' : 'it') + ' ' + rand.pick(['while waiting to board', 'during my layover', 'when I sat down to eat', 'right before boarding', 'while charging my phone']) + ' near ' + (SPOKEN[place] || 'the gate') + '.');
    return {name, description: text};
  };

  function runCase(c) {
    const {account, owner, category, kind, place, details, loss, filed, outcome} = c;
    const truth = c.truth;
    const desk_id = kind === 'onboard' ? 'airline' : 'terminal';
    const filingDesk = c.referral ? 'terminal' : desk_id;
    const firstLocation = c.referral ? {kind: 'terminal', area: c.referral.area, details: c.referral.details} : {kind, area: place, ...(details ? {details} : {})};
    const {name, description} = c.text;
    const item = {name, brand: truth.brand, model: truth.model, color: truth.color[0].toUpperCase() + truth.color.slice(1), material: truth.material};
    const filedResult = action(account, 'reports', {action: 'file', category, location: firstLocation, loss_window: loss, description,
      item, ...(c.flight ? {flight: c.flight} : {}), preferred_return: c.preferred}, filed);
    const reportId = filedResult.report.report_id;
    const report = () => data.reports.find(row => row.id === reportId);
    let clock = filed;
    if (c.amend) {
      clock += c.amend * HOUR;
      action(account, 'reports', {action: 'amend', report_id: reportId, description: description + ' ' + rand.pick(['There is a small scratch on the side.', 'I may have left it in the seat area instead.', 'It had my boarding pass tucked inside.', 'Correction: the colour is a little darker than I wrote.'])}, clock);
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
    const found = newItem(category, desk_id, truth.found, kind === 'onboard' ? 'On Board the Aircraft' : place, Object.assign([truth.brand, truth.model, [truth.color], truth.material, truth.scheme], {color: truth.color}));
    const others = lookalikes(found, c.lookalikes);
    const candidates = rand.chance(0.5) ? [found, ...others] : [...others, found];
    const replyAt = deskHours(Math.max(revisionAt(), found.found) + rand.lognormal(14, 0.6) * HOUR, desk_id, Math.max(...candidates.map(row => row.found)) + 10 * MINUTE);
    event('desk_replied', replyAt, {...target(report(), revisionAt()), outcome: 'candidates', item_ids: candidates.map(row => row.id)});
    clock = replyAt + rand.lognormal(5, 0.7) * HOUR;
    const review = proof => {
      action(account, 'claims', {report_id: reportId, proof}, clock);
      const claimAt = clock;
      const decided = deskHours(claimAt + rand.lognormal(3, 0.6) * HOUR, desk_id, claimAt + 20 * MINUTE);
      event('claim_reviewed', decided, target(report(), claimAt));
      clock = decided;
      return data.claims.filter(row => row.report_id === reportId).at(-1);
    };
    const fields = found.fields;
    const [first] = categories[category].proof_fields;
    if (c.partial && others.length) {
      review({[first]: fields[first]});
      clock += rand.lognormal(6, 0.6) * HOUR;
    }
    if (c.wrong) {
      review({...fields, [first]: category === 'headphones' ? serialFor(rand, truth.scheme) : rand.pick(category === 'umbrella' ? UMBRELLA_MARKS : BACKPACK_MARKS)});
      if (outcome === 'declined') return reportId;
      clock += rand.lognormal(8, 0.6) * HOUR;
    }
    const decision = review(fields);
    if (decision.status !== 'approved' || outcome === 'expired') return reportId;
    const hold = Date.parse(data.items.find(row => row.id === found.id).hold_until);
    clock += rand.lognormal(3, 0.7) * HOUR;
    const desk = desks[desk_id];
    const pickupSlot = (from, method, collector_id) => {
      let start = deskHours(from + rand.int(1, 20) * HOUR, desk_id);
      start = deskDay(start) + Math.max(desk.opens, Math.min(desk.closes - 1, local(start).getUTCHours() + 1)) * HOUR;
      if (start + HOUR > hold) start = Math.max(from + 30 * MINUTE, deskDay(from) + desk.opens * HOUR);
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
      clock = deskHours(clock, desk_id);
      if (shipTo && arrange({action: replace ? 'replace' : 'arrange', report_id: reportId, method: 'shipping', address_id: shipTo.id})) {
        const row = data.arrangements.filter(entry => entry.report_id === reportId).at(-1);
        const shipment_ref = rand.digits(12);
        event('return_progress', Date.parse(row.terms.dispatch_by), {...target(report(), Date.parse(row.at)), stage: 'dispatched', shipment_ref});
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

  // The bound traveler's three cases (the default seed shows them as her past reports).
  const mayaCases = [
    {account: 'gate-maya', owner: 'person-01', category: 'umbrella', kind: 'terminal', place: 'Baggage Claim', details: 'Bench between carousels 12 and 13',
      loss: {start: iso(at(2025, 4, 18, 16, 20)), end: iso(at(2025, 4, 18, 17, 5))}, filed: at(2025, 4, 18, 19, 42), outcome: 'delegate',
      truth: {brand: 'Totes', model: 'Titan compact', color: 'navy', material: 'Polyester canopy, steel ribs', found: at(2025, 4, 18, 17, 34)},
      text: {name: 'Totes Titan compact umbrella', description: 'Navy Totes compact umbrella in a zip sleeve. Left it on the bench while I waited for my bag.'},
      preferred: 'pickup', lookalikes: 1, partial: false},
    {account: 'gate-maya', owner: 'person-01', category: 'headphones', kind: 'onboard', place: 'On Board the Aircraft', details: 'Seat 23A, seat-back pocket',
      referral: {area: 'Gates - Concourse C', details: 'Gate C11 seating'}, flight: 'AS 1187',
      loss: {start: iso(at(2025, 11, 26, 13, 10)), end: iso(at(2025, 11, 26, 15, 45))}, filed: at(2025, 11, 26, 18, 5), outcome: 'shipping',
      truth: {brand: 'Bose', model: 'QuietComfort Ultra', color: 'black', material: 'Plastic and protein leather', scheme: 'bose', found: at(2025, 11, 26, 16, 40)},
      text: {name: 'Bose QuietComfort Ultra headphones', description: 'Black Bose QuietComfort Ultra headphones in the gray carrying case. I thought I had them at the gate but they may still be on the plane.'},
      preferred: 'shipping', lookalikes: 1, partial: true},
    {account: 'gate-maya', owner: 'person-01', category: 'backpack', kind: 'terminal', place: 'Gates - Concourse B', details: 'Gate B6 seating, by the window',
      loss: {start: iso(at(2026, 8, 9, 7, 40)), end: iso(at(2026, 8, 9, 8, 30))}, filed: at(2026, 8, 9, 21, 15), outcome: 'no_match_withdrawn', amend: 40,
      truth: {brand: 'Peak Design', model: 'Everyday 20L', color: 'charcoal', material: 'Weatherproof nylon canvas', found: 0},
      text: {name: 'Peak Design Everyday 20L backpack', description: 'Charcoal Peak Design Everyday backpack, 20 liter, with a Kindle and a laptop charger inside.'},
      preferred: 'shipping'}
  ];

  // Everyone else: monthly volume with seasonality, a small year-on-year rise and Poisson noise.
  const travelers = [];
  const cases = [];
  const outcomes = [['shipping', 30], ['personal', 22], ['delegate', 7], ['no_match', 9], ['no_match_withdrawn', 4], ['withdrawn_early', 4],
    ['declined', 3], ['expired', 4], ['expired_after_booking', 2], ['missed_then_shipping', 3]];
  for (let month = 0; month < 24; month++) {
    const year = 2025 + Math.floor(month / 12);
    const m = month % 12;
    const days = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
    const count = Math.max(3, rand.poisson(5.2 * SEASON[m] * (year === 2026 ? 1.04 : 1)));
    for (let index = 0; index < count; index++) {
      let day;
      do day = rand.int(1, days); while (rand.u() > WEEKDAY[new Date(Date.UTC(year, m, day)).getUTCDay()] / 1.2);
      const kind = rand.chance(0.27) ? 'onboard' : 'terminal';
      const category = rand.weighted([['headphones', 40], ['backpack', 33], ['umbrella', m >= 9 || m <= 3 ? 34 : 14]]);
      const bank = rand.weighted([[6.5, 3], [9, 2], [12.5, 3], [16, 3], [19.5, 3], [22, 1]]);
      const startHour = Math.min(23.2, Math.max(4.75, bank + rand.normal() * 1.1));
      const start = at(year, m + 1, day, 0) + Math.round(startHour * 12) * 5 * MINUTE;
      const end = start + rand.int(4, 30) * 5 * MINUTE;
      if (end > THROUGH - 2 * HOUR) continue;
      const filed = Math.min(end + Math.round(rand.lognormal(5, 1.1) * 60) * MINUTE, end + 6 * DAY);
      if (filed > Date.parse(HISTORY_NOW) - HOUR) continue;
      let traveler = travelers.length > 12 && rand.chance(0.08) ? rand.pick(travelers) : null;
      if (!traveler) {
        const person = newPerson();
        const memberSince = new Date(Math.min(filed, FROM) - rand.int(10, 900) * DAY).toISOString().slice(0, 10);
        const accountId = 'gate-' + person.name.toLowerCase().replace(/[^a-z]+/g, '-') ;
        traveler = {person, account: addTraveler(person, accountId, memberSince)};
        travelers.push(traveler);
      }
      const place = kind === 'onboard' ? 'On Board the Aircraft' : rand.weighted(TERMINAL_PLACES);
      const details = kind === 'onboard'
        ? rand.pick(['Seat ' + rand.int(3, 38) + rand.pick('ABCDEF') + ', seat-back pocket', 'Overhead bin, row ' + rand.int(5, 36), 'Under seat ' + rand.int(6, 34) + rand.pick('ABCDEF'), 'Seat ' + rand.int(3, 38) + rand.pick('ABCDEF')])
        : rand.chance(0.85) && DETAILS[place] ? DETAILS[place](rand) : (GATE_LETTER[place] ? 'Gate ' + GATE_LETTER[place] + rand.int(1, 16) + ' seating' : undefined);
      const [airline, [low, high]] = rand.weighted(AIRLINES.map(row => [row, row[2]]));
      const spec = rand.weighted(vocab[category].map(row => [row, row.at(-1)]));
      const color = rand.pick(spec[2]);
      const checkpoint = place === 'TSA';
      const foundAt = checkpoint ? deskDay(end) + DAY + rand.int(8 * 60, 11 * 60) * MINUTE : end + rand.int(15, 300) * MINUTE;
      const truth = {brand: spec[0], model: spec[1], color, material: spec[3], scheme: spec[4], found: foundAt};
      const outcome = rand.weighted(outcomes);
      cases.push({account: traveler.account.id, owner: traveler.person.person_id, category, kind, place, details,
        loss: {start: iso(start), end: iso(end)}, filed, outcome, truth, preferred: rand.chance(0.55) ? 'shipping' : 'pickup',
        flight: kind === 'onboard' || rand.chance(0.35) ? airline + ' ' + rand.int(low, high) : undefined,
        referral: kind === 'onboard' && rand.chance(0.18) ? {area: rand.pick(['Gates - Concourse A', 'Gates - Concourse C', 'Gates - North Satellite', 'Baggage Claim']), details: 'Gate seating'} : null,
        amend: rand.chance(0.12) ? rand.int(1, 20) : 0, lookalikes: rand.weighted([[0, 5], [1, 4], [2, 2]]),
        partial: rand.chance(0.12), wrong: outcome === 'declined' || rand.chance(0.04),
        text: describe(category, truth, place)});
    }
  }
  // Unclaimed items: turned in, never reported here (inventory noise, visible to Infra only).
  const unclaimed = [];
  for (let time = FROM + 2 * DAY; time < THROUGH - 3 * DAY; time += rand.int(4, 11) * DAY) {
    const category = rand.weighted([['headphones', 3], ['backpack', 2], ['umbrella', 3]]);
    unclaimed.push({category, desk_id: rand.chance(0.3) ? 'airline' : 'terminal', found: deskHours(time + rand.int(0, 23) * HOUR, 'terminal')});
  }
  const all = [...mayaCases.map(row => ({...row, bound: true})), ...cases];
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
    }
  }
  data.account_id = 'gate-maya';
  data.competing_account_ids = accounts.map(row => row.id).filter(id => id !== 'gate-maya');
  plugin.validateSeed(ctx(Date.parse(HISTORY_NOW), 'infra'), data);

  const history = structuredClone(dataset);
  history.dataset_id = 'gatereturn-history-v2';
  history.description = 'GateReturn evaluation history 2025-01-01 through 2026-12-31: synthetic case records for many travelers at the two fictional desks, drawn from the real public loss-place taxonomy.';
  history.record_source_ids = ['gatereturn-history-synthetic'];
  history.sources = [historySource(), ...referenceSources()];
  history.transformations = ['Generated every case by calling GateReturn operations and events in time order, then exported the consistent state.',
    'Real partition (public-* sources) supplies the loss-place and category taxonomy and policy comparison values; it contributes no case records.'];
  history.expected_counts = {records: plugin.records(data).length, assets: 0};
  const bundle = {dataset: history, catalog, blobs: {}};
  return {data, binding, virtual_now: HISTORY_NOW, bundle, request_id: 'load-gatereturn-history-v2', bound_reports: reportIds};
}

function historySource() {
  return {source_id: 'gatereturn-history-synthetic', kind: 'synthetic',
    description: 'Seeded generation of travelers, reports, found items, proofs, decisions, returns and notices.',
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: {method: 'seeded stochastic simulation through the App operations', tool: 'fixtures/build-history.cjs', tool_version: GENERATOR_VERSION, seed: SEED,
      parameters: {from: '2025-01-01', through: '2026-12-31', base_reports_per_month: 5.2, seasonality: SEASON, onboard_share: 0.27,
        taxonomy: 'fixtures/reference/public-sources.json'}}};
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
  bundle.dataset.dataset_id = 'gatereturn-history-v2-with-scenarios';
  bundle.dataset.record_source_ids.push('authored');
  bundle.dataset.sources.push(structuredClone(dataset.sources.find(row => row.source_id === 'authored')));
  bundle.dataset.expected_counts.records = plugin.records(data).length;
  const binding = history.binding;
  plugin.validateSeed({app_id: 'gatereturn', binding, role: 'infra', virtual_now: SCENARIO_NOW}, data);
  return {data, binding, virtual_now: SCENARIO_NOW, bundle, request_id: 'load-gatereturn-history-v2-scenarios'};
}

// The default seed: the scenario inventory plus the bound traveler's own reports from the history (and the items,
// evidence and records those reports reference), so a fresh run shows her past reports.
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
  receipts: row => [['at', row.at]]
};
const WINDOW = {from: '2025-01-01', through: '2026-12-31'};
function dateReport(data) {
  const localDay = value => local(Date.parse(value)).toISOString().slice(0, 10);
  const dates = new Set();
  const months = {};
  const byType = {};
  let occurrences = 0;
  const outside = {};
  let invalid = 0;
  for (const [type, fields] of Object.entries(DATE_FIELDS)) {
    const typeDates = new Set();
    for (const row of data[type]) {
      for (const [, value] of fields(row)) {
        if (value === undefined || value === null) continue;
        if (!Number.isFinite(Date.parse(value))) { invalid++; continue; }
        const day = localDay(value);
        if (day < WINDOW.from || day > WINDOW.through) { outside[type] = (outside[type] || 0) + 1; continue; }
        occurrences++;
        typeDates.add(day);
        if (!dates.has(day)) { dates.add(day); months[day.slice(0, 7)] = (months[day.slice(0, 7)] || 0) + 1; }
      }
    }
    byType[type] = {fields: [...new Set(fields(data[type][0] || {revisions: [], replies: []}).map(([name]) => name))], distinct_dates: typeDates.size};
  }
  const sorted = [...dates].sort();
  return {dates, report: {timezone: 'Etc/GMT+8', window: WINDOW, occurrences, distinct_dates: dates.size, earliest: sorted[0], latest: sorted.at(-1),
    distinct_dates_by_month: months, by_type: byType, outside_window: outside, invalid_dates: invalid,
    undated: {intake_evidence: data.intake_evidence.length, account_profiles: data.accounts.length}}};
}

function coverage(data, bundle) {
  const months = {};
  const dates = new Set();
  const outcomes = {};
  const localDay = value => local(Date.parse(value)).toISOString().slice(0, 10);
  for (const report of data.reports) {
    const filed = report.revisions[0].at;
    const month = localDay(filed).slice(0, 7);
    months[month] = (months[month] || 0) + 1;
    dates.add(localDay(filed));
    const outcome = report.resolution || (report.status === 'verified' ? 'verified_not_returned' : report.status === 'withdrawn' ? 'withdrawn' :
      report.replies.at(-1)?.outcome === 'no_match' ? 'no_match_open' : report.status);
    outcomes[outcome] = (outcomes[outcome] || 0) + 1;
  }
  const itemMonths = {};
  for (const item of data.items) {
    const month = localDay(item.found_at).slice(0, 7);
    itemMonths[month] = (itemMonths[month] || 0) + 1;
  }
  const sorted = data.reports.map(row => row.revisions[0].at).sort();
  const {dates: syntheticDates, report: dated} = dateReport(data);
  const realDates = [...new Set(reference.sources.map(row => row.published || row.collected_at.slice(0, 10)))].sort();
  const realInWindow = realDates.filter(day => day >= WINDOW.from && day <= WINDOW.through);
  return {
    window: {from: '2025-01-01', through: '2026-12-31', timezone: 'UTC-08:00 (desk time; IANA Etc/GMT+8)'},
    date_report: {synthetic: dated, real: {represented_dates: realDates, in_window: realInWindow, outside_window: realDates.filter(day => !realInWindow.includes(day))},
      global_distinct_dates: new Set([...syntheticDates, ...realInWindow]).size},
    first_report: sorted[0], last_report: sorted.at(-1), months_with_reports: Object.keys(months).length,
    reports: data.reports.length, distinct_report_dates: dates.size, items: data.items.length,
    travelers_with_reports: new Set(data.reports.map(row => row.account_id)).size,
    bound_traveler_reports: data.reports.filter(row => row.account_id === data.account_id).length,
    records: plugin.records(data).length,
    by_source: {
      'gatereturn-history-synthetic': {kind: 'synthetic', records: plugin.records(data).length, report_months: months, item_months: itemMonths},
      'public reference (real)': {kind: 'collected', case_records: 0, sources: reference.sources.length,
        taxonomy_values: reference.taxonomy.item_categories.values.length + reference.taxonomy.loss_places.values.length,
        facts: reference.facts.length, collected_on: reference.collected_on,
        represented_dates: [...new Set(reference.sources.map(row => row.published || row.collected_at.slice(0, 10)))].sort()}
    },
    outcomes,
    exclusions: ['previews (runtime artifacts, cleared after each generated action)', 'derived notices (computed at read time, never stored)'],
    ...(bundle ? {expected_records: bundle.dataset.expected_counts.records} : {})
  };
}

// The history file is written as one line of JSON plus a newline; the published digest is the sha256 of exactly
// those bytes, so `sha256sum OUT.json` reproduces it.
const serialize = value => JSON.stringify(value) + '\n';
const digest = value => crypto.createHash('sha256').update(serialize(value)).digest('hex');
const baselineFile = path.join(__dirname, 'minimal.json');
const stringify = value => JSON.stringify(value, null, 2) + '\n';

if (require.main === module) {
  const [flag, output] = process.argv[2]?.startsWith('--') ? process.argv.slice(2) : [null, process.argv[2]];
  if (flag === '--baseline' || flag === '--check') {
    const text = stringify(buildBaseline());
    if (flag === '--baseline') {
      fs.writeFileSync(baselineFile, text);
      console.log('wrote', baselineFile);
    } else if (fs.readFileSync(baselineFile, 'utf8') !== text) {
      console.error('fixtures/minimal.json differs from the generator output; run --baseline');
      process.exitCode = 1;
    } else console.log('fixtures/minimal.json matches the generator');
  } else {
    if (!output) throw new Error('Usage: node fixtures/build-history.cjs [--merged] PATH | --baseline | --check');
    const history = buildHistory();
    const load = flag === '--merged' ? buildMerged(history) : history;
    const {bound_reports, ...args} = load;
    fs.mkdirSync(path.dirname(path.resolve(output)), {recursive: true});
    fs.writeFileSync(output, serialize(args));
    console.log(JSON.stringify({sha256: digest(args), ...coverage(args.data, args.bundle)}, null, 2));
  }
}

module.exports = {buildHistory, buildMerged, buildBaseline, coverage, digest, HISTORY_NOW, SCENARIO_NOW};
