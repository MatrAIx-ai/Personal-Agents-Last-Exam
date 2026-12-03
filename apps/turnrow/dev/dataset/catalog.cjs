'use strict';
// The world of the evaluation dataset: three venues with their full seat plans, and every show from January 2025 to
// December 2026 (Saltjacks home games by season, concert tours at Wexley Pavilion, theatre runs and chamber concerts at
// Orrin Hall). Every name is invented. The shows of the smoke fixtures keep their IDs, times and rules here, with face
// values for every section of the full venue.
const {wall, addDays, released} = require('./util.cjs');
const LA = 'America/Los_Angeles';

// ---- Venues: one row range per section row; consecutive seat numbers are side by side ----
function rows(section, from, to, last, obstructed = () => []) {
  const out = [];
  for (let c = from.charCodeAt(0); c <= to.charCodeAt(0); c++) {
    const row = String.fromCharCode(c);
    out.push({section_id: section, row, first_seat: 1, last_seat: last, aisle_seats: [1, last], obstructed_seats: obstructed(row, last)});
  }
  return out;
}
const range = (a, b) => Array.from({length: b - a + 1}, (_, i) => String(a + i));
const WEXLEY_LOWER = range(101, 110), WEXLEY_UPPER = range(201, 208);
const BRANNOCK_LOWER = range(110, 131), BRANNOCK_TERRACE = range(211, 216);
const venues = [
  {venue_id: 'venue-wexley-pavilion', name: 'Wexley Pavilion', city: 'Port Ellery', time_zone: LA, address: '1400 Wexley Avenue, Port Ellery',
    sections: [...WEXLEY_LOWER.map(s => ({section_id: s, name: 'Section ' + s, level: 'Lower bowl'})),
      ...WEXLEY_UPPER.map(s => ({section_id: s, name: 'Section ' + s, level: 'Upper bowl'}))],
    // The sound desk sits behind 105 and 106; the upper bowl's front rail blocks the first seats of its end sections.
    rows: [...WEXLEY_LOWER.flatMap(s => rows(s, 'A', 'P', 30, row => ['105', '106'].includes(s) && 'NOP'.includes(row) ? [14, 15, 16, 17] : [])),
      ...WEXLEY_UPPER.flatMap(s => rows(s, 'A', 'K', 36, row => ['201', '208'].includes(s) && 'ABC'.includes(row) ? [1, 2, 3, 4] : []))]},
  {venue_id: 'venue-brannock-field', name: 'Brannock Field', city: 'Port Ellery', time_zone: LA, address: '1 Harbor Line Drive, Port Ellery',
    sections: [...BRANNOCK_LOWER.map(s => ({section_id: s, name: 'Section ' + s, level: 'Field level'})),
      ...BRANNOCK_TERRACE.map(s => ({section_id: s, name: 'Section ' + s, level: 'Terrace level'}))],
    // Terrace stair rails block the outer seats of the front two rows.
    rows: [...BRANNOCK_LOWER.flatMap(s => rows(s, 'A', 'P', 36)),
      ...BRANNOCK_TERRACE.flatMap(s => rows(s, 'A', 'N', 40, row => 'AB'.includes(row) ? [1, 2, 39, 40] : []))]},
  {venue_id: 'venue-orrin-hall', name: 'Orrin Hall', city: 'Harlow Bend', time_zone: LA, address: '22 Quarry Street, Harlow Bend',
    sections: [{section_id: 'ORCH', name: 'Orchestra', level: 'Orchestra'}, {section_id: 'MEZZ', name: 'Mezzanine', level: 'Mezzanine'},
      {section_id: 'BALC', name: 'Balcony', level: 'Balcony'}],
    // Two columns hold up the balcony; the mezzanine's back row sits under the lighting booth.
    rows: [...rows('ORCH', 'A', 'T', 26), ...rows('MEZZ', 'A', 'H', 34, row => row === 'H' ? [16, 17, 18, 19] : []),
      ...rows('BALC', 'A', 'J', 31, row => 'AB'.includes(row) ? [1, 2, 3, 29, 30, 31] : [])]},
];

// ---- Face values ----
const each = (sections, cents) => sections.map(section_id => ({section_id, face_value_cents: cents}));
// Wexley: the sections at the stage end cost most, the far end least; the upper bowl in two tiers.
function wexleyFaces(level) {
  const c = x => Math.round(x * level / 50) * 50;
  return [...each(['101', '102', '109', '110'], c(11000)), ...each(['103', '104', '107', '108'], c(8500)), ...each(['105', '106'], c(7200)),
    ...each(['201', '202', '207', '208'], c(5800)), ...each(['203', '204', '205', '206'], c(4800))];
}
const brannockFaces = (lower, terrace) => [...each(BRANNOCK_LOWER, lower), ...each(BRANNOCK_TERRACE, terrace)];
const orrinFaces = (orch, mezz, balc) => [...each(['ORCH'], orch), ...each(['MEZZ'], mezz), ...each(['BALC'], balc)];

