'use strict';
// Small helpers shared by the authoring scripts of this package: a seeded random source, dates in
// Europe/London and the record shapes the Apps share. Nothing here reads the clock, so the same source
// always writes the same records.

const TZ = 'Europe/London';
// Summer time runs from the last Sunday of March to the last Sunday of October.
const BST = { 2025: ['2025-03-30', '2025-10-26'], 2026: ['2026-03-29', '2026-10-25'] };
const offset = (date) => { const [from, to] = BST[date.slice(0, 4)]; return date >= from && date < to ? '+01:00' : '+00:00'; };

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

// ---------------------------------------------------------------- dates in Europe/London
const at = (date, time) => `${date}T${time.length === 5 ? `${time}:00` : time}${offset(date)}`;
const pad = (n) => String(n).padStart(2, '0');
const utcNoon = (date) => new Date(`${date}T12:00:00Z`);
const addDays = (date, n) => new Date(utcNoon(date).getTime() + n * 86400000).toISOString().slice(0, 10);
const weekday = (date) => utcNoon(date).getUTCDay(); // 0 Sunday ... 6 Saturday
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dayName = (date) => WEEKDAYS[weekday(date)];
const monthName = (date) => MONTHS[+date.slice(5, 7) - 1];
const dayMonth = (date) => `${+date.slice(8, 10)} ${monthName(date)}`; // "26 June"
const longDate = (date) => `${dayName(date)} ${dayMonth(date)}`; // "Friday 26 June"
const localDate = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));

// ---------------------------------------------------------------- record shapes
const seeded = (when, action = 'seeded') => ({ created_at: when, updated_at: when, history: [{ at: when, action }] });
const pounds = (pence) => `£${Math.floor(pence / 100).toLocaleString('en-GB')}.${pad(pence % 100)}`;

module.exports = { TZ, offset, rng, at, pad, addDays, weekday, dayName, monthName, dayMonth, longDate, localDate, seeded, pounds, WEEKDAYS, MONTHS };
