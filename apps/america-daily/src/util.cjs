'use strict';
// App-owned helpers. No persistence, authentication or platform runtime.
function fail(code, message) {
  const error = new Error(message);
  error.code = code;
  throw error;
}
const copy = value => structuredClone(value);
const ms = value => Date.parse(value);
function unique(list, key, what) {
  const seen = new Set();
  for (const item of list) {
    if (seen.has(item[key])) fail('invalid_seed', `Duplicate ${what}: ${item[key]}.`);
    seen.add(item[key]);
  }
}
// Next sequential ID for a prefix, stored on the account so IDs never repeat after removals.
function nextId(data, prefix) {
  data.counters[prefix] = (data.counters[prefix] || 0) + 1;
  return `${prefix}-${String(data.counters[prefix]).padStart(4, '0')}`;
}
// Add a calendar period to an RFC 3339 time, keeping its UTC offset.
function addPeriod(iso, period) {
  const m = /([+-])(\d{2}):(\d{2})$/.exec(iso);
  const offsetMin = m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
  const d = new Date(Date.parse(iso) + offsetMin * 60e3);
  if (period.unit === 'week') d.setUTCDate(d.getUTCDate() + 7 * period.count);
  else if (period.unit === 'year') d.setUTCFullYear(d.getUTCFullYear() + period.count);
  else fail('invalid_seed', 'Unknown billing period unit.');
  return d.toISOString().slice(0, 19) + (m ? m[0] : 'Z');
}
module.exports = { fail, copy, ms, unique, nextId, addPeriod };
