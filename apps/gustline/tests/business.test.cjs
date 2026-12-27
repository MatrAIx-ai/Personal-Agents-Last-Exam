'use strict';
// Business tests for the approved Gustline workflows (proposal §2 core examples and error paths).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const {fixture} = require('./harness.cjs');
const {issuance, forecastEvent, gustEvent, alertEvent, alert, deliveryEvent} = require('./helpers.cjs');

const unchanged = (f, fn, code) => { const before = f.data; assert.throws(fn, e => e.code === code || new RegExp(code).test(e.message)); assert.deepEqual(f.data, before); };
// Seeded history (2025 onward) is replayed from alerts, forecasts and observations whose IDs start with
// `h-` or `al-h-`; most tests look only at what happens during the test.
const history = n => /^(h-|al-h-)/.test(n.source ? n.source.id : n.alert_id);
const list = (f, status) => f.call('gustline.notifications.list', status ? {status} : {}).notifications.filter(n => !history(n));
const alerts = (f, place) => f.call('gustline.alerts.list', {place_id: place}).alerts.filter(a => !history(a));

test('generated contracts and fixtures match their generators', () => {
  require('../scripts/build-contracts.cjs').build({check: true});
  require('../scripts/generate-fixtures.cjs').build({check: true});
});

test('Mail wire schema copy is byte-identical to the receiver-owned schema', {skip: !fs.existsSync(path.resolve(__dirname, '../../../examples/apps/mail'))}, () => {
  const ours = fs.readFileSync(path.resolve(__dirname, '../schemas/mail-router-message.schema.json'));
  const mail = fs.readFileSync(path.resolve(__dirname, '../../../examples/apps/mail/schemas/router-message.schema.json'));
  assert.ok(ours.equals(mail));
});

// ---- Workflow 1: places and settings ----
test('W1 places, saved places and settings', () => {
  const f = fixture();
  assert.equal(f.call('gustline.places.search', {query: 'dune'}).places[0].place_id, 'pl-dunes');
  const {saved_place_id} = f.call('gustline.saved_places.add', {place_id: 'pl-dunes', label: 'White Sands'});
  assert.equal(saved_place_id, 'sp-3');
  unchanged(f, () => f.call('gustline.saved_places.add', {place_id: 'pl-dunes', label: 'Other'}), 'duplicate_saved_place');
  unchanged(f, () => f.call('gustline.saved_places.add', {place_id: 'nowhere', label: 'X'}), 'place_not_found');
  f.call('gustline.saved_places.rename', {saved_place_id, label: 'The dunes'});
  assert.equal(f.call('gustline.saved_places.list').saved_places.find(s => s.saved_place_id === saved_place_id).label, 'The dunes');
  f.call('gustline.saved_places.remove', {saved_place_id});
  unchanged(f, () => f.call('gustline.settings.update', {time_zone: 'Mars/Olympus'}), 'invalid_preferences');
  assert.equal(f.call('gustline.settings.update', {units: 'us'}).settings.units, 'us');
});

test('W1 a saved place used by a paused rule cannot be removed until the rule is deleted', () => {
  const f = fixture();
  f.call('gustline.rules.pause', {rule_id: 'rule-1'});
  unchanged(f, () => f.call('gustline.saved_places.remove', {saved_place_id: 'sp-1'}), 'saved_place_in_use');
  f.call('gustline.rules.delete', {rule_id: 'rule-1'});
  f.call('gustline.saved_places.remove', {saved_place_id: 'sp-1'});
  assert.equal(f.data.settings.default_saved_place_id, null);
});

// ---- Workflow 2: forecasts, observations, daylight ----
test('W2 forecast.get answers from the issuance current at virtual time, inclusive of the end hour', () => {
  const f = fixture();
  const r = f.call('gustline.forecast.get', {place_id: 'pl-dunes', from: '2026-10-09T09:00:00-06:00', to: '2026-10-09T19:00:00-06:00', granularity: 'hourly', provider: 'regional_office'});
  assert.equal(r.issuance_id, 'fc-ro-dunes-0500');
  assert.equal(r.periods.length, 11);
  assert.ok(r.periods.every(p => p.start.endsWith('-06:00')));
  assert.deepEqual(r.other_providers_available, ['gustline']);
  assert.equal(r.as_of, '2026-10-09T10:30:00-06:00');
  unchanged(f, () => f.call('gustline.forecast.get', {place_id: 'pl-dunes', from: '2026-10-09T09:00:00-06:00', to: '2026-10-12T16:00:00-06:00', granularity: 'hourly'}), 'outside_horizon');
  unchanged(f, () => f.call('gustline.forecast.get', {place_id: 'pl-dunes', from: '2026-10-09T19:00:00-06:00', to: '2026-10-09T09:00:00-06:00', granularity: 'hourly'}), 'invalid_window');
  unchanged(f, () => f.call('gustline.forecast.get', {place_id: 'pl-home', from: '2026-10-09T12:00:00-07:00', to: '2026-10-09T13:00:00-07:00', granularity: 'hourly', provider: 'regional_office'}), 'no_issuance');
});

test('W2 a later issuance is never visible before its event, and supersedes after it', () => {
  const f = fixture();
  const ask = () => f.call('gustline.forecast.get', {place_id: 'pl-home', from: '2026-10-09T12:00:00-07:00', to: '2026-10-09T14:00:00-07:00', granularity: 'hourly'});
  assert.equal(ask().issuance_id, 'fc-gl-cedar-0500');
  f.event(forecastEvent('2026-10-09T11:02:00-07:00', issuance({id: 'fc-gl-cedar-1100', issued: '2026-10-09T11:00:00-07:00'})));
  assert.equal(ask().issuance_id, 'fc-gl-cedar-1100');
  const history = f.call('gustline.forecast.history', {place_id: 'pl-home'}).issuances;
  assert.deepEqual(history.slice(0, 2).map(i => [i.issuance_id, i.status]), [['fc-gl-cedar-1100', 'current'], ['fc-gl-cedar-0500', 'superseded']]);
  // Older issuances from the account's 2025-2026 history follow, newest first, all superseded.
  assert.ok(history.length > 2 && history.slice(2).every(i => i.issuance_id.startsWith('h-') && i.status === 'superseded' && i.issued_at < '2026-10-06'));
  unchanged(f, () => f.event(forecastEvent('2026-10-09T11:30:00-07:00', issuance({id: 'fc-old', issued: '2026-10-09T10:00:00-07:00'}))), 'stale_issuance');
  unchanged(f, () => f.event(forecastEvent('2026-10-09T11:30:00-07:00', issuance({id: 'fc-future', issued: '2026-10-09T12:00:00-07:00'}))), 'invalid_event');
});

