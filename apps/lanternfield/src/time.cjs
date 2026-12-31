'use strict';
// Local time in each city's IANA zone (Intl, no tables). Check-in and checkout times, the start of a stay, the
// review window and cancellation deadlines are all instants computed in the listing's own zone.
const fmt = new Map();
function parts(msValue, zone) {
  if (!fmt.has(zone)) fmt.set(zone, new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  const p = Object.fromEntries(fmt.get(zone).formatToParts(new Date(msValue)).filter(x => x.type !== 'literal').map(x => [x.type, x.value]));
  return p;
}
// Offset of the zone at an instant, in minutes east of UTC.
function offsetMinutes(msValue, zone) {
  const p = parts(msValue, zone);
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return Math.round((asUtc - Math.floor(msValue / 1000) * 1000) / 60000);
}
// The instant of a local wall time (date YYYY-MM-DD, time HH:MM) in a zone.
function instant(date, time, zone) {
  const guess = Date.parse(`${date}T${time}:00Z`);
  let t = guess - offsetMinutes(guess, zone) * 60000;
  t = guess - offsetMinutes(t, zone) * 60000;
  return t;
}
// The same instant written with the zone's offset, e.g. 2026-11-28T11:00:00-08:00.
function iso(msValue, zone) {
  const p = parts(msValue, zone), off = offsetMinutes(msValue, zone);
  const sign = off < 0 ? '-' : '+', a = Math.abs(off);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${sign}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`;
}
const localDate = (msValue, zone) => { const p = parts(msValue, zone); return `${p.year}-${p.month}-${p.day}`; };
module.exports = { instant, iso, localDate, offsetMinutes };
