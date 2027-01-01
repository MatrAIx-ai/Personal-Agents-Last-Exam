'use strict';
// Local time in any of the catalog's zones (DST-safe, via the built-in ICU). Every office has its own IANA zone
// (location.tz), so every function that reads or writes a wall time takes the zone. "Now" is always ctx.virtual_now;
// nothing here reads the wall clock. Only numeric fields are read from Intl, so results do not depend on locale text.
//
// Dates are YYYY-MM-DD in the zone they belong to; day arithmetic on them is zone-free.

// What people call each zone. Phoenix keeps standard time all year, so it is "MST", not the seasonal "MT".
const TZ_LABELS = {'America/New_York': 'ET', 'America/Chicago': 'CT', 'America/Denver': 'MT', 'America/Phoenix': 'MST',
  'America/Los_Angeles': 'PT'};
const TIME_ZONES = Object.keys(TZ_LABELS);
const tzLabel = tz => TZ_LABELS[tz] || tz;

// ---- calendar dates ---------------------------------------------------------------------------------
function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number), t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}
// Day numbers are cached per date string (availability asks for the same few dates many times per call).
const dayNumbers = new Map();
function dayNumber(value) {
  let n = dayNumbers.get(value);
  if (n === undefined) {
    n = Date.UTC(+value.slice(0, 4), +value.slice(5, 7) - 1, +value.slice(8, 10)) / 86400000;
    if (dayNumbers.size > 20000) dayNumbers.clear();
    dayNumbers.set(value, n);
  }
  return n;
}
const addDays = (value, n) => new Date((dayNumber(value) + n) * 86400000).toISOString().slice(0, 10);
const daysBetween = (from, to) => dayNumber(to) - dayNumber(from);
// ISO weekday: 1 = Monday ... 7 = Sunday (1970-01-01 was a Thursday).
const isoWeekday = value => ((dayNumber(value) + 3) % 7 + 7) % 7 + 1;
function dateRange(from, to) {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}
const minutesOf = hhmm => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const two = n => String(n).padStart(2, '0');
const HHMM = Array.from({length: 1440}, (_, m) => two(Math.floor(m / 60)) + ':' + two(m % 60));
const hhmmOf = minutes => HHMM[minutes] ?? two(Math.floor(minutes / 60)) + ':' + two(minutes % 60);

