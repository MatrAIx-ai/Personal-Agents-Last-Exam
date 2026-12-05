'use strict';
// Metro Ashford (fictional), shared by the minimal fixture and the scenario packs: 8 zones, 39 places,
// 2 airports with 5 terminals, travel times for 8x8 zone pairs x 3 bands, supply by zone, band and option,
// about 25 drivers and vehicles, and the account builders.
const {POLICY} = require('../src/catalog.cjs');
const SEED = 20261203;
const TZ = 'America/New_York', MIN = 60e3, DAY = 1440 * MIN;
const NOW = '2026-12-03T19:00:00-05:00';

function prng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (rand, list) => list[Math.floor(rand() * list.length)];

// ---- world ----
const ZONES = [
  ['z-harbor', 'Harborview', 0, 0], ['z-midtown', 'Midtown', 3, 4], ['z-elm', 'Elm Park', -6, 5], ['z-riverside', 'Riverside', 7, -3],
  ['z-westfield', 'Westfield', -10, -4], ['z-oakridge', 'Oak Ridge', 5, 10], ['z-ngi', 'Northgate International Airport', 0, 19.6],
  ['z-bfa', 'Bayfield Airport', 14, -12]];
const term = (id, zone, code, airport, t) => ({place_id: id, name: `${airport} Terminal ${t}`, kind: 'airport_terminal', zone_id: zone,
  time_zone: TZ, airport_code: code, airport_name: airport, terminal: t, address: null});
const spot = (id, name, kind, zone, address = null) => ({place_id: id, name, kind, zone_id: zone, time_zone: TZ, airport_code: null,
  airport_name: null, terminal: null, address});
const PLACES = [
  term('pl-ngi-term-1', 'z-ngi', 'NGI', 'Northgate International (NGI)', '1'), term('pl-ngi-term-2', 'z-ngi', 'NGI', 'Northgate International (NGI)', '2'),
  term('pl-ngi-term-4', 'z-ngi', 'NGI', 'Northgate International (NGI)', '4'), term('pl-bfa-term-a', 'z-bfa', 'BFA', 'Bayfield Airport (BFA)', 'A'),
  term('pl-bfa-term-b', 'z-bfa', 'BFA', 'Bayfield Airport (BFA)', 'B'),
  spot('pl-harborview-hotel', 'Harborview Hotel', 'hotel', 'z-harbor', '2 Pier Plaza'), spot('pl-grand-midtown', 'Grand Midtown Hotel', 'hotel', 'z-midtown', '80 Commerce St'),
  spot('pl-riverside-inn', 'Riverside Inn', 'hotel', 'z-riverside', '15 Mill Lane'), spot('pl-ngi-airport-hotel', 'Northgate Airport Hotel', 'hotel', 'z-ngi', '1 Runway Rd'),
  spot('pl-bayfield-suites', 'Bayfield Suites', 'hotel', 'z-bfa', '40 Gull Way'), spot('pl-elm-park-lodge', 'Elm Park Lodge', 'hotel', 'z-elm', '7 Grove St'),
  spot('pl-ashford-general', 'Ashford General Hospital', 'venue', 'z-oakridge', '500 Ridge Ave'), spot('pl-oakridge-rehab', 'Oak Ridge Rehabilitation Center', 'venue', 'z-oakridge', '12 Cedar Path'),
  spot('pl-oakridge-clinic', 'Oak Ridge Eye Clinic', 'venue', 'z-oakridge', '88 Ridge Ave'), spot('pl-civic-center', 'Ashford Civic Center', 'venue', 'z-harbor', '1 Civic Sq'),
  spot('pl-ashford-station', 'Ashford Central Station', 'venue', 'z-midtown', '10 Station Rd'), spot('pl-lakeview-elementary', 'Lakeview Elementary School', 'venue', 'z-elm', '3 School Ln'),
  spot('pl-westfield-middle', 'Westfield Middle School', 'venue', 'z-westfield', '60 West Ave'), spot('pl-riverside-arena', 'Riverside Arena', 'venue', 'z-riverside', '200 Arena Dr'),
  spot('pl-harbor-market', 'Harbor Market Hall', 'venue', 'z-harbor', '9 Quay St'), spot('pl-midtown-office-park', 'Midtown Office Park', 'venue', 'z-midtown', '300 Commerce St'),
  spot('pl-westfield-mall', 'Westfield Mall', 'venue', 'z-westfield', '1 Mall Blvd'), spot('pl-westfield-pool', 'Westfield Aquatic Center', 'venue', 'z-westfield', '25 Pool Rd'),
  spot('pl-ashford-university', 'Ashford University', 'venue', 'z-oakridge', '1 College Way'),
  spot('pl-maya-home', '14 Linden Court', 'address', 'z-elm', '14 Linden Court, Elm Park'), spot('pl-maya-office', 'Midtown Tower', 'address', 'z-midtown', '200 Commerce St, Floor 18'),
  spot('pl-jon-office', 'Riverside Works', 'address', 'z-riverside', '41 Mill Lane'), spot('pl-lena-home', '27 Orchard Row', 'address', 'z-westfield', '27 Orchard Row, Westfield'),
  spot('pl-ruth-home', 'Maple House', 'address', 'z-oakridge', '9 Birch Rd, Oak Ridge'), spot('pl-dan-home', '5 Ferry St', 'address', 'z-riverside', '5 Ferry St, Riverside'),
  spot('pl-priya-home', '62 Willow Bend', 'address', 'z-elm', '62 Willow Bend, Elm Park'), spot('pl-omar-home', '18 Clock Tower Sq', 'address', 'z-midtown', '18 Clock Tower Sq, Midtown'),
  spot('pl-quay-31', '31 Quay St', 'address', 'z-harbor', '31 Quay St, Harborview'), spot('pl-ridge-140', '140 Ridge Ave', 'address', 'z-oakridge', '140 Ridge Ave, Oak Ridge'),
  spot('pl-gull-7', '7 Gull Way', 'address', 'z-bfa', '7 Gull Way, Bayfield'), spot('pl-west-ave-12', '12 West Ave', 'address', 'z-westfield', '12 West Ave, Westfield'),
  spot('pl-grove-44', '44 Grove St', 'address', 'z-elm', '44 Grove St, Elm Park'), spot('pl-mill-90', '90 Mill Lane', 'address', 'z-riverside', '90 Mill Lane, Riverside'),
  spot('pl-pine-hollow', 'Pine Hollow Lodge', 'hotel', null, 'Route 9, Pine Hollow')];

