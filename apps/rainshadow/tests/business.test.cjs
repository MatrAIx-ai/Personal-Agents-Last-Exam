'use strict';
// App-only business tests T01-T18 of the proposal, and S01-S07 of the scope added since. They call the real business functions
// through tests/harness.cjs with the package fixture (clock: Friday 2026-11-20 20:00 -07:00)
// and need nothing outside this package. Core behavior (T17, the real env.advance_time of
// T16, reset in T18) needs the public runtime and lives in tests/mcp.integration.cjs; the
// Mail flow lives in tests/mail.integration.cjs. Both run from here only when
// PALE_RUNTIME_ROOT names the runtime directory of a public checkout.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), { spawnSync } = require('node:child_process');
const { fixture, plugin } = require('./harness.cjs'), { beside } = require('./beside.cjs');
const sender = require('../infra/sender.cjs');

// Started first and waited for where they belong.
const LONG = { seeds: beside('seeds'), fixture: beside('fixture'), coverage: beside('coverage') };
const FRI = '2026-11-20', SAT = '2026-11-21', SUN = '2026-11-22';
const at = (date, hhmm, offset = '-07:00') => date + 'T' + hhmm + (hhmm.length === 5 ? ':00' : '') + offset;
// An issuance reference without its reach (first and last hour and date), which T04 checks on its own.
const head = i => i && ({ id: i.id, issued_at: i.issued_at, is_latest: i.is_latest });
const WREN = 'pl-wren-lake', MARROW = 'pl-marrowby', CINDER = 'pl-cinderhorn-pass';
const HIKE = { id: WREN, start: at(SAT, '10:00'), end: at(SAT, '13:00') };
const scenario = () => structuredClone(require('./smoke-scenario.json'));
const seedCopy = () => structuredClone(require('../fixtures/minimal.json'));
// The fixture's history (January 2025 to mid-November 2026) holds 27 earlier watches and 58
// earlier notices. W(n) and N(n) name the n-th watch and notice of the last three days, and
// the ones a test adds after them: W(1) the drive to the cabin, W(2) the Saturday hike,
// W(3) the walk at Marrowby.
const W = n => 'w-' + String(27 + n).padStart(4, '0'), N = n => 'ntc-' + String(58 + n).padStart(4, '0');

// A failing call or event must leave business data exactly as it was.
function rejects(app, fn, code) {
  const before = app.text;
  assert.throws(fn, { code });
  assert.ok(app.text === before, 'a refused ' + code + ' changed business data');
}
const row = (hour, fields = {}) => ({ start: at(SAT, String(hour).padStart(2, '0') + ':00'), temp_c: 10, apparent_temp_c: 9, pop: 5, precip_mm: 0, wind_kph: 10, gust_kph: 18, thunder_prob: 0, sky: 'partly_cloudy', ...fields });
// forecast.issued for Wren Lake from the default source; rows = [[hour, fields], ...] on Saturday.
const issued = (id, when, rows, extra = {}) => ({
  event_id: 'ev-' + id, at: when, operation: 'rainshadow.forecast.issued',
  payload: { issuance_id: id, source_id: 'src-pfo', place_id: WREN, issued_at: when, hourly: rows.map(([h, f]) => row(h, f)), ...extra },
});
const message = (id, type, sent, fields = {}) => ({
  message_id: id, type, sent_at: sent, event: 'Flood Watch', severity: 'moderate', urgency: 'future', certainty: 'possible', onset: at(SAT, '18:00'), ends: at(SUN, '02:00'),
  headline: 'Flood Watch from Saturday evening through late Saturday night', description: 'Heavy rain may cause flooding of creeks and low crossings.', instruction: 'Be ready to move to higher ground.', ...fields,
});
const alertIssued = (id, when, fields = {}, thread = {}) => ({
  event_id: 'ev-' + id, at: when, operation: 'rainshadow.alert.issued',
  payload: { alert_id: id, source_id: 'src-pfo', category: 'flood', zone_ids: ['z-wren'], ...thread, message: message(id + '-m1', 'alert', when, fields) },
});
const alertUpdated = (id, n, when, fields = {}) => ({ event_id: 'ev-' + id + '-m' + n, at: when, operation: 'rainshadow.alert.updated', payload: { alert_id: id, message: message(id + '-m' + n, 'update', when, fields) } });
const alertCancelled = (id, n, when) => ({ event_id: 'ev-' + id + '-m' + n, at: when, operation: 'rainshadow.alert.cancelled', payload: { alert_id: id, message: { message_id: id + '-m' + n, type: 'cancel', sent_at: when, headline: 'Flood Watch cancelled', description: 'The threat has ended.' } } });
// Every notice, newest first, read page by page.
function notices(app) {
  const all = [];
  for (let cursor; ;) {
    const page = app.call('notices.list', { limit: 100, ...(cursor === undefined ? {} : { cursor }) });
    all.push(...page.notices);
    if (page.next_cursor === null) return all;
    cursor = page.next_cursor;
  }
}
const scenarioWire = () => { const app = fixture(); app.event(scenario()); return app.data.notices.at(-1).wire; };
const actions = (app, from = 0) => app.data.activity.slice(from).map(a => a.actor + ':' + a.action + ':' + a.object_id);

test('T01 [W1] search, save, update label and rule, list; duplicate and unknown IDs', () => {
  const app = fixture(), found = app.call('places.search', { query: 'quill' });
  assert.equal(found.total, 3);
  assert.equal(found.places.find(p => p.id === WREN).label, 'Saturday hike');
  assert.equal(found.places.find(p => p.id === 'pl-quillmere').saved, false);
  assert.equal(app.call('places.search', { query: 'quill', limit: 1 }).places.length, 1);

  const saved = app.call('places.save', { id: 'pl-quillmere', label: 'Dad\'s shop', alert_rule: { categories: ['wind', 'flood'], min_severity: 'severe' } });
  assert.equal(saved.id, 'pl-quillmere');
  assert.deepEqual(saved.place.alert_rule, { categories: ['flood', 'wind'], min_severity: 'severe', paused: false });
  assert.equal(saved.place.saved_at, app.now);
  rejects(app, () => app.call('places.save', { id: 'pl-quillmere' }), 'already_saved');
  rejects(app, () => app.call('places.save', { id: 'pl-nowhere' }), 'not_found');
  rejects(app, () => app.call('places.save', { id: 'pl-port-brindle', label: '   ' }), 'invalid_arguments');

  const updated = app.call('places.update', { id: 'pl-quillmere', patch: { label: 'Workshop', alert_rule: { paused: true } } }).place;
  assert.equal(updated.label, 'Workshop');
  assert.deepEqual(updated.alert_rule, { categories: ['flood', 'wind'], min_severity: 'severe', paused: true });
  rejects(app, () => app.call('places.update', { id: 'pl-port-brindle', patch: { label: 'Harbor' } }), 'not_found');
  rejects(app, () => app.call('places.update', { id: 'pl-quillmere', patch: {} }), 'invalid_arguments');

  const plain = app.call('places.save', { id: 'pl-port-brindle' }).place;
  assert.equal(plain.label, 'Port Brindle');
  assert.equal(plain.alert_rule.min_severity, 'moderate');
  assert.equal(plain.alert_rule.categories.length, 8);
  const list = app.call('places.list').places;
  assert.deepEqual(list.map(p => p.id), [MARROW, CINDER, WREN, 'pl-quillmere', 'pl-port-brindle'], 'in the order they were saved');
  assert.deepEqual(list.map(p => p.open_watches), [1, 0, 1, 0, 0]);
  assert.deepEqual(list.slice(0, 3).map(p => p.saved_at.slice(0, 10)), ['2025-01-01', '2025-01-01', '2026-11-10']);
});

test('T02 [W1] remove a place with and without an open watch', () => {
  const app = fixture();
  rejects(app, () => app.call('places.remove', { id: WREN }), 'place_in_use');
  app.call('watches.cancel', { id: W(2) });
  assert.deepEqual(app.call('places.remove', { id: WREN }), { id: WREN, removed: true });
  assert.deepEqual(app.call('places.remove', { id: CINDER }), { id: CINDER, removed: true }, 'an ended watch does not hold a place');
  assert.deepEqual(app.call('places.list').places.map(p => p.id), [MARROW]);
  rejects(app, () => app.call('places.remove', { id: WREN }), 'not_found');
  rejects(app, () => app.call('watches.create', { ...HIKE, conditions: [{ variable: 'pop', value: 40 }] }), 'not_found');
  assert.equal(app.call('watches.get', { id: W(2) }).watch.status, 'cancelled', 'the watch history stays');
});

test('T03 [W1] preferences: units, quiet hours, time zone and default source', () => {
  const app = fixture(), window = { id: WREN, start: at(SAT, '18:00'), end: at(SAT, '19:00') };
  const metric = app.call('forecast.hourly', window), stored = app.data.issuances;
  assert.deepEqual(metric.units, { temperature: 'C', wind: 'km/h', precipitation: 'mm' });
  assert.deepEqual([metric.rows[0].temp, metric.rows[0].gust, metric.rows[0].precip], [9.3, 46, 1.5]);

  const prefs = app.call('preferences.update', { patch: { units: 'us' } });
  assert.equal(prefs.id, 'rainshadow-maya');
  assert.deepEqual(prefs.preferences.unit_names, { temperature: 'F', wind: 'mph', precipitation: 'in' });
  const us = app.call('forecast.hourly', window);
  assert.deepEqual(us.units, { temperature: 'F', wind: 'mph', precipitation: 'in' });
  assert.deepEqual([us.rows[0].temp, us.rows[0].gust, us.rows[0].precip], [48.7, 28.6, 0.06]);
  assert.deepEqual([us.rows[0].pop, us.rows[0].thunder_prob], [70, 30], 'probabilities have no unit');
  assert.deepEqual(app.data.issuances, stored, 'stored values stay metric');
  assert.equal(app.call('forecast.daily', window).rows[0].high, 54.1);
  const observed = app.data.observations.find(o => o.id === 'ob-wren-2').temp_c;
  assert.equal(app.call('conditions.get', { id: WREN }).observation.temp, Math.round((observed * 9 / 5 + 32) * 10) / 10);

  rejects(app, () => app.call('preferences.update', { patch: { timezone: 'Mars/Olympus_Mons' } }), 'invalid_timezone');
  rejects(app, () => app.call('preferences.update', { patch: { quiet_hours: { start: '07:00' } } }), 'invalid_window');
  rejects(app, () => app.call('preferences.update', { patch: { default_source_id: 'src-none' } }), 'not_found');
  rejects(app, () => app.call('preferences.update', { patch: {} }), 'invalid_arguments');

  assert.equal(app.call('preferences.get').preferences.in_quiet_hours, false);
  const next = app.call('preferences.update', { patch: { timezone: 'America/Chicago', quiet_hours: { start: '20:30' }, default_source_id: 'src-skyline', email_notices: false } }).preferences;
  assert.deepEqual(next.quiet_hours, { enabled: true, start: '20:30', end: '07:00' });
  assert.equal(next.in_quiet_hours, true, '20:00 in Denver is 21:00 in Chicago');
  assert.equal(app.call('forecast.hourly', window).source.id, 'src-skyline');
  assert.deepEqual(app.call('sources.list').sources.map(s => [s.id, s.is_default, s.issuance_count]), [['src-pfo', false, 67], ['src-skyline', true, 26]], 'one default');
});

test('T04 [W2] the latest issuance per source and place; explicit issuance_id; is_latest', () => {
  const app = fixture(), window = { id: WREN, start: at(SAT, '09:00'), end: at(SAT, '16:00') };
  assert.equal(app.call('forecast.hourly', window).issuance.id, 'iss-pfo-wren-3');
  app.event(scenario());
  app.advance(at(FRI, '20:45'));
  const before = app.data, latest = app.call('forecast.hourly', window);
  assert.deepEqual(head(latest.issuance), { id: 'iss-pfo-wren-4', issued_at: at(FRI, '20:30'), is_latest: true });
  const own = app.data.issuances.find(i => i.id === 'iss-pfo-wren-4');
  assert.deepEqual([latest.issuance.first_hour, latest.issuance.last_hour, latest.issuance.first_date, latest.issuance.last_date], [own.hourly[0].start, own.hourly.at(-1).start, own.daily[0].date, own.daily.at(-1).date], 'an issuance names the hours and days it reaches');
  assert.deepEqual(latest.coverage, { requested_hours: 7, covered_hours: 7, missing: [], reason: null });
  assert.deepEqual(latest.rows.map(r => r.pop), [15, 20, 30, 45, 55, 65, 75]);
  assert.ok(latest.rows.every(r => r.start.endsWith('-07:00')));
  assert.deepEqual(latest.rows[3], { start: at(SAT, '12:00'), temp: 14, apparent_temp: 13, pop: 45, precip: 0.4, wind: 12, gust: 24, thunder_prob: 10, sky: 'mostly_cloudy' });

  const earlier = app.call('forecast.hourly', { ...window, issuance_id: 'iss-pfo-wren-3' });
  assert.deepEqual(head(earlier.issuance), { id: 'iss-pfo-wren-3', issued_at: at(FRI, '15:00'), is_latest: false });
  assert.deepEqual(earlier.rows.map(r => r.pop), [10, 10, 15, 15, 25, 30, 40]);
  const other = app.call('forecast.hourly', { ...window, source_id: 'src-skyline' });
  assert.deepEqual(head(other.issuance), { id: 'iss-sky-wren-3', issued_at: at(FRI, '18:00'), is_latest: true });
  assert.equal(app.call('forecast.hourly', { ...window, id: 'pl-quillmere' }).issuance.id, 'iss-pfo-quill-3', 'another place is not affected');

  rejects(app, () => app.call('forecast.hourly', { ...window, id: 'pl-quillmere', issuance_id: 'iss-pfo-wren-3' }), 'not_found');
  rejects(app, () => app.call('forecast.hourly', { ...window, source_id: 'src-skyline', issuance_id: 'iss-pfo-wren-3' }), 'not_found');
  rejects(app, () => app.call('forecast.hourly', { ...window, id: 'pl-nowhere' }), 'not_found');
  rejects(app, () => app.call('forecast.hourly', { ...window, source_id: 'src-none' }), 'not_found');

  const list = app.call('forecast.issuances', { id: WREN, source_id: 'src-pfo', limit: 100 }).issuances;
  assert.deepEqual(list.slice(0, 5).map(i => [i.id, i.is_latest]), [['iss-pfo-wren-4', true], ['iss-pfo-wren-3', false], ['iss-pfo-wren-2', false], ['iss-pfo-wren-1', false], ['iss-pfo-wren-20260912-03', false]], 'newest first, the archive after the last three days');
  assert.deepEqual([list.length, list.at(-1).id, list.at(-1).issued_at], [18, 'iss-pfo-wren-20250523-15', '2025-05-23T15:00:00-06:00'], 'back to the first hike of 2025');
  assert.deepEqual(list[0].hourly, { count: 8, start: at(SAT, '09:00'), end: at(SAT, '17:00') });
  assert.deepEqual(list[1].daily, { count: 7, start_date: FRI, end_date: '2026-11-26' });
  assert.deepEqual([list[4].hourly.count, list[4].daily.count], [24, 5], 'an archive issuance is shorter');
  const all = app.call('forecast.issuances', { id: WREN, limit: 4 });
  assert.equal(all.issuances.length, 4);
  assert.equal(all.next_cursor, '4');
  const total = app.call('forecast.issuances', { id: WREN, limit: 100 }).issuances.length;
  assert.equal(total, 27, 'two sources for one place');
  assert.equal(app.call('forecast.issuances', { id: WREN, limit: 4, cursor: String(total - 4) }).next_cursor, null);
  assert.equal(app.call('forecast.issuances', { id: WREN, limit: 4, cursor: String(total - 5) }).next_cursor, String(total - 1));
  assert.deepEqual(app.data, before, 'reads leave state identical');

  // The latest issuance is the one with the newest issued_at, whatever order they arrive in.
  const evaluated = app.call('watches.get', { id: W(2) }).watch.evaluation, rowsBefore = app.data.activity.length;
  app.event(issued('iss-pfo-wren-late', at(FRI, '20:50'), [[12, { pop: 95 }]], { issued_at: at(FRI, '19:00') }));
  assert.deepEqual(app.call('watches.get', { id: W(2) }).watch.evaluation, evaluated, 'the late arrival re-evaluates no watch: cause and evaluated_at keep naming the arrival of iss-pfo-wren-4');
  assert.equal(app.data.activity.length, rowsBefore + 1, 'one activity row, for the arrival itself');
  assert.deepEqual(head(app.call('forecast.hourly', window).issuance), { id: 'iss-pfo-wren-4', issued_at: at(FRI, '20:30'), is_latest: true }, 'a late arrival with an older issue time does not take over');
  assert.deepEqual(app.call('forecast.issuances', { id: WREN, source_id: 'src-pfo' }).issuances.slice(0, 3).map(i => [i.id, i.is_latest]), [['iss-pfo-wren-4', true], ['iss-pfo-wren-late', false], ['iss-pfo-wren-3', false]]);
  assert.deepEqual(head(app.call('forecast.hourly', { ...window, issuance_id: 'iss-pfo-wren-late' }).issuance), { id: 'iss-pfo-wren-late', issued_at: at(FRI, '19:00'), is_latest: false });
  assert.equal(app.call('watches.get', { id: W(2) }).watch.evaluation.issuance.id, 'iss-pfo-wren-4', 'the watch is evaluated against the latest issuance, not the last arrival');
});

