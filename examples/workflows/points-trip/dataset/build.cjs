'use strict';
// Builds the 2025-2026 evaluation dataset of Waypoint, Skyline and Harbor: seven fictional members
// in five households, with their bank points, airline awards and hotel stays.
//
//   node examples/workflows/points-trip/dataset/build.cjs          write apps/{waypoint,skyline,harbor}/data/
//   node examples/workflows/points-trip/dataset/build.cjs --check  fail if the files differ
//
// Every record is made by the Apps themselves. Each account is loaded into its App's test harness
// (the plugin with its seed and tool schemas, validateSeed after every step) and the household's
// history is played in one time order through the Agent tools (transfers, combines, searches,
// bookings, seat changes, cancellations) and Infra events (deliveries between the Apps, transfer
// settlements, transfer bonuses, schedule changes, sold-out inventory, category changes, expiry).
// A few things have no tool or event because the issuer does them outside the App: card
// purchases posting points to Waypoint, the airline publishing its schedule and award chart in
// Skyline, Harbor issuing a free-night certificate or marking it expired. Those are appended to
// the seed and reloaded, so validateSeed checks them like any other state. Holiday trips and hotel
// blackout dates use the real federal holiday dates in sources.json; everything about the people
// is fictional. Randomness comes from a fixed seed, so the output is reproducible.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const SOURCES = require('./sources.json').sources;
const root = path.resolve(__dirname, '../../../..');
const APPS = ['waypoint', 'skyline', 'harbor'];
const HARNESS = Object.fromEntries(APPS.map(a => [a, require(path.join(root, 'apps', a, 'tests/harness.cjs'))]));
const PLUGIN = Object.fromEntries(APPS.map(a => [a, require(path.join(root, 'apps', a, 'plugin.cjs'))]));
const VERSION = '1.3.0', SEED = 'pale-points-2025-2026', START = '2024-12-02', LAST = '2026-12-31';
const END = Date.parse('2026-12-31T23:59:59-06:00');

