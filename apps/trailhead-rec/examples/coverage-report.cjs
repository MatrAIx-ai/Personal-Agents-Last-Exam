'use strict';

// Reproducible 2025-01-01..2026-12-31 dataset coverage & real-share report (declared timezone: UTC).
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const plugin = require('../plugin.cjs');

const root = path.resolve(__dirname, '..');
const binding = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/binding.json'), 'utf8'));
const clock = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/clock.json'), 'utf8'));

const WINDOW_START = '2025-01-01';
const WINDOW_END = '2026-12-31';

function pct(part, total) {
  if (!total) return 0;
  return Math.round((part / total) * 1000) / 10;
}

function auditFixture(relPath, { excludeFw = false } = {}) {
  const raw = fs.readFileSync(path.join(root, relPath));
  const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
  const data = JSON.parse(raw.toString('utf8'));
  plugin.validateSeed({ binding, virtual_now: clock.initial_time }, data);

  const months = {};
  const monthCollections = {};
  const monthOrigins = {};
  for (let y = 2025; y <= 2026; y++) {
    for (let m = 1; m <= 12; m++) {
      const ym = `${y}-${String(m).padStart(2, '0')}`;
      months[ym] = 0;
      monthCollections[ym] = new Set();
      monthOrigins[ym] = { total: 0, real_anonymized: 0, backfilled: 0, synthetic: 0, real_pct: 0 };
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

  function recordTs(category, id, field, ts, origin) {
    if (excludeFw && String(id).includes('-fw-')) return;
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
    monthOrigins[ym].total += 1;
    if (origin === 'real_anonymized') monthOrigins[ym].real_anonymized += 1;
    else if (origin === 'backfilled') monthOrigins[ym].backfilled += 1;
    else monthOrigins[ym].synthetic += 1;
    byCategory[category] += 1;
    distinctDates.add(isoDate);
  }

  for (const p of data.programs) {
    recordTs('programs', p.id, 'full_refund_cutoff_at', p.full_refund_cutoff_at, p.source_origin || 'synthetic');
  }
  for (const e of data.enrollments) {
    recordTs('enrollments', e.id, 'created_at', e.created_at, 'synthetic');
  }
  for (const s of data.court_slots) {
    recordTs('court_slots', s.id, 'starts_at', s.starts_at, 'synthetic');
  }
  for (const b of data.court_bookings) {
    recordTs('court_bookings', b.id, 'starts_at', b.starts_at, 'synthetic');
  }
  for (const ps of data.passes) {
    recordTs('passes', ps.id, 'expires_at', ps.expires_at, 'synthetic');
  }

  for (const ym of Object.keys(monthOrigins)) {
    monthOrigins[ym].real_pct = pct(monthOrigins[ym].real_anonymized, monthOrigins[ym].total);
  }

  const coveredMonths = Object.entries(months).filter(([, n]) => n > 0).length;
  const courtOnlyMonths = Object.entries(monthCollections)
    .filter(([, cols]) => cols.size > 0 && [...cols].every((c) => c === 'court_slots' || c === 'court_bookings'))
    .map(([ym]) => ym);

  const bkgById = Object.fromEntries(data.court_bookings.map((b) => [b.id, b]));
  let yearOverYearTwinRepeats = 0;
  for (let m = 1; m <= 12; m++) {
    const mm = String(m).padStart(2, '0');
    const b25 = bkgById[`bkg-fw-2025-${mm}`];
    const b26 = bkgById[`bkg-fw-2026-${mm}`];
    if (b25 && b26) {
      const d25 = new Date(b25.starts_at);
      const d26 = new Date(b26.starts_at);
      if ((d25.getUTCDate() === d26.getUTCDate() && d25.getUTCHours() === d26.getUTCHours())
        || (b25.facility_id === b26.facility_id && b25.person_ref === b26.person_ref)) {
        yearOverYearTwinRepeats += 1;
      }
    }
  }

  function kindStats(list, hasOrigin) {
    const total = list.length;
    const real = hasOrigin ? list.filter((x) => x.source_origin === 'real_anonymized').length : 0;
    const backfilled = hasOrigin ? list.filter((x) => x.source_origin === 'backfilled').length : 0;
    const syn = total - real - backfilled;
    return { total, real_anonymized: real, backfilled, synthetic: syn, real_pct: pct(real, total) };
  }

  const byKind = {
    facilities: kindStats(data.facilities || [], true),
    programs: kindStats(data.programs || [], true),
    members: kindStats(data.members || [], false),
    passes: kindStats(data.passes || [], false),
    enrollments: kindStats(data.enrollments || [], false),
    court_slots: kindStats(data.court_slots || [], false),
    court_bookings: kindStats(data.court_bookings || [], false),
  };
  const allRecs = plugin.records(data);
  const realCount = byKind.facilities.real_anonymized + byKind.programs.real_anonymized;
  const backfilledCount = byKind.facilities.backfilled + byKind.programs.backfilled;
  const syntheticCount = allRecs.length - realCount - backfilledCount;

  return {
    fixture: relPath,
    file_sha256: sha256,
    timezone: 'UTC',
    basis: 'one_authoritative_date_per_record',
    exclude_fw_series: excludeFw,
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
    year_over_year_twin_repeats: yearOverYearTwinRepeats,
    total_records: allRecs.length,
    source_counts: {
      real_anonymized: realCount,
      backfilled: backfilledCount,
      synthetic: syntheticCount,
      real_pct: pct(realCount, allRecs.length),
    },
    real_share_by_record_kind: byKind,
    real_share_by_month: monthOrigins,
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
  full_window_without_fw_series: auditFixture('fixtures/full-window.json', { excludeFw: true }),
  smoke_minimal: auditFixture('fixtures/minimal.json'),
};

console.log(JSON.stringify(report, null, 2));
if (report.full_window.covered_months !== 24) {
  process.exitCode = 1;
}