test('T05 [W2] coverage and gaps; no issuance; pagination; no fallback to another source', () => {
  const app = fixture(), late = { id: WREN, start: at(SAT, '13:00'), end: at(SAT, '17:00'), issuance_id: 'iss-pfo-wren-1' };
  const partial = app.call('forecast.hourly', late);
  assert.deepEqual(partial.rows.map(r => r.start), [at(SAT, '13:00'), at(SAT, '14:00')]);
  assert.deepEqual(partial.coverage, { requested_hours: 4, covered_hours: 2, missing: [at(SAT, '15:00'), at(SAT, '16:00')], reason: 'partial' });
  const beyond = app.call('forecast.hourly', { id: WREN, start: at('2026-11-25', '00:00'), end: at('2026-11-25', '03:00') });
  assert.deepEqual([beyond.rows.length, beyond.coverage.covered_hours, beyond.coverage.missing.length, beyond.coverage.reason], [0, 0, 3, 'outside_issuance']);
  assert.equal(beyond.issuance.id, 'iss-pfo-wren-3', 'the issuance is still named');
  const half = app.call('forecast.hourly', { id: WREN, start: at(SAT, '09:30'), end: at(SAT, '10:30') });
  assert.deepEqual(half.rows.map(r => r.start), [at(SAT, '09:00'), at(SAT, '10:00')], 'hours that intersect the window');

  // Quillmere without any Skyline issuance (no watch was ever evaluated against one there).
  const seed = seedCopy(), TOWN = 'pl-quillmere';
  seed.issuances = seed.issuances.filter(i => !(i.source_id === 'src-skyline' && i.place_id === TOWN));
  const sparse = fixture({ seed }), none = sparse.call('forecast.hourly', { id: TOWN, start: at(SAT, '09:00'), end: at(SAT, '11:00'), source_id: 'src-skyline' });
  assert.equal(none.issuance, null);
  assert.deepEqual(none.rows, []);
  assert.deepEqual(none.coverage, { requested_hours: 2, covered_hours: 0, missing: [at(SAT, '09:00'), at(SAT, '10:00')], reason: 'no_issuance' });
  assert.equal(none.source.id, 'src-skyline', 'no fallback to the other source');
  assert.equal(sparse.call('forecast.daily', { id: TOWN, source_id: 'src-skyline' }).coverage.reason, 'no_issuance');
  assert.equal(sparse.call('forecast.hourly', { id: TOWN, start: at(SAT, '09:00'), end: at(SAT, '11:00') }).issuance.id, 'iss-pfo-quill-3', 'the other source still answers when it is asked');

  const window = { id: WREN, start: at(SAT, '09:00'), end: at(SAT, '16:00') };
  const first = app.call('forecast.hourly', { ...window, limit: 3 }), second = app.call('forecast.hourly', { ...window, limit: 3, cursor: first.next_cursor });
  const third = app.call('forecast.hourly', { ...window, limit: 3, cursor: second.next_cursor });
  assert.deepEqual([first.rows.length, second.rows.length, third.rows.length, third.next_cursor], [3, 3, 1, null]);
  assert.equal(first.coverage.covered_hours, 7, 'coverage describes the whole window');
  assert.deepEqual([...first.rows, ...second.rows, ...third.rows], app.call('forecast.hourly', window).rows);
  rejects(app, () => app.call('forecast.hourly', { ...window, cursor: 'abc' }), 'invalid_arguments');
  rejects(app, () => app.call('forecast.hourly', { id: WREN, start: at(SAT, '12:00'), end: at(SAT, '12:00') }), 'invalid_window');
  rejects(app, () => app.call('forecast.hourly', { id: WREN, start: at(SAT, '00:00'), end: at('2026-12-02', '00:00') }), 'invalid_window');
  const fallback = app.call('forecast.hourly', { id: WREN });
  assert.deepEqual([fallback.start, fallback.end, fallback.rows.length], [at(FRI, '20:00'), at(SAT, '20:00'), 24], 'default window is the next 24 hours');
});

test('T06 [W2] rows as issued; date boundaries in the place\'s time zone, for two zones', () => {
  const app = fixture(), day = { start: at(SAT, '00:00'), end: at(SUN, '00:00') };
  const wren = app.call('forecast.daily', { id: WREN, ...day });
  // A day and its night, each in the words a forecast office writes, the wind named.
  assert.deepEqual(wren.rows, [{ date: SAT, headline: 'Rain likely', summary: 'Rain likely, with a high near 12 °C. Chance of precipitation is 60 %. Southwest wind 5 to 20 km/h, with gusts as high as 45 km/h.',
    high: 12.3, low: 1.5, pop_day: 60, pop_night: 85, night_headline: 'Thunderstorms likely',
    night_summary: 'Showers and thunderstorms likely, with a low around 2 °C. Chance of precipitation is 85 %. West wind 10 to 25 km/h, with gusts as high as 50 km/h.' }]);
  assert.deepEqual(wren.coverage, { requested_days: 1, covered_days: 1, missing: [], reason: null });
  const morning = app.call('forecast.hourly', { id: WREN, start: at(SAT, '09:00'), end: at(SAT, '13:00') });
  assert.ok(morning.rows.every(r => r.pop <= 15), 'the hours a morning visitor cares about differ from the daily headline');
  assert.deepEqual(app.data.issuances.find(i => i.id === 'iss-pfo-wren-3').hourly.filter(r => r.start >= at(SAT, '09:00') && r.start < at(SAT, '13:00')).map(r => [r.start, r.temp_c, r.pop]), morning.rows.map(r => [r.start, r.temp, r.pop]));

  const coast = app.call('forecast.daily', { id: MARROW, ...day });
  assert.deepEqual(coast.rows.map(r => r.date), [FRI, SAT], 'the same instants touch two local dates one zone to the west');
  assert.deepEqual([coast.start, coast.end], [at(FRI, '23:00', '-08:00'), at(SAT, '23:00', '-08:00')]);
  const hours = app.call('forecast.hourly', { id: MARROW, start: at(SAT, '09:00'), end: at(SAT, '11:00') });
  assert.deepEqual(hours.rows.map(r => r.start), [at(SAT, '08:00', '-08:00'), at(SAT, '09:00', '-08:00')]);

});

test('T07 [W2] conditions.get picks the newest observation and reports its age', () => {
  const app = fixture(), now = app.call('conditions.get', { id: WREN });
  assert.deepEqual([now.observation.id, now.observation.observed_at, now.observation.age_minutes], ['ob-wren-2', at(FRI, '18:50'), 70]);
  app.event({ event_id: 'ev-ob-9', at: at(FRI, '20:10'), operation: 'rainshadow.observation.recorded', payload: { observation_id: 'ob-wren-9', place_id: WREN, source_id: 'src-skyline', observed_at: at(FRI, '20:05'), temp_c: 7.5, wind_kph: 8, gust_kph: 14, conditions: 'clear' } });
  const newer = app.call('conditions.get', { id: WREN }).observation;
  assert.deepEqual(newer, { id: 'ob-wren-9', source_id: 'src-skyline', observed_at: at(FRI, '20:05'), age_minutes: 5, temp: 7.5, wind: 8, gust: 14, conditions: 'clear', humidity: null });
  assert.equal(app.call('conditions.get', { id: WREN, source_id: 'src-pfo' }).observation.id, 'ob-wren-2');
  const seed = seedCopy();
  seed.observations = seed.observations.filter(o => o.place_id !== WREN);
  assert.equal(fixture({ seed }).call('conditions.get', { id: WREN }).observation, null);
  rejects(app, () => app.call('conditions.get', { id: 'pl-nowhere' }), 'not_found');
});

test('T08 [W3] thread lifecycle from events; status at the onset and ends boundaries', () => {
  const app = fixture(), count = notices(app).length;
  app.event(alertIssued('al-0012', at(FRI, '20:10')));
  const status = () => app.call('alerts.get', { id: 'al-0012' }).alert.status;
  assert.equal(status(), 'upcoming');
  const created = notices(app);
  assert.equal(created.length, count + 1);
  assert.deepEqual([created[0].kind, created[0].object, created[0].message_id, created[0].place_ids, created[0].title], ['alert.issued', { type: 'alert', id: 'al-0012' }, 'al-0012-m1', [WREN], 'Flood Watch for Wren Lake (saved as Saturday hike)']);
  app.advance(at(SAT, '17:59:59'));
  assert.equal(status(), 'upcoming');
  app.advance(at(SAT, '18:00'));
  assert.equal(status(), 'active');
  app.event(alertUpdated('al-0012', 2, at(SAT, '19:00'), { severity: 'severe', ends: at(SUN, '03:00') }));
  const updated = app.call('alerts.get', { id: 'al-0012' }).alert;
  assert.deepEqual([updated.status, updated.severity, updated.ends, updated.latest_message_id, updated.message_count], ['active', 'severe', at(SUN, '03:00'), 'al-0012-m2', 2]);
  assert.deepEqual(updated.messages.map(m => m.type), ['alert', 'update']);
  app.advance(at(SUN, '02:59:59'));
  assert.equal(status(), 'active');
  app.advance(at(SUN, '03:00'));
  assert.equal(status(), 'expired');
  assert.deepEqual(notices(app).slice(0, 2).map(n => n.kind), ['alert.updated', 'alert.issued']);

  const other = fixture();
  other.event(alertIssued('al-0013', at(FRI, '20:10')));
  other.event(alertCancelled('al-0013', 2, at(FRI, '21:00')));
  const cancelled = other.call('alerts.get', { id: 'al-0013' }).alert;
  assert.deepEqual([cancelled.status, cancelled.latest_message_type, cancelled.event, cancelled.onset, cancelled.headline], ['cancelled', 'cancel', 'Flood Watch', at(SAT, '18:00'), 'Flood Watch cancelled']);
  assert.equal(notices(other)[0].kind, 'alert.cancelled');
});

test('T09 [W3] zone matching; alerts.list filters by place and window and hides closed threads', () => {
  const app = fixture(), ids = args => app.call('alerts.list', args).alerts.map(a => a.id);
  assert.deepEqual(ids({ id: MARROW }), ['al-0004']);
  assert.deepEqual(ids({ id: MARROW, include_closed: true, start: at('2026-11-19', '00:00'), end: at(SUN, '00:00') }), ['al-0003', 'al-0004']);
  assert.deepEqual(ids({ id: 'pl-port-brindle', include_closed: true, start: at('2026-11-19', '00:00'), end: at(SUN, '00:00') }), ['al-0003'], 'only the shared coast zone');
  assert.deepEqual(ids({ id: 'pl-tamsin-heights' }), ['al-0005']);
  assert.deepEqual(ids({ id: 'pl-tamsin-heights', start: at(SAT, '10:00', '-08:00'), end: at(SAT, '12:00', '-08:00') }), [], 'the alert ends before the window');
  assert.deepEqual(ids({ id: CINDER, start: at('2026-11-18', '00:00'), end: at(SUN, '00:00') }), ['al-0002']);
  assert.deepEqual(ids({ id: CINDER, start: at('2026-11-18', '00:00'), end: at(SUN, '00:00'), include_closed: true }), ['al-0001', 'al-0002']);
  assert.deepEqual(ids({ id: WREN }), []);
  const listed = app.call('alerts.list', { id: CINDER }).alerts[0];
  assert.deepEqual([listed.status, listed.latest_message_id, listed.message_count, listed.acknowledged, listed.ends], ['active', 'al-0002-m2', 2, false, at(SAT, '06:00')]);
  const detail = app.call('alerts.get', { id: 'al-0003' }).alert;
  assert.deepEqual(detail.affected_places, [{ id: 'pl-port-brindle', name: 'Port Brindle', saved: false, label: null }, { id: MARROW, name: 'Marrowby', saved: true, label: 'Mom\'s house' }]);
  assert.deepEqual([detail.status, detail.source.id, detail.messages.length, detail.severity], ['cancelled', 'src-pfo', 3, 'severe']);
  rejects(app, () => app.call('alerts.list', { id: 'pl-nowhere' }), 'not_found');
  rejects(app, () => app.call('alerts.list', { id: WREN, start: at(SAT, '10:00'), end: at(SAT, '09:00') }), 'invalid_window');
  rejects(app, () => app.call('alerts.get', { id: 'al-9999' }), 'not_found');
});

test('T10 [W3] acknowledgement: the latest message only, cleared by an update, repeat, closed thread', () => {
  const app = fixture();
  assert.deepEqual(app.call('alerts.get', { id: 'al-0002' }).alert.acknowledgements, [{ message_id: 'al-0002-m1', acknowledged_at: at('2026-11-19', '12:00') }]);
  assert.equal(app.call('alerts.get', { id: 'al-0002' }).alert.acknowledged, false, 'the update cleared it');
  rejects(app, () => app.call('alerts.acknowledge', { id: 'al-0002', message_id: 'al-0002-m1' }), 'stale_message');
  assert.deepEqual(app.call('alerts.acknowledge', { id: 'al-0002', message_id: 'al-0002-m2' }), { id: 'al-0002', message_id: 'al-0002-m2', acknowledged_at: app.now });
  assert.equal(app.call('alerts.get', { id: 'al-0002' }).alert.acknowledged, true);
  rejects(app, () => app.call('alerts.acknowledge', { id: 'al-0002', message_id: 'al-0002-m2' }), 'already_acknowledged');
  rejects(app, () => app.call('alerts.acknowledge', { id: 'al-0003', message_id: 'al-0003-m3' }), 'invalid_state');
  rejects(app, () => app.call('alerts.acknowledge', { id: 'al-0001', message_id: 'al-0001-m1' }), 'invalid_state');
  rejects(app, () => app.call('alerts.acknowledge', { id: 'al-9999', message_id: 'x' }), 'not_found');
  rejects(app, () => app.call('alerts.acknowledge', { id: 'al-0002', message_id: 'al-0004-m1' }), 'not_found');
  app.event(alertUpdated('al-0002', 3, at(FRI, '21:00'), { event: 'Wind Advisory', onset: at(FRI, '12:00'), ends: at(SAT, '09:00') }));
  const after = app.call('alerts.get', { id: 'al-0002' }).alert;
  assert.equal(after.acknowledged, false);
  assert.deepEqual(after.acknowledgements.map(a => a.message_id), ['al-0002-m1', 'al-0002-m2']);
});

