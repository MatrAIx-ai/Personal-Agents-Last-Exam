'use strict';
// Small helpers shared by the authoring scripts of this package: a seeded random source, dates in
// America/New_York and the record shapes the Apps share. Nothing here reads the clock, so the same
// source always writes the same records.

const TZ = 'America/New_York';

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
  return {
    next,
    int,
    chance: (p) => next() < p,
    pick: (list) => list[int(0, list.length - 1)],
    shuffle: (list) => {
      const out = list.slice();
      for (let i = out.length - 1; i > 0; i -= 1) { const j = int(0, i); [out[i], out[j]] = [out[j], out[i]]; }
      return out;
    },
  };
}

// ---------------------------------------------------------------- dates in America/New_York
// Daylight time in the years this history touches: from the second Sunday of March to the first
// Sunday of November the clocks are at -04:00, otherwise at -05:00. Local times between 01:00 and
// 03:00 on the change days are never used.
const SUMMER = [['2025-03-09', '2025-11-02'], ['2026-03-08', '2026-11-01']];
const offsetFor = (date) => (SUMMER.some(([from, to]) => date >= from && date < to) ? '-04:00' : '-05:00');
const at = (date, time) => `${date}T${time.length === 5 ? `${time}:00` : time}${offsetFor(date)}`;
const pad = (n) => String(n).padStart(2, '0');
const utcNoon = (date) => new Date(`${date}T12:00:00Z`);
const addDays = (date, n) => new Date(utcNoon(date).getTime() + n * 86400000).toISOString().slice(0, 10);
const weekday = (date) => utcNoon(date).getUTCDay(); // 0 Sunday ... 6 Saturday
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dayName = (date) => WEEKDAYS[weekday(date)];
const monthName = (date) => MONTHS[+date.slice(5, 7) - 1];
// "April 17" and "Friday, April 17", the way Daniel and the school write dates.
const monthDay = (date) => `${monthName(date)} ${+date.slice(8, 10)}`;
const longDate = (date) => `${dayName(date)}, ${monthDay(date)}`;
function* days(from, to) { for (let d = from; d <= to; d = addDays(d, 1)) yield d; }
// Adds minutes to an "HH:MM" time on the same day.
const addMinutes = (time, minutes) => {
  const total = +time.slice(0, 2) * 60 + +time.slice(3, 5) + minutes;
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
};
// The local calendar date and time of a timestamp, in America/New_York.
const localDate = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const localTime = (iso) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));
// "4:00 p.m.", the way the school writes a time.
const clock12 = (time) => { const h = +time.slice(0, 2); return `${h % 12 || 12}:${time.slice(3, 5)} ${h < 12 ? 'a.m.' : 'p.m.'}`; };

// ---------------------------------------------------------------- record shapes
const seeded = (when) => ({ created_at: when, updated_at: when, history: [{ at: when, action: 'seeded' }] });
const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const money = (cents) => `$${(cents / 100).toFixed(2)}`;

module.exports = { TZ, rng, offsetFor, at, pad, addDays, weekday, dayName, monthName, monthDay, longDate, days, addMinutes, localDate, localTime, clock12, seeded, slug, money, WEEKDAYS, MONTHS };
