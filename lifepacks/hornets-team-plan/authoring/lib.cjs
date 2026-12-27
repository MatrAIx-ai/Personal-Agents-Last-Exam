'use strict';
// Shared helpers for the authoring scripts: local time with the right UTC offset (Columbus, Ohio keeps New York time)
// and a seeded random source, so every build writes the same records.

const TZ = 'America/New_York';

// "2026-11-19", "17:05" -> "2026-11-19T17:05:00-05:00", with the offset New York had at that moment.
function at(date, time) {
  for (const off of ['-04:00', '-05:00']) {
    const iso = `${date}T${time}:00${off}`;
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date(iso));
    const get = (t) => parts.find((p) => p.type === t).value;
    if (`${get('year')}-${get('month')}-${get('day')}` === date && `${get('hour')}:${get('minute')}` === time) return iso;
  }
  throw new Error(`no New York offset for ${date} ${time}`);
}

// Days from first to last, inclusive, as "YYYY-MM-DD".
function days(first, last) {
  const out = [];
  for (let d = new Date(`${first}T12:00:00Z`); d <= new Date(`${last}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}
const weekday = (date) => new Date(`${date}T12:00:00Z`).getUTCDay(); // 0 Sunday .. 6 Saturday
const addDays = (date, n) => { const d = new Date(`${date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const longDate = (date) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' });
const shortDate = (date) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric' });

// A small seeded generator, so every build writes the same records.
function seeded(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    pick: (list) => list[Math.floor(next() * list.length)],
    chance: (p) => next() < p,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
  };
}

module.exports = { TZ, at, days, weekday, addDays, longDate, shortDate, seeded };