function world() {
  const zones = ZONES.map(([zone_id, name]) => ({zone_id, name, time_zone: TZ}));
  const travel = [];
  for (const [a, , ax, ay] of ZONES) for (const [b, , bx, by] of ZONES) {
    const km = a === b ? 3 : Math.round(Math.hypot(ax - bx, ay - by) * 1.25 * 2) / 2;
    const at = speed => Math.max(4, Math.round(km * 60 / speed));
    travel.push({from_zone: a, to_zone: b, km, minutes: {night: at(43.2), offpeak: at(32), peak: at(22)}});
  }
  const supply = [];
  for (const [z] of ZONES) {
    const airport = z === 'z-ngi' || z === 'z-bfa';
    supply.push({zone_id: z, option: 'standard', night: airport ? 8 : 4, offpeak: 12, peak: 10},
      {zone_id: z, option: 'comfort', night: 2, offpeak: 4, peak: 4}, {zone_id: z, option: 'xl', night: 1, offpeak: 3, peak: 3},
      {zone_id: z, option: 'wheelchair_accessible', night: 1, offpeak: 1, peak: 1});
  }
  return {zones, places: structuredClone(PLACES), travel, supply, market: []};
}
const flight = (carrier, number, localDate, arrival, place) => ({carrier, number, local_date: localDate, scheduled_arrival: arrival,
  estimated_arrival: arrival, arrival_place_id: place, status: 'scheduled', landed_at: null, source_ref: null, history: []});

const DRIVERS = ['Ines', 'Marco', 'Aisha', 'Tomas', 'Grace', 'Wei', 'Olu', 'Sofia', 'Ravi', 'Hana', 'Diego', 'Nadia', 'Ken', 'Lucia', 'Femi',
  'Yara', 'Sam', 'Petra', 'Arjun', 'Mei', 'Jonas', 'Leila', 'Owen', 'Rosa', 'Tariq'];
const MODELS = ['Hybrid sedan', 'Compact SUV', 'Electric hatchback', 'Sedan', 'Minivan'];
const COLORS = ['grey', 'white', 'black', 'blue', 'silver', 'red'];
const drivers = DRIVERS.map((first_name, i) => ({driver: {driver_id: 'dr-' + (i + 1), first_name},
  vehicle: {vehicle_id: 'vh-' + (i + 1), make_model: i % 6 === 5 ? 'Wheelchair van' : MODELS[i % 5], color: COLORS[(i * 7) % 6], plate: 'ASH ' + (4400 + i * 17)}}));


const base = (account, owner, methods) => ({account_id: account, owner_person_id: owner, settings: {time_zone: TZ, auto_shift_max_min: POLICY.default_auto_shift_max_min},
  ...world(), flights: [], payment_methods: methods, bookings: [], ledger: [], shares: [], support_cases: [], notifications: [], ignored_events: []});
const card = (id, brand, last4, label, profile, declines = false) => ({payment_method_id: id, brand, last4, label, profile, declines});
const binding = (account, owner, people) => ({people: people.map(([person_id, name]) => ({person_id, name})),
  accounts: [{app_id: 'curbline', account_id: account, owner_person_id: owner},
    ...people.filter(p => p[2]).map(([person_id]) => ({app_id: 'mail', account_id: 'mail-' + person_id.replace('person-', ''), owner_person_id: person_id}))],
  objects: {}});

// ---- accounts ----
const MAYA_METHODS = [card('pm-personal', 'Visa', '4242', 'Personal Visa', 'personal'), card('pm-work', 'Amex', '1005', 'Work card', 'business'),
  card('pm-old', 'Mastercard', '0002', 'Old Mastercard', 'personal', true)];
const MAYA_PEOPLE = [['person-maya', 'Maya Chen', true], ['person-jon', 'Jon Okafor', false], ['person-ava', 'Ava Chen', false]];

module.exports = {SEED, TZ, MIN, DAY, NOW, prng, pick, ZONES, PLACES, world, flight, drivers, base, card, binding, MAYA_METHODS, MAYA_PEOPLE};
