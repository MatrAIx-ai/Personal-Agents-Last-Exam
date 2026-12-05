#!/usr/bin/env node
'use strict';
// Coverage report for PaleAir's evaluation dataset (data/seed.json): records by
// month and source in America/Denver, distinct dates, gaps, records outside the
// 2025-01-01 to 2026-12-31 window, duplicate IDs and trip states at the dataset
// clock. Writes data/coverage.json and data/coverage.md.
//
//   node scripts/coverage-report.cjs            write both files
//   node scripts/coverage-report.cjs --check    fail if either file differs
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const clock = require('../src/clock.cjs');
const derive = require('../src/derive.cjs');

const ROOT = path.resolve(__dirname, '..');
const TZ = 'America/Denver';
const FROM = '2025-01-01';
const TO = '2026-12-31';

// Every dated record kind, with the date that places it on the calendar.
const KINDS = [
  ['trips_booked', 'Trips booked', (s) => s.trips.map((t) => [t.trip_id, t.created_at])],
  ['segments_departing', 'Flight segments departing (booked time)', (s) => s.trips.flatMap((t) => t.segments.map((g) => [g.segment_id, g.booked_departs_at]))],
  ['tickets_issued', 'Tickets issued', (s) => s.trips.flatMap((t) => t.tickets.filter((k) => k.issued_at).map((k) => [k.ticket_number, k.issued_at]))],
  ['checkins', 'Check-ins (traveler and segment)', (s) => s.trips.flatMap((t) => t.tickets.flatMap((k) => Object.entries(k.checkins).map(([seg, at]) => [k.ticket_number + '/' + seg, at])))],
  ['charges', 'Card charges', (s) => s.trips.flatMap((t) => t.charges.map((c) => [c.charge_id, c.at]))],
  ['refunds', 'Refunds', (s) => s.trips.flatMap((t) => t.refunds.map((c) => [c.refund_id, c.at]))],
  ['receipts', 'Receipts', (s) => s.trips.flatMap((t) => t.receipts.map((c) => [c.receipt_id, c.issued_at]))],
  ['credits_issued', 'Travel credits issued', (s) => s.credits.map((c) => [c.credit_id, c.issued_at])],
  ['offers_issued', 'Rebooking offers issued', (s) => s.offers.map((o) => [o.offer_id, o.issued_at])],
  ['flight_updates', 'Flight status updates (delay, retime, cancellation, gate)', (s) => Object.entries(s.flight_state).map(([id, f]) => [id, f.updated_at])],
  ['past_flights', 'Operated flights kept in the schedule (by date)', (s) => s.schedule.flights.map((f) => [f.operating_number + '-' + f.date, f.date + 'T12:00:00Z'])],
];

const local = (at) => (/^\d{4}-\d{2}-\d{2}$/.test(at) ? at : clock.localDate(Date.parse(at), TZ));
function months() {
  const out = [];
  for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) out.push(y + '-' + String(m).padStart(2, '0'));
  return out;
}