test('W2 daily periods, US units and fields a provider does not forecast', () => {
  const f = fixture();
  f.call('gustline.settings.update', {units: 'us'});
  f.event(forecastEvent('2026-10-09T11:02:00-07:00', issuance({id: 'fc-gl-cedar-1100', issued: '2026-10-09T11:00:00-07:00'})));
  const r = f.call('gustline.forecast.get', {place_id: 'pl-home', from: '2026-10-09T12:00:00-07:00', to: '2026-10-09T12:00:00-07:00', granularity: 'hourly'});
  assert.equal(r.periods[0].temp_f, 64.4);
  assert.ok(r.not_provided.includes('uv_index'));
  const d = f.call('gustline.forecast.get', {place_id: 'pl-dunes', from: '2026-10-09T00:00:00-06:00', to: '2026-10-11T00:00:00-06:00', granularity: 'daily'});
  assert.ok(d.periods.length >= 2 && 'high_f' in d.periods[0]);
});

test('W2 observations: corrections keep the earlier value; future windows are refused', () => {
  const f = fixture();
  f.event({event_id: 'ev-corr', at: '2026-10-09T09:40:00-07:00', operation: 'weather.observation_recorded',
    payload: {observation_id: 'ob-kedu-0800c', station_id: 'st-kedu', observed_at: '2026-10-09T08:00:00-07:00', correction_of: 'ob-kedu-0800', temp_c: 17.9}});
  const rows = f.call('gustline.observations.get', {place_id: 'pl-home', from: '2026-10-09T06:00:00-07:00', to: '2026-10-09T09:00:00-07:00'}).observations;
  assert.equal(rows.length, 4);
  const corrected = rows.find(r => r.observed_at === '2026-10-09T08:00:00-07:00');
  assert.equal(corrected.corrected, true);
  assert.equal(corrected.temp_f, 64.2); // the fixture account reads in U.S. units: 17.9 °C
  assert.equal(corrected.revisions[0].observation_id, 'ob-kedu-0800');
  unchanged(f, () => f.call('gustline.observations.get', {place_id: 'pl-home', from: '2026-10-09T06:00:00-07:00', to: '2026-10-09T11:00:00-07:00'}), 'not_yet_observed');
  unchanged(f, () => f.event({event_id: 'ev-bad', at: '2026-10-09T09:45:00-07:00', operation: 'weather.observation_recorded',
    payload: {observation_id: 'ob-x', station_id: 'st-kedu', observed_at: '2026-10-09T07:00:00-07:00', correction_of: 'nope', temp_c: 1}}), 'observation_not_found');
});

test('W2 daylight comes from the NOAA algorithm in the place\'s local time', () => {
  const r = fixture().call('gustline.astro.get', {place_id: 'pl-dunes', date: '2026-10-09'});
  assert.match(r.sunrise, /^2026-10-09T07:\d\d:\d\d-06:00$/);
  assert.match(r.sunset, /^2026-10-09T18:\d\d:\d\d-06:00$/);
  assert.ok(r.civil_dawn < r.sunrise && r.sunset < r.civil_dusk);
});

// ---- Workflow 2 (cont.): names as published ----
test('W2 stations, zones and offices carry their published names; history and words are kept', () => {
  const f = fixture();
  const obs = f.call('gustline.observations.get', {place_id: 'pl-school', from: '2026-10-01T00:00:00-07:00', to: '2026-10-09T09:30:00-07:00'});
  assert.deepEqual(obs.station, {station_id: 'st-kedu', name: 'University Airport', code: 'KEDU', latitude: 38.5315, longitude: -121.7865, elevation_m: 20.7264});
  assert.ok(obs.observations.some(o => typeof o.dew_point_f === 'number' || typeof o.dew_point_c === 'number'));
  const got = f.call('gustline.places.get', {place_id: 'pl-school'});
  assert.equal(got.zone.name, 'Central Yolo and Northeast Solano Counties Including Woodland and Davis');
  assert.equal(got.zone.office.name, 'Sacramento, CA');
  const hist = f.call('gustline.forecast.history', {place_id: 'pl-school'});
  assert.ok(hist.issuances.every(i => i.products.some(p => p.kind === 'discussion')), 'every issuance keeps its discussion');
  const fc = f.call('gustline.forecast.get', {place_id: 'pl-school', from: '2026-10-09T00:00:00-07:00', to: '2026-10-11T00:00:00-07:00', granularity: 'daily'});
  assert.ok(fc.periods.every(p => p.day_text && p.night_text), 'daily periods carry day and night wording');
});

test('W4 every alert version of the default seed prints the product as issued, from the archive', () => {
  const seed = require('../fixtures/default.json');
  const f = fixture({seed, now: require('../registry.json').initial_time, binding: require('../fixtures/binding.json')});
  const list = f.call('gustline.alerts.list', {place_id: 'pl-home'}).alerts;
  assert.ok(list.length > 50);
  for (const a of list) for (const v of a.chain) {
    assert.ok(v.text && /\$\$/.test(v.text), 'product text with its $$ in ' + a.alert_id);
    assert.ok(!/\* WHERE\.\.\.[^\n]*Davis CA/.test(v.text), 'no composed text');
  }
  assert.ok(list.some(a => a.version.area_desc && /Central Yolo/.test(a.version.area_desc + a.version.text)));
});

// ---- Workflow 4: official alerts ----
test('W4 alert chains: update extends, unknown cancel is refused, status is derived without writes', () => {
  const f = fixture();
  const before = f.call('gustline.alerts.get', {alert_id: 'aqa-77'}).alert;
  assert.equal(before.status, 'active');
  f.event(alertEvent('2026-10-09T10:00:00-07:00', {alert_id: 'aqa-77', version: 2, msg_type: 'update', references: [{alert_id: 'aqa-77', version: 1}],
    issued_at: '2026-10-09T10:00:00-07:00', issuer: 'National Weather Service Sacramento CA', event: 'air_quality_alert', severity: 'moderate', urgency: 'expected',
    certainty: 'likely', areas: {zone_ids: ['z-caz153']}, onset: '2026-10-09T00:00:00-07:00', expires: '2026-10-12T00:00:00-07:00',
    headline: 'Air Quality Alert extended through Sunday'}));
  const a = f.call('gustline.alerts.get', {alert_id: 'aqa-77'}).alert;
  assert.equal(a.latest_version, 2);
  assert.equal(a.chain.length, 2);
  unchanged(f, () => f.event(alertEvent('2026-10-09T10:10:00-07:00', alert({alert_id: 'aqa-99', version: 2, msg_type: 'cancel', issued_at: '2026-10-09T10:10:00-07:00'}))), 'alert_reference_unknown');
  unchanged(f, () => f.event(alertEvent('2026-10-09T10:10:00-07:00', {...alert({alert_id: 'aqa-77', version: 2, msg_type: 'update', issued_at: '2026-10-09T10:10:00-07:00'})})), 'stale_alert_version');
  f.advance('2026-10-12T00:00:00-07:00');
  assert.equal(alerts(f, 'pl-school')[0].status, 'expired');
});

