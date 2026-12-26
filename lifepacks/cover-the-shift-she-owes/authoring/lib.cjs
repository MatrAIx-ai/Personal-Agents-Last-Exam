'use strict';
// Small helpers shared by the authoring scripts of this package: a seeded random source, dates in
// Africa/Johannesburg and the record shapes the Apps share. Nothing here reads the clock, so the same source
// always writes the same records. Cape Town is on +02:00 all year.

const TZ = 'Africa/Johannesburg';
const OFFSET = '+02:00';

// ---------------------------------------------------------------- random, seeded
function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  return { next, int, pick: (list) => list[int(0, list.length - 1)] };
}

// ---------------------------------------------------------------- dates
const at = (date, time) => `${date}T${time.length === 5 ? `${time}:00` : time}${OFFSET}`;
const pad = (n) => String(n).padStart(2, '0');
const utcNoon = (date) => new Date(`${date}T12:00:00Z`);
const addDays = (date, n) => new Date(utcNoon(date).getTime() + n * 86400000).toISOString().slice(0, 10);
const weekday = (date) => utcNoon(date).getUTCDay(); // 0 Sunday ... 6 Saturday
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dayName = (date) => WEEKDAYS[weekday(date)];
const monthName = (date) => MONTHS[+date.slice(5, 7) - 1];
const dayMonth = (date) => `${+date.slice(8, 10)} ${monthName(date)}`; // "14 March"
const longDate = (date) => `${dayName(date)} ${dayMonth(date)}`; // "Saturday 14 March"
const mondayOf = (date) => addDays(date, -((weekday(date) + 6) % 7));
function* days(from, to) { for (let d = from; d <= to; d = addDays(d, 1)) yield d; }
const addMinutes = (time, minutes) => { const total = +time.slice(0, 2) * 60 + +time.slice(3, 5) + minutes; return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`; };
const hoursBetween = (from, to) => (Date.parse(to) - Date.parse(from)) / 3600000;
// Every stored time carries +02:00, so the local date and time are the first characters of it.
const localDate = (iso) => new Date(Date.parse(iso) + 7200000).toISOString().slice(0, 10);
const localTime = (iso) => new Date(Date.parse(iso) + 7200000).toISOString().slice(11, 16);
const isoOf = (instant) => `${new Date(instant + 7200000).toISOString().slice(0, 19)}${OFFSET}`;

// ---------------------------------------------------------------- record shapes
const seeded = (when) => ({ created_at: when, updated_at: when, history: [{ at: when, action: 'seeded' }] });
const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

module.exports = { TZ, OFFSET, rng, at, pad, addDays, weekday, dayName, monthName, dayMonth, longDate, mondayOf, days, addMinutes, hoursBetween, localDate, localTime, isoOf, seeded, slug, WEEKDAYS, MONTHS };