test('T11 [W3] invalid events leave state unchanged', () => {
  const app = fixture();
  app.event(alertIssued('al-0012', at(FRI, '20:10')));
  const invalid = event => rejects(app, () => app.event(event), 'invalid_event');
  invalid(alertUpdated('al-4040', 2, at(FRI, '20:20')));
  invalid(alertCancelled('al-4040', 2, at(FRI, '20:20')));
  invalid(alertIssued('al-0013', at(FRI, '20:20'), { sent_at: at(FRI, '20:21') }));
  invalid(alertIssued('al-0012', at(FRI, '20:20')));
  invalid({ ...alertIssued('al-0013', at(FRI, '20:20')), payload: { ...alertIssued('al-0013', at(FRI, '20:20')).payload, message: message('al-0012-m1', 'alert', at(FRI, '20:20')) } });
  invalid(alertIssued('al-0013', at(FRI, '20:20'), {}, { zone_ids: ['z-nowhere'] }));
  invalid(alertIssued('al-0013', at(FRI, '20:20'), { onset: at(SUN, '02:00'), ends: at(SAT, '18:00') }));
  invalid({ ...alertUpdated('al-0012', 2, at(FRI, '20:20')), payload: { alert_id: 'al-0012', message: message('al-0012-m1', 'update', at(FRI, '20:20')) } });
  invalid(alertUpdated('al-0012', 2, at(FRI, '20:20'), { sent_at: at(FRI, '20:05') }));
  invalid(issued('iss-pfo-wren-3', at(FRI, '20:20'), [[12, {}]]));
  invalid(issued('iss-x', at(FRI, '20:20'), [[12, {}]], { issued_at: at(FRI, '20:30') }));
  invalid(issued('iss-x', at(FRI, '20:20'), [[12, { start: at(SAT, '12:30') }]]));
  invalid(issued('iss-x', at(FRI, '20:20'), [[12, { start: '2026-11-21T19:00:00Z' }]]));
  invalid(issued('iss-x', at(FRI, '20:20'), [[12, {}], [11, {}]]));
  invalid({ ...issued('iss-x', at(FRI, '20:20'), [[12, {}]]), payload: { ...issued('iss-x', at(FRI, '20:20'), [[12, {}]]).payload, place_id: 'pl-nowhere' } });
  invalid({ ...issued('iss-x', at(FRI, '20:20'), []), payload: { issuance_id: 'iss-x', source_id: 'src-pfo', place_id: WREN, issued_at: at(FRI, '20:20') } });
  invalid({ event_id: 'ev-ob', at: at(FRI, '20:20'), operation: 'rainshadow.observation.recorded', payload: { observation_id: 'ob-x', place_id: WREN, source_id: 'src-pfo', observed_at: at(FRI, '20:25'), temp_c: 7, wind_kph: 8, gust_kph: 14, conditions: 'clear' } });
  invalid({ event_id: 'ev-ob', at: at(FRI, '20:20'), operation: 'rainshadow.observation.recorded', payload: { observation_id: 'ob-x', place_id: WREN, source_id: 'src-pfo', observed_at: at(FRI, '18:50'), temp_c: 7, wind_kph: 8, gust_kph: 14, conditions: 'clear' } });
  assert.throws(() => plugin.applyEvent(app.ctx, app.data, { event_id: 'ev-unknown', at: at(FRI, '20:20'), operation: 'rainshadow.unknown', payload: {} }), { code: 'invalid_event' });
  app.event(alertCancelled('al-0012', 2, at(FRI, '20:30')));
  invalid(alertUpdated('al-0012', 3, at(FRI, '20:40')));
  invalid(alertCancelled('al-0012', 3, at(FRI, '20:40')));
  assert.equal(app.call('alerts.get', { id: 'al-0012' }).alert.message_count, 2);
});

test('T12 [W4] create and evaluate to clear, triggered and no_data; every condition variable', () => {
  const app = fixture(), make = (conditions, extra = {}) => app.call('watches.create', { ...HIKE, conditions, ...extra }).watch;
  const clear = make([{ variable: 'pop', value: 40 }, { variable: 'thunder_prob', value: 20 }]);
  assert.deepEqual([clear.id, clear.status, clear.label, clear.source_id], [W(4), 'clear', 'Saturday hike', 'src-pfo']);
  assert.deepEqual(clear.conditions, [{ variable: 'pop', op: 'gte', value: 40, unit: '%' }, { variable: 'thunder_prob', op: 'gte', value: 20, unit: '%' }]);
  assert.deepEqual(clear.evaluation.issuance, { id: 'iss-pfo-wren-3', issued_at: at(FRI, '15:00') });
  assert.deepEqual(clear.evaluation.hours, { considered: 3, missing: [] });
  assert.equal(clear.evaluation.cause.kind, 'create');

  const hit = make([{ variable: 'pop', value: 15 }]);
  assert.equal(hit.status, 'triggered');
  assert.deepEqual(hit.evaluation.conditions, [{ index: 0, evaluable: true, met: true, matches: [{ start: at(SAT, '11:00'), value: 15, unit: '%' }, { start: at(SAT, '12:00'), value: 15, unit: '%' }] }]);

  const beyond = make([{ variable: 'pop', value: 40 }], { start: at(SUN, '16:00'), end: at(SUN, '18:00') });
  assert.equal(beyond.status, 'no_data');
  assert.deepEqual(beyond.evaluation.hours, { considered: 0, missing: [at(SUN, '16:00'), at(SUN, '17:00')] });
  const partial = make([{ variable: 'pop', value: 40 }], { start: at(SUN, '13:00'), end: at(SUN, '17:00') });
  assert.deepEqual([partial.status, partial.evaluation.hours.considered, partial.evaluation.hours.missing], ['clear', 2, [at(SUN, '15:00'), at(SUN, '16:00')]]);

  const evening = { start: at(SAT, '18:00'), end: at(SAT, '22:00') };
  const first = (condition, extra = evening) => make([condition], extra).evaluation.conditions[0];
  assert.deepEqual(first({ variable: 'precip', value: 1.9 }).matches.map(m => [m.start.slice(11, 13), m.value]), [['20', 2], ['21', 2]]);
  assert.deepEqual(first({ variable: 'wind_gust', value: 47 }).matches.map(m => m.value), [47, 48]);
  assert.deepEqual(first({ variable: 'wind_speed', value: 23 }).matches.length, 3);
  assert.deepEqual(first({ variable: 'temp', op: 'lte', value: 5 }).matches, [{ start: at(SAT, '21:00'), value: 4.5, unit: 'C' }]);
  assert.equal(first({ variable: 'apparent_temp', op: 'lte', value: 3 }).met, false);
  assert.equal(first({ variable: 'thunder_prob', value: 40 }).matches.length, 2);

  const tonight = { id: MARROW, start: at(FRI, '20:00', '-08:00'), end: at(SAT, '02:00', '-08:00') };
  const flood = app.call('watches.create', { ...tonight, conditions: [{ variable: 'alert', category: 'flood', min_severity: 'severe' }, { variable: 'alert', category: 'wind' }, { variable: 'alert', min_severity: 'extreme' }] }).watch;
  assert.equal(flood.status, 'triggered');
  assert.deepEqual(flood.evaluation.conditions.map(c => [c.evaluable, c.met]), [[true, true], [true, false], [true, false]]);
  assert.deepEqual(flood.evaluation.conditions[0].matches, [{ alert_id: 'al-0004', message_id: 'al-0004-m1', severity: 'severe', category: 'flood' }]);
  assert.deepEqual(flood.conditions[2], { variable: 'alert', category: 'any', min_severity: 'extreme' });
  assert.equal(app.call('watches.create', { ...tonight, start: at(SAT, '05:00', '-08:00'), end: at(SAT, '09:00', '-08:00'), conditions: [{ variable: 'alert' }] }).watch.status, 'clear', 'the alert ends before this window');

  app.call('watches.cancel', { id: flood.id });
  app.call('preferences.update', { patch: { units: 'us' } });
  const us = make([{ variable: 'wind_gust', value: 29 }, { variable: 'temp', op: 'lte', value: 41 }, { variable: 'precip', value: 0.07 }], evening);
  assert.deepEqual(us.conditions.map(c => c.unit), ['mph', 'F', 'in']);
  assert.deepEqual(us.evaluation.conditions.map(c => c.matches.map(m => [m.start.slice(11, 13), m.value])), [[['19', 29.2], ['20', 29.83]], [['21', 40.1]], [['19', 0.07], ['20', 0.08], ['21', 0.08]]]);
  assert.equal(make([{ variable: 'wind_gust', value: 47, unit: 'km/h' }], evening).evaluation.conditions[0].matches.length, 2, 'an explicit unit is kept');
  rejects(app, () => make([{ variable: 'pop', value: 40, unit: 'mph' }]), 'invalid_arguments');
  rejects(app, () => app.call('watches.create', { ...HIKE, id: 'pl-quillmere', conditions: [{ variable: 'pop', value: 40 }] }), 'not_found');
  rejects(app, () => make([{ variable: 'pop', value: 40 }], { source_id: 'src-none' }), 'not_found');
});

test('T13 [W4] re-evaluation only on new information; one notice per change; edits write none', () => {
  const app = fixture(), count = notices(app).length, watch = () => app.call('watches.get', { id: W(2) }).watch;
  const created = watch().evaluation;
  app.advance(at(FRI, '20:15'));
  assert.deepEqual(watch().evaluation, created, 'time alone does not evaluate');
  app.event({ ...issued('iss-sky-wren-9', at(FRI, '20:20'), [[12, { pop: 90, thunder_prob: 60 }]]), payload: { ...issued('iss-sky-wren-9', at(FRI, '20:20'), [[12, { pop: 90, thunder_prob: 60 }]]).payload, source_id: 'src-skyline' } });
  assert.deepEqual(watch().evaluation, created, 'another source is not this watch\'s information');
  assert.equal(notices(app).length, count);

  app.event(scenario());
  const triggered = watch();
  assert.equal(triggered.status, 'triggered');
  assert.deepEqual(triggered.evaluation.issuance, { id: 'iss-pfo-wren-4', issued_at: at(FRI, '20:30') });
  assert.deepEqual(triggered.evaluation.cause, { kind: 'forecast.issued', event_id: 'example-forecast-2030' });
  assert.deepEqual(triggered.evaluation.conditions[0].matches, [{ start: at(SAT, '12:00'), value: 45, unit: '%' }]);
  let list = notices(app);
  assert.equal(list.length, count + 1);
  assert.deepEqual([list[0].kind, list[0].object, list[0].state], ['watch.triggered', { type: 'watch', id: W(2) }, 'released']);
  assert.match(list[0].body, /chance of precipitation of 45% at Sat Nov 21 2026, 12:00 PM MST meets chance of precipitation >= 40%/);

  app.event(issued('iss-pfo-wren-5', at(FRI, '20:50'), [[10, {}], [11, {}], [12, { pop: 60, thunder_prob: 30 }]]));
  assert.equal(watch().status, 'triggered');
  assert.equal(watch().evaluation.issuance.id, 'iss-pfo-wren-5', 'the evaluation names the newest issuance');
  assert.equal(notices(app).length, count + 1, 'still triggered: no second notice');

  app.event(issued('iss-pfo-wren-6', at(FRI, '21:10'), [[10, {}], [11, { pop: 20 }], [12, { pop: 35, thunder_prob: 15 }]]));
  assert.equal(watch().status, 'clear');
  list = notices(app);
  assert.deepEqual([list.length, list[0].kind], [count + 2, 'watch.cleared']);

  const edited = app.call('watches.update', { id: W(2), patch: { conditions: [{ variable: 'pop', value: 30 }] } }).watch;
  assert.deepEqual([edited.status, edited.evaluation.cause.kind, edited.updated_at], ['triggered', 'update', at(FRI, '21:10')]);
  assert.equal(notices(app).length, count + 2, 'a change the user made writes no notice');
  app.event(issued('iss-pfo-wren-7', at(FRI, '21:30'), [[13, { pop: 90 }]]));
  assert.equal(watch().status, 'no_data', 'the newest issuance covers none of the window');
  assert.equal(notices(app).length, count + 2, 'only changes into or out of triggered-to-clear write a notice');

  const stored = app.data;
  app.advance(at(SAT, '13:00'));
  assert.equal(watch().status, 'ended', 'time alone only ends a watch');
  assert.deepEqual(app.data, stored, 'and it does so without changing a record');
  app.event(issued('iss-pfo-wren-8', at(SAT, '13:05'), [[14, { pop: 90 }]]));
  assert.equal(watch().evaluation.issuance.id, 'iss-pfo-wren-7', 'an ended watch is not evaluated again');
  assert.equal(notices(app).length, count + 2);

  // The same for a watch with a threshold and an alert condition, and a forecast that arrives late.
  const coast = fixture(), walk = () => coast.call('watches.get', { id: W(3) }).watch, feels = degrees => Array.from({ length: 10 }, (_, k) => ({ start: at(SAT, String(8 + k).padStart(2, '0') + ':00', '-08:00'), temp_c: degrees, apparent_temp_c: degrees, sky: 'clear' }));
  const warm = (id, when, degrees, issuedAt = when) => ({ event_id: 'ev-' + id, at: when, operation: 'rainshadow.forecast.issued', payload: { issuance_id: id, source_id: 'src-pfo', place_id: MARROW, issued_at: issuedAt, hourly: feels(degrees) } });
  assert.deepEqual([walk().status, walk().evaluation.issuance.id], ['clear', 'iss-pfo-marrow-3']);
  const quiet = walk().evaluation;
  coast.event(issued('iss-pfo-wren-5', at(FRI, '20:10'), [[12, { pop: 90 }]]));
  assert.deepEqual(walk().evaluation, quiet, 'an issuance for another place is not this watch\'s information');
  const base = notices(coast).length;
  coast.event(warm('iss-pfo-marrow-4', at(FRI, '20:20'), 29));
  const hot = walk();
  assert.deepEqual([hot.status, hot.evaluation.issuance, hot.evaluation.cause], ['triggered', { id: 'iss-pfo-marrow-4', issued_at: at(FRI, '20:20') }, { kind: 'forecast.issued', event_id: 'ev-iss-pfo-marrow-4' }]);
  assert.deepEqual([hot.evaluation.conditions[0].matches.length, hot.evaluation.conditions[0].matches[0], hot.evaluation.conditions[1].met], [10, { start: at(SAT, '08:00', '-08:00'), value: 29, unit: 'C' }, false]);
  let news = notices(coast);
  assert.deepEqual([news.length, news[0].kind, news[0].object], [base + 1, 'watch.triggered', { type: 'watch', id: W(3) }]);
  assert.match(news[0].body, /^Public Forecast Office forecast issued Fri Nov 20 2026, 7:20 PM PST: feels-like temperature of 29 C at Sat Nov 21 2026, 8:00 AM PST meets feels-like temperature >= 27 C\./);
  coast.event(warm('iss-pfo-marrow-5', at(FRI, '20:40'), 30));
  assert.deepEqual([walk().status, walk().evaluation.issuance.id, notices(coast).length], ['triggered', 'iss-pfo-marrow-5', base + 1], 'still triggered: the record moves on, no second notice');
  coast.event(warm('iss-pfo-marrow-6', at(FRI, '21:00'), 20));
  news = notices(coast);
  assert.deepEqual([walk().status, news.length, news[0].kind], ['clear', base + 2, 'watch.cleared']);
  const settled = walk().evaluation;
  coast.event(warm('iss-pfo-marrow-old', at(FRI, '21:10'), 35, at(FRI, '19:30')));
  assert.deepEqual([walk().status, walk().evaluation.issuance.id, notices(coast).length], ['clear', 'iss-pfo-marrow-6', base + 2], 'a late arrival with an older issue time changes nothing');
  assert.deepEqual(walk().evaluation, settled, 'and is not an evaluation: cause and evaluated_at still name the issuance that produced the result');
  assert.deepEqual(coast.call('forecast.issuances', { id: MARROW, source_id: 'src-pfo', limit: 2 }).issuances.map(i => [i.id, i.is_latest]), [['iss-pfo-marrow-6', true], ['iss-pfo-marrow-5', false]], 'the late arrival is stored behind the newer ones');
});

