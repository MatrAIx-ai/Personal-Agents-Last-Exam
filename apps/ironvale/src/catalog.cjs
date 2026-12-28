'use strict';
// Ironvale Rail timetable and fare catalog (one dataset).
// Real: dataset/snapshot.json, 862 trains New York Penn Station (NYP) to
// Washington Union Station (WAS) on 20 December 2026 travel dates, collected
// from the public amtrak.com booking search on Dec 2, 2026 (per-record provenance).
// Synthetic: dataset/history.json, the derived history 2025-01-01 to 2026-11-30
// built by `npm run history` (src/history.cjs). When that file is missing or does
// not match the committed hash, the same generator builds it in memory, so the
// App always serves the same data.
// Every other route, direction or date returns no trains. Fares are resolved
// here, never taken from the caller.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const H = require('./history.cjs');
const DIR = path.resolve(__dirname, '../dataset');
const SNAPSHOT = JSON.parse(fs.readFileSync(path.join(DIR, 'snapshot.json'), 'utf8'));
const STATIONS = JSON.parse(fs.readFileSync(path.join(DIR, 'stations.json'), 'utf8'));
const STATION_MAP = new Map(STATIONS.map(x => [x.code, x]));
const ROUTE = { from_code: 'NYP', to_code: 'WAS' };

function loadHistory() {
  const file = path.join(DIR, 'history.json'), hashFile = path.join(DIR, 'history.sha256');
  const expected = fs.existsSync(hashFile) ? fs.readFileSync(hashFile, 'utf8').split(/\s+/)[0] : null;
  if (fs.existsSync(file)) {
    const text = fs.readFileSync(file, 'utf8');
    if (crypto.createHash('sha256').update(text).digest('hex') === expected) return { records: JSON.parse(text).records, source: 'file' };
  }
  return { records: H.generate(SNAPSHOT.records), source: 'memory' };
}
const HISTORY = loadHistory();

const POINTS_PER_DOLLAR = 36; // modeled rule, labelled in contribution/dataset.json
const EARN_POINTS_PER_DOLLAR = 2;
const pointsForCents = cents => Math.round((cents / 100) * POINTS_PER_DOLLAR);
const centsForPoints = points => Math.round((points / POINTS_PER_DOLLAR) * 100);
const FARE_ID = { Coach: 'coach', Business: 'business', First: 'first', 'Private Rooms': 'private' };
const CLASS_LABEL = { Coach: 'Coach', Business: 'Business', First: 'First Class', 'Private Rooms': 'Private Rooms' };
// Fare rule per class in this environment (modeled on the structure of the reference site).
const POLICY = { Coach: 'evoucher', Business: 'original', First: 'original', 'Private Rooms': 'original' };
const POLICY_LABEL = {
  original: 'Refundable to the original form of payment',
  evoucher: 'Refundable as eVoucher credit only',
  none: 'Non-refundable: the fare is forfeited on cancellation',
};

const trainKey = r => `${r.date}.${r.train_number}.${r.depart_min}`;
const byDate = new Map(), byKey = new Map();
for (const r of [...SNAPSHOT.records, ...HISTORY.records]) {
  if (!byDate.has(r.date)) byDate.set(r.date, []);
  byDate.get(r.date).push(r);
  const key = trainKey(r);
  if (byKey.has(key)) throw new Error('Duplicate train key ' + key);
  byKey.set(key, r);
}
for (const list of byDate.values()) list.sort((a, b) => a.depart_min - b.depart_min || a.train_number - b.train_number);
const SNAPSHOT_DATES = [...new Set(SNAPSHOT.records.map(r => r.date))].sort();
const SERVICES = [...new Set(SNAPSHOT.records.map(r => r.service))].sort();

function label(code) {
  const s = STATION_MAP.get(code);
  return s ? `${s.name} (${code})` : code;
}

function fareView(f) {
  const policy = POLICY[f.class_name];
  return {
    id: FARE_ID[f.class_name], label: f.class_name, class_name: CLASS_LABEL[f.class_name], policy, policy_label: POLICY_LABEL[policy],
    price_cents: f.price_cents, points: pointsForCents(f.price_cents), seats_left: f.seats_left ?? null, sold_out: f.sold_out,
  };
}

function trainView(r) {
  const fares = r.fares.map(fareView);
  const open = fares.filter(f => !f.sold_out).map(f => f.price_cents);
  return {
    train_key: trainKey(r), train_number: r.train_number, train_name: r.service, from_code: ROUTE.from_code, to_code: ROUTE.to_code,
    date: r.date, depart_time: r.depart_time, arrive_time: r.arrive_time, depart_min: r.depart_min, duration_min: r.duration_min, miles: r.miles,
    lowest_cents: open.length ? Math.min(...open) : null,
    data_source: r.provenance.kind, provenance: { ...r.provenance }, fares,
  };
}

function searchRoute(from, to, date) {
  if (from !== ROUTE.from_code || to !== ROUTE.to_code) return [];
  return (byDate.get(date) || []).map(trainView);
}
function getTrain(key) { const r = byKey.get(key); return r ? trainView(r) : null; }
function coverage(date) {
  const rows = byDate.get(date);
  return rows ? rows[0].provenance.kind : 'none';
}

module.exports = {
  STATIONS, STATION_MAP, ROUTE, SNAPSHOT, HISTORY, SNAPSHOT_DATES, SERVICES, POINTS_PER_DOLLAR, EARN_POINTS_PER_DOLLAR,
  FARE_ID, CLASS_LABEL, POLICY, POLICY_LABEL, pointsForCents, centsForPoints, label, searchRoute, getTrain, coverage, trainKey,
};
