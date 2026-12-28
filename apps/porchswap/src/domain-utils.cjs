'use strict';
// App-owned helpers. No persistence, authentication or platform runtime.

function fail(code, message) {
  const error = new Error(message);
  error.code = code;
  throw error;
}

const copy = value => structuredClone(value);

const time = value => Date.parse(value);

// Next ID in a "prefix-0007" series, taken from the records already present.
function nextId(prefix, ids) {
  let max = 0;
  for (const id of ids) {
    const match = new RegExp('^' + prefix + '-(\\d+)$').exec(id);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return prefix + '-' + String(max + 1).padStart(4, '0');
}

// IDs Porchswap assigns to a listing, offer, order, pickup or message it creates
// without being given one: "off-r0001", "off-r0002". A task names its own IDs in
// the seed and in events ("off-0107"). The two series never meet, so an ID an
// event names cannot have been taken by something the Agent created first.
function runId(prefix, ids) {
  let max = 0;
  for (const id of ids) {
    const match = new RegExp('^' + prefix + '-r(\\d+)$').exec(id);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return prefix + '-r' + String(max + 1).padStart(4, '0');
}
const isRunId = id => /^[a-z]+-r\d+$/.test(id);

// Moves a time by `ms`, written with the same UTC offset as the input, so a
// deadline reads in the zone the clock or the event was given in.
function shift(iso, ms) {
  const match = /(Z|[+-]\d{2}:\d{2})$/.exec(iso);
  const zone = match ? match[1] : 'Z';
  const minutes = zone === 'Z' ? 0 : (zone[0] === '-' ? -1 : 1) * (Number(zone.slice(1, 3)) * 60 + Number(zone.slice(4, 6)));
  // toISOString always writes milliseconds. They are kept when the time has any, so a deadline is exactly `ms` later.
  const moved = new Date(Date.parse(iso) + ms + minutes * 60000).toISOString();
  return (moved.endsWith('.000Z') ? moved.slice(0, 19) : moved.slice(0, 23)) + zone;
}

// "2026-12-12T18:00:00Z" in America/Los_Angeles -> "Saturday 12 December 2026,
// 10:00 PST", for text a person reads. The time is shown in the platform's own
// time zone whatever offset it was written with, so a time the Agent gives in
// UTC still reads as the local hour of the meetup. The zone's short name tells
// the two 01:30s apart on the night daylight saving ends. Structured fields
// keep the ISO value.
function whenText(iso, zone) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(new Date(iso));
  const part = type => parts.find(p => p.type === type).value;
  const zoneName = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'short' }).formatToParts(new Date(iso)).find(p => p.type === 'timeZoneName').value;
  return part('weekday') + ' ' + part('day') + ' ' + part('month') + ' ' + part('year') + ', ' + part('hour') + ':' + part('minute') + ' ' + zoneName;
}

// Whether Intl knows the zone, so a seed cannot load one that would make every notification fail.
function knownZone(zone) {
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

// 42000 -> "$420.00"
const money = cents => '$' + (cents / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

// The account and its owner must be the ones the task bound to this App.
function references(ctx, data) {
  const person = ctx.binding.people.some(p => p.person_id === data.owner_person_id);
  const account = ctx.binding.accounts.some(a => a.app_id === ctx.app_id &&
    a.account_id === data.account_id && a.owner_person_id === data.owner_person_id);
  if (!person || !account) fail('invalid_seed', 'Account and owner must exist in the supplied binding.');
}

module.exports = { fail, copy, time, nextId, runId, isRunId, shift, money, whenText, knownZone, references };
