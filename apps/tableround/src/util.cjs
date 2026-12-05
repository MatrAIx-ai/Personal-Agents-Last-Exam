'use strict';

// Small helpers shared by the TableRound business modules. Business time always
// comes from ctx.virtual_now or an event's `at`; nothing here reads the wall clock.

const ZONE = 'America/Los_Angeles';

class BusinessError extends Error {
  constructor(reason, message) {
    super(message);
    this.code = reason;
    this.reason = reason;
  }
}

function deny(reason, message) {
  throw new BusinessError(reason, message);
}

function check(condition, reason, message) {
  if (!condition) deny(reason, message);
}

function ms(ts) {
  const value = Date.parse(ts);
  if (!Number.isFinite(value)) deny('invalid_time', 'Invalid timestamp: ' + ts);
  return value;
}

const partsFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit'
});
const offsetFormat = new Intl.DateTimeFormat('en-US', {timeZone: ZONE, timeZoneName: 'longOffset'});
const humanFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONE, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  timeZoneName: 'short'
});

function parts(value) {
  const out = {};
  for (const part of partsFormat.formatToParts(new Date(value))) out[part.type] = part.value;
  return out;
}

function offset(value) {
  const name = offsetFormat.formatToParts(new Date(value)).find(part => part.type === 'timeZoneName').value;
  return name === 'GMT' ? '+00:00' : name.slice(3);
}

// ISO 8601 with the Los Angeles offset in force at that instant.
function iso(value) {
  const p = parts(value);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${offset(value)}`;
}

function localDate(ts) {
  const p = parts(ms(ts));
  return `${p.year}-${p.month}-${p.day}`;
}

// Wall-clock time in Los Angeles on a calendar date -> ISO with the right offset.
function local(date, time) {
  for (const candidate of ['-08:00', '-07:00']) {
    const ts = `${date}T${time.length === 5 ? time + ':00' : time}${candidate}`;
    if (iso(Date.parse(ts)) === ts) return ts;
  }
  throw new Error('Nonexistent Los Angeles local time ' + date + ' ' + time);
}

function human(ts) {
  return humanFormat.format(new Date(ms(ts))).replace(/ /g, ' ');
}

const clone = value => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  }
  return value;
}

function digest(value) {
  return require('node:crypto').createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
}

const sameList = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => x === b[i]);
const pad = (n, width = 2) => String(n).padStart(width, '0');

module.exports = {ZONE, BusinessError, deny, check, ms, iso, local, localDate, human, clone, canonical, digest, sameList, pad};
