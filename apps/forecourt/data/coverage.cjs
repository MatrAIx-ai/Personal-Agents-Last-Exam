'use strict';
const { episodes } = require('./episodes.cjs');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const zone = 'Australia/Sydney';
const fmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: zone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
function civil(timestamp) {
  const fields = Object.fromEntries(
    fmt.formatToParts(new Date(timestamp)).map((p) => [p.type, p.value]),
  );
  return [fields.year, fields.month, fields.day].join('-');
}
const report = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const months = {},
  all = new Set(),
  daysByType = { publication: new Set(), hold: new Set(), ledger: new Set() };
for (const [i, episode] of [...episodes()].entries()) {
  const { date, data, now, basis } = episode;
  const prior = report.history[i];
  assert.equal(prior.date, date);
  assert.equal(prior.sha256, createHash('sha256').update(JSON.stringify(data)).digest('hex'));
  const summary = (months[date.slice(0, 7)] ??= {
    mixed: 0,
    synthetic: 0,
    holds: 0,
    ledger: 0,
    future_publications: 0,
    dates: [],
  });
  const dates = new Set();
  function count(type, stamp) {
    assert.ok(Date.parse(stamp) <= Date.parse(now));
    const local = civil(stamp);
    assert.ok(local >= '2025-01-01' && local <= '2026-12-31' && local === date);
    daysByType[type].add(local);
    all.add(local);
    dates.add(local);
  }
  for (const [j, l] of data.listings.entries()) {
    if (Date.parse(l.publish_at) > Date.parse(now)) {
      summary.future_publications++;
      continue;
    }
    count('publication', l.publish_at);
    summary[basis[j].configuration]++;
  }
  for (const h of data.holds) {
    count('hold', h.placed_at);
    summary.holds++;
  }
  for (const e of data.ledger) {
    count('ledger', e.at);
    summary.ledger++;
  }
  summary.dates.push(...dates);
}
const days = [...all].sort();
const totals = Object.fromEntries(
  ['mixed', 'synthetic', 'holds', 'ledger', 'future_publications'].map((k) => [
    k,
    Object.values(months).reduce((a, b) => a + b[k], 0),
  ]),
);
console.log(
  JSON.stringify(
    {
      zone,
      first: days[0],
      last: days.at(-1),
      distinct: days.length,
      byType: Object.fromEntries(Object.entries(daysByType).map(([k, v]) => [k, v.size])),
      totals,
      months,
    },
    null,
    2,
  ),
);
