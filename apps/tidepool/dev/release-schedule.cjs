'use strict';
// Maintainer helper for dev/build-fixtures.cjs and dev/build-dataset.cjs (not run by tests or the verifier).
// When each episode came out, in the family's calendar (America/Los_Angeles). Each show releases on its own weekday
// grid at its usual time, with minutes and seconds that vary. The weeks a show skipped, the episodes that came out a day
// early or late, and the odd upload at another hour are written below by hand; the minutes come from a seeded stream
// per show, so the same script writes the same times. The episodes the approved story relies on keep their days:
// Harbor Hours 88 on the morning of Nov. 24, 2026, Field Notes 114 on Nov. 21, and Kettle Theory 52-53 and The Lantern
// Ledger 9-11 before Priya queued them on Nov. 20.
const pad = n => String(n).padStart(2, '0');
const DAY = 86400000;
const dateMs = d => Date.parse(d + 'T00:00:00Z');
const addDays = (d, n) => new Date(dateMs(d) + n * DAY).toISOString().slice(0, 10);
const weekday = d => new Date(dateMs(d)).getUTCDay();
const nthSunday = (y, m, n) => {let d = 1; while (new Date(Date.UTC(y, m - 1, d)).getUTCDay() !== 0) d++; return d + 7 * (n - 1);};
// Pacific daylight time from the second Sunday of March to the first Sunday of November (by date, as the builders write it).
function offset(d) {
  const [y, m, day] = d.split('-').map(Number), md = m * 100 + day;
  return md >= 300 + nthSunday(y, 3, 2) && md < 1100 + nthSunday(y, 11, 1) ? '-07:00' : '-08:00';
}
const at = (d, minutes, seconds) => {
  const day = addDays(d, Math.floor(minutes / 1440)), m = ((minutes % 1440) + 1440) % 1440;
  return day + 'T' + pad(Math.floor(m / 60)) + ':' + pad(m % 60) + ':' + pad(seconds) + offset(day);
};
const WINDOW = ['2025-01-01', '2026-12-31'];

// grid: the release day every `every` days through `anchor` ([number, date]), or 'first-friday' of each month.
// time: the usual local time [minutes after midnight of the release day, spread]; a negative time is the evening before
// (Overtime Almanac goes out at midnight Eastern). skip: grid days with no episode (a break or a missed week).
// moves: an episode that came out some days early (-) or late (+). odd: an episode uploaded at another hour [minutes].
// seasons: shows that run from January in two numbered seasons [first number, first release day, last number], with a
// break from the autumn to January. last: the show's last episode in the window, where the story ends it early.
const SHOWS = {
  fieldnotes: {grid: 7, anchor: [114, '2026-11-21'], time: [345, 14], first: 1, last: 114,
    skip: ['2025-08-09', '2025-12-27', '2026-02-14'],
    moves: {29: -1, 47: 1, 63: -1, 88: 1, 104: -1},
    odd: {41: 9 * 60 + 25, 58: 20 * 60 + 5, 77: 11 * 60 + 40, 100: 8 * 60 + 50}},
  harborhours: {grid: 14, anchor: [88, '2026-11-24'], time: [180, 22], first: 1,
    skip: ['2025-08-05', '2026-03-31'],
    moves: {47: 1, 58: -1, 72: 1, 90: -1},
    odd: {44: 10 * 60 + 15, 61: 13 * 60 + 2, 79: 23 * 60 + 41 - 1440}},
  kettletheory: {grid: 14, anchor: [53, '2026-11-12'], time: [390, 18], first: 1,
    skip: ['2025-07-10', '2025-11-27', '2026-11-26'],
    moves: {12: 1, 26: -1, 40: 1, 55: -1},
    odd: {9: 12 * 60 + 35, 22: 17 * 60 + 10, 44: 9 * 60 + 48}},
  overtimealmanac: {grid: 14, seasons: [[80, '2025-01-06', 100], [101, '2026-01-05', 121]], time: [-180, 16],
    skip: ['2025-07-07', '2026-05-25'],
    moves: {91: 1, 107: -1, 116: 1},
    odd: {86: 7 * 60 + 12, 112: 12 * 60 + 30}},
  staticsignal: {grid: 14, seasons: [[30, '2025-01-15', 50], [51, '2026-01-14', 71]], time: [240, 15],
    skip: ['2025-07-02', '2026-04-08'],
    moves: {37: -1, 49: 1, 58: 1, 66: -1},
    odd: {33: 11 * 60 + 5, 61: 19 * 60 + 40}},
  lanternledger: {grid: 'first-friday', anchor: [1, '2026-01-02'], time: [480, 25], first: 1,
    skip: [],
    moves: {5: 1, 13: -2},
    odd: {7: 14 * 60 + 20}},
  bedtimebramble: {grid: 14, anchor: [1, '2026-03-15'], time: [960, 20], first: 1,
    skip: ['2026-08-16'],
    moves: {11: -1},
    odd: {6: 18 * 60 + 5}},
  loudlibrary: {grid: 28, anchor: [21, '2026-01-09'], time: [930, 35], first: 1,
    skip: ['2025-06-27', '2025-07-25', '2026-07-24'],
    moves: {14: 1, 27: -1},
    odd: {17: 22 * 60 + 50, 30: 12 * 60 + 10}},
};

