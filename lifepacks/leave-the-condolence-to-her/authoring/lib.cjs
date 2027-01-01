'use strict';
// Small helpers shared by the authoring scripts of this package: a seeded random source,
// Europe/Dublin dates and the record shapes of the seven Apps. Nothing here reads the clock,
// so the same source always writes the same records.

const TZ = 'Europe/Dublin';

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

// ---------------------------------------------------------------- dates in Europe/Dublin
// Summer time in the years this history touches: from the last Sunday of March to the last
// Sunday of October the clocks are an hour ahead. Local times between 01:00 and 02:00 on the
// change days are never used.
const SUMMER = [['2024-03-31', '2024-10-27'], ['2025-03-30', '2025-10-26'], ['2026-03-29', '2026-10-25']];
const offsetFor = (date) => (SUMMER.some(([from, to]) => date >= from && date < to) ? '+01:00' : '+00:00');
const at = (date, time) => `${date}T${time.length === 5 ? `${time}:00` : time}${offsetFor(date)}`;
const pad = (n) => String(n).padStart(2, '0');
const utcNoon = (date) => new Date(`${date}T12:00:00Z`);
const addDays = (date, n) => new Date(utcNoon(date).getTime() + n * 86400000).toISOString().slice(0, 10);
const weekday = (date) => utcNoon(date).getUTCDay(); // 0 Sunday ... 6 Saturday
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dayName = (date) => WEEKDAYS[weekday(date)];
const monthName = (date) => MONTHS[+date.slice(5, 7) - 1];
// "3 February" and "Tuesday 3 February"
const dayMonth = (date) => `${+date.slice(8, 10)} ${monthName(date)}`;
const longDate = (date) => `${dayName(date)} ${dayMonth(date)}`;
function* days(from, to) { for (let d = from; d <= to; d = addDays(d, 1)) yield d; }
// Adds minutes to an "HH:MM" time on the same day.
const addMinutes = (time, minutes) => {
  const total = +time.slice(0, 2) * 60 + +time.slice(3, 5) + minutes;
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
};
// The local calendar date and time of a timestamp, in Europe/Dublin.
const localDate = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const localTime = (iso) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));

// ---------------------------------------------------------------- record shapes
const seeded = (when) => ({ created_at: when, updated_at: when, history: [{ at: when, action: 'seeded' }] });
// Accents are dropped in IDs and addresses: "Róisín" becomes "roisin".
const plain = (text) => text.normalize('NFD').replace(/[̀-ͯ]/g, '');
const slug = (text) => plain(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

module.exports = { TZ, rng, offsetFor, at, pad, addDays, weekday, dayName, monthName, dayMonth, longDate, days, addMinutes, localDate, localTime, seeded, plain, slug, WEEKDAYS, MONTHS };
