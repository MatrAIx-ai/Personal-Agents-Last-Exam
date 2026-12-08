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

test('the dataset covers every month of 2025 and 2026, labeled real, mixed or synthetic, with no generator pattern', () => {
  const r = JSON.parse(read('coverage.json'));
  const dataset = JSON.parse(read('dataset.json'));
  assert.equal(r.months.length, 24);
  for (const m of r.months) assert.ok(m.trips_booked + m.segments_departing > 0 && m.distinct_dates > 0, m.month);
  assert.deepEqual(r.months_without_bookings_or_departures, []);
  assert.deepEqual(r.duplicate_ids, []);
  assert.deepEqual(r.before_window, {});
  assert.ok(r.earliest_date >= '2025-01-01');
  assert.ok(r.seed_bytes < 1024 * 1024, 'the seed stays under 1 MiB');
  for (const kind of ['refunds', 'credits_issued', 'offers_issued', 'flight_updates', 'checkins']) assert.ok(r.totals[kind] > 0, kind);
  // Sources: the generated people and activity, the calibrated network, the
  // united.com anchor, and one reused source per photograph.
  const kinds = Object.fromEntries(dataset.sources.map((s) => [s.source_id, s.kind]));
  assert.deepEqual(dataset.record_source_ids, ['generated', 'calibrated-network', 'united-anchor']);
  assert.equal(kinds['united-anchor'], 'collected');
  assert.equal(dataset.sources.filter((s) => s.kind === 'reused').length, 15);
  // The repository's dataset contract. A standalone copy of the App (as
  // app:verify runs it) has no runtime folder, and the check is left to the
  // repository's own run.
  const contract = path.join(ROOT, '../../runtime/contracts/validate.cjs');
  if (fs.existsSync(contract)) require(contract).validate('dataset', dataset);
  // Labels: real only from the anchor, mixed only from November 2026 on.
  const label = (id, l) => r.labels.find((x) => x.source_id === id && x.label === l);
  assert.ok(label('united-anchor', 'real').in_window > 0 && label('calibrated-network', 'mixed').in_window > 0);
  for (const m of r.months) {
    if (m.month < '2026-11') assert.equal(m.by_label['calibrated-network/mixed'], 0, m.month);
    else assert.equal(m.by_label['calibrated-network/synthetic'], 0, m.month);
    if (m.month < '2026-12') assert.equal(m.by_label['united-anchor/real'], 0, m.month);
  }
  // No repeated values, fixed intervals or repeated text; fares and seats left
  // move with the departure time and the day.
  assert.deepEqual(r.generator_patterns.found, []);
  assert.ok(r.generator_patterns.fares.by_departure_time.pairs > 1000 && r.generator_patterns.fares.by_day.pairs > 1000);
});

test('the anchor, the calibration and the photographs match their files', () => {
  const { execFileSync } = require('node:child_process');
  for (const script of ['import-anchor.cjs', 'calibrate.cjs']) execFileSync(process.execPath, [path.join(ROOT, 'scripts', script), '--check'], { stdio: 'pipe' });
  const crypto = require('node:crypto');
  const photos = JSON.parse(fs.readFileSync(path.join(ROOT, 'gui/public/photos/photos.json'), 'utf8')).photos;
  const dataset = JSON.parse(read('dataset.json'));
  assert.equal(photos.length, 15);
  for (const p of photos) {
    const bytes = fs.readFileSync(path.join(ROOT, 'gui/public/photos', p.file));
    assert.equal(bytes.length, p.bytes, p.file);
    assert.ok(bytes.length <= 200000, p.file + ' is at most 200,000 bytes');
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), p.sha256, p.file);
    assert.ok(bytes[0] === 0xff && bytes[1] === 0xd8, p.file + ' is a JPEG');
    for (const field of ['source_url', 'author', 'license', 'collected_on']) assert.ok(p[field], p.file + ' ' + field);
    assert.ok(/^(Public domain|CC0|CC BY(-SA)? [0-9.]+)$/.test(p.license), p.file + ' ' + p.license);
    assert.equal(p.credit_required, !/^(Public domain|CC0)/.test(p.license), p.file);
    const source = dataset.sources.find((s) => s.source_id === 'photo-' + p.photo_id);
    assert.ok(source && source.uri === p.source_url && source.description.includes(p.sha256), p.file);
  }
  // One photo per airport and per aircraft model of the network.
  const { network } = require('../scripts/fixture-data.cjs');
  assert.deepEqual(photos.filter((p) => p.kind === 'destination').map((p) => p.airport).sort(), network.airports.map((a) => a.code).sort());
  assert.deepEqual(photos.filter((p) => p.kind === 'aircraft').map((p) => p.aircraft).sort(), [...new Set(network.aircraft.map((a) => a.model))].sort());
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
