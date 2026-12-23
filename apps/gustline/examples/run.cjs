'use strict';
// App-only walkthrough on the default seed (Ana's account, 2026-11-18 09:00 PST, real records): read the office
// forecast and the active alerts for Home, apply the example event (the next real report of the school's station,
// University Airport) and read the station's latest report again.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const scenario = require('./scenario.json');

const f = fixture({seed: require('../fixtures/default.json'), now: require('../registry.json').initial_time});
const forecast = f.call('gustline.forecast.get', {place_id: 'pl-home', from: '2026-11-18T09:00:00-08:00',
  to: '2026-11-18T21:00:00-08:00', granularity: 'hourly', provider: 'regional_office'});
const alerts = f.call('gustline.alerts.list', {place_id: 'pl-home'});
const latest = () => f.call('gustline.observations.get', {place_id: 'pl-school', from: '2026-11-18T00:00:00-08:00', to: f.now}).observations.at(-1);
const before = latest();
f.event(scenario);
const after = latest();
assert.equal(after.observed_at, scenario.payload.observed_at);
console.log(JSON.stringify({
  app: 'gustline',
  forecast: {issuance_id: forecast.issuance_id, as_of: forecast.as_of, other_providers: forecast.other_providers_available,
    periods: forecast.periods.map(p => ({start: p.start, temp_f: p.temp_f, wind_mph: p.wind_mph, gust_mph: p.gust_mph, precip_prob_pct: p.precip_prob_pct, weather: p.weather}))},
  active_alerts: alerts.alerts.filter(a => a.status === 'active').map(a => ({headline: a.version.headline, issuer: a.version.issuer, expires: a.version.expires})),
  station_before: {observed_at: before.observed_at, temp_f: before.temp_f, wind_mph: before.wind_mph, gust_mph: before.gust_mph ?? null},
  event: scenario.operation,
  station_after: {observed_at: after.observed_at, temp_f: after.temp_f, wind_mph: after.wind_mph, gust_mph: after.gust_mph ?? null}
}, null, 2));