function report(seedPath = path.join(ROOT, 'data/seed.json')) {
  const bytes = fs.readFileSync(seedPath);
  const seed = JSON.parse(bytes);
  const dataset = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/dataset.json'), 'utf8'));
  const clockAt = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/clock.json'), 'utf8')).initial_time;
  const source = dataset.sources[0];
  const MONTHS = months();
  const byMonth = Object.fromEntries(MONTHS.map((m) => [m, Object.fromEntries(KINDS.map(([k]) => [k, 0]))]));
  const totals = {};
  const before = {};
  const after = {};
  const dates = new Set();
  const duplicates = [];
  let first = null;
  let last = null;
  for (const [kind, , list] of KINDS) {
    const seen = new Set();
    totals[kind] = 0;
    for (const [id, at] of list(seed)) {
      if (seen.has(id)) duplicates.push(kind + ' ' + id);
      seen.add(id);
      totals[kind]++;
      const day = local(at);
      if (!first || day < first) first = day;
      if (!last || day > last) last = day;
      if (day < FROM) before[kind] = (before[kind] || 0) + 1;
      else if (day > TO) after[kind] = (after[kind] || 0) + 1;
      else {
        byMonth[day.slice(0, 7)][kind]++;
        dates.add(day);
      }
    }
  }
  // Gaps: months with no booking and no departure, and the longest runs of days without any record.
  const quiet = MONTHS.filter((m) => !byMonth[m].trips_booked && !byMonth[m].segments_departing);
  const runs = [];
  let start = null;
  for (let day = FROM; day <= clock.addDays(TO, 1); day = clock.addDays(day, 1)) {
    const empty = day <= TO && !dates.has(day);
    if (empty && !start) start = day;
    if (!empty && start) {
      runs.push({ from: start, to: clock.addDays(day, -1), days: Math.round((Date.parse(day) - Date.parse(start)) / 86400000) });
      start = null;
    }
  }
  runs.sort((a, b) => b.days - a.days || (a.from < b.from ? -1 : 1));
  const now = Date.parse(clockAt);
  const states = {};
  for (const t of seed.trips) {
    const s = derive.deriveTrip(seed, t, now).status;
    states[s] = (states[s] || 0) + 1;
  }
  const distinctMonth = Object.fromEntries(MONTHS.map((m) => [m, [...dates].filter((d) => d.startsWith(m)).length]));
  return {
    dataset_id: dataset.dataset_id,
    dataset_version: dataset.version,
    seed_file: 'data/seed.json',
    seed_sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
    seed_bytes: bytes.length,
    time_zone: TZ,
    window: { from: FROM, to: TO },
    clock: clockAt,
    sources: [{ source_id: source.source_id, kind: source.kind, real_records: 0, synthetic_records: Object.values(totals).reduce((a, b) => a + b, 0) }],
    record_kinds: Object.fromEntries(KINDS.map(([k, label]) => [k, label])),
    totals,
    earliest_date: first,
    latest_date: last,
    distinct_dates_in_window: dates.size,
    months: MONTHS.map((m) => ({ month: m, source_id: source.source_id, kind: source.kind, ...byMonth[m], distinct_dates: distinctMonth[m] })),
    before_window: before,
    after_window: after,
    months_without_bookings_or_departures: quiet,
    longest_gaps: runs.slice(0, 5),
    duplicate_ids: duplicates,
    trip_status_at_clock: Object.fromEntries(Object.entries(states).sort()),
  };
}