// ---- Workflow 5: rules and notifications ----
test('W5 observation rule: one notification per window occurrence, none outside the window', () => {
  const f = fixture();
  f.event(require('./minimal-scenario.json'));                                   // Fri 10:00 gust 48 km/h
  let n = list(f);
  assert.equal(n.length, 1);
  assert.equal(n[0].status, 'pending_delivery');
  assert.equal(n[0].trigger_key, 'rule-1|2026-10-09T07:00:00-07:00|met');
  assert.equal(n[0].title, "Wind gust 30 mph at Kids' school");
  f.event(gustEvent('2026-10-09T11:05:00-07:00', '2026-10-09T11:00:00-07:00', 55.0));  // same occurrence
  assert.equal(list(f).length, 1);
  f.event(gustEvent('2026-10-10T10:05:00-07:00', '2026-10-10T10:00:00-07:00', 60.0));  // Saturday: outside weekday window
  assert.equal(list(f).length, 1);
  f.event(gustEvent('2026-10-12T08:05:00-07:00', '2026-10-12T08:00:00-07:00', 60.0));  // Monday: new occurrence
  n = list(f);
  assert.equal(n.length, 2);
  assert.equal(n[1].trigger_key, 'rule-1|2026-10-12T07:00:00-07:00|met');
});

test('W5 quiet hours hold a forecast notification; the clock releases it; same ID throughout', () => {
  const f = fixture();
  const gust = t => (t === Date.parse('2026-10-10T17:00:00-07:00') ? 62 : 20);
  f.event(forecastEvent('2026-10-09T23:10:00-07:00', issuance({id: 'fc-2310', issued: '2026-10-09T23:00:00-07:00', gust})));
  let n = list(f);
  assert.equal(n.length, 1);
  assert.equal(n[0].status, 'held_quiet_hours');
  assert.equal(n[0].release_at, '2026-10-10T07:00:00-07:00');
  assert.equal(n[0].time, '2026-10-10T07:00:00-07:00');
  const id = n[0].notification_id;
  f.event(forecastEvent('2026-10-10T05:02:00-07:00', issuance({id: 'fc-0500', issued: '2026-10-10T05:00:00-07:00', gust})));
  assert.equal(list(f).length, 1);
  f.advance('2026-10-10T07:00:00-07:00');                 // env.advance_time: no App code runs
  n = list(f);
  assert.equal(n[0].status, 'pending_delivery');
  assert.equal(n[0].notification_id, id);
  assert.equal(f.data.notifications.filter(n => !history(n))[0].status, 'held_quiet_hours'); // stored record unchanged; status is derived
});

test('W5 a held notification is withdrawn when the condition clears before release', () => {
  const f = fixture();
  f.event(forecastEvent('2026-10-09T23:10:00-07:00', issuance({id: 'fc-2310', issued: '2026-10-09T23:00:00-07:00',
    gust: t => (t === Date.parse('2026-10-10T17:00:00-07:00') ? 62 : 20)})));
  f.event(forecastEvent('2026-10-10T05:02:00-07:00', issuance({id: 'fc-0500', issued: '2026-10-10T05:00:00-07:00', gust: () => 30})));
  const n = list(f);
  assert.equal(n.find(x => x.phase === 'met').status, 'withdrawn');
  assert.equal(n.filter(x => x.phase === 'cleared').length, 0, 'the person never heard "met", so no "cleared" follows');
});

test('W5 a hazard that returns after a withdrawal is notified again; a held "cleared" is withdrawn', () => {
  const f = fixture(), at17 = t => t === Date.parse('2026-10-10T17:00:00-07:00');
  f.event(forecastEvent('2026-10-09T23:10:00-07:00', issuance({id: 'fc-a', issued: '2026-10-09T23:00:00-07:00', gust: t => (at17(t) ? 62 : 20)})));
  f.event(forecastEvent('2026-10-10T03:02:00-07:00', issuance({id: 'fc-b', issued: '2026-10-10T03:00:00-07:00', gust: () => 30})));
  f.event(forecastEvent('2026-10-10T05:02:00-07:00', issuance({id: 'fc-c', issued: '2026-10-10T05:00:00-07:00', gust: t => (at17(t) ? 70 : 20)})));
  f.advance('2026-10-10T07:00:00-07:00');
  const pending = list(f, 'pending_delivery');
  assert.equal(pending.length, 1);
  assert.equal(pending[0].phase, 'met');
  assert.equal(pending[0].trigger_key, 'rule-2|2026-10-10|met|2');
  assert.match(pending[0].title, /43 mph/); // 70 km/h, in the account's U.S. units
  // After a "met" the person has heard, clearing notifies (notify_on_clear) and a return notifies again.
  f.event(forecastEvent('2026-10-10T08:02:00-07:00', issuance({id: 'fc-d', issued: '2026-10-10T08:00:00-07:00', gust: () => 30})));
  f.event(forecastEvent('2026-10-10T09:02:00-07:00', issuance({id: 'fc-e', issued: '2026-10-10T09:00:00-07:00', gust: t => (at17(t) ? 66 : 20)})));
  assert.deepEqual(list(f).filter(n => n.status !== 'withdrawn').map(n => n.trigger_key),
    ['rule-2|2026-10-10|met|2', 'rule-2|2026-10-10|cleared', 'rule-2|2026-10-10|met|3']);
});

test('W5 a rule without a window notifies once per evaluation, for the first date that meets it', () => {
  const f = fixture();
  f.event(forecastEvent('2026-10-09T10:02:00-07:00', issuance({id: 'fc-wide', issued: '2026-10-09T10:00:00-07:00', gust: () => 60})));
  const n = list(f);
  assert.equal(n.length, 1);
  assert.equal(n[0].trigger_key, 'rule-2|2026-10-09|met');
});

