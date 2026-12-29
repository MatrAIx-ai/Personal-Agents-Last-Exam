'use strict';
const eastern = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
function day(value) {
  if (/^\d{4}-\d\d-\d\d$/.test(value) && new Date(value + 'T00:00Z').toISOString().slice(0, 10) === value)
    return value;
  if (!value?.includes('T')) throw Error('Expected a calendar day or timestamp');
  const parts = Object.fromEntries(eastern.formatToParts(new Date(value)).map((x) => [x.type, x.value]));
  return [parts.year, parts.month, parts.day].join('-');
}
// Civil dates use UTC components for arithmetic only. Clamp to the last day of a short month.
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
function months(value, n) {
  const [y, m, d] = day(value).split('-').map(Number);
  return iso(Math.min(Date.UTC(y, m - 1 + n, d), Date.UTC(y, m + n, 0)));
}
const shift = (date, n) => iso(Date.parse(date) + 86400000 * n);
const weekday = (date) => new Date(date).getUTCDay();
function holiday(date) {
  const y = Number(date.slice(0, 4)),
    m = date.slice(5),
    w = weekday(date),
    d = Number(m.slice(-2));
  const fixed = ['01-01', '07-04', '11-11', '12-25', ...(y >= 2021 ? ['06-19'] : [])];
  if (
    fixed.includes(m) ||
    (w === 5 && fixed.includes(shift(date, 1).slice(5))) ||
    (w === 1 && fixed.includes(shift(date, -1).slice(5)))
  )
    return true;
  if (w === 1) {
    if (['01', '02'].includes(m.slice(0, 2)) && d >= 15 && d <= 21) return true;
    if (
      (m.startsWith('05') && d >= 25) ||
      (m.startsWith('09') && d <= 7) ||
      (m.startsWith('10') && d >= 8 && d <= 14)
    )
      return true;
  }
  return w === 4 && m.startsWith('11') && d >= 22 && d <= 28;
}
function roll(date) {
  while ([0, 6].includes(weekday(date)) || holiday(date)) date = shift(date, 1);
  return date;
}
const visible = (record, now) =>
  [
    record.available_at,
    record.at,
    record.filing_date,
    record.grant_date,
    record.mailed_at,
    record.publication_date,
    record.created_at,
  ]
    .filter(Boolean)
    .every((t) => (t.includes('T') ? Date.parse(t) <= Date.parse(now) : t <= day(now)));
module.exports = { day, months, roll, shift, visible };
