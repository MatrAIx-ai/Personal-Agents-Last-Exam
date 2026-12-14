'use strict';
// The world of the evaluation dataset, built from the real snapshot in data/real/ (dev/import-real-events.cjs): the
// Olympiastadion Berlin, the Waldbühne and the Volksoper Wien with the sections read off their seating charts, and every
// event the sources list at them from January 2025 to December 2026, each a show with its real title, date and start
// time. What no source publishes is generated here and stays synthetic: the row ranges of the two Berlin venues (their
// charts show blocks only), each show's end time, announcement time, face values and resale rules, and its demand
// level. The smoke fixtures' four shows keep the end times, face values, rules and announcement times written in
// dev/build-fixtures.cjs.
const fs = require('node:fs'), path = require('node:path');
const {wall, released} = require('./util.cjs');
const {zonedTime} = require('../../src/domain-utils.cjs');
const real = name => JSON.parse(fs.readFileSync(path.join(__dirname, '../../data/real', name), 'utf8'));
const VENUES = real('venues.json').venues, SECTIONS = real('sections.json'), EVENTS = real('events.json').events;
const fixtures = JSON.parse(fs.readFileSync(path.join(__dirname, '../../fixtures/sell-pair.json'), 'utf8'));
const owen = JSON.parse(fs.readFileSync(path.join(__dirname, '../../examples/task-data/seed.json'), 'utf8'));

// ---- Venues: the real sections; synthetic row ranges for the Berlin venues, the chart's rows for the Volksoper ----
function rows(section, count, last) {
  return Array.from({length: count}, (_, i) => ({section_id: section, row: String(i + 1), first_seat: 1, last_seat: last, aisle_seats: [1, last], obstructed_seats: []}));
}
const ROWS = {
  // Lower ring 20 rows of 28, upper ring 24 rows of 32.
  'venue-olympiastadion-berlin': s => s.level === 'Unterring' ? rows(s.section_id, 20, 28) : rows(s.section_id, 24, 32),
  // Benches: inner ring 20 rows of 30, middle ring 25 of 36, outer ring 25 of 40.
  'venue-waldbuehne-berlin': s => s.level === 'Inner ring' ? rows(s.section_id, 20, 30) : s.level === 'Middle ring' ? rows(s.section_id, 25, 36) : rows(s.section_id, 25, 40),
};
const venues = VENUES.map(v => ({venue_id: v.venue_id, name: v.name, city: v.city, time_zone: v.time_zone, address: v.address,
  sections: SECTIONS.sections[v.venue_id].map(s => ({section_id: s.section_id, name: s.name, level: s.level})),
  rows: ROWS[v.venue_id] ? SECTIONS.sections[v.venue_id].flatMap(ROWS[v.venue_id]) : SECTIONS.rows[v.venue_id]}));
const levelOf = (venueId, sectionId) => SECTIONS.sections[venueId].find(s => s.section_id === sectionId).level;