// ---------- helpers ----------
function rng(label) {
  let h = crypto.createHash('sha256').update(SEED + '|' + label).digest().readUInt32LE(0);
  return () => { h |= 0; h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const pick = (r, list) => list[Math.floor(r() * list.length)];
// Fisher-Yates with one draw per position, so the order does not depend on how the engine sorts.
const shuffle = (r, list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pad = n => String(n).padStart(2, '0');
const offsetMin = (zone, t) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone:zone, hourCycle:'h23', year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', minute:'2-digit', second:'2-digit'}).formatToParts(new Date(t)).map(x => [x.type, x.value]));
  return (Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - t) / 60000;
};
const iso = (zone, t) => { t = Math.round(t / 60000) * 60000; const off = offsetMin(zone, t), a = Math.abs(off);
  return new Date(t + off * 60000).toISOString().slice(0, 19) + (off < 0 ? '-' : '+') + pad(Math.floor(a / 60)) + ':' + pad(a % 60); };
function local(zone, date, time) { // "YYYY-MM-DD", "HH:MM" in zone -> ISO with that zone's offset
  const [Y, M, D] = date.split('-').map(Number), [h, m] = time.split(':').map(Number), guess = Date.UTC(Y, M - 1, D, h, m);
  return iso(zone, guess - offsetMin(zone, guess - offsetMin(zone, guess) * 60000) * 60000);
}
const ms = value => Date.parse(value);
const later = (zone, value, minutes) => iso(zone, ms(value) + minutes * 60000);
const addDays = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const weekday = date => new Date(date + 'T00:00:00Z').getUTCDay();
const dayOf = (zone, value) => iso(zone, ms(value)).slice(0, 10);
function days(from, to) { const out = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out; }
const hash = text => crypto.createHash('sha256').update(text).digest('hex');
const digits = (text, n) => String(parseInt(hash(text).slice(0, 12), 16)).slice(-n).padStart(n, '0');
const roundUp = (n, step) => Math.ceil(n / step) * step;

// ---------- real dates ----------
const fact = id => SOURCES.find(s => s.source_id === id).facts;
const OPM = fact('opm-federal-holidays');
const HOLIDAY = name => ['2025', '2026'].map(y => Object.entries(OPM[y]).find(([k]) => k.startsWith(name))[1]);
const THANKSGIVING = HOLIDAY('Thanksgiving'), CHRISTMAS = HOLIDAY('Christmas'), JULY4 = HOLIDAY('Independence'), NEWYEAR = HOLIDAY('New Year');
const MEMORIAL = HOLIDAY('Memorial'), LABOR = HOLIDAY('Labor');

// ---------- world: airports, the airline's network, hotels ----------
// Airports come from the open register in sources.json (wikidata-airports): the code, the city it serves
// and the coordinates, which only size the flight times. Two things are not on that page and are set
// here: the IANA time zone, and the short city name an airline prints where the register's differs.
const ZONES = {MSP:'America/Chicago', ORD:'America/Chicago', ATL:'America/New_York', SEA:'America/Los_Angeles', DEN:'America/Denver', BOS:'America/New_York',
  IAH:'America/Chicago', SFO:'America/Los_Angeles', LAX:'America/Los_Angeles', JFK:'America/New_York', MCO:'America/New_York', HNL:'Pacific/Honolulu',
  CUN:'America/Cancun', MEX:'America/Mexico_City', HND:'Asia/Tokyo', LHR:'Europe/London', CDG:'Europe/Paris', LIS:'Europe/Lisbon'};
const PRINTED = {MSP:'Minneapolis', ORD:'Chicago', JFK:'New York', CUN:'Cancun'};
const AIRPORTS = fact('wikidata-airports').airports.map(a => {
  const city = PRINTED[a.iata] || a.serves[0], round = n => Math.round(n * 100) / 100;
  if (a.serves.length !== 1 && !a.serves.includes(city)) throw new Error('Pick the printed city of ' + a.iata + ' from ' + a.serves.join(', '));
  // as_published: the seed's city is one of the names the register gives.
  return {code:a.iata, city, timezone:ZONES[a.iata], lat:round(a.latitude), lon:round(a.longitude), as_published:a.serves.includes(city), register:a};
});
const AP = Object.fromEntries(AIRPORTS.map(a => [a.code, a]));
const HUBS = ['ORD', 'DEN', 'ATL', 'SFO', 'JFK'];
const US = new Set(['MSP', 'ORD', 'ATL', 'SEA', 'DEN', 'BOS', 'IAH', 'SFO', 'LAX', 'JFK', 'MCO', 'HNL']);
function km(a, b) {
  const R = 6371, rad = x => x * Math.PI / 180, A = AP[a], B = AP[b];
  const h = Math.sin(rad(B.lat - A.lat) / 2) ** 2 + Math.cos(rad(A.lat)) * Math.cos(rad(B.lat)) * Math.sin(rad(B.lon - A.lon) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const blockMinutes = (a, b) => roundUp(40 + km(a, b) / 13.5, 5);
// The fictional airline flies nonstop where one end is a hub or the trip is short; otherwise it connects at the hub that adds least.
function route(a, b) {
  if (HUBS.includes(a) || HUBS.includes(b) || km(a, b) < 1500) return [[a, b]];
  const via = HUBS.filter(h => h !== a && h !== b).sort((x, y) => km(a, x) + km(x, b) - km(a, y) - km(y, b))[0];
  return [[a, via], [via, b]];
}
// Award prices by distance between the endpoints (Skyline's own chart; the numbers are synthetic).
function chartRows(a, b) {
  const d = km(a, b), intl = !(US.has(a) && US.has(b));
  const band = d < 1200 ? [7500, 20000] : d < 2800 ? [12500, 30000] : d < 4600 ? [17500, 45000] : d < 7800 ? [30000, 60000] : [35000, 75000];
  const fee = intl && d > 4600 ? 3900 : 0;
  const tax = !intl ? 560 : ['LHR'].includes(b) || ['LHR'].includes(a) ? [9850, 21460] : d > 7800 ? [2240, 4620] : d > 4600 ? [7120, 9480] : [4870, 4870];
  return ['economy', 'business'].map((cabin, i) => ({origin:a, dest:b, cabin, points:band[i], partner_fee_cents:fee, taxes_cents:Array.isArray(tax) ? tax[i] : tax}));
}

const HOTELS = [
  ['hotel-chicago-loop', 'Harbor Chicago Loop', 'Chicago', 'America/Chicago', 4, 23900],
  ['hotel-minneapolis', 'Harbor Minneapolis North Loop', 'Minneapolis', 'America/Chicago', 3, 18900],
  ['hotel-atlanta', 'Harbor Atlanta Midtown', 'Atlanta', 'America/New_York', 3, 17900],
  ['hotel-seattle', 'Harbor Seattle Waterfront', 'Seattle', 'America/Los_Angeles', 5, 31900],
  ['hotel-denver', 'Harbor Denver Union Station', 'Denver', 'America/Denver', 4, 24900],
  ['hotel-boston', 'Harbor Boston Seaport', 'Boston', 'America/New_York', 5, 32900],
  ['hotel-houston', 'Harbor Houston Galleria', 'Houston', 'America/Chicago', 2, 15900],
  ['hotel-san-francisco', 'Harbor San Francisco Embarcadero', 'San Francisco', 'America/Los_Angeles', 6, 38900],
  ['hotel-santa-monica', 'Harbor Santa Monica Pier', 'Los Angeles', 'America/Los_Angeles', 6, 41900],
  ['hotel-new-york', 'Harbor New York Midtown', 'New York', 'America/New_York', 6, 44900],
  ['hotel-orlando', 'Harbor Orlando Lake Buena Vista', 'Orlando', 'America/New_York', 3, 21900],
  ['hotel-waikiki', 'Harbor Waikiki Beach', 'Honolulu', 'Pacific/Honolulu', 7, 52900],
  ['hotel-cancun', 'Harbor Cancun Hotel Zone', 'Cancun', 'America/Cancun', 5, 33900],
  ['hotel-mexico-city', 'Harbor Mexico City Roma Norte', 'Mexico City', 'America/Mexico_City', 3, 17900],
  ['hotel-haneda', 'Harbor Haneda Airport', 'Tokyo', 'Asia/Tokyo', 2, 16800],
  ['hotel-ginza', 'Harbor Tokyo Ginza', 'Tokyo', 'Asia/Tokyo', 6, 46800],
  ['hotel-kyoto', 'Harbor Kyoto Station', 'Kyoto', 'Asia/Tokyo', 4, 26800],
  ['hotel-london', 'Harbor London King\'s Cross', 'London', 'Europe/London', 5, 36900],
  ['hotel-paris', 'Harbor Paris Saint-Germain', 'Paris', 'Europe/Paris', 7, 54900],
  ['hotel-lisbon', 'Harbor Lisbon Chiado', 'Lisbon', 'Europe/Lisbon', 4, 24900]
].map(([id, name, city, timezone, category, cash_rate_cents]) => ({id, name, city, timezone, category, category_changes:[], cash_rate_cents, blackout_dates:[]}));
// Resort hotels black out award nights on the real federal holidays.
const BLACKOUTS = {'hotel-orlando':[...THANKSGIVING, ...CHRISTMAS, ...JULY4], 'hotel-waikiki':[...CHRISTMAS, ...NEWYEAR], 'hotel-cancun':[...CHRISTMAS, ...NEWYEAR]};
for (const h of HOTELS) h.blackout_dates = [...(BLACKOUTS[h.id] || [])].sort();
const HARBOR_CHART = [[1, 5000, 2500, 5500], [2, 8000, 4000, 7500], [3, 12000, 6000, 10000], [4, 15000, 7500, 12500], [5, 20000, 10000, 15000],
  [6, 25000, 12500, 20000], [7, 30000, 15000, 25000], [8, 40000, null, null]]
  .map(([category, points_per_night, p, cash]) => ({category, points_per_night, points_cash:p ? {points:p, cash_cents:cash} : null}));
// Harbor's yearly category changes (announced about four weeks ahead; which hotels move is synthetic).
const CATEGORY_CHANGES = [
  {announced:'2025-02-18', effective:'2025-03-18', moves:[['hotel-kyoto', 5], ['hotel-denver', 5], ['hotel-houston', 3], ['hotel-lisbon', 5]]},
  {announced:'2026-02-17', effective:'2026-03-17', moves:[['hotel-waikiki', 8], ['hotel-mexico-city', 4], ['hotel-chicago-loop', 5], ['hotel-haneda', 3], ['hotel-boston', 4]]}
];
// Waypoint transfer bonuses (synthetic windows).
const BONUSES = [
  {id:'bonus-skyline-2025-03', partner_id:'skyline', percent:25, announced:'2025-02-24', starts:'2025-03-03', ends:'2025-03-17'},
  {id:'bonus-harbor-2025-05', partner_id:'harbor', percent:20, announced:'2025-04-28', starts:'2025-05-05', ends:'2025-05-26'},
  {id:'bonus-skyline-2025-09', partner_id:'skyline', percent:30, announced:'2025-08-29', starts:'2025-09-08', ends:'2025-09-22'},
  {id:'bonus-skyline-2026-02', partner_id:'skyline', percent:20, announced:'2026-01-30', starts:'2026-02-09', ends:'2026-02-23'},
  {id:'bonus-harbor-2026-05', partner_id:'harbor', percent:25, announced:'2026-04-27', starts:'2026-05-04', ends:'2026-05-25'},
  {id:'bonus-skyline-2026-09', partner_id:'skyline', percent:30, announced:'2026-08-31', starts:'2026-09-14', ends:'2026-09-28'}
];

// ---------- members ----------
// earn: card purchases per day; spend: purchase-size scale; cats: the member's spending mix [label, points per dollar, weight].
const MIX = {
  household:[['Groceries', 1, 30], ['Dining', 3, 18], ['Gas', 1, 10], ['Online shopping', 1, 16], ['Utilities', 1, 4], ['Pharmacy', 1, 5], ['Streaming', 1, 3]],
  traveler:[['Dining', 3, 28], ['Travel', 3, 18], ['Rideshare', 3, 10], ['Groceries', 1, 14], ['Online shopping', 1, 12], ['Coffee', 3, 10]],
  family:[['Groceries', 1, 34], ['Gas', 1, 14], ['Dining', 3, 12], ['Kids activities', 1, 8], ['Online shopping', 1, 16], ['Home improvement', 1, 6], ['Pharmacy', 1, 4]]
};
const MEMBERS = [
  {id:'grace', name:'Grace Lindqvist', tz:'America/Chicago', home:'MSP', household:'lindqvist', skyline:true, harbor:true, earn:1.7, spend:1.0, mix:'household',
    opening:{waypoint:64200, skyline:3400, harbor:11800}, cert:{on:'04-11', cap:4}, pax:['grace', 'owen'], combineFrom:'owen'},
  {id:'owen', name:'Owen Lindqvist', tz:'America/Chicago', household:'lindqvist', skyline:false, harbor:false, earn:1.2, spend:0.9, mix:'household',
    opening:{waypoint:37900}},
  {id:'marcus', name:'Marcus Bell', tz:'America/New_York', home:'ATL', household:'bell', skyline:true, harbor:true, earn:2.6, spend:1.3, mix:'traveler',
    opening:{waypoint:141800, skyline:21300, harbor:46400}, cert:{on:'09-02', cap:4}, pax:['marcus'], business:true},
  {id:'anjali', name:'Anjali Rao', tz:'America/Los_Angeles', home:'SEA', household:'rao', skyline:true, harbor:true, earn:2.0, spend:1.2, mix:'traveler',
    opening:{waypoint:98600, skyline:8200, harbor:27500}, cert:{on:'01-23', cap:4}, pax:['anjali']},
  {id:'tomas', name:'Tomás Ortega', tz:'America/Denver', home:'DEN', household:'ortega', skyline:true, harbor:true, earn:2.2, spend:1.1, mix:'family',
    opening:{waypoint:118300, skyline:14600, harbor:9800}, pax:['tomas', 'lucia', 'mateo', 'sofia'],
    family:[['lucia', 'Lucía Ortega'], ['mateo', 'Mateo Ortega'], ['sofia', 'Sofía Ortega']]},
  {id:'hannah', name:'Hannah Weiss', tz:'America/New_York', home:'BOS', household:'weiss', skyline:true, harbor:true, earn:0.8, spend:0.8, mix:'household',
    opening:{waypoint:22600, skyline:1200, harbor:18400}, pax:['hannah'], dormantHarborSince:'2024-05-14'},
  {id:'ada', name:'Ada Nwosu', tz:'America/Chicago', home:'IAH', household:'nwosu', skyline:true, harbor:true, earn:1.5, spend:1.0, mix:'traveler',
    opening:{waypoint:55400, skyline:6100, harbor:7200}, pax:['ada']}
];
const PERSON = id => 'person-' + id;

// Trips: [dest, depart, return, cabin, lead days, hotel city or null, source or null, options]
function tripsOf(m, r) {
  // cabin is one cabin or [outbound, return]; hotelOnly: the flights are paid in cash elsewhere, only the stay is in Harbor.
  const T = [], add = (dest, dep, ret, cabin, lead, city, source = null, o = {}) => T.push({dest, dep, ret, cabin, lead, city, source, ...o});
  if (m.id === 'grace') {
    add('LIS', '2025-04-17', '2025-04-27', 'economy', 168, 'Lisbon');
    add('JFK', '2025-10-09', '2025-10-12', 'economy', 34, 'New York');
    add('CDG', '2026-05-07', '2026-05-16', 'economy', 190, 'Paris');
    add('SFO', '2026-10-22', '2026-10-25', 'economy', 27, 'San Francisco');
    add('HND', '2027-03-26', '2027-04-06', 'economy', 205, 'Kyoto', null, {cancel:true});
    add('DEN', '2026-07-09', '2026-07-12', 'economy', 30, null);
    add('HNL', '2025-07-12', '2025-07-19', null, 96, 'Honolulu', null, {hotelOnly:true});
  }
  if (m.id === 'marcus') {
    add('MCO', addDays(THANKSGIVING[0], -1), addDays(THANKSGIVING[0], 3), 'economy', 62, 'Orlando', 'opm-federal-holidays');
    add('CUN', '2025-03-01', '2025-03-06', 'economy', 55, 'Cancun');
    add('LHR', '2026-06-04', '2026-06-11', 'business', 140, 'London');
    add('MCO', addDays(THANKSGIVING[1], -1), addDays(THANKSGIVING[1], 3), 'economy', 70, 'Orlando', 'opm-federal-holidays');
    add('ORD', '2027-01-14', '2027-01-16', 'economy', 24, null);
    add('ORD', '2026-08-14', '2026-08-16', 'economy', 30, null);
  }
  if (m.id === 'anjali') {
    add('HND', '2025-03-29', '2025-04-09', 'business', 176, 'Kyoto');
    add('SFO', '2025-05-15', '2025-05-18', 'economy', 21, 'San Francisco');
    add('DEN', '2025-08-08', '2025-08-11', 'economy', 30, 'Denver');
    add('LHR', '2025-10-02', '2025-10-12', ['business', 'economy'], 150, 'London');
    add('LAX', '2026-01-16', '2026-01-19', 'economy', 25, 'Los Angeles');
    add('HND', '2026-04-02', '2026-04-12', ['business', 'economy'], 188, 'Tokyo');
    add('BOS', '2026-07-09', '2026-07-13', 'economy', 41, 'Boston');
    add('CDG', '2026-11-05', '2026-11-14', ['economy', 'business'], 160, 'Paris');
    add('SFO', '2026-12-11', '2026-12-13', 'economy', 27, null);
    add('DEN', '2026-11-20', '2026-11-22', 'economy', 33, null);
  }
  if (m.id === 'tomas') {
    add('IAH', addDays(THANKSGIVING[0], -1), addDays(THANKSGIVING[0], 3), 'economy', 95, null, 'opm-federal-holidays');
    add('HNL', addDays(JULY4[0], -3), addDays(JULY4[0], 5), null, 150, 'Honolulu', 'opm-federal-holidays', {hotelOnly:true});
    add('MCO', '2026-03-14', '2026-03-21', 'economy', 104, 'Orlando');
    add('IAH', addDays(THANKSGIVING[1], -1), addDays(THANKSGIVING[1], 3), 'economy', 88, null, 'opm-federal-holidays');
    add('CUN', addDays(CHRISTMAS[1], -4), addDays(CHRISTMAS[1], 4), 'economy', 140, 'Cancun', 'opm-federal-holidays');
  }
  if (m.id === 'hannah') {
    add('LIS', '2025-06-12', '2025-06-20', null, 64, 'Lisbon', null, {hotelOnly:true, pay:'cash'});
    add('DEN', addDays(LABOR[1], -3), LABOR[1], 'economy', 38, null, 'opm-federal-holidays');
    add('ORD', '2025-03-07', '2025-03-09', 'economy', 25, null);
    add('ORD', '2026-04-17', '2026-04-19', 'economy', 30, null, null, {cancel:true});
  }
  if (m.id === 'ada') {
    add('ATL', addDays(THANKSGIVING[0], -1), addDays(THANKSGIVING[0], 4), 'economy', 58, null, 'opm-federal-holidays');
    add('MEX', addDays(JULY4[0], -2), addDays(JULY4[0], 3), 'economy', 49, 'Mexico City', 'opm-federal-holidays');
    add('DEN', '2025-07-24', '2025-07-27', 'economy', 33, null);
    add('DEN', '2026-11-06', '2026-11-08', 'economy', 25, null);
    add('LHR', '2026-02-26', '2026-03-07', ['economy', 'business'], 130, 'London', null, {cancel:true});
    add('SEA', addDays(MEMORIAL[1], -3), MEMORIAL[1], 'economy', 36, 'Seattle', 'opm-federal-holidays');
    add('ATL', addDays(THANKSGIVING[1], -1), addDays(THANKSGIVING[1], 4), 'economy', 61, null, 'opm-federal-holidays');
    add('CDG', '2026-12-28', '2027-01-04', 'economy', 120, 'Paris');
  }
  return T;
}
// Card welcome bonuses and referrals post as one earn entry each.
const BIG_EARNS = {grace:[['2025-01-21', 100000, 'Card welcome bonus'], ['2026-01-15', 60000, 'Second card welcome bonus']],
  owen:[['2025-03-04', 60000, 'Card welcome bonus'], ['2026-06-09', 15000, 'Referral bonus']],
  marcus:[['2025-05-12', 80000, 'Card welcome bonus']], anjali:[['2025-02-10', 90000, 'Card welcome bonus'], ['2026-02-02', 75000, 'Second card welcome bonus']],
  tomas:[['2025-01-28', 90000, 'Card welcome bonus'], ['2025-09-16', 75000, 'Second card welcome bonus'], ['2026-04-21', 20000, 'Referral bonus']],
  hannah:[], ada:[['2025-08-19', 75000, 'Card welcome bonus']]};
// Marcus's work stays: one to three nights in a client city about twice a month, paid on the company card.
function workStays(m, r) {
  if (!m.business) return [];
  const out = [], cities = ['Chicago', 'New York', 'Boston', 'Houston', 'Denver', 'Minneapolis'];
  for (const d of days('2024-12-09', '2026-12-31')) {
    if (weekday(d) !== 1 || r() > 0.46) continue;
    const checkIn = addDays(d, int(r, 0, 2)), nights = pick(r, [1, 1, 2, 2, 3]);
    out.push({city:pick(r, cities), checkIn, nights, lead:int(r, 4, 24)});
  }
  return out;
}

// ---------- seeds ----------
function binding(household) {
  const ms_ = MEMBERS.filter(m => m.household === household), people = [], accounts = [];
  for (const m of ms_) {
    people.push({person_id:PERSON(m.id), name:m.name});
    for (const [id, name] of m.family || []) people.push({person_id:PERSON(id), name});
  }
  for (const m of ms_) {
    accounts.push({app_id:'waypoint', account_id:'waypoint-' + m.id, owner_person_id:PERSON(m.id)});
    if (m.skyline) accounts.push({app_id:'skyline', account_id:'skyline-' + m.id, owner_person_id:PERSON(m.id)});
    if (m.harbor) accounts.push({app_id:'harbor', account_id:'harbor-' + m.id, owner_person_id:PERSON(m.id)});
    if (m.skyline || m.harbor) accounts.push({app_id:'mail', account_id:'mail-' + m.id, owner_person_id:PERSON(m.id)});
  }
  return {people, accounts, objects:{}};
}
const memberNumber = (prefix, id) => prefix + '-' + digits(prefix + id, 8);
function waypointSeed(m, t0) {
  const partners = [];
  if (m.skyline) partners.push({id:'skyline', name:'Skyline Miles', app_id:'skyline', recipient_account_id:'skyline-' + m.id, member_number:memberNumber('SK', m.id),
    ratio:{from:1, to:1}, increment:1000, minimum:1000, delay_minutes:0});
  if (m.harbor) partners.push({id:'harbor', name:'Harbor Hotels', app_id:'harbor', recipient_account_id:'harbor-' + m.id, member_number:memberNumber('HH', m.id),
    ratio:{from:1, to:1}, increment:1000, minimum:1000, delay_minutes:1440});
  const household = MEMBERS.filter(x => x.household === m.household && x.id !== m.id)
    .map(x => ({person_id:PERSON(x.id), name:x.name, waypoint_account_id:'waypoint-' + x.id}));
  return {account_id:'waypoint-' + m.id, owner_person_id:PERSON(m.id), member_name:m.name, household, balance:m.opening.waypoint,
    ledger:[{id:'ledger-opening', at:t0, kind:'opening', points:m.opening.waypoint, balance_after:m.opening.waypoint, description:'Balance carried into the account history', ref:null}],
    partners, bonuses:[], transfers:[]};
}
function skylineSeed(m, t0) {
  const pax = m.pax.map(id => ({id:'pax-' + id, person_id:PERSON(id), name:id === m.id ? m.name : m.family?.find(f => f[0] === id)?.[1] || MEMBERS.find(x => x.id === id).name}));
  return {account_id:'skyline-' + m.id, owner_person_id:PERSON(m.id), member_number:memberNumber('SK', m.id), mail_account_id:'mail-' + m.id,
    balance:m.opening.skyline, ledger:[{id:'ledger-opening', at:t0, kind:'opening', points:m.opening.skyline, balance_after:m.opening.skyline, ref:null}],
    payment_labels:['card-travel', 'card-everyday'], charges:[], notices:[], passengers:pax,
    airports:AIRPORTS.map(({code, city, timezone}) => ({code, city, timezone})), award_chart:[], rules:{min_connection_minutes:60, max_connection_minutes:360},
    flights:[], inventory_revision:1, bookings:[]};
}
function harborSeed(m, t0) {
  const since = m.dormantHarborSince ? local(m.tz, m.dormantHarborSince, '19:42') : t0;
  return {account_id:'harbor-' + m.id, owner_person_id:PERSON(m.id), member_number:memberNumber('HH', m.id), mail_account_id:'mail-' + m.id,
    balance:m.opening.harbor, ledger:[{id:'ledger-opening', at:since, kind:'opening', points:m.opening.harbor, balance_after:m.opening.harbor, ref:null}],
    payment_labels:m.business ? ['card-travel', 'card-everyday', 'card-company'] : ['card-travel', 'card-everyday'], charges:[], notices:[],
    last_activity_at:since, inactivity_months:24, forfeited_at:null, award_chart:structuredClone(HARBOR_CHART), hotels:structuredClone(HOTELS),
    certificates:[], reservations:[]};
}

// ---------- the household run ----------
function household(name) {
  const members = MEMBERS.filter(m => m.household === name), bind = binding(name);
  const t0 = local('America/Chicago', START, '06:00');
  const F = {}; // F[memberId][app] = harness fixture
  for (const m of members) {
    F[m.id] = {};
    const seeds = {waypoint:waypointSeed(m, local(m.tz, START, '06:00'))};
    if (m.skyline) seeds.skyline = skylineSeed(m, local(m.tz, START, '06:00'));
    if (m.harbor) seeds.harbor = harborSeed(m, local(m.tz, START, '06:00'));
    for (const [app, seed] of Object.entries(seeds)) {
      const f = HARNESS[app].fixture({logging:false});
      f.ctx.binding = bind; f.ctx.virtual_now = t0; f.load(seed);
      F[m.id][app] = f;
    }
  }
  const fixtures = Object.values(F).flatMap(x => Object.values(x));
  const labels = new Map(); // app|account|record id -> {kind, sources}
  const plans = []; // trips whose plan changed or was not booked
  const held = {}; // Skyline points a member keeps for the return of a trip whose outbound is booked
  const label = (app, account, id, source) => labels.set(app + '|' + account + '|' + id, source ? {kind:'mixed', sources:[source, 'points-generator']} : {kind:'synthetic', sources:['points-generator']});
  // Time-ordered queue; a step may schedule later steps (deliveries, reactions).
  const queue = []; let seq = 0;
  const at = (when, what, run, order = 0) => { if (!Number.isFinite(ms(when))) throw new Error('bad time for ' + what + ': ' + when); queue.push({when, t:ms(when), what, run, order, n:seq++}); };
  const append = (f, fn) => { const d = f.data; fn(d); f.load(d); };

  // Deliver a Waypoint transfer or combine when it is due: outbound message -> receiver event -> settlement.
  function deliver(owner, transferId, tz) {
    const wp = F[owner].waypoint, t = wp.data.transfers.find(x => x.id === transferId);
    at(later(tz, t.available_at, 0), 'deliver ' + transferId, () => {
      const message = wp.call('waypoint.transfer.outbound', {id:transferId}).message, to = message.data.recipient;
      const target = to.app_id === 'waypoint' ? F[members.find(x => 'waypoint-' + x.id === to.id).id].waypoint : F[owner][to.app_id];
      const eventId = 'router-' + hash(name + transferId + owner).slice(0, 20), when = later(tz, wp.ctx.virtual_now, 0);
      target.event({event_id:eventId, at:when, operation:to.app_id + '.receive', payload:{recipient_account_id:to.id, message}});
      wp.event({event_id:'settle-' + transferId, at:later(tz, when, 0), operation:'waypoint.transfer.settle',
        payload:{transfer_id:transferId, outcome:'credited', receipt:{event_id:eventId, target_app_id:to.app_id, target_account_id:to.id}}});
      if (to.app_id !== 'waypoint') label(to.app_id, to.id, eventId, null);
    }, 1);
  }
  function transfer(m, partner, points) {
    const wp = F[m.id].waypoint;
    const out = wp.call('waypoint.transfer', {partner_id:partner, points});
    label('waypoint', 'waypoint-' + m.id, out.id, null);
    deliver(m.id, out.id, m.tz);
    return out;
  }
  function combine(from, to, points) {
    const wp = F[from.id].waypoint;
    const out = wp.call('waypoint.combine', {to_person_id:PERSON(to.id), points});
    label('waypoint', 'waypoint-' + from.id, out.id, null);
    deliver(from.id, out.id, from.tz);
    return out;
  }
  // Points the member can move now: own Waypoint balance, plus what a household member pools in.
  function fund(m, partner, need, when) {
    const wp = F[m.id].waypoint;
    let short = roundUp(need, 1000);
    if (wp.data.balance < short && m.combineFrom) {
      const from = members.find(x => x.id === m.combineFrom), has = Math.floor(F[from.id].waypoint.data.balance / 1000) * 1000;
      const gap = Math.min(roundUp(short - wp.data.balance, 1000) + 5000, has);
      if (gap >= roundUp(short - wp.data.balance, 1000)) {
        F[from.id].waypoint.ctx.virtual_now = wp.ctx.virtual_now;
        combine(from, m, gap);
        // The combine lands within the hour; the transfer follows after it.
        return {wait:true};
      }
    }
    if (wp.data.balance < short) return {ok:false};
    transfer(m, partner, short);
    return {ok:true};
  }

  for (const m of members) {
    const r = rng(m.id), wp = F[m.id].waypoint, mix = MIX[m.mix];
    // Card purchases post to Waypoint overnight (no tool or event: the card issuer posts them).
    let earnN = 0;
    for (const d of days(START, LAST)) {
      const busy = weekday(d) === 5 || weekday(d) === 6 ? 1.35 : weekday(d) === 0 ? 0.8 : 1;
      let n = 0; const lambda = m.earn * busy; let p = Math.exp(-lambda), s = p, u = r(); while (u > s && n < 12) { n++; p *= lambda / n; s += p; }
      for (let i = 0; i < n; i++) {
        const total = mix.reduce((x, c) => x + c[2], 0); let w = r() * total, cat = mix[0];
        for (const c of mix) { w -= c[2]; if (w <= 0) { cat = c; break; } }
        const dollars = Math.max(2.5, Math.exp(Math.log(38 * m.spend) + (r() - 0.5) * 2.2) * (cat[0] === 'Travel' ? 4 : cat[0] === 'Utilities' ? 3 : 1));
        const cents = Math.round(dollars * 100), points = Math.max(1, Math.round(cents / 100 * cat[1]));
        const when = local(m.tz, addDays(d, 1), pad(int(r, 1, 6)) + ':' + pad(int(r, 0, 59)));
        const id = 'earn-' + (++earnN);
        at(when, 'earn', () => append(wp, x => { x.balance += points; x.ledger.push({id, at:wp.ctx.virtual_now, kind:'earn', points, balance_after:x.balance,
          description:cat[0] + (cat[1] > 1 ? ' ' + cat[1] + 'x' : '') + ', $' + (cents / 100).toFixed(2), ref:null}); }), -1);
        label('waypoint', 'waypoint-' + m.id, id, null);
      }
    }
    for (const [d, points, what] of BIG_EARNS[m.id]) {
      const id = 'earn-bonus-' + d;
      at(local(m.tz, d, '05:' + pad(int(r, 10, 50))), 'welcome bonus', () => append(wp, x => { x.balance += points; x.ledger.push({id, at:wp.ctx.virtual_now, kind:'earn', points,
        balance_after:x.balance, description:what, ref:null}); }), -1);
      label('waypoint', 'waypoint-' + m.id, id, null);
    }
    // Yearly card fee month: an anniversary bonus.
    for (const y of ['2025', '2026']) {
      const d = y + '-' + (m.cert?.on || '06-' + pad(int(r, 3, 27)));
      const points = m.cert ? 10000 : 5000, id = 'earn-anniversary-' + y;
      at(local(m.tz, d, '04:' + pad(int(r, 10, 50))), 'anniversary', () => append(wp, x => { x.balance += points; x.ledger.push({id, at:wp.ctx.virtual_now, kind:'earn', points,
        balance_after:x.balance, description:'Card anniversary bonus', ref:null}); }), -1);
      label('waypoint', 'waypoint-' + m.id, id, null);
    }
    // Transfer bonuses, announced to every account.
    for (const b of BONUSES) {
      if (!wp.data.partners.some(p => p.id === b.partner_id)) continue;
      at(local('America/New_York', b.announced, '10:00'), 'bonus', () => wp.event({event_id:'bonus-' + b.id + '-' + m.id, at:wp.ctx.virtual_now, operation:'waypoint.bonus.start',
        payload:{bonus:{id:b.id, partner_id:b.partner_id, percent:b.percent, starts_at:local('America/New_York', b.starts, '00:00'), ends_at:local('America/New_York', b.ends, '00:00')}}}), -2);
      label('waypoint', 'waypoint-' + m.id, b.id, null);
      // Some members move points speculatively while a bonus runs.
      if (r() < 0.55 && !(m.dormantHarborSince && b.partner_id === 'harbor')) {
        const when = local(m.tz, addDays(b.starts, int(r, 1, 10)), pad(int(r, 8, 22)) + ':' + pad(int(r, 0, 59)));
        const share = 0.3 + r() * 0.35;
        at(when, 'bonus transfer', () => { const pts = Math.min(Math.floor(wp.data.balance * share / 1000) * 1000, b.partner_id === 'harbor' ? 40000 : 70000); if (pts >= 10000) transfer(m, b.partner_id, pts); });
      }
    }
    // Household pooling: Owen sends Grace part of his balance every few months.
    if (m.combineFrom) {
      const from = members.find(x => x.id === m.combineFrom);
      for (const d of ['2025-02-08', '2025-06-21', '2025-11-02', '2026-03-14', '2026-07-25', '2026-12-05']) {
        at(local(from.tz, d, pad(int(r, 9, 21)) + ':' + pad(int(r, 0, 59))), 'pool', () => {
          const pts = Math.floor(F[from.id].waypoint.data.balance * (0.5 + r() * 0.3) / 1000) * 1000;
          if (pts >= 5000) combine(from, m, pts);
        });
      }
    }
  }

  // ---------- Skyline ----------
  const flightNumbers = {};
  function addFlights(m, legs, date, cabin, pax, r, opts = {}) {
    // Schedules one or more itineraries for the legs on the date; returns flight IDs per itinerary.
    const sk = F[m.id].skyline, used = flightNumbers[m.id] = flightNumbers[m.id] || new Set(sk.data.flights.map(f => f.id));
    const itineraries = [], count = opts.count ?? int(r, 2, 3);
    const slots = shuffle(r, [[6, 9], [10, 13], [14, 17], [18, 21]]).slice(0, count).sort((a, b) => a[0] - b[0]);
    const flights = [];
    for (const [lo, hi] of slots) {
      let t = local(AP[legs[0][0]].timezone, date, pad(int(r, lo, hi)) + ':' + pick(r, ['00', '05', '15', '20', '30', '35', '45', '50']));
      const ids = [];
      for (const [a, b] of legs) {
        let num; do { num = 'PC' + (100 + int(r, 0, 2899)); } while (used.has(num + '-' + t.slice(0, 10)));
        const id = num + '-' + t.slice(0, 10); used.add(id);
        const arr = iso(AP[b].timezone, ms(t) + blockMinutes(a, b) * 60000);
        flights.push({id, flight_number:num, operating_carrier:'Pacific Crest Airlines', origin:a, dest:b, departs_at:t, arrives_at:arr, cabins:cabins(r, cabin, pax, opts.tight)});
        ids.push(id);
        t = iso(AP[b].timezone, ms(arr) + int(r, 14, 40) * 5 * 60000);
      }
      itineraries.push(ids);
    }
    append(sk, d => {
      for (const [a, b] of [[legs[0][0], legs.at(-1)[1]]]) for (const row of chartRows(a, b)) {
        if (!d.award_chart.some(x => x.origin === row.origin && x.dest === row.dest && x.cabin === row.cabin)) d.award_chart.push(row);
      }
      d.flights.push(...flights); d.inventory_revision++;
    });
    return itineraries;
  }
  function cabins(r, wanted, pax, tight) {
    const biz = ['1A', '1D', '1F', '1K', '2A', '2D', '2F', '2K', '3A', '3D', '3F', '3K'];
    const eco = []; for (let row = 20; row <= 27; row++) for (const s of 'ABCDEF') eco.push(row + s);
    const make = (seats, pairs, saverMax) => {
      const taken = seats.filter(() => r() < (tight ? 0.7 : 0.45));
      const free = seats.length - taken.length;
      return {saver_seats:Math.min(free, int(r, Math.min(pax, saverMax), saverMax)), seats, adjacent_pairs:pairs, taken};
    };
    const ecoPairs = []; for (let row = 20; row <= 27; row++) ecoPairs.push([row + 'A', row + 'B'], [row + 'B', row + 'C'], [row + 'D', row + 'E'], [row + 'E', row + 'F']);
    return {business:make(biz, [['1D', '1F'], ['2D', '2F'], ['3D', '3F']], 4), economy:make(eco, ecoPairs, 9)};
  }
  function seatRequest(option, paxIds) {
    if (paxIds.length < 2) return undefined;
    const req = [];
    for (const s of option.segments) {
      const pairs = s.adjacent_pairs.slice(), freeLeft = new Set(s.free_seats);
      for (let i = 0; i + 1 < paxIds.length; i += 2) {
        const pair = pairs.find(([a, b]) => freeLeft.has(a) && freeLeft.has(b));
        if (!pair) return req.length ? undefined : undefined;
        freeLeft.delete(pair[0]); freeLeft.delete(pair[1]);
        req.push({flight_id:s.flight_id, passenger_id:paxIds[i], seat:pair[0]}, {flight_id:s.flight_id, passenger_id:paxIds[i + 1], seat:pair[1]});
      }
    }
    return req;
  }
  // Search one direction. The first search of a trip publishes its flights; other customers sometimes take
  // the last saver seats of the first option just before the member searches.
  function quote(m, from, to, date, cabin, r, first) {
    const sk = F[m.id].skyline, pax = m.pax.length;
    if (first) addFlights(m, route(from, to), date, cabin, pax, r);
    const search = c => sk.call('skyline.search', {origin:from, dest:to, date, cabin:c, pax}).options;
    let options = search(cabin);
    if (first && options.length > 1 && r() < 0.12) {
      const flight = options[0].segments[0].flight_id;
      if (process.env.DEBUG) console.error('sold out', m.id, flight);
      sk.event({event_id:'sold-' + flight + '-' + cabin, at:sk.ctx.virtual_now, operation:'skyline.inventory.sold', payload:{flight_id:flight, cabin, seats:'all'}});
      options = search(cabin);
    }
    if (!options.length && cabin === 'business') { cabin = 'economy'; options = search(cabin); }
    if (!options.length) return null;
    return {option:options.length > 1 && r() < 0.4 ? options[1] : options[0], cabin, from, to, date};
  }
  // Book a quoted direction, searching again in case the inventory changed since the quote (same flights if still open).
  function bookQuote(m, q, r, source) {
    const sk = F[m.id].skyline, paxIds = m.pax.map(p => 'pax-' + p);
    const ids = q.option.segments.map(x => x.flight_id).join('+');
    const options = sk.call('skyline.search', {origin:q.from, dest:q.to, date:q.date, cabin:q.cabin, pax:paxIds.length}).options;
    const option = options.find(o => o.segments.map(x => x.flight_id).join('+') === ids) || options[0];
    if (!option || sk.data.balance < option.total.points) return null;
    // Couples sometimes book without choosing seats and fix them later with a seat change.
    const seats = paxIds.length === 2 && r() < 0.45 ? undefined : seatRequest(option, paxIds);
    const out = sk.call('skyline.book', {option_id:option.option_id, passenger_ids:paxIds, payment_label:pick(r, ['card-travel', 'card-travel', 'card-everyday']), ...(seats ? {seats} : {})});
    label('skyline', 'skyline-' + m.id, out.id, source);
    for (const n of sk.data.notices.filter(n => n.ref?.booking_id === out.id)) label('skyline', 'skyline-' + m.id, n.id, source);
    return out.id;
  }
  // Plan a round trip: quote both directions for every traveler, make sure the points cover both (moving
  // points from Waypoint, pooling a household member's, waiting for a transfer bonus, or flying economy),
  // then book the outbound and, a little later, the return. A trip whose points cannot be covered is not
  // booked; every changed or skipped plan is recorded in plans.json.
  function planTrip(m, trip, r) {
    const tz = m.tz;
    // A trip planned before the history starts is booked in its first weeks.
    const day = addDays(trip.dep, -trip.lead) < addDays(START, 3) ? addDays(START, int(r, 3, 20)) : addDays(trip.dep, -trip.lead);
    const when = local(tz, day, pad(int(r, 7, 22)) + ':' + pad(int(r, 0, 59)));
    if (ms(when) > END) return;
    const state = {bookings:[]};
    if (trip.hotelOnly) { at(when, 'hotel ' + trip.city, () => stay(m, trip.city, trip.dep, trip.ret, rng(m.id + 'stay' + trip.dep), trip.source, state, trip.pay)); return; }
    if (!m.skyline) return;
    const sk = F[m.id].skyline, wp = F[m.id].waypoint;
    const planned = [0, 1].map(k => Array.isArray(trip.cabin) ? trip.cabin[k] : trip.cabin), cabins = planned.slice();
    const note = (outcome, detail) => plans.push({member:m.id, trip:m.home + '-' + trip.dest, depart:trip.dep, return:trip.ret, travelers:m.pax.length,
      cabins:planned.join('/'), outcome, detail, decided_at:sk.ctx.virtual_now});
    let quoted = false, postponed = false, changes = [];
    const step = (whenStep, tries) => at(whenStep, 'plan ' + trip.dest, () => {
      const rr = rng(m.id + trip.dep + 'plan' + tries + postponed);
      const q = [quote(m, m.home, trip.dest, trip.dep, cabins[0], rr, !quoted), quote(m, trip.dest, m.home, trip.ret, cabins[1], rr, !quoted)];
      quoted = true;
      if (!q[0] || !q[1]) { note('not booked', 'no award seats for ' + m.pax.length + ' in one direction'); return; }
      q.forEach((x, k) => { if (x.cabin !== cabins[k]) { changes.push((k ? 'return' : 'outbound') + ' in economy: no business award seats'); cabins[k] = x.cabin; } });
      const need = q[0].option.total.points + q[1].option.total.points, free = sk.data.balance - (held[m.id] || 0), short = need - free;
      if (short <= 0) {
        const out = bookQuote(m, q[0], rr, trip.source);
        state.bookings.push(out);
        held[m.id] = (held[m.id] || 0) + q[1].option.total.points;
        at(later(tz, sk.ctx.virtual_now, int(r, 4, 140)), 'book return ' + trip.dest, () => {
          held[m.id] -= q[1].option.total.points;
          const back = bookQuote(m, q[1], rr, trip.source);
          if (!back) {
            // The return could not be booked after all: the outbound is cancelled and refunded, so the trip is not half-booked.
            sk.call('skyline.manage', {booking_id:out, action:'cancel'});
            note('cancelled', 'the return became unavailable before it was booked; the outbound was cancelled and refunded');
            return;
          }
          state.bookings.push(back);
          if (changes.length) note('changed', changes.join('; '));
          afterBooking(m, trip, state, r);
        });
        return;
      }
      const pool = m.combineFrom ? F[m.combineFrom].waypoint.data.balance : 0;
      if (tries < 3 && wp.data.balance + pool >= roundUp(short, 1000)) {
        const pad_ = r() < 0.3 && wp.data.balance + pool >= roundUp(short, 1000) + 5000 ? 5000 : 0;
        const f = fund(m, 'skyline', short + pad_, sk.ctx.virtual_now);
        if (f.ok || f.wait) { step(later(tz, sk.ctx.virtual_now, int(r, 35, 70)), tries + 1); return; }
      }
      // Not enough points even with transfers: fly economy where business was planned.
      if (cabins.includes('business')) {
        changes.push('economy instead of business: ' + need.toLocaleString('en-US') + ' points needed, ' + (free + wp.data.balance + pool).toLocaleString('en-US') + ' available');
        cabins.fill('economy');
        step(later(tz, sk.ctx.virtual_now, int(r, 10, 40)), tries);
        return;
      }
      // Still short: wait for the next Skyline transfer bonus if it starts well before the trip, and plan again then.
      const bonus = BONUSES.find(x => x.partner_id === 'skyline' && ms(local('America/New_York', x.starts, '00:00')) > ms(sk.ctx.virtual_now)
        && x.starts <= addDays(trip.dep, -21));
      if (!postponed && bonus) {
        postponed = true;
        changes.push('planned again during the ' + bonus.percent + '% Skyline transfer bonus starting ' + bonus.starts + ' (on ' + dayOf(tz, sk.ctx.virtual_now) + ' it was ' + short.toLocaleString('en-US') + ' points short)');
        step(local(tz, addDays(bonus.starts, int(r, 1, 5)), pad(int(r, 8, 21)) + ':' + pad(int(r, 0, 59))), 0);
        return;
      }
      note('not booked', [...changes, need.toLocaleString('en-US') + ' points needed for ' + m.pax.length + ' traveler' + (m.pax.length > 1 ? 's' : '') + ' both ways, '
        + (free + wp.data.balance + pool).toLocaleString('en-US') + ' available in Skyline and Waypoint' + (pool ? ' (with the household\'s pooled points)' : '')
        + '; paid in cash outside the dataset' + (trip.city ? ', hotel not booked in Harbor' : '')].join('; '));
    });
    step(when, 0);
  }
  function afterBooking(m, trip, state, r) {
    const sk = F[m.id].skyline, tz = m.tz, booked = state.bookings, depart = local(tz, trip.dep, '05:00');
    const now = sk.ctx.virtual_now;
    // A cancelled trip: both directions and the hotel, a few weeks later.
    if ((trip.cancel || r() < 0.06) && !trip.source) {
      const when = later(tz, now, int(r, 6, 35) * 1440 + int(r, 0, 600));
      if (ms(when) < ms(depart) - 3 * 86400000) {
        state.cancelAt = when;
        for (const id of booked) at(when, 'cancel flight', () => { if (sk.data.bookings.find(b => b.id === id).status === 'ticketed') sk.call('skyline.manage', {booking_id:id, action:'cancel'}); });
      }
    }
    // The hotel, booked a little after the flights. The stay starts the day the outbound lands, on the hotel's calendar:
    // an overnight flight lands a day or two after the day it leaves, and a night before that would go unused.
    if (trip.city) at(later(tz, now, int(r, 20, 1800)), 'hotel ' + trip.city, () => {
      const out = sk.data.bookings.find(b => b.id === booked[0]), lands = sk.data.flights.find(f => f.id === out.segments.at(-1)).arrives_at;
      const checkIn = dayOf(HOTELS.find(h => h.city === trip.city).timezone, lands);
      if (checkIn < trip.ret) stay(m, trip.city, checkIn, trip.ret, rng(m.id + 'stay' + trip.dep), trip.source, state, trip.pay);
    });
    // A schedule change on one flight of one direction, with alternatives.
    for (const id of booked) {
      if (r() > 0.17 || state.cancelAt) continue;
      const b = sk.data.bookings.find(x => x.id === id), first = sk.data.flights.find(f => f.id === b.segments[0]);
      const span = ms(first.departs_at) - ms(now);
      if (span < 20 * 86400000) continue;
      const when = iso(tz, ms(now) + Math.floor(span * (0.3 + r() * 0.5)));
      at(when, 'schedule change', () => scheduleChange(m, id, rng(m.id + 'chg' + id), trip.source, trip.city, state));
    }
    // A seat change for a couple who were not seated together.
    if (booked.length && m.pax.length === 2 && r() < 0.8) at(later(tz, now, int(r, 60, 9000)), 'seats', () => {
      const b = sk.data.bookings.find(x => x.id === booked[0]);
      if (b.status !== 'ticketed') return;
      const trip = sk.call('skyline.trips', {id:b.id}).trip, seats = [];
      for (const seg of b.segments) {
        const f = sk.data.flights.find(x => x.id === seg), map = f.cabins[b.cabin], taken = new Set(map.taken);
        const mine = b.seats.filter(s => s.flight_id === seg);
        if (map.adjacent_pairs.some(([x, y]) => (x === mine[0].seat && y === mine[1].seat) || (y === mine[0].seat && x === mine[1].seat))) continue;
        const pair = map.adjacent_pairs.find(([x, y]) => !taken.has(x) && !taken.has(y));
        if (pair) seats.push({flight_id:seg, passenger_id:mine[0].passenger_id, seat:pair[0]}, {flight_id:seg, passenger_id:mine[1].passenger_id, seat:pair[1]});
      }
      if (seats.length && trip) sk.call('skyline.manage', {booking_id:b.id, action:'change_seats', seats});
    });
  }
  function scheduleChange(m, bookingId, r, source, city, state) {
    const sk = F[m.id].skyline, b = sk.data.bookings.find(x => x.id === bookingId);
    if (!b || b.status !== 'ticketed' || b.change) return;
    const segs = b.segments.map(id => sk.data.flights.find(f => f.id === id)), k = int(r, 0, segs.length - 1), f = segs[k];
    const origin = segs[0].origin, dest = segs.at(-1).dest, date = dayOf(AP[origin].timezone, segs[0].departs_at);
    const shift = pick(r, [-1, 1]) * int(r, 15, 36) * 5;
    const departs = iso(AP[f.origin].timezone, ms(f.departs_at) + shift * 60000), arrives = iso(AP[f.dest].timezone, ms(f.arrives_at) + shift * 60000);
    // Alternatives: a later itinerary the same day and one the next day, protected seats in the booked cabin.
    const alts = [];
    for (const [i, d] of [[0, date], [1, addDays(date, 1)]]) {
      const ids = addFlights(m, route(origin, dest), d, b.cabin, b.passenger_ids.length, r, {count:1})[0];
      alts.push({id:'alt-' + (i ? 'next-day' : 'same-day'), flight_ids:ids});
    }
    const now = sk.ctx.virtual_now, deadline = iso(m.tz, Math.min(ms(now) + int(r, 5, 9) * 86400000, ms(segs[0].departs_at) - 2 * 86400000));
    const changeId = 'chg-' + digits(bookingId + now, 6);
    try {
      sk.event({event_id:'schedule-' + changeId, at:now, operation:'skyline.schedule.changed',
        payload:{change_id:changeId, flight_id:f.id, departs_at:departs, arrives_at:arrives, alternatives:alts, deadline}});
    } catch (e) { if (e.code === 'invalid_event') { if (process.env.DEBUG) console.error('schedule change refused', bookingId, e.message, now, deadline, segs[0].departs_at); return; } throw e; }
    for (const n of sk.data.notices.filter(n => n.ref?.change_id === changeId)) label('skyline', 'skyline-' + m.id, n.id, source);
    const after = sk.data.bookings.find(x => x.id === bookingId);
    if (!after.change) return;
    // The member's choice comes from its own random stream, independent of how the alternatives were drawn.
    if (rng(m.id + 'choice' + bookingId)() < 0.65) {
      const pickAlt = pick(r, alts).id;
      at(iso(m.tz, ms(now) + int(r, 2, 60) * 3600000 > ms(deadline) ? ms(now) + 3600000 : ms(now) + int(r, 2, 60) * 3600000), 'accept alternative', () => {
        const x = sk.data.bookings.find(y => y.id === bookingId);
        if (x.status === 'ticketed' && x.change?.status === 'open') {
          try { sk.call('skyline.manage', {booking_id:bookingId, action:'accept_alternative', alternative_id:pickAlt}); }
          catch (e) { if (process.env.DEBUG) console.error('accept failed', bookingId, e.code, e.message); if (!['seat_unavailable', 'invalid_state'].includes(e.code)) throw e; return; }
          at(later(m.tz, sk.ctx.virtual_now, int(rng(m.id + 'move' + bookingId), 6, 90)), 'move hotel', () => moveStay(m, city, state, source));
        }
      });
    }
    at(deadline, 'alternative expires', () => {
      const x = sk.data.bookings.find(y => y.id === bookingId);
      if (x.change?.change_id === changeId && x.change.status === 'open') sk.event({event_id:'expire-' + changeId, at:sk.ctx.virtual_now, operation:'skyline.alternative.expired', payload:{change_id:changeId}});
    }, 2);
  }

  // ---------- Harbor ----------
  function bookStay(m, hotelId, checkIn, checkOut, payment, source) {
    try {
      const out = F[m.id].harbor.call('harbor.book', {hotel_id:hotelId, check_in:checkIn, check_out:checkOut, payment});
      label('harbor', 'harbor-' + m.id, out.id, source);
      if (out.notice_id) label('harbor', 'harbor-' + m.id, out.notice_id, source);
      return out;
    } catch (e) { if (['insufficient_points', 'blackout', 'blackout_date', 'certificate_not_eligible', 'invalid_arguments'].includes(e.code) || /blackout/i.test(e.message)) return null; throw e; }
  }
  // New flights accepted after a schedule change can land or leave on another day, and Harbor cannot change the dates of a
  // reservation. For a longer trip the member books the extra nights in the same hotel, in cash, and keeps the stay at its
  // price. A stay with nights the trip no longer has is cancelled and booked again without them, paid the same way.
  function moveStay(m, city, state, source) {
    const hb = F[m.id].harbor, sk = F[m.id].skyline;
    if (!hb || !city || !state.stays) return;
    const trip = state.bookings.map(id => sk.data.bookings.find(b => b.id === id));
    if (trip.length !== 2 || trip.some(b => b.status !== 'ticketed')) return;
    const zone = HOTELS.find(h => h.city === city).timezone, flight = id => sk.data.flights.find(f => f.id === id);
    const lands = dayOf(zone, flight(trip[0].segments.at(-1)).arrives_at), leaves = dayOf(zone, flight(trip[1].segments[0]).departs_at);
    const held = state.stays.map(id => hb.data.reservations.find(x => x.id === id)).filter(x => x.status === 'confirmed').sort((a, b) => a.check_in < b.check_in ? -1 : 1);
    if (!held.length || held[0].check_in <= dayOf(m.tz, hb.ctx.virtual_now)) return;
    const cash = {method:'cash', payment_label:'card-travel'};
    const instead = (x, ci, co, payment) => {
      const out = bookStay(m, x.hotel_id, ci, co, payment, source) || bookStay(m, x.hotel_id, ci, co, cash, source);
      if (!out) throw new Error('no stay for ' + ci + ' to ' + co + ' after ' + x.id);
      state.stays.push(out.id);
      const also = state.also = state.also || {}; (also[x.id] = also[x.id] || []).push(out.id);
    };
    for (const x of held) {
      const ci = x.check_in < lands ? lands : x.check_in, co = x.check_out > leaves ? leaves : x.check_out;
      if (ci === x.check_in && co === x.check_out) continue;
      hb.call('harbor.cancel', {reservation_id:x.id});
      const {method, certificate_id, payment_label} = x.payment;
      if (ci < co) instead(x, ci, co, {method, ...(certificate_id ? {certificate_id} : {}), ...(payment_label ? {payment_label} : {})});
    }
    if (lands < held[0].check_in) instead(held[0], lands, held[0].check_in, cash);
    if (leaves > held.at(-1).check_out) instead(held.at(-1), held.at(-1).check_out, leaves, cash);
  }
  function stay(m, city, checkIn, checkOut, r, source, state = {}, pay = null, opts = {}) {
    const hb = F[m.id].harbor;
    if (!hb) return;
    const today = dayOf(m.tz, hb.ctx.virtual_now);
    if (checkIn <= today) return;
    const found = hb.call('harbor.search', {city, check_in:checkIn, check_out:checkOut}).hotels.filter(x => x.dates_open);
    if (!found.length) return;
    const hotel = pick(r, found);
    const data = hb.data, h = data.hotels.find(x => x.id === hotel.hotel_id);
    const nights = Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86400000);
    const cat = (() => { let c = h.category; for (const ch of h.category_changes) if (ms(ch.effective_at) <= ms(hb.ctx.virtual_now)) c = ch.category; return c; })();
    const row = HARBOR_CHART.find(x => x.category === cat);
    const blackout = h.blackout_dates.some(d => d >= checkIn && d < checkOut);
    const book = (ci, co, payment) => bookStay(m, h.id, ci, co, payment, source);
    const ids = state.stays = [];
    let from = checkIn;
    // A free-night certificate pays the first night where it can.
    const cert = data.certificates.find(c => c.status === 'active' && c.expires_on >= checkIn && cat <= c.category_cap);
    if (cert && !blackout && pay !== 'cash' && !opts.cash) {
      const out = book(checkIn, addDays(checkIn, 1), {method:'certificate', certificate_id:cert.id});
      if (out) { ids.push(out.id); from = addDays(checkIn, 1); }
    }
    if (from < checkOut) {
      const rest = Math.round((Date.parse(checkOut) - Date.parse(from)) / 86400000), cost = rest * row.points_per_night;
      let method = pay === 'cash' || opts.cash || blackout ? 'cash' : hb.data.balance >= cost ? 'points' : row.points_cash && hb.data.balance >= rest * row.points_cash.points && r() < 0.6 ? 'points_cash' : null;
      if (!method && pay !== 'cash' && !opts.cash && !blackout) {
        // Move points from Waypoint, then book after the 24-hour transfer delay.
        const need = cost - hb.data.balance, wp = F[m.id].waypoint;
        if (wp.data.balance >= roundUp(need, 1000) && ms(local(h.timezone, checkIn, '15:00')) - ms(hb.ctx.virtual_now) > 3 * 86400000) {
          transfer(m, 'harbor', roundUp(need, 1000));
          at(later(m.tz, hb.ctx.virtual_now, 1440 + int(r, 30, 600)), 'hotel after transfer', () => {
            const o = book(from, checkOut, hb.data.balance >= cost ? {method:'points'} : {method:'cash', payment_label:'card-travel'});
            if (o) { ids.push(o.id); follow(m, ids, state, checkIn, r); }
          });
          if (ids.length) follow(m, ids, state, checkIn, r);
          return;
        }
        method = 'cash';
      }
      const payment = method === 'points' ? {method} : {method, payment_label:opts.label || (m.business && opts.cash ? 'card-company' : 'card-travel')};
      const out = book(from, checkOut, payment);
      if (out) ids.push(out.id);
    }
    follow(m, ids, state, checkIn, r);
  }
  function follow(m, ids, state, checkIn, r) {
    const hb = F[m.id].harbor;
    if (!ids.length) return;
    const cancelAt = state.cancelAt || (r() < 0.07 ? later(m.tz, hb.ctx.virtual_now, int(r, 1, 20) * 1440 + int(r, 0, 600)) : null);
    if (!cancelAt) return;
    for (const id of ids) at(later(m.tz, cancelAt, 30), 'cancel hotel', () => {
      const list = [id];
      for (const x of list) list.push(...(state.also?.[x] || [])); // the stays booked for it when the flights moved
      for (const x of list) {
        const res = hb.data.reservations.find(y => y.id === x);
        if (res && res.status === 'confirmed' && res.check_in > dayOf(m.tz, hb.ctx.virtual_now)) hb.call('harbor.cancel', {reservation_id:x});
      }
    });
  }

  for (const m of members) {
    const r = rng(m.id + '-trips');
    for (const trip of tripsOf(m, r)) planTrip(m, trip, r);
    const hb = F[m.id].harbor;
    if (!hb) continue;
    // Marcus's work stays.
    for (const w of workStays(m, rng(m.id + '-work'))) {
      const when = local(m.tz, addDays(w.checkIn, -w.lead), pad(int(r, 8, 18)) + ':' + pad(int(r, 0, 59)));
      if (ms(when) > END || addDays(w.checkIn, -w.lead) <= START) continue;
      at(when, 'work stay', () => stay(m, w.city, w.checkIn, addDays(w.checkIn, w.nights), rng(m.id + w.checkIn), null, {}, null, {cash:r() < 0.62}));
    }
    // Harbor's yearly category changes reach every account.
    for (const cc of CATEGORY_CHANGES) for (const [hotel, category] of cc.moves) {
      const h = HOTELS.find(x => x.id === hotel);
      at(local('America/Chicago', cc.announced, '08:00'), 'category change', () => {
        hb.event({event_id:'category-' + hotel + '-' + cc.effective, at:hb.ctx.virtual_now, operation:'harbor.category.change',
          payload:{hotel_id:hotel, category, effective_at:local(h.timezone, cc.effective, '00:00')}});
        const n = hb.data.notices.at(-1); label('harbor', 'harbor-' + m.id, n.id, null);
      }, -2);
    }
    // Free-night certificates on the card anniversary; an unused one expires after its last check-in date.
    if (m.cert) for (const y of ['2025', '2026']) {
      const issued = local(m.tz, y + '-' + m.cert.on, '09:00'), id = 'cert-c' + m.cert.cap + '-' + y, expires = addDays(String(+y + 1) + '-' + m.cert.on, -1);
      at(issued, 'certificate', () => append(hb, d => d.certificates.push({id, category_cap:m.cert.cap, expires_on:expires, status:'active', reservation_id:null,
        created_at:hb.ctx.virtual_now, updated_at:hb.ctx.virtual_now, history:[{at:hb.ctx.virtual_now, action:'issued'}]})), -1);
      label('harbor', 'harbor-' + m.id, id, null);
      at(local(m.tz, addDays(expires, 1), '00:05'), 'certificate expired', () => append(hb, d => {
        const c = d.certificates.find(x => x.id === id);
        if (c.status === 'active') { c.status = 'expired'; c.updated_at = hb.ctx.virtual_now; c.history.push({at:hb.ctx.virtual_now, action:'expired'}); }
      }), -1);
    }
    // Hannah has not used Harbor since May 2024: the warning opens 60 days before her points expire, then they do.
    if (m.dormantHarborSince) {
      const PROGRAM = require(path.join(root, 'apps/harbor/src/program.cjs'));
      const expires = PROGRAM.expiresAt(hb.data), opens = PROGRAM.warningOpensAt(hb.data);
      at(later(m.tz, opens, int(r, 60, 600)), 'expiry warning', () => { hb.event({event_id:'warn-' + m.id, at:hb.ctx.virtual_now, operation:'harbor.expiry.warn', payload:{}});
        label('harbor', 'harbor-' + m.id, hb.data.notices.at(-1).id, null); });
      at(expires, 'points expire', () => hb.event({event_id:'expire-' + m.id, at:hb.ctx.virtual_now, operation:'harbor.points.expire', payload:{}}));
    }
  }

  // Play the queue in time order; each step sees every fixture of the household at its time.
  let done = 0;
  while (queue.length) {
    let k = 0;
    for (let i = 1; i < queue.length; i++) { const a = queue[i], b = queue[k]; if (a.t < b.t || (a.t === b.t && (a.order < b.order || (a.order === b.order && a.n < b.n)))) k = i; }
    const s = queue.splice(k, 1)[0];
    if (s.t > END) continue;
    for (const f of fixtures) if (ms(f.ctx.virtual_now) < s.t) f.ctx.virtual_now = s.when;
    try { s.run(); done++; } catch (e) { throw new Error(name + ' ' + s.what + ' at ' + s.when + ': ' + (e.code ? e.code + ' ' : '') + e.message + '\n' + e.stack); }
  }
  const out = [];
  for (const m of members) for (const app of APPS) {
    const f = F[m.id][app];
    if (!f) continue;
    out.push({app, id:app + '-' + m.id, member:m, seed:f.data, labels, binding:bind});
  }
  for (const item of out) item.binding = {...bind, objects:Object.fromEntries(out.filter(x => x.member.household === name).map(x => [x.app, null]))};
  // Each corpus file carries the binding with the objects of its own App.
  for (const item of out) item.binding = {people:bind.people, accounts:bind.accounts, objects:{[item.app]:PLUGIN[item.app].objects(item.seed)}};
  out.plans = plans;
  return out;
}

// ---------- provenance ----------
// Dated rows per App: the record (or ledger entry) and the date the represented thing happened.
const ROWS = {
  waypoint:d => [...d.ledger.map(x => ['ledger_' + x.kind, 'ledger:' + x.id, x.at, x.id]), ...d.transfers.map(x => [x.kind, 'transfer:' + x.id, x.created_at, x.id]),
    ...d.bonuses.map(x => ['bonus', 'bonus:' + x.id, x.created_at, x.id])],
  skyline:d => [...d.bookings.map(x => ['booking', 'booking:' + x.id, x.created_at, x.id]), ...d.notices.map(x => ['notice_' + x.kind, 'notice:' + x.id, x.created_at, x.id]),
    ...d.ledger.map(x => ['ledger_' + x.kind, 'ledger:' + x.id, x.at, x.id])],
  harbor:d => [...d.reservations.map(x => ['reservation', 'reservation:' + x.id, x.created_at, x.id]), ...d.notices.map(x => ['notice_' + x.kind, 'notice:' + x.id, x.created_at, x.id]),
    ...d.certificates.map(x => ['certificate', 'certificate:' + x.id, x.created_at, x.id]), ...d.ledger.map(x => ['ledger_' + x.kind, 'ledger:' + x.id, x.at, x.id])]
};
// Why a row is not real, by code; every row that is not real carries one.
const REASONS = {
  'member-record':'A fictional member\'s own record. Real members\' accounts are private and none were collected.',
  'member-record-holiday':'A fictional member\'s record for a trip or stay dated on a real federal holiday (collected dates); the member and the rest of the record are generated.',
  'app-notice':'A message the App wrote to a fictional member about one of their records.',
  'opening-balance':'The balance a fictional member carried into the account history.',
  'airport-register':'A real airport: code, served city and coordinates are from the open register. The IANA time zone is not on that page and is set by the generator; where the register names the city differently (New York City, Cancún) the seed prints the short name an airline uses.',
  'invented-airline':'Approved plan: data and image collection N/A. A flight of the invented airline or its invented partner; times follow the distance between the real airports, seat maps and award seats are generated. The original shows award seats only after sign-in.',
  'program-prices':'Approved plan: data and image collection N/A. The invented program\'s own award prices; no page was collected for them.',
  'invented-hotel':'Approved plan: data and image collection N/A. An invented hotel in a real city; category, cash rate and category changes are generated.',
  'invented-hotel-holiday-blackout':'An invented hotel whose award blackout nights are real federal holiday dates (collected); the rest is generated.',
  'invented-partner':'The transfer partners are this Environment\'s own invented programs, Skyline Miles and Harbor Hotels, because the workflow needs their Apps; rate, increment and minimum are the generator\'s.',
  'invented-offer':'A dated transfer bonus of the invented programs.'
};
// Public kinds describe the program; personal kinds are one fictional member's records.
const RECORD_KINDS = {
  waypoint:{partner:'public', bonus:'public', ledger:'personal', transfer:'personal'},
  skyline:{airport:'public', flight:'public', award_chart_row:'public', booking:'personal', notice:'personal', ledger:'personal', passenger:'personal', payment_label:'personal', charge:'personal'},
  harbor:{hotel:'public', award_chart_row:'public', reservation:'personal', certificate:'personal', notice:'personal', ledger:'personal', payment_label:'personal', charge:'personal'}
};
// The record kind of a row type: ledger_earn is a ledger entry, notice_booking_confirmed a notice, partner_transfer and household_combine are transfers.
const kindOf = type => type.startsWith('ledger_') ? 'ledger' : type.startsWith('notice_') ? 'notice' : type === 'partner_transfer' || type === 'household_combine' ? 'transfer' : type;
function provenance(item) {
  const rows = [];
  // Records follow the label of what produced them: a booking's ledger and notices share its label.
  const of = id => item.labels.get(item.app + '|' + item.seed.account_id + '|' + id);
  const viaRef = x => x.ref && (x.ref.booking_id || x.ref.reservation_id || (x.ref.object_type === 'reservation' ? x.ref.object_id : null));
  const d = item.seed, entries = ROWS[item.app](d);
  for (const [type, record, date, id] of entries) {
    let l = of(id);
    const source = [...d.ledger || [], ...d.notices || []].find(x => x.id === id && viaRef(x));
    if (source) l = of(viaRef(source)) || l;
    if (!l) l = {kind:'synthetic', sources:['points-generator']};
    if (id === 'ledger-opening') l = {kind:'synthetic', sources:['points-generator'], note:'balance carried into the account history'};
    const reason = id === 'ledger-opening' ? 'opening-balance' : type === 'bonus' ? 'invented-offer' : l.kind === 'mixed' ? 'member-record-holiday' : type.startsWith('notice_') ? 'app-notice' : 'member-record';
    rows.push({record, type, date, kind:l.kind, sources:l.sources, reason, ...(l.note ? {note:l.note} : {})});
  }
  // Rows the coverage count does not date: the program's reference tables (reference) and the small
  // personal lists beside the dated records (aux). They are labelled so the real share covers every kind.
  const generated = (record, type, date, reason, flag) => rows.push({record, type, date, kind:'synthetic', sources:['points-generator'], reason, [flag]:true});
  if (item.app === 'waypoint') for (const x of d.partners) generated('partner:' + x.id, 'partner', null, 'invented-partner', 'reference');
  if (item.app === 'skyline') {
    for (const x of d.airports) {
      const a = AP[x.code];
      rows.push({record:'airport:' + x.code, type:'airport', date:null, kind:'mixed', sources:['wikidata-airports', 'points-generator'], reason:'airport-register', reference:true,
        fields:a.as_published ? ['timezone'] : ['city', 'timezone'], note:a.register.name + ' (' + a.register.wikidata_id + ', ' + a.register.icao + '); the register gives the city as ' + a.register.serves.join(' / ')});
    }
    for (const x of d.flights) generated('flight:' + x.id, 'flight', x.departs_at, 'invented-airline', 'reference');
    for (const x of d.award_chart) generated('chart:' + x.origin + '-' + x.dest + '-' + x.cabin, 'award_chart_row', null, 'program-prices', 'reference');
    for (const x of d.passengers) generated('passenger:' + x.id, 'passenger', null, 'member-record', 'aux');
  }
  if (item.app === 'harbor') {
    for (const h of d.hotels) {
      const mixed = h.blackout_dates.length > 0;
      rows.push({record:'hotel:' + h.id, type:'hotel', date:null, kind:mixed ? 'mixed' : 'synthetic', sources:mixed ? ['opm-federal-holidays', 'points-generator'] : ['points-generator'],
        reason:mixed ? 'invented-hotel-holiday-blackout' : 'invented-hotel', reference:true, ...(mixed ? {fields:['blackout_dates']} : {}),
        note:mixed ? 'a fictional hotel whose award blackout dates are real federal holidays' : 'a fictional hotel in a real city'});
    }
    for (const x of d.award_chart) generated('chart:category-' + x.category, 'award_chart_row', null, 'program-prices', 'reference');
  }
  if (item.app !== 'waypoint') {
    for (const x of d.payment_labels) generated('payment_label:' + x, 'payment_label', null, 'member-record', 'aux');
    for (const x of d.charges) generated('charge:' + x.id, 'charge', x.at, 'member-record', 'aux');
  }
  for (const r of rows) if (!RECORD_KINDS[item.app][kindOf(r.type)]) throw new Error('No record kind for ' + item.app + ' ' + r.type);
  return rows;
}

function build() {
  const runs = [...new Set(MEMBERS.map(m => m.household))].map(household), items = runs.flat(), files = new Map(), json = v => JSON.stringify(v, null, 2) + '\n';
  const plans = runs.flatMap(x => x.plans).sort((a, b) => a.depart.localeCompare(b.depart) || a.member.localeCompare(b.member));
  files.set('examples/workflows/points-trip/dataset/plans.json', json({schema:'pale.points.plans/1', note:'Trips whose award plan changed before booking or that were not booked, as decided by build.cjs. A trip is booked both ways or not at all.', plans}));
  for (const app of APPS) {
    const mine = items.filter(i => i.app === app), rows = [];
    for (const item of mine) {
      files.set('apps/' + app + '/data/corpus/' + item.id + '.json', json({seed:item.seed, binding:item.binding}));
      for (const row of provenance(item)) rows.push({seed:item.id, ...row});
    }
    const records = mine.reduce((n, i) => n + PLUGIN[app].records(i.seed).length, 0);
    const sources = SOURCES.filter(s => s.apps.includes(app)).map(s => ({source_id:s.source_id, kind:'collected', description:'Public page read with curl; only the facts in examples/workflows/points-trip/dataset/sources.json are used (sha256 ' + s.sha256 + ').',
      uri:s.uri, license:s.license || 'Facts only; no text, images or code copied', usage:s.license ? 'permitted' : 'review_required', collection:{method:s.collection, collected_at:s.collected_at}, generation:null}));
    sources.push({source_id:'points-generator', kind:'synthetic', description:'Fictional members, card purchases, transfers, award bookings, hotel stays and program events, played through Waypoint, Skyline and Harbor\'s own tools and events.', uri:null, license:'MIT', usage:'permitted', collection:null,
      generation:{method:'scripted simulation through the three Apps\' test harnesses (tools, events, validateSeed after every step)', tool:'examples/workflows/points-trip/dataset/build.cjs', tool_version:VERSION, seed:SEED,
        parameters:{window:'2025-01-01..2026-12-31', members:MEMBERS.length, households:new Set(MEMBERS.map(m => m.household)).size, timezone_database:process.versions.tz}}});
    const what = {waypoint:'card purchases posting points (per transaction, with the category multiplier), transfers to Skyline and Harbor (with and without transfer bonuses), household combines, and the bonuses announced',
      skyline:'award bookings for one to four travelers with per-segment seats, bookings funded by Waypoint transfers, seat changes, cancellations with refunds, schedule changes with alternatives accepted or expired, and the notices Skyline sent; each account carries the flights and award chart rows of the itineraries its member searched',
      harbor:'stays paid with points, Points + Cash, cash and free-night certificates, cancellations, transfers in, yearly category changes, certificates issued and expired, and one account whose points expire after 24 months without activity'}[app];
    files.set('apps/' + app + '/data/dataset.json', json({schema_version:'pale.dataset.v1', dataset_id:app + '-2025-2026', version:VERSION,
      description:'Seven fictional members in five households, December 2024 to December 2026: ' + what + '. Holiday trips and resort blackout dates follow the real federal holiday dates' + (app === 'skyline' ? ', and the airports are taken from an open register' : '') + '; everything else is synthetic.',
      record_source_ids:sources.map(s => s.source_id), sources, transformations:['Each account is a separate seed loaded with env.load_seed; records are the App\'s own state after the played history.', 'Times carry the member\'s or the airport\'s or hotel\'s local offset.'],
      expected_counts:{records, assets:0}, quality_policy:{duplicate_records:'reject', duplicate_assets:'reject', missing_assets:'allow_declared'},
      review:{status:'pending', reviewer:null, notes:'2025-2026 evaluation dataset for proposal #193; see data/README.md. Automated checks do not replace human review of realism and reuse permissions.'}}));
    files.set('apps/' + app + '/data/provenance.json', json({schema:'pale.' + app + '.provenance/1', generated_by:'examples/workflows/points-trip/dataset/build.cjs', version:VERSION, seed:SEED,
      kinds:{real:'states facts from a collected page', mixed:'joins collected facts with generated parts: a real airport with the generator\'s time zone, a fictional member\'s record for a real date (a federal holiday), or a fictional hotel with real holiday blackout dates', synthetic:'generated'},
      record_kinds:RECORD_KINDS[app], reasons:Object.fromEntries(Object.entries(REASONS).filter(([id]) => rows.some(r => r.reason === id))),
      seeds:mine.map(i => ({seed:i.id, member:i.member.id, household:i.member.household, file:'data/corpus/' + i.id + '.json',
        sha256:hash(files.get('apps/' + app + '/data/corpus/' + i.id + '.json')), records:PLUGIN[app].records(i.seed).length})),
      rows}));
  }
  return files;
}

if (require.main === module) {
  const check = process.argv.includes('--check'), files = build(), drift = [];
  for (const [file, content] of files) {
    const full = path.join(root, file);
    if (check) { if (!fs.existsSync(full) || fs.readFileSync(full, 'utf8') !== content) drift.push(file); continue; }
    fs.mkdirSync(path.dirname(full), {recursive:true}); fs.writeFileSync(full, content);
  }
  if (check) {
    for (const app of APPS) {
      const dir = path.join(root, 'apps', app, 'data/corpus');
      for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) if (!files.has('apps/' + app + '/data/corpus/' + f)) drift.push('apps/' + app + '/data/corpus/' + f + ' (not generated)');
    }
    if (drift.length) { console.error('Dataset differs from the generator:\n  ' + drift.join('\n  ')); process.exit(1); }
    console.log('Dataset is current (' + files.size + ' files).');
  } else console.log('Wrote ' + files.size + ' files.');
}
module.exports = {build, MEMBERS};