// ---- Shows ----
const PORT_ELLERY = {price_cap_ratio: 1.2};
const show = (show_id, title, kind, performer, venue_id, announced_at, starts_at, ends_at, face_values, rules, demand) =>
  ({record: {show_id, title, kind, performer, venue_id, announced_at: released(announced_at), starts_at, ends_at, face_values, rules, changes: []}, demand});

// Saltjacks home games: a March to November regular season (Saturday afternoons in spring and autumn, Saturday evenings
// in summer, a Sunday matinee and a few Wednesday nights), the schedule released in mid-January, and a December playoff
// home game announced once the Saltjacks clinched it.
const OPPONENTS = ['Harlow Bend Ferrymen', 'Tidewater Gulls', 'Cascade Forge', 'Marrow Point Rovers', 'Lindell City', 'Ashwyn United', 'Kestrel Bay',
  'Northline Athletic', 'Sorrel Valley', 'Granite Harbor'];
const SEASONS = {
  2025: {announced: wall('2025-01-15', '10:00'), lower: 4200, terrace: 3000, derbyLower: 4800, derbyTerrace: 3400,
    dates: ['2025-03-15', '2025-03-29', '2025-04-12', '2025-04-23', '2025-05-03', '2025-05-17', '2025-05-31', '2025-06-14', '2025-06-28', '2025-07-12',
      '2025-07-20', '2025-08-02', '2025-08-16', '2025-08-27', '2025-09-06', '2025-09-20', '2025-10-04', '2025-10-15', '2025-10-25', '2025-11-08']},
  2026: {announced: wall('2026-01-14', '10:00'), lower: 4400, terrace: 3200, derbyLower: 5000, derbyTerrace: 3600,
    dates: ['2026-03-14', '2026-03-28', '2026-04-11', '2026-04-22', '2026-05-02', '2026-05-16', '2026-05-30', '2026-06-13', '2026-06-27', '2026-07-11',
      '2026-07-19', '2026-08-01', '2026-08-15', '2026-08-26', '2026-09-12', '2026-09-26', '2026-10-10', '2026-10-21', '2026-10-31', '2026-11-14']},
};
const kickoff = date => {
  const wd = new Date(Date.parse(date + 'T12:00:00Z')).getUTCDay(), m = Number(date.slice(5, 7));
  return wd === 3 ? '19:30' : wd === 0 ? '13:00' : m >= 6 && m <= 8 ? '19:00' : '15:00';
};
const SALTJACKS_RULES = {...PORT_ELLERY, listing_cutoff_hours: 6, delivery_methods: ['mobile_transfer', 'instant'], reschedule_refund_days: 14};
const gameEnd = (date, time) => {const [h, m] = time.split(':').map(Number); return wall(date, String(h + 3).padStart(2, '0') + ':' + String(m).padStart(2, '0'));};
const shows = [];
for (const [year, s] of Object.entries(SEASONS)) {
  s.dates.forEach((date, i) => {
    // Each opponent visits twice; the derby with Harlow Bend is the first and last home game.
    const opponent = i === 0 || i === s.dates.length - 1 ? OPPONENTS[0] : OPPONENTS[1 + (i - 1 + (year === '2026' ? 3 : 0)) % 9];
    const derby = opponent === OPPONENTS[0], time = kickoff(date);
    shows.push(show('show-saltjacks-' + date.slice(2).replace(/-/g, ''), 'Port Ellery Saltjacks v ' + opponent, 'sports', 'Port Ellery Saltjacks',
      'venue-brannock-field', s.announced, wall(date, time), gameEnd(date, time),
      brannockFaces(derby ? s.derbyLower : s.lower, derby ? s.derbyTerrace : s.terrace), SALTJACKS_RULES, {season: year, game: i + 1,
        level: derby ? 1.12 : 0.92 + ((i * 7) % 5) * 0.04, playoff: false}));
  });
}
shows.push(show('show-saltjacks-251213', 'Port Ellery Saltjacks v Kestrel Bay', 'sports', 'Port Ellery Saltjacks', 'venue-brannock-field',
  wall('2025-11-03', '09:00'), wall('2025-12-13', '15:00'), wall('2025-12-13', '18:00'), brannockFaces(5200, 4000), SALTJACKS_RULES,
  {season: '2025', playoff: true, level: 1.18}));
