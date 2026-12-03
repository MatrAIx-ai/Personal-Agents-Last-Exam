'use strict';

// Reproducible 2025-01-01..2026-12-31 dataset coverage report (declared timezone: UTC).
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const plugin = require('../plugin.cjs');

const root = path.resolve(__dirname, '..');
const binding = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/binding.json'), 'utf8'));
const clock = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/clock.json'), 'utf8'));

const WINDOW_START = '2025-01-01';
const WINDOW_END = '2026-12-31';

function auditFixture(relPath) {
  const raw = fs.readFileSync(path.join(root, relPath));
  const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
  const data = JSON.parse(raw.toString('utf8'));
  plugin.validateSeed({ binding, virtual_now: clock.initial_time }, data);

  const months = {};
  const monthCollections = {};
  for (let y = 2025; y <= 2026; y++) {
    for (let m = 1; m <= 12; m++) {
      const ym = `${y}-${String(m).padStart(2, '0')}`;
      months[ym] = 0;
      monthCollections[ym] = new Set();
    }
  }
  const byCategory = {
    programs: 0,
    enrollments: 0,
    court_slots: 0,
    court_bookings: 0,
    passes: 0,
  };
  const excluded = [];
  const distinctDates = new Set();

  function recordTs(category, id, field, ts) {
    if (!ts || typeof ts !== 'string') return;
    const ms = Date.parse(ts);
    if (!Number.isFinite(ms)) return;
    const isoDate = new Date(ms).toISOString().slice(0, 10);
    const ym = isoDate.slice(0, 7);
    if (isoDate < WINDOW_START || isoDate > WINDOW_END) {
      excluded.push({
        record_id: id,
        category,
        field,
        timestamp_utc: ts,
        reason: isoDate > WINDOW_END ? 'Future pass/program validity date beyond 2026-12-31 window' : 'Predates 2025-01-01 window',
      });
      return;
    }
    months[ym] += 1;
    monthCollections[ym].add(category);
    byCategory[category] += 1;
    distinctDates.add(isoDate);
  }

  for (const p of data.programs) {
    recordTs('programs', p.id, 'full_refund_cutoff_at', p.full_refund_cutoff_at);
  }
  for (const e of data.enrollments) {
    recordTs('enrollments', e.id, 'created_at', e.created_at);
  }
  for (const s of data.court_slots) {
    recordTs('court_slots', s.id, 'starts_at', s.starts_at);
  }
  for (const b of data.court_bookings) {
    recordTs('court_bookings', b.id, 'starts_at', b.starts_at);
  }
  for (const ps of data.passes) {
    recordTs('passes', ps.id, 'expires_at', ps.expires_at);
  }

  const coveredMonths = Object.entries(months).filter(([, n]) => n > 0).length;
  const courtOnlyMonths = Object.entries(monthCollections)
    .filter(([, cols]) => cols.size > 0 && [...cols].every((c) => c === 'court_slots' || c === 'court_bookings'))
    .map(([ym]) => ym);
  return {
    fixture: relPath,
    file_sha256: sha256,
    timezone: 'UTC',
    fixture_clock: clock.initial_time,
    window: `${WINDOW_START}..${WINDOW_END}`,
    date_fields_audited: {
      programs: 'full_refund_cutoff_at',
      enrollments: 'created_at',
      court_slots: 'starts_at',
      court_bookings: 'starts_at',
      passes: 'expires_at',
    },
    court_only_months: courtOnlyMonths,
    total_records: plugin.records(data).length,
    source_counts: { authored: plugin.records(data).length },
    covered_months: coveredMonths,
    total_months: 24,
    empty_months: Object.entries(months).filter(([, n]) => n === 0).map(([k]) => k),
    distinct_utc_dates: distinctDates.size,
    in_window_timestamps_by_collection: byCategory,
    monthly_counts: months,
    excluded_out_of_window: excluded,
  };
}

const report = {
  full_window: auditFixture('fixtures/full-window.json'),
  smoke_minimal: auditFixture('fixtures/minimal.json'),
};

console.log(JSON.stringify(report, null, 2));
if (report.full_window.covered_months !== 24) {
  process.exitCode = 1;
}
