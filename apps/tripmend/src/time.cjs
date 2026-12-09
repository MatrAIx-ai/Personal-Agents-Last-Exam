'use strict';
// Every date window counts local dates in the account's IANA zone. A fixed UTC
// offset would misplace instants on the days when daylight-saving time changes.
const {ms} = require('./domain-utils.cjs');

const formats = new Map();
function parts(instant, zone) {
  if (!formats.has(zone)) {
    formats.set(zone, new Intl.DateTimeFormat('en-CA', {timeZone:zone, hourCycle:'h23', year:'numeric', month:'2-digit',
      day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit'}));
  }
  const p = Object.fromEntries(formats.get(zone).formatToParts(new Date(instant)).map(x => [x.type, x.value]));
  return {date:`${p.year}-${p.month}-${p.day}`, clock:`${p.hour}:${p.minute}:${p.second}`};
}
function validZone(zone) {
  try { parts(0, zone); return true; } catch { return false; }
}
function offsetMs(instant, zone) {
  const whole = Math.floor(instant / 1000) * 1000, p = parts(whole, zone);
  return Date.parse(p.date + 'T' + p.clock + 'Z') - whole;
}
function fromLocal(date, clock, zone) {
  const wall = Date.parse(date + 'T' + clock + 'Z');
  // The second pass corrects the guess when the offset differs at the guessed instant.
  return wall - offsetMs(wall - offsetMs(wall, zone), zone);
}
const localDate = (instant, zone) => parts(ms(instant), zone).date;
function validDate(date) {
  const value = typeof date === 'string' ? Date.parse(date + 'T00:00:00Z') : NaN;
  return Number.isFinite(value) && new Date(value).toISOString().slice(0, 10) === date;
}
const shiftDate = (date, days) => new Date(Date.parse(date + 'T00:00:00Z') + days * 86400000).toISOString().slice(0, 10);
const daysBetween = (from, to) => Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000);
const startOfDate = (date, zone) => fromLocal(date, '00:00:00', zone);
// The first instant after a local date; a date "ends at 23:59:59" one second before it.
const endOfDate = (date, zone) => startOfDate(shiftDate(date, 1), zone);
function iso(instant, zone) {
  const p = parts(instant, zone), offset = offsetMs(instant, zone) / 60000, abs = Math.abs(offset);
  return p.date + 'T' + p.clock + (offset < 0 ? '-' : '+') + String(Math.floor(abs / 60)).padStart(2, '0') + ':' + String(abs % 60).padStart(2, '0');
}
const lastSecond = (date, zone) => iso(endOfDate(date, zone) - 1000, zone);
module.exports = {validZone, localDate, validDate, shiftDate, daysBetween, startOfDate, endOfDate, iso, lastSecond};