// The smoke fixtures' playoff game (example 2).
shows.push(show('show-saltjacks-1219', 'Port Ellery Saltjacks v Harlow Bend Ferrymen', 'sports', 'Port Ellery Saltjacks', 'venue-brannock-field',
  wall('2026-11-02', '09:00'), wall('2026-12-19', '15:00'), wall('2026-12-19', '18:00'), brannockFaces(5500, 4200), SALTJACKS_RULES,
  {season: '2026', playoff: true, level: 1.2}));

// Concerts at Wexley Pavilion, announced three to five months ahead.
const concert = (id, performer, date, announced, level, demand, rules = {}) => show(id, performer, 'concert', performer, 'venue-wexley-pavilion', announced,
  wall(date, '20:00'), wall(date, '23:00'), wexleyFaces(level), {...PORT_ELLERY, listing_cutoff_hours: 24, delivery_methods: ['mobile_transfer'],
    reschedule_refund_days: 0, ...rules}, {level: demand});
shows.push(
  concert('show-wrenfold-saints-250221', 'The Wrenfold Saints', '2025-02-21', wall('2025-01-08', '10:00'), 0.9, 1.0),
  concert('show-larkspire-250418', 'Larkspire', '2025-04-18', wall('2025-01-22', '10:00'), 1.0, 1.1),
  // Postponed in late May and moved to August (show changes below).
  concert('show-harbor-static-250607', 'Harbor Static', '2025-06-07', wall('2025-02-12', '10:00'), 0.8, 0.95, {reschedule_refund_days: 7}),
  concert('show-juniper-kettle-250822', 'Juniper Kettle', '2025-08-22', wall('2025-04-09', '10:00'), 0.85, 0.9, {delivery_methods: ['mobile_transfer', 'instant']}),
  concert('show-calder-moth-251017', 'Calder Moth', '2025-10-17', wall('2025-06-18', '10:00'), 0.95, 1.05),
  concert('show-tidelight-revue-251219', 'Tidelight Holiday Revue', '2025-12-19', wall('2025-09-10', '10:00'), 0.7, 1.0, {listing_cutoff_hours: 12}),
  concert('show-tallow-pine-260306', 'Tallow & Pine', '2026-03-06', wall('2025-11-12', '10:00'), 0.85, 0.85),
  concert('show-fenwrights-260509', 'The Fenwrights', '2026-05-09', wall('2026-01-21', '10:00'), 1.1, 1.18),
  concert('show-larkspire-260918', 'Larkspire', '2026-09-18', wall('2026-05-13', '10:00'), 1.0, 1.1),
  // The smoke fixtures' concert (example 1).
  {record: {...concert('show-sable-coast-1212', 'Sable Coast', '2026-12-12', wall('2026-08-19', '10:00'), 1.0, 1.15).record}, demand: {level: 1.15}},
  concert('show-tidelight-revue-261219', 'Tidelight Holiday Revue', '2026-12-19', wall('2026-09-09', '10:00'), 0.7, 1.0, {listing_cutoff_hours: 12}),
);

// Orrin Hall: two- or three-night theatre runs (Friday and Saturday evenings), and the chamber players' spring and winter
// programmes. Harlow Bend has no resale cap.
const harlowBend = cutoff => ({price_cap_ratio: null, listing_cutoff_hours: cutoff, delivery_methods: ['mobile_transfer', 'instant'], reschedule_refund_days: 7});
const play = (id, title, date, time, durationMin, announced, faces, demand, cutoff = 2) => {
  const [h, m] = time.split(':').map(Number), end = h * 60 + m + durationMin;
  return show(id, title, 'theatre', 'Thornquist Players', 'venue-orrin-hall', announced, wall(date, time),
    wall(date, String(Math.floor(end / 60)).padStart(2, '0') + ':' + String(end % 60).padStart(2, '0')), faces, harlowBend(cutoff),
    {level: demand});
};
const chamber = (id, title, date, announced, faces, demand) => show(id, title, 'concert', 'Velling Consort', 'venue-orrin-hall', announced,
  wall(date, '19:30'), wall(date, '21:30'), faces, harlowBend(4), {level: demand});