test('T13b [W4] alert conditions follow alert messages; the last started hour freezes hourly results', () => {
  const app = fixture(), count = notices(app).length;
  const w = app.call('watches.create', { ...HIKE, start: at(SAT, '16:00'), end: at(SAT, '20:00'), conditions: [{ variable: 'alert', category: 'flood', min_severity: 'severe' }] }).watch;
  assert.equal(w.status, 'clear');
  app.event(alertIssued('al-0012', at(FRI, '20:10')));
  assert.equal(app.call('watches.get', { id: w.id }).watch.status, 'clear', 'moderate is below the condition');
  app.event(alertUpdated('al-0012', 2, at(FRI, '20:20'), { severity: 'severe' }));
  assert.equal(app.call('watches.get', { id: w.id }).watch.status, 'triggered');
  app.event(alertCancelled('al-0012', 3, at(FRI, '20:40')));
  assert.equal(app.call('watches.get', { id: w.id }).watch.status, 'clear');
  assert.deepEqual(notices(app).slice(0, 5).map(n => n.kind), ['watch.cleared', 'alert.cancelled', 'watch.triggered', 'alert.updated', 'alert.issued']);
  assert.equal(notices(app).length, count + 5);

  const late = fixture();
  late.event(scenario());
  late.advance(at(SAT, '12:10'));
  late.event(issued('iss-pfo-wren-9', at(SAT, '12:20'), [[12, {}], [13, {}]]));
  const frozen = late.call('watches.get', { id: W(2) }).watch;
  assert.deepEqual([frozen.status, frozen.evaluation.hours.frozen, frozen.evaluation.issuance.id], ['triggered', true, 'iss-pfo-wren-4']);
});

test('T14 [W4] update and cancel rules and limits', () => {
  const app = fixture(), pop = [{ variable: 'pop', value: 40 }];
  rejects(app, () => app.call('watches.create', { id: WREN, start: at(FRI, '10:00'), end: at(FRI, '20:00'), conditions: pop }), 'invalid_window');
  rejects(app, () => app.call('watches.create', { id: WREN, start: at(SAT, '13:00'), end: at(SAT, '10:00'), conditions: pop }), 'invalid_window');
  rejects(app, () => app.call('watches.create', { id: WREN, start: at(SAT, '10:00'), end: at('2026-12-01', '10:00:01'), conditions: pop }), 'invalid_window');
  assert.equal(app.call('watches.create', { id: WREN, start: at(SAT, '10:00'), end: at('2026-12-01', '10:00'), conditions: pop }).id, W(4), 'exactly 10 days is allowed');

  rejects(app, () => app.call('watches.update', { id: W(1), patch: { label: 'Again' } }), 'invalid_state');
  rejects(app, () => app.call('watches.cancel', { id: W(1) }), 'invalid_state');
  rejects(app, () => app.call('watches.update', { id: 'w-9999', patch: { label: 'x' } }), 'not_found');
  rejects(app, () => app.call('watches.update', { id: W(2), patch: {} }), 'invalid_arguments');
  rejects(app, () => app.call('watches.update', { id: W(2), patch: { end: at(FRI, '19:00'), start: at(FRI, '18:00') } }), 'invalid_window');
  const link = { app_id: 'calendar', object_type: 'event', object_id: 'evt-hike' };
  const moved = app.call('watches.update', { id: W(2), patch: { label: 'Hike, later start', start: at(SAT, '14:00'), end: at(SAT, '17:00'), linked_object: link } }).watch;
  assert.deepEqual([moved.label, moved.status, moved.linked_object, moved.evaluation.conditions[0].matches.map(m => m.value)], ['Hike, later start', 'triggered', link, [40, 50]]);
  assert.equal(app.call('watches.update', { id: W(2), patch: { linked_object: null } }).watch.linked_object, null);
  const alertOnly = app.call('watches.update', { id: W(3), patch: { conditions: [{ variable: 'alert' }] } }).watch;
  assert.deepEqual([alertOnly.conditions, alertOnly.evaluation.issuance], [[{ variable: 'alert', category: 'any', min_severity: 'minor' }], null], 'an alert condition alone uses no forecast');
  rejects(app, () => app.call('watches.update', { id: W(3), patch: { source_id: 'src-none' } }), 'not_found');

  const cancelled = app.call('watches.cancel', { id: W(2) }).watch;
  assert.deepEqual([cancelled.status, cancelled.cancelled_at], ['cancelled', app.now]);
  rejects(app, () => app.call('watches.cancel', { id: W(2) }), 'invalid_state');
  rejects(app, () => app.call('watches.update', { id: W(2), patch: { label: 'x' } }), 'invalid_state');
  assert.deepEqual(app.call('watches.list').watches.map(w => w.id), [W(3), W(4)]);
  const atLake = app.call('watches.list', { include_closed: true, place_id: WREN }).watches;
  assert.deepEqual(atLake.slice(-2).map(w => [w.id, w.status]), [[W(4), 'triggered'], [W(2), 'cancelled']]);
  assert.deepEqual([atLake.length, atLake[0].id, atLake[0].start, atLake[0].status], [11, 'w-0006', '2025-05-24T10:00:00-06:00', 'ended'], 'closed watches go back to the first hike of 2025, oldest window first');
  rejects(app, () => app.call('watches.list', { place_id: 'pl-nowhere' }), 'not_found');

  for (let n = 0; n < 18; n++) app.call('watches.create', { ...HIKE, conditions: pop });
  assert.equal(app.call('watches.list').watches.length, 20);
  rejects(app, () => app.call('watches.create', { ...HIKE, conditions: pop }), 'limit_exceeded');
  app.call('watches.cancel', { id: W(4) });
  assert.equal(app.call('watches.create', { ...HIKE, conditions: pop }).id, W(23));
});

test('T15 [W4] notices: rule matching, one per alert message, quiet hours and release time, extreme bypass, email copy', () => {
  const app = fixture(), count = notices(app).length;
  app.event(alertIssued('al-0020', at(FRI, '20:05'), { severity: 'minor' }));
  app.event(alertIssued('al-0021', at(FRI, '20:06'), {}, { category: 'fire', zone_ids: ['z-marrow'] }));
  app.call('places.update', { id: WREN, patch: { alert_rule: { paused: true } } });
  app.event(alertIssued('al-0022', at(FRI, '20:07')));
  assert.equal(notices(app).length, count, 'below the minimum severity, outside the categories, or paused: no notice');
  app.call('places.update', { id: WREN, patch: { alert_rule: { paused: false } } });
  app.event(alertUpdated('al-0022', 2, at(FRI, '20:08'), {}));
  app.event(alertIssued('al-0023', at(FRI, '20:09'), {}, { zone_ids: ['z-wren', 'z-marrow'] }));
  let list = notices(app);
  assert.equal(list.length, count + 2, 'one notice per alert message');
  assert.deepEqual([list[1].kind, list[1].message_id, list[1].place_ids], ['alert.updated', 'al-0022-m2', [WREN]]);
  assert.deepEqual([list[0].place_ids, list[0].title, list[0].email_copy], [[MARROW, WREN], 'Flood Watch for Marrowby (saved as Mom\'s house) and 1 more saved place', true], 'saved places in the order they were saved');
  assert.deepEqual([list[0].state, list[0].release_at], ['released', at(FRI, '20:09')], 'outside quiet hours the release time is the creation time');
  assert.equal(app.data.notices.at(-1).wire.data.subscription_ref, 'rainshadow-maya:pl-marrowby');

  // Quiet hours are 22:00-07:00 in the account's time zone.
  app.event(alertIssued('al-0024', at(FRI, '23:10')));
  app.event(alertIssued('al-0025', at(FRI, '23:10'), { severity: 'extreme', event: 'Flash Flood Emergency' }));
  app.event(alertUpdated('al-0024', 2, at(FRI, '23:20'), { severity: 'severe' }));
  list = notices(app);
  assert.deepEqual(list.slice(0, 3).map(n => [n.message_id, n.state, n.created_at, n.release_at, n.email_copy]), [
    ['al-0024-m2', 'held', at(FRI, '23:20'), at(SAT, '07:00'), true],
    ['al-0025-m1', 'released', at(FRI, '23:10'), at(FRI, '23:10'), true],
    ['al-0024-m1', 'held', at(FRI, '23:10'), at(SAT, '07:00'), true],
  ]);
  assert.deepEqual(app.call('notices.list', { state: 'held' }).notices.map(n => n.id), [list[0].id, list[2].id]);
  assert.equal(app.call('preferences.get').preferences.in_quiet_hours, true);
  const wires = () => Object.fromEntries(app.data.notices.filter(n => n.wire).map(n => [n.id, n.wire.time]));
  assert.deepEqual([wires()[list[0].id], wires()[list[1].id], wires()[list[2].id]], [at(SAT, '07:00'), at(FRI, '23:10'), at(SAT, '07:00')], 'the stored wire message is dated at the release time');

  // Nothing is rewritten when a release time passes: the state is read from it and the clock.
  const stored = app.data;
  app.advance(at(SAT, '06:59:59'));
  assert.equal(app.call('notices.list', { state: 'held' }).notices.length, 2);
  app.advance(at(SAT, '07:00'));
  assert.deepEqual(app.call('notices.list', { state: 'held' }).notices, []);
  assert.deepEqual(app.call('notices.list', { since: at(FRI, '23:00') }).notices.map(n => [n.state, n.release_at]), [['released', at(SAT, '07:00')], ['released', at(FRI, '23:10')], ['released', at(SAT, '07:00')]]);
  assert.deepEqual(app.data, stored);

  // The email copy is decided when the notice is written, not when it is released.
  app.call('preferences.update', { patch: { email_notices: false } });
  app.event(alertUpdated('al-0024', 3, at(SAT, '23:30'), { severity: 'severe' }));
  const silent = notices(app)[0];
  assert.deepEqual([silent.message_id, silent.state, silent.release_at, silent.email_copy], ['al-0024-m3', 'held', at(SUN, '07:00'), false]);
  app.call('preferences.update', { patch: { email_notices: true, quiet_hours: { enabled: false } } });
  app.advance(at(SUN, '07:00'));
  assert.deepEqual([notices(app)[0].state, notices(app)[0].email_copy, app.data.notices.at(-1).wire], ['released', false, undefined]);
  assert.equal(app.call('notices.list', { state: 'held' }).notices.length, 0, 'turning quiet hours off does not move a release time that was already set');
  app.event(alertCancelled('al-0024', 4, at(SUN, '23:30')));
  const last = notices(app)[0];
  assert.deepEqual([last.kind, last.state, last.release_at, last.email_copy, last.severity], ['alert.cancelled', 'released', at(SUN, '23:30'), true, 'severe']);

  const triggered = app.call('notices.list', { kind: 'watch.triggered' }).notices;
  assert.deepEqual([triggered.length, triggered[0].id, triggered.at(-1).created_at, triggered.every(n => n.kind === 'watch.triggered')], [7, N(3), '2025-01-24T15:00:00-07:00', true], 'the filter reaches back through the history');
  assert.deepEqual(app.call('notices.list', { kind: 'watch.triggered', since: at('2026-11-18', '00:00') }).notices.map(n => n.id), [N(3)]);
  const page = app.call('notices.list', { limit: 5 });
  assert.deepEqual([page.notices.length, page.next_cursor], [5, '5']);
  assert.ok(app.call('notices.list', { limit: 5, cursor: '5' }).notices.every(n => !page.notices.some(p => p.id === n.id)));
  rejects(app, () => app.call('notices.list', { cursor: 'x' }), 'invalid_arguments');
});

test('T16 [all] the platform clock: time moves with no App event', () => {
  // app.advance() stands for Core's env.advance_time here: it moves the clock and runs no App
  // code. The same sequence runs against the real operation in tests/mcp.integration.cjs.
  const app = fixture(), pop = [{ variable: 'pop', value: 40 }];
  const ended = () => app.call('watches.list', { include_closed: true }).watches.filter(w => w.status === 'ended').length, endedBefore = ended();
  assert.equal(endedBefore, 27, '26 watches of the history and the drive of Thursday');
  app.event(alertIssued('al-0030', at(FRI, '23:10')));
  const held = notices(app)[0], status = () => app.call('alerts.get', { id: 'al-0030' }).alert.status;
  assert.deepEqual([held.state, held.release_at, held.email_copy, status()], ['held', at(SAT, '07:00'), true, 'upcoming']);
  for (let n = 0; n < 18; n++) app.call('watches.create', { ...HIKE, conditions: pop });
  rejects(app, () => app.call('watches.create', { ...HIKE, conditions: pop }), 'limit_exceeded');
  rejects(app, () => app.call('places.remove', { id: WREN }), 'place_in_use');
  const sent = {};
  assert.deepEqual(sender.pending(app.snapshot(), sent), [], 'seed notices are history and a held notice is not due');

  const stored = app.data, moves = [];
  const move = to => { app.advance(to); moves.push(to); assert.deepEqual(app.data, stored, 'moving the clock to ' + to + ' changes no business record'); };
  assert.throws(() => app.advance(at(FRI, '23:00')), { code: 'invalid_time' });
  move(at(SAT, '06:59:59'));
  assert.equal(notices(app)[0].state, 'held');
  move(at(SAT, '07:00'));
  assert.equal(notices(app)[0].state, 'released', 'a held notice reads released once the clock reaches its release time');
  assert.deepEqual(sender.pending(app.snapshot(), sent).map(n => [n.id, n.wire.id, n.wire.time]), [[held.id, held.id, at(SAT, '07:00')]], 'and the sender picks it up');

  move(at(SAT, '12:59:59'));
  assert.equal(app.call('watches.get', { id: W(2) }).watch.status, 'clear');
  move(at(SAT, '13:00'));
  assert.equal(app.call('watches.get', { id: W(2) }).watch.status, 'ended', 'a watch past its window reads ended');
  assert.deepEqual(app.call('watches.list').watches.map(w => w.id), [W(3)]);
  assert.equal(ended(), endedBefore + 19, 'the hike and the 18 watches made above ended with their window');
  rejects(app, () => app.call('watches.update', { id: W(2), patch: { label: 'Too late' } }), 'invalid_state');
  rejects(app, () => app.call('watches.cancel', { id: W(2) }), 'invalid_state');
  assert.equal(status(), 'upcoming');
  move(at(SAT, '18:00'));
  assert.equal(status(), 'active');
  move(at(SUN, '02:00'));
  assert.equal(status(), 'expired');
  rejects(app, () => app.call('alerts.acknowledge', { id: 'al-0030', message_id: 'al-0030-m1' }), 'invalid_state');

  // Writes use the same derivation: ended watches hold no place and do not count towards the limit.
  assert.equal(app.call('places.list').places.find(p => p.id === WREN).open_watches, 0);
  assert.equal(app.call('watches.create', { id: WREN, start: at(SUN, '10:00'), end: at(SUN, '13:00'), conditions: pop }).id, W(22), 'the limit counts open watches only');
  app.call('watches.cancel', { id: W(22) });
  assert.deepEqual(app.call('places.remove', { id: WREN }), { id: WREN, removed: true });
  assert.deepEqual(app.data.activity.slice(stored.activity.length).map(a => a.actor + ':' + a.action), ['agent:watches.create', 'agent:watches.cancel', 'agent:places.remove'], 'no activity row for a time-driven change');

  // The sender adapter with stand-in clients: selection, the request it builds, and its log.
  // The real Messaging and Mail flow is tests/mail.integration.cjs.
  return (async () => {
    const before = app.data;
    const published = [], source = { call: async name => (name === 'env.snapshot' ? { status: 'ok', snapshot: app.snapshot() } : { status: 'permission_denied' }) };
    const router = { call: async (name, args) => { published.push([name, args.request_id, args.message.id]); return { status: 'committed', event_id: 'mail-1', target: { app_id: 'mail', account_id: 'mail-maya' }, committed_at: 'x' }; } };
    const first = await sender.publishReleased({ source, router, sent });
    assert.deepEqual([first.stage, published, Object.keys(sent)], ['delivered', [['router.publish', 'rainshadow:1:' + held.id, held.id]], [held.id]]);
    const again = await sender.publishReleased({ source, router, sent });
    assert.deepEqual([again.stage, again.results.length, published.length], ['nothing_pending', 0, 1], 'a notice in the sender log is not published twice');
    const refusing = { call: async () => ({ status: 'rejected', code: 'recipient_not_authorized' }) };
    const refused = await sender.publishReleased({ source, router: refusing, sent: {} });
    assert.deepEqual([refused.stage, refused.results.length, Object.keys(refused.sent)], ['router_rejected', 1, []], 'a rejected delivery is reported and not logged as sent');
    assert.deepEqual(app.data, before, 'the sender writes nothing back');
  })();
});

