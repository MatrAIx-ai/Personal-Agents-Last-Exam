'use strict';
// App-owned helpers. No persistence, authentication or platform runtime.

function fail(code, message) {
  const error = new Error(message);
  error.code = code;
  throw error;
}

const copy = value => structuredClone(value);

const time = value => Date.parse(value);

// One rule for every deadline and expiry: an instant is past only after it, so at the instant itself
// an envelope is still open and a permission still active.
const isPast = (instant, now) => time(now) > time(instant);

// Text that holds nothing but spaces says nothing; a reason or a name must say something.
const blank = value => typeof value === 'string' && value.trim() === '';

// The calendar date (YYYY-MM-DD) of an instant in an IANA time zone. The clock
// may be written with any offset; the date is always the account's local date.
function localDate(instant, zone) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(instant));
  const part = type => parts.find(p => p.type === type).value;
  return part('year') + '-' + part('month') + '-' + part('day');
}

function knownZone(zone) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

// Next ID in a "prefix-0007" series, taken from the records already present.
function nextId(prefix, ids) {
  let max = 0;
  for (const id of ids) {
    const match = new RegExp('^' + prefix + '-(\\d+)$').exec(id);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return prefix + '-' + String(max + 1).padStart(4, '0');
}

// The account and its owner must be the ones the task bound to this App.
function references(ctx, data) {
  const person = ctx.binding.people.some(p => p.person_id === data.owner_person_id);
  const account = ctx.binding.accounts.some(a => a.app_id === ctx.app_id &&
    a.account_id === data.account_id && a.owner_person_id === data.owner_person_id);
  if (!person || !account) fail('invalid_seed', 'Account and owner must exist in the supplied binding.');
}

module.exports = { fail, copy, time, isPast, blank, localDate, knownZone, nextId, references };
