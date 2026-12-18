'use strict';
// Calendar arithmetic in the shop's time zone. A "day" in this App is a
// calendar day of that zone, so storage and warranty dates do not depend on
// the UTC offset an instant happens to be written with, or on daylight saving.
const formatters = new Map();
function formatter(zone) {
  if (!formatters.has(zone)) {
    formatters.set(zone, new Intl.DateTimeFormat('en-US', {
      timeZone: zone, hourCycle: 'h23', weekday: 'short',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
    }));
  }
  return formatters.get(zone);
}
function validZone(zone) {
  try { formatter(zone).format(0); return true; } catch { return false; }
}
const two = n => String(n).padStart(2, '0');
const instant = value => Date.parse(value);

// Wall-clock fields of an instant in the zone.
function local(value, zone) {
  const out = {};
  for (const part of formatter(zone).formatToParts(new Date(typeof value === 'number' ? value : instant(value)))) out[part.type] = part.value;
  return {
    date: out.year + '-' + out.month + '-' + out.day,
    time: out.hour + ':' + out.minute,
    seconds: Number(out.second),
    weekday: out.weekday.toUpperCase().slice(0, 3)
  };
}
const localDate = (value, zone) => local(value, zone).date;

// Whole days between calendar dates, independent of any zone.
const dayNumber = date => Math.round(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) / 86400000);
const fromDayNumber = n => new Date(n * 86400000).toISOString().slice(0, 10);
const addDays = (date, days) => fromDayNumber(dayNumber(date) + days);
const daysBetween = (from, to) => dayNumber(to) - dayNumber(from);
// The same day of the month `months` later; a day the target month lacks
// becomes that month's last day (31 August + 6 months = 28 or 29 February).
function addMonths(date, months) {
  const year = Number(date.slice(0, 4)), month = Number(date.slice(5, 7)) - 1 + months, dayOfMonth = Number(date.slice(8, 10));
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(dayOfMonth, last))).toISOString().slice(0, 10);
}

// An instant written with the zone's own UTC offset at that instant.
function format(ms, zone) {
  const at = local(ms, zone);
  const asUtc = Date.UTC(Number(at.date.slice(0, 4)), Number(at.date.slice(5, 7)) - 1, Number(at.date.slice(8, 10)),
    Number(at.time.slice(0, 2)), Number(at.time.slice(3, 5)), at.seconds);
  const offset = Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000);
  const sign = offset < 0 ? '-' : '+', abs = Math.abs(offset);
  return at.date + 'T' + at.time + ':' + two(at.seconds) + sign + two(Math.floor(abs / 60)) + ':' + two(abs % 60);
}

module.exports = {validZone, instant, local, localDate, dayNumber, addDays, daysBetween, addMonths, format};
