'use strict';
// App-owned helpers shared by the App and the importer. No persistence, authentication or platform runtime.
function fail(code, message) {
  const error = new Error(message);
  error.code = code;
  throw error;
}
const copy = value => structuredClone(value);
const ms = value => Date.parse(value);
const iso = t => new Date(t).toISOString().replace('.000Z', 'Z');
const MIN = 60e3, HOUR = 60 * MIN, DAY_MS = 24 * HOUR;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
// RFC 3339 time that carries its own UTC offset (Z or +hh:mm). Leg times must say which offset they mean.
const OFFSET_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})$/;
function unique(list, key, what, code = 'invalid_seed') {
  const seen = new Set();
  for (const item of list) {
    if (seen.has(item[key])) fail(code, `Duplicate ${what}: ${item[key]}.`);
    seen.add(item[key]);
  }
}
// Next sequential ID for a prefix, stored in the data so IDs never repeat after removals.
function nextId(counters, prefix) {
  counters[prefix] = (counters[prefix] || 0) + 1;
  return `${prefix}-${String(counters[prefix]).padStart(4, '0')}`;
}
// The calendar date a time names in its own written offset ("2026-12-18T20:30:00-05:00" -> 2026-12-18).
const writtenDate = t => t.slice(0, 10);
const utcDate = t => iso(ms(t)).slice(0, 10);
const compact = d => d.replace(/-/g, '');

// ATCSCC times. Advisory headers and send times are UTC ("11/21/26 23:44"). Day/time pairs ("21/2220") name a
// day of month only, so they are resolved to the month that puts them closest to a reference time.
function sendTime(text) {
  const m = /^(\d{2})\/(\d{2})\/(\d{2}) (\d{2}):(\d{2})$/.exec(String(text || '').trim());
  if (!m) return null;
  return `20${m[3]}-${m[1]}-${m[2]}T${m[4]}:${m[5]}:00Z`;
}
function dayTime(ref, dd, hhmm) {
  const r = new Date(ms(ref));
  let best = null;
  for (const delta of [-1, 0, 1]) {
    const t = Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + delta, Number(dd), Number(hhmm.slice(0, 2)), Number(hhmm.slice(2, 4)));
    if (Number(hhmm.slice(0, 2)) > 24 || Number(hhmm.slice(2, 4)) > 59) return null;
    const d = new Date(t);
    if (d.getUTCDate() !== Number(dd)) continue;
    if (best === null || Math.abs(t - r) < Math.abs(best - r)) best = t;
  }
  return best === null ? null : iso(best);
}
// "21/2220 - 21/2345", "22/1210 - 1330", "24/0630 - " (open end) relative to a reference time.
// A written end that resolves before the start (a typo such as "25/1500 - 15/2300") is read on the start day, or the
// day after when the clock time is earlier.
function period(text, ref) {
  const m = /(\d{1,2})\/(\d{4})Z?\s*-\s*(?:(\d{1,2})\/)?(\d{4})?Z?/.exec(text || '');
  if (!m) return null;
  const start = dayTime(ref, m[1], m[2]);
  if (!start) return null;
  let end = null;
  if (m[4]) {
    if (m[3]) end = dayTime(start, m[3], m[4]);
    if (!m[3] || !end || ms(end) < ms(start)) {
      end = dayTime(start, m[1], m[4]);
      if (end && ms(end) < ms(start)) end = iso(ms(end) + DAY_MS);
    }
    if (end && ms(end) < ms(start)) end = null;
  }
  return { start, end };
}
// UTC offset ("-05:00") of an IANA time zone at an instant, from the runtime's time zone data.
function tzOffset(tz, at) {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' }).formatToParts(new Date(at)).find(x => x.type === 'timeZoneName').value;
  const m = /GMT([+-]\d{2}):?(\d{2})?/.exec(name);
  return m ? `${m[1]}:${m[2] || '00'}` : '+00:00';
}
const offsetMs = off => (off[0] === '-' ? -1 : 1) * (Number(off.slice(1, 3)) * 60 + Number(off.slice(4, 6))) * 60e3;
// An instant written in the local time of a time zone ("2026-12-06T12:25:00-05:00").
const localIso = (at, tz) => { const off = tzOffset(tz, at); return new Date(at + offsetMs(off)).toISOString().replace(/\.\d{3}Z$/, off); };
const sha256 = text => require('node:crypto').createHash('sha256').update(text).digest('hex');
// Deterministic pseudo-random numbers (mulberry32) seeded from a string, for the generator.
function rng(seedText) {
  let h = 1779033703 ^ seedText.length;
  for (let i = 0; i < seedText.length; i++) { h = Math.imul(h ^ seedText.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  const next = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)), pick: list => list[Math.floor(next() * list.length)] };
}
module.exports = { tzOffset, offsetMs, localIso, fail, copy, ms, iso, MIN, HOUR, DAY_MS, DAY, OFFSET_TIME, unique, nextId, writtenDate, utcDate, compact, sendTime, dayTime, period, sha256, rng };
