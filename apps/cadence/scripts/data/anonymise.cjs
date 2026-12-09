#!/usr/bin/env node
'use strict';
// How the catalogue was made anonymous. This script is the record of the transformation; its input is not in the tree.
//
// The catalogue of the previous version (commit 290cb2e, scripts/data/studios.anchor.json) was read by hand from public
// marketplace listings in six US cities. Review asked that no studio, brand or instructor be recognisable as a real
// business. This script reads that file and writes scripts/data/catalogue.json, in which:
//   - every studio name and brand is invented here (STUDIOS below); none is taken from a listing;
//   - every street name is invented (STREETS); the neighbourhood and the town are real places, kept so that the map
//     and the distances stay those of a real city;
//   - a studio's position is the position of some listed studio in the same city and neighbourhood, chosen by order
//     and not by kind, then moved 250 to 450 m in a direction drawn from the seed, so it is not a real building
//     (the underlying positions were geocoded with OpenStreetMap Nominatim; data (c) OpenStreetMap contributors, ODbL);
//   - ratings, review counts, amenities and descriptions are written or drawn here and copy no listing;
//   - what a class of each kind typically costs and how long it runs (LEVELS in the output) is the median over all
//     listed studios of that kind, so no figure comes from one listing; class titles and times are the generator's own.
// Nothing else of the input reaches the output: no name, slug, URL, address, rating, review count or schedule row.
//
//   git show 290cb2e:apps/cadence/scripts/data/studios.anchor.json > /tmp/anchor.json
//   node apps/cadence/scripts/data/anonymise.cjs /tmp/anchor.json
const fs = require('node:fs'), path = require('node:path');
const anchor = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
let state = 20261208;
const rand = () => {state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648;};
const between = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));

const CAT_KIND = {'STRENGTH TRAINING':'strength', 'WEIGHT TRAINING':'strength', 'RUNNING':'hiit', 'BOOTCAMP':'hiit', 'HIIT':'hiit', 'OUTDOORS':'run_club', 'PILATES':'pilates', 'LOW-IMPACT TRAINING':'pilates', 'YOGA':'yoga', 'STRETCHING':'yoga',
  'CYCLING':'cycling', 'BARRE':'barre', 'BOXING':'boxing', 'MARTIAL ARTS':'boxing', 'DANCE':'dance', 'MEDITATION':'meditation', 'GYM TIME':'gym_time', 'SAUNA':'sauna'};
// Median length, credit price and classes a day by kind, over every listed studio whose first category is that kind.
const median = list => {const s = list.slice().sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null;};
const pool = {};
for (const s of anchor.studios) {
  const kind = CAT_KIND[s.categories[0]]; if (!kind || !s.schedule || !s.schedule.length) continue;
  const p = pool[kind] || (pool[kind] = {minutes:[], credits:[], per_day:[]});
  p.per_day.push(s.schedule.length);
  for (const r of s.schedule) {p.minutes.push(r.minutes); if (r.credits !== null) p.credits.push(r.credits);}
}
const OWN = {hiit:{minutes:50, credits:9, classes_per_day:8}, sauna:{minutes:30, credits:12, classes_per_day:6}, dance:{minutes:60, credits:6, classes_per_day:5}, meditation:{minutes:45, credits:5, classes_per_day:4}, gym_time:{minutes:60, credits:4, classes_per_day:6},
  boxing:{minutes:45, credits:10, classes_per_day:7}, run_club:{minutes:60, credits:3, classes_per_day:2}, barre:{minutes:50, credits:7, classes_per_day:6}, cycling:{minutes:45, credits:8, classes_per_day:7}};
const LEVELS = {};
for (const kind of ['strength', 'hiit', 'yoga', 'pilates', 'cycling', 'barre', 'boxing', 'dance', 'sauna', 'meditation', 'run_club', 'gym_time']) {
  const p = pool[kind];
  LEVELS[kind] = p && p.credits.length >= 20 ? {minutes:median(p.minutes), credits:median(p.credits), classes_per_day:median(p.per_day), basis:'median of ' + p.per_day.length + ' listed studios'} : {...OWN[kind], basis:'set by hand; too few listings of this kind'};
}

