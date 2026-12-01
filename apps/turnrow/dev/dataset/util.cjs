'use strict';
// Shared helpers for the dataset generator: a fixed-seed generator, local wall times in America/Los_Angeles written
// with their offset (-08:00 in winter, -07:00 in summer), and calendar arithmetic. No clock or randomness from the host.
const {zonedTime} = require('../../src/domain-utils.cjs');
const TZ = 'America/Los_Angeles';

// mulberry32: a small deterministic generator, so the dataset rebuilds byte-identically.
function generator(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const g = {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: list => list[Math.floor(next() * list.length)],
    chance: p => next() < p,
    // A weighted choice from [[value, weight], ...].
    weighted: pairs => {
      const total = pairs.reduce((n, [, w]) => n + w, 0);
      let r = next() * total;
      for (const [v, w] of pairs) {if ((r -= w) < 0) return v;}
      return pairs[pairs.length - 1][0];
    },
    shuffle: list => {const out = [...list]; for (let i = out.length - 1; i > 0; i--) {const j = Math.floor(next() * (i + 1)); [out[i], out[j]] = [out[j], out[i]];} return out;},
  };
  return g;
}

// The instant of a local date and HH:MM in Los Angeles, written with its offset.
function wall(date, hhmm) {
  const [y, m, d] = date.split('-').map(Number), [h, mi] = hhmm.split(':').map(Number), base = Date.UTC(y, m - 1, d, h, mi);
  let ms = base + 8 * 3600000;
  for (let i = 0; i < 2; i++) ms = base + (zonedTime(ms, TZ).endsWith('-07:00') ? 7 : 8) * 3600000;
  return zonedTime(ms, TZ);
}
const at = ms => zonedTime(ms, TZ);
const ms = iso => Date.parse(iso);
const plusMinutes = (iso, minutes) => at(ms(iso) + Math.round(minutes) * 60000);
const plusHours = (iso, hours) => plusMinutes(iso, hours * 60);
const addDays = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const dateOf = iso => iso.slice(0, 10);
const weekday = date => new Date(Date.parse(date + 'T12:00:00Z')).getUTCDay(); // 0 Sunday .. 6 Saturday
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const hhmm = (hour, minute) => String(hour).padStart(2, '0') + ':' + String(minute).padStart(2, '0');
const between = (a, b) => ms(a) <= ms(b);

// People and systems act at any second, not on the minute. The seconds come from the time itself (a hash), not from the
// generator, so adding them draws nothing and leaves every other value as it was; equal times stay equal.
function secondsOf(iso) {let h = 2166136261; for (const c of iso) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return 1 + h % 59;}
const withSeconds = iso => iso.slice(17, 19) === '00' ? zonedTime(Date.parse(iso) + secondsOf(iso) * 1000, TZ) : iso;
// A release (a show announced, a season schedule published) goes out in the 40 minutes before the on-sale hour it was
// planned for, at its own minute and second; every show in one release shares that time.
function released(iso) {let h = 2166136261; for (const c of 'release ' + iso) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return zonedTime(Date.parse(iso) - (1 + h % 40) * 60000 + (h >>> 8) % 60 * 1000, TZ);}

// A local time on a date at a plausible hour for a person (morning to late evening, evenings and weekends busier).
function personalTime(g, date, {from = 7, to = 23} = {}) {
  const wd = weekday(date), weekend = wd === 0 || wd === 6;
  const hour = g.weighted(Array.from({length: to - from}, (_, i) => {
    const h = from + i, evening = h >= 18 && h <= 22, lunch = h >= 12 && h <= 13, work = h >= 9 && h <= 16 && !weekend;
    return [h, evening ? 3 : lunch ? 2 : work ? 0.8 : weekend ? 1.6 : 1];
  }));
  return withSeconds(wall(date, hhmm(hour, g.int(0, 59))));
}

module.exports = {TZ, generator, wall, at, ms, plusMinutes, plusHours, addDays, dateOf, weekday, WEEKDAYS, MONTHS, hhmm, between, personalTime, withSeconds, released};
