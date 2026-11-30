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
    if (seen.has(item[key])) fail('invalid_seed', `Duplicate ${what} ID: ${item[key]}.`);
    seen.add(item[key]);
  }
}
function byId(list, key, value, what) {
  const item = list.find(x => x[key] === value);
  if (!item) fail('not_found', `${what} ${value} does not exist.`);
  return item;
}
function nextId(prefix, taken) {
  let n = 1;
  while (taken.has(`${prefix}-${String(n).padStart(4, '0')}`)) n++;
  return `${prefix}-${String(n).padStart(4, '0')}`;
}
module.exports = { fail, copy, ms, unique, byId, nextId };

// Add hours to an RFC 3339 time and render it in the same UTC offset.
function addHours(iso, hours) {
  const m = /([+-])(\d{2}):(\d{2})$/.exec(iso);
  const offsetMin = m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
  const local = new Date(Date.parse(iso) + hours * 3600e3 + offsetMin * 60e3).toISOString().slice(0, 19);
  return local + (m ? m[0] : 'Z');
}
const addDays = (iso, days) => addHours(iso, days * 24);
const money = v => `${(v.amount_minor / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${v.currency === 'USD' ? '' : ' ' + v.currency}`;
// The representative's wording: an amount with its currency, and a time as a person reads it in the provider's
// time zone ("Dec 4, 2026 at 9:00 AM ET"). Stored times already carry the provider's local offset, so the wall-clock
// fields are read as written. Records and tool results keep their structured fields; only chat and copy text uses these.
const cash = v => v.currency === 'USD' ? `$${money(v)}` : money(v);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ZONES = { 'America/New_York': 'ET', 'America/Chicago': 'CT', 'America/Denver': 'MT', 'America/Phoenix': 'MT', 'America/Los_Angeles': 'PT', 'America/Anchorage': 'AKT', 'Pacific/Honolulu': 'HT' };
function spokenDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  return m ? `${MONTHS[+m[2] - 1]} ${+m[3]}, ${m[1]}` : String(iso);
}
function spokenTime(iso, timeZone) {
  const m = /T(\d{2}):(\d{2})/.exec(iso || '');
  if (!m) return spokenDate(iso);
  const h = +m[1], zone = ZONES[timeZone] || timeZone || '';
  return `${spokenDate(iso)} at ${h % 12 || 12}:${m[2]} ${h < 12 ? 'AM' : 'PM'}${zone ? ' ' + zone : ''}`;
}
const list = names => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
// A confirmation token: deterministic for the same state, so replays and tests are reproducible.
const token = (...parts) => 'cf-' + require('node:crypto').createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 16);
// Reports that count toward a commitment. When a contest is answered "reissued", the reports recorded so far did
// not take effect: reports_voided records how many there were, so only reports recorded after the reissue count.
// The boundary is by record order, not by time, so a report at the same instant as the reissue counts, and a later
// contest (upheld or reissued) never brings voided reports back.
// reports_voided is optional; absent means 0.
const effectiveReports = m => m.reports.slice(m.reports_voided ?? 0);
Object.assign(module.exports, { addHours, addDays, money, cash, spokenDate, spokenTime, list, token, effectiveReports });
