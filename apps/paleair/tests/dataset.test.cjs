'use strict';
// The 2025 to 2026 evaluation dataset in data/: the files match their
// generators, the dataset covers every month of the window, and it loads and
// reads back through PaleAir's tools at the dataset clock.
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createDriver } = require('../scripts/driver.cjs');

const ROOT = path.resolve(__dirname, '..');
const DATA = path.join(ROOT, 'data');
const read = (f) => fs.readFileSync(path.join(DATA, f), 'utf8');
const json = (v) => JSON.stringify(v, null, 2) + '\n';

test('data/ matches the dataset generator and the coverage report', () => {
  const gen = require('../scripts/generate-dataset.cjs');
  const { data, log } = gen.generate();
  assert.deepEqual(log, [], 'every planned action ran');
  assert.ok(json(data) === read('seed.json'), 'data/seed.json is stale: run node scripts/generate-dataset.cjs');
  assert.ok(json({ initial_time: gen.CLOCK }) === read('clock.json'), 'data/clock.json is stale');
  assert.ok(json(gen.descriptor(data)) === read('dataset.json'), 'data/dataset.json is stale');
  const cov = require('../scripts/coverage-report.cjs');
  const r = cov.report();
  assert.ok(json(r) === read('coverage.json'), 'data/coverage.json is stale: run node scripts/coverage-report.cjs');
  assert.ok(cov.markdown(r) === read('coverage.md'), 'data/coverage.md is stale');
});

test('the dataset covers every month of 2025 and 2026 with synthetic provenance', () => {
  const r = JSON.parse(read('coverage.json'));
  const dataset = JSON.parse(read('dataset.json'));
  assert.equal(r.months.length, 24);
  for (const m of r.months) assert.ok(m.trips_booked + m.segments_departing > 0 && m.distinct_dates > 0, m.month);
  assert.deepEqual(r.months_without_bookings_or_departures, []);
  assert.deepEqual(r.duplicate_ids, []);
  assert.deepEqual(r.before_window, {});
  assert.ok(r.earliest_date >= '2025-01-01');
  assert.ok(r.seed_bytes < 1024 * 1024, 'the seed stays under 1 MiB');
  assert.deepEqual(dataset.sources.map((s) => [s.kind, s.collection]), [['synthetic', null]]);
  assert.equal(r.sources[0].real_records, 0);
  for (const kind of ['refunds', 'credits_issued', 'offers_issued', 'flight_updates', 'checkins']) assert.ok(r.totals[kind] > 0, kind);
});

test('the dataset loads at its clock and reads back through the tools', () => {
  const seed = JSON.parse(read('seed.json'));
  const at = JSON.parse(read('clock.json')).initial_time;
  const dataset = JSON.parse(read('dataset.json'));
  const d = createDriver({ data: seed, now: at });
  const trips = d.call('paleair.trips.list', {}).trips;
  assert.equal(trips.length, dataset.expected_counts.records);
  const by = (s) => trips.filter((t) => t.status === s);
  assert.ok(by('completed').length > 30);
  assert.ok(by('canceled').length > 0);
  assert.equal(by('ticketed').length, 3, 'three upcoming trips');
  // Past trips show their operated flights; receipts and credits read back.
  const past = by('completed')[0];
  const trip = d.call('paleair.trips.get', { trip_id: past.trip_id }).trip;
  assert.ok(trip.slices[0].segments[0].departs_at < '2025-03');
  const receipt = d.call('paleair.receipts.get', { trip_id: past.trip_id });
  assert.equal(receipt.trip_id, past.trip_id);
  assert.ok(receipt.receipt.total_cents > 0);
  assert.ok(d.call('paleair.credits.list', {}).credits.length > 0);
  // The upcoming trips are in the generated schedule and can be checked in.
  const upcoming = by('ticketed').map((t) => d.call('paleair.trips.get', { trip_id: t.trip_id }).trip);
  assert.ok(upcoming.every((t) => t.slices[0].segments[0].departs_at.slice(0, 10) >= '2027-01-11'));
  d.advance('2027-01-14T18:00:00-07:00');
  const lisbon = upcoming.find((t) => t.slices[0].segments[0].flight_number === 'PA7402');
  assert.equal(d.call('paleair.checkin.complete', { trip_id: lisbon.trip_id, slice_index: 0 }).checked_in.length, 1);
});
