'use strict';
// Group-time helpers. Every group has an IANA time zone (for example
// America/Los_Angeles), so local dates, labels and stored offsets follow
// daylight saving time: a July instant in Hillcrest is written with -07:00 and
// labelled PDT, a December one with -08:00 and PST. The zone rules come from
// the ICU data built into Node (Intl.DateTimeFormat); nothing is fetched.
// Business time is always ctx.virtual_now or a stored due time.
const {fail} = require('./domain-utils.cjs');

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function ms(value) {
  const t = Date.parse(value);
  if (typeof value !== 'string' || !Number.isFinite(t)) fail('invalid_time', 'Invalid timestamp.');
  return t;
}

const FIXED = /^[+-]\d{2}:\d{2}$/;
function fixedMinutes(offset) {
  const sign = offset[0] === '-' ? -1 : 1;
  const [h, m] = offset.slice(1).split(':').map(Number);
  return sign * (h * 60 + m);
}

const formatters = new Map();
function formatter(zone) {
  if (!formatters.has(zone)) {
    const base = {timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'};
    try {
      formatters.set(zone, {offset: new Intl.DateTimeFormat('en-US', {...base, timeZoneName: 'longOffset'}),
        short: new Intl.DateTimeFormat('en-US', {...base, timeZoneName: 'short'})});
    } catch { fail('invalid_time_zone', `Unknown time zone ${zone}.`); }
  }
  return formatters.get(zone);
}
const isZone = zone => { try { formatter(zone); return typeof zone === 'string' && zone.includes('/'); } catch { return false; } };

// The zone's UTC offset at an instant, in minutes east of UTC and as "-07:00".
// `zone` is an IANA name; a fixed offset such as "-05:00" is taken as given.
function offsetAt(t, zone) {
  if (FIXED.test(zone)) return {minutes: fixedMinutes(zone), text: zone};
  const name = formatter(zone).offset.formatToParts(new Date(t)).find(p => p.type === 'timeZoneName').value;   // "GMT-07:00" or "GMT"
  const text = name === 'GMT' ? '+00:00' : name.slice(3);
  return {minutes: fixedMinutes(text), text};
}

// The zone's short name at an instant: PST or PDT, EST or EDT, CST or CDT.
function zoneLabel(t, zone) {
  if (FIXED.test(zone)) return 'UTC' + zone;
  return formatter(zone).short.formatToParts(new Date(t)).find(p => p.type === 'timeZoneName').value;
}

// An instant written in the zone's local time with the offset in force then,
// e.g. 2027-03-06T18:20:00-05:00 and 2027-03-20T16:00:00-04:00 in New York.
function iso(t, zone = 'Z') {
  if (zone === 'Z') return new Date(t).toISOString().replace('.000Z', 'Z');
  const off = offsetAt(t, zone);
  return new Date(t + off.minutes * MINUTE).toISOString().slice(0, 19) + off.text;
}

// The instant of a local wall-clock time ("2026-07-11", "10:00") in the zone.
// A time skipped by the spring change resolves to the later offset.
function fromLocal(date, time, zone) {
  const wall = Date.parse(`${date}T${time.length === 5 ? time + ':00' : time}Z`);
  if (!Number.isFinite(wall)) fail('invalid_time', 'Invalid local time.');
  let t = wall - offsetAt(wall, zone).minutes * MINUTE;
  t = wall - offsetAt(t, zone).minutes * MINUTE;
  return t;
}

// Local calendar date (YYYY-MM-DD) of an instant.
function localDate(t, zone) {
  return iso(t, zone).slice(0, 10);
}

// Group-local "YYYY-MM-DD HH:MM LABEL" for notice text.
function label(t, group) {
  const local = iso(t, group.time_zone);
  return `${local.slice(0, 10)} ${local.slice(11, 16)} ${zoneLabel(t, group.time_zone)}`;
}

// Monday 08:00 group time on or after the instant `t` (strictly after when `after` is true).
function nextMonday8(t, zone, after = true) {
  const date = localDate(t, zone), noon = Date.parse(date + 'T12:00:00Z');
  const day = new Date(noon).getUTCDay();  // 0 Sunday .. 6 Saturday
  const monday = n => fromLocal(new Date(noon + (((1 - day + 7) % 7) + 7 * n) * DAY).toISOString().slice(0, 10), '08:00', zone);
  let n = 0, candidate = monday(0);
  while (after ? candidate <= t : candidate < t) candidate = monday(++n);
  return candidate;
}

module.exports = {MINUTE, HOUR, DAY, ms, iso, fromLocal, localDate, label, nextMonday8, offsetAt, zoneLabel, isZone};
