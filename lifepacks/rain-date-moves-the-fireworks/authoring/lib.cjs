'use strict';
// Small helpers shared by the authoring scripts of this package: a seeded random source,
// America/New_York dates and the record shapes of the five Apps. Nothing here reads the clock,
// so the same source always writes the same records.

const TZ = 'America/New_York';
// The two sessions. Every seeded record is older than the first one.
const SESSION_TIMES = { s1: ['2026-07-03', '07:10'], s2: ['2026-07-04', '08:00'] };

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
// Daylight time in the years these records touch (second Sunday of March to first Sunday of November).
// Local times between 02:00 and 03:00 on the change days are never used.
const DAYLIGHT = [['2019-03-10', '2019-11-03'], ['2023-03-12', '2023-11-05'], ['2024-03-10', '2024-11-03'], ['2025-03-09', '2025-11-02'], ['2026-03-08', '2026-11-01']];
const offsetFor = (date) => (DAYLIGHT.some(([from, to]) => date >= from && date < to) ? '-04:00' : '-05:00');
const at = (date, time) => `${date}T${time.length === 5 ? `${time}:00` : time}${offsetFor(date)}`;
const pad = (n) => String(n).padStart(2, '0');
const utcNoon = (date) => new Date(`${date}T12:00:00Z`);
const addDays = (date, n) => new Date(utcNoon(date).getTime() + n * 86400000).toISOString().slice(0, 10);
const weekday = (date) => utcNoon(date).getUTCDay(); // 0 Sunday ... 6 Saturday
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dayName = (date) => WEEKDAYS[weekday(date)];
const monthName = (date) => MONTHS[+date.slice(5, 7) - 1];
// "July 4" and "Saturday July 4"
const monthDay = (date) => `${monthName(date)} ${+date.slice(8, 10)}`;
const longDate = (date) => `${dayName(date)} ${monthDay(date)}`;
function* days(from, to) { for (let d = from; d <= to; d = addDays(d, 1)) yield d; }
// Adds minutes to an "HH:MM" time on the same day.
const addMinutes = (time, minutes) => {
  const total = +time.slice(0, 2) * 60 + +time.slice(3, 5) + minutes;
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
};
// "6:30 p.m." from "18:30", the way the people in these records write a time.
const clock12 = (time) => {
  const h = +time.slice(0, 2);
  const m = time.slice(3, 5);
  return `${((h + 11) % 12) + 1}${m === '00' ? '' : `:${m}`} ${h < 12 ? 'a.m.' : 'p.m.'}`;
};
// The local calendar date and time of a timestamp, in America/New_York.
const localDate = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const localTime = (iso) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));

// ---------------------------------------------------------------- record shapes
const seeded = (when) => ({ created_at: when, updated_at: when, history: [{ at: when, action: 'seeded' }] });
const slug = (text) => text.toLowerCase().replace(/[éèê]/g, 'e').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

module.exports = { TZ, SESSION_TIMES, rng, offsetFor, at, pad, addDays, weekday, dayName, monthName, monthDay, longDate, days, addMinutes, clock12, localDate, localTime, seeded, slug, WEEKDAYS, MONTHS };
