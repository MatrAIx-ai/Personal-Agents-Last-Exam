'use strict';
const fs = require('fs'),
  path = require('path'),
  base = path.resolve(__dirname, '..'),
  save = (f, v) => fs.writeFileSync(path.join(base, f), JSON.stringify(v) + '\n');
const { solve, iso, stations, model, round } = require('../domain/ocean.cjs'),
  app = require('../plugin.cjs');
const d = {
  account_id: 'datumline-marcus',
  owner_person_id: 'person-marcus',
  account: { preferred_datum: 'MLLW', units: 'feet', home_station_ids: ['9414290', '9447130'] },
  sensors: {},
  profiles: [],
  plans: [],
  watches: [],
  episodes: [],
  notices: [],
  readings: [],
  advisories: [],
  forecasts: [],
};
const create = (op, args, virtual_now = '2025-01-01T00:00:00Z') =>
  app.handleTool({ virtual_now }, d, 'datumline.' + op, args);
for (const [profile_key, label, min, max, minutes, daylight_only] of [
  ['sloop', 'Keelboat · bridge and bar', 1.6, 5.6, 30, false],
  ['kayak', 'Sea kayak · slack crossing', -1, 8, 20, true],
  ['survey', 'Intertidal transect', -4, -0.15, 15, true],
]) {
  create('profile.upsert', {
    profile_key,
    label,
    min_water_mllw_ft: min,
    max_water_mllw_ft: max,
    min_duration_minutes: minutes,
    daylight_only,
    require_live_anomaly_check: profile_key === 'sloop',
    ...(profile_key === 'kayak' ? { current_station_id: 'SFB1203', max_current_knots: 1.2 } : {}),
  });
}
const day = 86400000;
for (let m = 0; m < 24; m++) {
  for (let j = 0; j < (m % 4 === 1 ? 1 : 2); j++) {
    let start = Date.UTC(2025, m, m === 22 ? 19 : 2 + ((m * 3 + j * 5) % 10), 8);
    const first = j ? d.plans.at(-1) : null;
    let p = d.profiles[(m + j) % 3];
    if (first?.profile_id === p.profile_id) p = d.profiles[(m + j + 1) % 3];
    let id = p.profile_key === 'kayak' ? '9414290' : stations[1 + ((m + 3 * j) % 5)].station_id;
    let wins = solve(d, id, p, iso(start), iso(start + 10 * day), start);
    if (!wins.length) {
      for (const alt of stations.slice(1, 6)) {
        if (alt.station_id === first?.station_id) continue;
        id = alt.station_id;
        wins = solve(d, id, p, iso(start), iso(start + 10 * day), start);
        if (wins.length) break;
      }
    }
    if (!wins.length) {
      p = d.profiles[0];
      id = first?.station_id === '8443970' ? '8665530' : '8443970';
      wins = solve(d, id, p, iso(start), iso(start + 5 * day), start);
    }
    const w = wins[(m + j) % wins.length];
    if (!w) throw Error('No passage ' + m);
    const label =
      stations.find((s) => s.station_id === id).name +
      ' · ' +
      { kayak: 'channel paddle', sloop: 'bridge transit', survey: 'low shore survey' }[p.profile_key];
    const args = {
      station_id: id,
      profile_id: p.profile_id,
      datum: ['MLLW', 'MHHW', 'MSL', 'NAVD88'][(m + j) % 4],
      label,
      planned_start: w.planned_start,
      planned_end: w.planned_end,
    };
    const plan = create('plan.create', args, iso(Math.min(start, Date.parse('2026-11-18T17:00Z')))).result
      .plan;
    if (m < 22 && j === m % 2) plan.status = 'cancelled';
  }
}
for (let i = 0; i < 14; i++) {
  const metric = ['anomaly_ft', 'water_level_ft', 'residual_ft', 'sensor_outage', 'advisory'][i % 5],
    s = stations[metric === 'advisory' ? 0 : i % 6];
  create(
    'watch.upsert',
    {
      watch_key: 'coast-' + i,
      label: s.name + ' · ' + metric.replaceAll('_', ' '),
      station_id: s.station_id,
      datum: 'MLLW',
      metric,
      comparator: 'gte',
      threshold_value:
        metric === 'water_level_ft'
          ? (s.flood_mllw_ft.minor ?? s.mhhw_ft + 1)
          : ['sensor_outage', 'advisory'].includes(metric)
            ? 1
            : 1 + (i % 2) * 0.1,
      window_start: iso(Date.UTC(2025, i, 10)),
      window_end: '2027-01-01T07:59:00Z',
      status: i % 4 === 0 ? 'paused' : 'active',
    },
    iso(Date.UTC(2025, i, 9)),
  );
}
save('data/account_seed.json', d);
save('fixtures/minimal.json', d);
let seed = 472;
const captured = path.join(base, '../../.artifacts/events.json');
const events = fs.existsSync(captured)
  ? JSON.parse(fs.readFileSync(captured))
  : require('../fixtures/events/nov_dec_2026.json').filter(
      (e) => e.event_id.startsWith('g-') || e.event_id.startsWith('nws-'),
    );
for (const s of stations.slice(0, 6)) {
  const station_id = s.station_id,
    { at } = model(d, station_id, 0);
  let residual = 0;
  for (let t = Date.parse('2026-12-16T00:00Z'); t < Date.parse('2027-01-01T08:00Z'); t += day) {
    const readings = [];
    for (let i = t; i < Math.min(t + day, Date.parse('2027-01-01T08:00Z')); i += 3600000) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      residual = residual * 0.88 + 0.32 * (seed / 4294967296 - 0.5);
      readings.push({
        timestamp: iso(i),
        observed_ft: round(at(i).harmonic + residual),
        quality: 'synthetic',
      });
    }
    events.push({
      event_id: 'ar-' + station_id + '-' + iso(t).slice(0, 10),
      operation: 'datumline.gauge.observation_batch',
      at: readings.at(-1).timestamp,
      payload: { station_id, datum: 'MLLW', readings },
    });
  }
}
events.push({
  event_id: 'scenario-surge',
  operation: 'datumline.anomaly.forecast_issued',
  at: '2026-12-22T15:00:00Z',
  payload: {
    station_id: '9414290',
    issued_at: '2026-12-22T15:00:00Z',
    valid_from: '2026-12-22T15:00:00Z',
    valid_until: '2026-12-23T13:00:00Z',
    offset_ft: 1.65,
    cause: 'scenario_onshore_surge',
  },
});
save(
  'fixtures/events/nov_dec_2026.json',
  events.sort((a, b) => Date.parse(a.at) - Date.parse(b.at)),
);
