'use strict';
// Small helpers shared by the authoring scripts of this package: a seeded random source, dates in the two places
// Nilufar lives in this history (Chicago until 19 September 2025, Samarkand from then on) and the record shapes of
// the Apps. Nothing here reads the clock, so the same source always writes the same records.

// The task's own time zone: the sessions, the event and the history count are in Samarkand.
const TZ = 'Asia/Samarkand';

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

// ---------------------------------------------------------------- dates
// Samarkand keeps +05:00 all year. Chicago is on -05:00 (daylight time) between the US change days and on -06:00
// otherwise. Local times between 01:00 and 03:00 on the change days are never used.
const CHICAGO_SUMMER = [['2025-03-09', '2025-11-02'], ['2026-03-08', '2026-11-01']];
const ZONES = {
  skd: { name: 'Asia/Samarkand', offset: () => '+05:00' },
  chi: { name: 'America/Chicago', offset: (date) => (CHICAGO_SUMMER.some(([from, to]) => date >= from && date < to) ? '-05:00' : '-06:00') },
};
// She flew out of Chicago on 19 September 2025. Before that her own records are in Chicago time, after it in Samarkand time.
const LEFT_CHICAGO = '2025-09-19';
const homeZone = (date) => (date <= LEFT_CHICAGO ? 'chi' : 'skd');
const at = (date, time, zone = homeZone(date)) => `${date}T${time.length === 5 ? `${time}:00` : time}${ZONES[zone].offset(date)}`;
const pad = (n) => String(n).padStart(2, '0');
const utcNoon = (date) => new Date(`${date}T12:00:00Z`);
const addDays = (date, n) => new Date(utcNoon(date).getTime() + n * 86400000).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((utcNoon(b) - utcNoon(a)) / 86400000);
const weekday = (date) => utcNoon(date).getUTCDay(); // 0 Sunday ... 6 Saturday
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dayName = (date) => WEEKDAYS[weekday(date)];
const monthName = (date) => MONTHS[+date.slice(5, 7) - 1];
// "3 September", "Thursday 3 September" and "Thursday 3 September 2025"
const dayMonth = (date) => `${+date.slice(8, 10)} ${monthName(date)}`;
const longDate = (date) => `${dayName(date)} ${dayMonth(date)}`;
const longDay = (date) => `${longDate(date)} ${date.slice(0, 4)}`;
function* days(from, to) { for (let d = from; d <= to; d = addDays(d, 1)) yield d; }
// Adds minutes to an "HH:MM" time on the same day.
const addMinutes = (time, minutes) => {
  const total = +time.slice(0, 2) * 60 + +time.slice(3, 5) + minutes;
  if (total >= 24 * 60) throw new Error(`addMinutes: ${time} + ${minutes} runs past midnight`);
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
};
// The local calendar date and time of a timestamp, in a named zone.
const localDate = (iso, tz = TZ) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const localTime = (iso, tz = TZ) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));

// ---------------------------------------------------------------- record shapes
const seeded = (when) => ({ created_at: when, updated_at: when, history: [{ at: when, action: 'seeded' }] });
const slug = (text) => text.toLowerCase().replace(/&/g, 'and').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

module.exports = { TZ, ZONES, LEFT_CHICAGO, homeZone, rng, at, pad, addDays, daysBetween, weekday, dayName, monthName, dayMonth, longDate, longDay, days, addMinutes, localDate, localTime, seeded, slug, WEEKDAYS, MONTHS };
