'use strict';
// Shared helpers for dev/build-dataset.cjs: fixed-seed random streams, calendar dates and local times in
// America/Los_Angeles. Deterministic: nothing here reads the host clock, the host time zone or the host locale.
const crypto = require('node:crypto');
const {wallInstant, zonedTime, localDate} = require('../../src/domain-utils.cjs');

const LA = 'America/Los_Angeles';
const DAY = 86400000;

// mulberry32: a small fixed-seed generator. Each part of the dataset draws from its own stream, so editing one part
// does not reshuffle the others.
function stream(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = state + 0x6D2B79F5 >>> 0;
    let t = state;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (a, b) => a + Math.floor(next() * (b - a + 1)),
    pick: list => list[Math.floor(next() * list.length)],
    chance: p => next() < p,
    // Weighted pick: items are [value, weight].
    weighted(items) {
      const total = items.reduce((n, [, w]) => n + w, 0);
      let x = next() * total;
      for (const [v, w] of items) {if ((x -= w) < 0) return v;}
      return items[items.length - 1][0];
    },
    shuffle(list) {const a = [...list]; for (let i = a.length - 1; i > 0; i--) {const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]];} return a;},
  };
}
// A stream keyed by name, for choices that must not depend on draw order elsewhere.
const keyed = (...parts) => stream(crypto.createHash('sha256').update(parts.join('/')).digest().readUInt32BE(0));

// ---- Calendar dates (YYYY-MM-DD) ----
const dms = d => Date.parse(d + 'T00:00:00Z');
const ymd = ms => new Date(ms).toISOString().slice(0, 10);
const addDays = (d, n) => ymd(dms(d) + n * DAY);
const between = (a, b) => Math.round((dms(b) - dms(a)) / DAY);
const weekday = d => new Date(dms(d)).getUTCDay(); // 0 Sunday
const days = (from, to) => {const out = []; for (let t = dms(from); t <= dms(to); t += DAY) out.push(ymd(t)); return out;};
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const month = d => Number(d.slice(5, 7));

// US federal holidays in the window (and Halloween and New Year's Eve, which channels mark too).
function nth(y, m, wd, n) {let d = 1; while (new Date(Date.UTC(y, m - 1, d)).getUTCDay() !== wd) d++; return y + '-' + String(m).padStart(2, '0') + '-' + String(d + 7 * (n - 1)).padStart(2, '0');}
function lastMonday(y, m) {let d = new Date(Date.UTC(y, m, 0)).getUTCDate(); while (new Date(Date.UTC(y, m - 1, d)).getUTCDay() !== 1) d--; return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');}
const HOLIDAYS = {};
for (const y of [2025, 2026]) {
  Object.assign(HOLIDAYS, {
    [y + '-01-01']: 'New Year\'s Day', [nth(y, 1, 1, 3)]: 'Martin Luther King Jr. Day', [nth(y, 2, 1, 3)]: 'Presidents\' Day',
    [lastMonday(y, 5)]: 'Memorial Day', [y + '-06-19']: 'Juneteenth', [y + '-07-04']: 'the Fourth of July', [nth(y, 9, 1, 1)]: 'Labor Day',
    [nth(y, 11, 4, 4)]: 'Thanksgiving', [addDays(nth(y, 11, 4, 4), 1)]: 'the day after Thanksgiving', [y + '-12-24']: 'Christmas Eve',
    [y + '-12-25']: 'Christmas',
  });
}
const isHoliday = d => Object.hasOwn(HOLIDAYS, d);
const dayOff = d => weekday(d) === 0 || weekday(d) === 6 || isHoliday(d);
const thanksgiving = y => nth(y, 11, 4, 4);

// Tali's school calendar (the district's, written for this dataset): terms, breaks and summer.
const TERMS = [['2025-08-20', '2025-12-19'], ['2026-01-06', '2026-06-11'], ['2026-08-19', '2026-12-18']];
const BREAKS = [['2026-03-30', '2026-04-03'], ['2026-11-23', '2026-11-27'], ['2025-11-24', '2025-11-28']];
const schoolDay = d => !dayOff(d) && TERMS.some(([a, b]) => d >= a && d <= b) && !BREAKS.some(([a, b]) => d >= a && d <= b);

// ---- Local times ----
const pad = n => String(n).padStart(2, '0');
// Milliseconds for a local date and time (minutes after midnight, seconds) in America/Los_Angeles.
function msAt(date, minutes, seconds = 0) {
  const [y, m, d] = date.split('-').map(Number), day = Math.floor(minutes / 1440), mins = minutes - day * 1440;
  const [yy, mm, dd] = addDays(date, day).split('-').map(Number);
  return wallInstant(day ? yy : y, day ? mm : m, day ? dd : d, Math.floor(mins / 60), mins % 60, seconds, LA);
}
// An ISO time with the Pacific offset of that instant (PST or PDT).
const iso = ms => zonedTime(ms, LA);
const dateOf = value => localDate(value, LA);
const minutesOf = value => {const t = iso(typeof value === 'number' ? value : Date.parse(value)); return Number(t.slice(11, 13)) * 60 + Number(t.slice(14, 16));};
const sec = clock => clock.split(':').map(Number).reduce((total, n) => total * 60 + n, 0);

module.exports = {LA, DAY, stream, keyed, dms, ymd, addDays, between, weekday, days, WEEKDAYS, MONTHS, month, HOLIDAYS, isHoliday, dayOff,
  thanksgiving, TERMS, BREAKS, schoolDay, pad, msAt, iso, dateOf, minutesOf, sec};