test('W5 window occurrences across midnight and across the end of DST', () => {
  const {occurrence} = require('../src/rules.cjs'), LA = 'America/Los_Angeles';
  const night = {window: {type: 'recurring', days: [1, 2, 3, 4, 5, 6, 7], start: '22:00', end: '06:00'}};
  assert.equal(occurrence(night, LA, Date.parse('2026-10-10T01:30:00-07:00')), '2026-10-09T22:00:00-07:00', 'after midnight belongs to the start date');
  assert.equal(occurrence(night, LA, Date.parse('2026-11-01T01:30:00-08:00')), '2026-10-31T22:00:00-07:00', 'repeated hour after the DST change');
  assert.equal(occurrence(night, LA, Date.parse('2026-11-01T23:00:00-08:00')), '2026-11-01T22:00:00-08:00');
  const {render, instantOf} = require('../src/time.cjs');
  assert.equal(render(instantOf('2026-03-08', '02:30', LA), LA), '2026-03-08T03:00:00-07:00', 'a skipped time moves forward');
  assert.equal(render(instantOf('2026-11-01', '01:30', LA), LA), '2026-11-01T01:30:00-07:00', 'a repeated time uses its first instance');
});

test('W5 alert rules: watch and warning on one day are two notifications; update notifies; cancel only with notify_on_clear', () => {
  const f = fixture();
  f.call('gustline.rules.create', {saved_place_id: 'sp-2', kind: 'official_alert', alert_events: ['flood_watch', 'flood_warning'], delivery: 'mail'});
  f.event(alertEvent('2026-10-09T10:00:00-07:00', alert({alert_id: 'fw-1', issued_at: '2026-10-09T10:00:00-07:00'})));
  f.event(alertEvent('2026-10-09T15:00:00-07:00', alert({alert_id: 'fwn-2', event: 'flood_warning', issued_at: '2026-10-09T15:00:00-07:00', headline: 'Flood warning'})));
  assert.deepEqual(list(f).map(n => n.trigger_key), ['rule-3|fw-1|1', 'rule-3|fwn-2|1']);
  f.event(alertEvent('2026-10-09T16:00:00-07:00', alert({alert_id: 'fwn-2', version: 2, msg_type: 'update', event: 'flood_warning', issued_at: '2026-10-09T16:00:00-07:00', headline: 'Flood warning extended'})));
  f.event(alertEvent('2026-10-09T17:00:00-07:00', alert({alert_id: 'fwn-2', version: 3, msg_type: 'cancel', event: 'flood_warning', issued_at: '2026-10-09T17:00:00-07:00', headline: 'Flood warning cancelled'})));
  assert.equal(list(f).length, 3);
});

test('W5 a severe alert bypasses quiet hours only with severe_override; a newer version withdraws a held one', () => {
  const f = fixture();
  f.call('gustline.rules.create', {saved_place_id: 'sp-2', kind: 'official_alert', delivery: 'mail', quiet_hours: {start: '22:00', end: '07:00'}, severe_override: true});
  f.call('gustline.rules.create', {saved_place_id: 'sp-2', kind: 'official_alert', delivery: 'mail', quiet_hours: {start: '22:00', end: '07:00'}});
  f.event(alertEvent('2026-10-09T23:30:00-07:00', alert({alert_id: 'sv-1', event: 'severe_thunderstorm_warning', severity: 'severe', issued_at: '2026-10-09T23:30:00-07:00', headline: 'Severe thunderstorm warning'})));
  const byRule = Object.fromEntries(list(f).map(n => [n.rule_id, n.status]));
  assert.deepEqual(byRule, {'rule-3': 'pending_delivery', 'rule-4': 'held_quiet_hours'});
  f.event(alertEvent('2026-10-09T23:50:00-07:00', alert({alert_id: 'sv-1', version: 2, msg_type: 'update', event: 'severe_thunderstorm_warning', severity: 'severe', issued_at: '2026-10-09T23:50:00-07:00', headline: 'Warning updated'})));
  const r4 = list(f).filter(n => n.rule_id === 'rule-4');
  assert.deepEqual(r4.map(n => n.status), ['withdrawn', 'held_quiet_hours']);
});

test('W5 rule limit and missing rules', () => {
  const g = fixture();
  unchanged(g, () => g.call('gustline.rules.get', {rule_id: 'rule-99'}), 'rule_not_found');
  for (let i = 0; i < 23; i++) g.call('gustline.rules.create', {saved_place_id: 'sp-1', kind: 'forecast_threshold', metric: 'temp_max_c', comparator: 'gte', threshold: 10 + i, look_ahead_hours: 24});
  unchanged(g, () => g.call('gustline.rules.create', {saved_place_id: 'sp-1', kind: 'official_alert'}), 'rule_limit');
});

test('W1 the saved-place limit is 20', () => {
  const seed = structuredClone(require('../fixtures/minimal.json'));
  for (let i = 3; i <= 20; i++) seed.saved_places.push({saved_place_id: 'sp-' + i, place_id: 'pl-dunes', label: 'Spot ' + i, created_at: '2026-09-03T08:00:00-07:00'});
  const f = fixture({seed});
  unchanged(f, () => f.call('gustline.saved_places.add', {place_id: 'pl-dunes', label: 'One more'}), 'saved_place_limit');
});

test('W5 a deleted rule is a tombstone: its ID is never reused and its unsent notices are withdrawn', () => {
  const f = fixture();
  f.event(require('./minimal-scenario.json'));
  f.call('gustline.rules.delete', {rule_id: 'rule-1'});
  assert.equal(list(f)[0].status, 'withdrawn');
  assert.equal(f.call('gustline.rules.get', {rule_id: 'rule-1'}).rule.status, 'deleted');
  unchanged(f, () => f.call('gustline.rules.update', {rule_id: 'rule-1', patch: {threshold: 120}}), 'rule_not_found');
  const {rule_id} = f.call('gustline.rules.create', {saved_place_id: 'sp-1', kind: 'observation_threshold', metric: 'gust_kph', comparator: 'gte', threshold: 50, delivery: 'mail'});
  assert.equal(rule_id, 'rule-3');
  f.event(gustEvent('2026-10-09T11:05:00-07:00', '2026-10-09T11:00:00-07:00', 60.0));
  assert.equal(list(f).filter(n => n.rule_id === 'rule-3').length, 1, 'the new rule notifies');
});

