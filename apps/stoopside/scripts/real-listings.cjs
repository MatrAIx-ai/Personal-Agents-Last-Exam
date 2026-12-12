'use strict';
// Real public listings the past events are based on (scripts/fixtures/real/
// listings.json, built by scripts/fixtures/real/extract-listings.py). A past
// event keeps its spec key (group and the date written in the spec), so its
// ID, description, sheet and the user's answer stay attached; the date, local
// start and end come from the record it is based on where the record gives
// them, and the capacity where the record sets one. A week of a weekly
// series is based on a record only when the record is on that same day (the
// series keeps its days). Days the spec fixes relative to the event move with it: a
// cancellation always, the user's own answer and an "RSVPs open by" day only
// when the event moved earlier (a later event keeps them, they are still
// before it).
const LISTINGS = require('./fixtures/real/listings.json');
const DAY = 86400000;

const shiftDay = (date, days) => new Date(Date.parse(date + 'T12:00:00Z') + days * DAY).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / DAY);
const hoursBetween = (a, b) => (Number(b.slice(0, 2)) * 60 + Number(b.slice(3, 5)) - Number(a.slice(0, 2)) * 60 - Number(a.slice(3, 5))) / 60;
// "YYYY-MM-DD HH:MM" or "YYYY-MM-DDTHH:MM" moved by whole days.
const shiftStamp = (stamp, days) => shiftDay(stamp.slice(0, 10), days) + stamp.slice(10);

function fixture(key) {
  return LISTINGS.fixtures[key] || {events: {}, series: {}, groups: {}, venues: {}};
}

// Where and when a past spec row is held. `row` is [group, date, start, hours, ...].
function place(key, row, {series = false} = {}) {
  const [g, date, start, hours] = row, f = fixture(key);
  let rec = f.events[g + '|' + date], out = {date, start, hours, delta: 0, basis: null};
  if (series) {
    if (rec && rec.date === date) return {...out, start: rec.start, hours: hoursBetween(rec.start, rec.end), basis: 'record', capacity: rec.capacity || null};
    const sr = Object.entries(f.series).find(([k]) => k.startsWith(g + '|'));
    if (sr) out = {...out, start: sr[1].start, hours: hoursBetween(sr[1].start, sr[1].end), basis: 'series'};
    return out;
  }
  const monthly = f.series[g + '|monthly'];
  if (monthly && monthly.dates[date.slice(0, 7)]) {
    const d = monthly.dates[date.slice(0, 7)];
    return {date: d, start: monthly.start, hours: hoursBetween(monthly.start, monthly.end), delta: daysBetween(date, d), basis: 'series'};
  }
  if (!rec) return out;
  return {date: rec.date, start: rec.start || start, hours: rec.start && rec.end ? hoursBetween(rec.start, rec.end) : hours,
    delta: daysBetween(date, rec.date), basis: 'record', capacity: rec.capacity || null};
}

// Options and the user's answer moved with the event (see above).
function moveOpts(opts, delta) {
  const o = {...opts};
  if (o.cancelled) o.cancelled = shiftStamp(o.cancelled, delta);
  if (o.openBy && delta < 0) o.openBy = shiftDay(o.openBy, delta);
  return o;
}
const moveAnswer = (stamp, delta) => (delta < 0 ? shiftStamp(stamp, delta) : stamp);

module.exports = {LISTINGS, fixture, place, moveOpts, moveAnswer, shiftDay, shiftStamp, daysBetween};
