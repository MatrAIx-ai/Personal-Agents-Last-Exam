'use strict';
// Small helpers shared by the authoring scripts of this package: a seeded random source, dates in America/Phoenix
// and the record shapes the Apps share. Nothing here reads the clock, so the same source always writes the same
// records. Phoenix is on -07:00 all year.

const TZ = 'America/Phoenix';
const OFFSET = '-07:00';
const SHIFT_MS = -7 * 3600000;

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
const monthDay = (date) => `${monthName(date)} ${+date.slice(8, 10)}`; // "March 12"
const longDate = (date) => `${dayName(date)}, ${monthDay(date)}`; // "Thursday, March 12"
const mondayOf = (date) => addDays(date, -((weekday(date) + 6) % 7));
function* days(from, to) { for (let d = from; d <= to; d = addDays(d, 1)) yield d; }
// The local date and time of any instant.
const localDate = (iso) => new Date(Date.parse(iso) + SHIFT_MS).toISOString().slice(0, 10);
const localTime = (iso) => new Date(Date.parse(iso) + SHIFT_MS).toISOString().slice(11, 16);
const dollars = (cents) => `$${(cents / 100).toFixed(2).replace(/\B(?=(\d{3})+\.)/g, ',')}`;

const seeded = (when) => ({ created_at: when, updated_at: when, history: [{ at: when, action: 'seeded' }] });

module.exports = { TZ, OFFSET, rng, at, pad, addDays, weekday, dayName, monthName, monthDay, longDate, mondayOf, days, localDate, localTime, dollars, seeded, WEEKDAYS, MONTHS };
