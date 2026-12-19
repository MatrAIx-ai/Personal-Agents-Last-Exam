#!/usr/bin/env node
'use strict';
/**
 * Reproducible history & dataset coverage counter for Hearth.
 * Normalizes timestamps to America/Los_Angeles (matching apps.registry.json initial_time 2026-11-18T09:00:00-08:00)
 * and counts loaded records by month and kind.
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const TIMEZONE = 'America/Los_Angeles';
const WINDOW_START = '2025-01-01';
const CLOCK_CUTOFF = '2026-11-18';

function toLocalDate(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function summarizeSeed(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
  const seed = JSON.parse(raw);

  const sources = [
    { kind: 'inventory', rows: seed.inventory || [], dateField: 'created_at' },
    { kind: 'purchases', rows: seed.purchases || [], dateField: 'created_at' },
    { kind: 'maintenance_issues', rows: seed.maintenance_issues || [], dateField: 'created_at' },
    { kind: 'history', rows: seed.history || [], dateField: 'at' },
  ];

  const byKind = {};
  const byMonth = {};
  const allDates = new Set();
  let totalRecords = 0;

  for (const src of sources) {
    const kindDates = new Set();
    for (const row of src.rows) {
      totalRecords++;
      const day = toLocalDate(row[src.dateField]);
      if (!day || day < WINDOW_START || day > CLOCK_CUTOFF) continue;
      kindDates.add(day);
      allDates.add(day);
      const ym = day.slice(0, 7);
      byMonth[ym] = byMonth[ym] || { inventory: 0, purchases: 0, maintenance_issues: 0, history: 0, total: 0 };
      byMonth[ym][src.kind]++;
      byMonth[ym].total++;
    }
    byKind[src.kind] = { count: src.rows.length, distinct_dates: kindDates.size, provenance: 'synthetic' };
  }

  const sortedDates = [...allDates].sort();
  const sortedMonths = Object.keys(byMonth).sort();
  return {
    file: path.relative(process.cwd(), filePath),
    account_id: seed.account_id,
    sha256,
    timezone: TIMEZONE,
    window: `${WINDOW_START} .. ${CLOCK_CUTOFF}`,
    total_records: totalRecords,
    global_distinct_dates: sortedDates.length,
    earliest_date: sortedDates[0] || null,
    latest_date: sortedDates[sortedDates.length - 1] || null,
    by_kind: byKind,
    by_month: Object.fromEntries(sortedMonths.map((m) => [m, byMonth[m]])),
  };
}

const args = process.argv.slice(2);
const base = path.resolve(__dirname, '..');
const targets = args.length
  ? args.map((p) => path.resolve(process.cwd(), p))
  : [
      path.join(base, 'fixtures/seed.json'),
      path.join(base, 'fixtures/seeds/household_suburban_house.json'),
      path.join(base, 'fixtures/seeds/household_shared_flat.json'),
    ];

const report = targets.map(summarizeSeed);
console.log(JSON.stringify(report, null, 2));
