'use strict';
// Program deadlines are instants written with the UTC offset of the program's own time zone.
// Node's built-in Intl data supplies the zone rules; no package is needed.

function validZone(timeZone) {
  try {
    new Intl.DateTimeFormat('en-US', {timeZone});
    return true;
  } catch {
    return false;
  }
}
function parts(timeZone, epochMs) {
  const format = new Intl.DateTimeFormat('en-US', {timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'});
  return Object.fromEntries(format.formatToParts(new Date(epochMs)).map(part => [part.type, part.value]));
}
// Offset of the zone, in minutes east of UTC, at the given instant.
function zoneOffsetMinutes(timeZone, epochMs) {
  const p = parts(timeZone, epochMs);
  const wall = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return Math.round((wall - Math.floor(epochMs / 1000) * 1000) / 60000);
}
// Offset written in an RFC 3339 timestamp, in minutes east of UTC.
function statedOffsetMinutes(timestamp) {
  const match = timestamp.match(/(Z|[+-]\d{2}:\d{2})$/);
  if (!match) return null;
  if (match[1] === 'Z') return 0;
  const sign = match[1][0] === '-' ? -1 : 1;
  return sign * (Number(match[1].slice(1, 3)) * 60 + Number(match[1].slice(4, 6)));
}
// True when the deadline is written in the program's zone, for example 17:00-05:00 for New York in December.
function deadlineMatchesZone(deadline, timeZone) {
  const instant = Date.parse(deadline);
  return validZone(timeZone) && Number.isFinite(instant) && statedOffsetMinutes(deadline) === zoneOffsetMinutes(timeZone, instant);
}
// Wall-clock reading of an instant in a zone, for example "2026-12-01 17:00".
function localTime(timeZone, timestamp) {
  const p = parts(timeZone, Date.parse(timestamp));
  return p.year + '-' + p.month + '-' + p.day + ' ' + p.hour + ':' + p.minute;
}

// Calendar date of an instant in a zone, for example "2026-12-01". The same instant gives the same date
// however its timestamp is written.
const localDate = (timeZone, timestamp) => localTime(timeZone, timestamp).slice(0, 10);

module.exports = {validZone, deadlineMatchesZone, localTime, localDate};