function stream(seed) {
  let state = seed;
  return () => {state |= 0; state = state + 0x6D2B79F5 | 0; let t = Math.imul(state ^ state >>> 15, 1 | state);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296;};
}
const firstFriday = (y, m) => {let d = 1; while (new Date(Date.UTC(y, m - 1, d)).getUTCDay() !== 5) d++; return `${y}-${pad(m)}-${pad(d)}`;};

// Release days by number for one show: the grid days around the anchor, less the skipped ones, numbered outwards.
function days(slug) {
  const s = SHOWS[slug], out = new Map(), skipped = new Set();
  const near = d => s.skip.some(x => Math.abs(dateMs(x) - dateMs(d)) < (s.grid === 'first-friday' ? 15 : s.grid / 2) * DAY && (skipped.add(x), true));
  if (s.grid === 'first-friday') {
    let n = s.anchor[0];
    for (let y = 2026, m = 1; y < 2027 || m === 1 && y === 2027; m === 12 ? (y++, m = 1) : m++) {const d = firstFriday(y, m); if (!near(d)) out.set(n++, d);}
  } else if (s.seasons) {
    for (const [first, start, last] of s.seasons) {
      let n = first;
      for (let d = start; n <= last; d = addDays(d, s.grid)) if (!near(d)) out.set(n++, d);
    }
  } else {
    const [number, anchor] = s.anchor;
    for (let n = number, d = anchor; d >= WINDOW[0] && n >= s.first; d = addDays(d, -s.grid)) if (d === anchor || !near(d)) out.set(n--, d);
    for (let n = number + 1, d = addDays(anchor, s.grid); d <= WINDOW[1] && n <= (s.last ?? Infinity); d = addDays(d, s.grid)) if (!near(d)) out.set(n++, d);
  }
  for (const x of s.skip) if (!skipped.has(x)) throw Error(slug + ': skip ' + x + ' is not near a release day');
  return out;
}

// published_at by number, for every episode of the show from Jan. 1, 2025 to Dec. 31, 2026.
const SCHEDULE = {};
Object.keys(SHOWS).forEach((slug, k) => {
  const s = SHOWS[slug], rnd = stream(20251101 + k * 7919), times = new Map();
  for (const [n, d] of [...days(slug).entries()].sort((a, b) => a[0] - b[0])) {
    // The usual time, give or take: the sum of three draws clusters near the middle of the spread.
    const jitter = Math.round((rnd() + rnd() + rnd() - 1.5) / 1.5 * s.time[1]), seconds = Math.floor(rnd() * 60);
    const minutes = s.odd[n] !== undefined ? s.odd[n] + Math.floor(rnd() * 9) - 4 : s.time[0] + jitter;
    const day = addDays(d, s.moves[n] || 0), published = at(day, minutes, seconds);
    if (published.slice(0, 10) >= WINDOW[0] && published.slice(0, 10) <= WINDOW[1]) times.set(n, published);
  }
  SCHEDULE[slug] = times;
});
for (const [slug, s] of Object.entries(SHOWS)) {
  for (const n of [...Object.keys(s.moves), ...Object.keys(s.odd)]) if (!SCHEDULE[slug].has(Number(n))) throw Error(slug + ' ' + n + ': a moved or odd episode outside the window');
}

module.exports = {SCHEDULE, SHOWS, published: (slug, number) => SCHEDULE[slug].get(number), numbers: slug => [...SCHEDULE[slug].keys()].sort((a, b) => a - b)};