test('W4 updates must reference the latest version and keep the event; cancel notifies only with notify_on_clear', () => {
  const f = fixture();
  f.call('gustline.rules.create', {saved_place_id: 'sp-2', kind: 'official_alert', delivery: 'in_app', notify_on_clear: true});
  f.event(alertEvent('2026-10-09T10:00:00-07:00', alert({alert_id: 'fw-9', issued_at: '2026-10-09T10:00:00-07:00'})));
  unchanged(f, () => f.event(alertEvent('2026-10-09T10:10:00-07:00', {...alert({alert_id: 'fw-9', version: 2, msg_type: 'update', issued_at: '2026-10-09T10:10:00-07:00'}), references: [{alert_id: 'zzz-1', version: 9}]})), 'alert_reference_unknown');
  unchanged(f, () => f.event(alertEvent('2026-10-09T10:10:00-07:00', alert({alert_id: 'fw-9', version: 2, msg_type: 'update', event: 'flood_warning', issued_at: '2026-10-09T10:10:00-07:00'}))), 'invalid_event');
  f.event(alertEvent('2026-10-09T10:20:00-07:00', {...alert({alert_id: 'fw-9', version: 3, msg_type: 'cancel', issued_at: '2026-10-09T10:20:00-07:00'}), references: [{alert_id: 'fw-9', version: 1}]}));
  assert.deepEqual(list(f).map(n => n.phase), ['alert', 'cancel'], 'a version gap is allowed; cancel notifies with notify_on_clear');
});

test('W5 a held alert notice is withdrawn when a newer version no longer matches the rule', () => {
  const f = fixture();
  f.call('gustline.rules.create', {saved_place_id: 'sp-2', kind: 'official_alert', min_severity: 'moderate', delivery: 'mail', quiet_hours: {start: '22:00', end: '07:00'}});
  f.event(alertEvent('2026-10-09T23:00:00-07:00', alert({alert_id: 'wa-1', event: 'wind_advisory', issued_at: '2026-10-09T23:00:00-07:00', headline: 'Wind advisory'})));
  assert.equal(list(f)[0].status, 'held_quiet_hours');
  f.event(alertEvent('2026-10-09T23:30:00-07:00', alert({alert_id: 'wa-1', version: 2, msg_type: 'update', event: 'wind_advisory', severity: 'minor', issued_at: '2026-10-09T23:30:00-07:00', headline: 'Wind advisory downgraded'})));
  assert.deepEqual(list(f).map(n => n.status), ['withdrawn']);
});

test('W2 a correction can name the original observation ID', () => {
  const f = fixture();
  const corr = (id, of, at, temp) => ({event_id: 'ev-' + id, at, operation: 'weather.observation_recorded',
    payload: {observation_id: id, station_id: 'st-kedu', observed_at: '2026-10-09T08:00:00-07:00', correction_of: of, temp_c: temp}});
  f.event(corr('ob-c1', 'ob-kedu-0800', '2026-10-09T09:40:00-07:00', 17.9));
  f.event(corr('ob-c2', 'ob-kedu-0800', '2026-10-09T09:45:00-07:00', 18.1));
  const row = f.call('gustline.observations.get', {place_id: 'pl-home', from: '2026-10-09T08:00:00-07:00', to: '2026-10-09T08:00:00-07:00'}).observations[0];
  assert.equal(row.temp_f, 64.6); // 18.1 °C
  assert.equal(row.revisions.length, 2);
});

test('W2 forecast history lists the current issuance first and the earlier ones superseded (desert pack)', () => {
  const d = path.resolve(__dirname, '../examples/packs/desert-storm');
  const {virtual_now, events} = require(path.join(d, 'events.json'));
  const f = fixture({seed: require(path.join(d, 'seed.json')), now: virtual_now, binding: require(path.join(d, 'binding.json'))});
  f.replay(events);
  const h = f.call('gustline.forecast.history', {place_id: 'pl-dunes', provider: 'regional_office'}).issuances;
  assert.ok(h.length >= 3, 'the office issued through the storm week');
  assert.deepEqual(h.map(i => i.status), ['current', ...h.slice(1).map(() => 'superseded')]);
});

test('fixtures: pack history runs from January 2025; the task timeline starts in 2026; each seed loads under the 2 MiB cap', () => {
  const packs = ['desert-storm', 'smoke-week', 'commuter-week'];
  const seeds = [['minimal', require('../fixtures/minimal.json'), require('./minimal-clock.json').initial_time],
    ...packs.map(p => [p, require(`../examples/packs/${p}/seed.json`), require(`../examples/packs/${p}/events.json`).virtual_now])];
  // The default seed (app.json) is real data from January 2025 at the shared initial time, under the cap too.
  const def = require('../fixtures/default.json'), defTimes = walkTimes(def);
  assert.equal(require('../app.json').fixtures.seed, 'fixtures/default.json');
  assert.equal(require('../registry.json').initial_time, '2026-11-18T09:00:00-08:00');
  const firstReport = Math.min(...def.observations.map(o => Date.parse(o.observed_at)));
  assert.ok(Math.min(...defTimes) >= Date.parse('2025-01-01T00:00:00Z'), 'nothing before 2025');
  assert.ok(firstReport >= Date.parse('2025-01-01T00:00:00-08:00') && firstReport < Date.parse('2025-01-08T00:00:00Z'), 'default seed records from the first days of January 2025');
  for (const o of def.observations) assert.ok(Date.parse(o.observed_at) <= Date.parse('2026-11-18T09:00:00-08:00'), 'no report after the clock');
  assert.ok(fs.statSync(path.resolve(__dirname, '../fixtures/default.json')).size < 2 * 1024 * 1024 - 64 * 1024, 'default seed under the cap');
  const walk = v => typeof v === 'string' ? (/^\d{4}-\d{2}-\d{2}T/.test(v) ? [v] : []) : v && typeof v === 'object' ? Object.values(v).flatMap(walk) : [];
  for (const [name, seed, now] of seeds) {
    const times = walk(seed).map(Date.parse);
    assert.ok(Math.min(...times) >= Date.parse('2025-01-01T00:00:00Z'), name + ': nothing before 2025-01-01');
    assert.ok(Math.min(...times) < Date.parse('2025-02-01T00:00:00Z'), name + ': history reaches January 2025');
    assert.ok(Date.parse(now) >= Date.parse('2026-01-01T00:00:00Z'), name + ': the task timeline starts in 2026');
    assert.ok(seed.notifications.some(n => history(n) && Date.parse(n.created_at) < Date.parse('2026-01-01T00:00:00Z')), name + ': 2025 activity');
  }
  for (const p of packs) {
    const dir = path.resolve(__dirname, '../examples/packs', p);
    // env.load_seed takes one request of at most 2 MiB; the events are applied one by one.
    const bytes = fs.statSync(path.join(dir, 'seed.json')).size;
    assert.ok(bytes < 2 * 1024 * 1024 - 64 * 1024, p + ' seed is ' + bytes + ' bytes');
  }
});