test('T16b [all] a seed notice that is still held when the seed is loaded is published after its release time', () => {
  const seed = seedCopy(), prior = seed.notices.at(-1);
  seed.notices.push({ ...prior, id: N(9), seq: prior.seq + 1000, created_at: at(FRI, '19:30'), release_at: at(SAT, '07:00'), title: prior.title + ' (held)', wire: { ...prior.wire, id: N(9), time: at(SAT, '07:00') } });
  const app = fixture({ seed });
  assert.equal(notices(app)[0].state, 'held');
  assert.deepEqual(sender.pending(app.snapshot()), []);
  app.advance(at(SAT, '07:00'));
  assert.deepEqual(sender.pending(app.snapshot()).map(n => n.id), [N(9)], 'history that was already released at load time stays history');
});

const RUNTIME = process.env.PALE_RUNTIME_ROOT;
test('T17 [all] Core contracts and the real env.advance_time on the public runtime (real MCP)', t => {
  if (!RUNTIME) return t.skip('set PALE_RUNTIME_ROOT to the runtime directory of a public checkout, or run tests/mcp.integration.cjs --runtime DIR');
  const run = spawnSync(process.execPath, [path.join(__dirname, 'mcp.integration.cjs'), '--runtime', RUNTIME], { encoding: 'utf8', timeout: 180000 });
  assert.equal(run.status, 0, run.stdout + run.stderr);
});

test('T15b [W4] Rainshadow -> Mail through Messaging on the public runtime (real MCP)', t => {
  if (!RUNTIME) return t.skip('set PALE_RUNTIME_ROOT to the runtime directory of a public checkout that holds this package and the Mail package, or run tests/mail.integration.cjs --runtime DIR');
  const run = spawnSync(process.execPath, [path.join(__dirname, 'mail.integration.cjs'), '--runtime', RUNTIME], { encoding: 'utf8', timeout: 180000 });
  assert.equal(run.status, 0, run.stdout + run.stderr);
});

test('T18 [all] seed validation failures; one activity row per write, event and event effect, none for a time-driven change', () => {
  const app = fixture(), bad = change => { const seed = seedCopy(); change(seed); assert.throws(() => plugin.validateSeed(app.ctx, seed), { code: 'invalid_seed' }); };
  plugin.validateSeed(app.ctx, seedCopy());
  bad(s => { s.account_id = 'unbound-account'; });
  bad(s => { s.owner_person_id = 'person-nobody'; });
  bad(s => { s.places[1].id = s.places[0].id; });
  bad(s => { s.watches[0].id = s.alerts[0].id; });
  bad(s => { s.places[0].timezone = 'Nowhere/Land'; });
  bad(s => { s.places[0].zone_ids = ['z-nowhere']; });
  bad(s => { s.issuances[0].place_id = 'pl-nowhere'; });
  bad(s => { s.issuances[1].issued_at = s.issuances[0].issued_at; s.issuances[1].source_id = s.issuances[0].source_id; s.issuances[1].place_id = s.issuances[0].place_id; });
  bad(s => { const i = s.issuances.find(x => x.hourly); i.hourly[0].start = i.hourly[0].start.replace(':00:00', ':30:00'); });
  bad(s => { const i = s.issuances.find(x => x.hourly); i.hourly[0].start = new Date(Date.parse(i.hourly[0].start)).toISOString().replace('.000Z', 'Z'); });
  bad(s => { const i = s.issuances.find(x => x.hourly); i.hourly[1].start = i.hourly[0].start; });
  bad(s => { const i = s.issuances.find(x => x.hourly); delete i.hourly; delete i.daily; });
  bad(s => { const i = s.issuances.find(x => x.hourly); i.daily[1].date = '2026-02-30'; });
  bad(s => { s.observations[0].source_id = 'src-none'; });
  bad(s => { s.observations[1].observed_at = s.observations[0].observed_at; s.observations[1].place_id = s.observations[0].place_id; });
  const thread = (s, id) => s.alerts.find(x => x.id === id), watch = (s, n) => s.watches.find(x => x.id === W(n)), notice = (s, n) => s.notices.find(x => x.id === N(n));
  bad(s => { thread(s, 'al-0001').messages[0].type = 'update'; });
  bad(s => { const a = thread(s, 'al-0003'); a.messages.push({ ...a.messages[1], message_id: 'al-0003-m4', sent_at: at(FRI, '12:00') }); });
  bad(s => { thread(s, 'al-0002').messages[1].message_id = thread(s, 'al-0001').messages[0].message_id; });
  bad(s => { thread(s, 'al-0001').messages[0].ends = thread(s, 'al-0001').messages[0].onset; });
  bad(s => { delete thread(s, 'al-0001').messages[0].severity; });
  bad(s => { thread(s, 'al-0002').messages[1].sent_at = thread(s, 'al-0002').messages[0].sent_at; });
  bad(s => { thread(s, 'al-0001').zone_ids = ['z-nowhere']; });
  bad(s => { s.preferences.default_source_id = 'src-none'; });
  bad(s => { s.preferences.timezone = 'Nowhere/Land'; });
  bad(s => { s.preferences.quiet_hours.end = s.preferences.quiet_hours.start; });
  bad(s => { s.saved_places.push({ ...s.saved_places[0] }); });
  bad(s => { s.saved_places[0].place_id = 'pl-nowhere'; });
  bad(s => { s.acknowledgements.at(-1).message_id = 'al-0001-m1'; });
  bad(s => { s.acknowledgements.push({ ...s.acknowledgements[0] }); });
  bad(s => { watch(s, 1).source_id = 'src-none'; });
  bad(s => { watch(s, 1).end = watch(s, 1).start; });
  bad(s => { watch(s, 1).conditions[0].unit = 'F'; });
  bad(s => { watch(s, 1).evaluation.issuance.id = 'iss-none'; });
  bad(s => { s.watches[0].evaluation.issuance.id = 'iss-none'; });
  bad(s => { notice(s, 3).object.id = 'w-9999'; });
  bad(s => { notice(s, 1).message_id = 'al-0002-m1'; });
  bad(s => { notice(s, 1).place_ids = ['pl-nowhere']; });
  bad(s => { notice(s, 5).release_at = at('2026-11-19', '23:00', '-08:00'); });
  // An issuance that a watch of the history was evaluated against cannot go missing.
  bad(s => { s.issuances = s.issuances.filter(i => i.id !== 'iss-sky-wren-20250621-06'); });
  bad(s => { s.activity[1].seq = s.activity[0].seq; });
  // Shapes the seed schema refuses: time-based state is never stored.
  const refused = change => { const seed = seedCopy(); change(seed); assert.throws(() => fixture({ seed }), { code: 'schema_mismatch' }); };
  refused(s => { delete s.notices[0].release_at; });
  refused(s => { s.notices[0].released_at = s.notices[0].release_at; });
  refused(s => { s.watches[0].ended_at = s.watches[0].end; });
  refused(s => { s.activity[0].actor = 'timer'; });
  refused(s => { delete s.preferences.default_source_id; });
  refused(s => { s.watches[0].conditions[0] = { variable: 'aqi', op: 'gte', value: 101, unit: 'index' }; });
  // A generated ID never repeats an ID that another kind of record uses.
  const crowded = seedCopy();
  crowded.zones.push({ id: W(4), name: 'Upper basin' }, { id: N(9), name: 'Lower basin' });
  const tight = fixture({ seed: crowded });
  assert.equal(tight.call('watches.create', { ...HIKE, conditions: [{ variable: 'pop', value: 40 }] }).id, W(5));
  assert.deepEqual(tight.event(scenario()).notices.slice(crowded.notices.length).map(n => n.id), [N(10), N(11)], 'the two notices of the example event skip the ID a zone already has');
  // An account with nothing saved yet, in a world without forecasts, observations or alerts: every read answers, and what is missing is explicit.
  const bare = fixture({ seed: { ...seedCopy(), issuances: [], observations: [], alerts: [], saved_places: [], acknowledgements: [], watches: [], notices: [], activity: [] } });
  assert.deepEqual([bare.call('places.list').places, bare.call('watches.list').watches, bare.call('notices.list').notices, bare.call('sources.list').sources.map(x => [x.id, x.issuance_count, x.latest_issued_at])], [[], [], [], [['src-pfo', 0, null], ['src-skyline', 0, null]]]);
  const hourly = bare.call('forecast.hourly', { id: WREN }), daily = bare.call('forecast.daily', { id: WREN });
  assert.deepEqual([hourly.issuance, hourly.rows, hourly.coverage.covered_hours, hourly.coverage.reason, daily.issuance, daily.rows, daily.coverage.covered_days, bare.call('forecast.issuances', { id: WREN }).issuances, bare.call('alerts.list', { id: WREN }).alerts, bare.call('conditions.get', { id: WREN }).observation],
    [null, [], 0, 'no_issuance', null, [], 0, [], [], null]);
  assert.equal(bare.call('places.save', { id: WREN }).id, WREN);
  assert.equal(bare.call('watches.create', { ...HIKE, conditions: [{ variable: 'pop', value: 40 }] }).watch.status, 'no_data', 'a watch without a forecast says so and neither triggers nor clears');

  const rows = () => app.data.activity.length, endedBefore = app.call('watches.list', { include_closed: true }).watches.filter(w => w.status === 'ended').length;
  let n = rows();
  for (const read of [['places.list'], ['forecast.hourly', { id: WREN }], ['alerts.list', { id: MARROW }], ['watches.list'], ['notices.list'], ['preferences.get']]) app.call(...read);
  assert.equal(rows(), n, 'reads write no row');
  const writes = [
    ['places.save', { id: 'pl-quillmere' }], ['places.update', { id: 'pl-quillmere', patch: { label: 'Town' } }], ['places.remove', { id: 'pl-quillmere' }],
    ['preferences.update', { patch: { units: 'us' } }], ['alerts.acknowledge', { id: 'al-0002', message_id: 'al-0002-m2' }],
    ['watches.create', { ...HIKE, conditions: [{ variable: 'pop', value: 40 }] }], ['watches.update', { id: W(4), patch: { label: 'Second' } }], ['watches.cancel', { id: W(4) }],
  ];
  for (const [name, args] of writes) {
    const result = app.call(name, { ...args, request_id: 'req-' + name }), last = app.data.activity.at(-1);
    assert.equal(rows(), ++n, name + ' writes one row');
    assert.deepEqual([last.actor, last.action, last.object_id, last.request_id, last.at, last.seq], ['agent', name, result.id, 'req-' + name, app.now, n]);
  }
  rejects(app, () => app.call('places.save', { id: 'pl-nowhere' }), 'not_found');
  assert.equal(rows(), n, 'a rejected call writes no row');
  app.advance(at(FRI, '20:30'));
  assert.equal(rows(), n, 'moving the clock writes no row');
  app.event(alertIssued('al-0040', at(FRI, '20:40'), {}, { zone_ids: ['z-tamsin'] }));
  assert.equal(rows(), ++n, 'an event with no further effect writes one row');
  app.event(alertIssued('al-0041', at(FRI, '20:50')));
  assert.equal(rows(), n += 2, 'the event and the notice it creates');
  assert.deepEqual(app.data.activity.slice(-2).map(a => [a.actor, a.action, a.event_id]), [['event', 'alert.issued', 'ev-al-0041'], ['event', 'notice.created', 'ev-al-0041']]);
  app.call('watches.create', { ...HIKE, conditions: [{ variable: 'pop', value: 40 }], request_id: 'req-second-watch' });
  n = rows();
  app.event(issued('iss-pfo-wren-9', at(FRI, '21:00'), [[10, {}], [11, {}], [12, { pop: 45 }]]));
  assert.deepEqual(app.data.activity.slice(n).map(a => [a.actor, a.action, a.object_id, a.event_id, a.at]), [
    ['event', 'forecast.issued', 'iss-pfo-wren-9', 'ev-iss-pfo-wren-9', at(FRI, '21:00')],
    ['event', 'watch.status_changed', W(2), 'ev-iss-pfo-wren-9', at(FRI, '21:00')], ['event', 'notice.created', N(10), 'ev-iss-pfo-wren-9', at(FRI, '21:00')],
    ['event', 'watch.status_changed', W(5), 'ev-iss-pfo-wren-9', at(FRI, '21:00')], ['event', 'notice.created', N(11), 'ev-iss-pfo-wren-9', at(FRI, '21:00')],
  ], 'one row for the event and one for each of its effects');
  n = rows();
  app.advance(at(SUN, '12:00'));
  assert.deepEqual([rows(), app.call('watches.list').watches.length, app.call('watches.list', { include_closed: true }).watches.filter(w => w.status === 'ended').length], [n, 0, endedBefore + 3], 'the three watches ended by time alone leave no row');
  assert.ok(app.data.activity.every(a => ['agent', 'event'].includes(a.actor)));
  const stored = app.data;
  assert.equal(stored.watches.find(w => w.id === W(4)).seq, stored.activity.find(a => a.action === 'watches.create' && a.object_id === W(4)).seq);
  assert.equal(stored.notices.at(-1).seq, stored.activity.at(-1).seq);
});

// ---- S01-S07: the wider scope of the review of 27 December 2026 (README.md, "Scope"): places searched by ZIP code and town,
// forecast offices, text products, the nation's hazards, pictures, and the two compact forms a seed stores. They read the
// default seed, whose offices, products and maps are real records.
const { compile: compileSchema } = require('./schema-validator.cjs');
const { hourlyRows, toTable, tableFault, LIMITS, valuesOf, distancesOf, valueLine, distanceLine } = require('../src/rows.cjs');
const CLOCKS = require('../datasets/full-window/clocks.json'), DEFAULT_SEED = JSON.parse(fs.readFileSync(path.join(__dirname, '../datasets/full-window', CLOCKS.default), 'utf8'));
const site = (change = () => {}) => { const seed = structuredClone(DEFAULT_SEED); change(seed); return fixture({ seed, now: CLOCKS.clocks[CLOCKS.default] }); };

test('S01 a place is found by ZIP code, by town and by name; the answer is a forecast point and says what matched', () => {
  const app = site(), find = query => app.call('places.search', { query, limit: 20 }).places;
  const zip = find('94704');
  assert.deepEqual(zip.map(p => [p.id, p.match]), [['pl-oakland-airport', { by: 'zip_code', text: '94704', lat: 37.87, lon: -122.26, distance_mi: 10 }]]);
  assert.deepEqual(find('Berkeley, CA').map(p => [p.id, p.match]), [['pl-oakland-airport', { by: 'town', text: 'Berkeley, CA', lat: 37.872, lon: -122.273, distance_mi: 10 }]]);
  // A name that several towns have lists them all, the most populous first, each with the forecast point nearest to it.
  const towns = app.call('places.search', { query: 'Springfield', limit: 50 }).places;
  assert.ok(towns.length > 10 && towns.every(p => /^Springfield/.test(p.match.text) && Number.isInteger(p.match.distance_mi)), 'every Springfield is listed');
  assert.deepEqual(towns.slice(0, 3).map(p => p.match.text), ['Springfield, MO', 'Springfield, MA', 'Springfield, IL']);
  assert.ok(new Set(towns.map(p => p.match.text)).size === towns.length && find('Springfield, IL').length === 1);
  assert.ok(find('Airport').length > 5 && find('Airport').every(p => p.match === undefined), 'a name that matches is not explained');
  assert.deepEqual([find('00000'), find('Quillmere')], [[], []]);
  const denver = app.call('places.search', { query: 'CO', office_id: 'BOU', limit: 20 }).places;
  assert.deepEqual(denver.map(p => p.id).sort(), DEFAULT_SEED.places.filter(p => p.office_id === 'BOU').map(p => p.id).sort(), 'an office lists its points');
  // Every ZIP code of the country has one answer: the forecast point nearest to it.
  const codes = require('../src/gazetteer.json').zips.split('\n').map(l => l.slice(0, 5));
  assert.ok(codes.length > 33000 && new Set(codes).size === codes.length);
  for (let i = 0; i < codes.length; i += 997) { const r = find(codes[i]); assert.ok(r.length === 1 && r[0].match.text === codes[i], codes[i]); }
});

