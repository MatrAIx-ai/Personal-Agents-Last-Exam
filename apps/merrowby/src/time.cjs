'use strict';
// Local dates belong to the account's IANA zone, so a fixed UTC offset would
// misplace instants on the days when daylight-saving time changes.
const formats = new Map();
function parts(ms, zone) {
  if (!formats.has(zone)) {
    formats.set(zone, new Intl.DateTimeFormat('en-CA', {timeZone:zone, hourCycle:'h23', year:'numeric', month:'2-digit',
      day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit', weekday:'short'}));
  }
  const p = Object.fromEntries(formats.get(zone).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return {date:`${p.year}-${p.month}-${p.day}`, clock:`${p.hour}:${p.minute}:${p.second}`, weekday:p.weekday};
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
const localDate = (instant, zone) => parts(Date.parse(instant), zone).date;
const localClock = (instant, zone) => parts(Date.parse(instant), zone).clock;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
// ISO weekday: 1 is Monday and 7 is Sunday.
const localWeekday = (instant, zone) => WEEKDAYS.indexOf(parts(Date.parse(instant), zone).weekday) + 1;
function validDate(date) {
  const ms = Date.parse(date + 'T00:00:00Z');
  return typeof date === 'string' && Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === date;
}
function shiftDate(date, days) {
  return new Date(Date.parse(date + 'T00:00:00Z') + days * 86400000).toISOString().slice(0, 10);
}
const daysBetween = (from, to) => Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000);
const startOfLocalDate = (date, zone) => fromLocal(date, '00:00:00', zone);
// The last instant that still belongs to the local date, 23:59:59.999 local time.
const endOfLocalDate = (date, zone) => fromLocal(shiftDate(date, 1), '00:00:00', zone) - 1;
const leap = year => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
// The same calendar date some years later. 29 February counts as 28 February in a common year.
function anniversary(date, years) {
  const year = Number(date.slice(0, 4)) + years, rest = date.slice(4);
  return rest === '-02-29' && !leap(year) ? year + '-02-28' : String(year).padStart(4, '0') + rest;
}
function iso(ms, zone) {
  const p = parts(ms, zone), offset = offsetMs(ms, zone) / 60000, abs = Math.abs(offset);
  const fraction = ms % 1000 ? '.' + String(ms % 1000).padStart(3, '0') : '';
  return p.date + 'T' + p.clock + fraction + (offset < 0 ? '-' : '+') +
    String(Math.floor(abs / 60)).padStart(2, '0') + ':' + String(abs % 60).padStart(2, '0');
}
module.exports = {validZone, fromLocal, localDate, localClock, localWeekday, validDate, shiftDate, daysBetween, startOfLocalDate,
  endOfLocalDate, anniversary, iso};
