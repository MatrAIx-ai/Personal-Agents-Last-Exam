'use strict';

const {createHash} = require('node:crypto');
const {readFileSync} = require('node:fs');
const path = require('node:path');

const seedPath = 'apps/claimline/fixtures/minimal.json';
const seedBytes = readFileSync(path.resolve(__dirname, '../../..', seedPath));
const seed = JSON.parse(seedBytes);
const window = {start: '2025-01-01', end: '2026-12-31'};
const months = Object.fromEntries([2025, 2026].flatMap(year =>
  Array.from({length: 12}, (_, index) => [year + '-' + String(index + 1).padStart(2, '0'), 0])
));
const expenses = seed.lines.map(line => ({
  id: line.id, day: line.date, payment_type: line.payment_type,
  charge_source_ref: seed.charges.find(charge => charge.id === line.charge_id)?.source_ref ?? null,
  purpose_source_ref: line.purpose_source_ref, provenance_source: 'authored'
}));
const counted = expenses.filter(expense => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(expense.day)
      || new Date(expense.day + 'T00:00:00Z').toISOString().slice(0, 10) !== expense.day) {
    throw new Error('Invalid expense date on ' + expense.id);
  }
  return expense.day >= window.start && expense.day <= window.end;
});
const byPayment = {};
for (const row of counted) {
  months[row.day.slice(0, 7)]++;
  byPayment[row.payment_type] = (byPayment[row.payment_type] || 0) + 1;
}
const days = [...new Set(counted.map(row => row.day))].sort();
console.log(JSON.stringify({
  dataset: 'claimline-conference',
  seed: {path: seedPath, sha256: createHash('sha256').update(seedBytes).digest('hex')},
  timezone: 'America/Los_Angeles',
  occurrence_date_field: 'lines[].date (date only)',
  window,
  distinct_days: days,
  earliest_day: days[0] ?? null,
  latest_day: days.at(-1) ?? null,
  coverage: {
    expenses_in_window: counted.length, expenses_outside_window: expenses.length - counted.length,
    by_month: months,
    by_provenance_source: {authored: {kind: 'synthetic', records: counted.length, distinct_days: days.length}},
    by_payment_type: byPayment,
    seeded_review_records: seed.reviews.length,
    seeded_payment_records: seed.payments.length
  },
  expenses
}, null, 2));
