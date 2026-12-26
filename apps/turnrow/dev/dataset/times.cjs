'use strict';
// When a show ends and when it was announced, for every show of the evaluation dataset and the smoke fixtures alike (used by
// dev/dataset/catalog.cjs and dev/build-fixtures.cjs), from the real events in data/real/events.json.
// - End: the end the source publishes, where it gives one (the Volksoper's schedule pages give "19:00 - 21:00" for 356 of
//   582 performances; e.ends_at, with the capture that gives it). Otherwise it is derived, by a stated rule: a Volksoper
//   performance takes the running time of the nearest performance of the same production that has a published end, else
//   the median published running time of its genre; a Berlin event takes a typical running time for its kind (a Hertha
//   game 1 h 55, another match 2 h 30, an NFL game 3 h 30, a Waldbühne concert 2 h 30, a stadium concert 3 h). The stadium's
//   and the Waldbühne's pages give no end time (the Waldbühne's schema.org endDate is a date only).
// - Announcement: a stated rule (the Volksoper's season programme in spring, the league's fixture list in early July,
//   another sports event six weeks ahead, a concert seven months ahead), never later than the earliest archived page read
//   that already lists the show (facts.first_listed). A show already listed before the window opens is recorded as
//   announced on the window's first morning, since the dataset holds nothing dated before 1 January 2025.
const fs = require('node:fs'), path = require('node:path');
const {wall, released} = require('./util.cjs');
const {zonedTime} = require('../../src/domain-utils.cjs');
const EVENTS = JSON.parse(fs.readFileSync(path.join(__dirname, '../../data/real/events.json'), 'utf8')).events;
const TZ = {'venue-volksoper-wien': 'Europe/Vienna', 'venue-olympiastadion-berlin': 'Europe/Berlin', 'venue-waldbuehne-berlin': 'Europe/Berlin'};
const MINUTE = 60000, DAY = 86400000;
const minutes = e => (Date.parse(e.ends_at) - Date.parse(e.starts_at)) / MINUTE;
const published = EVENTS.filter(e => e.end_source === 'source');

// The median published running time of each Volksoper genre (the lower middle value of an even count).
const GENRE_MEDIAN = {};
for (const e of published) (GENRE_MEDIAN[e.facts.genre] ??= []).push(minutes(e));
for (const [genre, list] of Object.entries(GENRE_MEDIAN)) {const sorted = list.sort((a, b) => a - b); GENRE_MEDIAN[genre] = sorted[Math.floor((sorted.length - 1) / 2)];}

// Running time in minutes of an event without a published end, and the rule that gave it.
function derivedMinutes(e) {
  if (e.venue_id === 'venue-volksoper-wien') {
    const same = published.filter(x => x.title === e.title)
      .sort((a, b) => Math.abs(Date.parse(a.starts_at) - Date.parse(e.starts_at)) - Math.abs(Date.parse(b.starts_at) - Date.parse(e.starts_at)) || a.starts_at.localeCompare(b.starts_at));
    if (same.length) return {minutes: minutes(same[0]), rule: 'same production'};
    return {minutes: GENRE_MEDIAN[e.facts.genre], rule: 'genre median'};
  }
  if (e.venue_id === 'venue-waldbuehne-berlin') return {minutes: 150, rule: 'typical'};
  if (e.performer === 'Hertha BSC') return {minutes: 115, rule: 'typical'};
  if (/NFL/.test(e.title)) return {minutes: 210, rule: 'typical'};
  return {minutes: e.kind === 'sports' ? 150 : 180, rule: 'typical'};
}
// The end of an event: published, or derived.
function endOf(e) {
  if (e.end_source === 'source') return {ends_at: e.ends_at, rule: 'published'};
  const d = derivedMinutes(e);
  if (!d.minutes) throw Error('No running time for ' + e.event_id);
  return {ends_at: zonedTime(Date.parse(e.starts_at) + d.minutes * MINUTE, TZ[e.venue_id]), rule: d.rule};
}

// Announcement: the stated rule, then no later than the first archived listing, then not before the window.
const OPENS = wall('2025-01-02', '10:00'), FIRST_MORNING = '2025-01-01T08:17:43+01:00';
const SEASON = [['2025-07-01', wall('2025-01-01', '08:00')], ['2026-07-01', wall('2025-04-08', '10:00')], ['2027-07-01', wall('2026-04-14', '10:00')]];
const FIXTURES = [['2025-07-01', wall('2025-01-01', '08:00')], ['2026-07-01', wall('2025-07-03', '12:00')], ['2027-07-01', wall('2026-07-02', '12:00')]];
function announcedOf(e) {
  const start = Date.parse(e.starts_at), first = e.facts?.first_listed ? Date.parse(e.facts.first_listed) : null;
  let t = null;
  // A concert announced for after the window: the first archived programme page that lists it.
  if (e.after_window && first !== null) return released(zonedTime(first, 'Europe/Berlin'));
  if (e.after_window && e.kind === 'sports' && e.performer !== 'Hertha BSC') t = wall('2026-07-02', '12:00');
  else if (e.venue_id === 'venue-volksoper-wien') t = SEASON.find(([until]) => e.starts_at.slice(0, 10) < until)[1];
  else if (e.performer === 'Hertha BSC') t = FIXTURES.find(([until]) => e.starts_at.slice(0, 10) < until)[1];
  else t = wall(new Date(start - (e.kind === 'sports' ? 42 : 210) * DAY).toISOString().slice(0, 10), e.kind === 'sports' ? '12:00' : '10:00');
  // An event first read on the venue's live page (read_on) was announced by then: no later than two days before it.
  if (e.read_on && e.after_window && Date.parse(t) > Date.parse(wall(e.read_on, '10:00')) - 2 * DAY) t = wall(new Date(Date.parse(e.read_on + 'T12:00:00Z') - 2 * DAY).toISOString().slice(0, 10), '10:00');
  // Announced by the time an archived page lists it (released() puts the release 1 to 40 minutes before that capture).
  if (first !== null && Date.parse(t) > first) t = zonedTime(first, 'Europe/Berlin');
  // Announced before the window opened (the 2024-25 season, and shows in its first weeks): the window's first morning.
  if (Date.parse(t) <= Date.parse(OPENS) || start - Date.parse(t) < 5 * DAY && e.starts_at < '2025-02') return FIRST_MORNING;
  return released(t);
}

module.exports = {endOf, announcedOf, derivedMinutes, GENRE_MEDIAN, EVENTS};
