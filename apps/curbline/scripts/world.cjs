'use strict';
// New York City, shared by the minimal fixture and the scenario packs. Zones, places, travel times and fares are
// real (data/nyc.json, built by scripts/real/build_nyc.py): the TLC taxi zones that hold the riders' places, the
// places themselves from OpenStreetMap, and travel times from the TLC records of Uber trips between those zones,
// 2025-01 to 2026-10. Vehicle supply, drivers and the accounts are Curbline's own (synthetic).
const {POLICY} = require('../src/catalog.cjs');
const NYC = require('../data/nyc.json'), FARES = require('../data/fares.json');
const SEED = 20261203;
const TZ = 'America/New_York', MIN = 60e3, DAY = 1440 * MIN;
const NOW = '2026-12-03T19:00:00-05:00';
const KM_PER_MI = 1.609344, MIN_TRIPS = 30;

function prng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (rand, list) => list[Math.floor(rand() * list.length)];

// ---- world ----
const slug = name => 'z-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const ZONE_OF = Object.fromEntries(NYC.zones.map(z => [z.tlc_location_id, slug(z.name)]));
const ZONES = NYC.zones.map(z => ({zone_id: ZONE_OF[z.tlc_location_id], name: z.name, time_zone: TZ, borough: z.borough, tlc_location_id: z.tlc_location_id,
  congestion_surcharge: z.manhattan_south_of_96th, cbd_toll: z.manhattan_south_of_60th}));
const AIRPORT_ZONES = ZONES.filter(z => /Airport$/.test(z.name)).map(z => z.zone_id);
const PLACES = NYC.places.map(p => ({place_id: p.place_id, name: p.name, kind: p.kind, zone_id: p.tlc_zone ? ZONE_OF[p.tlc_zone] : null, time_zone: TZ,
  airport_code: p.airport_code || null, airport_name: p.airport_name || null, terminal: p.terminal || null, address: p.address, location: p.location}));

// Travel between zones by band: the mean of the monthly median miles and minutes of real Uber trips. A band with
// fewer than MIN_TRIPS trips takes the pair's other bands, scaled by the city-wide band speeds ("filled").
const BANDS = ['night', 'offpeak', 'peak'];
const TRAVEL = (() => {
  const speed = {}; // city-wide minutes per mile by band, over the pairs here
  for (const b of BANDS) {
    let mi = 0, mn = 0;
    for (const t of NYC.travel) if (t[b].trips >= MIN_TRIPS) { mi += t[b].miles * t[b].trips; mn += t[b].minutes * t[b].trips; }
    speed[b] = mn / mi;
  }
  return NYC.travel.map(t => {
    const ok = BANDS.filter(b => t[b].trips >= MIN_TRIPS), trips = BANDS.reduce((s, b) => s + (t[b].trips || 0), 0);
    // no band with enough trips: the straight line between the zones' centres, times 1.35 for the streets
    const crow = () => {
      const [a, b] = [t.from, t.to].map(id => NYC.zones.find(z => z.tlc_location_id === id).center), la = (a.lat + b.lat) / 2 * Math.PI / 180;
      return Math.hypot((a.lon - b.lon) * 69.17 * Math.cos(la), (a.lat - b.lat) * 68.7) * 1.35;
    };
    const miles = ok.length ? ok.reduce((s, b) => s + t[b].miles * t[b].trips, 0) / ok.reduce((s, b) => s + t[b].trips, 0) : crow();
    const minutes = {};
    for (const b of BANDS) minutes[b] = Math.max(1, Math.round(t[b].trips >= MIN_TRIPS ? t[b].minutes : miles * speed[b]));
    return {travel_id: `tr.${ZONE_OF[t.from]}.${ZONE_OF[t.to]}`, from_zone: ZONE_OF[t.from], to_zone: ZONE_OF[t.to], km: Math.round(miles * KM_PER_MI * 10) / 10,
      minutes, trips, filled_bands: BANDS.filter(b => !ok.includes(b))};
  });
})();

