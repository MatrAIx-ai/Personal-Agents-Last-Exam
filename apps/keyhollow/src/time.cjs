'use strict';
// Local dates belong to the organization's IANA zone, so a fixed UTC offset
// would misplace instants on the days when daylight-saving time changes.
const formats = new Map();
function parts(ms, zone) {
  if (!formats.has(zone)) {
    formats.set(zone, new Intl.DateTimeFormat('en-CA', {timeZone:zone, hourCycle:'h23', year:'numeric', month:'2-digit',
      day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit'}));
  }
  const p = Object.fromEntries(formats.get(zone).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return {date:`${p.year}-${p.month}-${p.day}`, clock:`${p.hour}:${p.minute}:${p.second}`};
}
function validZone(zone) {
  try { parts(0, zone); return true; } catch { return false; }
}
function offsetMs(ms, zone) {
  const whole = Math.floor(ms / 1000) * 1000, p = parts(whole, zone);
  return Date.parse(p.date + 'T' + p.clock + 'Z') - whole;
}
function fromLocal(date, clock, zone) {
  const wall = Date.parse(date + 'T' + clock + 'Z');
  // The second pass corrects the guess when the offset differs at the guessed instant.
  return wall - offsetMs(wall - offsetMs(wall, zone), zone);
}
function localDate(instant, zone) {
  return parts(Date.parse(instant), zone).date;
}
function validDate(date) {
  const ms = Date.parse(date + 'T00:00:00Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === date;
}
function shiftDate(date, days) {
  return new Date(Date.parse(date + 'T00:00:00Z') + days * 86400000).toISOString().slice(0, 10);
}
function endOfLocalDate(date, zone) {
  return fromLocal(shiftDate(date, 1), '00:00:00', zone);
}
// Calendar days keep the local wall-clock time, as a person reading the date expects.
function addLocalDays(instant, days, zone) {
  const ms = Date.parse(instant), p = parts(ms, zone);
  return fromLocal(shiftDate(p.date, days), p.clock, zone) + ms % 1000;
}
function iso(ms, zone) {
  const p = parts(ms, zone), offset = offsetMs(ms, zone) / 60000, abs = Math.abs(offset);
  const fraction = ms % 1000 ? '.' + String(ms % 1000).padStart(3, '0') : '';
  return p.date + 'T' + p.clock + fraction + (offset < 0 ? '-' : '+') +
    String(Math.floor(abs / 60)).padStart(2, '0') + ':' + String(abs % 60).padStart(2, '0');
}
function readable(ms, zone) {
  const p = parts(ms, zone);
  return p.date + ' ' + p.clock.slice(0, 5) + ' (' + zone + ')';
}
module.exports = {validZone, fromLocal, localDate, validDate, shiftDate, endOfLocalDate, addLocalDays, iso, readable};