// ---- wall time in a zone ------------------------------------------------------------------------------
const formats = new Map();
function format(tz) {
  let f = formats.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit'});
    formats.set(tz, f);
  }
  return f;
}
function wallClock(ms, tz) {
  const p = {};
  for (const part of format(tz).formatToParts(new Date(ms))) p[part.type] = part.value;
  const hour = p.hour === '24' ? 0 : Number(p.hour);
  return {date: p.year + '-' + p.month + '-' + p.day, hour, minute: Number(p.minute), second: Number(p.second)};
}
// Offset of local time from UTC in minutes at an instant (-480 for PST, -420 for PDT).
function offsetAt(ms, tz) {
  const w = wallClock(ms, tz);
  const asUtc = dayNumber(w.date) * 86400000 + (w.hour * 3600 + w.minute * 60 + w.second) * 1000;
  return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000);
}
const offsetText = minutes => (minutes < 0 ? '-' : '+') + two(Math.floor(Math.abs(minutes) / 60)) + ':' + two(Math.abs(minutes) % 60);
// RFC 3339 local spelling of an instant, e.g. 2026-11-19T14:30:00-08:00.
function localIso(ms, tz) {
  const w = wallClock(ms, tz);
  return w.date + 'T' + hhmmOf(w.hour * 60 + w.minute) + ':' + two(w.second) + offsetText(offsetAt(ms, tz));
}
// The instant of a wall time by trial: the zone's offsets a day before and after bracket any change on the date. A
// skipped time (spring forward) has no instant (null); a repeated one (fall back) is its first occurrence.
function resolveWall(wall, tz) {
  const offsets = [...new Set([offsetAt(wall - 86400000, tz), offsetAt(wall + 86400000, tz)])].sort((a, b) => b - a);
  for (const o of offsets) if (offsetAt(wall - o * 60000, tz) === o) return wall - o * 60000;
  return null;
}
// Per zone and local date: midnight as a UTC wall number, the day's fixed offset (null on the two DST-change days),
// its RFC 3339 suffix and the compact date slot ids use.
const dayInfos = new Map();
function dayInfo(date, tz) {
  let byDate = dayInfos.get(tz);
  if (!byDate) dayInfos.set(tz, byDate = new Map());
  let info = byDate.get(date);
  if (!info) {
    const wall = dayNumber(date) * 86400000, a = resolveWall(wall, tz), b = resolveWall(wall + 1439 * 60000, tz);
    const first = a === null ? null : (wall - a) / 60000, last = b === null ? null : (wall + 1439 * 60000 - b) / 60000;
    const fixed = first !== null && first === last ? first : null;
    info = {date, tz, wall, fixed, suffix: fixed === null ? null : offsetText(fixed), compact: date.replace(/-/g, '')};
    if (byDate.size > 20000) byDate.clear();
    byDate.set(date, info);
  }
  return info;
}
// The instant (ms) of a local wall time, or null when it does not exist.
function localToMs(date, minutes, tz) {
  const info = dayInfo(date, tz), wall = info.wall + minutes * 60000;
  return info.fixed !== null ? wall - info.fixed * 60000 : resolveWall(wall, tz);
}
// The local spelling of a wall time whose instant is known (cheap on ordinary days: no Intl call).
function localStamp(date, minutes, ms, tz) {
  const info = dayInfo(date, tz);
  return info.fixed === null || minutes >= 1440 ? localIso(ms, tz) : date + 'T' + hhmmOf(minutes) + ':00' + info.suffix;
}
const localDateOf = (instant, tz) => wallClock(Date.parse(instant), tz).date;

// The local date of virtual_now in a zone, cached per instant string (Intl formatting is the slow part of a read).
const todays = new Map();
const nowMs = ctx => Date.parse(ctx.virtual_now);
function today(ctx, tz) {
  const key = tz + '|' + ctx.virtual_now;
  let d = todays.get(key);
  if (d === undefined) {
    d = wallClock(nowMs(ctx), tz).date;
    if (todays.size > 1000) todays.clear();
    todays.set(key, d);
  }
  return d;
}
const nowIso = (ctx, tz) => localIso(nowMs(ctx), tz);

// ---- words --------------------------------------------------------------------------------------------
// Built from numbers, so the text is identical on every Node and ICU version.
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October',
  'November', 'December'];
// "Thu, Nov 19, 2026 at 2:30 PM PT", in the zone given.
function spokenTime(instant, tz) {
  const w = wallClock(Date.parse(instant), tz), h = w.hour % 12 || 12;
  return WEEKDAYS[isoWeekday(w.date) - 1] + ', ' + MONTHS[+w.date.slice(5, 7) - 1] + ' ' + Number(w.date.slice(8, 10)) + ', ' +
    w.date.slice(0, 4) + ' at ' + h + ':' + two(w.minute) + ' ' + (w.hour < 12 ? 'AM' : 'PM') + ' ' + tzLabel(tz);
}
const spokenDate = d => MONTH_NAMES[+d.slice(5, 7) - 1] + ' ' + Number(d.slice(8, 10)) + ', ' + d.slice(0, 4);

module.exports = {TIME_ZONES, tzLabel, isDate, dayNumber, addDays, daysBetween, isoWeekday, dateRange, minutesOf, hhmmOf, wallClock,
  offsetAt, localIso, dayInfo, localToMs, localStamp, localDateOf, nowMs, nowIso, today, spokenTime, spokenDate};
