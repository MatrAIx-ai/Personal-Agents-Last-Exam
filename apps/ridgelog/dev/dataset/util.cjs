'use strict';
// Shared helpers for dev/build-dataset.cjs: fixed-seed random streams, calendar dates and local times in
// America/Los_Angeles. Deterministic: nothing here reads the host clock or time zone.
const crypto = require('node:crypto');
const {zonedInstant, zonedTime, localDate} = require('../../src/domain-utils.cjs');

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
  const r = {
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
  return r;
}
// A fixed number in [0, 1) for a name, for choices that must not depend on draw order.
const unit = (...parts) => crypto.createHash('sha256').update(parts.join('/')).digest().readUInt32BE(0) / 4294967296;

// ---- Calendar dates (YYYY-MM-DD) ----
const dms = d => Date.parse(d + 'T00:00:00Z');
const ymd = ms => new Date(ms).toISOString().slice(0, 10);
const addDays = (d, n) => ymd(dms(d) + n * DAY);
const between = (a, b) => Math.round((dms(b) - dms(a)) / DAY);
const weekday = d => new Date(dms(d)).getUTCDay(); // 0 Sunday
const days = (from, to) => {const out = []; for (let t = dms(from); t <= dms(to); t += DAY) out.push(ymd(t)); return out;};
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dayName = d => WEEKDAYS[weekday(d)];
const monthDay = d => MONTHS[Number(d.slice(5, 7)) - 1] + ' ' + Number(d.slice(8));
const longDate = d => dayName(d) + ', ' + monthDay(d);
const month = d => Number(d.slice(5, 7));
const doy = d => between(d.slice(0, 4) + '-01-01', d);

// US federal holidays in the window, and the days around them that people treat as a long weekend.
function nth(y, m, wd, n) {let d = 1; while (new Date(Date.UTC(y, m - 1, d)).getUTCDay() !== wd) d++; return y + '-' + String(m).padStart(2, '0') + '-' + String(d + 7 * (n - 1)).padStart(2, '0');}
function lastMonday(y, m) {const end = new Date(Date.UTC(y, m, 0)).getUTCDate(); let d = end; while (new Date(Date.UTC(y, m - 1, d)).getUTCDay() !== 1) d--; return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');}
const HOLIDAYS = {};
for (const y of [2025, 2026]) {
  Object.assign(HOLIDAYS, {
    [y + '-01-01']: 'New Year\'s Day', [nth(y, 1, 1, 3)]: 'Martin Luther King Jr. Day', [nth(y, 2, 1, 3)]: 'Presidents\' Day',
    [lastMonday(y, 5)]: 'Memorial Day', [y + '-06-19']: 'Juneteenth', [y + '-07-04']: 'the Fourth of July', [nth(y, 9, 1, 1)]: 'Labor Day',
    [nth(y, 11, 4, 4)]: 'Thanksgiving', [addDays(nth(y, 11, 4, 4), 1)]: 'the day after Thanksgiving', [y + '-12-25']: 'Christmas',
  });
}
const isHoliday = d => Object.hasOwn(HOLIDAYS, d);
const dayOff = d => weekday(d) === 0 || weekday(d) === 6 || isHoliday(d);
// Long weekends: a named holiday on a Monday or Friday makes the adjacent weekend days part of it.
function holidayWeekend(d) {
  for (const [h, name] of Object.entries(HOLIDAYS)) {
    const w = weekday(h), span = w === 1 ? [addDays(h, -2), h] : w === 5 ? [h, addDays(h, 2)] : w === 4 ? [h, addDays(h, 3)] : w === 6 ? [h, addDays(h, 1)] : [h, h];
    if (d >= span[0] && d <= span[1]) return name;
  }
  return null;
}

// ---- Local times ----
const pad = n => String(n).padStart(2, '0');
// Milliseconds for a local date and time in America/Los_Angeles.
const msAt = (date, h, m, s = 0) => zonedInstant(date, pad(h) + ':' + pad(m), LA) + s * 1000;
// An ISO time with the Pacific offset of that instant (PST or PDT).
const iso = ms => zonedTime(ms, LA);
const at = (date, h, m, s = 0) => iso(msAt(date, h, m, s));
const dateOf = value => localDate(value, LA);
const minutes = value => {const t = iso(Date.parse(value)); return Number(t.slice(11, 13)) * 60 + Number(t.slice(14, 16));};
const hhmm = mins => pad(Math.floor(mins / 60)) + ':' + pad(mins % 60);
// "6:40 am"-style clock text.
const clockText = mins => {const h = Math.floor(mins / 60), m = mins % 60; return (h % 12 || 12) + ':' + pad(m) + (h < 12 ? ' am' : ' pm');};

const round1 = n => Math.round(n * 10) / 10;
const round2 = n => Math.round(n * 100) / 100;
const commas = n => n.toLocaleString('en-US');
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

module.exports = {
  LA, DAY, stream, unit, dms, ymd, addDays, between, weekday, days, WEEKDAYS, MONTHS, dayName, monthDay, longDate, month, doy,
  HOLIDAYS, isHoliday, dayOff, holidayWeekend, pad, msAt, iso, at, dateOf, minutes, hhmm, clockText, round1, round2, commas, ORDINALS, NUMBERS,
};