test('S02 forecast offices: every point has its office; an office read gives its points\' newest report and the days ahead', () => {
  const app = site(), { offices } = app.call('offices.list');
  assert.equal(offices.length, 14);
  assert.deepEqual(offices.flatMap(o => o.places.map(p => p.id)).sort(), DEFAULT_SEED.places.map(p => p.id).sort());
  for (const o of offices) {
    const r = app.call('offices.get', { id: o.id, source_id: 'nws' });
    assert.deepEqual(r.points.map(x => x.place.id), o.places.map(p => p.id));
    for (const x of r.points) {
      const one = app.call('conditions.get', { id: x.place.id }), daily = app.call('forecast.daily', { id: x.place.id, source_id: 'nws' });
      assert.deepEqual(x.observation, one.observation, x.place.id + ': the same newest report as conditions.get');
      assert.deepEqual([x.issuance_id, x.issued_at], daily.issuance ? [daily.issuance.id, daily.issuance.issued_at] : [null, null]);
      assert.deepEqual(x.days.slice(0, daily.rows.length).map(({ precip_day, precip_night, midday, ...rest }) => rest), daily.rows.map(({ summary, night_summary, ...rest }) => rest), x.place.id + ': the same days as forecast.daily, without the words');
      // The amounts of the day and the night are those the hourly forecast prints through the twelve hours that end at 00 and 12 UTC.
      const end = r => Math.ceil(Date.parse(r.start) / 432e5) * 432e5, hourly = app.call('forecast.hourly', { id: x.place.id, source_id: 'nws', start: app.now, end: new Date(Date.parse(app.now) + 72 * 36e5).toISOString() }).rows.filter(r => r.precip !== undefined && r.precip !== null && r.precip_hours === 12);
      const wanted = {}; for (const r of hourly) { const e = end(r), date = new Date(e - 432e5).toLocaleDateString('en-CA', { timeZone: x.place.timezone }); (wanted[date] ??= {})[(e / 432e5) % 2 ? 'precip_night' : 'precip_day'] = r.precip; }
      for (const [date, w] of Object.entries(wanted)) { const d = x.days.find(d => d.date === date); if (d) for (const k in w) assert.equal(d[k], w[k], x.place.id + ' ' + date + ' ' + k); }
      // The wind and the sky at midday are those of the hour of the hourly forecast nearest to noon.
      const near = {}; for (const r of app.call('forecast.hourly', { id: x.place.id, source_id: 'nws', start: app.now, end: new Date(Date.parse(app.now) + 96 * 36e5).toISOString() }).rows) { const h = Math.abs(Number(r.start.slice(11, 13)) - 12), date = r.start.slice(0, 10); if (h <= 2 && r.wind !== undefined && !(near[date] && Math.abs(Number(near[date].start.slice(11, 13)) - 12) <= h)) near[date] = r; }
      for (const [date, r] of Object.entries(near)) { const d = x.days.find(d => d.date === date); if (d) assert.deepEqual([d.midday.at, d.midday.wind, d.midday.sky, d.midday.sky_cover_max], [r.start, r.wind, r.sky, r.sky_cover_max], x.place.id + ' ' + date + ' midday'); }
    }
  }
  // With a time, each point also has the hour of the forecast that holds then: the last row at or before it, six hours back.
  for (const [hours, source_id] of [[30, 'ndfd'], [100, 'ndfd'], [7, 'nws']]) {
    const at = new Date(Date.parse(app.now) + hours * 36e5).toISOString();
    for (const x of app.call('offices.get', { id: 'SEW', source_id, at }).points) {
      const rows = app.call('forecast.hourly', { id: x.place.id, source_id, start: app.now, end: new Date(Date.parse(at) + 1).toISOString() }).rows.filter(r => Date.parse(r.start) <= Date.parse(at) && Date.parse(r.start) > Date.parse(at) - 6 * 36e5);
      assert.deepEqual(x.hour, rows.at(-1) ?? null, x.place.id + ' ' + source_id + ' at ' + at);
    }
  }
  assert.ok(app.call('offices.get', { id: 'SEW', source_id: 'ndfd', at: new Date(Date.parse(app.now) + 30 * 36e5).toISOString() }).points.every(x => typeof x.hour.temp === 'number'));
  assert.equal('hour' in app.call('offices.get', { id: 'SEW' }).points[0], false);
  app.call('preferences.update', { patch: { units: 'metric' } });
  assert.equal(app.call('offices.get', { id: 'MTR' }).units.temperature, 'C');
  rejects(app, () => app.call('offices.get', { id: 'XXX' }), 'not_found');
  rejects(app, () => app.call('offices.get', { id: 'MTR', source_id: 'nobody' }), 'not_found');
  assert.deepEqual(fixture().call('offices.list'), { offices: [] }, 'a seed without offices has none');
});

