'use strict';
// App-owned helpers. No persistence, authentication or platform runtime.
function fail(code, message) {
  const error = new Error(message);
  error.code = code;
  throw error;
}
const copy = value => structuredClone(value);
const ms = value => Date.parse(value);
const DAY = /^\d{4}-\d{2}-\d{2}$/;
function unique(list, key, what) {
  const seen = new Set();
  for (const item of list) {
    if (seen.has(item[key])) fail('invalid_seed', `Duplicate ${what}: ${item[key]}.`);
    seen.add(item[key]);
  }
}
// Next sequential ID for a prefix, kept on the account so IDs never repeat after removals or cancellations.
function nextId(data, prefix, width = 4) {
  data.counters[prefix] = (data.counters[prefix] || 0) + 1;
  return `${prefix}-${String(data.counters[prefix]).padStart(width, '0')}`;
}
function addDays(date, days) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
function nightsOf(checkIn, checkOut) {
  const out = [];
  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) out.push(d);
  return out;
}
const weekday = date => new Date(`${date}T00:00:00Z`).getUTCDay();
const overlaps = (a1, a2, b1, b2) => a1 < b2 && b1 < a2;
module.exports = { fail, copy, ms, DAY, unique, nextId, addDays, daysBetween, nightsOf, weekday, overlaps };