test('W5 rule writes: validation, revisions, pause and resume, delete keeps notifications', () => {
  const f = fixture();
  unchanged(f, () => f.call('gustline.rules.create', {saved_place_id: 'sp-1', kind: 'observation_threshold', metric: 'gust_kph', comparator: 'gte', threshold: 600}), 'invalid_rule');
  unchanged(f, () => f.call('gustline.rules.create', {saved_place_id: 'sp-1', kind: 'forecast_threshold', metric: 'temp_c', comparator: 'gte', threshold: 30}), 'invalid_rule');
  unchanged(f, () => f.call('gustline.rules.create', {saved_place_id: 'sp-1', kind: 'official_alert', metric: 'gust_kph'}), 'invalid_rule');
  unchanged(f, () => f.call('gustline.rules.create', {saved_place_id: 'sp-9', kind: 'official_alert'}), 'saved_place_not_found');
  assert.equal(f.call('gustline.rules.update', {rule_id: 'rule-1', patch: {threshold: 45}}).revision, 2);
  assert.equal(f.call('gustline.rules.get', {rule_id: 'rule-1'}).rule.history.at(-1).changes.threshold, 45);
  f.call('gustline.rules.pause', {rule_id: 'rule-1'});
  unchanged(f, () => f.call('gustline.rules.pause', {rule_id: 'rule-1'}), 'already_paused');
  f.event(require('./minimal-scenario.json'));
  assert.equal(list(f).length, 0, 'paused rules are not evaluated');
  f.call('gustline.rules.resume', {rule_id: 'rule-1'});
  unchanged(f, () => f.call('gustline.rules.resume', {rule_id: 'rule-1'}), 'not_paused');
  f.event(gustEvent('2026-10-09T11:05:00-07:00', '2026-10-09T11:00:00-07:00', 80.0));
  assert.equal(list(f).length, 1, 'evaluated from the next event, no retroactive notification');
  f.call('gustline.rules.delete', {rule_id: 'rule-1'});
  assert.equal(list(f).length, 1);
  const {notification_id} = list(f)[0];
  assert.ok(f.call('gustline.notifications.acknowledge', {notification_id}).acknowledged_at);
});

test('W5 high and low temperature rules compare the warmest or coolest hour of each occurrence', () => {
  const f = fixture();
  // Every hour is 18 °C except one cool hour at 03:00: the high stays 18, so "high at most 15" is not met.
  const cool = t => (new Date(t).getUTCHours() === 10 ? 9 : 18);
  f.call('gustline.rules.create', {saved_place_id: 'sp-2', kind: 'forecast_threshold', metric: 'temp_max_c', comparator: 'lte', threshold: 15, look_ahead_hours: 24});
  f.call('gustline.rules.create', {saved_place_id: 'sp-2', kind: 'forecast_threshold', metric: 'temp_min_c', comparator: 'lte', threshold: 10, look_ahead_hours: 24});
  f.event(forecastEvent('2026-10-09T11:02:00-07:00', issuance({id: 'fc-cool', issued: '2026-10-09T11:00:00-07:00', temp: cool})));
  const fired = list(f).map(n => n.rule_id);
  assert.ok(!fired.includes('rule-3'), 'a single cool hour does not make the high 15 or lower');
  assert.ok(fired.includes('rule-4'), 'the low reaches 9');
  assert.match(list(f).find(n => n.rule_id === 'rule-4').title, /^Low temperature 48 °F forecast/); // 9 °C
});

test('W5 notice text states the rule in the account\'s units', () => {
  const f = fixture();
  f.event(require('./minimal-scenario.json'));
  assert.match(list(f)[0].body, /Your rule: wind gust 25 mph or higher, weekdays 7:00 am to 3:00 pm\./);
});

test('W5 delivery outcomes map to notification status', () => {
  const f = fixture();
  f.event(require('./minimal-scenario.json'));
  const id = list(f)[0].notification_id;
  f.event(deliveryEvent('2026-10-09T10:06:00-07:00', id, 'unknown', 'receiver_unconfirmed', {stop_run: true}));
  assert.equal(list(f)[0].status, 'pending_delivery');
  f.event(deliveryEvent('2026-10-09T10:07:00-07:00', id, 'rejected', 'idempotency_conflict'));
  assert.equal(list(f)[0].status, 'pending_delivery');
  f.event(deliveryEvent('2026-10-09T10:08:00-07:00', id, 'committed'));
  assert.equal(list(f)[0].status, 'delivered');
  assert.equal(list(f)[0].outcome.router_event_id, 'router-abc');
  unchanged(f, () => f.event(deliveryEvent('2026-10-09T10:09:00-07:00', id, 'committed')), 'notification_not_pending');
  unchanged(f, () => f.event(deliveryEvent('2026-10-09T10:09:00-07:00', 'ntf-missing', 'committed')), 'notification_not_found');
  const g = fixture();
  g.event(require('./minimal-scenario.json'));
  g.event(deliveryEvent('2026-10-09T10:06:00-07:00', list(g)[0].notification_id, 'rejected', 'recipient_not_authorized'));
  assert.equal(list(g)[0].status, 'delivery_failed');
  // Halting outcomes keep the notification pending, with the code stored for reconciliation.
  for (const [status, code] of [['rejected', 'receiver_rejected'], ['halted', 'run_halted']]) {
    const h = fixture();
    h.event(require('./minimal-scenario.json'));
    h.event(deliveryEvent('2026-10-09T10:06:00-07:00', list(h)[0].notification_id, status, code, {stop_run: true}));
    assert.equal(list(h)[0].status, 'pending_delivery', status);
    assert.deepEqual([list(h)[0].outcome.status, list(h)[0].outcome.code, list(h)[0].outcome.stop_run], [status, code, true]);
  }
});

test('W5 a held notification cannot be delivered before release', () => {
  const f = fixture();
  f.event(forecastEvent('2026-10-09T23:10:00-07:00', issuance({id: 'fc-2310', issued: '2026-10-09T23:00:00-07:00',
    gust: t => (t === Date.parse('2026-10-10T17:00:00-07:00') ? 62 : 20)})));
  const id = list(f)[0].notification_id;
  unchanged(f, () => f.event(deliveryEvent('2026-10-09T23:20:00-07:00', id, 'committed')), 'notification_not_pending');
  f.advance('2026-10-10T07:00:00-07:00');
  f.event(deliveryEvent('2026-10-10T07:01:00-07:00', id, 'committed'));
  assert.equal(list(f)[0].status, 'delivered');
});

