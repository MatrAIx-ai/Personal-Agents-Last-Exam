'use strict';

// Reproducible 2025-01-01..2026-12-31 dataset coverage report (declared timezone: UTC).
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');

const root = path.resolve(__dirname, '..');
const binding = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/binding.json'), 'utf8'));
const clock = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/clock.json'), 'utf8'));

const WINDOW_START = '2025-01-01';
const WINDOW_END = '2026-12-31';

function auditFixture(relPath) {
  const data = JSON.parse(fs.readFileSync(path.join(root, relPath), 'utf8'));
  plugin.validateSeed({ binding, virtual_now: clock.initial_time }, data);

  const months = {};
  for (let y = 2025; y <= 2026; y++) {
    for (let m = 1; m <= 12; m++) {
      months[`${y}-${String(m).padStart(2, '0')}`] = 0;
    }
  }
  const byCollection = {
    pets: 0,
    vaccinations: 0,
    lab_results: 0,
    appointments: 0,
    clearances: 0,
    prescriptions: 0,
    refill_requests: 0,
  };
  const excluded = [];
  const distinctDates = new Set();

  function recordTs(collection, id, field, ts) {
    if (!ts || typeof ts !== 'string') return;
    const ms = Date.parse(ts);
    if (!Number.isFinite(ms)) return;
    const isoDate = new Date(ms).toISOString().slice(0, 10);
    const ym = isoDate.slice(0, 7);
    if (isoDate < WINDOW_START || isoDate > WINDOW_END) {
      excluded.push({
        record_id: id,
        collection,
        field,
        timestamp_utc: ts,
        reason: isoDate > WINDOW_END
          ? 'Future vaccine/exam validity expiration date beyond 2026-12-31 window'
          : 'Predates 2025-01-01 window',
      });
      return;
    }
    months[ym] += 1;
    byCollection[collection] += 1;
    distinctDates.add(isoDate);
  }

  for (const p of data.pets) {
    recordTs('pets', p.id, 'last_exam_at', p.last_exam_at);
    recordTs('pets', p.id, 'exam_valid_until', p.exam_valid_until);
  }
  for (const v of data.vaccinations) {
    recordTs('vaccinations', v.id, 'administered_at', v.administered_at);
    recordTs('vaccinations', v.id, 'expires_at', v.expires_at);
  }
  for (const l of data.lab_results) {
    recordTs('lab_results', l.id, 'collected_at', l.collected_at);
  }
  for (const a of data.appointments) {
    recordTs('appointments', a.id, 'starts_at', a.starts_at);
  }
  for (const c of data.clearances) {
    recordTs('clearances', c.id, 'issued_at', c.issued_at);
  }
  for (const r of data.prescriptions) {
    recordTs('prescriptions', r.id, 'created_at', r.created_at);
  }
  for (const rf of data.refill_requests) {
    recordTs('refill_requests', rf.id, 'created_at', rf.created_at);
  }

  const coveredMonths = Object.entries(months).filter(([, n]) => n > 0).length;
  return {
    fixture: relPath,
    timezone: 'UTC',
    fixture_clock: clock.initial_time,
    window: `${WINDOW_START}..${WINDOW_END}`,
    total_records: plugin.records(data).length,
    source_counts: { authored: plugin.records(data).length },
    covered_months: coveredMonths,
    total_months: 24,
    empty_months: Object.entries(months).filter(([, n]) => n === 0).map(([k]) => k),
    distinct_utc_dates: distinctDates.size,
    in_window_timestamps_by_collection: byCollection,
    monthly_counts: months,
    excluded_out_of_window_count: excluded.length,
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