// ---- Synthetic parts of each show ----
const plusMinutes = (iso, minutes, tz) => zonedTime(Date.parse(iso) + minutes * 60000, tz);
const tzOf = id => VENUES.find(v => v.venue_id === id).time_zone;
const genre = e => e.venue_id === 'venue-volksoper-wien' ? e.facts.genre : null;
// How long a show runs (minutes).
function duration(e) {
  if (e.venue_id === 'venue-volksoper-wien') return {musical: 165, operetta: 165, opera: 165, ballet: 120, family: 120, concert: 120, other: 120}[genre(e)];
  if (e.venue_id === 'venue-waldbuehne-berlin') return 150;
  if (e.performer === 'Hertha BSC') return 115;
  if (/NFL/.test(e.title)) return 210;
  return e.kind === 'sports' ? 150 : 180;
}
// Face values in cents by level.
const PRICE = {
  hertha: {Unterring: 4400, Oberring: 3000}, sports: {Unterring: 8500, Oberring: 5500}, nfl: {Unterring: 14500, Oberring: 9500}, women: {Unterring: 1500, Oberring: 1000},
  stadiumConcert: {Unterring: 11000, Oberring: 8500},
  waldbuehne: {'Inner ring': 8900, 'Middle ring': 7500, 'Outer ring': 6200}, philharmonic: {'Inner ring': 9500, 'Middle ring': 7900, 'Outer ring': 6500},
  volksoper: {Logen: 11000, Parkett: 8500, Balkon: 7200, Galerie: 4000},
};
function prices(e) {
  if (e.venue_id === 'venue-volksoper-wien') {
    const f = {family: 0.6, concert: 0.7, ballet: 0.9}[genre(e)] ?? 1;
    return Object.fromEntries(Object.entries(PRICE.volksoper).map(([k, v]) => [k, Math.round(v * f / 50) * 50]));
  }
  if (e.venue_id === 'venue-waldbuehne-berlin') return /philharmoniker/i.test(e.title) ? PRICE.philharmonic : PRICE.waldbuehne;
  if (e.performer === 'Hertha BSC') return PRICE.hertha;
  if (/frauen/i.test(e.title)) return PRICE.women;
  if (/NFL/.test(e.title)) return PRICE.nfl;
  return e.kind === 'sports' ? PRICE.sports : PRICE.stadiumConcert;
}
// Resale rules: Berlin shows cap resale at 120% of face value; at the Volksoper operas, operettas, ballets and concerts carry
// the cap and close listing a day ahead, musicals and family pieces have no cap.
function rules(e) {
  if (e.venue_id === 'venue-volksoper-wien') {
    return ['musical', 'family', 'other'].includes(genre(e)) ? {price_cap_ratio: null, listing_cutoff_hours: 2, delivery_methods: ['mobile_transfer', 'instant'], reschedule_refund_days: 7}
      : {price_cap_ratio: 1.2, listing_cutoff_hours: 24, delivery_methods: ['mobile_transfer'], reschedule_refund_days: 0};
  }
  if (e.performer === 'Hertha BSC') return {price_cap_ratio: 1.2, listing_cutoff_hours: 6, delivery_methods: ['mobile_transfer', 'instant'], reschedule_refund_days: 14};
  if (e.kind === 'sports') return {price_cap_ratio: 1.2, listing_cutoff_hours: 12, delivery_methods: ['mobile_transfer'], reschedule_refund_days: 14};
  return {price_cap_ratio: 1.2, listing_cutoff_hours: 24, delivery_methods: ['mobile_transfer'], reschedule_refund_days: 0};
}
// Announcement: the Volksoper's season programme in spring, the league's fixture list in early July, another sports
// event six weeks ahead, a concert seven months ahead; nothing before the window opens.
const OPENS = wall('2025-01-02', '10:00'), FIRST_MORNING = '2025-01-01T08:17:43+01:00';
const SEASON = [['2025-07-01', wall('2025-01-01', '08:00')], ['2026-07-01', wall('2025-04-08', '10:00')], ['2027-07-01', wall('2026-04-14', '10:00')]];
const FIXTURES = [['2025-07-01', wall('2025-01-01', '08:00')], ['2026-07-01', wall('2025-07-03', '12:00')], ['2027-07-01', wall('2026-07-02', '12:00')]];
function announced(e) {
  const start = Date.parse(e.starts_at), day = 86400000;
  let t = null;
  // A concert announced for after the window: the first archived programme page that lists it.
  if (e.after_window && e.facts?.first_listed) return released(zonedTime(Date.parse(e.facts.first_listed), 'Europe/Berlin'));
  if (e.after_window && e.kind === 'sports' && e.performer !== 'Hertha BSC') t = wall('2026-07-02', '12:00');
  else if (e.venue_id === 'venue-volksoper-wien') t = SEASON.find(([until]) => e.starts_at.slice(0, 10) < until)[1];
  else if (e.performer === 'Hertha BSC') t = FIXTURES.find(([until]) => e.starts_at.slice(0, 10) < until)[1];
  else if (!t) t = wall(new Date(start - (e.kind === 'sports' ? 42 : 210) * day).toISOString().slice(0, 10), e.kind === 'sports' ? '12:00' : '10:00');
  // An event first read on the venue's live page (read_on) was announced by then: no later than two days before it.
  if (e.read_on && e.after_window && Date.parse(t) > Date.parse(wall(e.read_on, '10:00')) - 2 * day) t = wall(new Date(Date.parse(e.read_on + 'T12:00:00Z') - 2 * day).toISOString().slice(0, 10), '10:00');
  // Announced before the window opened (the 2024-25 season, and shows in its first weeks): the record says the window's
  // first morning.
  if (Date.parse(t) <= Date.parse(OPENS) || start - Date.parse(t) < 5 * 86400000 && e.starts_at < '2025-02') return FIRST_MORNING;
  return released(t);
}
// How much a show sells for, relative to face value.
const demand = e => e.performer === 'Hertha BSC' ? 0.95 : e.venue_id === 'venue-volksoper-wien' ? (e.starts_at.slice(5, 7) === '12' ? 1.15 : 1.0) : 1.1;

// ---- Shows ----
const pinned = new Map([...fixtures.shows, ...owen.shows].map(s => [s.show_id, s]));
const shows = EVENTS.map(e => {
  const venue = venues.find(v => v.venue_id === e.venue_id), p = prices(e), fixed = pinned.get(e.event_id);
  const fixedFace = new Map((fixed?.face_values ?? []).map(f => [f.section_id, f.face_value_cents]));
  const face_values = venue.sections.map(s => ({section_id: s.section_id, face_value_cents: fixedFace.get(s.section_id) ?? p[levelOf(e.venue_id, s.section_id)]}));
  const record = {show_id: e.event_id, title: e.title, kind: e.kind, performer: e.performer, venue_id: e.venue_id,
    announced_at: fixed ? fixed.announced_at : announced(e), starts_at: e.starts_at, ends_at: fixed ? fixed.ends_at : plusMinutes(e.starts_at, duration(e), tzOf(e.venue_id)),
    face_values, rules: fixed ? fixed.rules : rules(e), changes: []};
  return {record, demand: {level: demand(e), genre: genre(e)}};
}).sort((a, b) => Date.parse(a.record.starts_at) - Date.parse(b.record.starts_at) || a.record.show_id.localeCompare(b.record.show_id));
for (const id of pinned.keys()) if (!shows.some(s => s.record.show_id === id)) throw Error('Fixture show ' + id + ' is not in data/real/events.json');

// No show changes: a postponement or cancellation of a real event would have to be real, and the sources list none.
const showChanges = [];
const finalTimes = record => ({starts_at: record.starts_at, ends_at: record.ends_at, cancelled: false, cancelled_at: null});

module.exports = {venues, shows, showChanges, finalTimes, genre};