function world() {
  const zones = structuredClone(ZONES);
  const travel = TRAVEL.map(({trips, filled_bands, ...t}) => structuredClone(t));
  const supply = [];
  for (const {zone_id: z} of ZONES) {
    const airport = AIRPORT_ZONES.includes(z);
    supply.push({zone_id: z, option: 'standard', night: airport ? 8 : 4, offpeak: 12, peak: 10},
      {zone_id: z, option: 'comfort', night: 2, offpeak: 4, peak: 4}, {zone_id: z, option: 'xl', night: 1, offpeak: 3, peak: 3},
      {zone_id: z, option: 'wheelchair_accessible', night: 1, offpeak: 1, peak: 1});
  }
  return {zones, places: structuredClone(PLACES), travel, supply, market: []};
}
// A real flight (data/nyc.json flights, from BTS on-time records) by its request key.
const FLIGHTS = NYC.flights;
const flight = (carrier, number, localDate, arrival, place) => ({flight_id: `fl.${carrier}${number}.${localDate}`, carrier, number, local_date: localDate, scheduled_arrival: arrival,
  estimated_arrival: arrival, arrival_place_id: place, status: 'scheduled', landed_at: null, source_ref: null, history: []});

const DRIVERS = ['Ines', 'Marco', 'Aisha', 'Tomas', 'Grace', 'Wei', 'Olu', 'Sofia', 'Ravi', 'Hana', 'Diego', 'Nadia', 'Ken', 'Lucia', 'Femi',
  'Yara', 'Sam', 'Petra', 'Arjun', 'Mei', 'Jonas', 'Leila', 'Owen', 'Rosa', 'Tariq'];
const MODELS = ['Hybrid sedan', 'Compact SUV', 'Electric hatchback', 'Sedan', 'Minivan'];
const COLORS = ['grey', 'white', 'black', 'blue', 'silver', 'red'];
const drivers = DRIVERS.map((first_name, i) => ({driver: {driver_id: 'dr-' + (i + 1), first_name},
  vehicle: {vehicle_id: 'vh-' + (i + 1), make_model: i % 6 === 5 ? 'Wheelchair van' : MODELS[i % 5], color: COLORS[(i * 7) % 6], plate: 'T' + (640100 + i * 37) + 'C'}}));


const base = (account, owner, methods) => ({account_id: account, owner_person_id: owner, settings: {time_zone: TZ, auto_shift_max_min: POLICY.default_auto_shift_max_min},
  ...world(), flights: [], payment_methods: methods, bookings: [], ledger: [], shares: [], support_cases: [], notifications: [], ignored_events: [],
  ...fares()});
const card = (id, brand, last4, label, profile, declines = false) => ({payment_method_id: id, brand, last4, label, profile, declines});
const binding = (account, owner, people) => ({people: people.map(([person_id, name]) => ({person_id, name})),
  accounts: [{app_id: 'curbline', account_id: account, owner_person_id: owner},
    ...people.filter(p => p[2]).map(([person_id]) => ({app_id: 'mail', account_id: 'mail-' + person_id.replace('person-', ''), owner_person_id: person_id}))],
  objects: {}});

// New York's fare tables as seed data (data/fares.json, without the fitting notes).
const fares = () => ({rate_cards: FARES.rate_cards.map(c => ({fare_version: c.fare_version, from: c.from + 'T00:00:00-05:00', options: structuredClone(c.options)})),
  surcharges: structuredClone(FARES.surcharges)});

// ---- accounts ----
const MAYA_METHODS = [card('pm-personal', 'Visa', '4242', 'Personal Visa', 'personal'), card('pm-work', 'Amex', '1005', 'Work card', 'business'),
  card('pm-old', 'Mastercard', '0002', 'Old Mastercard', 'personal', true)];
const MAYA_PEOPLE = [['person-maya', 'Maya Chen', true], ['person-jon', 'Jon Okafor', false], ['person-ava', 'Ava Chen', false]];

module.exports = {SEED, TZ, MIN, DAY, NOW, prng, pick, ZONES, ZONE_OF, AIRPORT_ZONES, PLACES, TRAVEL, FLIGHTS, NYC, world, flight, drivers, base, card, binding, MAYA_METHODS, MAYA_PEOPLE};
