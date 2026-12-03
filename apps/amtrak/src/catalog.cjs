'use strict';
// Amtrak catalog for the PALE research environment.
// The ONLY bookable inventory is the real Amtrak snapshot in data/trains.json:
// NYP -> WAS on 20 days in Dec 2026 (862 trains, crawled from amtrak.com on
// Dec 2, 2026). There is no simulated inventory and no generated fill: any
// other route, direction, or date returns no trains. The station list (real US
// station codes/names) only powers the search form's autocomplete, and the
// route-name list only labels the Schedules page; neither creates trains.
const TRAINS = require('./data/trains.json');
const STATIONS = require('./data/stations.json');
const ROUTE_NAMES = require('./data/route-names.json');
const STATION_MAP = new Map(STATIONS.map(x => [x.code, x]));
const SNAPSHOT_DATES = Object.keys(TRAINS).sort();
const SNAPSHOT_TOTAL = SNAPSHOT_DATES.reduce((n, d) => n + TRAINS[d].length, 0);

const POINTS_PER_DOLLAR = 36;
const pointsForCents = cents => Math.round((cents / 100) * POINTS_PER_DOLLAR);
const centsForPoints = points => Math.round((points / POINTS_PER_DOLLAR) * 100);
const REAL_FARE_ID = { Coach: 'coach', Business: 'business', First: 'first', 'Private Rooms': 'private' };

function label(code) {
  const s = STATION_MAP.get(code);
  return s ? `${s.city}, ${s.state} (${code})` : code;
}

function searchRoute(from, to, date) {
  if (from !== 'NYP' || to !== 'WAS') return [];
  const rows = TRAINS[date];
  if (!rows) return [];
  return rows.map((r, idx) => {
    const fares = r.fares.map(f => {
      const policy = f.className === 'Coach' ? 'evoucher' : 'original';
      const policyLabel = policy === 'evoucher'
        ? 'Real Amtrak fare crawled from amtrak.com — refundable as eVoucher / points credit in this environment'
        : 'Real Amtrak fare crawled from amtrak.com — fully refundable to your original payment method in this environment';
      return {
        id: REAL_FARE_ID[f.className] ?? 'coach', label: f.className,
        class_name: f.className === 'First' ? 'First Class' : f.className,
        policy, policy_label: policyLabel, price_cents: f.priceCents, points: pointsForCents(f.priceCents),
        seats_left: f.seatsLeft ?? -1, sold_out: f.soldOut,
      };
    });
    const available = fares.filter(f => !f.sold_out);
    const knownLeft = available.filter(f => f.seats_left >= 0).map(f => f.seats_left);
    const seatsLeft = available.length === 0 ? 0 : knownLeft.length ? Math.min(...knownLeft) : 99;
    return {
      _departMin: r.departMin,
      train_key: `REAL|${date}|${r.trainName}|${r.trainNumber}|${r.departMin}|${idx}`,
      train_number: r.trainNumber, train_name: r.trainName, from_code: from, to_code: to, date,
      depart_time: r.departTime, arrive_time: r.arriveTime, duration_min: r.durationMin, miles: r.miles,
      seats_left: seatsLeft, data_source: 'real', price_kind: 'official', fares,
    };
  }).sort((a, b) => a._departMin - b._departMin).map(({ _departMin, ...train }) => train);
}

module.exports = {
  STATIONS, STATION_MAP, ROUTE_NAMES, SNAPSHOT_DATES, SNAPSHOT_TOTAL,
  POINTS_PER_DOLLAR, pointsForCents, centsForPoints, label, searchRoute,
};