const REP_2025 = wall('2025-01-06', '11:00'), REP_2026 = wall('2025-12-08', '11:00'), REP_AUTUMN_2026 = wall('2026-06-10', '11:00');
shows.push(
  play('show-brine-bellwether-250411', 'Brine and Bellwether', '2025-04-11', '19:30', 145, REP_2025, orrinFaces(6400, 5200, 3600), 1.1),
  play('show-brine-bellwether-250412', 'Brine and Bellwether', '2025-04-12', '19:30', 145, REP_2025, orrinFaces(6400, 5200, 3600), 1.15),
  chamber('show-chamber-spring-250515', 'Meltwater Serenades', '2025-05-15', wall('2025-02-20', '12:00'), orrinFaces(4600, 3400, 2200), 0.8),
  play('show-orrery-room-251003', 'The Orrery Room', '2025-10-03', '19:30', 140, wall('2025-06-02', '11:00'), orrinFaces(6800, 5400, 3800), 1.2),
  play('show-orrery-room-251004', 'The Orrery Room', '2025-10-04', '19:30', 140, wall('2025-06-02', '11:00'), orrinFaces(6800, 5400, 3800), 1.25),
  play('show-winters-ledger-251219', 'A Winter\'s Ledger', '2025-12-19', '19:00', 130, wall('2025-08-25', '11:00'), orrinFaces(7000, 5600, 3900), 1.3),
  play('show-winters-ledger-251220', 'A Winter\'s Ledger', '2025-12-20', '14:00', 130, wall('2025-08-25', '11:00'), orrinFaces(7000, 5600, 3900), 1.2),
  play('show-paper-ferns-260320', 'Paper Ferns', '2026-03-20', '19:30', 135, REP_2026, orrinFaces(6600, 5300, 3700), 1.0),
  // Cancelled the day before (show changes below).
  play('show-paper-ferns-260321', 'Paper Ferns', '2026-03-21', '19:30', 135, REP_2026, orrinFaces(6600, 5300, 3700), 1.05),
  chamber('show-chamber-spring-260514', 'Lilac Hour', '2026-05-14', wall('2026-02-19', '12:00'), orrinFaces(4600, 3400, 2200), 0.8),
  // The smoke fixtures' play (example 3), and its second night.
  {record: {...play('show-glass-orchard-1204', 'The Glass Orchard', '2026-12-04', '19:30', 150, REP_AUTUMN_2026, orrinFaces(7200, 5800, 4000), 1.35).record}, demand: {level: 1.35}},
  play('show-glass-orchard-261205', 'The Glass Orchard', '2026-12-05', '19:30', 150, REP_AUTUMN_2026, orrinFaces(7200, 5800, 4000), 1.3),
  // The smoke fixtures' chamber concert (Owen's account).
  {record: {...chamber('show-chamber-winter-1218', 'Winter Program', '2026-12-18', wall('2026-09-24', '12:00'), orrinFaces(4800, 3600, 2400), 0.85).record},
    demand: {level: 0.85}},
);
shows.sort((a, b) => Date.parse(a.record.starts_at) - Date.parse(b.record.starts_at) || a.record.show_id.localeCompare(b.record.show_id));

// ---- Show changes, applied as show.change events when the timeline reaches them ----
const showChanges = [
  {event_id: 'harbor-static-postponed', at: wall('2025-05-28', '14:20'), operation: 'show.change', payload: {show_id: 'show-harbor-static-250607', change: 'postponed'}},
  {event_id: 'harbor-static-rescheduled', at: wall('2025-06-09', '10:05'), operation: 'show.change', payload: {show_id: 'show-harbor-static-250607',
    change: 'rescheduled', new_starts_at: wall('2025-08-09', '20:00'), new_ends_at: wall('2025-08-09', '23:00')}},
  {event_id: 'saltjacks-250423-storm', at: wall('2025-04-22', '16:00'), operation: 'show.change', payload: {show_id: 'show-saltjacks-250423',
    change: 'rescheduled', new_starts_at: wall('2025-04-24', '19:30'), new_ends_at: wall('2025-04-24', '22:30')}},
  {event_id: 'paper-ferns-0321-cancelled', at: wall('2026-03-20', '15:10'), operation: 'show.change', payload: {show_id: 'show-paper-ferns-260321',
    change: 'cancelled'}},
];
// When a show actually starts and ends, after its changes.
function finalTimes(record) {
  const changed = showChanges.filter(c => c.payload.show_id === record.show_id && c.payload.change === 'rescheduled').at(-1);
  const cancelled = showChanges.some(c => c.payload.show_id === record.show_id && c.payload.change === 'cancelled');
  return {starts_at: changed ? changed.payload.new_starts_at : record.starts_at, ends_at: changed ? changed.payload.new_ends_at : record.ends_at, cancelled,
    cancelled_at: cancelled ? showChanges.find(c => c.payload.show_id === record.show_id && c.payload.change === 'cancelled').at : null};
}

module.exports = {venues, shows, showChanges, finalTimes, OPPONENTS, SEASONS, addDays};