const STREETS = {'New York':['Aldmoor St', 'Birchanger Ave', 'Quenby Pl', 'Harrowick St', 'Lindmoor Ave', 'Corvane St', 'Wexmoor Pl', 'Farrowgate St', 'Kirrin St', 'Stonarch St', 'Vesperly Row', 'Maplewick Ave', 'Dunsley Row', 'Bellamere Ave', 'Thornaby St', 'Oxmarrow St'],
  'Boston':['Pennywell St', 'Garroway St', 'Islington Mews', 'Trowmarsh St', 'Coppergate Row', 'Hallowick Pl', 'Marlingate St', 'Eddlestone Ave'], 'Chicago':['Wainscott Ave', 'Brackenmoor St', 'Kedmoor St', 'Fallowell Ave'],
  'Los Angeles':['Marigrove Ave', 'Solvane Blvd', 'Tamarel St', 'Vistawell Ave'], 'San Francisco':['Gullmoor St', 'Pinnacle Row', 'Larkenby St', 'Ashcombe St'], 'Seattle':['Mossgate Ave', 'Ferncliffe St', 'Tidewell Ave', 'Alderwyn St']};

// The invented studios: [name, brand, neighbourhood, kinds, description, options]. unrated: a new studio with no reviews
// and no picture. premium: its classes cost 15 credits and up. busy: classes there fill.
const STUDIOS = {
  'New York':[
    ['Kestrow Run + Lift - Williamsburg', 'Kestrow Run + Lift', 'Williamsburg', ['hiit', 'strength'], 'Treadmill intervals and floor weights in one fifty-minute class, with a different muscle group each weekday and a full-body class at weekends.', {big:true}],
    ['Kestrow Run + Lift - Brooklyn Heights', 'Kestrow Run + Lift', 'Brooklyn Heights', ['hiit', 'strength'], 'The Brooklyn Heights room of Kestrow: twelve treadmills, twelve benches and the same weekday rotation as the other rooms.', {big:true}],
    ['Osmera Yoga', 'Osmera Yoga', 'Williamsburg', ['yoga'], 'A two-room yoga studio: heated vinyasa in the front room, slow flow and yin in the back, and a basics class every evening.', {}],
    ['Tannerby Strength Club', 'Tannerby Strength Club', 'Williamsburg', ['strength'], 'Small-group barbell and kettlebell classes capped at sixteen and programmed in six-week blocks, so the lifts build from one week to the next.', {}],
    ['Velloway Yoga', 'Velloway Yoga', 'SoHo', ['yoga', 'meditation'], 'A loft studio known for its weekend flow classes, which fill days ahead; weekday mornings are quieter and end with ten minutes of guided breathing.', {big:true, busy:true}],
    ['Quillfern Reformer Pilates - Flatiron', 'Quillfern Reformer Pilates', 'Flatiron', ['pilates'], 'Twelve reformers and one instructor to a class. Every class here is a premium class.', {premium:true}],
    ['Quillfern Reformer Pilates - Williamsburg', 'Quillfern Reformer Pilates', 'Williamsburg', ['pilates'], 'The smaller Quillfern room: ten reformers, foundations classes in the morning and jumpboard classes after work.', {}],
    ['Brindlecross Boxing', 'Brindlecross Boxing', 'NoHo', ['boxing'], 'Heavy-bag rounds to a timer, mitt work in pairs and a footwork class for beginners; gloves can be borrowed at the desk.', {big:true}],
    ['Pellarne Training', 'Pellarne Training', 'Boerum Hill', ['hiit'], 'Station-based circuit classes: six stations, a coach at each end of the floor and the day\'s plan on the screens.', {}],
    ['Sparrenby Pilates', 'Sparrenby Pilates', 'Ditmas Park', ['pilates'], 'A mat and tower studio that opened this autumn on the ground floor of a row house. It has no reviews yet.', {unrated:true}],
    ['Halcyard Cycle - Greenpoint', 'Halcyard Cycle', 'Greenpoint', ['cycling'], 'Forty bikes in a dark room: rhythm rides to a playlist, endurance hours at weekends and a beginner ride that starts with bike set-up.', {}],
    ['Lowmere Barre', 'Lowmere Barre', 'Upper East Side', ['barre'], 'Barre classes in a mirrored room with sprung floors, from a thirty-minute express class at lunch to a cardio class on Saturday.', {}],
    ['Morrowell Dance Loft', 'Morrowell Dance Loft', 'Lower East Side', ['dance'], 'Open-level dance classes for adults: hip-hop, beginner ballet, contemporary and a choreography class that changes every month.', {}],
    ['Stillenby House', 'Stillenby House', 'Greenpoint', ['meditation', 'yoga'], 'A quiet house for sitting practice: guided meditation, breathwork and a sound bath on Sunday evening, with cushions and blankets provided.', {}],
    ['Granwick Gym', 'Granwick Gym', 'Long Island City', ['gym_time', 'strength'], 'A warehouse gym that sells open gym time by the hour, with racks, platforms, sleds and a turf lane, plus an introduction to the floor for new members.', {}],
    ['Fennarch Run Club', 'Fennarch Run Club', 'Downtown Brooklyn', ['run_club'], 'A coached run club that meets at its clubhouse and runs the waterfront: easy miles on weekdays, track intervals on Wednesday and a long run on Saturday.', {}]
  ],
  'Boston':[
    ['Tidemarrow Pilates', 'Tidemarrow Pilates', 'North End', ['pilates'], 'A reformer studio on the first floor of a brick building near the harbour, with small classes and a tower class twice a week.', {}],
    ['Kestrow Run + Lift - Downtown Boston', 'Kestrow Run + Lift', 'Downtown', ['hiit', 'strength'], 'The Boston room of Kestrow, a short walk from the Common: treadmill intervals, floor weights and the weekday rotation.', {big:true}],
    ['Ambrowe Yoga', 'Ambrowe Yoga', 'South Boston', ['yoga'], 'Unheated flow classes with long holds, a restorative class on Sunday night and mats to borrow.', {}],
    ['Corbenly Athletic Club', 'Corbenly Athletic Club', 'Back Bay', ['gym_time', 'strength'], 'A full gym that offers open gym time and a few coached strength classes a day; towels and lockers are included.', {}],
    ['Halcyard Cycle - Back Bay', 'Halcyard Cycle', 'Back Bay', ['cycling'], 'The Back Bay room of Halcyard: forty-five bikes, rhythm rides before work and climb-and-sprint classes in the evening.', {}],
    ['Sablewick Barre', 'Sablewick Barre', 'South Boston', ['barre'], 'Barre and barre-sculpt classes for all levels, with light weights and a ball; the first class of the day is at six.', {}],
    ['Dunnarch Boxing Room', 'Dunnarch Boxing Room', 'South Boston', ['boxing'], 'Twenty bags and a ring: bag rounds, conditioning and a fundamentals class for people who have never boxed.', {}],
    ['Wrenfold Strength', 'Wrenfold Strength', 'Harvard Square', ['strength'], 'Coached lifting in groups of twelve: squat, press and pull, written on the board and scaled for each lifter.', {}]
  ],
  'Chicago':[
    ['Lanternby Yoga', 'Lanternby Yoga', 'Wicker Park', ['yoga'], 'A neighbourhood yoga studio with hot and unheated rooms and a slow class every night at eight.', {}],
    ['Kestrow Run + Lift - River North', 'Kestrow Run + Lift', 'River North', ['hiit', 'strength'], 'The Chicago room of Kestrow, with treadmills along the window wall and the same weekday rotation as the other rooms.', {big:true}],
    ['Ostrelline Pilates', 'Ostrelline Pilates', 'Lincoln Park', ['pilates'], 'Reformer and mat classes in a bright corner room; foundations classes are open to first-timers.', {}],
    ['Norbrant Cycle Works', 'Norbrant Cycle Works', 'Lakeview', ['cycling'], 'Power-based cycling classes with numbers on the screen, and a quieter endurance ride on Sunday morning.', {}]
  ],
  'Los Angeles':[
    ['Saltmere Yoga', 'Saltmere Yoga', 'Santa Monica', ['yoga'], 'Morning flow and evening yin a few blocks from the beach, in a room that opens onto a courtyard.', {}],
    ['Canyarrow Pilates', 'Canyarrow Pilates', 'West Hollywood', ['pilates'], 'Reformer classes of eight with a jumpboard class at lunch; grip socks are required and sold at the desk.', {}],
    ['Pierwold Strength', 'Pierwold Strength', 'Santa Monica', ['strength', 'hiit'], 'Kettlebell and barbell classes on a turf floor, with an interval class at the end of the day.', {}],
    ['Sundrell Dance Studio', 'Sundrell Dance Studio', 'Echo Park', ['dance'], 'Adult dance classes at open level: hip-hop, salsa foundations and contemporary, in a studio with a sprung floor.', {}]
  ],
  'San Francisco':[
    ['Fogmarrow Recovery', 'Fogmarrow Recovery', 'Marina', ['sauna', 'pilates'], 'Private infrared sauna rooms booked by the half hour, a cold plunge, and a small reformer room upstairs. Sauna sessions are premium.', {}],
    ['Hollivane Yoga', 'Hollivane Yoga', 'Mission', ['yoga'], 'Vinyasa and slow flow in a former print shop, with a donation-priced community class on Friday.', {}],
    ['Ternwick Barre', 'Ternwick Barre', 'Castro', ['barre'], 'Barre classes with a live playlist and a short express class for the lunch hour.', {}],
    ['Cablewyn Strength', 'Cablewyn Strength', 'Russian Hill', ['strength'], 'A basement lifting room at the top of the hill: barbell basics, kettlebells and an Olympic lifting class on Thursday.', {}]
  ],
  'Seattle':[
    ['Rainmere Yoga', 'Rainmere Yoga', 'Capitol Hill', ['yoga'], 'Hot power flow in the morning and yin by candlelight at night; showers and mat rental on site.', {}],
    ['Kestrow Run + Lift - Belltown', 'Kestrow Run + Lift', 'Belltown', ['hiit', 'strength'], 'The Seattle room of Kestrow: treadmill intervals and floor weights, the weekday rotation and a full-body class at weekends.', {big:true}],
    ['Cedarrow Pilates', 'Cedarrow Pilates', 'Bellevue', ['pilates'], 'Reformer classes for all levels on the east side, with free parking under the building.', {}],
    ['Slipwright Boxing', 'Slipwright Boxing', 'South Lake Union', ['boxing'], 'Bag rounds and mitt work near the lake, with a lunchtime class timed to fit an hour away from a desk.', {}]
  ]
};
const AMENITIES = {common:['Lockers', 'Changing rooms', 'Water station', 'Towels'], hiit:['Showers', 'Shoe rental', 'Retail shop'], strength:['Showers', 'Chalk allowed', 'Bike storage'], yoga:['Mat rental', 'Showers', 'Tea bar', 'Props provided'],
  pilates:['Grip socks for sale', 'Props provided'], cycling:['Cycling shoes included', 'Showers', 'Bike storage'], barre:['Grip socks for sale', 'Props provided'], boxing:['Gloves to borrow', 'Hand wraps for sale', 'Showers'],
  dance:['Sprung floor', 'Mirrors'], meditation:['Cushions provided', 'Tea bar'], sauna:['Showers', 'Robes provided', 'Cold plunge'], gym_time:['Showers', 'Free weights', 'Cardio machines', 'Parking'], run_club:['Bag check', 'Showers']};

