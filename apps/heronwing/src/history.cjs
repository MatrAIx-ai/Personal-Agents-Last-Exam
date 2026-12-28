'use strict';
// Derived history generator (no dependencies, deterministic).
// ATL to JFK: every travel date from 2025-01-01 to 2026-12-02. JFK to ATL: the
// Wednesdays in the same window only, because the real sample of that direction
// is three Wednesdays (Dec 9, 16 and 23, 2026).
// For each derived date a fixed-seed draw picks one of the suitable real dates of
// the same weekday on the same route (the crawled non-holiday December 2026
// dates) and copies that date's real schedule: flight numbers, times, stops,
// aircraft and the cabins offered, so the daily flight count varies as in the
// real data. Cabin fares are drawn JOINTLY per flight: one real observation of
// the same flight on the same route is drawn and all of its cabin fares, seat
// notes and sold-out cabins are taken together, so every fare is a real fare
// step and the cabin ladder stays as observed. A per-month factor only shifts
// which observation is likely (a higher factor favours dearer observations); no
// weekday factor is applied, because the drawn real date carries its weekday.
// Dates of the same weekday in one month never repeat one schedule and fare set.

const GENERATOR = 'heronwing-history';
const VERSION = '1.0.0';
const SEED = 'heronwing-history-2025';
const WINDOW = { start: '2025-01-01', end: '2026-12-02' };
const ROUTES = [
  { route: 'ATL-JFK', weekdays: [0, 1, 2, 3, 4, 5, 6] },
  { route: 'JFK-ATL', weekdays: [3] },
];
// Chosen parameters, not measured values (recorded in contribution/dataset.json).
const MONTH_FACTOR = { '01': -0.6, '02': -0.6, '03': -0.2, '04': 0, '05': 0.2, '06': 0.4, '07': 0.4, '08': 0.2, '09': -0.2, '10': 0, '11': 0.6, '12': 0.8 };
// Holidays in the crawl are not used as schedule sources.
const EXCLUDED_SOURCE_DATES = ['2026-12-24', '2026-12-25', '2026-12-31'];
const SOURCE_MONTH = '2026-12';
const MAX_REDRAWS = 20;

function fnv1a(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
function rng(text) {
  let a = fnv1a(text);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const weekday = date => new Date(date + 'T12:00:00Z').getUTCDay();
function* days(start, end) {
  for (let t = Date.parse(start + 'T12:00:00Z'); t <= Date.parse(end + 'T12:00:00Z'); t += 86400000) yield new Date(t).toISOString().slice(0, 10);
}
const routeOf = r => r.from_code + '-' + r.to_code;
const flightIdentity = r => routeOf(r) + '|' + r.flight_number;
const cabinList = r => r.fares.map(f => f.product_id).join('|');
// Order of observations from cheapest to dearest: Main Cabin first, then the sum of open cabins.
const fareRank = r => {
  const main = r.fares.find(f => f.product_id === 'main');
  const open = r.fares.filter(f => f.total_cents != null).reduce((n, f) => n + f.total_cents, 0);
  return [main && main.total_cents != null ? main.total_cents : Infinity, open];
};

function sourcePlan(records) {
  const byRoute = {};
  for (const { route } of ROUTES) {
    const dates = [...new Set(records.filter(r => routeOf(r) === route).map(r => r.date))]
      .filter(d => d.startsWith(SOURCE_MONTH) && !EXCLUDED_SOURCE_DATES.includes(d)).sort();
    const byWeekday = {};
    for (const d of dates) (byWeekday[weekday(d)] ||= []).push(d);
    byRoute[route] = { dates, byWeekday };
  }
  return byRoute;
}

function generate(records) {
  const plan = sourcePlan(records);
  const byRouteDate = new Map();
  const pools = new Map();
  for (const r of records) {
    const rd = routeOf(r) + '|' + r.date;
    if (!byRouteDate.has(rd)) byRouteDate.set(rd, []);
    byRouteDate.get(rd).push(r);
    const key = flightIdentity(r) + '#' + cabinList(r);
    if (!pools.has(key)) pools.set(key, []);
    pools.get(key).push(r);
  }
  const cmp = (a, b) => { const x = fareRank(a), y = fareRank(b); return x[0] - y[0] || x[1] - y[1] || a.date.localeCompare(b.date); };
  for (const list of pools.values()) list.sort(cmp);
  const out = [];
  for (const { route, weekdays } of ROUTES) {
    const seen = new Map(); // month|weekday -> Set of signatures
    for (const date of days(WINDOW.start, WINDOW.end)) {
      if (!weekdays.includes(weekday(date))) continue;
      const alpha = MONTH_FACTOR[date.slice(5, 7)];
      const group = date.slice(0, 7) + '|' + weekday(date);
      if (!seen.has(group)) seen.set(group, new Set());
      const sources = plan[route].byWeekday[weekday(date)];
      let chosen = null;
      for (let attempt = 0; attempt <= MAX_REDRAWS && !chosen; attempt++) {
        const rand = rng(SEED + '|' + route + '|' + date + '|' + attempt);
        const scheduleFrom = sources[Math.floor(rand() * sources.length)];
        const rows = byRouteDate.get(route + '|' + scheduleFrom).map(row => {
          const pool = pools.get(flightIdentity(row) + '#' + cabinList(row));
          const n = pool.length;
          const weights = pool.map((_, i) => Math.exp(alpha * (n > 1 ? (2 * i) / (n - 1) - 1 : 0)));
          let pick = rand() * weights.reduce((a, b) => a + b, 0), obs = pool[n - 1];
          for (let i = 0; i < n; i++) { pick -= weights[i]; if (pick < 0) { obs = pool[i]; break; } }
          return {
            date, from_code: row.from_code, to_code: row.to_code, flight_number: row.flight_number,
            depart_local: row.depart_local, arrive_local: row.arrive_local, arrive_day_offset: row.arrive_day_offset,
            duration_min: row.duration_min, distance_miles: row.distance_miles, aircraft: row.aircraft, stops: row.stops,
            via_code: row.via_code, layover_label: row.layover_label, lowest_fare: false,
            fares: obs.fares.map(f => ({ product_id: f.product_id, total_cents: f.total_cents, seats_left: f.seats_left })),
            provenance: { kind: 'synthetic', generator: GENERATOR, version: VERSION, seed: SEED, schedule_from: scheduleFrom, fares_from: obs.date },
          };
        });
        const signature = scheduleFrom + JSON.stringify(rows.map(r => r.fares));
        if (!seen.get(group).has(signature)) { seen.get(group).add(signature); chosen = rows; }
      }
      if (!chosen) throw new Error('Could not draw a distinct schedule and fare set for ' + route + ' ' + date);
      out.push(...chosen);
    }
  }
  return out;
}

function serialize(rows) {
  return '{\n"schema": "heronwing.history.v1",\n"generator": ' + JSON.stringify({ name: GENERATOR, version: VERSION, seed: SEED, window: WINDOW }) +
    ',\n"count": ' + rows.length + ',\n"records": [\n' + rows.map(r => JSON.stringify(r)).join(',\n') + '\n]\n}\n';
}

module.exports = {
  GENERATOR, VERSION, SEED, WINDOW, ROUTES, MONTH_FACTOR, EXCLUDED_SOURCE_DATES,
  generate, serialize, sourcePlan, flightIdentity, cabinList, routeOf, weekday, days,
};