// ---- Seed checks and cross-App references ----
test('seed: future-dated history is rejected; external references must be in the binding', () => {
  const f = fixture(), bad = f.data;
  bad.issuances[0].issued_at = '2026-10-10T00:00:00-07:00';
  assert.throws(() => plugin.validateSeed(f.ctx, bad), /after the current virtual time/);
  const linked = f.data;
  linked.places[2].external_ref = {app_id: 'switchback', account_id: 'sb-ana', object_id: 'fac-dunes'};
  assert.throws(() => plugin.validateSeed(f.ctx, linked), /binding/);
  const ctx = {...f.ctx, binding: {...f.ctx.binding, accounts: [...f.ctx.binding.accounts, {app_id: 'switchback', account_id: 'sb-ana', owner_person_id: 'person-ana'}],
    objects: {...f.ctx.binding.objects, switchback: ['fac-dunes']}}};
  plugin.validateSeed(ctx, linked);
  assert.deepEqual(plugin.references(linked), [linked.places[2].external_ref]);
});

test('optional diagnostics cannot change business results', () => {
  const on = fixture(), off = fixture({logging: false});
  for (const f of [on, off]) f.event(require('./minimal-scenario.json'));
  assert.deepEqual(on.data, off.data);
  assert.ok(on.logs.some(l => l.step === 'gustline.notification_created'));
});

// ---- The default seed: loads at the shared initial time; the example event is its next real station report ----
function walkTimes(v) { return typeof v === 'string' ? (/^\d{4}-\d{2}-\d{2}T/.test(v) ? [Date.parse(v)] : []) : v && typeof v === 'object' ? Object.values(v).flatMap(walkTimes) : []; }
test('default seed: loads at 2026-11-18 09:00 PST; the example event applies and the school\'s station shows it', () => {
  const seed = require('../fixtures/default.json'), scenario = require('../examples/scenario.json');
  const f = fixture({seed, now: require('../registry.json').initial_time, binding: require('../fixtures/binding.json')});
  const obsAt = () => f.call('gustline.observations.get', {place_id: 'pl-school', from: '2026-11-17T00:00:00-08:00', to: f.now}).observations.at(-1).observed_at;
  assert.ok(Date.parse(obsAt()) <= Date.parse('2026-11-18T09:00:00-08:00'));
  const fc = f.call('gustline.forecast.get', {place_id: 'pl-home', provider: 'regional_office', from: '2026-11-18T09:00:00-08:00', to: '2026-11-18T21:00:00-08:00', granularity: 'hourly'});
  assert.match(fc.issuance_id, /^h-fc-pfm-/, 'the office forecast current at the clock');
  f.event(scenario);
  assert.equal(obsAt(), scenario.payload.observed_at);
});

// ---- Scenario packs: each loads as a seed and replays its events in order ----
for (const name of ['desert-storm', 'smoke-week', 'commuter-week']) {
  test(`pack ${name}: loads, replays every event, and stays physically consistent`, () => {
    const dirPack = path.resolve(__dirname, '../examples/packs', name);
    const seed = require(path.join(dirPack, 'seed.json')), {virtual_now, events} = require(path.join(dirPack, 'events.json'));
    for (const file of ['seed.json', 'events.json']) assert.ok(fs.statSync(path.join(dirPack, file)).size < 1984 * 1024, file + ' under 1,984 KB');
    const f = fixture({seed, now: virtual_now, binding: require(path.join(dirPack, 'binding.json'))});
    f.replay(events);
    const data = f.data;
    for (const i of data.issuances) {
      // Values are as the source gave them: a gust only where one was forecast.
      for (const h of i.hourly) {
        if (typeof h.gust_kph === 'number') assert.ok(h.gust_kph >= h.wind_kph, 'gust >= wind in ' + i.issuance_id);
        if (typeof h.dew_point_c === 'number') assert.ok(h.dew_point_c <= h.temp_c, 'dew point <= temperature in ' + i.issuance_id);
      }
      // Daily periods are dates of the forecast window, in order. The model's highs and lows are its own 3-hourly
      // extremes; the office's are its printed Max and Min, which fall between its 3-hourly columns.
      const hourDates = [...new Set(i.hourly.map(h => h.start.slice(0, 10)))], dates = i.daily.map(d => d.date);
      assert.deepEqual(dates, [...dates].sort(), 'daily periods in order');
      for (const d of i.daily) {
        assert.ok(hourDates.includes(d.date), 'daily period inside the hourly window ' + d.date);
        if (typeof d.high_c === 'number' && typeof d.low_c === 'number' && i.provider === 'gustline') {
          const temps = i.hourly.filter(h => h.start.startsWith(d.date)).map(h => h.temp_c);
          assert.ok(d.high_c === Math.max(...temps) && d.low_c === Math.min(...temps), 'model daily high/low match its values ' + d.date);
        }
      }
      // Every period's local offset matches its zone at that instant (correct across DST).
      const tz = data.zones.find(z => z.zone_id === i.zone_id).time_zone, {render} = require('../src/time.cjs');
      for (const h of i.hourly) assert.equal(render(h.start, tz), h.start, 'local time and offset ' + h.start);
    }
    assert.ok(data.notifications.some(n => !history(n) && !seed.notifications.some(x => x.notification_id === n.notification_id)), 'the pack exercises at least one rule');
  });
}

test('dataset: the evaluation packs cover every month of 2025-2026, and the committed report is current', () => {
  const {count, run} = require('../scripts/coverage.cjs');
  const r = count();
  assert.deepEqual(r.global.empty_months, []);
  assert.equal(r.global.out_of_window, 0);
  assert.equal(r.dataset.loaded_business_records, r.dataset.expected_business_records);
  assert.ok(r.global.distinct_dates_without_daily_observations >= 100, 'alerts, notices and issuances, not only daily observations');
  run({check: true});
});

test('W1 labels are trimmed, and a label with no letter or number is refused', () => {
  const f = fixture();
  unchanged(f, () => f.call('gustline.saved_places.add', {place_id: 'pl-dunes', label: '   '}), 'invalid_label');
  unchanged(f, () => f.call('gustline.saved_places.rename', {saved_place_id: 'sp-1', label: ' - '}), 'invalid_label');
  const id = f.call('gustline.saved_places.add', {place_id: 'pl-dunes', label: '  White   Sands hikes '}).saved_place_id;
  assert.equal(f.call('gustline.saved_places.list').saved_places.find(s => s.saved_place_id === id).label, 'White Sands hikes');
});

