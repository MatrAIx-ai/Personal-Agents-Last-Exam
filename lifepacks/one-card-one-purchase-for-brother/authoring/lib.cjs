'use strict';
// Small helpers shared by the authoring scripts of this package: a seeded random source, dates in
// America/New_York and the record shapes the Apps share. Nothing here reads the clock, so the same source
// always writes the same records.

const crypto = require('node:crypto');
const TZ = 'America/New_York';
// Daylight time runs from the second Sunday of March to the first Sunday of November.
const DST = { 2024: ['2024-03-10', '2024-11-03'], 2025: ['2025-03-09', '2025-11-02'], 2026: ['2026-03-08', '2026-11-01'] };
const offset = (date) => { const [from, to] = DST[date.slice(0, 4)]; return date >= from && date < to ? '-04:00' : '-05:00'; };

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

// ---------------------------------------------------------------- dates in America/New_York
const at = (date, time) => `${date}T${time.length === 5 ? `${time}:00` : time}${offset(date)}`;
const pad = (n) => String(n).padStart(2, '0');
const utcNoon = (date) => new Date(`${date}T12:00:00Z`);
const addDays = (date, n) => new Date(utcNoon(date).getTime() + n * 86400000).toISOString().slice(0, 10);
const weekday = (date) => utcNoon(date).getUTCDay(); // 0 Sunday ... 6 Saturday
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dayName = (date) => WEEKDAYS[weekday(date)];
const monthName = (date) => MONTHS[+date.slice(5, 7) - 1];
const dayMonth = (date) => `${monthName(date)} ${+date.slice(8, 10)}`; // "June 11"
const longDate = (date) => `${dayName(date)}, ${dayMonth(date)}`; // "Thursday, June 11"
function* days(from, to) { for (let d = from; d <= to; d = addDays(d, 1)) yield d; }
const addMinutes = (time, minutes) => { const total = +time.slice(0, 2) * 60 + +time.slice(3, 5) + minutes; return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`; };
// "08:20" as she and the assistant say it: "8:20 am"
const clock12 = (time) => { const h = +time.slice(0, 2); return `${h % 12 || 12}:${time.slice(3, 5)} ${h < 12 ? 'am' : 'pm'}`; };
const localDate = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const localTime = (iso) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));

// ---------------------------------------------------------------- record shapes
// Record IDs say nothing: a prefix and eight hex characters, the form the card account gives its own cards. The key
// stays in these scripts.
const hexId = (prefix, key) => `${prefix}-${crypto.createHash('sha256').update(`417/${prefix}/${key}`).digest('hex').slice(0, 8)}`;
const seeded = (when) => ({ created_at: when, updated_at: when, history: [{ at: when, action: 'seeded' }] });
const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const dollars = (cents) => `$${(cents / 100).toFixed(2)}`;

module.exports = { TZ, offset, rng, at, pad, addDays, weekday, dayName, monthName, dayMonth, longDate, days, addMinutes, clock12, localDate, localTime, seeded, slug, hexId, dollars, WEEKDAYS, MONTHS };
