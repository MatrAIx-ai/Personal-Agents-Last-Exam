'use strict';
const assert = require('node:assert/strict');
const { catalog } = require('../domain/ocean.cjs');
const events = require('../fixtures/events/nov_dec_2026.json');
const seed = require('../data/account_seed.json');
const minimal = require('../fixtures/minimal.json');
const cut = Date.parse(require('../fixtures/clock.json').initial_time);

const zone = 'America/Los_Angeles';
const fmt = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, dateStyle: 'short' });
const groups = {};
const distinct = new Set();
const excluded = {};

function count(source, t) {
  const stamp = typeof t === 'number' ? t : Date.parse(t);
  assert(Number.isFinite(stamp), 'Invalid or missing ' + source + ' date');
  const day = fmt.format(stamp);
  const m = day.slice(0, 7);
  if (day < '2025-01-01' || day > '2026-12-31') {
    excluded[source] = (excluded[source] || 0) + 1;
    return;
  }
  const g = (groups[source] ??= { records: 0, months: {}, days: {} });
  g.records++;
  g.months[m] = (g.months[m] || 0) + 1;
  g.days[day] = (g.days[day] || 0) + 1;
  distinct.add(day);
}

assert.deepEqual(seed, minimal);
assert.deepEqual(catalog.favorites, seed.favorites);
assert.equal(seed.readings.length, 0);
assert.equal(seed.met_readings.length, 0);

// 1. Pre-clock water-level observations hydrated from data/readings.json.gz (strictly <= cut)
let pastCutoffInSeed = 0;
for (const r of catalog.water_level_observations) {
  const startMs = Date.parse(r.timestamp);
  const stepMs = (r.step_min || 60) * 60000;
  if (Array.isArray(r.values)) {
    for (let i = 0; i < r.values.length; i++) {
      if (r.values[i] != null) {
        const t = startMs + i * stepMs;
        if (t > cut) pastCutoffInSeed++;
        assert(t <= cut, `Post-clock water-level reading found in seed: ${new Date(t).toISOString()}`);
        count(r.step_min === 6 ? 'real.water_level_6m' : 'real.water_level_1h', t);
      }
    }
  }
  if (Array.isArray(r.hilo)) {
    for (const h of r.hilo) {
      const t = startMs + h[0] * 60000;
      assert(t <= cut);
      count('real.water_level_hilo', t);
    }
  }
}

// 2. Pre-clock meteorological observations hydrated from data/readings.json.gz (strictly <= cut)
for (const r of catalog.meteorological_observations) {
  const startMs = Date.parse(r.timestamp);
  const stepMs = (r.step_min || 60) * 60000;
  for (const w of r.wind || []) {
    const t = startMs + w[0] * stepMs;
    assert(t <= cut);
    count('real.met_wind', t);
  }
  for (const k of ['air_temp', 'water_temp', 'air_pressure', 'conductivity']) {
    const arr = r[k];
    if (Array.isArray(arr)) {
      for (let i = 0; i < arr.length; i++) {
        if (arr[i] != null) {
          const t = startMs + i * stepMs;
          assert(t <= cut);
          count('real.met_' + k, t);
        }
      }
    }
  }
}

// 3. 2025-2026 Tide & Current Predictions hydrated from data/readings.json.gz
for (const r of catalog.tide_predictions) {
  const mStart = Date.parse(r.timestamp);
  for (const h of r.hilo || []) count('real.tide_hilo', mStart + h[0] * 60000);
  if (Array.isArray(r.hourly)) {
    for (let i = 0; i < r.hourly.length; i++) {
      if (r.hourly[i] != null) count('real.tide_hourly', mStart + i * 3600000);
    }
  }
}
for (const r of catalog.current_predictions) {
  const mStart = Date.parse(r.timestamp);
  for (const turn of r.turns || []) count('real.current_turn', mStart + turn[0] * 60000);
}

// 4. Post-clock Replay Events
let prevAt = cut;
for (const ev of events) {
  const atMs = Date.parse(ev.at);
  assert(atMs >= prevAt, 'Events must be chronologically ordered');
  prevAt = atMs;
  for (const x of ev.payload.readings || []) {
    const t = Date.parse(x.timestamp);
    assert(t > cut && t <= atMs);
    count(x.quality === 'synthetic' ? 'synthetic.replay_gauge' : 'real.replay_gauge', t);
  }
}

// 5. Private Account Favorites
for (const f of seed.favorites) {
  count('account.synthetic_favorite', f.added_at);
}

for (const g of Object.values(groups)) {
  const days = Object.keys(g.days).sort();
  g.first = days[0];
  g.last = days.at(-1);
  g.distinct = days.length;
  g.absent_dates = 730 - days.length;
  delete g.days;
}

assert.equal(pastCutoffInSeed, 0);
assert.equal(distinct.size, 730, `Expected all 730 days in 2025-2026 covered, got ${distinct.size}`);
const dates = [...distinct].sort();
console.log(
  JSON.stringify(
    {
      zone,
      window: '2025-01-01..2026-12-31',
      past_cutoff_observations_in_seed: pastCutoffInSeed,
      distinct_dates: dates.length,
      first: dates[0],
      last: dates.at(-1),
      catalog_counts: {
        water_level_stations: catalog.water_level_stations.length,
        historic_water_level_stations: (catalog.historic_water_level_stations || []).length,
        tide_prediction_stations: catalog.tide_prediction_stations.length,
        current_stations: catalog.current_stations.length,
        ports_systems: (catalog.ports_systems || []).length,
        ofs_systems: (catalog.ofs_systems || []).length,
        news_articles: (catalog.news_articles || []).length,
        sea_level_trends: catalog.sea_level_trends.length,
        extreme_water_levels: catalog.extreme_water_levels.length,
        high_tide_flooding: catalog.high_tide_flooding.length,
      },
      total_dated_occurrences: Object.values(groups).reduce((acc, g) => acc + g.records, 0),
      excluded,
      groups,
    },
    null,
    2,
  ),
);