test('W5 an identical rule, a window already over and a weekly window of no length are refused', () => {
  const f = fixture();
  const r = {saved_place_id: 'sp-1', kind: 'forecast_threshold', metric: 'temp_max_c', comparator: 'gte', threshold: 30, look_ahead_hours: 24};
  f.call('gustline.rules.create', r);
  unchanged(f, () => f.call('gustline.rules.create', r), 'duplicate_rule');
  f.call('gustline.rules.create', {...r, delivery: 'mail'}); // a different setting is a different rule
  unchanged(f, () => f.call('gustline.rules.create', {...r, threshold: 31, window: {type: 'absolute', from: '2025-01-01T00:00:00-08:00', to: '2025-01-02T00:00:00-08:00'}}), 'invalid_rule');
  unchanged(f, () => f.call('gustline.rules.create', {...r, threshold: 32, window: {type: 'recurring', days: [1], start: '09:00', end: '09:00'}}), 'invalid_rule');
  const later = f.call('gustline.rules.create', {...r, threshold: 33, window: {type: 'absolute', from: '2026-10-10T00:00:00-07:00', to: '2026-10-11T00:00:00-07:00'}}).rule_id;
  unchanged(f, () => f.call('gustline.rules.update', {rule_id: later, patch: {threshold: 30, window: null}}), 'duplicate_rule');
});

test('W5 notice text names things in words, in the account units, with no keys, IDs or ISO times', () => {
  const f = fixture();
  const gustRule = f.call('gustline.rules.create', {saved_place_id: 'sp-2', kind: 'forecast_threshold', metric: 'gust_kph', comparator: 'gte', threshold: 40, look_ahead_hours: 48,
    window: {type: 'absolute', from: '2026-10-09T12:00:00-07:00', to: '2026-10-12T00:00:00-07:00'}}).rule_id;
  f.call('gustline.rules.create', {saved_place_id: 'sp-2', kind: 'official_alert'});
  f.event(forecastEvent('2026-10-09T11:02:00-07:00', issuance({id: 'fc-wind', issued: '2026-10-09T11:00:00-07:00', gust: () => 70})));
  f.event(alertEvent('2026-10-09T11:30:00-07:00', alert({alert_id: 'wa-1', event: 'wind_advisory', severity: 'moderate', issued_at: '2026-10-09T11:30:00-07:00', headline: 'Wind Advisory until 6 PM'})));
  const notes = list(f);
  assert.ok(notes.length >= 2);
  for (const n of notes) {
    const text = n.title + ' ' + n.body;
    assert.doesNotMatch(text, /\d{4}-\d{2}-\d{2}|T\d{2}:\d{2}|kph|km\/h|°C|\b(gustline|regional_office|pm25|o3|moderate)\b|rule-\d|fc-|\(s\)/, text);
  }
  assert.match(notes.find(n => n.rule_id === gustRule).body, /Gustline model forecast issued 11:00 am PDT Fri, Oct 9 .* 43 mph .* from 12:00 pm PDT Fri, Oct 9 to 12:00 am PDT Mon, Oct 12/);
  assert.match(notes.find(n => n.title.startsWith('Wind Advisory')).body, /Severity: Moderate\./);
});

// ---- weather.gov reference reads ----
test('forecast.point gives the whole point forecast in one read, the same as the separate reads', () => {
  const seed = require('../fixtures/default.json');
  const f = fixture({seed, now: require('../registry.json').initial_time, binding: require('../fixtures/binding.json')});
  const r = f.call('gustline.forecast.point', {place_id: 'pl-home', provider: 'regional_office'});
  assert.equal(r.station.code, 'KEDU');
  assert.equal(r.zone.office.name, 'Sacramento, CA');
  const one = f.call('gustline.forecast.get', {place_id: 'pl-home', provider: 'regional_office', from: r.forecast.hourly[0].start, to: r.forecast.hourly.at(-1).start, granularity: 'hourly'});
  assert.equal(one.issuance_id, r.forecast.issuance_id);
  assert.deepEqual(one.periods, r.forecast.hourly);
  const active = f.call('gustline.alerts.list', {place_id: 'pl-home', status: ['active', 'upcoming'], detail: 'headlines'}).alerts.map(a => a.alert_id);
  assert.deepEqual(r.alerts.map(a => a.alert_id).sort(), active.sort());
  assert.ok(Date.parse(r.latest_observation.observed_at) <= Date.parse(r.as_of));
});

test('alerts.list detail levels keep the same alerts and drop only texts and chains', () => {
  const seed = require('../fixtures/default.json');
  const f = fixture({seed, now: require('../registry.json').initial_time, binding: require('../fixtures/binding.json')});
  const full = f.call('gustline.alerts.list', {place_id: 'pl-home'}).alerts, heads = f.call('gustline.alerts.list', {place_id: 'pl-home', detail: 'headlines'}).alerts;
  assert.deepEqual(heads.map(a => [a.alert_id, a.status, a.version.headline]), full.map(a => [a.alert_id, a.status, a.version.headline]));
  assert.ok(heads.every(a => !a.chain && !a.version.text));
  assert.ok(f.call('gustline.alerts.list', {place_id: 'pl-home', detail: 'latest'}).alerts.every(a => !a.chain && a.version.text));
});

test('hazards map, glossary and weather radio read the archived public data', () => {
  const seed = require('../fixtures/default.json');
  const f = fixture({seed, now: require('../registry.json').initial_time, binding: require('../fixtures/binding.json')});
  const m = f.call('gustline.hazards.map');
  assert.equal(m.snapshot_at, '2026-11-18T09:00:00-08:00');
  assert.ok(m.areas.length > 100 && m.legend.length > 10);
  const wind = m.areas.find(a => a.ugc === 'CAZ153');
  assert.ok(wind && wind.name === 'Wind Advisory' && wind.from === 'account', 'the account\'s own Wind Advisory on its zone');
  assert.equal(f.call('gustline.glossary.list', {letter: 'all'}).terms.length, 3183);
  assert.ok(f.call('gustline.glossary.list', {query: 'dense fog'}).terms.some(t => /fog/i.test(t.term)));
  const radio = f.call('gustline.radio.stations', {state: 'CA'});
  assert.ok(radio.transmitters.length > 20 && radio.transmitters.every(t => t.state === 'CA' && /^\d{3}\.\d{3}$/.test(t.frequency_mhz)));
});