function markdown(r) {
  const cols = ['trips_booked', 'segments_departing', 'checkins', 'charges', 'refunds', 'credits_issued', 'offers_issued', 'flight_updates', 'past_flights'];
  const short = { trips_booked: 'Trips booked', segments_departing: 'Segments', checkins: 'Check-ins', charges: 'Charges', refunds: 'Refunds', credits_issued: 'Credits', offers_issued: 'Offers', flight_updates: 'Flight updates', past_flights: 'Flights' };
  const lines = [];
  lines.push('# PaleAir dataset coverage');
  lines.push('');
  lines.push('Generated by `scripts/coverage-report.cjs` from `' + r.seed_file + '` (SHA-256 `' + r.seed_sha256 + '`, ' + r.seed_bytes + ' bytes). Do not edit by hand.');
  lines.push('');
  lines.push('- Dataset: `' + r.dataset_id + '` ' + r.dataset_version + '. Window ' + r.window.from + ' to ' + r.window.to + '; every date is the local date in ' + r.time_zone + '. Dataset clock: ' + r.clock + '.');
  lines.push('- Source: one source, `' + r.sources[0].source_id + '` (' + r.sources[0].kind + '). Real records: ' + r.sources[0].real_records + '. Synthetic records: ' + r.sources[0].synthetic_records + '. PaleAir is an invented airline, so there is no website to collect from; nothing in the dataset is an observed historical fact.');
  lines.push('- Earliest record date ' + r.earliest_date + ', latest ' + r.latest_date + '. Distinct dates with at least one record inside the window: ' + r.distinct_dates_in_window + '.');
  lines.push('- Duplicate IDs: ' + (r.duplicate_ids.length ? r.duplicate_ids.join(', ') : 'none') + '.');
  lines.push('- Trip states at the dataset clock: ' + Object.entries(r.trip_status_at_clock).map(([k, v]) => k + ' ' + v).join(', ') + '.');
  lines.push('');
  lines.push('## Records by month');
  lines.push('');
  lines.push('All rows come from source `' + r.sources[0].source_id + '` and are synthetic. "Segments" counts flight segments by booked departure date; "Flights" counts operated flights kept in the schedule for past trips.');
  lines.push('');
  lines.push('| Month | ' + cols.map((c) => short[c]).join(' | ') + ' | Distinct dates |');
  lines.push('| --- |' + cols.map(() => ' ---: |').join('') + ' ---: |');
  for (const m of r.months) lines.push('| ' + m.month + ' | ' + cols.map((c) => m[c]).join(' | ') + ' | ' + m.distinct_dates + ' |');
  const sum = (c) => r.months.reduce((a, m) => a + m[c], 0);
  lines.push('| **2025 to 2026** | ' + cols.map((c) => '**' + sum(c) + '**').join(' | ') + ' | **' + r.distinct_dates_in_window + '** |');
  lines.push('');
  lines.push('## Totals by record kind');
  lines.push('');
  lines.push('| Record kind | In window | Before | After | Total |');
  lines.push('| --- | ---: | ---: | ---: | ---: |');
  for (const [k, label] of Object.entries(r.record_kinds)) {
    lines.push('| ' + label + ' | ' + (r.totals[k] - (r.before_window[k] || 0) - (r.after_window[k] || 0)) + ' | ' + (r.before_window[k] || 0) + ' | ' + (r.after_window[k] || 0) + ' | ' + r.totals[k] + ' |');
  }
  lines.push('');
  lines.push('Records after the window belong to the three upcoming trips booked in December 2026 and January 2027 for the generated schedule (2027-01-11 for 14 days); they are expected.');
  lines.push('');
  lines.push('## Gaps');
  lines.push('');
  lines.push('- Months without any booking or departure: ' + (r.months_without_bookings_or_departures.length ? r.months_without_bookings_or_departures.join(', ') : 'none') + '.');
  lines.push('- Longest runs of days without any record: ' + r.longest_gaps.map((g) => g.from + ' to ' + g.to + ' (' + g.days + ' days)').join('; ') + '. One account travels every few weeks, so quiet stretches between trips are expected.');
  lines.push('');
  return lines.join('\n');
}

module.exports = { report, markdown, KINDS };

if (require.main === module) {
  const r = report();
  const files = [['data/coverage.json', JSON.stringify(r, null, 2) + '\n'], ['data/coverage.md', markdown(r)]];
  if (process.argv.includes('--check')) {
    const stale = files.filter(([f, text]) => !fs.existsSync(path.join(ROOT, f)) || fs.readFileSync(path.join(ROOT, f), 'utf8') !== text).map(([f]) => f);
    if (stale.length) {
      console.error('Stale: ' + stale.join(', ') + '. Run node scripts/coverage-report.cjs');
      process.exit(1);
    }
    console.log('Coverage report matches data/seed.json.');
  } else {
    for (const [f, text] of files) fs.writeFileSync(path.join(ROOT, f), text);
    console.log('Wrote data/coverage.json and data/coverage.md: ' + r.distinct_dates_in_window + ' distinct dates, ' + r.months_without_bookings_or_departures.length + ' quiet months, ' + r.duplicate_ids.length + ' duplicate IDs.');
  }
}