const slug = s => s.toLowerCase().replace(/\+/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const km = (a, b) => {const R = 6371, rad = x => x * Math.PI / 180, dLat = rad(b[0] - a[0]), dLng = rad(b[1] - a[1]); const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h));};
const out = {schema:'cadence.catalogue.v1', made_on:'2026-12-08', method:'Derived from public marketplace listings read on 2026-12-06, then made anonymous by scripts/data/anonymise.cjs: invented names, brands and streets; positions moved 250 to 450 m; own ratings, counts, amenities and descriptions. See that script and contribution/dataset.json.',
  positions:'Derived from OpenStreetMap Nominatim geocodes (data (c) OpenStreetMap contributors, ODbL), each moved 250 to 450 m.', cities:anchor.cities, levels:LEVELS, studios:[]};
for (const [city, rows] of Object.entries(STUDIOS)) {
  const used = new Set(), streets = STREETS[city].slice();
  rows.forEach(([name, brand, neighborhood, kinds, description, opt], i) => {
    // The position donor: the next unused listed studio of that neighbourhood, in file order, whatever it teaches.
    const free = s => s.city === city && s.neighborhood === neighborhood && !used.has(s.slug), donor = anchor.studios.find(s => free(s) && s.geocode === 'street') || anchor.studios.find(free);
    if (!donor) throw new Error('No position for ' + name + ' in ' + neighborhood);
    used.add(donor.slug);
    const metres = between(250, 450), bearing = rand() * 2 * Math.PI, lat = donor.lat + (metres * Math.cos(bearing)) / 111320, lng = donor.lng + (metres * Math.sin(bearing)) / (111320 * Math.cos(donor.lat * Math.PI / 180));
    const pos = [Math.round(lat * 1e5) / 1e5, Math.round(lng * 1e5) / 1e5];
    const rating = opt.unrated ? null : Math.round((opt.big ? 4.6 + rand() * 0.3 : 3.8 + rand() * 1.05) * 10) / 10;
    const review_count = opt.unrated ? 0 : opt.big ? between(1800, 6400) : between(38, 940);
    const extra = AMENITIES[kinds[0]].concat(kinds[1] ? AMENITIES[kinds[1]].slice(0, 1) : []);
    const amenities = [...new Set([...AMENITIES.common.filter(() => rand() < 0.7), ...extra.filter(() => rand() < 0.8)])].sort();
    out.studios.push({studio_id:'studio-' + slug(name.split(' ')[0] + (name.includes(' - ') ? ' ' + name.split(' - ')[1] : '')), name, brand, city, state:anchor.cities[city].state, timezone:anchor.cities[city].timezone, neighborhood, address:between(12, 480) + ' ' + streets[i % streets.length] + ', ' + donor.town,
      lat:pos[0], lng:pos[1], distance_km:Math.max(0.1, Math.round(km(anchor.cities[city].centre, pos) * 10) / 10), kinds, rating:rating === null ? null : Math.min(4.9, rating), review_count, description, amenities: amenities.length ? amenities : ['Lockers'],
      premium:!!opt.premium, busy:!!opt.busy});
  });
}
// Nothing of a listing may survive: check the output against every listed name, brand, slug and street.
const text = JSON.stringify(out.studios).toLowerCase();
for (const s of anchor.studios) for (const needle of [s.name, s.brand, s.slug, s.address.split(',')[0]]) if (needle && needle.length >= 6 && text.includes(needle.toLowerCase())) throw new Error('Listed value survives in the catalogue: ' + needle);
fs.writeFileSync(path.join(__dirname, 'catalogue.json'), JSON.stringify(out, null, 1) + '\n');
console.log('wrote catalogue.json: ' + out.studios.length + ' studios; levels ' + JSON.stringify(LEVELS));