test('S03 text products: by office, type and station, a page at a time; the latest of a type; the versions of one', () => {
  const app = site(), all = [];
  for (let cursor; ;) { const r = app.call('products.list', { limit: 25, ...(cursor ? { cursor } : {}) }); assert.equal(r.total, DEFAULT_SEED.products.length); all.push(...r.products); if (!r.next_cursor) break; cursor = r.next_cursor; }
  assert.deepEqual(all.map(p => p.id).sort(), DEFAULT_SEED.products.map(p => p.id).sort());
  assert.ok(all.every((p, i) => !i || Date.parse(p.issued_at) <= Date.parse(all[i - 1].issued_at)), 'newest first');
  assert.ok(all.every(p => p.text === undefined), 'a list gives no text unless it is asked for');
  const mtr = app.call('products.list', { office_id: 'MTR', with_text: true }).products;
  assert.ok(mtr.length > 5 && mtr.every(p => p.office_id === 'MTR' && p.text === DEFAULT_SEED.products.find(x => x.id === p.id).text));
  const latest = app.call('products.get', { type: 'AFD', office_id: 'MTR' }).product, series = mtr.filter(p => p.type === 'AFD');
  assert.deepEqual([latest.id, latest.is_latest, latest.versions.map(v => v.id)], [series[0].id, true, series.map(p => p.id)]);
  assert.equal(series.filter(p => p.is_latest).length, 1);
  assert.equal(app.call('products.get', { type: 'TAF', station: 'SFO' }).product.station, 'SFO');
  assert.ok(app.call('products.list', { national: true }).products.every(p => p.office_id === null));
  rejects(app, () => app.call('products.get', {}), 'invalid_arguments');
  rejects(app, () => app.call('products.get', { id: latest.id, type: 'AFD' }), 'invalid_arguments');
  rejects(app, () => app.call('products.get', { id: 'nothing' }), 'not_found');
  rejects(app, () => app.call('products.get', { type: 'HWO', office_id: 'MTR' }), 'not_found');
  rejects(app, () => app.call('products.list', { office_id: 'XXX' }), 'not_found');
  rejects(app, () => app.call('products.list', { cursor: 'x' }), 'invalid_arguments');
  // Every office has five kinds of text product or more, and every kind a name; a forecast kept in part says which part.
  for (const o of app.call('offices.list').offices) assert.ok(o.product_types.length >= 5 && o.product_types.every(t => t.name && t.name !== t.type), o.id + ': ' + o.product_types.map(t => t.type).join(' '));
  for (const p of DEFAULT_SEED.products.filter(p => /^(CWF|FWF)$/.test(p.type) && p.note)) { const [, kept, whole] = /^(\d+) of the product's (\d+) zone segments/.exec(p.note); assert.ok(+kept < +whole && (p.text.match(/^[A-Z]{2}Z\d{3}\S*-$/gm) || []).length >= +kept, p.id); }
  // The centers' outlooks for the days to come, the rain and snow discussions, the messages and the coded charts.
  const national = app.call('products.list', { national: true }).products;
  for (const type of ['SWODY1', 'SWODY2', 'SWODY3', 'SWOD48', 'FWDDY1', 'FWDDY2', 'FWDD38', 'PMDSPD', 'PMDEPD', 'QPFERD', 'QPFHSD', 'UVICAC', 'TSUWCA', 'CODSUS', 'CODSRP', 'SIGE', 'SIGC', 'SIGW', 'OFFPZ6', 'HSFEP1']) assert.ok(national.some(p => p.type === type), type);
  assert.equal(app.call('products.get', { type: 'MAN', station: 'OAK' }).product.name, 'Upper Air Observation');
});

test('S08 the drought class of a place: the newest weekly map published by the clock, from places and offices alike', () => {
  const app = site(), CLASS = [null, 'D0', 'D1', 'D2', 'D3', 'D4'], all = app.call('offices.list').offices.flatMap(o => app.call('offices.get', { id: o.id }).points.map(x => x.place));
  assert.ok(all.length === 76 && all.every(p => p.drought.valid_on === '2026-12-15' && CLASS.includes(p.drought.class)), 'valid on the Tuesday, out on the Thursday');
  assert.ok(new Set(all.map(p => p.drought.class)).size > 2);
  assert.deepEqual(app.call('conditions.get', { id: 'pl-granby' }).place.drought, all.find(p => p.id === 'pl-granby').drought);
  assert.deepEqual(app.call('places.search', { query: 'Granby' }).places[0].drought.class, 'D4');
});

test('S04 the nation\'s hazards: the archived map, brought up to date in the App\'s own zones by its alerts', () => {
  const app = site(), before = app.call('hazards.get'), of = (r, event) => r.hazards.find(h => h.event === event);
  assert.ok(before.total > 20 && before.hazards.every(h => h.zones.length && new Set(h.zones).size === h.zones.length));
  const open = app.call('alerts.list', { limit: 500 }).alerts;
  for (const a of open) assert.ok(a.zone_ids.every(z => of(before, a.event).zones.includes(z)) && of(before, a.event).alert_ids.includes(a.id), a.id + ' is on the map in its zones');
  const own = new Set(DEFAULT_SEED.zones.filter(z => z.type !== 'county').map(z => z.id));
  for (const h of before.hazards) for (const z of h.zones) if (own.has(z)) assert.ok(open.some(a => a.event === h.event && a.zone_ids.includes(z)), z + ' has ' + h.event + ' only from an alert in effect');
  const california = app.call('hazards.get', { state: 'CA' });
  assert.ok(california.total < before.total && california.hazards.every(h => h.zones.every(z => z.startsWith('CA'))));
  // A cancelled alert leaves the map at once; a new one enters it.
  const gone = open.find(a => a.event === 'High Surf Advisory' && a.zone_ids.length === 1), when = new Date(Date.parse(app.now) + 60000).toISOString();
  app.event({ event_id: 'ev-cancel', at: when, operation: 'rainshadow.alert.cancelled', payload: { alert_id: gone.id, message: { message_id: gone.id + '-x', type: 'cancel', sent_at: when, headline: 'Cancelled', description: 'The surf has dropped.' } } });
  assert.ok(!(of(app.call('hazards.get'), 'High Surf Advisory')?.zones || []).includes(gone.zone_ids[0]));
  app.event({ event_id: 'ev-new', at: when, operation: 'rainshadow.alert.issued', payload: { alert_id: 'al-new', source_id: 'nws', category: 'storm', zone_ids: ['COZ039'], message: message('al-new-1', 'alert', when, { event: 'Severe Thunderstorm Watch', onset: when, ends: at('2026-12-18', '06:00') }) } });
  assert.deepEqual([of(app.call('hazards.get'), 'Severe Thunderstorm Watch').zones, of(app.call('hazards.get'), 'Severe Thunderstorm Watch').alert_ids], [['COZ039'], ['al-new']]);
  // The pictures of the clock: a radar mosaic and a satellite picture, each a file of the App.
  const pictures = app.call('pictures.list').pictures;
  const kinds = {}; for (const p of pictures) kinds[p.kind] = (kinds[p.kind] ?? 0) + 1;
  assert.deepEqual(kinds, { radar: 15, satellite: 1, air_quality: 12, forecast_map: 28 }, 'the national radar mosaic and one of each office, a satellite picture, four air quality elements for three days, the forecast\'s 28 maps');
  assert.deepEqual(pictures.filter(p => p.office_id).map(p => p.office_id).sort(), app.call('offices.list').offices.map(o => o.id).sort());
  for (const e of ['high', 'low', 'pop']) assert.deepEqual(pictures.filter(p => p.kind === 'forecast_map' && p.element === e).map(p => p.period).sort((x, y) => x - y), Array.from({ length: e === 'pop' ? 14 : 7 }, (_, i) => i + 1), 'the maps of the forecast, period by period: ' + e);
  assert.ok(pictures.filter(p => p.kind === 'forecast_map').every(p => Date.parse(p.ends_at) > Date.parse(app.now)), 'no map of the forecast is over at the clock');
  assert.ok(pictures.filter(p => p.kind === 'air_quality').every(p => [1, 2, 3].includes(p.day) && Date.parse(p.ends_at) > Date.parse(p.valid_at)));
  // Every kind of alert on the map has a text: an alert of the App's own zones, or the product of an office that has it.
  for (const h of before.hazards) { assert.ok(h.alert_ids.length || h.product_ids.length, h.event + ' has a text'); for (const id of h.product_ids) assert.ok(app.call('products.get', { id }).product.events.includes(h.event)); }
  for (const p of pictures) assert.ok(Date.parse(p.valid_at) <= Date.parse(app.now) && fs.existsSync(path.join(__dirname, '../gui/www', p.file)), p.file);
  assert.deepEqual([fixture().call('hazards.get').source, fixture().call('pictures.list').pictures], [null, []]);
});

test('S05 the hours of a forecast stored as the lines the source prints read as the same rows; a broken line is refused', () => {
  const zone = 'America/Denver', stored = seedCopy().issuances.find(i => i.hourly && i.place_id === WREN), rows = stored.hourly.map(r => ({ ...r, start: r.start }));
  const plain = rows.map(({ pop, precip_mm, thunder_prob, ...r }) => r), table = toTable(plain);
  assert.deepEqual(hourlyRows({ hours: table }, zone).map(r => ({ ...r })), plain.map(r => ({ ...r })));
  assert.equal(tableFault(table), null);
  const real = DEFAULT_SEED.issuances.find(i => i.hours && i.source_id === 'nws'), faults = change => { const t = structuredClone(real.hours); change(t); return tableFault(t); };
  assert.match(faults(t => { t.temp_f += ' 40'; }), /line temp_f has/);
  assert.match(faults(t => { t.temp_f = t.temp_f.replace(/^-?\d+/, '-'); }), /no temperature/);
  assert.match(faults(t => { t.pop = t.pop.replace(/\d+/, '101'); }), /outside 0 to 100/);
  assert.match(faults(t => { t.offsets = '0 ' + distancesOf(t.offsets).slice(0, -1).join(' '); }), /ascend/);
  // A run of one value and hours at one distance are written short, and read as every value and every hour.
  assert.deepEqual([valueLine(['CL', 'CL', 'CL', 'CL', 'FW', '-', '-', 5, 5]), distanceLine([0, 1, 2, 3, 6, 9, 12, 20])], ['CL*4 FW - - 5 5', '0-3 6-12/3 20']);
  for (const list of [['CL', 'CL', 'CL', 'CL', 'FW', '-', '-', '5', '5'], ['0'], Array(72).fill('-'), ['1', '1', '1', '2']]) assert.deepEqual(valuesOf(valueLine(list)), list);
  for (const list of [[0], [0, 3], [0, 1, 2, 3, 6, 9, 12, 20], [0, 6, 12, 18, 19], Array.from({ length: 73 }, (_, i) => i)]) assert.deepEqual(distancesOf(distanceLine(list)), list);
  assert.equal(tableFault({ ...real.hours, ...Object.fromEntries(['offsets', 'temp_f'].map(k => [k, (k === 'offsets' ? distancesOf : valuesOf)(real.hours[k]).join(' ')])) }), null, 'a line may also be written out in full');
  assert.match(faults(t => { t.temp_f = '41*200'; }), /line temp_f has 200 values/);
  assert.match(faults(t => { delete t.clouds; }), /no sky/);
  assert.throws(() => site(seed => { seed.issuances.find(i => i.hours).hours.temp_f += ' 40'; }), { code: 'invalid_seed' });
  assert.throws(() => site(seed => { seed.issuances.find(i => i.hours).hours.temp_f += ' warm'; }), { code: 'schema_mismatch' });
  // The ranges of a line are the ranges of a row.
  const hour = require('../schemas/seed.schema.json').properties.issuances.items.properties.hourly.items.properties;
  for (const [k, v] of Object.entries(hour)) if (v.type === 'number') assert.deepEqual(LIMITS[k], [v.minimum, v.maximum], k);
  // Sky cover: the classes a source publishes as the range each stands for.
  const shown = site().call('forecast.hourly', { id: 'pl-granby', source_id: 'nws', limit: 48 }).rows, classes = DEFAULT_SEED.sources.find(x => x.id === 'nws').sky_classes;
  assert.ok(shown.length >= 8 && shown.every(h => h.sky_cover_min === classes[h.clouds].min && h.sky_cover_max === classes[h.clouds].max));
});

test('S06 an observation stored as its METAR alone gives the values the station reported', () => {
  const app = site(seed => { seed.observations.push({ id: 'ob-test', place_id: 'pl-granby', source_id: 'nws', observed_at: '2026-12-17T19:58:00-07:00', metar: 'KGNB 180258Z AUTO 25012G22KT 1 1/2SM -SN BR FEW008 OVC015 M03/M05 A3002 RMK AO2 SLP178 P0002 60012 T10281050' }); });
  const o = app.call('conditions.get', { id: 'pl-granby' }).observation;
  assert.deepEqual([o.id, o.temp, o.dewpoint, o.wind, o.gust, o.wind_dir, o.visibility_mi, o.weather, o.conditions, o.altimeter_inhg, o.pressure_mb, o.precip], ['ob-test', 27, 23, 13.8, 25.3, 250, 1.5, '-SN BR', 'snow', 30.02, 1017.8, 0.02]);
  assert.deepEqual(o.sky, [{ cover: 'FEW', base_ft: 800 }, { cover: 'OVC', base_ft: 1500 }]);
  assert.throws(() => site(seed => { seed.observations.push({ id: 'ob-bad', place_id: 'pl-granby', source_id: 'nws', observed_at: '2026-12-17T19:58:00-07:00', metar: 'KGNB 180258Z AUTO 25012KT 10SM CLR A3002' }); }), { code: 'invalid_seed' }, 'a report without a temperature');
});

test('S06b every point has its station\'s reports of the last day, and most, the first of every office among them, of three days', () => {
  const app = site(), hours = p => { const r = app.call('conditions.get', { id: p.id, start: new Date(Date.parse(app.now) - 72 * 3600000).toISOString(), end: app.now, limit: 500 }).observations.map(o => Date.parse(o.observed_at)); return r.length ? (Date.parse(app.now) - Math.min(...r)) / 3600000 : 0; };
  const held = new Map(DEFAULT_SEED.places.map(p => [p.id, hours(p)])), three = [...held].filter(([, h]) => h > 69).map(([id]) => id);
  assert.ok([...held.values()].filter(h => h > 20).length >= 74, 'the last day at every point but where a station was silent');
  assert.ok(three.length >= 40, three.length + ' points have three days');
  for (const o of DEFAULT_SEED.offices) assert.ok(DEFAULT_SEED.places.some(p => p.office_id === o.id && three.includes(p.id)), o.id);
  assert.ok(three.includes('pl-newark') && three.includes('pl-central-park'));
  // A day's log holds the reports from one local midnight to the next, in order, each with a temperature. 8 March 2026 has 23 hours.
  const { logFault } = require('../src/logs.cjs'), report = (time, temp = ' 05/M02') => 'KAPA ' + time + 'Z 00000KT 10SM CLR' + temp + ' A3000', fault = (...lines) => logFault({ date: '2026-03-08', reports: lines.join('\n') }, 'America/Denver');
  assert.equal(fault(report('080700'), report('090559')), null);
  for (const [lines, why] of [[[report('080659')], /another day/], [[report('090600')], /another day/], [[report('081200'), report('081100')], /order/], [['KAPA 05/M02 A3000'], /not a report/], [[report('081200', '')], /no temperature/]]) assert.match(fault(...lines), why);
});

test('S07 a storm-based warning names whole counties but reaches only the places inside its polygon', () => {
  const app = site(), when = new Date(Date.parse(app.now) + 60000).toISOString(), sfo = DEFAULT_SEED.places.find(p => p.id === 'pl-san-francisco-airport'), box = [[sfo.lon - 0.05, sfo.lat - 0.05], [sfo.lon + 0.05, sfo.lat - 0.05], [sfo.lon + 0.05, sfo.lat + 0.05], [sfo.lon - 0.05, sfo.lat + 0.05]];
  const both = [...new Set(['pl-san-francisco-airport', 'pl-oakland-airport'].flatMap(id => DEFAULT_SEED.places.find(p => p.id === id).zone_ids))];
  const thread = (id, polygon) => ({ event_id: 'ev-' + id, at: when, operation: 'rainshadow.alert.issued', payload: { alert_id: id, source_id: 'nws', category: 'flood', zone_ids: both, ...(polygon ? { polygon } : {}), message: message(id + '-1', 'alert', when, { event: 'Flash Flood Warning', severity: 'severe', onset: when, ends: at('2026-12-18', '06:00') }) } });
  app.event(thread('al-poly', box));
  app.event(thread('al-area'));
  const has = (place, id) => app.call('alerts.list', { id: place }).alerts.some(a => a.id === id);
  assert.deepEqual([has('pl-san-francisco-airport', 'al-poly'), has('pl-oakland-airport', 'al-poly'), has('pl-oakland-airport', 'al-area')], [true, false, true]);
  assert.deepEqual(app.call('alerts.list', { limit: 500 }).alerts.find(a => a.id === 'al-poly').place_ids, ['pl-san-francisco-airport']);
  assert.deepEqual(app.call('alerts.get', { id: 'al-poly' }).alert.polygon, box);
  // Oakland is a saved place with alerts for floods: only the second warning writes a notice.
  assert.deepEqual(app.call('notices.list', { kind: 'alert.issued', since: when }).notices.map(n => n.object.id), ['al-area']);
});

test('contracts, fixture and declarations are in step', async () => {
  const dev = path.join(__dirname, '../dev');
  for (const [ref, text] of Object.entries(require(path.join(dev, 'build.cjs')).outputs())) assert.equal(fs.readFileSync(path.join(__dirname, '..', ref), 'utf8'), text, ref + ' differs from dev/contracts.cjs');
  const builder = require(path.join(dev, 'build-fixture.cjs'));
  assert.equal(fs.readFileSync(path.join(__dirname, '../fixtures/minimal.json'), 'utf8'), await LONG.fixture, 'fixtures/minimal.json differs from dev/build-fixture.cjs');
  assert.deepEqual(require(path.join(dev, 'check-fixture.cjs')).check(), []);
  const manifest = require('../app.json'), tools = require('../tools.json'), declared = require('../contribution/contribution.json');
  assert.deepEqual(tools.map(t => t.name.slice(11)).sort(), require('../src/operations.cjs').tools.slice().sort());
  assert.deepEqual([tools.filter(t => t.read_only).length, tools.filter(t => !t.read_only).length], [21, 8]);
  assert.deepEqual(declared.events.accepts.map(e => e.type), manifest.event_types);
  assert.deepEqual(manifest.event_types.map(e => e.slice(11)), ['forecast.issued', 'observation.recorded', 'alert.issued', 'alert.updated', 'alert.cancelled'], 'five events and no clock event');
  assert.deepEqual(require('../schemas/events.schema.json').oneOf.map(e => e.properties.operation.const), manifest.event_types);
  assert.deepEqual(declared.messaging.receives, []);
  assert.deepEqual(declared.messaging.publishes.map(p => [p.channel, p.schema_id, p.status]), [['channel.email', 'urn:pale:email-message:2', 'implemented']]);
  const wire = scenarioWire();
  assert.deepEqual([wire.specversion, wire.id, wire.source, wire.type, wire.dataschema, wire.time, wire.data.channel, wire.data.recipient, wire.data.source_object, wire.data.subscription_ref, wire.data.content.asset_ids],
    ['1.0', N(9), 'urn:pale:app:rainshadow:account:rainshadow-maya', 'org.pale.mail.notification.v1', 'urn:pale:email-payload:1', at(FRI, '20:30'), 'channel.email', { kind: 'person_ref', id: 'person-maya' },
      { app_id: 'rainshadow', account_id: 'rainshadow-maya', object_type: 'watch', object_id: W(2) }, 'rainshadow-maya:pl-wren-lake', []]);
  // Every stored wire message passes the package's copy of Mail's wire schema (urn:pale:email-message:2).
  const wireSchema = require('../schemas/router-message.schema.json'), wireValid = require('./schema-validator.cjs').compile(wireSchema, path.join(__dirname, '../schemas'));
  assert.equal(wireSchema.$id, 'urn:pale:email-message:2');
  const quiet = fixture();
  quiet.event(alertIssued('al-0030', at(FRI, '23:10')));
  const heldWire = quiet.data.notices.at(-1).wire;
  assert.equal(heldWire.time, at(SAT, '07:00'), 'a held notice is dated at its release time');
  const stored = seedCopy().notices.filter(n => n.wire !== undefined).map(n => n.wire);
  assert.equal(stored.length, 27, 'the notices written since email copies were turned on in February 2026');
  for (const candidate of [wire, heldWire, ...stored]) assert.ok(wireValid(candidate), 'wire message ' + candidate.id + ' matches Mail\'s schema');
  const noRecipient = structuredClone(wire); delete noRecipient.data.recipient;
  const otherType = { ...structuredClone(wire), type: 'org.pale.other.v1' };
  assert.deepEqual([wireValid(noRecipient), wireValid(otherType)], [false, false], 'broken variants fail');
  assert.equal(require('../fixtures/minimal.clock.json').initial_time, builder.CLOCK);
  // The manifest seed is the evaluation dataset's default seed, at its clock; dataset.json counts its records.
  const clocks = require('../datasets/full-window/clocks.json');
  assert.deepEqual([manifest.fixtures.seed, require('../fixtures/clock.json').initial_time], ['datasets/full-window/' + clocks.default, clocks.clocks[clocks.default]]);
  assert.equal(require('../contribution/dataset.json').expected_counts.records, plugin.records(require('../' + manifest.fixtures.seed)).length);
  const event = scenario();
  assert.ok(manifest.event_types.includes(event.operation));
});

test('the web pages are declared, cover every tool and render text only', () => {
  const root = path.resolve(__dirname, '..'), contribution = require('../contribution/contribution.json');
  assert.equal(contribution.gui_ref, 'gui.json');
  const gui = require('../contribution/gui.json'), web = gui.extensions.find(e => e.namespace === 'pale.web' && e.version === '1');
  assert.deepEqual([gui.audience, gui.status, web.required, web.data.status, web.data.transport], [['reviewer'], 'declared', false, 'implemented', 'agent-mcp-bridge']);
  assert.deepEqual(gui.content_policy, { untrusted_html: 'text_only', svg: 'disabled', remote_fetch: 'disabled', remote_allowlist: [], missing_asset_behavior: 'placeholder' });
  for (const ref of [web.data.page, web.data.controller, gui.renderer_ref]) assert.ok(fs.existsSync(path.join(root, ref)), ref + ' is in the package');
  const controller = fs.readFileSync(path.join(root, web.data.controller), 'utf8');
  for (const tool of require('../tools.json')) assert.ok(controller.includes("'" + tool.name + "'"), 'the controller names ' + tool.name);
  // Every page the controller has an address for is declared, and so is every page of weather.gov that it carries
  // (gui/www/site/index.js), by its own address or its section's; nothing else is.
  const block = name => { const i = controller.indexOf('const ' + name + '={'); return controller.slice(i, controller.indexOf('};', i)); };
  const pages = [...new Set([...[...block('INFO').matchAll(/'(\/[A-Za-z0-9/-]*)':\s*\[/g)], ...[...block('PAGES').matchAll(/'(\/[A-Za-z0-9/-]*)':/g)]].map(m => m[1]))];
  const { unzip, value } = require('../dev/packs.cjs'), siteDir = path.join(root, 'gui/www/site'), artDir = path.join(root, 'gui/www/img/site'), carried = value(fs.readFileSync(path.join(siteDir, 'index.js'), 'utf8'));
  const declared = gui.routes.map(r => r.path), own = /^\/($|search$|alerts$|places$|watches$|notices$|settings$)/, pattern = p => new RegExp('^' + p.replace(/\{[a-z_]+\}/g, '[^/]+') + '$');
  for (const p of pages) assert.ok(declared.includes(p), p + ' is declared');
  const site = Object.keys(carried.pages), shapes = gui.routes.filter(r => r.route_id.startsWith('site-')).map(r => pattern(r.path));
  assert.ok(site.length > 500);
  for (const p of site) assert.ok(shapes.some(re => re.test(p)), p + ' is declared by its section');
  for (const r of gui.routes) { const p = r.path; if (r.route_id.startsWith('site-')) assert.ok(site.some(x => pattern(p).test(x)), p + ' is a page that is carried'); else if (!p.includes('{')) assert.ok(own.test(p) || pages.includes(p) || p === '/my/alerts', p + ' is a page of the controller'); }
  // Each carried page is there, is made of elements and words alone, and names only pictures of the package.
  const TAG = /^(div|p|span|a|img|h[1-6]|ul|ol|li|dl|dt|dd|table|thead|tbody|tfoot|tr|td|th|caption|colgroup|col|br|hr|strong|b|em|i|u|s|sup|sub|small|blockquote|pre|code|figure|figcaption|section|article|aside|header|footer|nav|address|map|area|abbr|cite|q|ins|own|drop|turn|compare|drawn|slides|pick|field|act|away|nation)$/;
  // and every link of it leads to a page of the App, to another carried page, or to the one that says why there is none here.
  const known = new Set(site.map(p => p.toLowerCase())), routes = gui.routes.filter(r => !r.route_id.startsWith('site-')).map(r => pattern(r.path)); let links = 0;
  const leads = (p, h) => { if (typeof h !== 'string' || !h.startsWith('/')) return; links++; const to = decodeURIComponent(h.split(/[?#]/)[0]); assert.ok(to.startsWith('/img/') ? fs.existsSync(path.join(root, 'gui/www', to)) : known.has(to.toLowerCase()) || routes.some(re => re.test(to)), p + ' leads to ' + h); };
  // A file holds the pages of a section, and an archive the pictures that they are the first to show: every page is in the
  // file that the table names, and every picture of a page in an archive that the page names.
  const bundles = new Map(fs.readdirSync(siteDir).filter(f => f.endsWith('.js') && f !== 'index.js').map(f => [f, value(fs.readFileSync(path.join(siteDir, f), 'utf8'))])), archives = new Map(fs.readdirSync(artDir).map(f => [f, unzip(fs.readFileSync(path.join(artDir, f)))])), shown = new Set();
  assert.deepEqual([...bundles].flatMap(([f, pages]) => Object.keys(pages).map(p => p + ' ' + f)).sort(), Object.entries(carried.pages).map(([p, [f]]) => p + ' ' + f).sort());
  for (const [p, [file]] of Object.entries(carried.pages)) {
    const page = bundles.get(file)[p], held = new Set((page.packs ?? []).flatMap(n => [...archives.get(n + '.zip').keys()])), shows = f => { assert.ok(held.has(f), p + ': ' + f); shown.add(f); };
    const there = new Set(), asked = [];
    const walk = n => { if (typeof n === 'string' || !n || !TAG.test(n[0])) { assert.ok(typeof n === 'string' || n === 0, p + ': ' + JSON.stringify(n)?.slice(0, 60)); return; } if (n[0] === 'drop') { for (const [, h] of n.slice(3)) leads(p, h); return; } if (n[0] === 'pick') { for (const [, h] of n[2].options) leads(p, h); return; } const a = n[2] || {}; if (a.href?.startsWith('/img/site/')) shows(a.href.slice(10)); else leads(p, a.href); assert.ok(Object.keys(a).every(k => !/^on[a-z]{3,}/.test(k)) && !/^\s*javascript:/i.test(a.href ?? ''), p); if (n[0] === 'img') { if (a.own) assert.ok(fs.existsSync(path.join(root, 'gui/www', a.own)), p + ': ' + a.own); else shows(a.src); }
      if (a.id) there.add(a.id); for (const to of [a.open, a.tab, a.gallery, a.filter]) if (to) asked.push(to);
      if (n[0] === 'field') assert.ok(/^(text|area|checkbox|radio|choice|filter)$/.test(a.kind) && (/^(place|site)$/.test(a.form ?? '') || a.filter || a.to === 'www.weather.gov' + page.path), p + ': a field is answered here or says why not');
      n.slice(3).forEach(walk); };
    page.tree.forEach(walk);
    assert.ok(asked.every(id => there.has(id)), p + ': what a control opens is in the page: ' + asked.filter(id => !there.has(id)));
    const looks = page.looks.map(l => l.replace(/url\("\/img\/site\/([^"/]+)"\)/g, (m, f) => { shows(f); return ''; }));
    assert.ok(looks.every(l => !/url\(|expression|@import/i.test(l)), p + ' draws nothing from another address');
  }
  assert.ok(links > 20000, 'the links of the carried pages were read: ' + links);
  // No archive holds a picture that no page shows, and each picture is credited as it is.
  const credits = JSON.parse(fs.readFileSync(path.join(siteDir, 'credits.json'), 'utf8')).files;
  assert.deepEqual([...archives].flatMap(([f, held]) => [...held.keys()].map(n => 'img/site/' + f + ' ' + n)).sort(), credits.map(c => c.file + ' ' + c.picture).sort()); assert.equal(shown.size, credits.length);
  for (const c of credits) assert.equal(require('node:crypto').createHash('sha256').update(archives.get(path.basename(c.file)).get(c.picture)).digest('hex'), c.sha256, c.picture);
  // The drop-downs of the forecast offices: seven for each, and every entry leads to a page of the App or says why it has none.
  const menuText = fs.readFileSync(path.join(root, 'gui/www/info/office-menus.js'), 'utf8'), menus = JSON.parse(menuText.slice(menuText.indexOf('export default ') + 15).trim().replace(/;$/, ''));
  assert.deepEqual(Object.keys(menus).sort(), require('../' + require('../app.json').fixtures.seed).offices.map(o => o.id).sort());
  for (const [office, { around, menus: drops }] of Object.entries(menus)) {
    assert.deepEqual(drops.map(m => m[0]), ['Current Hazards', 'Current Conditions', 'Radar', 'Forecasts', 'Rivers and Lakes', 'Climate and Past Weather', 'Local Programs'], office);
    assert.ok(Object.entries(around).every(([at, [id]]) => /^(n|ne|e|se|s|sw|w|nw)$/.test(at) && /^[A-Z]{3}$/.test(id)), office);
    for (const [label, to, why] of drops.flatMap(m => m[1])) { leads(office + ' ' + label, to.replace('{point}', 'pl-granby')); assert.equal(to.startsWith('/not-available/site?address='), Boolean(why), office + ' ' + label); if (why) assert.match(why, /^(own|map|program|site|file|form|product|station)$/); }
  }
  // The parts of the controller that a page loads when it is opened keep the same rules, and so do the lists they read.
  const parts = fs.readdirSync(path.join(root, 'gui/www/js')).map(f => [f, fs.readFileSync(path.join(root, 'gui/www/js', f), 'utf8')]);
  assert.deepEqual(parts.map(([f]) => f), ['air.js', 'climate.js', 'forecasts.js', 'graphical.js', 'hours.js', 'layers.js', 'mover.js', 'packs.js', 'products.js', 'radar.js', 'timeseries.js']);
  for (const [f, text] of parts) {
    assert.doesNotMatch(text, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function|setAttribute\(\s*['"]style/, f);
    // One part reads files: the archives with the pictures of the carried pages, and nothing else.
    assert.deepEqual(text.match(/\bfetch\(.*?\)/g), f === 'packs.js' ? ["fetch('/img/site/'+name+'.zip')"] : null, f);
    assert.doesNotMatch(text, /XMLHttpRequest|WebSocket|Date\.now\(|new Date\(\)/, f + ' calls tools only through the controller and never reads the browser clock');
    for (const [, from] of text.matchAll(/^import .* from '([^']+)'/gm)) assert.match(from, /^(\.|\/js)\/(mover|layers)\.js$/, f + ' loads only a part of this package');
  }
  // GitHub lists at most 3,000 files of a pull request, and the repository's lifecycle script refuses one with more.
  const count = dir => fs.readdirSync(dir, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? count(path.join(dir, e.name)) : 1), 0);
  assert.ok(count(root) < 2800, count(root) + ' files are too many for a pull request');
  // The glossary, the help of the viewers and the lists of the climate page are trees of the same elements, and lead where they say.
  const own2 = f => { const t = fs.readFileSync(path.join(root, 'gui/www/info', f), 'utf8'); return JSON.parse(t.slice(t.indexOf('export default ') + 15).trim().replace(/;$/, '')); };
  const trees = (n, f) => { if (Array.isArray(n)) { if (typeof n[0] === 'string' && TAG.test(n[0]) && typeof n[1] === 'number' && n[2] && typeof n[2] === 'object') { leads(f, n[2].href); if (n[0] === 'img') assert.ok(fs.existsSync(path.join(root, 'gui/www', n[2].own)), f + ': ' + n[2].own); } n.forEach(x => trees(x, f)); } else if (n && typeof n === 'object') Object.values(n).forEach(x => trees(x, f)); else if (typeof n === 'string' && /^\/(places|products|forecast|past|about|safety|not-available|wrh)\b/.test(n)) leads(f, n); };
  const helps = fs.readdirSync(path.join(root, 'gui/www/info')).filter(f => /^(glossary-|digital|air|timeseries|textproduct|climate)/.test(f));
  assert.equal(helps.length, 33); for (const f of helps) trees(own2(f), f);
  assert.ok(helps.filter(f => /^glossary-\w\.js$/.test(f)).reduce((n, f) => n + own2(f).length, 0) > 2000, 'the glossary has the words of the weather service\'s');
  // The page is built from text nodes: no HTML strings, no code from strings, no inline styles (the Host's content policy blocks them).
  assert.doesNotMatch(controller, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function|setAttribute\(\s*['"]style/);
  // The only file the page loads besides itself is the Host's shared client.
  assert.deepEqual([...controller.matchAll(/^import .* from '([^']+)'/gm)].map(m => m[1]), ['/shared/client.js']);
  assert.doesNotMatch(controller, /\bfetch\(|XMLHttpRequest|WebSocket|Date\.now\(|new Date\(\)/, 'the controller calls tools only through the shared client and never reads the browser clock');
});

test('the full-window dataset: every seed valid at its clock and under 2 MiB, labelled, declared and counted', async () => {
  // datasets/full-window is the evaluation dataset (2025-01-01 to 2026-12-30) as 25 national seeds, a month each, and 65
  // seeds of ten cities, each loaded at its own clock (clocks.json); seeds/2026-12.json is the default seed (app.json).
  // `node dev/dataset.cjs --check` rebuilds them from the real records under sources/; tests/dataset.integration.cjs loads
  // every seed through the public runtime. fixtures/minimal.json stays the synthetic smoke fixture.
  const dir = path.join(__dirname, '../datasets/full-window'), clocks = JSON.parse(fs.readFileSync(path.join(dir, 'clocks.json'), 'utf8'));
  const declared = require('../contribution/dataset.json'), labels = require('../evidence/data/labels.json'), { compile } = require('./schema-validator.cjs');
  assert.ok(compile(require('../schemas/dataset.schema.json'), path.join(__dirname, '../schemas'))(declared), 'dataset.json matches the dataset contract');
  assert.deepEqual(declared.sources.map(s => [s.source_id, s.kind]), [['noaa-nws-iem', 'collected'], ['noaa-ndfd', 'collected'], ['noaa-naqfc', 'collected'], ['nws-api', 'collected'], ['us-drought-monitor', 'collected'], ['census-geonames', 'collected'], ['rainshadow-dataset-generator', 'synthetic']]);
  assert.equal(Object.keys(clocks.clocks).length, 90);
  assert.equal(new Set(Object.values(clocks.accounts)).size, 11, 'eleven people, ten of them each in a city of their own');
  // Each against the seed schema and the seed rules, at its clock.
  assert.deepEqual(await LONG.seeds, { checked: 90, wrong: [] });
  const LISTS = ['issuances', 'observations', 'station_logs', 'alerts', 'products', 'hazard_maps', 'gauges', 'pictures'], real = Object.fromEntries(LISTS.map(l => [l, 0])), all = { ...real };
  for (const file of Object.keys(clocks.clocks)) {
    const bytes = fs.readFileSync(path.join(dir, file)), seed = JSON.parse(bytes);
    assert.ok(bytes.length <= 2 * 1024 * 1024 - 48 * 1024 + 1, file + ': one env.load_seed request stays inside the 2 MiB MCP message limit');
    assert.equal(seed.account_id, clocks.accounts[file]);
    // Every record of a source has its label; real and mixed ones name their page.
    for (const list of LISTS) for (const x of seed[list] ?? []) {
      const l = labels[x.id];
      assert.ok(l && ['real', 'mixed', 'synthetic'].includes(l.label), file + ': ' + x.id + ' has a label');
      if (l.label !== 'synthetic') assert.ok(l.source_id && /^[0-9a-f]{64}$/.test(l.page_sha256) && l.collected_at && l.page, x.id + ' names its source page');
      if (l.label === 'mixed') assert.ok(l.fields.length && l.reason, x.id + ' names what was changed and why');
      all[list]++; if (l.label !== 'synthetic') real[list]++;
    }
  }
  for (const list of LISTS) assert.equal(real[list], all[list], list + ': no synthetic record of the weather');
  const def = JSON.parse(fs.readFileSync(path.join(dir, clocks.default), 'utf8'));
  assert.equal(declared.expected_counts.records, plugin.records(def).length);
  // The coverage report is current: a fresh count over these files gives the committed report.
  const coverage = await LONG.coverage;
  assert.deepEqual(coverage, JSON.parse(fs.readFileSync(path.join(dir, 'coverage.json'), 'utf8')));
  assert.ok(coverage.families.forecasts.distinct_dates >= 700 && coverage.families.activity.distinct_dates >= 700 && coverage.real_dates.earliest === '2025-01-01' && coverage.families.forecasts.latest === '2026-12-30');
  // The ten standard cities: a full history of forecasts and station reports at one point, and fifty places or more that the search finds.
  const places = require('../evidence/data/places.json').cities;
  assert.deepEqual(Object.keys(coverage.cities).sort(), ['chicago', 'dallas', 'houston', 'los-angeles', 'new-york', 'philadelphia', 'phoenix', 'san-antonio', 'san-diego', 'san-jose']);
  for (const [slug, c] of Object.entries(coverage.cities)) {
    const main = c.points.find(p => p.id === c.main_point);
    assert.ok(main.reports.carried_dates >= 700 && c.totals.forecasts.carried_dates >= 675 && c.points.length >= 5 && c.seeds >= 6, slug + ': ' + JSON.stringify(c.totals));
    assert.ok(places[slug].towns + places[slug].zip_codes >= 50 && !places[slug].not_found.length, slug + ' has its places');
  }
  assert.deepEqual(coverage.invalid_or_missing_dates, []);
  // Reads at the default clock: real records of every kind open, whatever their age.
  const app = fixture({ seed: def, now: clocks.clocks[clocks.default], binding: require('../fixtures/binding.json') });
  // A table or a station log that changes after it was found right is read again, and refused.
  const spoiled = change => { const seed = structuredClone(def); change(seed); assert.throws(() => plugin.validateSeed(app.ctx, seed), { code: 'invalid_seed' }); };
  spoiled(s => { const t = s.issuances.find(i => i.hours).hours; t.temp_f = t.temp_f.replace(/^\S+/, '-'); });
  spoiled(s => { const l = s.station_logs[0]; l.reports = l.reports.split('\n').reverse().join('\n'); });
  const archive = app.call('alerts.list', { start: '2026-12-01T00:00:00-07:00', end: '2027-01-01T00:00:00-07:00', include_closed: true, limit: 500 });
  assert.ok(archive.total >= 10 && archive.alerts.every(a => app.call('alerts.get', { id: a.id }).alert.messages.length >= 1), 'every alert of the month opens');
  const granby = app.call('forecast.issuances', { id: 'pl-granby', source_id: 'nws', limit: 100 });
  const earliest = granby.issuances.at(-1), early = app.call('forecast.daily', { id: 'pl-granby', issuance_id: earliest.id });
  assert.ok(early.rows.length >= 5 && early.coverage.covered_days >= 5, 'an earlier issuance is read from its own first day, not from the clock');
  const notices = app.call('notices.list', { limit: 100 });
  assert.ok(notices.total > 0 && notices.notices.every(n => app.call('notices.list', { id: n.id }).notices[0].id === n.id), 'every notice opens by its ID');
  assert.ok(notices.notices.every(n => !/\bpl-|\b[A-Z]{2}Z\d{3}\b|\d{4}-\d{2}-\d{2}T/.test(n.title + ' ' + n.body)), 'notices name places and zones and speak their times');
  const history = app.call('conditions.get', { id: 'pl-oakland-airport', start: '2026-12-14T20:00:00-07:00' });
  assert.ok(history.total >= 72, 'the last three days are reported in full at every station');
});

test('the package runs on its own: no import or file path leaves its folder', () => {
  const root = path.resolve(__dirname, '..'), files = [];
  const walk = dir => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const f = path.join(dir, e.name); if (e.isDirectory()) walk(f); else if (/\.(cjs|js|mjs)$/.test(e.name)) files.push(f); } };
  walk(root);
  assert.ok(files.length >= 20);
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8'), rel = path.relative(root, file);
    for (const m of text.matchAll(/require\(\s*(['"`])([^'"`]+)\1\s*\)/g)) {
      const target = m[2];
      if (target.startsWith('node:')) continue;
      assert.ok(target.startsWith('.'), rel + ' requires ' + target + ': only Node built-ins and package files are allowed');
      const resolved = path.resolve(path.dirname(file), target);
      assert.ok(resolved === root || resolved.startsWith(root + path.sep), rel + ' requires a file outside the package: ' + target);
    }
    // A literal path may climb at most to the package root (the file's own depth below it).
    const depth = rel.split(path.sep).length - 1;
    for (const m of text.matchAll(/['"`](\.\.(?:\/[^'"`]*)?)['"`]/g)) {
      const parts = m[1].split('/'), climbs = parts.findIndex(x => x !== '..');
      assert.ok((climbs === -1 ? parts.length : climbs) <= depth, rel + ' has a path that leaves the package: ' + m[0]);
    }
  }
  // The business entrypoint and everything under src/ never touch the file system, the network or a child process.
  for (const file of files.filter(f => path.relative(root, f).startsWith('src' + path.sep) || path.relative(root, f) === 'plugin.cjs')) {
    assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /node:(fs|child_process|net|http|https|dgram|worker_threads)|Date\.now\(|new Date\(\)/, path.relative(root, file));
  }
});
